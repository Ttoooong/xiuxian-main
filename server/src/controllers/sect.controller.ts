import { Request, Response, NextFunction } from 'express';
import { sectService } from '../services/sect.service';

export class SectController {
  // 创建宗门
  createSect(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { name, description } = req.body;

      const result = sectService.createSect({
        name,
        description,
        leader_id: userId,
      });

      res.status(201).json({
        code: 0,
        message: result.message,
        data: result.sect,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取宗门详情
  getSect(req: Request, res: Response, next: NextFunction): void {
    try {
      const { sectId } = req.params;
      const sect = sectService.getSect(sectId);

      res.json({
        code: 0,
        message: 'success',
        data: sect,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取宗门列表
  getSectList(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = sectService.getSectList(limit, offset);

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

  // 搜索宗门
  searchSects(req: Request, res: Response, next: NextFunction): void {
    try {
      const { keyword } = req.query;
      const sects = sectService.searchSects(keyword as string);

      res.json({
        code: 0,
        message: 'success',
        data: sects,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 加入宗门
  joinSect(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { sectId } = req.params;

      const result = sectService.joinSect(sectId, userId);

      res.json({
        code: 0,
        message: result.message,
        data: { member: result.member, sect: result.sect },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 退出宗门
  leaveSect(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const result = sectService.leaveSect(userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取我的宗门
  getMySect(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const result = sectService.getUserSect(userId);

      res.json({
        code: 0,
        message: result ? 'success' : '未加入宗门',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取宗门成员
  getSectMembers(req: Request, res: Response, next: NextFunction): void {
    try {
      const { sectId } = req.params;
      const members = sectService.getSectMembers(sectId);

      res.json({
        code: 0,
        message: 'success',
        data: members,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 设置长老
  setElder(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { sectId, targetUserId } = req.params;

      const result = sectService.setElder(sectId, targetUserId, userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 移除长老
  removeElder(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { sectId, targetUserId } = req.params;

      const result = sectService.removeElder(sectId, targetUserId, userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 转让掌门
  transferLeadership(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { sectId, targetUserId } = req.params;

      const result = sectService.transferLeadership(sectId, targetUserId, userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 解散宗门
  dismissSect(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { sectId } = req.params;

      const result = sectService.dismissSect(sectId, userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取宗门排行榜
  getLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const sects = sectService.getLeaderboard(limit);

      res.json({
        code: 0,
        message: 'success',
        data: sects,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取宗门等级配置
  getSectLevelConfig(req: Request, res: Response, next: NextFunction): void {
    try {
      const config = sectService.getSectLevelConfig();

      res.json({
        code: 0,
        message: 'success',
        data: config,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const sectController = new SectController();
