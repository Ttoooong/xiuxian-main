-- =============================================================================
-- Migration 004 — 历史消息归档表
-- 增量迁移：为 archiveService 提供 messages_archive 表的正式 schema
-- 注：archive.service.ts 原先用 ensureArchiveTable() 在代码内动态建表；
--     现统一到迁移文件，便于审计与跨环境一致性。
--
-- 注意：MySQL 8.0 不支持 `ADD COLUMN IF NOT EXISTS`，
--   但 migrations.ts 的 execSqlBatch() 会自动忽略 Duplicate column 错误。
-- =============================================================================

-- 1) 历史消息归档表（结构与 messages 一致 + archived_at）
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
    INDEX idx_archive_room (room_id, created_at),
    INDEX idx_archive_archived_at (archived_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4