import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import db from '../models/database';
import { taskService } from './task.service';

// 天劫类型定义
export interface HeavenTrialType {
  id: string;
  name: string;
  description: string;
  type: string;
  difficulty: string;
  realm_required: number;
  base_reward_stones: number;
  base_reward_qi: number;
  required_exercise_minutes: number;
  success_rate_base: number;
  danger_level: number;
  is_special: number;
}

// 用户天劫记录
export interface UserHeavenTrial {
  id: string;
  user_id: string;
  trial_type_id: string;
  trial_name: string;
  trial_type: string;
  difficulty: string;
  status: string;
  current_round: number;
  total_rounds: number;
  current_hp: number;
  max_hp: number;
  current_power: number;
  defense_bonus: number;
  attack_bonus: number;
  realm_before: number;
  realm_after: number;
  reward_stones: number;
  reward_qi: number;
  started_at: string;
  completed_at: string;
}

// 天劫事件
export interface TrialEvent {
  id: string;
  trial_id: string;
  user_id: string;
  round_num: number;
  event_type: string;
  event_description: string;
  damage_taken: number;
  damage_dealt: number;
  power_change: number;
  hp_change: number;
  is_critical: number;
  result: string;
}

// 天劫事件配置
export interface TrialEventConfig {
  type: string;
  name: string;
  description: string;
  powerCost: number;
  hpCost: number;
  baseDamage: number;
  successRate: number; // 0-100
  criticalRate: number; // 0-100
  defenseBonus: number;
  attackBonus: number;
}

// 天劫服务类
export class HeavenTrialService {
  
