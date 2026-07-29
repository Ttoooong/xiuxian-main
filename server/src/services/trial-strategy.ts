import { UserHeavenTrial } from './heaven_trial.service';
import db from '../models/database';
import crypto from 'crypto';

export interface TrialContext {
  trial: UserHeavenTrial;
  userId: string;
  realmLevel: number;
  totalQi: number;
  equippedArtifacts: Artifact[];
  activeSkills: Skill[];
  activePillEffects: PillEffect[];
  petBonus: number;
  sectBonus: number;
}

export interface Artifact {
  id: string;
  name: string;
  effect_type: string;
  effect_value: number;
  rarity: string;
}

export interface Skill {
  id: string;
  name: string;
  effect_type: string;
  effect_value: number;
  level: number;
}

export interface PillEffect {
  id: string;
  name: string;
  effect_type: string;
  effect_value: number;
  expires_at: string;
}

export interface DifficultyConfig {
  baseDifficulty: number;
  userPerformanceModifier: number;
  realTimeModifier: number;
  totalDifficulty: number;
}

export class TrialStrategyCalculator {
  calculateAttackBonus(context: TrialContext): number {
    let bonus = context.trial.attack_bonus || 0;

    for (const artifact of context.equippedArtifacts) {
      if (artifact.effect_type === 'attack' || artifact.effect_type === 'all') {
        bonus += artifact.effect_value;
      }
    }

    for (const skill of context.activeSkills) {
      if (skill.effect_type === 'attack' || skill.effect_type === 'all') {
        bonus += skill.effect_value * (skill.level / 10);
      }
    }

    for (const effect of context.activePillEffects) {
      if (effect.effect_type === 'attack_bonus' || effect.effect_type === 'all') {
        bonus += effect.effect_value;
      }
    }

    bonus *= (1 + context.petBonus + context.sectBonus);

    return Math.floor(bonus);
  }

  calculateDefenseBonus(context: TrialContext): number {
    let bonus = context.trial.defense_bonus || 0;

    for (const artifact of context.equippedArtifacts) {
      if (artifact.effect_type === 'defense' || artifact.effect_type === 'all') {
        bonus += artifact.effect_value;
      }
    }

    for (const skill of context.activeSkills) {
      if (skill.effect_type === 'defense' || skill.effect_type === 'all') {
        bonus += skill.effect_value * (skill.level / 10);
      }
    }

    for (const effect of context.activePillEffects) {
      if (effect.effect_type === 'defense_bonus' || effect.effect_type === 'all') {
        bonus += effect.effect_value;
      }
    }

    bonus *= (1 + context.petBonus + context.sectBonus);

    return Math.floor(bonus);
  }

  calculateHpBonus(context: TrialContext): number {
    let bonus = 0;

    for (const artifact of context.equippedArtifacts) {
      if (artifact.effect_type === 'hp' || artifact.effect_type === 'all') {
        bonus += artifact.effect_value;
      }
    }

    for (const skill of context.activeSkills) {
      if (skill.effect_type === 'hp' || skill.effect_type === 'all') {
        bonus += skill.effect_value * (skill.level / 10);
      }
    }

    return Math.floor(bonus);
  }

  calculatePowerBonus(context: TrialContext): number {
    let bonus = 0;

    for (const artifact of context.equippedArtifacts) {
      if (artifact.effect_type === 'power' || artifact.effect_type === 'all') {
        bonus += artifact.effect_value;
      }
    }

    for (const skill of context.activeSkills) {
      if (skill.effect_type === 'power' || skill.effect_type === 'all') {
        bonus += skill.effect_value * (skill.level / 10);
      }
    }

    return Math.floor(bonus);
  }

  calculateDamageReduction(context: TrialContext): number {
    const defenseBonus = this.calculateDefenseBonus(context);
    return defenseBonus / 100;
  }

  getRecommendedAction(context: TrialContext): string {
    const hpPercent = (context.trial.current_hp / context.trial.max_hp) * 100;
    const powerPercent = context.trial.current_power / 100;

    if (hpPercent < 30) {
      return 'defend';
    }

    if (powerPercent > 0.8) {
      return 'special_skill';
    }

    if (hpPercent < 60 && powerPercent > 0.5) {
      return 'channel_power';
    }

    if (context.activePillEffects.length > 0) {
      return 'use_item';
    }

    return 'attack';
  }
}

export class DifficultyCalculator {
  private calculator = new TrialStrategyCalculator();

  async calculate(userId: string, trialType: any): Promise<DifficultyConfig> {
    const userStats = await this.getUserTrialStats(userId);

    const performanceModifier = userStats.successRate > 80
      ? -0.2
      : userStats.successRate < 50
        ? 0.2
        : 0;

    const consecutiveFails = await this.getConsecutiveFails(userId);
    const realTimeModifier = consecutiveFails > 3 ? 0.3 : 0;

    return {
      baseDifficulty: this.mapDifficultyToNumber(trialType.difficulty),
      userPerformanceModifier: performanceModifier,
      realTimeModifier,
      totalDifficulty: this.calculateTotalDifficulty(
        this.mapDifficultyToNumber(trialType.difficulty),
        performanceModifier,
        realTimeModifier
      ),
    };
  }

