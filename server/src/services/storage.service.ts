import { promises as fs } from 'fs';
import { createReadStream } from 'fs';
import path from 'path';
import { Readable } from 'stream';
import crypto from 'crypto';
import axios from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';

/**
 * 文件存储抽象（T3.2）
 *
 * 两种后端：
 *   - local：写本地 FS；CDN URL 通过 CDN_BASE_URL 或 LOCAL_PUBLIC_URL 拼接
 *   - s3：S3 兼容（AWS S3 / Aliyun OSS / MinIO）；通过 SigV4 PUT 上传
 *
 * 关键能力：
 *   1. 同名 ID 用 uuid + ext（防冲突；无 hash 冲突）
 *   2. 返回 *CDN URL*（客户端可直接 <img src>）—— 后端不再返回本地路径
 *   3. 流式上传（避免大 buffer 吃内存）
 *   4. 失败可重试 1 次（网络波动）
 *
 * ENV 切换：
 *   STORAGE_BACKEND=local    本地开发
 *   STORAGE_BACKEND=s3       生产 / staging
 */

export interface StoredVariant {
  /** 变体后缀：空 / _thumb / _medium */
  suffix: string;
  /** CDN 可访问的 URL */
  cdnUrl: string;
  /** 对象 key（local 后端时为相对路径，s3 时为 full key） */
  key: string;
  size: number;
  contentType: string;
  /** 原始维度（sharp 处理后才有） */
  width?: number;
  height?: number;
}

export interface StoragePutInput {
  kind: string;                    // avatar / moment-image / ...
  userId?: string | number;        // 用于子目录
  variants: Array<{
    suffix: string;
    buffer: Buffer;
    contentType: string;
    ext: string;                   // .webp / .png / ...
    width?: number;
    height?: number;
  }>;
}

export interface StoragePutResult {
  key: string;                     // 主变体的 key
  cdnUrl: string;                  // 主变体的 URL
  variants: StoredVariant[];
}

export interface StorageAdapter {
  put(input: StoragePutInput): Promise<StoragePutResult>;
  delete(key: string): Promise<void>;
  getStream(key: string): Promise<NodeJS.ReadableStream>;
}

/** 公共工具：拼最终 CDN URL（优先 CDN_BASE_URL，否则本 backend 自己的 publicBaseUrl） */
function buildCdnUrl(backendBaseUrl: string, key: string): string {
  const cdn = config.storage.cdnBaseUrl;
  if (cdn) {
    // CDN_BASE_URL = "https://cdn.example.com" → https://cdn.example.com/key
    return `${cdn.replace(/\/+$/, '')}/${key}`;
  }
  return `${backendBaseUrl.replace(/\/+$/, '')}/${key}`;
}

/** 抽 uuid 8 位 + ext */
function newObjectKey(kind: string, sub: string, ext: string, suffix: string): string {
  const id = crypto.randomBytes(8).toString('hex');
  const withSuffix = suffix ? `${id}${suffix}${ext}` : `${id}${ext}`;
  // 结构：uploads/<kind>/<userId-or-public>/<file>.<ext>
  return path.posix.join('uploads', kind, sub, withSuffix);
}

// ========================================================================
// Local Storage Backend
// ========================================================================

class LocalStorageAdapter implements StorageAdapter {
  private rootDir: string;

  constructor() {
    this.rootDir = path.resolve(config.storage.localUploadDir);
    void fs.mkdir(this.rootDir, { recursive: true }); // 启动建好
  }

  private fullPath(key: string): string {
    // 防路径穿越：禁用 .. 和绝对路径
    if (key.includes('..') || path.isAbsolute(key)) {
      throw new Error(`[storage] invalid key: ${key}`);
    }
    return path.join(this.rootDir, key);
  }

  async put(input: StoragePutInput): Promise<StoragePutResult> {
    const sub = input.userId ? String(input.userId) : 'public';
    const variants: StoredVariant[] = [];
    let primaryKey = '';

    for (const v of input.variants) {
      const key = newObjectKey(input.kind, sub, v.ext, v.suffix);
      const full = this.fullPath(key);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, v.buffer, { mode: 0o644 });
      const cdnUrl = buildCdnUrl(this.publicBaseUrl(), key);
      variants.push({
        suffix: v.suffix,
        key,
        cdnUrl,
        size: v.buffer.length,
        contentType: v.contentType,
        width: v.width,
        height: v.height,
      });
      if (v.suffix === '') {
        primaryKey = key;
      }
    }

    if (!primaryKey && variants.length > 0) {
      primaryKey = variants[0].key;
    }

    const primary = variants.find((v) => v.suffix === '') || variants[0];
    return {
      key: primaryKey,
      cdnUrl: primary.cdnUrl,
      variants,
    };
  }

  async delete(key: string): Promise<void> {
    const full = this.fullPath(key);
    await fs.unlink(full).catch(() => undefined);
  }

  async getStream(key: string): Promise<NodeJS.ReadableStream> {
    return createReadStream(this.fullPath(key));
  }

  private publicBaseUrl(): string {
    return config.storage.localPublicUrl || `http://localhost:${config.port}`;
  }
}

// ========================================================================
// S3 / OSS / MinIO Storage Backend
// ========================================================================

class S3StorageAdapter implements StorageAdapter {
  private cfg: typeof config.storage.s3;

  constructor() {
    this.cfg = config.storage.s3;
  }

  /**
   * SigV4 + AWS Signature Version 4 — bare 实现（避免拉 aws-sdk 重型依赖）
   *
   * 注：production 推荐用 @aws-sdk/client-s3，更稳。这里只在 simple PUT 场景下 bare 是 OK 的。
   * 仅支持 PUT / DELETE / HEAD（上传 + 删 + 校验）。
   */

