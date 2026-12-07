/**
 * 内容包类型定义
 *
 * 内容源是纯数据（无副作用），由 scripts/build-content.ts 编译为
 * content/dist/*.json，再由 ContentSeeder 在启动时 upsert 进 MySQL。
 *
 * ID 约定：只允许小写字母、数字、下划线、连字符（[a-z0-9_-]），
 * 因为 pool.query 会把参数内联进 SQL 字符串，服务端入库前会做白名单校验。
 */

export type SkillType =
  | 'internal' // 内功
  | 'external' // 外功
  | 'light_skill' // 轻功
  | 'secret' // 绝学
  | 'weapon'; // 兵器

export type SkillEffectType =
  | 'attack' // 攻击
  | 'defense' // 防御
  | 'qi_rate' // 每分钟修为
  | 'crit' // 暴击率
  | 'hp' // 气血
  | 'pierce' // 破防
  | 'dodge' // 闪避
  | 'exp_rate'; // 修为加成

export type SkillRarity = 'common' | 'fine' | 'rare' | 'epic' | 'legend';

export type FactionType =
  | 'orthodox' // 正道
  | 'unorthodox' // 邪道
  | 'neutral' // 中立
  | 'sect' // 帮派
  | 'royal'; // 官府

export interface SkillDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  type: SkillType;
  effect_type: SkillEffectType;
  /** 1 级时的基础效果值 */
  effect_value: number;
  /** 每级消耗的修为 */
  level_cost: number;
  max_level: number;
  required_realm: number;
  /** 限定门派（空表示通用） */
  required_sect?: string;
  rarity: SkillRarity;
  /** 对应 AI 资产路径，如 assets/images/skills/jiuyang_shengong/01_....jpeg */
  icon_path?: string;
  /** 数值表 { "1": { "attack": 10 }, "2": { "attack": 12 } } */
  skill_json?: Record<string, Record<string, number>>;
  /** 是否 VIP 专属（0/1，对应 DB INT） */
  is_vip_only?: number;
}

export interface SectDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  emblem?: string;
  faction_type: FactionType;
  base_attack: number;
  base_defense: number;
  base_qi_rate: number;
  recruit_cost: number;
  required_realm: number;
  max_members: number;
  /** 该门派专属武学 id 列表 */
  skill_ids: string[];
}

export interface ManualDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  /** 对应 game_skills.id */
  skill_id: string;
  /** 可掉落的副本 id */
  drop_from?: string;
  rarity: SkillRarity;
  price: number;
  price_currency: string;
  required_realm: number;
  icon_path?: string;
}

export interface MapDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  background?: string;
  required_realm: number;
}

export interface DungeonDef {
  id: string;
  map_id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  required_realm: number;
  recommended_power: number;
  base_qi_reward: number;
  base_exp_reward: number;
  base_silver: number;
  /** 挂机通关耗时（秒） */
  duration_seconds: number;
  max_daily_runs: number;
  difficulty: number;
  /** [{ itemId, chance, qty }] */
  drop_json?: Array<{ itemId: string; chance: number; qty: number }>;
  monster_json?: Array<{ name: string; hp: number; attack: number }>;
}

export interface ChapterDef {
  id: string;
  chapter_no: number;
  title: string;
  title_en?: string;
  summary: string;
  summary_en?: string;
  required_realm: number;
}

/**
 * 奖励载荷
 * 数值项为资源数量（exp/silver/gold/qi/hp），字符串项为掉落物 id（itemId）。
 */
export interface RewardPayload {
  exp?: number;
  silver?: number;
  gold?: number;
  qi?: number;
  hp?: number;
  itemId?: string;
}

export interface StoryDef {
  id: string;
  chapter_id: string;
  node_no: number;
  title?: string;
  title_en?: string;
  content: string;
  content_en?: string;
  /** [{ text, nextNodeId, rewardJson }] */
  options_json?: Array<{
    text: string;
    text_en?: string;
    nextNodeId?: string;
    rewardJson?: RewardPayload;
  }>;
  /** 是否 Boss 节点（0/1，对应 DB INT） */
  is_boss?: number;
}

export interface EncounterDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  /** { realmMin, realmMax, mapId, probability } */
  condition_json?: {
    realmMin?: number;
    realmMax?: number;
    mapId?: string;
    probability?: number;
  };
  weight: number;
  options_json?: Array<{
    text: string;
    text_en?: string;
    rewardJson?: RewardPayload;
  }>;
  /** { exp, silver, qi, itemId } */
  reward_json?: RewardPayload;
  /** 是否全角色唯一（0/1，对应 DB INT） */
  is_unique?: number;
}
