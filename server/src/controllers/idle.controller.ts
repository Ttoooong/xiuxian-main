import { Request, Response, NextFunction } from 'express';
import { settleIdle, enterDungeon, trainSkill, useManual, IdleSnapshot } from '../services/idle.service';
import { contentRepository } from '../models/content.repository';
import { idleRepository } from '../models/idle.repository';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

/**
 * 江湖（放置）控制器
 *
 * 路由前缀：/api/v1/jianghu
 */
export class IdleController {
  /**
   * 获取当前江湖状态（会先结算离线收益）
   */
  getStatus = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const status = await settleIdle(userId);
    res.json({
      code: 0,
      message: 'success',
      data: status,
      timestamp: Date.now(),
    });
  });

  /**
   * 仅结算，不返回完整状态（客户端轮询用）
   */
  settle = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const status = await settleIdle(userId);
    res.json({
      code: 0,
      message: 'success',
      data: {
        gainedExp: status.gainedExp,
        settledMinutes: status.settledMinutes,
        cultivationExp: status.cultivationExp,
        power: status.power,
        capped: status.capped,
      },
      timestamp: Date.now(),
    });
  });

  /**
   * 地图列表（含各副本）
   */
  getMaps = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const maps = await contentRepository.findAllMaps();
    const dungeons = await contentRepository.findAllDungeons();

    const data = maps.map((m) => ({
      ...m,
      dungeons: dungeons.filter((d) => d.map_id === m.id),
    }));

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /**
   * 进入副本（挂机挑战）
   */
  enterDungeon = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { dungeonId } = req.params;
    const status = await enterDungeon(userId, dungeonId);
    res.json({
      code: 0,
      message: 'success',
      data: status,
      timestamp: Date.now(),
    });
  });

  /**
   * 我已修习的武学
   */
  getMyMartialArts = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const owned = await idleRepository.findMartialSkills(userId);
    const all = await contentRepository.findAllSkills();
    const byId = new Map(all.map((s) => [s.id, s]));

    const data = owned
      .map((o) => {
        const skill = byId.get(o.skill_id);
        if (!skill) return null;
        return {
          skillId: skill.id,
          name: skill.name,
          description: skill.description,
          type: skill.type,
          effectType: skill.effect_type,
          effectValue: skill.effect_value,
          rarity: skill.rarity,
          iconPath: skill.icon_path,
          level: o.level,
          maxLevel: skill.max_level,
          levelCost: skill.level_cost,
          requiredSect: skill.required_sect,
        };
      })
      .filter((x) => x !== null);

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /**
   * 修炼武学（消耗修为提升等级）
   */
  train = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { skillId } = req.params;
    const result = await trainSkill(userId, skillId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /**
   * 使用秘籍（解锁武学）
   */
  useManual = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { manualId } = req.params;
    const result = await useManual(userId, manualId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /**
   * 我持有的秘籍
   */
  getMyManuals = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const manualIds = await idleRepository.findManuals(userId);
    const all = await contentRepository.findAllManuals();
    const data = all
      .filter((m) => manualIds.includes(m.id))
      .map((m) => ({
        manualId: m.id,
        name: m.name,
        description: m.description,
        skillId: m.skill_id,
        rarity: m.rarity,
        requiredRealm: m.required_realm,
        iconPath: m.icon_path,
      }));
    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });
}

export const idleController = new IdleController();
export type { IdleSnapshot };
