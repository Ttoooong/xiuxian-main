/**
 * 内容包类型定义
 *
 * 所有内容 ID 必须匹配 /^[a-z0-9_-]{1,64}$/（生成器会强制校验）。
 * 英文名/英文描述可空，缺失时客户端回退中文。
 */

export type SkillType = 'internal' | 'external' | 'light_skill' | 'secret' | 'weapon';
export type SkillEffectType =
  | 'attack'
  | 'defense'
  | 'qi_rate'
  | 'crit'
  | 'hp'
  | 'pierce'
  | 'dodge'
  | 'exp_rate';
export type SkillRarity = 'common' | 'fine' | 'rare' | 'epic' | 'legend';
export type FactionType = 'orthodox' | 'unorthodox' | 'neutral' | 'sect' | 'royal';

/** 奖励载荷：数值型资源 + 可选道具 id */
export interface RewardPayload {
  exp?: number;
  silver?: number;
  gold?: number;
  qi?: number;
  hp?: number;
  itemId?: string;
}

export interface SkillDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  type: SkillType;
  effect_type: SkillEffectType;
  effect_value: number;
  level_cost: number;
  max_level: number;
  required_realm: number;
  required_sect?: string;
  rarity: SkillRarity;
  icon_path?: string;
  /** 每级效果表：{ "1": { attack: 10 }, ... } */
  skill_json?: Record<string, Record<string, number>>;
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
  skill_ids: string[];
}

export interface ManualDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  skill_id: string;
  drop_from?: string;
  rarity: SkillRarity;
  price: number;
  price_currency: 'copper' | 'silver' | 'gold';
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

export interface DungeonDrop {
  itemId: string;
  chance: number;
  qty: number;
}

export interface DungeonMonster {
  name: string;
  hp: number;
  attack: number;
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
  duration_seconds: number;
  max_daily_runs: number;
  difficulty: number;
  drop_json?: DungeonDrop[];
  monster_json?: DungeonMonster[];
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

export interface StoryDef {
  id: string;
  chapter_id: string;
  node_no: number;
  title?: string;
  title_en?: string;
  content: string;
  content_en?: string;
  options_json?: Record<string, RewardPayload>;
  is_boss?: number;
}

export interface EncounterCondition {
  realmMin?: number;
  realmMax?: number;
  mapId?: string;
  probability?: number;
}

export interface EncounterDef {
  id: string;
  name: string;
  name_en?: string;
  description: string;
  description_en?: string;
  condition_json?: EncounterCondition;
  weight: number;
  options_json?: Record<string, RewardPayload>;
  reward_json?: RewardPayload;
  is_unique?: number;
}

/** 内容包（序列化到 content/dist/content-pack.json） */
export interface ContentPack {
  version: string;
  generatedAt: string;
  sects: SectDef[];
  skills: SkillDef[];
  manuals: ManualDef[];
  maps: MapDef[];
  dungeons: DungeonDef[];
  chapters: ChapterDef[];
  stories: StoryDef[];
  encounters: EncounterDef[];
}