  // 初始化天劫基础数据
  static initHeavenTrials(): void {
    const existing = db.get('SELECT COUNT(*) as count FROM heaven_trial_types');
    if (existing && existing.count > 0) return;

    const trials = [
      // 练气期天劫
      { id: 'trial-qi-1', name: '灵气化形劫', description: '第一次将灵气凝聚成形的考验', type: 'thunder', difficulty: 'easy', realm_required: 1, base_reward_copper: 500, base_reward_silver: 0, base_reward_qi: 500, required_exercise_minutes: 20, success_rate_base: 70, danger_level: 1, is_special: 0 },
      { id: 'trial-qi-2', name: '灵气淬体劫', description: '用灵气淬炼肉身的考验', type: 'fire', difficulty: 'easy', realm_required: 2, base_reward_copper: 800, base_reward_silver: 0, base_reward_qi: 800, required_exercise_minutes: 25, success_rate_base: 65, danger_level: 1, is_special: 0 },
      { id: 'trial-qi-3', name: '灵气化神劫', description: '灵气与神识融合的考验', type: 'heart', difficulty: 'normal', realm_required: 3, base_reward_copper: 1000, base_reward_silver: 1, base_reward_qi: 1200, required_exercise_minutes: 30, success_rate_base: 60, danger_level: 2, is_special: 0 },

      // 筑基期天劫
      { id: 'trial-foundation-1', name: '筑基雷劫', description: '筑基金丹的第一次雷劫', type: 'thunder', difficulty: 'normal', realm_required: 4, base_reward_copper: 0, base_reward_silver: 3, base_reward_qi: 2000, required_exercise_minutes: 35, success_rate_base: 55, danger_level: 2, is_special: 0 },
      { id: 'trial-foundation-2', name: '心魔劫', description: '内心心魔的考验', type: 'heart', difficulty: 'hard', realm_required: 5, base_reward_copper: 0, base_reward_silver: 5, base_reward_qi: 3000, required_exercise_minutes: 40, success_rate_base: 50, danger_level: 3, is_special: 0 },
      { id: 'trial-foundation-3', name: '三昧真火劫', description: '体内三昧真火的淬炼', type: 'fire', difficulty: 'hard', realm_required: 6, base_reward_copper: 0, base_reward_silver: 8, base_reward_qi: 4000, required_exercise_minutes: 45, success_rate_base: 45, danger_level: 3, is_special: 0 },

      // 金丹期天劫
      { id: 'trial-core-1', name: '金丹雷劫', description: '金丹大成的雷劫', type: 'thunder', difficulty: 'hard', realm_required: 7, base_reward_copper: 0, base_reward_silver: 15, base_reward_qi: 6000, required_exercise_minutes: 50, success_rate_base: 40, danger_level: 4, is_special: 0 },
      { id: 'trial-core-2', name: '九天真火劫', description: '九天之外的极阳之火', type: 'fire', difficulty: 'nightmare', realm_required: 8, base_reward_copper: 0, base_reward_silver: 0, base_reward_qi: 8000, required_exercise_minutes: 60, success_rate_base: 35, danger_level: 4, is_special: 0 },
      { id: 'trial-core-3', name: '虚空风劫', description: '虚空中的毁灭之风', type: 'wind', difficulty: 'nightmare', realm_required: 9, base_reward_copper: 0, base_reward_silver: 0, base_reward_qi: 10000, required_exercise_minutes: 70, success_rate_base: 30, danger_level: 5, is_special: 0 },

      // 特殊天劫
      { id: 'trial-special-1', name: '仙尊传承', description: '远古仙尊的传承考验', type: 'thunder', difficulty: 'nightmare', realm_required: 10, base_reward_copper: 0, base_reward_silver: 0, base_reward_qi: 30000, required_exercise_minutes: 100, success_rate_base: 20, danger_level: 5, is_special: 1 },
    ];

    const stmt = db.prepare(`
      INSERT INTO heaven_trial_types (id, name, description, type, difficulty, realm_required,
        base_reward_copper, base_reward_silver, base_reward_qi, required_exercise_minutes, success_rate_base, danger_level, is_special)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const trial of trials) {
      stmt.run([
        trial.id, trial.name, trial.description, trial.type, trial.difficulty,
        trial.realm_required, trial.base_reward_copper, trial.base_reward_silver, trial.base_reward_qi,
        trial.required_exercise_minutes, trial.success_rate_base, trial.danger_level, trial.is_special
      ]);
    }
    stmt.free();
    console.log('✅ 天劫类型数据初始化完成');
  }

  // 获取所有天劫类型
  static getAllTrialTypes(): HeavenTrialType[] {
    const rows = db.all('SELECT * FROM heaven_trial_types ORDER BY realm_required, difficulty');
    return rows as HeavenTrialType[];
  }

  // 获取用户当前境界可用的天劫
  static getAvailableTrials(userId: string): HeavenTrialType[] {
    const userCultivation = db.get('SELECT realm_level FROM user_cultivation WHERE user_id = ?', [userId]) as { realm_level: number } | null;
    const realmLevel = userCultivation?.realm_level || 1;
    
    const rows = db.all(`
      SELECT * FROM heaven_trial_types 
      WHERE realm_required = ? AND is_special = 0
      ORDER BY difficulty
    `, [realmLevel]);
    
    return rows as HeavenTrialType[];
  }

  // 创建新的天劫记录
  static createTrial(userId: string, trialTypeId: string, realmLevel: number): UserHeavenTrial | null {
    const trialType = db.get('SELECT * FROM heaven_trial_types WHERE id = ?', [trialTypeId]) as HeavenTrialType | null;
    if (!trialType) return null;

    const trialId = uuidv4();
    const now = new Date().toISOString();

    // 根据难度设置回合数和基础HP
    const roundsMap: { [key: string]: number } = { easy: 3, normal: 4, hard: 5, nightmare: 6 };
    const hpMap: { [key: string]: number } = { easy: 100, normal: 120, hard: 150, nightmare: 200 };

    const rewardCopper = (trialType as any).base_reward_copper || 0;
    const rewardSilver = (trialType as any).base_reward_silver || 0;

    db.run(`
      INSERT INTO user_heaven_trials (
        id, user_id, trial_type_id, trial_name, trial_type, difficulty,
        status, current_round, total_rounds, current_hp, max_hp, current_power,
        realm_before, realm_after, reward_copper, reward_silver, reward_qi, started_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      trialId, userId, trialTypeId, trialType.name, trialType.type, trialType.difficulty,
      'pending', 0, roundsMap[trialType.difficulty] || 3, hpMap[trialType.difficulty] || 100,
      hpMap[trialType.difficulty] || 100, 50, realmLevel, realmLevel + 1,
      rewardCopper, rewardSilver, trialType.base_reward_qi, now, now
    ]);

    return this.getTrialById(trialId);
  }

