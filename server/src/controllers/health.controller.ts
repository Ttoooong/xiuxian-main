import { Request, Response, NextFunction } from 'express';
import { qiService } from '../services/qi.service';
import { meditationRepository } from '../models/meditation.repository';
import { userRepository } from '../models/user.repository';
import { skillRepository } from '../models/skill.repository';
import { healthDataSchema, validate } from '../validators';

const MEDITATION_QI_PER_MINUTE = 10;

export class HealthController {
  // 同步健康数据
  syncHealthData(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const result = qiService.syncHealthData(userId, req.body, req.body.date);

      // 响应字段对齐前端期望
      const data = {
        true_qi_earned: result.qiCalculation.totalQi,
        daily_true_qi: result.cultivation.total_qi,
        multiplier: 1.0,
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

  // 获取历史数据
  getHistoryData(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const days = parseInt(req.query.days as string) || 7;
      const records = qiService.getHistoryData(userId, days);
      
      res.json({
        code: 0,
        message: 'success',
        data: {
          days,
          records,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取统计数据
  getStats(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const days = parseInt(req.query.days as string) || 30;
      const stats = qiService.getUserStats(userId, days);
      
      res.json({
        code: 0,
        message: 'success',
        data: {
          period: `${days}天`,
          ...stats,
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
      qiEarned = Math.floor(qiEarned * (1 + meditationSkillBonus));

      const meditationRecord = meditationRepository.logMeditation(userId, duration_minutes, qiEarned);

      const cultivation = userRepository.getCultivation(userId);
      if (cultivation) {
        userRepository.updateCultivation(userId, {
          total_qi: cultivation.total_qi + qiEarned,
          current_qi: cultivation.current_qi + qiEarned,
        });
      }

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
