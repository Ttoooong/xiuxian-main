/**
 * 武侠境界体系（Phase 3.1）
 *
 * 与修仙体系的根本区别：
 *   - 修仙：境界由「健康数据任务」（步数/跑步/骑行/运动）驱动，卡死在真人真机数据上
 *   - 武侠：境界由「修为」（放置结算产出）驱动，可离线积累 → 突破，失败有代价但可重试
 *
 * 分层结构（对齐《这就是江湖》）：
 *   丹田境 (0-2) → 罡气境 (3-5) → 真气境 (6-8) → 归元境 (9-11) → 天罡境 (12-14)
 *
 * 每阶有 3 个小层（初/中/后），共 15 阶，对应 realm_level 0-14。
 */

export type RealmStage = 'dantian' | 'gangqi' | 'zhenqi' | 'guiyuan' | 'tiangang';

/** 一个小层的境界配置 */
export interface RealmTier {
  /** realm_level 0-14 */
  level: number;
  /** 所属大层 */
  stage: RealmStage;
  /** 大层名 */
  stageName: string;
  /** 小层名（初/中/后） */
  layerName: string;
  /** 完整称号 */
  name: string;
  nameEn: string;
  /** 突破到本阶所需消耗的修为 */
  qiRequired: number;
  /** 突破成功率 0-1 */
  successRate: number;
  /** 失败时损失的修为比例 0-1 */
  failureLossRate: number;
  /** 失败后累计的「破境心得」，提升下次成功率 */
  insightPerFailure: number;
  /** 心得提供每点成功率加成 */
  insightRateBonus: number;
  /** 门派武学最高可见境界 */
  sectAccessLevel: number;
  /** 描述 */
  description: string;
}

/** 大层定义 */
export interface RealmStageDef {
  stage: RealmStage;
  name: string;
  nameEn: string;
  /** 该层的起始 level */
  from: number;
  /** 该层的结束 level */
  to: number;
  description: string;
}

export const REALM_STAGES: RealmStageDef[] = [
  {
    stage: 'dantian',
    name: '丹田境',
    nameEn: 'Dantian Realm',
    from: 0,
    to: 2,
    description: '引气入体，开辟丹田，为武学之基。',
  },
  {
    stage: 'gangqi',
    name: '罡气境',
    nameEn: 'Gangqi Realm',
    from: 3,
    to: 5,
    description: '真气外放成罡，可御物伤敌。',
  },
  {
    stage: 'zhenqi',
    name: '真气境',
    nameEn: 'Zhenqi Realm',
    from: 6,
    to: 8,
    description: '真气贯通经脉，一身修为尽显锋芒。',
  },
  {
    stage: 'guiyuan',
    name: '归元境',
    nameEn: 'Guiyuan Realm',
    from: 9,
    to: 11,
    description: '真气归元返璞，一招一式皆有法度。',
  },
  {
    stage: 'tiangang',
    name: '天罡境',
    nameEn: 'Tiangang Realm',
    from: 12,
    to: 14,
    description: '罡气化形，天人合一，已入武林绝顶。',
  },
];

/** 层内小层名 */
const LAYER_NAMES = ['初', '中', '后'];

/**
 * 15 阶境界表。
 *
 * qiRequired：突破消耗的修为（修为来自放置结算 / 副本 / 剧情）
 * successRate：基础成功率，随阶递减
 * failureLossRate：失败损失修为比例（不归零，留一线）
 * insightPerFailure / insightRateBonus：失败累计的破境心得，永久提升该阶成功率
 */
