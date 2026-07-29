import { Request, Response, NextFunction } from 'express';
import { skillService } from '../services/skill.service';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class SkillController {
  // 获取功法商店
  getSkillShop = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const skills = await skillService.getSkillShop(userId);

    res.json({
      code: 0,
      message: 'success',
      data: skills,
      timestamp: Date.now(),
    });
  });

  // 获取功法详情
  getSkillDetail = asyncHandler(async (req: Request, res: Response) => {
    const { skillId } = req.params;
    const userId = req.userId;
    const skill = await skillService.getSkillDetail(skillId, userId);

    res.json({
      code: 0,
      message: 'success',
      data: skill,
      timestamp: Date.now(),
    });
  });

  // 获取我的功法
  getMySkills = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const skills = await skillService.getUserSkills(userId);

    res.json({
      code: 0,
      message: 'success',
      data: skills,
      timestamp: Date.now(),
    });
  });

  // 学习功法
  learnSkill = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { skillId } = req.params;
    const result = await skillService.learnSkill(userId, skillId);

    res.json({
      code: 0,
      message: result.message,
      data: result.skill,
      timestamp: Date.now(),
    });
  });

  // 升级功法
  upgradeSkill = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { skillId } = req.params;
    const result = await skillService.upgradeSkill(userId, skillId);

    res.json({
      code: 0,
      message: result.message,
      data: result.skill,
      timestamp: Date.now(),
    });
  });

  // 获取真气加成
  getQiBonuses = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const bonuses = await skillService.getQiBonuses(userId);

    res.json({
      code: 0,
      message: 'success',
      data: bonuses,
      timestamp: Date.now(),
    });
  });
}

export const skillController = new SkillController();