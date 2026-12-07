import { realmBase, RealmBaseStats } from '../content/realms';
import { idleRepository } from '../models/idle.repository';
import { contentRepository } from '../models/content.repository';
import { wuxingRealmRepository } from '../models/wuxing-realm.repository';

/**
 * 战力计算服务
 *
 * 核心语义（重要）：战力是**派生值**，必须重算，不可累加。
 *   power = round(attack * 2 + defense * 2 + hp * 0.1 + qiRate * 1.5)
 *
 * 门派加成：user_faction 记录玩家所属门派，基础倍率按门派类型区分。
 */

/** 战力构成明细 */
export interface PowerBreakdown {
  attack: number;
  defense: number;
  hp: number;
  qiRate: number;
  power: number;
  /** 各项贡献来源 */
  contributions: {
    realm: number;
    skills: number;
    faction: number;
  };
  /** 境界基础值 */
  realmBase: RealmBaseStats;
  /** 门派 id（无门派为 null） */
  factionId: string | null;
  /** 门派加成倍率 */
  factionBonus: number;
}

/** 门派类型加成倍率 */
const FACTION_BONUS: Record<string, number> = {
  orthodox: 1.05,
  unorthodox: 1.08,
  neutral: 1.03,
  sect: 1.06,
  royal: 1.04,
};

/** 效果类型 → 战力权重 */
const EFFECT_WEIGHT: Record<string, number> = {
  attack: 2,
  defense: 2,
  hp: 0.1,
  qi_rate: 1.5,
  crit: 12,
  pierce: 8,
  dodge: 8,
  exp_rate: 0,
};

/** 从 skill_json 取出指定等级的效果值；JSON 损坏时回退 effect_value */
export function effectAtLevel(skill: any, level: number): number {
  const lv = Math.max(1, Math.floor(level));
  try {
    const parsed = typeof skill.skill_json === 'string' ? JSON.parse(skill.skill_json) : skill.skill_json;
    const table = parsed?.levels;
    if (table && typeof table === 'object') {
      const v = table[String(lv)] ?? table[String(Math.min(lv, parsed.maxLevel ?? lv))];
      if (typeof v === 'number' && !Number.isNaN(v)) return v;
    }
  } catch {
    // JSON 损坏 → 回退
  }
  const fallback = typeof skill.effect_value === 'string'
    ? parseFloat(skill.effect_value)
    : skill.effect_value;
  return typeof fallback === 'number' && !Number.isNaN(fallback) ? fallback : 0;
}

export class PowerService {
  /**
   * 计算战力
   * @param realmLevel 武侠境界阶 0-14
   * @param sectId 门派 id（可为 null）
   * @param martialSkills 已习得的武学（含 level 与 effect_type）
   */
  compute(
    realmLevel: number,
    sectId: string | null | undefined,
    martialSkills: Array<{ skill_id: string; level: number }>
  ): PowerBreakdown {
    const base = realmBase(realmLevel);

    // ---- 境界基础战力 ----
    const realmPower = this.statsPower(base);

    // ---- 武学加成 ----
    let attack = base.attack;
    let defense = base.defense;
    let hp = base.hp;
    let qiRate = base.qiRate;

    let critBonus = 0;
    let pierceBonus = 0;
    let dodgeBonus = 0;

    for (const ms of martialSkills) {
      const skill = skillCache.get(ms.skill_id);
      if (!skill) continue;
      const effect = effectAtLevel(skill, ms.level);
      switch (skill.effect_type) {
        case 'attack':
          attack += effect;
          break;
        case 'defense':
          defense += effect;
          break;
        case 'hp':
          hp += effect;
          break;
        case 'qi_rate':
          qiRate += effect;
          break;
        case 'crit':
          critBonus += effect;
          break;
        case 'pierce':
          pierceBonus += effect;
          break;
        case 'dodge':
          dodgeBonus += effect;
          break;
        default:
          break;
      }
    }

    const skillPower =
      this.statsPower({ attack, defense, hp, qiRate }) -
      realmPower +
      critBonus * EFFECT_WEIGHT.crit +
      pierceBonus * EFFECT_WEIGHT.pierce +
      dodgeBonus * EFFECT_WEIGHT.dodge;

    // ---- 门派加成 ----
    const factionBonus = sectId ? (FACTION_BONUS[getFactionType(sectId)] ?? 1) : 1;

    const attackFinal = Math.round(attack * factionBonus);
    const defenseFinal = Math.round(defense * factionBonus);
    const hpFinal = Math.round(hp * factionBonus);
    const qiRateFinal = Math.round(qiRate * factionBonus);

    const power = this.statsPower({
      attack: attackFinal,
      defense: defenseFinal,
      hp: hpFinal,
      qiRate: qiRateFinal,
    });

    return {
      attack: attackFinal,
      defense: defenseFinal,
      hp: hpFinal,
      qiRate: qiRateFinal,
      power,
      contributions: {
        realm: realmPower,
        skills: Math.round(skillPower),
        faction: Math.round(power - realmPower - skillPower),
      },
      realmBase: base,
      factionId: sectId ?? null,
      factionBonus,
    };
  }

