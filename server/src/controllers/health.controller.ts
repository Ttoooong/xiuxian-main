import { Request, Response, NextFunction } from 'express';
import { qiService } from '../services/qi.service';
import { meditationRepository } from '../models/meditation.repository';
import { userRepository } from '../models/user.repository';
import { skillRepository } from '../models/skill.repository';
import { healthDataSchema, validate } from '../validators';
import { ValidationError } from '../utils/errors';

const MEDITATION_QI_PER_MINUTE = 10;

export class HealthController {
  // 同步健康数据
  syncHealthData(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const date = req.body.date;
      if (date && date > new Date().toISOString().split('T')[0]) {
        res.status(400).json({ code: 400, message: '不能提交未来日期的健康数据', timestamp: Date.now() });
        return;
      }
      const result = qiService.syncHealthData(userId, req.body, date);

      // 境界加成倍率：每境界增加5%
      const realmMultiplier = 1.0 + (result.cultivation.realm_level ?? 0) * 0.05;

      // 响应字段对齐前端期望
      const data = {
        true_qi_earned: result.qiCalculation.totalQi,
        daily_true_qi: result.cultivation.total_qi,
        multiplier: realmMultiplier,
        health_record: {
          steps: result.record.steps,
          calories: result.record.calories,
          running_distance: result.record.running_distance,
          cycling_distance: result.record.cycling_distance,
          exercise_duration: result.record.exercise_duration,
        },
        cultivation: result.cultivation,
        breakthroughProgress: result.breakthroughProgress,
      };

      res.json({
        code: 0,
        message: '健康数据同步成功',
        data,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取今日数据
  getTodayData(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const record = qiService.getTodayData(userId);
      
      res.json({
        code: 0,
        message: 'success',
        data: record,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取历史数据（对齐前端期望的分页格式）
  getHistoryData(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const page = Math.max(parseInt(req.query.page as string) || 1, 1);
      const pageSize = Math.min(Math.max(parseInt(req.query.page_size as string) || 30, 1), 100);
      const days = Math.min(Math.max(parseInt(req.query.days as string) || 30, 1), 365);

      const allRecords = qiService.getHistoryData(userId, days);

      // 映射为前端期望的字段名
      const mappedRecords = allRecords.map((r: any) => ({
        date: r.record_date,
        steps: r.steps || 0,
        calories: r.calories || 0,
        running_distance: r.running_distance || 0,
        cycling_distance: r.cycling_distance || 0,
        exercise_duration: r.exercise_duration || 0,
        true_qi_earned: r.qi_earned || 0,
      }));

      // 分页
      const total = mappedRecords.length;
      const start = (page - 1) * pageSize;
      const records = mappedRecords.slice(start, start + pageSize);

      res.json({
        code: 0,
        message: 'success',
        data: {
          total,
          page,
          page_size: pageSize,
          records,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取统计数据（对齐前端期望的字段名）
  getStats(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const period = (req.query.period as string) || 'week';
      const days = period === 'week' ? 7 : period === 'month' ? 30 : 365;
      const stats = qiService.getUserStats(userId, days);

      // 获取每日明细用于图表
      const dailyRecords = qiService.getHistoryData(userId, days);
      const chartData = dailyRecords.map((r: any) => ({
        date: r.record_date,
        steps: r.steps || 0,
        true_qi: r.qi_earned || 0,
      }));

      res.json({
        code: 0,
        message: 'success',
        data: {
          period,
          total_steps: stats.totalSteps,
          total_calories: stats.totalCalories,
          total_distance: stats.totalRunning + stats.totalCycling,
          total_active_minutes: stats.totalExercise,
          total_true_qi: stats.totalQi,
          daily_avg: stats.avgQi,
          chart_data: chartData,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 检查天劫
  checkTribulation(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const result = qiService.checkTribulation(userId);

      res.json({
        code: 0,
        message: 'success',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 记录冥想
  logMeditation(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { duration_minutes } = req.body;

      if (!duration_minutes || duration_minutes <= 0) {
        res.status(400).json({
          code: 400,
          message: '冥想时长必须大于0',
          timestamp: Date.now(),
        });
        return;
      }

      if (duration_minutes > 480) {
        res.status(400).json({
          code: 400,
          message: '单次冥想时长不能超过8小时',
          timestamp: Date.now(),
        });
        return;
      }

      let qiEarned = duration_minutes * MEDITATION_QI_PER_MINUTE;

      const meditationSkillBonus = skillRepository.getSkillBonus(userId, 'meditation');
      const seclusionBonus = skillRepository.getSkillBonus(userId, 'seclusion');
      qiEarned = Math.floor(qiEarned * (1 + meditationSkillBonus + seclusionBonus));

      const { withTransactionSync } = require('../models/database');
      const DAILY_MEDITATION_CAP = 480;

      const meditationRecord = withTransactionSync(() => {
        // 事务内检查每日上限，防止 TOCTOU 竞态
        const todayMinutes = meditationRepository.getTotalMinutesToday(userId);
        if (todayMinutes + duration_minutes > DAILY_MEDITATION_CAP) {
          throw new ValidationError(`今日冥想时长已达上限（${DAILY_MEDITATION_CAP}分钟），剩余可用 ${Math.max(0, DAILY_MEDITATION_CAP - todayMinutes)} 分钟`);
        }

        const record = meditationRepository.logMeditation(userId, duration_minutes, qiEarned);
        userRepository.addQi(userId, qiEarned);
        return record;
      });

      res.json({
        code: 0,
        message: '冥想记录成功',
        data: {
          record: meditationRecord,
          qi_earned: qiEarned,
          bonus_applied: meditationSkillBonus > 0,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const healthController = new HealthController();
