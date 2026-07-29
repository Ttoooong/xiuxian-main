-- =============================================================================
-- Migration 005 — 宗门加入申请表
-- Plan 2 T4.3：群加入申请实时通知所需的核心表。
-- 流程：用户 POST /sect/:id/join-request → 创建 pending 申请
--      → 实时 WS 推送给长老/宗主 → 长老/宗主 approve 或 reject
--      → approve 时实际插入 sect_members 行；reject 仅记录状态。
--
-- 兼容：现有 /sect/:id/join 直加入路径保留不变；新申请流与旧路径并存，
--      是否启用申请流由前端入口决定（防止对在产客户端造成破坏性变更）。
-- =============================================================================

CREATE TABLE IF NOT EXISTS sect_join_requests (
    id VARCHAR(36) PRIMARY KEY,
    sect_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    applicant_note TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending | approved | rejected | cancelled
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at DATETIME NULL,
    reviewed_by VARCHAR(36) NULL,
    review_note TEXT NULL,
    INDEX idx_join_req_sect_status (sect_id, status, created_at),
    INDEX idx_join_req_user (user_id, status, created_at),
    UNIQUE KEY uq_pending_per_user (sect_id, user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4