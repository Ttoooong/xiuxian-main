/**
 * 历史消息归档服务
 *
 * 职责：
 * - 将 6 个月前的消息从 messages 表迁移到 messages_archive 表
 * - 保持归档表结构与原表一致
 * - 定期清理归档表中 2 年以上的数据
 */

import db from '../models/database';
import { logger } from '../utils/logger';

const ARCHIVE_AFTER_DAYS = 180;       // 6 个月
const PURGE_AFTER_DAYS = 730;          // 2 年
const BATCH_SIZE = 1000;

class ArchiveService {
  /**
   * 确保归档表存在
   */
  async ensureArchiveTable(): Promise<void> {
    await db.run(`
      CREATE TABLE IF NOT EXISTS messages_archive (
        id VARCHAR(36) PRIMARY KEY,
        room_id VARCHAR(36) NOT NULL,
        sender_id VARCHAR(36) NOT NULL,
        content TEXT NOT NULL,
        type VARCHAR(20) DEFAULT 'text',
        is_system INT DEFAULT 0,
        client_msg_id VARCHAR(255),
        reply_to_message_id VARCHAR(36),
        edited_at DATETIME,
        recalled_at DATETIME,
        media_url TEXT,
        media_meta TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        archived_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_archive_created (created_at),
        INDEX idx_archive_room (room_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  /**
   * 执行归档：将 6 个月前的消息移到归档表
   */
  async archive(): Promise<{ archived: number; deleted: number }> {
    await this.ensureArchiveTable();

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - ARCHIVE_AFTER_DAYS);
    const cutoffStr = cutoff.toISOString().slice(0, 19).replace('T', ' ');

    let archived = 0;
    let deleted = 0;

    // 分批迁移
    let hasMore = true;
    while (hasMore) {
      const rows: any[] = await db.all(
        `SELECT * FROM messages WHERE created_at < ? ORDER BY created_at ASC LIMIT ?`,
        [cutoffStr, BATCH_SIZE],
      );

      if (rows.length === 0) {
        hasMore = false;
        break;
      }

      // 逐行插入归档表
      for (const row of rows) {
        await db.run(
          `INSERT INTO messages_archive (id, room_id, sender_id, content, type, is_system, client_msg_id, reply_to_message_id, edited_at, recalled_at, media_url, media_meta, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [row.id, row.room_id, row.sender_id, row.content, row.type, row.is_system,
           row.client_msg_id, row.reply_to_message_id, row.edited_at, row.recalled_at,
           row.media_url, row.media_meta, row.created_at],
        );
      }

      // 从原表删除
      const ids = rows.map((r: any) => r.id);
      const placeholders = ids.map(() => '?').join(',');
      await db.run(`DELETE FROM messages WHERE id IN (${placeholders})`, ids);

      archived += rows.length;
      deleted += rows.length;

      logger.info(`Archive batch: ${archived} messages archived so far`);
    }

    logger.info(`Archive complete: ${archived} messages archived, ${deleted} deleted`);
    return { archived, deleted };
  }

  /**
   * 清理归档表中 2 年以上的数据
   */
  async purge(): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - PURGE_AFTER_DAYS);
    const cutoffStr = cutoff.toISOString().slice(0, 19).replace('T', ' ');

    const result = await db.run(
      `DELETE FROM messages_archive WHERE created_at < ?`,
      [cutoffStr],
    );

    const purged = result.changes ?? 0;
    if (purged > 0) {
      logger.info(`Purged ${purged} old archived messages`);
    }
    return purged;
  }

  /**
   * 查询归档消息（用于历史回溯）
   */
  async queryArchived(roomId: string, limit = 50, before?: string): Promise<any[]> {
    if (before) {
      return db.all(
        `SELECT * FROM messages_archive WHERE room_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?`,
        [roomId, before, limit],
      );
    }
    return db.all(
      `SELECT * FROM messages_archive WHERE room_id = ? ORDER BY created_at DESC LIMIT ?`,
      [roomId, limit],
    );
  }

  /**
   * 获取归档统计
   */
  async stats(): Promise<{ archiveCount: number; oldestArchive: string | null }> {
    const count = await db.get('SELECT COUNT(*) as count FROM messages_archive');
    const oldest = await db.get('SELECT created_at FROM messages_archive ORDER BY created_at ASC LIMIT 1');
    return {
      archiveCount: (count as any)?.count ?? 0,
      oldestArchive: (oldest as any)?.created_at ?? null,
    };
  }
}

export const archiveService = new ArchiveService();