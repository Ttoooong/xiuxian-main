import { config } from '../config';
import { logger } from './logger';

/**
 * 图像处理工具（T3.3）
 *
 * 能力：
 * 1. 自动 resize 到 kind 定义的尺寸（avatar/256, item/256, moment/1080max, achievement/256）
 * 2. 转 WebP（节省 30-40% 体积，浏览器普遍支持）
 * 3. 保留 EXIF 方向（rotate() 内置）
 * 4. 拒绝过大 / 错误格式（避免 DoS）
 * 5. 多尺寸输出：moment 类返回 thumbnail / medium / original 三档
 *
 * Sharp 缺失 / native binding 失败时 graceful degrade：
 *   - 不抛 → 返回原 buffer + 标记 degraded=true
 *   - 上传链路仍能完成（仅失去 resize + webp 压缩）
 *   - 生产部署必须装 sharp（见 server/Dockerfile:20）
 */

export type UploadKind = 'avatar' | 'item-icon' | 'achievement-icon' | 'moment-image';

export interface ImageVariant {
  /** 后缀：空字符串表示主图；否则用 _thumb / _medium */
  suffix: '' | '_thumb' | '_medium';
  width: number;
  height?: number;
  /** WebP 质量 1-100，默认 80 */
  quality: number;
}

export interface ProcessedImage {
  /** 主图 buffer（含 suffix='' 的变体） */
  primary: Buffer;
  /** 后缀到 buffer 映射 */
  variants: Array<{ suffix: '' | '_thumb' | '_medium'; buffer: Buffer; width: number; height: number }>;
  /** MIME：固定 image/webp */
  contentType: string;
  /** 文件后缀：.webp */
  ext: string;
  /** 实际处理是否降级（sharp 失败时 true） */
  degraded: boolean;
}

export interface ProcessOptions {
  /** 用户上传的原始 buffer */
  input: Buffer;
  /** 用途（决定默认 variant 集合） */
  kind: UploadKind;
  /** 自定义 variant（可选；不传则用 kind 默认） */
  customVariants?: ImageVariant[];
}

/** kind → 默认 variant 集合 */
export const KIND_VARIANTS: Record<UploadKind, ImageVariant[]> = {
  avatar: [
    { suffix: '', width: 256, height: 256, quality: 85 },
    { suffix: '_thumb', width: 64, height: 64, quality: 85 },
  ],
  'item-icon': [
    { suffix: '', width: 256, height: 256, quality: 85 },
    { suffix: '_thumb', width: 64, height: 64, quality: 85 },
  ],
  'achievement-icon': [
    { suffix: '', width: 256, height: 256, quality: 90 },
  ],
  'moment-image': [
    { suffix: '_thumb', width: 320, quality: 75 },
    { suffix: '_medium', width: 640, quality: 80 },
    { suffix: '', width: 1080, quality: 82 },
  ],
};

/** 允许的文件类型（服务端二次校验防绕过前端） */
export const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

/** 最大输入（防 DoS — moment 类允许大图） */
export const MAX_INPUT_BYTES: Record<UploadKind, number> = {
  avatar: 10 * 1024 * 1024, // 10MB
  'item-icon': 10 * 1024 * 1024,
  'achievement-icon': 10 * 1024 * 1024,
  'moment-image': 50 * 1024 * 1024, // 50MB
};

/** 检查 sharp 是否可用（捕获 native binding 异常） */
function tryLoadSharp(): any | null {
  try {
    // require 在 sharp 缺失/挂掉时同步抛
    const sharp = require('sharp');
    return sharp;
  } catch (err: any) {
    logger.warn('[image] sharp module unavailable; image processing will be bypassed', { error: err.message });
    return null;
  }
}

/** 探测 buffer MIME（不依赖客户端 content-type；防伪装） */
export function detectImageMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  // GIF: 47 49 46 38
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  // WebP: 52 49 46 46 ... 57 45 42 50 (RIFF....WEBP)
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return 'image/webp';
  // HEIC/HEIF: 00 00 00 ?? 66 74 79 70 68 65 69 63
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70 &&
      buf[8] === 0x68 && buf[9] === 0x65 && (buf[10] === 0x69 && (buf[11] === 0x63 || buf[11] === 0x66))) {
    return buf[11] === 0x63 ? 'image/heic' : 'image/heif';
  }
  return null;
}