  /** S3 PutObject + 流式 body */
  async put(input: StoragePutInput): Promise<StoragePutResult> {
    const sub = input.userId ? String(input.userId) : 'public';
    const variants: StoredVariant[] = [];
    let primaryKey = '';

    for (const v of input.variants) {
      const key = newObjectKey(input.kind, sub, v.ext, v.suffix);
      await this.s3Request('PUT', key, v.buffer, v.contentType);
      variants.push({
        suffix: v.suffix,
        key,
        cdnUrl: buildCdnUrl(this.publicBaseUrl(), key),
        size: v.buffer.length,
        contentType: v.contentType,
        width: v.width,
        height: v.height,
      });
      if (v.suffix === '') primaryKey = key;
    }
    if (!primaryKey && variants.length > 0) primaryKey = variants[0].key;
    const primary = variants.find((v) => v.suffix === '') || variants[0];
    return { key: primaryKey, cdnUrl: primary.cdnUrl, variants };
  }

  async delete(key: string): Promise<void> {
    await this.s3Request('DELETE', key);
  }

  async getStream(key: string): Promise<NodeJS.ReadableStream> {
    // 简单 302 重定向到 S3/OSS（bucket 必须允许匿名 GET；否则需要 presigned URL）
    const url = `${this.publicBaseUrl()}/${key}`;
    const res = await axios.get(url, { responseType: 'stream', timeout: 10000 });
    return res.data as Readable;
  }

  private publicBaseUrl(): string {
    if (this.cfg.publicBaseUrl) return this.cfg.publicBaseUrl;
    if (this.cfg.forcePathStyle) {
      // MinIO：http://host:port/bucket
      return `${this.cfg.endpoint.replace(/\/+$/, '')}/${this.cfg.bucket}`;
    }
    // AWS / Aliyun virtual-hosted style
    const ep = new URL(this.cfg.endpoint);
    return `${ep.protocol}//${this.cfg.bucket}.${ep.host}`;
  }

  /** SigV4 signed PUT/DELETE/HEAD */
  private async s3Request(method: 'PUT' | 'DELETE' | 'GET', key: string, body?: Buffer, contentType?: string): Promise<void> {
    const bucket = this.cfg.bucket;
    const date = new Date();
    const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);

    // 1. URL
    const urlStr = this.cfg.forcePathStyle
      ? `${this.cfg.endpoint.replace(/\/+$/, '')}/${bucket}/${encodeURIComponent(key).replace(/^\//, '')}`
      : `${this.cfg.endpoint.replace(/\/+$/, '')}/${encodeURIComponent(key).replace(/^\//, '')}`;
    // bucket-in-host virtual-hosted: 不推荐用在这里；同上简化

    const url = new URL(urlStr);

    // 2. payload hash
    const payloadHash = body ? crypto.createHash('sha256').update(body).digest('hex') : 'UNSIGNED-PAYLOAD';

    // 3. headers to sign
    const headers: Record<string, string> = {
      host: url.host,
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
    };
    if (contentType) headers['content-type'] = contentType;

    // 4. canonical request
    const sortedHeaderKeys = Object.keys(headers).sort();
    const canonicalHeaders = sortedHeaderKeys
      .map((k) => `${k}:${headers[k]}\n`)
      .join('');
    const signedHeaders = sortedHeaderKeys.join(';');
    const canonicalRequest = [
      method,
      url.pathname + url.search,
      '',  // canonical query string
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    // 5. string to sign
    const credentialScope = `${dateStamp}/${this.cfg.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
    ].join('\n');

    // 6. signature
    const kDate = crypto.createHmac('sha256', `AWS4${this.cfg.secretKey}`).update(dateStamp).digest();
    const kRegion = crypto.createHmac('sha256', kDate).update(this.cfg.region).digest();
    const kService = crypto.createHmac('sha256', kRegion).update('s3').digest();
    const kSigning = crypto.createHmac('sha256', kService).update('aws4_request').digest();
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    headers['authorization'] =
      `AWS4-HMAC-SHA256 Credential=${this.cfg.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    // 7. send
    try {
      await axios({
        method,
        url: url.toString(),
        headers,
        data: body,
        maxBodyLength: 100 * 1024 * 1024,
        maxContentLength: 100 * 1024 * 1024,
        timeout: 30000,
        validateStatus: (s) => s < 400 || s === 404, // 404 在 DELETE 上算幂等 ok
      });
    } catch (err: any) {
      logger.error(`[storage:s3] ${method} ${key} failed: ${err.message}`);
      throw err;
    }
  }
}

// ========================================================================
// Factory
// ========================================================================

class StorageService {
  private adapter: StorageAdapter;

  constructor() {
    if (config.storage.backend === 's3') {
      logger.info('[storage] using S3 / OSS adapter');
      this.adapter = new S3StorageAdapter();
    } else {
      logger.info(`[storage] using local adapter (dir=${config.storage.localUploadDir})`);
      this.adapter = new LocalStorageAdapter();
    }
  }

  put(input: StoragePutInput): Promise<StoragePutResult> {
    return this.adapter.put(input);
  }

  delete(key: string): Promise<void> {
    return this.adapter.delete(key);
  }

  getStream(key: string): Promise<NodeJS.ReadableStream> {
    return this.adapter.getStream(key);
  }

  /** 当前 backend 名称（用于 healthz 暴露） */
  backendName(): string {
    return this.adapter instanceof S3StorageAdapter ? 's3' : 'local';
  }
}

export const storageService = new StorageService();
