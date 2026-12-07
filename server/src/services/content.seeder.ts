import fs from 'fs';
import path from 'path';
import { contentRepository } from '../models/content.repository';
import { withTransaction } from '../models/database';
import { logger } from '../utils/logger';

/**
 * 内容包同步器
 *
 * 启动时把 content/dist/content-pack.json 同步进 MySQL 的 game_* 表。
 *
 * 刻意不复用 initBaseData() 的 seed-once 模式：
 * 那种模式只在表为空时插入一次，之后改内容源不会生效。
 * 这里采用「版本比对 + 每次都 upsert」：
 *   - 版本号不变 → 跳过（避免每次启动全量写库）
 *   - 版本号变化 → 全量 upsert + 删除废弃行
 */

const PACK_NAME = 'main';
const PACK_FILE = path.join(__dirname, '..', '..', 'content', 'dist', 'content-pack.json');

interface ContentPack {
  version: string;
  generatedAt: string;
  [group: string]: any;
}

export interface SyncResult {
  applied: boolean;
  version: string;
  total: number;
  deleted: number;
  reason: string;
}

export class ContentSeeder {
  /**
   * 同步内容包。
   * 失败不抛出（避免因内容问题导致服务无法启动），只记录日志。
   */
  async syncAll(force = false): Promise<SyncResult> {
    try {
      const pack = this.loadPack();
      if (!pack) {
        return {
          applied: false, version: 'unknown', total: 0, deleted: 0,
          reason: '内容包文件不存在，请先执行 npm run build:content',
        };
      }

      const current = await contentRepository.findPackVersion(PACK_NAME);
      if (!force && current && current.version === pack.version) {
        logger.info(`[content] 内容包版本未变 (${pack.version})，跳过同步`);
        return {
          applied: false, version: pack.version, total: current.item_count, deleted: 0,
          reason: '版本未变',
        };
      }

      const result = await withTransaction(async (tx) => {
        return contentRepository.syncPackInTransaction(tx, PACK_NAME, pack.version, pack);
      });

      logger.info(
        `[content] 内容包同步完成 version=${pack.version} 写入=${result.total} 清理=${result.deleted}`
      );
      return {
        applied: true,
        version: pack.version,
        total: result.total,
        deleted: result.deleted,
        reason: current ? '版本更新' : '首次同步',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`[content] 内容包同步失败: ${message}`);
      return {
        applied: false, version: 'unknown', total: 0, deleted: 0,
        reason: `同步失败: ${message}`,
      };
    }
  }

  /** 读取已编译的内容包 */
  private loadPack(): ContentPack | null {
    if (!fs.existsSync(PACK_FILE)) {
      logger.warn(`[content] 未找到内容包: ${PACK_FILE}`);
      return null;
    }
    try {
      const raw = fs.readFileSync(PACK_FILE, 'utf8');
      return JSON.parse(raw) as ContentPack;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`[content] 内容包解析失败: ${message}`);
      return null;
    }
  }

  /** 当前内容包版本（供管理端查看） */
  async getCurrentVersion(): Promise<{ version: string; item_count: number } | null> {
    return contentRepository.findPackVersion(PACK_NAME);
  }
}

export const contentSeeder = new ContentSeeder();