const TIER_SPECS: Array<{
  stage: RealmStage;
  stageIndex: number;
  qiRequired: number;
  successRate: number;
  failureLossRate: number;
  insightPerFailure: number;
  insightRateBonus: number;
  sectAccessLevel: number;
  description: string;
}> = [
  // 丹田境 0-2
  { stage: 'dantian', stageIndex: 0, qiRequired: 0, successRate: 1, failureLossRate: 0, insightPerFailure: 0, insightRateBonus: 0, sectAccessLevel: 0, description: '初入江湖，尚未修炼内功，仍是凡夫俗子。' },
  { stage: 'dantian', stageIndex: 1, qiRequired: 300, successRate: 0.95, failureLossRate: 0.2, insightPerFailure: 0.01, insightRateBonus: 0.03, sectAccessLevel: 0, description: '丹田初开，真气初生，可习入门武学。' },
  { stage: 'dantian', stageIndex: 2, qiRequired: 800, successRate: 0.9, failureLossRate: 0.2, insightPerFailure: 0.01, insightRateBonus: 0.03, sectAccessLevel: 1, description: '丹田渐盈，气行顺畅，可承中乘武学。' },
  // 罡气境 3-5
  { stage: 'gangqi', stageIndex: 0, qiRequired: 1800, successRate: 0.85, failureLossRate: 0.25, insightPerFailure: 0.015, insightRateBonus: 0.03, sectAccessLevel: 2, description: '真气外放成罡，一击可碎石断木。' },
  { stage: 'gangqi', stageIndex: 1, qiRequired: 3600, successRate: 0.8, failureLossRate: 0.25, insightPerFailure: 0.015, insightRateBonus: 0.03, sectAccessLevel: 3, description: '罡气纯熟，护体罡气可挡寻常刀剑。' },
  { stage: 'gangqi', stageIndex: 2, qiRequired: 6800, successRate: 0.75, failureLossRate: 0.3, insightPerFailure: 0.02, insightRateBonus: 0.03, sectAccessLevel: 4, description: '罡气大成，一派掌门之姿。' },
  // 真气境 6-8
  { stage: 'zhenqi', stageIndex: 0, qiRequired: 12000, successRate: 0.7, failureLossRate: 0.3, insightPerFailure: 0.02, insightRateBonus: 0.025, sectAccessLevel: 5, description: '真气贯通经脉，力可开碑，寻常武夫已非敌手。' },
  { stage: 'zhenqi', stageIndex: 1, qiRequired: 20000, successRate: 0.65, failureLossRate: 0.3, insightPerFailure: 0.02, insightRateBonus: 0.025, sectAccessLevel: 6, description: '真气凝于丹田，出手已有雷霆之威。' },
  { stage: 'zhenqi', stageIndex: 2, qiRequired: 32000, successRate: 0.6, failureLossRate: 0.35, insightPerFailure: 0.025, insightRateBonus: 0.025, sectAccessLevel: 7, description: '真气圆满，一方豪强。' },
  // 归元境 9-11
  { stage: 'guiyuan', stageIndex: 0, qiRequired: 52000, successRate: 0.55, failureLossRate: 0.35, insightPerFailure: 0.03, insightRateBonus: 0.02, sectAccessLevel: 8, description: '真气归元返璞，招式化繁为简。' },
  { stage: 'guiyuan', stageIndex: 1, qiRequired: 80000, successRate: 0.5, failureLossRate: 0.4, insightPerFailure: 0.03, insightRateBonus: 0.02, sectAccessLevel: 9, description: '归元有成，江湖中已是一方高手。' },
  { stage: 'guiyuan', stageIndex: 2, qiRequired: 120000, successRate: 0.45, failureLossRate: 0.4, insightPerFailure: 0.035, insightRateBonus: 0.02, sectAccessLevel: 10, description: '归元大成，寻常宗派已不敢轻犯。' },
  // 天罡境 12-14
  { stage: 'tiangang', stageIndex: 0, qiRequired: 190000, successRate: 0.4, failureLossRate: 0.45, insightPerFailure: 0.04, insightRateBonus: 0.015, sectAccessLevel: 11, description: '罡气化形，天人合一之始。' },
  { stage: 'tiangang', stageIndex: 1, qiRequired: 300000, successRate: 0.35, failureLossRate: 0.45, insightPerFailure: 0.04, insightRateBonus: 0.015, sectAccessLevel: 12, description: '天罡初成，武林之中已少有敌手。' },
  { stage: 'tiangang', stageIndex: 2, qiRequired: 500000, successRate: 0.3, failureLossRate: 0.5, insightPerFailure: 0.05, insightRateBonus: 0.015, sectAccessLevel: 13, description: '天罡地煞，一念之间可决生死，武林绝顶。' },
];