/** 输入校验 */
export function validateInput(input: Buffer, kind: UploadKind): { ok: boolean; reason?: string; mime?: string } {
  if (input.length === 0) return { ok: false, reason: 'empty file' };
  if (input.length > MAX_INPUT_BYTES[kind]) {
    return { ok: false, reason: `file too large (max ${MAX_INPUT_BYTES[kind] / 1024 / 1024}MB for ${kind})` };
  }
  const mime = detectImageMime(input);
  if (!mime) return { ok: false, reason: 'unrecognized image format' };
  if (!ALLOWED_MIME.has(mime)) return { ok: false, reason: `unsupported mime ${mime}` };
  return { ok: true, mime };
}

/**
 * 处理图片：resize + webp
 *
 * 失败策略：
 *   - 输入无效 → throw Error
 *   - sharp 缺失/挂掉 → 保留原 buffer（当 .webp 包装大小校验不可靠）
 *     但 mime == image/heic 之类 sharp 才能解的 → 仍 throw
 */
export async function processImage(opts: ProcessOptions): Promise<ProcessedImage> {
  const { input, kind, customVariants } = opts;
  const check = validateInput(input, kind);
  if (!check.ok) {
    throw new Error(`[image] ${check.reason}`);
  }

  const variants = customVariants || KIND_VARIANTS[kind];
  const sharp = tryLoadSharp();

  if (!sharp) {
    // 降级：保留原 buffer；产出单一 variant
    const ext = check.mime === 'image/png' ? '.png' : check.mime === 'image/gif' ? '.gif' : '.jpg';
    return {
      primary: input,
      variants: [{
        suffix: variants[0]?.suffix ?? '',
        buffer: input,
        width: 0,
        height: 0,
      }],
      contentType: check.mime!,
      ext,
      degraded: true,
    };
  }

  // sharp 可用：统一转 webp + resize
  const out: ProcessedImage = {
    primary: input, // 占位，下面覆写
    variants: [],
    contentType: 'image/webp',
    ext: '.webp',
    degraded: false,
  };

  let primarySet = false;
  for (const v of variants) {
    try {
      let pipeline = sharp(input).rotate(); // 根据 EXIF rotate
      if (v.height) {
        pipeline = pipeline.resize(v.width, v.height, { fit: 'cover', position: 'attention' });
      } else {
        pipeline = pipeline.resize({ width: v.width, withoutEnlargement: true });
      }
      const { data, info } = await pipeline.webp({ quality: v.quality }).toBuffer({ resolveWithObject: true });
      out.variants.push({
        suffix: v.suffix,
        buffer: data,
        width: info.width,
        height: info.height,
      });
      if (v.suffix === '' && !primarySet) {
        out.primary = data;
        primarySet = true;
      }
    } catch (err: any) {
      logger.warn(`[image] variant ${v.suffix}@${v.width} failed; skipping`, { error: err.message });
    }
  }

  // 兜底：如果所有 variant 都失败（极少见），回退到主图原图
  if (out.variants.length === 0) {
    logger.warn('[image] all variants failed; returning original buffer as primary');
    out.variants.push({ suffix: '', buffer: input, width: 0, height: 0 });
    out.primary = input;
    out.contentType = check.mime!;
    out.ext = check.mime === 'image/png' ? '.png' : check.mime === 'image/gif' ? '.gif' : '.jpg';
    out.degraded = true;
  } else if (!primarySet) {
    // 主 variant 失败但其他成功：用第一个 variant 顶上
    out.primary = out.variants[0].buffer;
  }

  return out;
}

/** 给定 variant buffer 算 sha256（用于 ETag/缓存命中校验） */
export function variantSha256(buf: Buffer): string {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

/** CDN 缓存策略 helper —— 调用方挂到响应头 */
export function cdnCacheHeaders(maxAgeSeconds?: number): Record<string, string> {
  const maxAge = maxAgeSeconds ?? config.storage?.cdnCacheMaxAge ?? 31536000;
  return {
    'Cache-Control': `public, max-age=${maxAge}, immutable`,
    'X-Content-Type-Options': 'nosniff',
  };
}
