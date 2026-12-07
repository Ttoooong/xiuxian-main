/**
 * 武侠内容包类型定义
 *
 * 内容包（content pack）由 scripts/build-content.ts 从 content/*.ts 源生成
 * dist/content-pack.json，再由 ContentSeeder 幂等写入数据库。
 *
 * 所有内容 ID 必须匹配 /^[a-z0-9_-]{1,64}$/（见 scripts/build-content.ts 的 ID_PATTERN）。
 */

/** 武学类型 */
export type SkillType = 'internal' | 'external' | 'light_skill' | 'secret' | 'weapon';

/** 武学效果类型（决定图标分类与战力派生） */
export type SkillEffectType =
  | 'attack'
  | 'defense'
  | 'qi_rate'
  | 'crit'
  | 'hp'
  | 'pierce'
  | 'dodge'
  | 'exp_rate';

/** 稀有度 */
export type SkillRarity = 'common' | 'fine' | 'rare' | 'epic' | 'legend';

/** 门派类型 */
export type FactionType = 'orthodox' | 'unorthodox' | 'neutral' | 'sect' | 'royal';

/** 奖励载荷 */
export interface RewardPayload {
  exp?: number;
  silver?: number;
  gold?: number;
  qi?: number;
  hp?: number;
  itemId?: string;
}

/** 等级表：每一级的效果数值 */
export type LevelTable = Record<string, number>;

/** 武学定义 */
export interface SkillDef {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  /** 所属门派 id；散功（江湖散人）为空 */
  sect?: string;
  type: SkillType;
  effectType: SkillEffectType;
  rarity: SkillRarity;
  /** 需求境界（0-14 阶） */
  realmRequired: number;
  /** 满级 */
  maxLevel: number;
  /** 每级升级消耗的修为基数 */
  levelCost: number;
  /** 1 级效果值 */
  effectValue: number;
  /** 等级表（键为 level 字符串） */
  levels?: LevelTable;
  /** 是否只对 VIP 开放 */
  isVipOnly?: boolean;
  /** 归属的招式系列 */
  school?: string;
}

/** 秘籍定义 */
export interface ManualDef {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  /** 对应武学 id */
  skillId: string;
  rarity: SkillRarity;
  /** 需求境界 */
  realmRequired: number;
  /** 购买价格 */
  price: number;
  priceCurrency: 'copper' | 'silver' | 'gold';
  /** 组合秘籍：包含多门武学 */
  skillIds?: string[];
}

/** 门派定义 */
export interface SectDef {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  type: FactionType;
  /** 掌门/代表人物 */
  leader?: string;
  /** 驻地 */
  location?: string;
  /** 门规 */
  motto?: string;
  /** 传承武学 id 列表 */
  skillIds: string[];
}

/** 地图定义 */
export interface MapDef {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  /** 顺序 */
  order: number;
  /** 需求境界 */
  realmRequired: number;
  /** 所属大章 */
  chapterNo: number;
}

/** 副本定义 */
export interface DungeonDef {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  mapId: string;
  /** 需求境界 */
  realmRequired: number;
  /** 需求战力 */
  powerRequired: number;
  /** 每日次数上限 */
  dailyLimit: number;
  /** 掉落 */
  drop?: RewardPayload;
  /** 怪物配置 */
  monster?: MonsterDef;
  /** 首次通关额外掉落 */
  firstClearDrop?: RewardPayload;
  /** 剧情节点 id（通关后解锁剧情） */
  storyId?: string;
}

/** 怪物配置 */
export interface MonsterDef {
  name: string;
  level: number;
  hp: number;
  attack: number;
  defense: number;
  crit: number;
  dodge: number;
  /** 使用的武学 id */
  skillIds?: string[];
  /** 回合数上限 */
  maxRounds?: number;
  /** 战斗描述 */
  desc?: string;
}

/** 章节定义 */
export interface ChapterDef {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  /** 章节序号 1-60 */
  chapterNo: number;
  /** 所属弧 */
  arc: string;
  /** 需求境界 */
  realmRequired: number;
  /** 地图 id */
  mapId: string;
}

/** 剧情节点定义 */
export interface StoryDef {
  id: string;
  chapterId: string;
  chapterNo: number;
  /** 节点序号 */
  seq: number;
  name: string;
  nameEn?: string;
  /** 正文 */
  content: string;
  /** 场景描述 */
  scene?: string;
  /** 选项：每个选项独立结算奖励 */
  options: StoryOptionDef[];
  /** 是否 Boss 节点 */
  isBoss: boolean;
  /** 需求境界 */
  realmRequired: number;
  /** 奖励 */
  reward?: RewardPayload;
}

/** 剧情选项 */
export interface StoryOptionDef {
  id: string;
  text: string;
  /** 选项描述（结果叙述） */
  result: string;
  /** 奖励 */
  reward?: RewardPayload;
  /** 是否隐藏选项（隐藏武学） */
  hidden?: boolean;
  /** 需要的条件（战力/境界） */
  requirePower?: number;
  requireRealm?: number;
}

/** 奇遇定义 */
export interface EncounterDef {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  /** 触发条件 */
  condition: {
    realmMin?: number;
    realmMax?: number;
    mapId?: string;
    /** 触发概率 0-1 */
    probability: number;
  };
  /** 结果叙述 */
  outcome: string;
  /** 选项 */
  options: EncounterOptionDef[];
  /** 是否唯一（只触发一次） */
  isUnique: boolean;
}

/** 奇遇选项 */
export interface EncounterOptionDef {
  id: string;
  text: string;
  result: string;
  reward?: RewardPayload;
  weight: number;
}

/** 内容包元信息 */
export interface ContentPackMeta {
  /** 内容版本号（内容变更时自增） */
  version: number;
  /** 生成时间 */
  generatedAt: string;
  description: string;
}

/** 完整内容包 */
export interface ContentPack {
  meta: ContentPackMeta;
  sects: SectDef[];
  skills: SkillDef[];
  manuals: ManualDef[];
  maps: MapDef[];
  dungeons: DungeonDef[];
  chapters: ChapterDef[];
  stories: StoryDef[];
  encounters: EncounterDef[];
}
