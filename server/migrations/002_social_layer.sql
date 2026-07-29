-- =============================================================================
-- Migration 002 — 实时通信与社交层（MySQL 版）
-- 增量迁移：新增社交层所需的所有表与索引
-- 注：列扩展已合入 001_schema.sql，此处仅建新表
-- =============================================================================

-- 1) 消息反应（emoji 表情回复）
CREATE TABLE IF NOT EXISTS message_reactions (
    id VARCHAR(36) PRIMARY KEY,
    message_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    emoji TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_msg_reactions (message_id, user_id, emoji(191))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_msg_reactions_msg ON message_reactions(message_id);
CREATE INDEX idx_msg_reactions_user ON message_reactions(user_id);

-- 2) 离线消息队列
CREATE TABLE IF NOT EXISTS offline_messages (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    message_id VARCHAR(36) NOT NULL,
    room_id VARCHAR(36) NOT NULL,
    preview TEXT,
    sender_name VARCHAR(50),
    is_read INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_offline_msg_user_unread
    ON offline_messages(user_id, is_read, created_at DESC);

-- 3) 宗门禁言
CREATE TABLE IF NOT EXISTS sect_mutes (
    id VARCHAR(36) PRIMARY KEY,
    sect_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    operator_id VARCHAR(36) NOT NULL,
    duration_seconds INT NOT NULL,
    reason TEXT,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_sect_mutes_user ON sect_mutes(user_id, expires_at);
CREATE INDEX idx_sect_mutes_sect ON sect_mutes(sect_id);

-- 4) 道友动态（朋友圈）
CREATE TABLE IF NOT EXISTS posts (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    content TEXT NOT NULL,
    images TEXT,
    visibility VARCHAR(20) DEFAULT 'public',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_posts_user_created ON posts(user_id, created_at DESC);
CREATE INDEX idx_posts_created ON posts(created_at DESC);

CREATE TABLE IF NOT EXISTS post_likes (
    id VARCHAR(36) PRIMARY KEY,
    post_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_post_likes (post_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_post_likes_post ON post_likes(post_id);
CREATE INDEX idx_post_likes_user ON post_likes(user_id);

CREATE TABLE IF NOT EXISTS post_comments (
    id VARCHAR(36) PRIMARY KEY,
    post_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    parent_id VARCHAR(36),
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_post_comments_post ON post_comments(post_id, created_at DESC);

-- 5) 礼物（互赠系统）
CREATE TABLE IF NOT EXISTS gift_catalog (
    id VARCHAR(36) PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    copper_cost INT NOT NULL,
    intimacy_bonus INT DEFAULT 1,
    is_active INT DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_gifts (
    id VARCHAR(36) PRIMARY KEY,
    sender_id VARCHAR(36) NOT NULL,
    receiver_id VARCHAR(36) NOT NULL,
    gift_id VARCHAR(36) NOT NULL,
    message TEXT,
    copper_amount INT NOT NULL,
    intimacy_gained INT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_user_gifts_sender ON user_gifts(sender_id, created_at DESC);
CREATE INDEX idx_user_gifts_receiver ON user_gifts(receiver_id, created_at DESC);

-- 6) 消息举报
CREATE TABLE IF NOT EXISTS message_reports (
    id VARCHAR(36) PRIMARY KEY,
    message_id VARCHAR(36) NOT NULL,
    reporter_id VARCHAR(36) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_message_reports_status ON message_reports(status);
CREATE INDEX idx_message_reports_msg ON message_reports(message_id);

-- 7) 公告已读统计
CREATE TABLE IF NOT EXISTS sect_announcement_reads (
    id VARCHAR(36) PRIMARY KEY,
    announcement_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    read_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ann_reads (announcement_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_announcement_reads_ann ON sect_announcement_reads(announcement_id);