  private calculateTotalDifficulty(base: number, performance: number, realtime: number): number {
    return Math.floor(base * (1 + performance + realtime));
  }

  private mapDifficultyToNumber(difficulty: string): number {
    const map: Record<string, number> = {
      easy: 1,
      normal: 2,
      hard: 3,
      nightmare: 4,
    };
    return map[difficulty] || 2;
  }

  private async getUserTrialStats(userId: string): Promise<{ successRate: number; totalTrials: number }> {
    const total = (await db.get(`
      SELECT COUNT(*) as count FROM user_heaven_trials
      WHERE user_id = ? AND status IN ('success', 'failed', 'rewarded')
    `, [userId])) as { count: number } || { count: 0 };

    const success = (await db.get(`
      SELECT COUNT(*) as count FROM user_heaven_trials
      WHERE user_id = ? AND status IN ('success', 'rewarded')
    `, [userId])) as { count: number } || { count: 0 };

    return {
      successRate: total.count > 0 ? Math.round((success.count / total.count) * 100) : 50,
      totalTrials: total.count,
    };
  }

  private async getConsecutiveFails(userId: string): Promise<number> {
    const recentTrials = (await db.all(`
      SELECT status FROM user_heaven_trials
      WHERE user_id = ? AND status IN ('success', 'failed', 'rewarded')
      ORDER BY created_at DESC
      LIMIT 5
    `, [userId])) as { status: string }[];

    let consecutiveFails = 0;
    for (const trial of recentTrials) {
      if (trial.status === 'failed') {
        consecutiveFails++;
      } else {
        // 'success' 和 'rewarded' 都视为成功，中断连续失败链
        break;
      }
    }

    return consecutiveFails;
  }
}

export interface TrialActionResult {
  damage: number;
  damageTaken: number;
  powerChange: number;
  hpChange: number;
  isCritical: boolean;
  message: string;
  effects: string[];
}

export class TrialActionExecutor {
  private strategyCalculator = new TrialStrategyCalculator();

  private secureRandom(): number {
    const randomBytes = crypto.randomBytes(8);
    let value = 0;
    for (let i = 0; i < 8; i++) {
      value = value * 256 + randomBytes[i];
    }
    return value / (256 * 256 * 256 * 256 * 256 * 256 * 256 * 256);
  }

  execute(
    action: string,
    context: TrialContext
  ): TrialActionResult {
    const baseDamage = this.getBaseDamage(context);
    const attackBonus = this.strategyCalculator.calculateAttackBonus(context);
    const defenseReduction = this.strategyCalculator.calculateDamageReduction(context);

    switch (action) {
      case 'attack':
        return this.executeAttack(baseDamage, attackBonus, defenseReduction, context);
      case 'defend':
        return this.executeDefend(baseDamage, defenseReduction, context);
      case 'meditate':
        return this.executeMeditate(context);
      case 'use_item':
        return this.executeUseItem(context);
      case 'special_skill':
        return this.executeSpecialSkill(baseDamage, attackBonus, defenseReduction, context);
      case 'sacrifice_qi':
        return this.executeSacrificeQi(baseDamage, attackBonus, context);
      case 'channel_power':
        return this.executeChannelPower(context);
      case 'use_artifact':
        return this.executeUseArtifact(context);
      case 'call_pet':
        return this.executeCallPet(context);
      case 'pray':
        return this.executePray(context);
      default:
        return this.executeDefault(context);
    }
  }

  private executeAttack(baseDamage: number, attackBonus: number, defenseReduction: number, context: TrialContext): TrialActionResult {
    const isCritical = this.secureRandom() < 0.2;
    const damage = Math.floor((baseDamage + attackBonus) * (isCritical ? 1.5 : 1));
    const damageTaken = Math.floor(baseDamage * 0.6 * (1 - defenseReduction));

    return {
      damage,
      damageTaken,
      powerChange: 10,
      hpChange: 0,
      isCritical,
      message: isCritical ? `💥 暴击！造成 ${damage} 点伤害！` : `⚔️ 攻击造成了 ${damage} 点伤害`,
      effects: [],
    };
  }

  private executeDefend(baseDamage: number, defenseReduction: number, context: TrialContext): TrialActionResult {
    const damageTaken = Math.floor(baseDamage * (1 - defenseReduction) * 0.5);
    const hpChange = Math.floor(10 * (1 + defenseReduction));

    return {
      damage: 0,
      damageTaken,
      powerChange: 15,
      hpChange,
      isCritical: false,
      message: `🛡️ 防御成功，减少了 ${Math.floor(baseDamage * (1 - defenseReduction) * 0.5)} 点伤害，恢复了 ${hpChange} 点生命`,
      effects: [],
    };
  }

