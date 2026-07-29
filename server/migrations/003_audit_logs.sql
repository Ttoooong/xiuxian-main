-- =============================================================================
-- Migration 003 — 审计日志
-- 增量迁移：新建审计日志表 + 索引
-- 注意：本 SQL 由块3 审核后并入正式迁移顺序
-- =============================================================================

-- 1) 审计日志主表
CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(36) PRIMARY KEY,
    actor_id VARCHAR(36) NOT NULL,
    action VARCHAR(50) NOT NULL COMMENT '操作类型: block_user/unblock/recall/recall_rejected/mute/kick/transfer_friend/add_friend/remove_friend/join_sect/leave_sect/kick_sect/mute_sect',
    target_type VARCHAR(30) NOT NULL COMMENT '操作对象类型: user/message/sect/friendship',
    target_id VARCHAR(36) NOT NULL COMMENT '操作对象ID',
    metadata JSON COMMENT '额外信息（原因、原始内容等）',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_actor (actor_id, created_at DESC),
    INDEX idx_audit_action (action, created_at DESC),
    INDEX idx_audit_target (target_type, target_id),
    INDEX idx_audit_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2) 月度归档表（结构一致，用于 cron 按月度迁移）
CREATE TABLE IF NOT EXISTS audit_logs_archive (
    id VARCHAR(36) PRIMARY KEY,
    actor_id VARCHAR(36) NOT NULL,
    action VARCHAR(50) NOT NULL,
    target_type VARCHAR(30) NOT NULL,
    target_id VARCHAR(36) NOT NULL,
    metadata JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    archived_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_archive_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;