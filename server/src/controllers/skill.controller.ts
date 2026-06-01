import { Request, Response, NextFunction } from 'express';
import { skillService } from '../services/skill.service';

export class SkillController {
  // 获取功法商店
  getSkillShop(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const skills = skillService.getSkillShop(userId);

      res.json({
        code: 0,
        message: 'success',
        data: skills,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取功法详情
  getSkillDetail(req: Request, res: Response, next: NextFunction): void {
    try {
      const { skillId } = req.params;
      const userId = req.userId;
      const skill = skillService.getSkillDetail(skillId, userId);

      res.json({
        code: 0,
        message: 'success',
        data: skill,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取我的功法
  getMySkills(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const skills = skillService.getUserSkills(userId);

      res.json({
        code: 0,
        message: 'success',
        data: skills,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 学习功法
  learnSkill(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { skillId } = req.params;
      const result = skillService.learnSkill(userId, skillId);

      res.json({
        code: 0,
        message: result.message,
        data: result.skill,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 升级功法
  upgradeSkill(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { skillId } = req.params;
      const result = skillService.upgradeSkill(userId, skillId);

      res.json({
        code: 0,
        message: result.message,
        data: result.skill,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取真气加成
  getQiBonuses(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const bonuses = skillService.getQiBonuses(userId);

      res.json({
        code: 0,
        message: 'success',
        data: bonuses,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const skillController = new SkillController();
