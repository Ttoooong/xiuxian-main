import { v4 as uuidv4 } from 'uuid';
import db, { withTransaction } from '../models/database';
import { taskService } from './task.service';
import { trialActionExecutor, TrialContext } from './trial-strategy';
import { userRepository } from '../models/user.repository';
import { SECT_CONFIG } from '../types';

// 天劫类型定义
export interface HeavenTrialType {
  id: string;
  name: string;
  description: string;
  type: string;
  difficulty: string;
  realm_required: number;
  base_reward_copper: number;
  base_reward_silver: number;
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
  successRate: number;
  criticalRate: number;
  defenseBonus: number;
  attackBonus: number;
}

// 天劫服务类
export class HeavenTrialService {

  // 初始化天劫基础数据
  static async initHeavenTrials(): Promise<void> {
    const existing = (await db.get('SELECT COUNT(*) as count FROM heaven_trial_types')) as { count: number | string } | undefined;
    if (existing && Number(existing.count) > 0) return;

    const trials = [
      { id: 'trial-qi-1', name: '灵气化形劫', description: '第一次将灵气凝聚成形的考验', type: 'thunder', difficulty: 'easy', realm_required: 1, base_reward_copper: 500, base_reward_silver: 0, base_reward_qi: 500, required_exercise_minutes: 20, success_rate_base: 70, danger_level: 1, is_special: 0 },
      { id: 'trial-qi-2', name: '灵气淬体劫', description: '用灵气淬炼肉身的考验', type: 'fire', difficulty: 'easy', realm_required: 2, base_reward_copper: 800, base_reward_silver: 0, base_reward_qi: 800, required_exercise_minutes: 25, success_rate_base: 65, danger_level: 1, is_special: 0 },
      { id: 'trial-qi-3', name: '灵气化神劫', description: '灵气与神识融合的考验', type: 'heart', difficulty: 'normal', realm_required: 3, base_reward_copper: 1000, base_reward_silver: 1, base_reward_qi: 1200, required_exercise_minutes: 30, success_rate_base: 60, danger_level: 2, is_special: 0 },
      { id: 'trial-foundation-1', name: '筑基雷劫', description: '筑基金丹的第一次雷劫', type: 'thunder', difficulty: 'normal', realm_required: 4, base_reward_copper: 0, base_reward_silver: 3, base_reward_qi: 2000, required_exercise_minutes: 35, success_rate_base: 55, danger_level: 2, is_special: 0 },
      { id: 'trial-foundation-2', name: '心魔劫', description: '内心心魔的考验', type: 'heart', difficulty: 'hard', realm_required: 5, base_reward_copper: 0, base_reward_silver: 5, base_reward_qi: 3000, required_exercise_minutes: 40, success_rate_base: 50, danger_level: 3, is_special: 0 },
      { id: 'trial-foundation-3', name: '三昧真火劫', description: '体内三昧真火的淬炼', type: 'fire', difficulty: 'hard', realm_required: 6, base_reward_copper: 0, base_reward_silver: 8, base_reward_qi: 4000, required_exercise_minutes: 45, success_rate_base: 45, danger_level: 3, is_special: 0 },
      { id: 'trial-core-1', name: '金丹雷劫', description: '金丹大成的雷劫', type: 'thunder', difficulty: 'hard', realm_required: 7, base_reward_copper: 0, base_reward_silver: 15, base_reward_qi: 6000, required_exercise_minutes: 50, success_rate_base: 40, danger_level: 4, is_special: 0 },
      { id: 'trial-core-2', name: '九天真火劫', description: '九天之外的极阳之火', type: 'fire', difficulty: 'nightmare', realm_required: 8, base_reward_copper: 0, base_reward_silver: 0, base_reward_qi: 8000, required_exercise_minutes: 60, success_rate_base: 35, danger_level: 4, is_special: 0 },
      { id: 'trial-core-3', name: '虚空风劫', description: '虚空中的毁灭之风', type: 'wind', difficulty: 'nightmare', realm_required: 9, base_reward_copper: 0, base_reward_silver: 0, base_reward_qi: 10000, required_exercise_minutes: 70, success_rate_base: 30, danger_level: 5, is_special: 0 },
      { id: 'trial-special-1', name: '仙尊传承', description: '远古仙尊的传承考验', type: 'thunder', difficulty: 'nightmare', realm_required: 10, base_reward_copper: 0, base_reward_silver: 0, base_reward_qi: 30000, required_exercise_minutes: 100, success_rate_base: 20, danger_level: 5, is_special: 1 },
    ];

    for (const trial of trials) {
      await db.run(`
        INSERT INTO heaven_trial_types (id, name, description, type, difficulty, realm_required,
          base_reward_copper, base_reward_silver, base_reward_qi, required_exercise_minutes, success_rate_base, danger_level, is_special)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        trial.id, trial.name, trial.description, trial.type, trial.difficulty,
        trial.realm_required, trial.base_reward_copper, trial.base_reward_silver, trial.base_reward_qi,
        trial.required_exercise_minutes, trial.success_rate_base, trial.danger_level, trial.is_special
      ]);
    }
    console.log('✅ 天劫类型数据初始化完成');
  }

  // 获取所有天劫类型
  static async getAllTrialTypes(): Promise<HeavenTrialType[]> {
    const rows = await db.all('SELECT * FROM heaven_trial_types ORDER BY realm_required, difficulty');
    return rows as HeavenTrialType[];
  }

  // 获取用户当前境界可用的天劫
  static async getAvailableTrials(userId: string): Promise<HeavenTrialType[]> {
    const userCultivation = (await db.get(
      'SELECT realm_level FROM user_cultivation WHERE user_id = ?',
      [userId]
    )) as { realm_level: number } | null;
    const realmLevel = userCultivation?.realm_level || 1;

    const rows = await db.all(`
      SELECT * FROM heaven_trial_types
      WHERE realm_required = ? AND is_special = 0
      ORDER BY difficulty
    `, [realmLevel]);

    return rows as HeavenTrialType[];
  }

  // 创建新的天劫记录
  static async createTrial(userId: string, trialTypeId: string, realmLevel: number): Promise<UserHeavenTrial | null> {
    return await withTransaction(async (tx) => {
      // 事务内重新检查，防止并发创建
      const active = await this.getActiveTrial(userId);
      if (active) return null;

      const pending = (await tx.get(
        `SELECT * FROM user_heaven_trials WHERE user_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
        [userId]
      )) as UserHeavenTrial | null;
      if (pending) return null;

      const trialType = (await tx.get(
        'SELECT * FROM heaven_trial_types WHERE id = ?',
        [trialTypeId]
      )) as HeavenTrialType | null;
      if (!trialType) return null;

      const trialId = uuidv4();
      const now = new Date().toISOString();

      const roundsMap: { [key: string]: number } = { easy: 3, normal: 4, hard: 5, nightmare: 6 };
      const hpMap: { [key: string]: number } = { easy: 100, normal: 120, hard: 150, nightmare: 200 };

      const rewardCopper = trialType.base_reward_copper || 0;
      const rewardSilver = trialType.base_reward_silver || 0;

      try {
        await tx.run(`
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
      } catch (e: any) {
        console.error('[createTrial] INSERT failed:', e.message);
        throw e;
      }

      // Use tx.get so we read within the same transaction (sees uncommitted data)
      const result = await tx.get('SELECT * FROM user_heaven_trials WHERE id = ?', [trialId]);
      return result;
    });
  }

  static async getTrialById(trialId: string): Promise<UserHeavenTrial | null> {
    return (await db.get('SELECT * FROM user_heaven_trials WHERE id = ?', [trialId])) as UserHeavenTrial | null;
  }

  // 获取用户的天劫历史
  static async getUserTrials(userId: string, limit = 10): Promise<UserHeavenTrial[]> {
    return (await db.all(`
      SELECT * FROM user_heaven_trials
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `, [userId, limit])) as UserHeavenTrial[];
  }

  // 获取用户当前进行中的天劫
  static async getActiveTrial(userId: string): Promise<UserHeavenTrial | null> {
    return (await db.get(`
      SELECT * FROM user_heaven_trials
      WHERE user_id = ? AND status = 'in_progress'
      ORDER BY created_at DESC
      LIMIT 1
    `, [userId])) as UserHeavenTrial | null;
  }

  // 开始渡劫
  static async startTrial(trialId: string, userId?: string): Promise<UserHeavenTrial | null> {
    const trial = await this.getTrialById(trialId);
    if (!trial) return null;
    if (userId && trial.user_id !== userId) return null;
    if (trial.status !== 'pending') return trial;

    const now = new Date().toISOString();
    await db.run(
      `UPDATE user_heaven_trials SET status = 'in_progress', started_at = ? WHERE id = ?`,
      [now, trialId]
    );
    return await this.getTrialById(trialId);
  }

  // 执行天劫回合（事务保护，防止并发冲突）
  static async executeRound(trialId: string, action: string, userId: string): Promise<{
    success: boolean;
    trial: UserHeavenTrial | null;
    event: TrialEvent | null;
    message: string;
  }> {
    return await withTransaction(async (tx) => {
      const trial = await this.getTrialById(trialId);
      if (!trial) {
        return { success: false, trial: null, event: null, message: '天劫记录不存在' };
      }

      if (trial.status !== 'in_progress') {
        return { success: false, trial, event: null, message: '天劫未在进行中' };
      }

      if (trial.user_id !== userId) {
        return { success: false, trial, event: null, message: '无权操作此天劫' };
      }

      const context = await this.buildTrialContext(userId, trial);

      const actionResult = trialActionExecutor.execute(action, context);

      const damageDealt = actionResult.damage;
      const damageTaken = actionResult.damageTaken;

      let result = 'partial';
      if (actionResult.hpChange > 0 && damageDealt === 0) {
        result = 'success';
      } else if (damageDealt > 0) {
        result = 'partial';
      } else {
        result = 'failed';
      }

      const eventId = uuidv4();
      await tx.run(`
        INSERT INTO trial_event_logs (
          id, trial_id, user_id, round_num, event_type, event_description,
          damage_taken, damage_dealt, power_change, hp_change, is_critical, result, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        eventId, trialId, userId, trial.current_round + 1, action,
        this.getActionDescription(action),
        damageTaken, damageDealt, actionResult.powerChange, actionResult.hpChange,
        actionResult.isCritical ? 1 : 0, result, new Date().toISOString()
      ]);

      const newHp = Math.max(0, trial.current_hp - damageTaken + actionResult.hpChange);
      const newPower = Math.max(0, Math.min(100, trial.current_power + actionResult.powerChange));
      const newRound = trial.current_round + 1;

      let newStatus = trial.status;
      let message = actionResult.message;

      if (newHp <= 0) {
        newStatus = 'failed';
        message = '💀 渡劫失败！天劫之力过于强大...';
      } else if (newRound >= trial.total_rounds) {
        newStatus = 'success';
        message = '🎉 渡劫成功！境界突破！';
      }

      await tx.run(`
        UPDATE user_heaven_trials SET
          current_hp = ?, current_power = ?, current_round = ?, status = ?,
          completed_at = ?
        WHERE id = ?
      `, [newHp, newPower, newRound, newStatus, newStatus !== 'in_progress' ? new Date().toISOString() : null, trialId]);

      const event = (await tx.get('SELECT * FROM trial_event_logs WHERE id = ?', [eventId])) as TrialEvent;
      const updatedTrial = (await tx.get('SELECT * FROM user_heaven_trials WHERE id = ?', [trialId])) as UserHeavenTrial;
      return {
        success: newStatus !== 'failed',
        trial: updatedTrial,
        event,
        message
      };
    });
  }

  // 构建战斗上下文：汇聚装备、功法、丹药、灵宠、宗门加成
  private static async buildTrialContext(userId: string, trial: UserHeavenTrial): Promise<TrialContext> {
    const cultivation = (await db.get(
      'SELECT realm_level, total_qi FROM user_cultivation WHERE user_id = ?',
      [userId]
    )) as { realm_level: number; total_qi: number } | null;

    const equippedArtifacts = (await db.all(`
      SELECT a.id, a.name, a.effect_type, a.effect_value, a.rarity
      FROM user_artifacts ua JOIN artifacts a ON ua.artifact_id = a.id
      WHERE ua.user_id = ? AND ua.equipped = 1
    `, [userId])) as any[];

    const activeSkills = (await db.all(`
      SELECT s.id, s.name, s.effect_type, s.effect_value, us.level
      FROM user_skills us JOIN skills s ON us.skill_id = s.id
      WHERE us.user_id = ?
    `, [userId])) as any[];

    const now = new Date().toISOString();
    const activePillEffects = (await db.all(`
      SELECT pe.id, p.name, pe.effect_type, pe.effect_value, pe.expires_at
      FROM pill_effects pe JOIN pills p ON pe.pill_id = p.id
      WHERE pe.user_id = ? AND pe.expires_at > ?
    `, [userId, now])) as any[];

    const petRows = (await db.all(`
      SELECT COALESCE(SUM(p.effect_value * up.level), 0) as total FROM user_pets up JOIN pets p ON up.pet_id = p.id WHERE up.user_id = ?
    `, [userId])) as { total: number }[];
    const petBonus = Math.min(0.3, petRows[0]?.total || 0);

    const sectRow = (await db.get(`
      SELECT s.level FROM sect_members sm JOIN sects s ON sm.sect_id = s.id WHERE sm.user_id = ?
    `, [userId])) as { level: number } | null;
    const sectBonus = sectRow ? (SECT_CONFIG[sectRow.level]?.bonus || 0) : 0;

    return {
      trial,
      userId,
      realmLevel: cultivation?.realm_level || 1,
      totalQi: cultivation?.total_qi || 0,
      equippedArtifacts,
      activeSkills,
      activePillEffects,
      petBonus,
      sectBonus,
    };
  }

  // 行动描述映射
  private static getActionDescription(action: string): string {
    const map: Record<string, string> = {
      attack: '你凝聚灵力，向天劫发起攻击',
      defend: '你运转灵力，形成防护屏障',
      meditate: '你进入冥想状态，感受天地灵气',
      use_item: '你使用了储物袋中的灵丹妙药',
      special_skill: '你施展了强大的神通',
      sacrifice_qi: '你燃烧真气，换取强大的力量',
      channel_power: '你蓄力中，准备下一轮爆发',
      use_artifact: '你激活了法宝的特效',
      call_pet: '你召唤灵宠前来助战',
      pray: '你向天道祈祷',
    };
    return map[action] || '你试图对抗天劫';
  }

  // 完成天劫并发放奖励
  static async completeTrial(trialId: string, userId: string): Promise<{ success: boolean; message: string; rewards: any }> {
    const trial = await this.getTrialById(trialId);
    if (!trial) {
      return { success: false, message: '天劫记录不存在', rewards: null };
    }

    if (trial.status === 'rewarded') {
      return { success: false, message: '奖励已领取', rewards: null };
    }

    if (trial.user_id !== userId) {
      return { success: false, message: '无权领取此天劫奖励', rewards: null };
    }

    const realmAfter = trial.realm_after;

    return await withTransaction(async (tx) => {
      // 事务内重新检查状态
      const currentTrial = (await tx.get(
        'SELECT status, reward_qi, reward_copper, reward_silver, realm_after FROM user_heaven_trials WHERE id = ? AND user_id = ?',
        [trialId, userId]
      )) as any;
      if (!currentTrial) return { success: false, message: '天劫记录不存在', rewards: null };
      if (currentTrial.status === 'rewarded') return { success: false, message: '奖励已领取', rewards: null };

      const copper = currentTrial.reward_copper || 0;
      const silver = currentTrial.reward_silver || 0;
      const qi = currentTrial.reward_qi || 0;

      if (currentTrial.status !== 'success') {
        const consolationCopper = Math.floor(copper * 0.1);
        if (consolationCopper > 0) {
          await tx.run(
            'UPDATE user_cultivation SET copper = copper + ? WHERE user_id = ?',
            [consolationCopper, userId]
          );
        }
        await tx.run(
          "UPDATE user_heaven_trials SET status = 'rewarded' WHERE id = ?",
          [trialId]
        );
        return {
          success: false,
          message: `渡劫失败...获得 ${consolationCopper} 铜钱安慰奖`,
          rewards: { copper: consolationCopper, silver: 0, qi: 0 }
        };
      }

      if (copper > 0) await userRepository.addCopper(userId, copper, tx);
      if (silver > 0) await userRepository.addSilver(userId, silver, tx);
      await tx.run(
        'UPDATE user_cultivation SET total_qi = total_qi + ?, current_qi = current_qi + ? WHERE user_id = ?',
        [qi, qi, userId]
      );
      await taskService.onTrialSuccess(userId);
      await tx.run(
        "UPDATE user_heaven_trials SET status = 'rewarded' WHERE id = ?",
        [trialId]
      );

      const rewardDesc: string[] = [];
      if (copper > 0) rewardDesc.push(`${copper}铜钱`);
      if (silver > 0) rewardDesc.push(`${silver}银两`);

      return {
        success: true,
        message: `渡劫成功！获得 ${rewardDesc.join('和')} 和 ${qi} 真气！请前往突破界面提升境界。`,
        rewards: { copper, silver, qi, realm: realmAfter }
      };
    });
  }

  // 跳过天劫（使用铜钱）
  static async skipTrial(trialId: string, userId: string, copperCost: number): Promise<{ success: boolean; message: string }> {
    const trial = await this.getTrialById(trialId);
    if (!trial) {
      return { success: false, message: '天劫记录不存在' };
    }

    if (trial.status !== 'pending' && trial.status !== 'in_progress') {
      return { success: false, message: '天劫已结束，无法跳过' };
    }

    if (trial.user_id !== userId) {
      return { success: false, message: '无权跳过此天劫' };
    }

    return await withTransaction(async (tx) => {
      const result = await tx.run(
        'UPDATE user_cultivation SET copper = copper - ? WHERE user_id = ? AND copper >= ?',
        [copperCost, userId, copperCost]
      );

      if (result.changes === 0) {
        return { success: false, message: '铜钱不足' };
      }

      await tx.run(
        `UPDATE user_heaven_trials SET status = 'skipped', completed_at = ? WHERE id = ?`,
        [new Date().toISOString(), trialId]
      );

      return {
        success: true,
        message: `使用了 ${copperCost} 铜钱跳过了天劫`
      };
    });
  }

  // 添加渡劫准备加成
  static async addPreparation(
    userId: string,
    trialId: string,
    prepType: string,
    bonusType: string,
    bonusValue: number
  ): Promise<void> {
    await withTransaction(async (tx) => {
      const trial = await tx.get(
        'SELECT id FROM user_heaven_trials WHERE id = ? AND user_id = ?',
        [trialId, userId]
      );
      if (!trial) throw new Error('天劫不存在或无权操作');

      const MAX_PREPARATIONS = 5;
      const existingCount = (await tx.get(
        'SELECT COUNT(*) as count FROM trial_preparations WHERE trial_id = ? AND user_id = ?',
        [trialId, userId]
      )) as { count: number };
      if (existingCount.count >= MAX_PREPARATIONS) {
        throw new Error(`每次天劫最多使用${MAX_PREPARATIONS}次准备加成`);
      }

      const MAX_BONUS_PER_TYPE: Record<string, number> = { attack: 200, defense: 200, hp: 200 };
      const currentBonus = (await tx.get(
        bonusType === 'hp'
          ? 'SELECT max_hp as val FROM user_heaven_trials WHERE id = ? AND user_id = ?'
          : `SELECT ${bonusType}_bonus as val FROM user_heaven_trials WHERE id = ? AND user_id = ?`,
        [trialId, userId]
      )) as { val: number } | undefined;
      const currentVal = currentBonus?.val ?? 0;
      const maxBonus = MAX_BONUS_PER_TYPE[bonusType] ?? 200;
      const effectiveBonus = Math.min(bonusValue, Math.max(0, maxBonus - currentVal));
      if (effectiveBonus <= 0) {
        throw new Error(`${bonusType}加成已达上限（${maxBonus}）`);
      }

      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      await tx.run(`
        INSERT INTO trial_preparations (id, user_id, trial_id, realm_target, preparation_type, bonus_type, bonus_value, is_active, expires_at, created_at)
        VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?, ?)
      `, [uuidv4(), userId, trialId, prepType, bonusType, effectiveBonus, expiresAt, new Date().toISOString()]);

      if (bonusType === 'attack') {
        await tx.run(
          'UPDATE user_heaven_trials SET attack_bonus = attack_bonus + ? WHERE id = ? AND user_id = ?',
          [effectiveBonus, trialId, userId]
        );
      } else if (bonusType === 'defense') {
        await tx.run(
          'UPDATE user_heaven_trials SET defense_bonus = defense_bonus + ? WHERE id = ? AND user_id = ?',
          [effectiveBonus, trialId, userId]
        );
      } else if (bonusType === 'hp') {
        await tx.run(
          'UPDATE user_heaven_trials SET max_hp = max_hp + ?, current_hp = current_hp + ? WHERE id = ? AND user_id = ?',
          [effectiveBonus, effectiveBonus, trialId, userId]
        );
      }
    });
  }

  // 获取天劫统计
  static async getUserTrialStats(userId: string): Promise<any> {
    const total = (await db.get(
      `SELECT COUNT(*) as count FROM user_heaven_trials WHERE user_id = ?`,
      [userId]
    )) as { count: number | string } | undefined;
    const success = (await db.get(
      `SELECT COUNT(*) as count FROM user_heaven_trials WHERE user_id = ? AND status IN ('success', 'rewarded')`,
      [userId]
    )) as { count: number | string } | undefined;
    const failed = (await db.get(
      `SELECT COUNT(*) as count FROM user_heaven_trials WHERE user_id = ? AND status = 'failed'`,
      [userId]
    )) as { count: number | string } | undefined;

    const totalCount = Number(total?.count) || 0;
    const successCount = Number(success?.count) || 0;
    const failedCount = Number(failed?.count) || 0;

    return {
      total: totalCount,
      success: successCount,
      failed: failedCount,
      rate: totalCount > 0 ? Math.round((successCount / totalCount) * 100) : 0
    };
  }
}

export default HeavenTrialService;