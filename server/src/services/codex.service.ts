import { contentRepository } from '../models/content.repository';
import { idleRepository } from '../models/idle.repository';
import { powerService } from './power.service';
import { NotFoundError } from '../utils/errors';
import db from '../models/database';

/**
 * 武学/秘籍图鉴服务
 *
 * 与 idle.service 的区别：
 *   idle.service —— 操作（修炼、用秘籍），会改状态
 *   本服务      —— 查询（图鉴），只读
 *
 * 图鉴要回答三个问题：
 *   1. 这门武学是什么（名称、效果、层级）
 *   2. 我能不能学（境界够不够、有没有秘籍、属于哪个门派）
 *   3. 我现在什么水平（已习得？几级？当前效果多少）
 */

export interface MartialCodexEntry {
  skillId: string;
  name: string;
  description: string | null;
  /** 武学类型：internal 内功 / external 外功 / light_skill 轻功 / secret 秘技 / weapon 兵器 */
  type: string;
  /** 效果类型：attack / defense / qi_rate / crit / hp / pierce / dodge / exp_rate */
  effectType: string;
  /** 1 级效果值 */
  effectValue: number;
  /** 当前等级下的实际效果值（未习得则等于 1 级值） */
  currentEffect: number;
  rarity: string;
  requiredRealm: number;
  requiredSect: string | null;
  /** 归属门派名称（便于客户端按门派分组） */
  sectName: string | null;
  maxLevel: number;
  /** 升级到下一级所需修为 */
  levelCost: number;
  iconPath: string | null;
  /** 是否已习得 */
  learned: boolean;
  /** 当前等级（未习得为 0） */
  level: number;
  /** 是否已满级 */
  maxed: boolean;
  /** 境界是否达标 */
  realmOk: boolean;
  /** 是否已拥有对应秘籍（无秘籍来源时为 true） */
  manualOwned: boolean;
  /** 是否可以修炼（已习得 + 未满级 + 境界够） */
  canTrain: boolean;
  /** 当前修为是否够付这一级 */
  affordable: boolean;
}

export interface ManualCodexEntry {
  manualId: string;
  name: string;
  description: string | null;
  skillId: string;
  skillName: string;
  rarity: string;
  requiredRealm: number;
  iconPath: string | null;
  /** 价格（按 price_currency 计） */
  price: number;
  priceCurrency: string;
  /** 可掉落该秘籍的副本 id */
  dropFrom: string | null;
  /** 可掉落该秘籍的副本名称 */
  dropFromName: string | null;
  /** 是否已拥有 */
  owned: boolean;
  /** 拥有后对应的武学是否已习得 */
  skillLearned: boolean;
  /** 境界是否达标 */
  realmOk: boolean;
  /** 是否可用（拥有 + 境界够 + 对应武学未习得） */
  usable: boolean;
}

/** 玩家境界 */
async function getRealmLevel(userId: string): Promise<number> {
  const row = await db.get(
    'SELECT realm_level FROM user_cultivation WHERE user_id = ?',
    [userId],
  );
  return row ? Number(row.realm_level) || 0 : 0;
}

/** 计算某武学在指定等级下的效果值 */
function effectAtLevel(skillJson: string | null, effectType: string, level: number, fallback: number): number {
  if (!skillJson) return fallback;
  try {
    const table = JSON.parse(skillJson) as Record<string, Record<string, number>>;
    const row = table[String(level)] ?? table['1'];
    const value = row?.[effectType];
    return typeof value === 'number' ? value : fallback;
  } catch {
    return fallback;
  }
}

/**
 * 武学图鉴（全部武学 + 玩家状态）
 */
