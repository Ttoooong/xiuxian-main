import { dailyQiRepository, DailyQiRecord, HealthData } from '../models/daily-qi.repository';
import { userRepository } from '../models/user.repository';
import { breakthroughRepository } from '../models/breakthrough.repository';
import { skillRepository } from '../models/skill.repository';
import { pillService } from './pill.service';
import { config } from '../config';
import { REALM_NAMES, SECT_CONFIG } from '../types';
import { sectRepository } from '../models/sect.repository';
import { artifactRepository, petRepository } from '../models/item.repository';
import { vipService } from './vip.service';
import { withTransaction } from '../models/database';
import { achievementRepository } from '../models/task.repository';
import { NotFoundError } from '../utils/errors';
import { notificationRepository } from '../models/notification.repository';
import db from '../models/database';

export interface QiCalculationResult {
  baseQi: number;
  bonusQi: number;
  totalQi: number;
  details: {
    stepsQi: number;
    runningQi: number;
    cyclingQi: number;
    exerciseQi: number;
    caloriesQi: number;
    sleepQi: number;
  };
}

export interface SyncHealthResult {
  record: DailyQiRecord;
  qiCalculation: QiCalculationResult;
  cultivation: {
    realm_level: number;
    realm_name: string;
    total_qi: number;
    current_qi: number;
    stones: number;
  };
  breakthroughProgress?: {
    taskId: string;
    progress: number;
    isCompleted: boolean;
  };
}

export class QiService {
  // 计算真气（含功法加成）
  async calculateQi(data: HealthData, userId?: string): Promise<QiCalculationResult> {
    const details = {
      stepsQi: Math.floor((data.steps || 0) * config.qi.perStep),
      runningQi: Math.floor((data.running_distance || 0) * config.qi.perRunningKm),
      cyclingQi: Math.floor((data.cycling_distance || 0) * config.qi.perCyclingKm),
      exerciseQi: Math.floor((data.exercise_duration || 0) * config.qi.perExerciseMinute),
      caloriesQi: Math.floor((data.calories || 0) * config.qi.perCalorie),
      sleepQi: data.sleep_hours
        ? (data.sleep_hours >= 7 && data.sleep_hours <= 8)
          ? config.qi.perGoodSleep
          : (data.sleep_hours >= 6 && data.sleep_hours < 7) || (data.sleep_hours > 8 && data.sleep_hours <= 9)
            ? Math.floor(config.qi.perGoodSleep * 0.5)
            : 0
        : 0,
    };

    const baseQi = Object.values(details).reduce((sum, val) => sum + val, 0);

    let bonusQi = 0;
    if (userId) {
      const stepsBonus = await skillRepository.getQiBonus(userId, 'steps');
      const runningBonus = await skillRepository.getQiBonus(userId, 'running');
      const cyclingBonus = await skillRepository.getQiBonus(userId, 'cycling');
      const exerciseBonus = await skillRepository.getQiBonus(userId, 'exercise');
      const sleepBonus = await skillRepository.getQiBonus(userId, 'sleep');
      const allBonus = await skillRepository.getQiBonus(userId, 'all');

      if (details.stepsQi > 0 && (stepsBonus > 0 || allBonus > 0)) {
        bonusQi += Math.floor(details.stepsQi * (stepsBonus + allBonus));
      }
      if (details.runningQi > 0 && (runningBonus > 0 || allBonus > 0)) {
        bonusQi += Math.floor(details.runningQi * (runningBonus + allBonus));
      }
      if (details.cyclingQi > 0 && (cyclingBonus > 0 || allBonus > 0)) {
        bonusQi += Math.floor(details.cyclingQi * (cyclingBonus + allBonus));
      }
      if (details.exerciseQi > 0 && (exerciseBonus > 0 || allBonus > 0)) {
        bonusQi += Math.floor(details.exerciseQi * (exerciseBonus + allBonus));
      }
      if (details.sleepQi > 0 && (sleepBonus > 0 || allBonus > 0)) {
        bonusQi += Math.floor(details.sleepQi * (sleepBonus + allBonus));
      }
    }

    let pillBonus = 0;
    if (userId) {
      const qiDoubleBonus = await pillService.getEffectBonus(userId, 'qi_double');
      if (qiDoubleBonus > 0) {
        pillBonus += Math.floor((baseQi + bonusQi) * (qiDoubleBonus - 1));
      }
      const sleepPillBonus = await pillService.getEffectBonus(userId, 'sleep_bonus');
      if (sleepPillBonus > 0 && details.sleepQi > 0) {
        pillBonus += Math.floor(details.sleepQi * (sleepPillBonus - 1));
      }
      const exercisePillBonus = await pillService.getEffectBonus(userId, 'exercise_bonus');
      if (exercisePillBonus > 0 && details.exerciseQi > 0) {
        pillBonus += Math.floor(details.exerciseQi * (exercisePillBonus - 1));
      }
    }

    let sectBonus = 0;
    if (userId) {
      const userSect = await sectRepository.getUserSect(userId);
      if (userSect) {
        const sectConfig = SECT_CONFIG[userSect.sect.level];
        if (sectConfig && sectConfig.bonus > 0) {
          sectBonus = Math.floor((baseQi + bonusQi) * sectConfig.bonus);
        }
      }
    }

    let artifactBonus = 0;
    if (userId) {
      const categories = ['steps', 'running', 'cycling', 'exercise', 'calories', 'sleep'] as const;
      const qiKeys = ['stepsQi', 'runningQi', 'cyclingQi', 'exerciseQi', 'caloriesQi', 'sleepQi'] as const;
      for (let i = 0; i < categories.length; i++) {
        const bonus = await artifactRepository.getEffectBonus(userId, categories[i]);
        if (bonus > 0 && details[qiKeys[i]] > 0) {
          artifactBonus += Math.floor(details[qiKeys[i]] * bonus);
        }
      }
    }

    let petBonus = 0;
    if (userId) {
      const petBonuses = await petRepository.getPetBonus(userId);
      const qiKeys = ['stepsQi', 'runningQi', 'cyclingQi', 'exerciseQi', 'caloriesQi', 'sleepQi'] as const;
      const categories = ['steps', 'running', 'cycling', 'exercise', 'calories', 'sleep'] as const;
      for (let i = 0; i < categories.length; i++) {
        const bonus = petBonuses[categories[i]] || 0;
        if (bonus > 0 && details[qiKeys[i]] > 0) {
          petBonus += Math.floor(details[qiKeys[i]] * bonus);
        }
      }
    }

    let vipBonus = 0;
    if (userId) {
      const vipQiBonus = await vipService.getVipQiBonus(userId);
      if (vipQiBonus > 0) {
        vipBonus = Math.floor((baseQi + bonusQi) * vipQiBonus);
      }
    }

    const totalQi = baseQi + bonusQi + pillBonus + sectBonus + artifactBonus + petBonus + vipBonus;

    return {
      baseQi,
      bonusQi: bonusQi + pillBonus + sectBonus + artifactBonus + petBonus + vipBonus,
      totalQi,
      details
    };
  }

