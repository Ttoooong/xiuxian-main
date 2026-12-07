-- 修仙养生录 MySQL Schema（>= 8.0.29）
-- 外键内联在 CREATE TABLE 中，不再用 ALTER TABLE ADD CONSTRAINT
-- 时间类型使用 DATETIME 而非 TIMESTAMP（避开 2038 年问题）

CREATE TABLE IF NOT EXISTS schema_migrations (
    id VARCHAR(36) PRIMARY KEY,
    version INT UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    nickname VARCHAR(50),
    avatar VARCHAR(255),
    phone VARCHAR(20) UNIQUE,
    email VARCHAR(100) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    status INT DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_cultivation (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    realm_level INT DEFAULT 0,
    realm_name VARCHAR(50) DEFAULT '凡人',
    total_qi INT DEFAULT 0,
    current_qi INT DEFAULT 0,
    copper INT DEFAULT 0,
    silver INT DEFAULT 0,
    gold INT DEFAULT 0,
    stones INT DEFAULT 0,
    breakthrough_count INT DEFAULT 0,
    tribulation_count INT DEFAULT 0,
    last_tribulation_date DATE,
    last_seen_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS daily_qi_records (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    record_date DATE NOT NULL,
    steps INT DEFAULT 0,
    running_distance DOUBLE DEFAULT 0,
    cycling_distance DOUBLE DEFAULT 0,
    exercise_duration INT DEFAULT 0,
    calories INT DEFAULT 0,
    sleep_hours DOUBLE DEFAULT 0,
    qi_earned INT DEFAULT 0,
    qi_bonus INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_qi_user_date (user_id, record_date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS breakthrough_tasks (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    target_realm INT NOT NULL,
    status VARCHAR(20) DEFAULT 'not_started',
    required_steps INT DEFAULT 0,
    required_running DOUBLE DEFAULT 0,
    required_cycling DOUBLE DEFAULT 0,
    required_exercise INT DEFAULT 0,
    current_steps INT DEFAULT 0,
    current_running DOUBLE DEFAULT 0,
    current_cycling DOUBLE DEFAULT 0,
    current_exercise INT DEFAULT 0,
    started_at DATETIME,
    completed_at DATETIME,
    expires_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sects (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    leader_id VARCHAR(36),
    level INT DEFAULT 1,
    total_qi INT DEFAULT 0,
    member_count INT DEFAULT 0,
    max_members INT DEFAULT 50,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (leader_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sect_members (
    id VARCHAR(36) PRIMARY KEY,
    sect_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    role VARCHAR(20) DEFAULT 'member',
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sect_id) REFERENCES sects(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS skills (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value DOUBLE NOT NULL,
    required_realm INT DEFAULT 0,
    price INT DEFAULT 0,
    price_currency VARCHAR(10) DEFAULT 'copper',
    is_vip_only INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_skills (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    skill_id VARCHAR(36) NOT NULL,
    level INT DEFAULT 1,
    acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_skills (user_id, skill_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pills (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    effect_type VARCHAR(50) NOT NULL,
    effect_value DOUBLE NOT NULL,
    duration_hours INT DEFAULT 24,
    price INT DEFAULT 0,
    price_currency VARCHAR(10) DEFAULT 'copper',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_pills (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    pill_id VARCHAR(36) NOT NULL,
    quantity INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_pills (user_id, pill_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (pill_id) REFERENCES pills(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pill_effects (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    pill_id VARCHAR(36) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value DOUBLE NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (pill_id) REFERENCES pills(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leaderboard_cache (
    id VARCHAR(36) PRIMARY KEY,
    board_type VARCHAR(50) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    rank_position INT,
    score INT,
    extra_data TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_leaderboard (board_type, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS friendships (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    friend_id VARCHAR(36) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    remark TEXT,
    intimacy INT DEFAULT 0,
    block_reason TEXT,
    last_interaction_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_friendships (user_id, friend_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_vip (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    level INT DEFAULT 0,
    expire_at DATETIME,
    auto_renew INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    order_type VARCHAR(50) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    amount INT NOT NULL,
    currency VARCHAR(10) DEFAULT 'CNY',
    status VARCHAR(20) DEFAULT 'pending',
    payment_method VARCHAR(50),
    transaction_id VARCHAR(255),
    quantity INT DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_settings (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    notification_enabled INT DEFAULT 1,
    tribulation_reminder INT DEFAULT 1,
    friend_request_notify INT DEFAULT 1,
    sect_invite_notify INT DEFAULT 1,
    marketing_push INT DEFAULT 1,
    language VARCHAR(10) DEFAULT 'zh_CN',
    theme VARCHAR(20) DEFAULT 'auto',
    onboarding_completed INT DEFAULT 0,
    dnd_enabled INT DEFAULT 0,
    dnd_start_time VARCHAR(10),
    dnd_end_time VARCHAR(10),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_feedbacks (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    type VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    images TEXT,
    status VARCHAR(20) DEFAULT 'pending',
    reply TEXT,
    replied_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS artifacts (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rarity VARCHAR(20) DEFAULT 'common',
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value DOUBLE NOT NULL,
    required_realm INT DEFAULT 0,
    price INT DEFAULT 0,
    price_currency VARCHAR(10) DEFAULT 'copper',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_artifacts (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    artifact_id VARCHAR(36) NOT NULL,
    quantity INT DEFAULT 0,
    equipped INT DEFAULT 0,
    acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_artifacts (user_id, artifact_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pets (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rarity VARCHAR(20) DEFAULT 'common',
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value DOUBLE NOT NULL,
    required_realm INT DEFAULT 0,
    price INT DEFAULT 0,
    price_currency VARCHAR(10) DEFAULT 'copper',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_pets (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    pet_id VARCHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    level INT DEFAULT 1,
    exp INT DEFAULT 0,
    acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_pets (user_id, pet_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS herbs (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rarity VARCHAR(20) DEFAULT 'common',
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value DOUBLE NOT NULL,
    required_realm INT DEFAULT 0,
    price INT DEFAULT 0,
    price_currency VARCHAR(10) DEFAULT 'copper',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_herbs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    herb_id VARCHAR(36) NOT NULL,
    quantity INT DEFAULT 0,
    acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_herbs (user_id, herb_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (herb_id) REFERENCES herbs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tasks (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL,
    category VARCHAR(20) NOT NULL DEFAULT 'daily',
    target_value INT NOT NULL,
    reward_copper INT DEFAULT 0,
    reward_silver INT DEFAULT 0,
    reward_gold INT DEFAULT 0,
    reward_qi INT DEFAULT 0,
    reward_stones INT DEFAULT 0,
    required_realm INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_tasks (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    task_id VARCHAR(36) NOT NULL,
    period_key VARCHAR(20) NOT NULL DEFAULT '',
    progress INT DEFAULT 0,
    completed INT DEFAULT 0,
    claimed INT DEFAULT 0,
    started_at DATETIME,
    completed_at DATETIME,
    claimed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_tasks (user_id, task_id, period_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS achievements (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    target_type VARCHAR(50) NOT NULL,
    target_value INT NOT NULL,
    reward_copper INT DEFAULT 0,
    reward_silver INT DEFAULT 0,
    reward_gold INT DEFAULT 0,
    reward_qi INT DEFAULT 0,
    reward_stones INT DEFAULT 0,
    reward_vip_days INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_achievements (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    achievement_id VARCHAR(36) NOT NULL,
    progress INT DEFAULT 0,
    unlocked INT DEFAULT 0,
    unlocked_at DATETIME,
    claimed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_achievements (user_id, achievement_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==================== 天劫系统 ====================

CREATE TABLE IF NOT EXISTS heaven_trial_types (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    type VARCHAR(20) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    realm_required INT NOT NULL,
    base_reward_copper INT DEFAULT 0,
    base_reward_silver INT DEFAULT 0,
    base_reward_qi INT DEFAULT 0,
    required_exercise_minutes INT DEFAULT 30,
    success_rate_base INT DEFAULT 50,
    danger_level INT DEFAULT 1,
    is_special INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_heaven_trials (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    trial_type_id VARCHAR(36) NOT NULL,
    trial_name VARCHAR(50) NOT NULL,
    trial_type VARCHAR(20) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    current_round INT DEFAULT 0,
    total_rounds INT DEFAULT 3,
    current_hp INT DEFAULT 100,
    max_hp INT DEFAULT 100,
    current_power INT DEFAULT 50,
    defense_bonus INT DEFAULT 0,
    attack_bonus INT DEFAULT 0,
    realm_before INT DEFAULT 0,
    realm_after INT DEFAULT 0,
    reward_copper INT DEFAULT 0,
    reward_silver INT DEFAULT 0,
    reward_qi INT DEFAULT 0,
    started_at DATETIME,
    completed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (trial_type_id) REFERENCES heaven_trial_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS trial_event_logs (
    id VARCHAR(36) PRIMARY KEY,
    trial_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    round_num INT NOT NULL,
    event_type VARCHAR(30) NOT NULL,
    event_description TEXT,
    damage_taken INT DEFAULT 0,
    damage_dealt INT DEFAULT 0,
    power_change INT DEFAULT 0,
    hp_change INT DEFAULT 0,
    is_critical INT DEFAULT 0,
    result VARCHAR(20),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (trial_id) REFERENCES user_heaven_trials(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS trial_preparations (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    trial_id VARCHAR(36),
    realm_target INT NOT NULL,
    preparation_type VARCHAR(30) NOT NULL,
    bonus_type VARCHAR(20),
    bonus_value INT DEFAULT 0,
    is_active INT DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==================== 鉴权 & 通用 ====================

CREATE TABLE IF NOT EXISTS token_blacklist (
    id VARCHAR(36) PRIMARY KEY,
    token_jti VARCHAR(255) UNIQUE NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    revoked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS checkin_records (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    checkin_date DATE NOT NULL,
    copper_bonus INT NOT NULL,
    streak_days INT DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_checkin_user_date (user_id, checkin_date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS meditation_records (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    duration_minutes INT NOT NULL,
    qi_earned INT NOT NULL,
    session_date DATE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 角色权限系统 (RBAC)
CREATE TABLE IF NOT EXISTS roles (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS permissions (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id VARCHAR(36) NOT NULL,
    permission_id VARCHAR(36) NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_roles (
    user_id VARCHAR(36) NOT NULL,
    role_id VARCHAR(36) NOT NULL,
    PRIMARY KEY (user_id, role_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==================== 通知系统 ====================

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    type VARCHAR(30) NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT,
    data TEXT,
    category VARCHAR(20) DEFAULT 'system',
    is_read INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    read_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==================== 消息系统 ====================

CREATE TABLE IF NOT EXISTS chat_rooms (
    id VARCHAR(36) PRIMARY KEY,
    type VARCHAR(20) NOT NULL DEFAULT 'private',
    name VARCHAR(100),
    sect_id VARCHAR(36),
    last_message TEXT,
    last_message_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sect_id) REFERENCES sects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS chat_room_members (
    id VARCHAR(36) PRIMARY KEY,
    room_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    last_read_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_chat_room_members (room_id, user_id),
    FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS messages (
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
    FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sect_announcements (
    id VARCHAR(36) PRIMARY KEY,
    sect_id VARCHAR(36) NOT NULL,
    author_id VARCHAR(36) NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    pinned INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sect_id) REFERENCES sects(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==================== 索引 ====================

CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_cultivation_user_id ON user_cultivation(user_id);
CREATE INDEX idx_cultivation_realm_level ON user_cultivation(realm_level);
CREATE INDEX idx_cultivation_total_qi ON user_cultivation(total_qi);
CREATE INDEX idx_cultivation_copper ON user_cultivation(copper);
CREATE INDEX idx_qi_records_user_date ON daily_qi_records(user_id, record_date);
CREATE INDEX idx_qi_records_date ON daily_qi_records(record_date);
CREATE INDEX idx_breakthrough_user_status ON breakthrough_tasks(user_id, status);
CREATE INDEX idx_breakthrough_expires ON breakthrough_tasks(expires_at);
CREATE INDEX idx_sects_name ON sects(name);
CREATE INDEX idx_sects_leader ON sects(leader_id);
CREATE INDEX idx_sects_level_qi ON sects(level DESC, total_qi DESC);
CREATE INDEX idx_sect_members_sect_id ON sect_members(sect_id);
CREATE INDEX idx_sect_members_user_id ON sect_members(user_id);
CREATE INDEX idx_user_skills_user_id ON user_skills(user_id);
CREATE INDEX idx_user_pills_user_id ON user_pills(user_id);
CREATE INDEX idx_pill_effects_user_expires ON pill_effects(user_id, expires_at);
CREATE INDEX idx_leaderboard_cache_type ON leaderboard_cache(board_type);
CREATE INDEX idx_friendships_user_id ON friendships(user_id);
CREATE INDEX idx_friendships_friend_id ON friendships(friend_id);
CREATE INDEX idx_friendships_status ON friendships(status);
CREATE INDEX idx_friendships_intimacy ON friendships(intimacy DESC);
CREATE INDEX idx_user_vip_expire ON user_vip(expire_at);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_user_status ON orders(user_id, status);
CREATE INDEX idx_feedbacks_user_id ON user_feedbacks(user_id);
CREATE INDEX idx_feedbacks_status ON user_feedbacks(status);
CREATE INDEX idx_user_artifacts_user_id ON user_artifacts(user_id);
CREATE INDEX idx_user_pets_user_id ON user_pets(user_id);
CREATE INDEX idx_user_herbs_user_id ON user_herbs(user_id);
CREATE INDEX idx_user_tasks_user_id ON user_tasks(user_id);
CREATE INDEX idx_user_tasks_completed ON user_tasks(completed);
CREATE INDEX idx_user_tasks_period ON user_tasks(user_id, period_key);
CREATE INDEX idx_user_achievements_user_id ON user_achievements(user_id);
CREATE INDEX idx_heaven_trials_user_status ON user_heaven_trials(user_id, status);
CREATE INDEX idx_heaven_trials_trial_type ON user_heaven_trials(trial_type_id);
CREATE INDEX idx_trial_event_logs_trial_id ON trial_event_logs(trial_id);
CREATE INDEX idx_token_blacklist_jti ON token_blacklist(token_jti);
CREATE INDEX idx_token_blacklist_user ON token_blacklist(user_id);
CREATE INDEX idx_checkin_user_streak ON checkin_records(user_id, streak_days);
CREATE INDEX idx_meditation_user ON meditation_records(user_id);
CREATE INDEX idx_meditation_date ON meditation_records(session_date);
CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_role ON user_roles(role_id);
CREATE INDEX idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_category ON notifications(user_id, category, created_at DESC);
CREATE INDEX idx_chat_rooms_sect ON chat_rooms(sect_id);
CREATE INDEX idx_chat_room_members_user ON chat_room_members(user_id);
CREATE INDEX idx_messages_room_created ON messages(room_id, created_at DESC);
CREATE INDEX idx_messages_sender ON messages(sender_id);
CREATE INDEX idx_messages_client_msg_id ON messages(client_msg_id);
CREATE INDEX idx_messages_reply_to ON messages(reply_to_message_id);
CREATE INDEX idx_messages_recalled ON messages(recalled_at);
CREATE INDEX idx_sect_announcements_sect ON sect_announcements(sect_id, created_at DESC);

-- ============================================================
-- 《这就是江湖》放置武侠内容包（Phase 0）
-- 说明：只新增表，不修改既有表结构。
--   execSqlBatch 会吞掉 "already exists" 错误，因此这些 DDL 每次启动幂等执行。
--   若日后需要改既有表结构，必须走 migrations version 14+。
-- ============================================================

-- 内容包版本记录（内容播种用，避免复用 initBaseData 的 seed-once 模式）
CREATE TABLE IF NOT EXISTS content_pack_versions (
    id VARCHAR(36) PRIMARY KEY,
    pack VARCHAR(50) NOT NULL,
    version VARCHAR(32) NOT NULL,
    item_count INT DEFAULT 0,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_content_pack (pack)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 门派
CREATE TABLE IF NOT EXISTS game_sects (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100),
    description TEXT,
    description_en TEXT,
    emblem VARCHAR(255),
    faction_type VARCHAR(20) DEFAULT 'neutral',
    base_attack INT DEFAULT 0,
    base_defense INT DEFAULT 0,
    base_qi_rate INT DEFAULT 0,
    recruit_cost INT DEFAULT 0,
    required_realm INT DEFAULT 0,
    max_members INT DEFAULT 0,
    skill_ids TEXT,
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 武学
CREATE TABLE IF NOT EXISTS game_skills (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100),
    description TEXT,
    description_en TEXT,
    type VARCHAR(20) DEFAULT 'internal',
    effect_type VARCHAR(30) DEFAULT 'attack',
    effect_value DOUBLE DEFAULT 0,
    level_cost INT DEFAULT 100,
    max_level INT DEFAULT 10,
    required_realm INT DEFAULT 0,
    required_sect VARCHAR(64),
    rarity VARCHAR(20) DEFAULT 'common',
    icon_path VARCHAR(255),
    skill_json TEXT,
    is_vip_only INT DEFAULT 0,
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 秘籍（武学载体，掉落/购买后解锁对应武学）
CREATE TABLE IF NOT EXISTS game_manuals (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100),
    description TEXT,
    description_en TEXT,
    skill_id VARCHAR(64) NOT NULL,
    drop_from VARCHAR(64),
    rarity VARCHAR(20) DEFAULT 'common',
    price INT DEFAULT 0,
    price_currency VARCHAR(10) DEFAULT 'silver',
    required_realm INT DEFAULT 0,
    icon_path VARCHAR(255),
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 地图
CREATE TABLE IF NOT EXISTS game_maps (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100),
    description TEXT,
    description_en TEXT,
    background VARCHAR(255),
    required_realm INT DEFAULT 0,
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 副本
CREATE TABLE IF NOT EXISTS game_dungeons (
    id VARCHAR(64) PRIMARY KEY,
    map_id VARCHAR(64) NOT NULL,
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100),
    description TEXT,
    description_en TEXT,
    required_realm INT DEFAULT 0,
    recommended_power INT DEFAULT 0,
    base_qi_reward INT DEFAULT 0,
    base_exp_reward INT DEFAULT 0,
    base_silver INT DEFAULT 0,
    duration_seconds INT DEFAULT 300,
    max_daily_runs INT DEFAULT 3,
    difficulty INT DEFAULT 1,
    drop_json TEXT,
    monster_json TEXT,
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 主线章节
CREATE TABLE IF NOT EXISTS game_chapters (
    id VARCHAR(64) PRIMARY KEY,
    chapter_no INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    title_en VARCHAR(150),
    summary TEXT,
    summary_en TEXT,
    required_realm INT DEFAULT 0,
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_game_chapter_no (chapter_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 剧情节点
CREATE TABLE IF NOT EXISTS game_stories (
    id VARCHAR(64) PRIMARY KEY,
    chapter_id VARCHAR(64) NOT NULL,
    node_no INT DEFAULT 1,
    title VARCHAR(150),
    title_en VARCHAR(150),
    content TEXT NOT NULL,
    content_en TEXT,
    options_json TEXT,
    is_boss INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_game_story_node (chapter_id, node_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 奇遇事件
CREATE TABLE IF NOT EXISTS game_encounters (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100),
    description TEXT,
    description_en TEXT,
    condition_json TEXT,
    weight INT DEFAULT 10,
    options_json TEXT,
    reward_json TEXT,
    is_unique INT DEFAULT 0,
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 玩家放置状态（compute-on-read 增量结算，单行覆盖）
-- cultivation_exp 用 DECIMAL(20,2)：修为累计值会远超 BIGINT 的 JS 安全整数范围
CREATE TABLE IF NOT EXISTS user_idle_state (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    cultivation_exp DECIMAL(20,2) DEFAULT 0,
    power INT DEFAULT 0,
    attack INT DEFAULT 0,
    defense INT DEFAULT 0,
    hp INT DEFAULT 0,
    qi_rate INT DEFAULT 0,
    current_map VARCHAR(64),
    current_dungeon VARCHAR(64),
    idle_started_at DATETIME,
    last_settled_at DATETIME,
    pending_dungeon_ends_at DATETIME,
    offline_hours_capped INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 玩家修习的武学（指向 game_skills.id）
-- 不能复用既有 user_skills 表：它的 skill_id 外键指向旧的 skills 表，
-- 且既有测试会断言 skills 表的内容。
CREATE TABLE IF NOT EXISTS user_martial_skills (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    skill_id VARCHAR(64) NOT NULL,
    level INT DEFAULT 1,
    exp INT DEFAULT 0,
    unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_martial_skill (user_id, skill_id),
    INDEX idx_user_martial_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 玩家持有的秘籍（指向 game_manuals.id）
CREATE TABLE IF NOT EXISTS user_manuals (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    manual_id VARCHAR(64) NOT NULL,
    acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_manual (user_id, manual_id),
    INDEX idx_user_manual_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 玩家所属的江湖门派（指向 game_sects.id）
-- 与既有 sects/sect_members（玩家自建宗门）是两套东西，不可混用。
CREATE TABLE IF NOT EXISTS user_faction (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    faction_id VARCHAR(64) NOT NULL,
    rank VARCHAR(20) DEFAULT 'disciple',
    contribution INT DEFAULT 0,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_faction (user_id),
    INDEX idx_user_faction_faction (faction_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 副本挑战记录（每日次数限制）
CREATE TABLE IF NOT EXISTS user_dungeon_runs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    dungeon_id VARCHAR(64) NOT NULL,
    run_date DATE NOT NULL,
    run_count INT DEFAULT 0,
    last_reward_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_dungeon_run (user_id, dungeon_id, run_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 剧情进度
CREATE TABLE IF NOT EXISTS user_story_progress (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    chapter_id VARCHAR(64) NOT NULL,
    node_id VARCHAR(64) NOT NULL,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_story_progress (user_id, chapter_id, node_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_game_skills_sect ON game_skills(required_sect);
CREATE INDEX idx_game_skills_type ON game_skills(type);
CREATE INDEX idx_game_manuals_skill ON game_manuals(skill_id);
CREATE INDEX idx_game_dungeons_map ON game_dungeons(map_id);
CREATE INDEX idx_game_stories_chapter ON game_stories(chapter_id);
CREATE INDEX idx_user_idle_state_user ON user_idle_state(user_id);
CREATE INDEX idx_user_dungeon_runs_user_date ON user_dungeon_runs(user_id, run_date);
CREATE INDEX idx_user_story_progress_user ON user_story_progress(user_id);