  /** 属性 → 战力 */
  private statsPower(s: RealmBaseStats): number {
    return Math.round(s.attack * 2 + s.defense * 2 + s.hp * 0.1 + s.qiRate * 1.5);
  }

  /**
   * 重算并保存玩家战力
   */
  async recalcAndSave(userId: string): Promise<PowerBreakdown> {
    const realmState = await wuxingRealmRepository.findByUser(userId);
    const realmLevel = realmState?.realm_level ?? 0;

    const sectId = await this.getUserFaction(userId);
    const martialSkills = await idleRepository.findMartialSkills(userId);

    const breakdown = this.compute(realmLevel, sectId, martialSkills);
    await idleRepository.setPower(userId, breakdown);
    return breakdown;
  }

  /** 读取玩家所属门派 */
  private async getUserFaction(userId: string): Promise<string | null> {
    const row = (await idleRepository.getDb().get(
      'SELECT faction_id FROM user_faction WHERE user_id = ?',
      [userId]
    )) as { faction_id: string } | null;
    return row?.faction_id ?? null;
  }
}

/** 门派类型缓存（id → type） */
const factionTypeCache = new Map<string, string>();
let factionTypeLoaded = false;

/** 读取门派类型（带缓存） */
function getFactionType(sectId: string): string {
  if (!factionTypeLoaded) {
    factionTypeLoaded = true;
    // 同步加载不到就返回默认值，compute 只用于展示，允许降级
  }
  return factionTypeCache.get(sectId) ?? 'neutral';
}

/** 预加载门派类型缓存 */
export async function loadFactionTypeCache(): Promise<void> {
  try {
    const sects = await contentRepository.findAllSects();
    factionTypeCache.clear();
    for (const s of sects) {
      factionTypeCache.set(s.id, s.type);
    }
    factionTypeLoaded = true;
  } catch {
    factionTypeLoaded = false;
  }
}

/** 武学缓存（id → 行） */
const skillCache = new Map<string, any>();

/** 预加载武学缓存 */
export async function loadSkillCache(): Promise<void> {
  try {
    const skills = await contentRepository.findAllSkills();
    skillCache.clear();
    for (const s of skills) {
      skillCache.set(s.id, s);
    }
  } catch {
    // 缓存失败不致命，compute 会跳过未知武学
  }
}

/** 供测试注入缓存 */
export function __setSkillCache(id: string, skill: any): void {
  skillCache.set(id, skill);
}

/** 供测试注入门派类型缓存 */
export function __setFactionType(id: string, type: string): void {
  factionTypeCache.set(id, type);
  factionTypeLoaded = true;
}

export const powerService = new PowerService();
