-- PostgreSQL 迁移脚本
-- 将 SQLite 数据库迁移到 PostgreSQL

-- 1. 创建数据库
-- CREATE DATABASE xiuxian;

-- 2. 创建表（请在 PostgreSQL 中执行）

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    nickname VARCHAR(50),
    avatar VARCHAR(255),
    phone VARCHAR(20) UNIQUE,
    email VARCHAR(100) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    status INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户修仙数据表
CREATE TABLE IF NOT EXISTS user_cultivation (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    realm_level INTEGER DEFAULT 0,
    realm_name VARCHAR(50) DEFAULT '凡人',
    total_qi INTEGER DEFAULT 0,
    current_qi INTEGER DEFAULT 0,
    stones INTEGER DEFAULT 0,
    breakthrough_count INTEGER DEFAULT 0,
    tribulation_count INTEGER DEFAULT 0,
    last_tribulation_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 每日真气记录表
CREATE TABLE IF NOT EXISTS daily_qi_records (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    record_date DATE NOT NULL,
    steps INTEGER DEFAULT 0,
    running_distance REAL DEFAULT 0,
    cycling_distance REAL DEFAULT 0,
    exercise_duration INTEGER DEFAULT 0,
    calories INTEGER DEFAULT 0,
    sleep_hours REAL DEFAULT 0,
    qi_earned INTEGER DEFAULT 0,
    qi_bonus INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, record_date)
);

-- 突破任务表
CREATE TABLE IF NOT EXISTS breakthrough_tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    target_realm INTEGER NOT NULL,
    status VARCHAR(20) DEFAULT 'not_started',
    required_steps INTEGER DEFAULT 0,
    required_running REAL DEFAULT 0,
    required_cycling REAL DEFAULT 0,
    required_exercise INTEGER DEFAULT 0,
    current_steps INTEGER DEFAULT 0,
    current_running REAL DEFAULT 0,
    current_cycling REAL DEFAULT 0,
    current_exercise INTEGER DEFAULT 0,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 宗门表