  // 获取天劫详情
  static getTrialById(trialId: string): UserHeavenTrial | null {
    return db.get('SELECT * FROM user_heaven_trials WHERE id = ?', [trialId]) as UserHeavenTrial | null;
  }

  // 获取用户的天劫历史
  static getUserTrials(userId: string, limit = 10): UserHeavenTrial[] {
    return db.all(`
      SELECT * FROM user_heaven_trials 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ?
    `, [userId, limit]) as UserHeavenTrial[];
  }

  // 获取用户当前进行中的天劫
  static getActiveTrial(userId: string): UserHeavenTrial | null {
    return db.get(`
      SELECT * FROM user_heaven_trials 
      WHERE user_id = ? AND status = 'in_progress' 
      ORDER BY created_at DESC 
      LIMIT 1
    `, [userId]) as UserHeavenTrial | null;
  }

  // 开始渡劫
  static startTrial(trialId: string): UserHeavenTrial | null {
    const now = new Date().toISOString();
    db.run(`UPDATE user_heaven_trials SET status = 'in_progress', started_at = ? WHERE id = ?`, [now, trialId]);
    return this.getTrialById(trialId);
  }

  // 执行天劫回合
  static executeRound(trialId: string, action: string, userId: string): { 
    success: boolean; 
    trial: UserHeavenTrial | null; 
    event: TrialEvent | null;
    message: string;
  } {
    const trial = this.getTrialById(trialId);
    if (!trial) {
      return { success: false, trial: null, event: null, message: '天劫记录不存在' };
    }

    if (trial.status !== 'in_progress') {
      return { success: false, trial, event: null, message: '天劫未在进行中' };
    }

    // 获取天劫类型配置
    const trialType = db.get('SELECT * FROM heaven_trial_types WHERE id = ?', [trial.trial_type_id]) as HeavenTrialType;
    
    // 计算行动结果
    const eventResult = this.calculateActionResult(trial, action, trialType);
    
    // 记录事件
    const eventId = uuidv4();
    db.run(`
      INSERT INTO trial_event_logs (
        id, trial_id, user_id, round_num, event_type, event_description,
        damage_taken, damage_dealt, power_change, hp_change, is_critical, result, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      eventId, trialId, userId, trial.current_round + 1, action, eventResult.description,
      eventResult.damageTaken, eventResult.damageDealt, eventResult.powerChange, eventResult.hpChange,
      eventResult.isCritical ? 1 : 0, eventResult.result, new Date().toISOString()
    ]);

    // 更新天劫状态
    const newHp = Math.max(0, trial.current_hp - eventResult.damageTaken + eventResult.hpChange);
    const newPower = Math.max(0, Math.min(100, trial.current_power + eventResult.powerChange));
    const newRound = trial.current_round + 1;
    
    let newStatus = trial.status;
    let message = eventResult.message;

    // 判断回合结果
    if (newHp <= 0) {
      // 渡劫失败
      newStatus = 'failed';
      message = '💀 渡劫失败！天劫之力过于强大...';
    } else if (newRound >= trial.total_rounds) {
      // 渡劫成功
      newStatus = 'success';
      message = '🎉 渡劫成功！境界突破！';
    }

    db.run(`
      UPDATE user_heaven_trials SET 
        current_hp = ?, current_power = ?, current_round = ?, status = ?,
        completed_at = ?
      WHERE id = ?
    `, [newHp, newPower, newRound, newStatus, newStatus !== 'in_progress' ? new Date().toISOString() : null, trialId]);

    return {
      success: newStatus !== 'failed',
      trial: this.getTrialById(trialId),
      event: db.get('SELECT * FROM trial_event_logs WHERE id = ?', [eventId]) as TrialEvent,
      message
    };
  }

  // 计算行动结果（使用加密随机数）
  private static calculateActionResult(trial: UserHeavenTrial, action: string, trialType: HeavenTrialType): {
    description: string;
    damageTaken: number;
    damageDealt: number;
    powerChange: number;
    hpChange: number;
    isCritical: boolean;
    result: string;
    message: string;
  } {
    const rand1 = this.secureRandom();
    const rand2 = this.secureRandom();
    const isCritical = rand1 < 0.2;

    const baseDamage = 15 + (trial.difficulty === 'nightmare' ? 25 : trial.difficulty === 'hard' ? 20 : 15);
    const baseHeal = 10;
    const powerGain = 10;

    const roundMultiplier = 1 + (trial.current_round * 0.2);
    const scaledDamage = baseDamage * roundMultiplier;

    switch (action) {
      case 'attack':
        const attackBonus = trial.attack_bonus || 0;
        const damage = Math.floor((scaledDamage + attackBonus) * (isCritical ? 1.5 : 1));
        return {
          description: isCritical ? '你使出了一招威力巨大的攻击！' : '你凝聚灵力，向天劫发起攻击！',
          damageTaken: Math.floor(scaledDamage * 0.6),
          damageDealt: damage,
          powerChange: powerGain,
          hpChange: 0,
          isCritical,
          result: 'partial',
          message: isCritical ? `💥 暴击！造成 ${damage} 点伤害！` : `⚔️ 攻击造成了 ${damage} 点伤害`
        };

      case 'defend':
        const defenseBonus = trial.defense_bonus || 0;
        const damageReduction = 0.5 + (defenseBonus / 100);
        return {
          description: '你运转灵力，形成一道防护屏障',
          damageTaken: Math.floor(scaledDamage * damageReduction),
          damageDealt: 0,
          powerChange: powerGain + 5,
          hpChange: baseHeal,
          isCritical: false,
          result: 'success',
          message: `🛡️ 防御成功，减少了 ${Math.floor(scaledDamage * (1 - damageReduction))} 点伤害，恢复了 ${baseHeal} 点生命`
        };

      case 'meditate':
        const powerRecovered = 30;
        return {
          description: '你进入冥想状态，感受天地灵气',
          damageTaken: Math.floor(scaledDamage * 0.8),
          damageDealt: 0,
          powerChange: powerRecovered,
          hpChange: Math.floor(baseHeal * 0.5),
          isCritical: false,
          result: 'success',
          message: `🧘 冥想成功！恢复了 ${powerRecovered} 点灵力和 ${Math.floor(baseHeal * 0.5)} 点生命`
        };

      case 'use_item':
        return {
          description: '你使用了储物袋中的灵丹妙药',
          damageTaken: Math.floor(scaledDamage * 0.7),
          damageDealt: 0,
          powerChange: 20,
          hpChange: baseHeal * 2,
          isCritical: false,
          result: 'success',
          message: `💊 使用灵丹！恢复了 ${baseHeal * 2} 点生命和 20 点灵力`
        };

      default:
        return {
          description: '你试图对抗天劫',
          damageTaken: scaledDamage,
          damageDealt: 5,
          powerChange: 5,
          hpChange: 0,
          isCritical: false,
          result: 'failed',
          message: '⚠️ 你的行动没有取得效果'
        };
    }
  }

  private static secureRandom(): number {
    const randomBytes = crypto.randomBytes(8);
    let value = 0;
    for (let i = 0; i < 8; i++) {
      value = value * 256 + randomBytes[i];
    }
    return value / (256 * 256 * 256 * 256 * 256 * 256 * 256 * 256);
  }

  // 完成天劫并发放奖励
  static completeTrial(trialId: string, userId: string): { success: boolean; message: string; rewards: any } {
    const trial = this.getTrialById(trialId);
    if (!trial) {
      return { success: false, message: '天劫记录不存在', rewards: null };
    }

    const rewardCopper = (trial as any).reward_copper || 0;
    const rewardSilver = (trial as any).reward_silver || 0;
    const rewardQi = trial.reward_qi;

    if (trial.status !== 'success') {
      // 失败，给与少量安慰奖励
      const consolationCopper = Math.floor(rewardCopper * 0.1);
      const consolationSilver = 0;
      if (consolationCopper > 0) {
        db.run(`UPDATE user_cultivation SET copper = copper + ? WHERE user_id = ?`, [consolationCopper, userId]);
      }

      return {
        success: false,
        message: `渡劫失败...获得 ${consolationCopper} 铜钱安慰奖`,
        rewards: { copper: consolationCopper, silver: consolationSilver, qi: 0 }
      };
    }

    // 成功奖励
    const realmAfter = trial.realm_after;

    // 更新用户数据
    const { userRepository } = require('../models/user.repository');
    if (rewardCopper > 0) userRepository.addCopper(userId, rewardCopper);
    if (rewardSilver > 0) userRepository.addSilver(userId, rewardSilver);

    db.run(`
      UPDATE user_cultivation SET
        total_qi = total_qi + ?,
        current_qi = current_qi + ?,
        realm_level = ?
      WHERE user_id = ?
    `, [rewardQi, rewardQi, realmAfter, userId]);

    // 更新任务进度
    taskService.onTrialSuccess(userId);

    const rewardDesc: string[] = [];
    if (rewardCopper > 0) rewardDesc.push(`${rewardCopper}铜钱`);
    if (rewardSilver > 0) rewardDesc.push(`${rewardSilver}银两`);

    return {
      success: true,
      message: `🎉 渡劫成功！突破到境界 ${realmAfter}！获得 ${rewardDesc.join('和')} 和 ${rewardQi} 真气！`,
      rewards: { copper: rewardCopper, silver: rewardSilver, qi: rewardQi, realm: realmAfter }
    };
  }

  // 跳过天劫（使用铜钱）
  static skipTrial(trialId: string, userId: string, copperCost: number): { success: boolean; message: string } {
    const trial = this.getTrialById(trialId);
    if (!trial) {
      return { success: false, message: '天劫记录不存在' };
    }

    const userCopper = db.get('SELECT copper FROM user_cultivation WHERE user_id = ?', [userId]) as { copper: number };
    if ((userCopper?.copper || 0) < copperCost) {
      return { success: false, message: '铜钱不足' };
    }

    db.run(`UPDATE user_cultivation SET copper = copper - ? WHERE user_id = ?`, [copperCost, userId]);
    db.run(`UPDATE user_heaven_trials SET status = 'skipped', completed_at = ? WHERE id = ?`, [new Date().toISOString(), trialId]);

    return {
      success: true,
      message: `使用了 ${copperCost} 铜钱跳过了天劫`
    };
  }

  // 添加渡劫准备加成
  static addPreparation(userId: string, trialId: string, prepType: string, bonusType: string, bonusValue: number): void {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24小时有效期
    
    db.run(`
      INSERT INTO trial_preparations (id, user_id, trial_id, realm_target, preparation_type, bonus_type, bonus_value, is_active, expires_at, created_at)
      VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?, ?)
    `, [uuidv4(), userId, trialId, prepType, bonusType, bonusValue, expiresAt, new Date().toISOString()]);

    // 应用加成到天劫
    if (bonusType === 'attack') {
      db.run(`UPDATE user_heaven_trials SET attack_bonus = attack_bonus + ? WHERE id = ?`, [bonusValue, trialId]);
    } else if (bonusType === 'defense') {
      db.run(`UPDATE user_heaven_trials SET defense_bonus = defense_bonus + ? WHERE id = ?`, [bonusValue, trialId]);
    } else if (bonusType === 'hp') {
      db.run(`UPDATE user_heaven_trials SET max_hp = max_hp + ?, current_hp = current_hp + ? WHERE id = ?`, [bonusValue, bonusValue, trialId]);
    }
  }

  // 获取天劫统计
  static getUserTrialStats(userId: string): any {
    const total = db.get(`SELECT COUNT(*) as count FROM user_heaven_trials WHERE user_id = ?`, [userId]) as { count: number };
    const success = db.get(`SELECT COUNT(*) as count FROM user_heaven_trials WHERE user_id = ? AND status = 'success'`, [userId]) as { count: number };
    const failed = db.get(`SELECT COUNT(*) as count FROM user_heaven_trials WHERE user_id = ? AND status = 'failed'`, [userId]) as { count: number };
    
    return {
      total: total?.count || 0,
      success: success?.count || 0,
      failed: failed?.count || 0,
      rate: total?.count > 0 ? Math.round((success?.count || 0) / total.count * 100) : 0
    };
  }
}

export default HeavenTrialService;
