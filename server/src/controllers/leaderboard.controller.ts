import { Request, Response, NextFunction } from 'express';
import { leaderboardService } from '../services/leaderboard.service';
import { LeaderboardType } from '../types';
import db from '../models/database';

export class LeaderboardController {
  // 获取排行榜
  getLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      const { type, date, startDate, year, month, limit, offset } = req.query;
      
      // 默认返回仙榜
      const leaderboardType = (type as string) || 'xian';
      
      const result = leaderboardService.getLeaderboard(leaderboardType as LeaderboardType, {
        date: date as string,
        startDate: startDate as string,
        year: year ? parseInt(year as string) : undefined,
        month: month ? parseInt(month as string) : undefined,
        limit: Math.min(limit ? parseInt(limit as string) : 100, 500),
        offset: Math.max(parseInt(offset as string) || 0, 0),
      });
      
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

  // 获取用户排名
  getUserRank(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const type = (req.query.type as LeaderboardType) || LeaderboardType.XIAN;

      const rank = leaderboardService.getUserRank(userId, type);
      
      res.json({
        code: 0,
        message: 'success',
        data: {
          type,
          rank,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取仙榜
  getXianLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
      const result = leaderboardService.getXianLeaderboard(limit, offset);
      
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

  // 获取日行榜
  getDailyLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      const date = req.query.date as string;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
      const result = leaderboardService.getDailyLeaderboard(date, limit, offset);
      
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

  // 获取周修榜
  getWeeklyLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      const startDate = req.query.startDate as string;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
      const result = leaderboardService.getWeeklyLeaderboard(startDate, limit, offset);
      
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

  // 获取月道榜
  getMonthlyLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      const month = req.query.month ? parseInt(req.query.month as string) : undefined;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
      const result = leaderboardService.getMonthlyLeaderboard(year, month, limit, offset);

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

  // 获取真气排行榜（仙榜别名）
  getTrueQiRank(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
      const result = leaderboardService.getXianLeaderboard(limit, offset);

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

  // 获取步数排行榜
  getStepsRank(req: Request, res: Response, next: NextFunction): void {
    try {
      const date = req.query.date as string;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
      const result = leaderboardService.getStepsLeaderboard(date, limit, offset);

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

  // 获取境界排行榜
  getRealmRank(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
      const result = leaderboardService.getRealmLeaderboard(limit, offset);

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

  // 获取我的排名（统一入口，返回三个榜单的排名）
  getMyRank(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;

      const trueQiRank = leaderboardService.getUserRank(userId, LeaderboardType.XIAN);

      // 步数排名：按今日步数 DESC 排序
      const today = new Date().toISOString().split('T')[0];
      const userSteps = db.prepare(
        'SELECT COALESCE(steps, 0) as steps FROM daily_qi_records WHERE user_id = ? AND record_date = ?'
      ).get(userId, today) as { steps: number } | null;
      let stepsRank = -1;
      if (userSteps && userSteps.steps > 0) {
        const stepsRankResult = db.prepare(`
          SELECT COUNT(*) + 1 as rank
          FROM daily_qi_records d
          JOIN users u ON d.user_id = u.id
          WHERE d.record_date = ? AND u.status = 1 AND d.steps > ?
        `).get(today, userSteps.steps) as { rank: number };
        stepsRank = stepsRankResult.rank;
      }

      // 境界排名：按 realm_level DESC, total_qi DESC 排序
      const cultivation = db.prepare(
        'SELECT realm_level, total_qi FROM user_cultivation WHERE user_id = ?'
      ).get(userId) as { realm_level: number; total_qi: number } | null;

      let realmRank = -1;
      if (cultivation) {
        const rankResult = db.prepare(`
          SELECT COUNT(*) + 1 as rank
          FROM user_cultivation uc
          JOIN users u ON uc.user_id = u.id
          WHERE u.status = 1 AND (
            uc.realm_level > ? OR
            (uc.realm_level = ? AND uc.total_qi > ?)
          )
        `).get(cultivation.realm_level, cultivation.realm_level, cultivation.total_qi) as { rank: number };
        realmRank = rankResult.rank;
      }

      // 获取总用户数
      const totalResult = db.prepare('SELECT COUNT(*) as total FROM users WHERE status = 1').get() as { total: number };

      res.json({
        code: 0,
        message: 'success',
        data: {
          true_qi_rank: trueQiRank,
          steps_rank: stepsRank,
          realm_rank: realmRank,
          total_users: totalResult.total,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const leaderboardController = new LeaderboardController();