  // 同步健康数据（使用事务确保数据一致性，幂等：重复同步同一天只算增量）
  async syncHealthData(userId: string, data: HealthData, date?: string): Promise<SyncHealthResult> {
    const result = await withTransaction(async (tx) => {
      const recordDate = date || new Date().toISOString().split('T')[0];

      const qiCalculation = await this.calculateQi(data, userId);

      const existingRecord = await dailyQiRepository.findByUserAndDate(userId, recordDate, tx);
      let qiDelta = qiCalculation.totalQi;
      let copperDelta = Math.min(Math.floor((data.steps || 0) / 1000), 50) * 5;

      if (existingRecord) {
        const oldQiCalculation = await this.calculateQi({
          steps: existingRecord.steps,
          running_distance: existingRecord.running_distance,
          cycling_distance: existingRecord.cycling_distance,
          exercise_duration: existingRecord.exercise_duration,
          calories: existingRecord.calories,
          sleep_hours: existingRecord.sleep_hours,
        }, userId);

        qiDelta = Math.max(0, qiCalculation.totalQi - oldQiCalculation.totalQi);

        const oldCopper = Math.min(Math.floor((existingRecord.steps || 0) / 1000), 50) * 5;
        copperDelta = Math.max(0, copperDelta - oldCopper);
      }

      const record = await dailyQiRepository.upsert(
        userId,
        recordDate,
        data,
        qiCalculation.totalQi,
        qiCalculation.bonusQi,
        tx
      );

      const cultivation = await userRepository.getCultivation(userId);
      if (!cultivation) {
        throw new NotFoundError('用户修仙数据不存在');
      }

      if (qiDelta > 0) {
        await userRepository.addQi(userId, qiDelta, tx);
      }

      if (copperDelta > 0) {
        await userRepository.addCopper(userId, copperDelta, tx);
      }

      let breakthroughProgress: { taskId: string; progress: number; isCompleted: boolean } | undefined;
      const activeTask = await breakthroughRepository.findActiveByUser(userId, tx);
      if (activeTask) {
        const oldSteps = existingRecord?.steps || 0;
        const oldRunning = existingRecord?.running_distance || 0;
        const oldCycling = existingRecord?.cycling_distance || 0;
        const oldExercise = existingRecord?.exercise_duration || 0;
        const newSteps = data.steps || 0;
        const newRunning = data.running_distance || 0;
        const newCycling = data.cycling_distance || 0;
        const newExercise = data.exercise_duration || 0;

        const deltaSteps = Math.max(0, newSteps - oldSteps);
        const deltaRunning = Math.max(0, newRunning - oldRunning);
        const deltaCycling = Math.max(0, newCycling - oldCycling);
        const deltaExercise = Math.max(0, newExercise - oldExercise);

        if (deltaSteps > 0 || deltaRunning > 0 || deltaCycling > 0 || deltaExercise > 0) {
          const updatedTask = await breakthroughRepository.updateProgress(activeTask.id, {
            current_steps: activeTask.current_steps + deltaSteps,
            current_running: activeTask.current_running + deltaRunning,
            current_cycling: activeTask.current_cycling + deltaCycling,
            current_exercise: activeTask.current_exercise + deltaExercise,
          }, tx);

          if (updatedTask) {
            const progress = breakthroughRepository.getProgress(updatedTask);
            breakthroughProgress = {
              taskId: activeTask.id,
              progress: progress.overall,
              isCompleted: breakthroughRepository.isTaskCompleted(updatedTask),
            };
          }
        }
      }

      const updatedCultivation = await userRepository.getCultivation(userId);
      if (!updatedCultivation) {
        throw new NotFoundError('用户修仙数据不存在');
      }

      const currency = await userRepository.getCurrency(userId);

      return {
        record,
        qiCalculation,
        cultivation: {
          realm_level: updatedCultivation.realm_level,
          realm_name: updatedCultivation.realm_name,
          total_qi: updatedCultivation.total_qi,
          current_qi: updatedCultivation.current_qi,
          ...currency,
        },
        breakthroughProgress,
      };
    });

    // 健康同步后自动更新成就进度（事务外，避免嵌套）
    await this._updateAchievementProgress(userId, data);

    return result;
  }

