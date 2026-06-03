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
import { withTransactionSync } from '../models/database';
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
  calculateQi(data: HealthData, userId?: string): QiCalculationResult {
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
    
    // 计算功法加成
    let bonusQi = 0;
    if (userId) {
      const stepsBonus = skillRepository.getQiBonus(userId, 'steps');
      const runningBonus = skillRepository.getQiBonus(userId, 'running');
      const cyclingBonus = skillRepository.getQiBonus(userId, 'cycling');
      const exerciseBonus = skillRepository.getQiBonus(userId, 'exercise');
      const sleepBonus = skillRepository.getQiBonus(userId, 'sleep');
      const allBonus = skillRepository.getQiBonus(userId, 'all');

      // 应用加成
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

    // 计算丹药加成
    let pillBonus = 0;
    if (userId) {
      const qiDoubleBonus = pillService.getEffectBonus(userId, 'qi_double');
      if (qiDoubleBonus > 0) {
        pillBonus += Math.floor((baseQi + bonusQi) * (qiDoubleBonus - 1));
      }
      const sleepPillBonus = pillService.getEffectBonus(userId, 'sleep_bonus');
      if (sleepPillBonus > 0 && details.sleepQi > 0) {
        pillBonus += Math.floor(details.sleepQi * (sleepPillBonus - 1));
      }
      const exercisePillBonus = pillService.getEffectBonus(userId, 'exercise_bonus');
      if (exercisePillBonus > 0 && details.exerciseQi > 0) {
        pillBonus += Math.floor(details.exerciseQi * (exercisePillBonus - 1));
      }
    }

    // 计算宗门加成
    let sectBonus = 0;
    if (userId) {
      const userSect = sectRepository.getUserSect(userId);
      if (userSect) {
        const sectConfig = SECT_CONFIG[userSect.sect.level];
        if (sectConfig && sectConfig.bonus > 0) {
          sectBonus = Math.floor((baseQi + bonusQi) * sectConfig.bonus);
        }
      }
    }

    // 计算法宝加成
    let artifactBonus = 0;
    if (userId) {
      const categories = ['steps', 'running', 'cycling', 'exercise', 'calories', 'sleep'] as const;
      const qiKeys = ['stepsQi', 'runningQi', 'cyclingQi', 'exerciseQi', 'caloriesQi', 'sleepQi'] as const;
      for (let i = 0; i < categories.length; i++) {
        const bonus = artifactRepository.getEffectBonus(userId, categories[i]);
        if (bonus > 0 && details[qiKeys[i]] > 0) {
          artifactBonus += Math.floor(details[qiKeys[i]] * bonus);
        }
      }
    }

    // 计算灵宠加成
    let petBonus = 0;
    if (userId) {
      const petBonuses = petRepository.getPetBonus(userId);
      const qiKeys = ['stepsQi', 'runningQi', 'cyclingQi', 'exerciseQi', 'caloriesQi', 'sleepQi'] as const;
      const categories = ['steps', 'running', 'cycling', 'exercise', 'calories', 'sleep'] as const;
      for (let i = 0; i < categories.length; i++) {
        const bonus = petBonuses[categories[i]] || 0;
        if (bonus > 0 && details[qiKeys[i]] > 0) {
          petBonus += Math.floor(details[qiKeys[i]] * bonus);
        }
      }
    }

    // 计算VIP加成
    let vipBonus = 0;
    if (userId) {
      const vipQiBonus = vipService.getVipQiBonus(userId);
      if (vipQiBonus > 0) {
        vipBonus = Math.floor((baseQi + bonusQi) * vipQiBonus);
      }
    }

    const totalQi = baseQi + bonusQi + pillBonus + sectBonus + artifactBonus + petBonus + vipBonus;

    return { baseQi, bonusQi: bonusQi + pillBonus + sectBonus + artifactBonus + petBonus + vipBonus, totalQi, details };
  }

  // 同步健康数据（使用事务确保数据一致性，幂等：重复同步同一天只算增量）
  syncHealthData(userId: string, data: HealthData, date?: string): SyncHealthResult {
    const result = withTransactionSync(() => {
      const recordDate = date || new Date().toISOString().split('T')[0];

      const qiCalculation = this.calculateQi(data, userId);

      // 查询当天已有记录，计算真气增量
      const existingRecord = dailyQiRepository.findByUserAndDate(userId, recordDate);
      let qiDelta = qiCalculation.totalQi;
      let copperDelta = Math.min(Math.floor((data.steps || 0) / 1000), 50) * 5;

      if (existingRecord) {
        // 已有记录：只算增量（新值 - 旧值）
        const oldQiCalculation = this.calculateQi({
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

      const record = dailyQiRepository.upsert(
        userId,
        recordDate,
        data,
        qiCalculation.totalQi,
        qiCalculation.bonusQi
      );

      const cultivation = userRepository.getCultivation(userId);
      if (!cultivation) {
        throw new NotFoundError('用户修仙数据不存在');
      }

      // 只累加增量，原子操作避免竞态
      if (qiDelta > 0) {
        userRepository.addQi(userId, qiDelta);
      }

      if (copperDelta > 0) {
        userRepository.addCopper(userId, copperDelta);
      }

      let breakthroughProgress: { taskId: string; progress: number; isCompleted: boolean } | undefined;
      const activeTask = breakthroughRepository.findActiveByUser(userId);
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
          const updatedTask = breakthroughRepository.updateProgress(activeTask.id, {
            current_steps: activeTask.current_steps + deltaSteps,
            current_running: activeTask.current_running + deltaRunning,
            current_cycling: activeTask.current_cycling + deltaCycling,
            current_exercise: activeTask.current_exercise + deltaExercise,
          });

          const progress = breakthroughRepository.getProgress(updatedTask!);
          breakthroughProgress = {
            taskId: activeTask.id,
            progress: progress.overall,
            isCompleted: breakthroughRepository.isTaskCompleted(updatedTask!),
          };
        }
      }

      // 重新读取更新后的修仙数据
      const updatedCultivation = userRepository.getCultivation(userId)!;

      return {
        record,
        qiCalculation,
        cultivation: {
          realm_level: updatedCultivation.realm_level,
          realm_name: updatedCultivation.realm_name,
          total_qi: updatedCultivation.total_qi,
          current_qi: updatedCultivation.current_qi,
          stones: userRepository.getStones(userId),
          ...userRepository.getCurrency(userId),
        },
        breakthroughProgress,
      };
    });

    // 健康同步后自动更新成就进度（事务外，避免嵌套）
    this._updateAchievementProgress(userId, data);

    return result;
  }

  private _updateAchievementProgress(userId: string, data: HealthData): void {
    try {
      achievementRepository.initUserAchievements(userId);

      if (data.steps && data.steps > 0) {
        const totalSteps = db.prepare('SELECT SUM(steps) as total FROM daily_qi_records WHERE user_id = ?')
          .get(userId) as { total: number } | undefined;
        if (totalSteps?.total) {
          const before = db.prepare(`
            SELECT a.id, a.name FROM achievements a
            JOIN user_achievements ua ON a.id = ua.achievement_id
            WHERE ua.user_id = ? AND a.target_type = 'total_steps' AND ua.unlocked = 0
          `).all(userId) as { id: string; name: string }[];

          achievementRepository.updateProgress(userId, 'total_steps', totalSteps.total);

          for (const b of before) {
            const after = db.prepare('SELECT unlocked FROM user_achievements WHERE user_id = ? AND achievement_id = ?')
              .get(userId, b.id) as { unlocked: number } | undefined;
            if (after?.unlocked === 1) {
              notificationRepository.create(userId, 'achievement_unlocked', '成就解锁！', `恭喜解锁成就「${b.name}」`);
            }
          }
        }
      }

      const cultivation = userRepository.getCultivation(userId);
      if (cultivation) {
        const beforeRealm = db.prepare(`
          SELECT a.id, a.name FROM achievements a
          JOIN user_achievements ua ON a.id = ua.achievement_id
          WHERE ua.user_id = ? AND a.target_type = 'realm' AND ua.unlocked = 0
        `).all(userId) as { id: string; name: string }[];

        achievementRepository.updateProgress(userId, 'realm', cultivation.realm_level);

        for (const b of beforeRealm) {
          const after = db.prepare('SELECT unlocked FROM user_achievements WHERE user_id = ? AND achievement_id = ?')
            .get(userId, b.id) as { unlocked: number } | undefined;
          if (after?.unlocked === 1) {
            notificationRepository.create(userId, 'achievement_unlocked', '成就解锁！', `恭喜解锁成就「${b.name}」`);
          }
        }

        if (cultivation.stones > 0) {
          achievementRepository.updateProgress(userId, 'total_stones', cultivation.stones);
        }
      }
    } catch {
      // 成就更新失败不影响主流程
    }
  }

  // 获取今日数据
  getTodayData(userId: string): DailyQiRecord | null {
    const today = new Date().toISOString().split('T')[0];
    return dailyQiRepository.findByUserAndDate(userId, today);
  }

  // 获取历史数据
  getHistoryData(userId: string, days: number = 7): DailyQiRecord[] {
    return dailyQiRepository.findRecentByUser(userId, days);
  }

  // 获取用户统计数据
  getUserStats(userId: string, days: number = 30) {
    return dailyQiRepository.getUserStats(userId, days);
  }

  // 检查并触发天劫（事务保护，防止并发重复惩罚）
  checkTribulation(userId: string): {
    triggered: boolean;
    punishment?: number;
    message?: string;
  } {
    return withTransactionSync(() => {
      const cultivation = userRepository.getCultivation(userId);
      if (!cultivation) {
        return { triggered: false };
      }

      const today = new Date().toISOString().split('T')[0];
      if (cultivation.last_tribulation_date === today) {
        return { triggered: false };
      }

      const todayRecord = this.getTodayData(userId);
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
        userRepository.updateCultivation(userId, {
          last_tribulation_date: today,
        });
        return { triggered: false };
      }

      let finalPunishmentRate = punishmentRate;
      const tribulationEffect = pillService.hasTribulationReduce(userId);
      if (tribulationEffect.hasEffect) {
        finalPunishmentRate = punishmentRate * (1 - tribulationEffect.reduceRate);
      }
      // 法宝减免效果
      const artifactReduce = artifactRepository.getEffectBonus(userId, 'tribulation_reduce');
      if (artifactReduce > 0) {
        finalPunishmentRate = finalPunishmentRate * (1 - Math.min(artifactReduce, 0.5));
      }

      const punishment = Math.floor(cultivation.current_qi * finalPunishmentRate);

      if (punishment <= 0) {
        // 真气已为0或减免后无惩罚，不触发天劫
        userRepository.updateCultivation(userId, { last_tribulation_date: today });
        return { triggered: false };
      }

      // 原子扣减真气，避免竞态
      db.prepare(
        'UPDATE user_cultivation SET current_qi = MAX(0, current_qi - ?), tribulation_count = tribulation_count + 1, last_tribulation_date = ?, updated_at = ? WHERE user_id = ?'
      ).run(punishment, today, new Date().toISOString(), userId);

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