/** 15 阶境界表（realm_level 0-14） */
export const REALM_TIERS: RealmTier[] = TIER_SPECS.map((spec, index) => {
  const stageDef = REALM_STAGES.find((s) => s.stage === spec.stage)!;
  const layerName = LAYER_NAMES[spec.stageIndex];
  return {
    level: index,
    stage: spec.stage,
    stageName: stageDef.name,
    layerName,
    name: `${stageDef.name}${layerName}`,
    nameEn: `${stageDef.nameEn} ${layerName}`,
    qiRequired: spec.qiRequired,
    successRate: spec.successRate,
    failureLossRate: spec.failureLossRate,
    insightPerFailure: spec.insightPerFailure,
    insightRateBonus: spec.insightRateBonus,
    sectAccessLevel: spec.sectAccessLevel,
    description: spec.description,
  };
});

/** 最高境界 */
export const MAX_REALM_LEVEL = REALM_TIERS.length - 1;

/**
 * 境界属性基表（Phase 3.2）
 *
 * 之前的 REALM_BASE 只到第 10 阶，导致 11-14 阶（天罡境）没有属性成长，
 * 60 章主线所需的 realm 0-14 无法完整支撑。
 *
 * 公式：
 *   attack  = base.attack * (1 + level * growth.attack)
 *   defense = base.defense * (1 + level * growth.defense)
 *   hp      = base.hp * (1 + level * growth.hp)
 *   qiRate  = base.qiRate * (1 + level * growth.qiRate)
 *
 * growth 为每阶的线性成长系数。
 */
export interface RealmBaseStats {
  attack: number;
  defense: number;
  hp: number;
  qiRate: number;
}

/** 每阶成长系数 */
export const REALM_GROWTH = {
  attack: 0.28,
  defense: 0.24,
  hp: 0.26,
  qiRate: 0.18,
};

/** 第 0 阶（凡人）基值 */
const REALM_BASE_ORIGIN: RealmBaseStats = {
  attack: 10,
  defense: 8,
  hp: 100,
  qiRate: 5,
};

/**
 * 生成 15 阶的属性基表。
 * 阶数越高属性越强，且高阶的绝对增益更大（保持越级挑战的可能性）。
 */
export const REALM_BASE: RealmBaseStats[] = REALM_TIERS.map((tier, level) => {
  const g = REALM_GROWTH;
  // 高阶额外乘以 1 + level * 0.05 的系数，避免高阶属性过于线性
  const scale = 1 + level * 0.05;
  return {
    attack: Math.round(REALM_BASE_ORIGIN.attack * (1 + level * g.attack) * scale),
    defense: Math.round(REALM_BASE_ORIGIN.defense * (1 + level * g.defense) * scale),
    hp: Math.round(REALM_BASE_ORIGIN.hp * (1 + level * g.hp) * scale),
    qiRate: Math.round(REALM_BASE_ORIGIN.qiRate * (1 + level * g.qiRate) * scale),
  };
});

/** 取指定阶的属性基表；越界回退到最后一阶 */
export function realmBase(level: number): RealmBaseStats {
  const idx = Math.max(0, Math.min(MAX_REALM_LEVEL, Math.floor(level)));
  return REALM_BASE[idx];
}

/** 取指定阶的境界配置；越界回退到最后一阶 */
export function realmTier(level: number): RealmTier {
  const idx = Math.max(0, Math.min(MAX_REALM_LEVEL, Math.floor(level)));
  return REALM_TIERS[idx];
}

/** 下一阶配置；已满级返回 null */
export function nextRealmTier(level: number): RealmTier | null {
  if (level >= MAX_REALM_LEVEL) return null;
  return REALM_TIERS[Math.floor(level) + 1];
}

/**
 * 计算实际突破成功率。
 *
 * @param level 当前境界阶（目标阶 - 1）
 * @param insight 累计破境心得（失败次数累加）
 * @param bonus 额外成功率加成（丹药/装备/宠物），0-1
 */
export function breakthroughSuccessRate(level: number, insight: number, bonus = 0): number {
  const tier = realmTier(level);
  const rate = tier.successRate + insight * tier.insightRateBonus + bonus;
  return Math.max(0, Math.min(1, rate));
}

/** 是否已达最高境界 */
export function isMaxRealm(level: number): boolean {
  return level >= MAX_REALM_LEVEL;
}