  private async _updateAchievementProgress(userId: string, data: HealthData): Promise<void> {
    try {
      await achievementRepository.initUserAchievements(userId);

      if (data.steps && data.steps > 0) {
        const totalSteps = (await db.get(
          'SELECT SUM(steps) as total FROM daily_qi_records WHERE user_id = ?',
          [userId]
        )) as { total: number } | undefined;
        if (totalSteps?.total) {
          const before = (await db.all(
            `SELECT a.id, a.name FROM achievements a
             JOIN user_achievements ua ON a.id = ua.achievement_id
             WHERE ua.user_id = ? AND a.target_type = 'total_steps' AND ua.unlocked = 0`
          , [userId])) as { id: string; name: string }[];

          await achievementRepository.updateProgress(userId, 'total_steps', totalSteps.total);

          for (const b of before) {
            const after = (await db.get(
              'SELECT unlocked FROM user_achievements WHERE user_id = ? AND achievement_id = ?',
              [userId, b.id]
            )) as { unlocked: number } | undefined;
            if (after?.unlocked === 1) {
              await notificationRepository.create(userId, 'achievement_unlocked', '成就解锁！', `恭喜解锁成就「${b.name}」`);
            }
          }
        }
      }

      const cultivation = await userRepository.getCultivation(userId);
      if (cultivation) {
        const beforeRealm = (await db.all(
          `SELECT a.id, a.name FROM achievements a
           JOIN user_achievements ua ON a.id = ua.achievement_id
           WHERE ua.user_id = ? AND a.target_type = 'realm' AND ua.unlocked = 0`
        , [userId])) as { id: string; name: string }[];

        await achievementRepository.updateProgress(userId, 'realm', cultivation.realm_level);

        for (const b of beforeRealm) {
          const after = (await db.get(
            'SELECT unlocked FROM user_achievements WHERE user_id = ? AND achievement_id = ?',
            [userId, b.id]
          )) as { unlocked: number } | undefined;
          if (after?.unlocked === 1) {
            await notificationRepository.create(userId, 'achievement_unlocked', '成就解锁！', `恭喜解锁成就「${b.name}」`);
          }
        }

        if (cultivation.stones > 0) {
          await achievementRepository.updateProgress(userId, 'total_stones', cultivation.stones);
        }
      }
    } catch {
      // 成就更新失败不影响主流程
    }
  }

