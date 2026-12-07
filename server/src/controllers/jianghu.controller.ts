import { Request, Response, NextFunction } from 'express';
import {
  enterDungeon,
  getPower,
  getRealm,
  getSectId,
  settleIdle,
  trainSkill,
  useManual,
} from '../services/idle.service';
import { contentRepository } from '../models/content.repository';
import { idleRepository } from '../models/idle.repository';
import { wuxingRealmService } from '../services/wuxing-realm.service';

/**
 * 江湖控制器（Phase 1）
 */

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class JianghuController {
  /** 江湖总状态 */
  getStatus = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const settleResult = await settleIdle(userId);
    const realm = await wuxingRealmService.getRealmInfo(userId);
    const breakdown = await getPower(userId);

    res.json({
      code: 0,
      message: 'success',
      data: {
        settle: settleResult,
        realm,
        power: breakdown,
        sectId: await getSectId(userId),
      },
      timestamp: Date.now(),
    });
  });

  /** 结算放置收益 */
  settle = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await settleIdle(userId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /** 地图与副本列表 */
  getMaps = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const realmLevel = await getRealm(userId);
    const maps = await contentRepository.findAllMaps();
    const dungeons = await contentRepository.findAllDungeons();

    const data = maps.map((m) => ({
      id: m.id,
      name: m.name,
      nameEn: m.name_en,
      description: m.description,
      order: Number(m.sort_order ?? 0),
      realmRequired: Number(m.realm_required ?? 0),
      chapterNo: Number(m.chapter_no ?? 0),
      unlocked: realmLevel >= Number(m.realm_required ?? 0),
      dungeons: dungeons
        .filter((d) => d.map_id === m.id)
        .map((d) => ({
          id: d.id,
          name: d.name,
          nameEn: d.name_en,
          description: d.description,
          realmRequired: Number(d.realm_required ?? 0),
          powerRequired: Number(d.power_required ?? 0),
          dailyLimit: Number(d.daily_limit ?? 3),
          monster: d.monster_json
            ? (typeof d.monster_json === 'string' ? JSON.parse(d.monster_json) : d.monster_json)
            : null,
          drop: d.drop_json
            ? (typeof d.drop_json === 'string' ? JSON.parse(d.drop_json) : d.drop_json)
            : null,
        })),
    }));

    res.json({
      code: 0,
      message: 'success',
      data: { realmLevel, maps: data },
      timestamp: Date.now(),
    });
  });

  /** 进入副本 */
  enterDungeon = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const dungeonId = String(req.params.id ?? req.body?.dungeonId ?? '');
    const result = await enterDungeon(userId, dungeonId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /** 我已习得的武学 */
  getMyMartialArts = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const owned = await idleRepository.findMartialSkills(userId);
    const skills = await contentRepository.findAllSkills();
    const map = new Map(skills.map((s) => [s.id, s]));

    const data = owned.map((m) => {
      const s = map.get(m.skill_id);
      return {
        skillId: m.skill_id,
        name: s?.name ?? m.skill_id,
        description: s?.description ?? '',
        type: s?.type ?? '',
        effectType: s?.effect_type ?? '',
        rarity: s?.rarity ?? 'common',
        sectId: s?.sect_id ?? null,
        level: Number(m.level),
        maxLevel: Number(s?.max_level ?? 10),
        realmRequired: Number(s?.realm_required ?? 0),
        levelCost: Number(s?.level_cost ?? 100),
      };
    });

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /** 修炼武学 */
  train = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const skillId = String(req.params.id ?? req.body?.skillId ?? '');
    const result = await trainSkill(userId, skillId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /** 我拥有的秘籍 */
  getMyManuals = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const owned = await idleRepository.findManuals(userId);
    const manuals = await contentRepository.findAllManuals();
    const map = new Map(manuals.map((m) => [m.id, m]));
    const learnedSkills = new Set((await idleRepository.findMartialSkills(userId)).map((m) => m.skill_id));

    const data = owned.map((m) => {
      const manual = map.get(m.manual_id);
      const skill = manual ? map.get(manual.skill_id) : undefined;
      return {
        manualId: m.manual_id,
        name: manual?.name ?? m.manual_id,
        description: manual?.description ?? '',
        skillId: manual?.skill_id ?? '',
        skillName: skill?.name ?? '',
        rarity: manual?.rarity ?? 'common',
        realmRequired: Number(manual?.realm_required ?? 0),
        learned: manual ? learnedSkills.has(manual.skill_id) : false,
      };
    });

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /** 使用秘籍 */
  useManual = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const manualId = String(req.params.id ?? req.body?.manualId ?? '');
    const result = await useManual(userId, manualId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });
}

export const jianghuController = new JianghuController();