  private executeMeditate(context: TrialContext): TrialActionResult {
    return {
      damage: 0,
      damageTaken: Math.floor(context.trial.max_hp * 0.08),
      powerChange: 30,
      hpChange: Math.floor(context.trial.max_hp * 0.05),
      isCritical: false,
      message: `🧘 冥想成功！恢复了 30 点灵力和 ${Math.floor(context.trial.max_hp * 0.05)} 点生命`,
      effects: [],
    };
  }

  private executeUseItem(context: TrialContext): TrialActionResult {
    return {
      damage: 0,
      damageTaken: Math.floor(context.trial.max_hp * 0.05),
      powerChange: 20,
      hpChange: Math.floor(context.trial.max_hp * 0.15),
      isCritical: false,
      message: `💊 使用灵丹！恢复了 ${Math.floor(context.trial.max_hp * 0.15)} 点生命和 20 点灵力`,
      effects: [],
    };
  }

  private executeSpecialSkill(baseDamage: number, attackBonus: number, defenseReduction: number, context: TrialContext): TrialActionResult {
    const isCritical = this.secureRandom() < 0.35;
    const damage = Math.floor((baseDamage + attackBonus * 1.5) * (isCritical ? 2 : 1));
    const damageTaken = Math.floor(baseDamage * 0.4 * (1 - defenseReduction));
    const powerCost = 30;

    return {
      damage,
      damageTaken,
      powerChange: -powerCost,
      hpChange: 0,
      isCritical,
      message: isCritical ? `🔥🔥 神通暴击！造成 ${damage} 点毁灭性伤害！` : `✨ 施展神通！造成 ${damage} 点伤害`,
      effects: ['special_skill'],
    };
  }

  private executeSacrificeQi(baseDamage: number, attackBonus: number, context: TrialContext): TrialActionResult {
    const powerCost = 40;
    const damage = Math.floor((baseDamage + attackBonus * 2) * 1.3);
    const damageTaken = Math.floor(baseDamage * 0.5);

    return {
      damage,
      damageTaken,
      powerChange: -powerCost,
      hpChange: 0,
      isCritical: false,
      message: `💨 燃烧真气！造成 ${damage} 点伤害，但消耗了 ${powerCost} 点灵力`,
      effects: ['sacrifice_qi'],
    };
  }

  private executeChannelPower(context: TrialContext): TrialActionResult {
    return {
      damage: 0,
      damageTaken: Math.floor(context.trial.max_hp * 0.1),
      powerChange: 25,
      hpChange: 0,
      isCritical: false,
      message: `⏳ 蓄力中...灵力恢复 25 点！`,
      effects: ['channeled'],
    };
  }

  private executeUseArtifact(context: TrialContext): TrialActionResult {
    const hpChange = Math.floor(context.trial.max_hp * 0.2);
    const powerChange = 15;

    return {
      damage: 0,
      damageTaken: 0,
      powerChange,
      hpChange,
      isCritical: false,
      message: `🔮 激活法宝特效！恢复了 ${hpChange} 点生命和 ${powerChange} 点灵力`,
      effects: ['artifact_activated'],
    };
  }

  private executeCallPet(context: TrialContext): TrialActionResult {
    const petDamageBonus = Math.floor(context.trial.max_hp * 0.1 * context.petBonus);

    return {
      damage: petDamageBonus,
      damageTaken: Math.floor(context.trial.max_hp * 0.05),
      powerChange: 10,
      hpChange: 0,
      isCritical: false,
      message: `🐾 灵宠助战！额外造成 ${petDamageBonus} 点伤害！`,
      effects: ['pet_assist'],
    };
  }

  private executePray(context: TrialContext): TrialActionResult {
    const roll = this.secureRandom();
    let message: string;
    let hpChange = 0;
    let powerChange = 0;
    let damage = 0;
    let damageTaken = 0;

    if (roll < 0.3) {
      hpChange = Math.floor(context.trial.max_hp * 0.2);
      message = `🙏 天道眷顾！恢复了 ${hpChange} 点生命！`;
    } else if (roll < 0.5) {
      powerChange = 25;
      message = `🙏 天道眷顾！恢复了 ${powerChange} 点灵力！`;
    } else if (roll < 0.7) {
      damageTaken = Math.floor(context.trial.max_hp * 0.1);
      message = `⚠️ 天道考验！受到了 ${damageTaken} 点伤害！`;
    } else {
      message = `🙏 祈祷无效...天道无动于衷`;
    }

    return {
      damage,
      damageTaken,
      powerChange,
      hpChange,
      isCritical: false,
      message,
      effects: [],
    };
  }

  private executeDefault(context: TrialContext): TrialActionResult {
    return {
      damage: 5,
      damageTaken: Math.floor(context.trial.max_hp * 0.1),
      powerChange: 5,
      hpChange: 0,
      isCritical: false,
      message: `⚠️ 你的行动没有取得明显效果`,
      effects: [],
    };
  }

  private getBaseDamage(context: TrialContext): number {
    const difficultyDamage: Record<string, number> = {
      easy: 15,
      normal: 18,
      hard: 22,
      nightmare: 28,
    };
    return difficultyDamage[context.trial.difficulty] || 18;
  }
}

export const trialActionExecutor = new TrialActionExecutor();
