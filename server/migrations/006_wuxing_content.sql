-- ============================================================
-- 武侠内容层 DDL（Phase 0 + Phase 3.1）
--
-- 原则（来自既有 execSqlBatch 的行为）：
--   只 CREATE TABLE，不 ALTER 既有表 —— 新表天然幂等，
--   修改既有表结构会抛错中断启动，必须走 version 14+ 的迁移。
--
-- 内容表统一使用「稳定内容 ID」作为主键，配合每次启动的
-- upsert-by-id 实现幂等同步（绕开 initBaseData 的 seed-once 陷阱）。
-- ============================================================

-- 内容包版本表：记录当前内容包的哈希版本
CREATE TABLE IF NOT EXISTS content_pack_versions (
    id VARCHAR(36) PRIMARY KEY,
    version BIGINT NOT NULL COMMENT '内容包版本号（内容哈希）',
    description VARCHAR(255),
    item_count INT DEFAULT 0 COMMENT '本次内容总条数',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 门派
CREATE TABLE IF NOT EXISTS game_sects (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NULL,
    description TEXT,
    type VARCHAR(20) NOT NULL COMMENT 'orthodox|unorthodox|neutral|sect|royal',
    leader VARCHAR(100),
    location VARCHAR(100),
    motto VARCHAR(255),
    skill_ids JSON NOT NULL COMMENT '传承武学 id 列表',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_sect_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 武学
CREATE TABLE IF NOT EXISTS game_skills (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NULL,
    description TEXT,
    sect_id VARCHAR(64) NULL COMMENT '所属门派，江湖散功为 NULL',
    type VARCHAR(20) NOT NULL COMMENT 'internal|external|light_skill|secret|weapon',
    effect_type VARCHAR(20) NOT NULL COMMENT 'attack|defense|qi_rate|crit|hp|pierce|dodge|exp_rate',
    rarity VARCHAR(20) NOT NULL COMMENT 'common|fine|rare|epic|legend',
    realm_required INT DEFAULT 0,
    max_level INT DEFAULT 10,
    level_cost INT DEFAULT 100 COMMENT '每级升级消耗修为基数',
    effect_value DECIMAL(12,3) DEFAULT 0 COMMENT '1 级效果值',
    skill_json JSON NOT NULL COMMENT '等级表等完整定义',
    school VARCHAR(100),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_skill_sect (sect_id),
    INDEX idx_skill_effect (effect_type),
    INDEX idx_skill_rarity (rarity),
    INDEX idx_skill_realm (realm_required)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 秘籍
CREATE TABLE IF NOT EXISTS game_manuals (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NULL,
    description TEXT,
    skill_id VARCHAR(64) NOT NULL COMMENT '对应武学 id',
    skill_ids JSON NULL COMMENT '组合秘籍：多门武学 id',
    rarity VARCHAR(20) NOT NULL,
    realm_required INT DEFAULT 0,
    price INT DEFAULT 0,
    price_currency VARCHAR(20) DEFAULT 'copper' COMMENT 'copper|silver|gold',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_manual_skill (skill_id),
    INDEX idx_manual_rarity (rarity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 地图
CREATE TABLE IF NOT EXISTS game_maps (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NULL,
    description TEXT,
    sort_order INT DEFAULT 0,
    realm_required INT DEFAULT 0,
    chapter_no INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_map_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 副本
CREATE TABLE IF NOT EXISTS game_dungeons (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NULL,
    description TEXT,
    map_id VARCHAR(64) NOT NULL,
    realm_required INT DEFAULT 0,
    power_required INT DEFAULT 0,
    daily_limit INT DEFAULT 3,
    drop_json JSON NULL COMMENT '掉落配置',
    first_clear_drop_json JSON NULL,
    monster_json JSON NULL COMMENT '怪物配置（回合制战斗用）',
    story_id VARCHAR(64) NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_dungeon_map (map_id),
    INDEX idx_dungeon_realm (realm_required)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 章节
CREATE TABLE IF NOT EXISTS game_chapters (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NULL,
    description TEXT,
    chapter_no INT NOT NULL,
    arc VARCHAR(50) COMMENT '所属大弧',
    realm_required INT DEFAULT 0,
    map_id VARCHAR(64),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_chapter_no (chapter_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 剧情节点
CREATE TABLE IF NOT EXISTS game_stories (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    chapter_id VARCHAR(64) NOT NULL,
    chapter_no INT NOT NULL,
    seq INT NOT NULL COMMENT '章内节点序号',
    name VARCHAR(150) NOT NULL,
    name_en VARCHAR(150) NULL,
    content TEXT,
    scene VARCHAR(100),
    options_json JSON NOT NULL COMMENT '选项列表',
    is_boss INT DEFAULT 0,
    realm_required INT DEFAULT 0,
    reward_json JSON NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_story_chapter (chapter_id, seq),
    INDEX idx_story_chapter_no (chapter_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 奇遇
CREATE TABLE IF NOT EXISTS game_encounters (
    id VARCHAR(64) PRIMARY KEY COMMENT '稳定内容 ID',
    name VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NULL,
    description TEXT,
    condition_json JSON NOT NULL COMMENT '触发条件：境界/地图/概率',
    outcome TEXT,
    options_json JSON NOT NULL,
    is_unique INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_encounter_unique (is_unique)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- Phase 3.1：武侠境界体系（修为驱动突破）
--
-- 与 user_cultivation 的关系：
--   user_cultivation.realm_level 仍是修仙境界（健康数据驱动），保持不动；
--   新表 user_wuxing_realm 承载武侠境界（修为驱动），两者互不干扰。
--   副本/剧情/武学的境界门槛一律按武侠阶（0-14）判定。
-- ============================================================

CREATE TABLE IF NOT EXISTS user_wuxing_realm (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    realm_level INT DEFAULT 0 COMMENT '武侠阶 0-14',
    realm_name VARCHAR(50) DEFAULT '凡人',
    stage VARCHAR(20) DEFAULT 'dantian' COMMENT 'dantian|gangqi|zhenqi|guiyuan|tiangang',
    cultivation_exp DECIMAL(20,2) DEFAULT 0 COMMENT '累计修为（突破消耗）',
    insight INT DEFAULT 0 COMMENT '破境心得（失败累计，永久提升成功率）',
    breakthrough_attempts INT DEFAULT 0 COMMENT '累计突破尝试次数',
    success_count INT DEFAULT 0 COMMENT '累计成功突破次数',
    fail_count INT DEFAULT 0 COMMENT '累计失败次数',
    last_breakthrough_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 突破历史（用于战斗日志 / 客户端展示）
CREATE TABLE IF NOT EXISTS user_realm_breakthroughs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    from_realm INT NOT NULL,
    to_realm INT NOT NULL,
    success INT NOT NULL COMMENT '1=成功 0=失败',
    roll DOUBLE NOT NULL COMMENT '本次成功率判定值',
    rate DOUBLE NOT NULL COMMENT '本次实际成功率',
    cost_exp DECIMAL(20,2) NOT NULL COMMENT '消耗修为',
    lost_exp DECIMAL(20,2) DEFAULT 0 COMMENT '失败损失的修为',
    insight_gained INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_realm_bt_user (user_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- Phase 0/1：放置内核 + 剧情进度
-- ============================================================

CREATE TABLE IF NOT EXISTS user_idle_state (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    cultivation_exp DECIMAL(20,2) DEFAULT 0 COMMENT '修为累计（放置产出）',
    last_settled_at DATETIME NOT NULL COMMENT '上次结算时间（乐观锁基准）',
    offline_hours DECIMAL(10,2) DEFAULT 0 COMMENT '上次结算覆盖的离线小时数',
    power INT DEFAULT 0 COMMENT '战力快照（派生值，仅供查询）',
    power_json JSON NULL COMMENT '战力构成明细',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 玩家已习得的武学
CREATE TABLE IF NOT EXISTS user_martial_skills (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    skill_id VARCHAR(64) NOT NULL,
    level INT DEFAULT 1,
    exp_points INT DEFAULT 0 COMMENT '已投入的修为点数',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_martial_user_skill (user_id, skill_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 玩家已拥有的秘籍
CREATE TABLE IF NOT EXISTS user_manuals (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    manual_id VARCHAR(64) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_manual_user (user_id, manual_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 玩家门派归属
CREATE TABLE IF NOT EXISTS user_faction (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    faction_id VARCHAR(64) NOT NULL COMMENT 'game_sects.id',
    contribution INT DEFAULT 0 COMMENT '门派贡献',
    position VARCHAR(50) DEFAULT '弟子' COMMENT '门派职位',
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 副本通关记录
CREATE TABLE IF NOT EXISTS user_dungeon_runs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    dungeon_id VARCHAR(64) NOT NULL,
    run_date DATE NOT NULL COMMENT '用于每日次数限制',
    cleared INT DEFAULT 0,
    run_count INT DEFAULT 1,
    last_reward_json JSON NULL,
    last_battle_log JSON NULL COMMENT '回合制战斗日志',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_dungeon_run_user (user_id, dungeon_id, run_date),
    INDEX idx_dungeon_run_date (run_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 剧情进度
CREATE TABLE IF NOT EXISTS user_story_progress (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    story_id VARCHAR(64) NOT NULL,
    chapter_no INT DEFAULT 0,
    option_id VARCHAR(64) NULL COMMENT '选择的选项',
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_story_user (user_id, story_id),
    INDEX idx_story_progress_user (user_id, chapter_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 奇遇触发记录（保证唯一奇遇只触发一次）
CREATE TABLE IF NOT EXISTS user_encounters (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    encounter_id VARCHAR(64) NOT NULL,
    option_id VARCHAR(64) NULL,
    triggered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_encounter_user (user_id, encounter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
