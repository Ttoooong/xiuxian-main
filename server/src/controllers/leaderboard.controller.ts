import { Request, Response, NextFunction } from 'express';
import { leaderboardService } from '../services/leaderboard.service';
import { LeaderboardType } from '../types';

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
        limit: limit ? parseInt(limit as string) : 100,
        offset: offset ? parseInt(offset as string) : 0,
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
      const { type } = req.query;
      
      const rank = leaderboardService.getUserRank(userId, type as LeaderboardType);
      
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
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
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
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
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
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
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
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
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
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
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
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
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
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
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

  // 获取我的排名（统一入口）
  getMyRank(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { type } = req.query;

      const rank = leaderboardService.getUserRank(userId, type as LeaderboardType);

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
}

export const leaderboardController = new LeaderboardController();
