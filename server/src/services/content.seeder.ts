import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import { withTransaction } from '../models/database';
import { contentRepository } from '../models/content.repository';
import { ContentPack } from '../content/types';

/**
 * 内容播种器
 *
 * 每次服务器启动时同步内容包：
 *   - 内容版本未变 → 跳过（避免无谓写库）
 *   - 版本变化 → 事务内 upsert + 差集删除 + 记录新版本
 *
 * 失败只记日志不抛出：内容播种失败不应阻止服务器启动。
 */

const PACK_FILE = path.join(__dirname, '..', '..', '..', 'content', 'dist', 'content-pack.json');

export class ContentSeeder {
  /**
   * 同步全部内容
   * @param force true 时忽略版本比对强制同步
   */
  async syncAll(force = false): Promise<boolean> {
    try {
      if (!fs.existsSync(PACK_FILE)) {
        logger.warn(`[content] 内容包文件不存在，跳过播种：${PACK_FILE}`);
        return false;
      }

      const pack = JSON.parse(fs.readFileSync(PACK_FILE, 'utf8')) as ContentPack;

      if (!force) {
        const current = await contentRepository.getCurrentVersion();
        if (current != null && current === pack.meta.version) {
          logger.info(`[content] 内容版本未变（v${pack.meta.version}），跳过同步`);
          return false;
        }
      }

      await withTransaction(async (tx) => {
        await contentRepository.syncPackInTransaction(pack, tx);
      });

      logger.info(
        `[content] 内容包同步完成 v${pack.meta.version}：` +
          `门派 ${pack.sects.length} / 武学 ${pack.skills.length} / 秘籍 ${pack.manuals.length} / ` +
          `副本 ${pack.dungeons.length} / 章节 ${pack.chapters.length} / 剧情 ${pack.stories.length} / 奇遇 ${pack.encounters.length}`
      );
      return true;
    } catch (err: any) {
      logger.error(`[content] 内容包同步失败：${err?.message || err}`);
      return false;
    }
  }
}

export const contentSeeder = new ContentSeeder();