CREATE TABLE IF NOT EXISTS sects (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    leader_id TEXT,
    level INTEGER DEFAULT 1,
    total_qi INTEGER DEFAULT 0,
    member_count INTEGER DEFAULT 0,
    max_members INTEGER DEFAULT 50,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (leader_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 宗门成员表
CREATE TABLE IF NOT EXISTS sect_members (
    id TEXT PRIMARY KEY,
    sect_id TEXT NOT NULL,
    user_id TEXT NOT NULL UNIQUE,
    role VARCHAR(20) DEFAULT 'member',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sect_id) REFERENCES sects(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 功法表
CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value REAL NOT NULL,
    required_realm INTEGER DEFAULT 0,
    price INTEGER DEFAULT 0,
    is_vip_only INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户功法表
CREATE TABLE IF NOT EXISTS user_skills (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    skill_id TEXT NOT NULL,
    level INTEGER DEFAULT 1,
    acquired_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
    UNIQUE(user_id, skill_id)
);

-- 丹药表
CREATE TABLE IF NOT EXISTS pills (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    effect_type VARCHAR(50) NOT NULL,
    effect_value REAL NOT NULL,
    duration_hours INTEGER DEFAULT 24,
    price INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户丹药表
CREATE TABLE IF NOT EXISTS user_pills (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    pill_id TEXT NOT NULL,
    quantity INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (pill_id) REFERENCES pills(id) ON DELETE CASCADE,
    UNIQUE(user_id, pill_id)
);

-- 排行榜缓存表
CREATE TABLE IF NOT EXISTS leaderboard_cache (
    id TEXT PRIMARY KEY,
    board_type VARCHAR(50) NOT NULL,
    user_id TEXT NOT NULL,
    rank INTEGER,
    score INTEGER,
    extra_data TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(board_type, user_id)
);

-- 好友关系表
CREATE TABLE IF NOT EXISTS friendships (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    friend_id TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, friend_id)
);

-- VIP会员表
CREATE TABLE IF NOT EXISTS user_vip (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    level INTEGER DEFAULT 0,
    expire_at TIMESTAMP,
    auto_renew INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 充值订单表
CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    order_type VARCHAR(50) NOT NULL,
    product_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency VARCHAR(10) DEFAULT 'CNY',
    status VARCHAR(20) DEFAULT 'pending',
    payment_method VARCHAR(50),
    transaction_id TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 用户设置表
CREATE TABLE IF NOT EXISTS user_settings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    notification_enabled INTEGER DEFAULT 1,
    tribulation_reminder INTEGER DEFAULT 1,
    friend_request_notify INTEGER DEFAULT 1,
    sect_invite_notify INTEGER DEFAULT 1,
    language VARCHAR(10) DEFAULT 'zh_CN',
    theme VARCHAR(20) DEFAULT 'auto',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 用户反馈表
CREATE TABLE IF NOT EXISTS user_feedbacks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    images TEXT,
    status VARCHAR(20) DEFAULT 'pending',
    reply TEXT,
    replied_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 法宝表
CREATE TABLE IF NOT EXISTS artifacts (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rarity VARCHAR(20) DEFAULT 'common',
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value REAL NOT NULL,
    required_realm INTEGER DEFAULT 0,
    price INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户法宝表
CREATE TABLE IF NOT EXISTS user_artifacts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    artifact_id TEXT NOT NULL,
    quantity INTEGER DEFAULT 0,
    equipped INTEGER DEFAULT 0,
    acquired_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE,
    UNIQUE(user_id, artifact_id)
);

-- 灵宠表
CREATE TABLE IF NOT EXISTS pets (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rarity VARCHAR(20) DEFAULT 'common',
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value REAL NOT NULL,
    required_realm INTEGER DEFAULT 0,
    price INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户灵宠表
CREATE TABLE IF NOT EXISTS user_pets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    pet_id TEXT NOT NULL,
    name VARCHAR(100) NOT NULL,
    level INTEGER DEFAULT 1,
    exp INTEGER DEFAULT 0,
    acquired_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
);

-- 药材表
CREATE TABLE IF NOT EXISTS herbs (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rarity VARCHAR(20) DEFAULT 'common',
    type VARCHAR(50) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    effect_value REAL NOT NULL,
    required_realm INTEGER DEFAULT 0,
    price INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户药材表
CREATE TABLE IF NOT EXISTS user_herbs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    herb_id TEXT NOT NULL,
    quantity INTEGER DEFAULT 0,
    acquired_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (herb_id) REFERENCES herbs(id) ON DELETE CASCADE,
    UNIQUE(user_id, herb_id)
);

-- 任务表
CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL,
    target_value INTEGER NOT NULL,
    reward_stones INTEGER DEFAULT 0,
    reward_qi INTEGER DEFAULT 0,
    required_realm INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户任务表
CREATE TABLE IF NOT EXISTS user_tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    progress INTEGER DEFAULT 0,
    completed INTEGER DEFAULT 0,
    claimed INTEGER DEFAULT 0,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    claimed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    UNIQUE(user_id, task_id)
);

-- 成就表
CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    target_type VARCHAR(50) NOT NULL,
    target_value INTEGER NOT NULL,
    reward_stones INTEGER DEFAULT 0,
    reward_vip_days INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户成就表
CREATE TABLE IF NOT EXISTS user_achievements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    achievement_id TEXT NOT NULL,
    progress INTEGER DEFAULT 0,
    unlocked INTEGER DEFAULT 0,
    unlocked_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
    UNIQUE(user_id, achievement_id)
);

-- 天劫类型表
CREATE TABLE IF NOT EXISTS heaven_trial_types (
    id TEXT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    type VARCHAR(20) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    realm_required INTEGER NOT NULL,
    base_reward_stones INTEGER DEFAULT 0,
    base_reward_qi INTEGER DEFAULT 0,
    required_exercise_minutes INTEGER DEFAULT 30,
    success_rate_base INTEGER DEFAULT 50,
    danger_level INTEGER DEFAULT 1,
    is_special INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户天劫记录表
CREATE TABLE IF NOT EXISTS user_heaven_trials (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    trial_type_id TEXT NOT NULL,
    trial_name VARCHAR(50) NOT NULL,
    trial_type VARCHAR(20) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    current_round INTEGER DEFAULT 0,
    total_rounds INTEGER DEFAULT 3,
    current_hp INTEGER DEFAULT 100,
    max_hp INTEGER DEFAULT 100,
    current_power INTEGER DEFAULT 50,
    defense_bonus INTEGER DEFAULT 0,
    attack_bonus INTEGER DEFAULT 0,
    realm_before INTEGER DEFAULT 0,
    realm_after INTEGER DEFAULT 0,
    reward_stones INTEGER DEFAULT 0,
    reward_qi INTEGER DEFAULT 0,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (trial_type_id) REFERENCES heaven_trial_types(id)
);

-- 天劫事件记录表
CREATE TABLE IF NOT EXISTS trial_event_logs (
    id TEXT PRIMARY KEY,
    trial_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    round_num INTEGER NOT NULL,
    event_type VARCHAR(30) NOT NULL,
    event_description TEXT,
    damage_taken INTEGER DEFAULT 0,
    damage_dealt INTEGER DEFAULT 0,
    power_change INTEGER DEFAULT 0,
    hp_change INTEGER DEFAULT 0,
    is_critical INTEGER DEFAULT 0,
    result VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (trial_id) REFERENCES user_heaven_trials(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 渡劫准备记录
CREATE TABLE IF NOT EXISTS trial_preparations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    trial_id TEXT,
    realm_target INTEGER NOT NULL,
    preparation_type VARCHAR(30) NOT NULL,
    bonus_type VARCHAR(20),
    bonus_value INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 添加索引以提升查询性能
CREATE INDEX IF NOT EXISTS idx_user_cultivation_user_id ON user_cultivation(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_qi_records_user_date ON daily_qi_records(user_id, record_date);
CREATE INDEX IF NOT EXISTS idx_breakthrough_tasks_user_id ON breakthrough_tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_sect_members_sect_id ON sect_members(sect_id);
CREATE INDEX IF NOT EXISTS idx_sect_members_user_id ON sect_members(user_id);
CREATE INDEX IF NOT EXISTS idx_user_skills_user_id ON user_skills(user_id);
CREATE INDEX IF NOT EXISTS idx_leaderboard_cache_type ON leaderboard_cache(board_type);
CREATE INDEX IF NOT EXISTS idx_leaderboard_cache_score ON leaderboard_cache(score DESC);
CREATE INDEX IF NOT EXISTS idx_friendships_user_id ON friendships(user_id);
CREATE INDEX IF NOT EXISTS idx_friendships_friend_id ON friendships(friend_id);
CREATE INDEX IF NOT EXISTS idx_user_tasks_user_id ON user_tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user_id ON user_achievements(user_id);
CREATE INDEX IF NOT EXISTS idx_user_heaven_trials_user_id ON user_heaven_trials(user_id);
CREATE INDEX IF NOT EXISTS idx_trial_event_logs_trial_id ON trial_event_logs(trial_id);
