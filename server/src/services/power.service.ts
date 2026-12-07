import { contentRepository, GameSkill, GameSect } from '../models/content.repository';
import { idleRepository } from '../models/idle.repository';

/**
 * 战力服务
 *
 * 战���是派生值，不是累加值：
 *   任何一项加成变化后必须整体重算，不能在旧值上 +N。
 *   这样玩家替换装备/秘籍/门派时不会出现数值虚高。
 *
 * 计算公式：
 *   attack  = 基础攻击 + Σ(武学 attack 加成)
 *   defense = 基础防御 + Σ(武学 defense 加成)
 *   hp      = 基础气血 + Σ(武学 hp 加成)
 *   qiRate  = 基础修为速率 + Σ(武学 qi_rate 加成)
 *   power   = attack * 2 + defense * 2 + hp * 0.1 + qiRate * 1.5
 */

export interface PowerBreakdown {
  attack: number;
  defense: number;
  hp: number;
  qiRate: number;
  power: number;
  /** 各来源明细，便于客户端展示「战力从哪来」 */
  contributions: Array<{ source: string; effectType: string; value: number }>;
}

/** 玩家基础属性（境界决定） */
const REALM_BASE: Record<number, { attack: number; defense: number; hp: number; qiRate: number }> = {
  0: { attack: 10, defense: 8, hp: 100, qiRate: 1 },
  1: { attack: 14, defense: 11, hp: 140, qiRate: 2 },
  2: { attack: 19, defense: 15, hp: 190, qiRate: 3 },
  3: { attack: 25, defense: 20, hp: 250, qiRate: 4 },
  4: { attack: 32, defense: 26, hp: 320, qiRate: 5 },
  5: { attack: 40, defense: 33, hp: 400, qiRate: 6 },
  6: { attack: 49, defense: 41, hp: 490, qiRate: 7 },
  7: { attack: 59, defense: 50, hp: 590, qiRate: 8 },
  8: { attack: 70, defense: 60, hp: 700, qiRate: 9 },
  9: { attack: 82, defense: 71, hp: 820, qiRate: 10 },
  10: { attack: 95, defense: 83, hp: 950, qiRate: 12 },
};

function realmBase(realmLevel: number) {
  const keys = Object.keys(REALM_BASE).map(Number).sort((a, b) => a - b);
  const maxKey = keys[keys.length - 1];
  return REALM_BASE[realmLevel] ?? REALM_BASE[maxKey];
}

/**
 * 从 skill_json 里取出某等级的效果值。
 * skill_json 形如 { "1": { "attack": 10 }, "2": { "attack": 13 } }，
 * 缺失时回退到 effect_value。
 */
function effectAtLevel(skill: GameSkill, level: number): number {
  if (!skill.skill_json) return skill.effect_value;
  try {
    const table = JSON.parse(skill.skill_json) as Record<string, Record<string, number>>;
    const entry = table[String(level)];
    if (entry && typeof entry[skill.effect_type] === 'number') {
      return entry[skill.effect_type];
    }
  } catch {
    // JSON 损坏时回退
  }
  return skill.effect_value;
}

export class PowerService {
  /**
   * 计算玩家战力。
   * @param realmLevel 玩家境界等级
   * @param sectId 已加入的门派（提供门派基础加成）
   * @param martialSkills 已修习的武学 [{ skill_id, level }]
   */
  async compute(
    realmLevel: number,
    sectId: string | null,
    martialSkills: Array<{ skill_id: string; level: number }>,
  ): Promise<PowerBreakdown> {
    const base = realmBase(realmLevel);
    let attack = base.attack;
    let defense = base.defense;
    let hp = base.hp;
    let qiRate = base.qiRate;
    const contributions: PowerBreakdown['contributions'] = [];

    // 门派加成
    if (sectId) {
      const sect = await contentRepository.findSectById(sectId);
      if (sect) {
        attack += sect.base_attack;
        defense += sect.base_defense;
        qiRate += sect.base_qi_rate;
        contributions.push(
          { source: sect.name, effectType: 'sect', value: sect.base_attack + sect.base_defense + sect.base_qi_rate },
        );
      }
    }

    // 武学加成
    for (const owned of martialSkills) {
      const skill = await contentRepository.findSkillById(owned.skill_id);
      if (!skill) continue;
      const value = effectAtLevel(skill, owned.level);
      switch (skill.effect_type) {
        case 'attack':
          attack += value;
          break;
        case 'defense':
          defense += value;
          break;
        case 'hp':
          hp += value;
          break;
        case 'qi_rate':
          qiRate += value;
          break;
        default:
          // crit/pierce/dodge/exp_rate 不直接进入战力主属性，
          // 但仍然记录贡献，供客户端展示
          break;
      }
      contributions.push({
        source: skill.name,
        effectType: skill.effect_type,
        value,
      });
    }

    const power = Math.round(
      attack * 2 + defense * 2 + hp * 0.1 + qiRate * 1.5,
    );

    return {
      attack: Math.round(attack),
      defense: Math.round(defense),
      hp: Math.round(hp),
      qiRate: Math.round(qiRate),
      power,
      contributions,
    };
  }

  /**
   * 重算并落库。
   * 战力必须重算不可累加 —— 每次都从零开始派生。
   */
  async recalcAndSave(
    userId: string,
    realmLevel: number,
    sectId: string | null,
  ): Promise<PowerBreakdown> {
    const martialSkills = await idleRepository.findMartialSkills(userId);
    const breakdown = await this.compute(realmLevel, sectId, martialSkills);
    await idleRepository.setPower(userId, breakdown);
    return breakdown;
  }
}

export const powerService = new PowerService();