  // 获取今日数据
  async getTodayData(userId: string): Promise<DailyQiRecord | null> {
    const today = new Date().toISOString().split('T')[0];
    return await dailyQiRepository.findByUserAndDate(userId, today);
  }

  // 获取历史数据
  async getHistoryData(userId: string, days: number = 7): Promise<DailyQiRecord[]> {
    return await dailyQiRepository.findRecentByUser(userId, days);
  }

  // 获取用户统计数据
  async getUserStats(userId: string, days: number = 30) {
    return await dailyQiRepository.getUserStats(userId, days);
  }

  // 检查并触发天劫（事务保护，防止并发重复惩罚）
  async checkTribulation(userId: string): Promise<{
    triggered: boolean;
    punishment?: number;
    message?: string;
  }> {
    return await withTransaction(async (tx) => {
      const cultivation = await userRepository.getCultivation(userId);
      if (!cultivation) {
        return { triggered: false };
      }

      const today = new Date().toISOString().split('T')[0];
      if (cultivation.last_tribulation_date === today) {
        return { triggered: false };
      }

      const todayRecord = await this.getTodayData(userId);
      if (!todayRecord || todayRecord.steps === 0) {
        return { triggered: false };
      }

      let requiredSteps = 0;
      let punishmentRate = 0;
      let tribulationName = '';

      if (cultivation.realm_level >= 13) {
        requiredSteps = config.tribulation.yuanying;
        punishmentRate = 0.5;
        tribulationName = '九重天劫';
      } else if (cultivation.realm_level >= 10) {
        requiredSteps = config.tribulation.jindan;
        punishmentRate = 0.3;
        tribulationName = '大天劫';
      } else if (cultivation.realm_level >= 7) {
        requiredSteps = config.tribulation.zhuji;
        punishmentRate = 0.2;
        tribulationName = '中天劫';
      } else if (cultivation.realm_level >= 1) {
        requiredSteps = config.tribulation.lianqi;
        punishmentRate = 0.1;
        tribulationName = '小天劫';
      } else {
        return { triggered: false };
      }

      if (todayRecord.steps >= requiredSteps) {
        await tx.run(
          'UPDATE user_cultivation SET last_tribulation_date = ?, updated_at = ? WHERE user_id = ?',
          [today, new Date().toISOString(), userId]
        );
        return { triggered: false };
      }

      let finalPunishmentRate = punishmentRate;
      const tribulationEffect = await pillService.hasTribulationReduce(userId);
      if (tribulationEffect.hasEffect) {
        finalPunishmentRate = punishmentRate * (1 - tribulationEffect.reduceRate);
      }
      const artifactReduce = await artifactRepository.getEffectBonus(userId, 'tribulation_reduce');
      if (artifactReduce > 0) {
        finalPunishmentRate = finalPunishmentRate * (1 - Math.min(artifactReduce, 0.5));
      }

      const punishment = Math.floor(cultivation.current_qi * finalPunishmentRate);

      if (punishment <= 0) {
        await tx.run(
          'UPDATE user_cultivation SET last_tribulation_date = ?, updated_at = ? WHERE user_id = ?',
          [today, new Date().toISOString(), userId]
        );
        return { triggered: false };
      }

      await tx.run(
        `UPDATE user_cultivation
         SET current_qi = MAX(0, current_qi - ?), tribulation_count = tribulation_count + 1, last_tribulation_date = ?, updated_at = ?
         WHERE user_id = ?`,
        [punishment, today, new Date().toISOString(), userId]
      );

      const reducedPercent = tribulationEffect.hasEffect ? Math.round(tribulationEffect.reduceRate * 100) : 0;
      const messagePrefix = reducedPercent > 0 ? `${tribulationName}降临！护心丹减免${reducedPercent}%伤害，` : `${tribulationName}降临！`;
      return {
        triggered: true,
        punishment,
        message: `${messagePrefix}未达到每日${requiredSteps}步要求，损失${punishment}真气。`,
      };
    });
  }
}

export const qiService = new QiService();