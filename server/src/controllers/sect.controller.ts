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
      const page = Math.max(parseInt(req.query.page as string) || 1, 1);
      const pageSize = Math.min(Math.max(parseInt(req.query.page_size as string) || 20, 1), 100);
      const limit = pageSize;
      const offset = (page - 1) * pageSize;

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
      const keyword = req.query.keyword as string | undefined;
      if (!keyword || keyword.trim().length === 0) {
        res.status(400).json({ code: 400, message: '请输入搜索关键词', timestamp: Date.now() });
        return;
      }
      const sects = sectService.searchSects(keyword.trim());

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

  // 升级宗门
  upgradeSect(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { sectId } = req.params;

      const result = sectService.upgradeSect(sectId, userId);

      res.json({
        code: 0,
        message: result.message,
        data: { newLevel: result.newLevel },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取宗门排行榜
  getLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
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

      // 转换为 snake_case 以匹配前端期望
      const data = Object.entries(config).map(([level, cfg]) => ({
        level: parseInt(level, 10),
        name: `等级${level}`,
        max_members: cfg.maxMembers,
        required_true_qi: cfg.requiredQi,
        bonus: cfg.bonus,
      }));

      res.json({
        code: 0,
        message: 'success',
        data,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const sectController = new SectController();
