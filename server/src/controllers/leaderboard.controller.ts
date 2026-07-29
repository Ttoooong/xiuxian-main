import { Request, Response, NextFunction } from 'express';
import { leaderboardService } from '../services/leaderboard.service';
import { LeaderboardType } from '../types';
import db from '../models/database';
import { config } from '../config';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class LeaderboardController {
  // 获取排行榜
  getLeaderboard = asyncHandler(async (req: Request, res: Response) => {
    const { type, date, startDate, year, month, limit, offset } = req.query;

    const leaderboardType = (type as string) || 'xian';

    const result = await leaderboardService.getLeaderboard(leaderboardType as LeaderboardType, {
      date: date as string,
      startDate: startDate as string,
      year: year ? parseInt(year as string) : undefined,
      month: month ? parseInt(month as string) : undefined,
      limit: Math.min(limit ? parseInt(limit as string) : config.leaderboard.limit, 500),
      offset: Math.max(parseInt(offset as string) || 0, 0),
    });

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取用户排名
  getUserRank = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const type = (req.query.type as LeaderboardType) || LeaderboardType.XIAN;

    const rank = await leaderboardService.getUserRank(userId, type);

    res.json({
      code: 0,
      message: 'success',
      data: { type, rank },
      timestamp: Date.now(),
    });
  });

  // 获取仙榜
  getXianLeaderboard = asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || config.leaderboard.limit, 1), 500);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const result = await leaderboardService.getXianLeaderboard(limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取日行榜
  getDailyLeaderboard = asyncHandler(async (req: Request, res: Response) => {
    const date = req.query.date as string;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || config.leaderboard.limit, 1), 500);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const result = await leaderboardService.getDailyLeaderboard(date, limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取周修榜
  getWeeklyLeaderboard = asyncHandler(async (req: Request, res: Response) => {
    const startDate = req.query.startDate as string;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || config.leaderboard.limit, 1), 500);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const result = await leaderboardService.getWeeklyLeaderboard(startDate, limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取月道榜
  getMonthlyLeaderboard = asyncHandler(async (req: Request, res: Response) => {
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const month = req.query.month ? parseInt(req.query.month as string) : undefined;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || config.leaderboard.limit, 1), 500);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const result = await leaderboardService.getMonthlyLeaderboard(year, month, limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取真气排行榜（仙榜别名）
  getTrueQiRank = asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || config.leaderboard.limit, 1), 500);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const result = await leaderboardService.getXianLeaderboard(limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取步数排行榜
  getStepsRank = asyncHandler(async (req: Request, res: Response) => {
    const date = req.query.date as string;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || config.leaderboard.limit, 1), 500);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const result = await leaderboardService.getStepsLeaderboard(date, limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取境界排行榜
  getRealmRank = asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || config.leaderboard.limit, 1), 500);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const result = await leaderboardService.getRealmLeaderboard(limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取实时榜 Top 10
  getRealtimeTop10 = asyncHandler(async (req: Request, res: Response) => {
    const result = await leaderboardService.getRealtimeTop10();

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取我的排名（统一入口，返回三个榜单的排名）
  getMyRank = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;

    const trueQiRank = await leaderboardService.getUserRank(userId, LeaderboardType.XIAN);

    const today = new Date().toISOString().split('T')[0];
    const userSteps = (await db.get(
      'SELECT COALESCE(steps, 0) as steps FROM daily_qi_records WHERE user_id = ? AND record_date = ?',
      [userId, today]
    )) as { steps: number } | null;
    let stepsRank = -1;
    if (userSteps && userSteps.steps > 0) {
      const stepsRankResult = (await db.get(
        `SELECT COUNT(*) + 1 as rank
         FROM daily_qi_records d
         JOIN users u ON d.user_id = u.id
         WHERE d.record_date = ? AND u.status = 1 AND d.steps > ?`,
        [today, userSteps.steps]
      )) as { rank: number } | undefined;
      stepsRank = stepsRankResult?.rank ?? -1;
    }

    const cultivation = (await db.get(
      'SELECT realm_level, total_qi FROM user_cultivation WHERE user_id = ?',
      [userId]
    )) as { realm_level: number; total_qi: number } | null;

    let realmRank = -1;
    if (cultivation) {
      const rankResult = (await db.get(
        `SELECT COUNT(*) + 1 as rank
         FROM user_cultivation uc
         JOIN users u ON uc.user_id = u.id
         WHERE u.status = 1 AND (
           uc.realm_level > ? OR
           (uc.realm_level = ? AND uc.total_qi > ?)
         )`,
        [cultivation.realm_level, cultivation.realm_level, cultivation.total_qi]
      )) as { rank: number } | undefined;
      realmRank = rankResult?.rank ?? -1;
    }

    const totalResult = (await db.get('SELECT COUNT(*) as total FROM users WHERE status = 1')) as { total: number } | undefined;

    res.json({
      code: 0,
      message: 'success',
      data: {
        true_qi_rank: trueQiRank,
        steps_rank: stepsRank,
        realm_rank: realmRank,
        total_users: totalResult?.total ?? 0,
      },
      timestamp: Date.now(),
    });
  });
}

export const leaderboardController = new LeaderboardController();