export async function getMartialCodex(userId: string): Promise<MartialCodexEntry[]> {
  const realmLevel = await getRealmLevel(userId);
  const allSkills = await contentRepository.findAllSkills();
  const ownedSkills = await idleRepository.findMartialSkills(userId);
  const ownedManuals = new Set(await idleRepository.findManuals(userId));
  const state = await idleRepository.findOrCreate(userId);

  const levelById = new Map(ownedSkills.map((s) => [s.skill_id, s.level]));

  // 秘籍 → 武学 的反查表：判断某个武学是否有秘籍来源
  const allManuals = await contentRepository.findAllManuals();
  const manualBySkill = new Map<string, string>();
  for (const m of allManuals) {
    if (!manualBySkill.has(m.skill_id)) manualBySkill.set(m.skill_id, m.id);
  }

  const sects = await contentRepository.findAllSects();
  const sectNameById = new Map(sects.map((s) => [s.id, s.name]));

  return allSkills.map((skill) => {
    const level = levelById.get(skill.id) ?? 0;
    const learned = level > 0;
    const maxed = learned && level >= skill.max_level;
    const realmOk = realmLevel >= skill.required_realm;

    const manualId = manualBySkill.get(skill.id);
    const manualOwned = manualId ? ownedManuals.has(manualId) : true;

    // 升级消耗与既有修炼逻辑一致：level_cost × 1.5^(level-1)
    const levelCost = learned && !maxed
      ? Math.floor(skill.level_cost * Math.pow(1.5, level - 1))
      : skill.level_cost;

    const canTrain = learned && !maxed && realmOk;
    const affordable = canTrain && state.cultivation_exp >= levelCost;

    return {
      skillId: skill.id,
      name: skill.name,
      description: skill.description,
      type: skill.type,
      effectType: skill.effect_type,
      effectValue: skill.effect_value,
      currentEffect: effectAtLevel(skill.skill_json, skill.effect_type, learned ? level : 1, skill.effect_value),
      rarity: skill.rarity,
      requiredRealm: skill.required_realm,
      requiredSect: skill.required_sect,
      sectName: skill.required_sect ? (sectNameById.get(skill.required_sect) ?? null) : null,
      maxLevel: skill.max_level,
      levelCost,
      iconPath: skill.icon_path,
      learned,
      level,
      maxed,
      realmOk,
      manualOwned,
      canTrain,
      affordable,
    };
  });
}

/**
 * 秘籍图鉴（全部秘籍 + 玩家状态）
 */
export async function getManualCodex(userId: string): Promise<ManualCodexEntry[]> {
  const realmLevel = await getRealmLevel(userId);
  const allManuals = await contentRepository.findAllManuals();
  const allSkills = await contentRepository.findAllSkills();
  const skillNameById = new Map(allSkills.map((s) => [s.id, s.name]));

  const ownedManuals = new Set(await idleRepository.findManuals(userId));
  const ownedSkills = new Set((await idleRepository.findMartialSkills(userId)).map((s) => s.skill_id));

  const dungeons = await contentRepository.findAllDungeons();
  const dungeonNameById = new Map(dungeons.map((d) => [d.id, d.name]));

  return allManuals.map((manual) => {
    const owned = ownedManuals.has(manual.id);
    const skillLearned = ownedSkills.has(manual.skill_id);
    const realmOk = realmLevel >= manual.required_realm;
    return {
      manualId: manual.id,
      name: manual.name,
      description: manual.description,
      skillId: manual.skill_id,
      skillName: skillNameById.get(manual.skill_id) ?? manual.skill_id,
      rarity: manual.rarity,
      requiredRealm: manual.required_realm,
      iconPath: manual.icon_path,
      price: manual.price,
      priceCurrency: manual.price_currency,
      dropFrom: manual.drop_from,
      dropFromName: manual.drop_from ? (dungeonNameById.get(manual.drop_from) ?? null) : null,
      owned,
      skillLearned,
      realmOk,
      usable: owned && realmOk && !skillLearned,
    };
  });
}

/**
 * 单门武学详情
 */
export async function getMartialDetail(userId: string, skillId: string): Promise<MartialCodexEntry> {
  const codex = await getMartialCodex(userId);
  const entry = codex.find((c) => c.skillId === skillId);
  if (!entry) throw new NotFoundError('武学不存在');
  return entry;
}

/**
 * 当前战力的构成明细（供客户端展示「战力从哪来」）
 */
export async function getPowerBreakdown(userId: string): Promise<{
  power: number;
  attack: number;
  defense: number;
  hp: number;
  qiRate: number;
  contributions: Array<{ source: string; effectType: string; value: number }>;
}> {
  const realmLevel = await getRealmLevel(userId);
  const row = await db.get('SELECT faction_id FROM user_faction WHERE user_id = ?', [userId]);
  const sectId = row ? row.faction_id : null;

  const skills = await idleRepository.findMartialSkills(userId);
  const breakdown = await powerService.compute(realmLevel, sectId, skills);
  return breakdown;
}
