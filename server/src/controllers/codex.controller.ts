import { Request, Response, NextFunction } from 'express';
import { contentRepository } from '../models/content.repository';
import { idleRepository } from '../models/idle.repository';
import { powerService, PowerBreakdown } from '../services/power.service';
import { getRealm } from '../services/idle.service';

/**
 * 图鉴控制器（Phase 2）
 *
 * 武学图鉴 / 秘籍图鉴：展示全部内容 + 玩家拥有状态
 */

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class CodexController {
  /** 武学图鉴 */
  getMartialCodex = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const realmLevel = await getRealm(userId);
    const skills = await contentRepository.findAllSkills();
    const owned = await idleRepository.findMartialSkills(userId);
    const ownedMap = new Map(owned.map((m) => [m.skill_id, Number(m.level)]));
    const sectMap = new Map(
      (await contentRepository.findAllSects()).map((s) => [s.id, s.name])
    );

    const data = skills.map((s) => {
      const level = ownedMap.get(s.id) ?? 0;
      const learned = level > 0;
      const maxLevel = Number(s.max_level ?? 10);
      const required = Number(s.realm_required ?? 0);
      const realmOk = realmLevel >= required;
      return {
        skillId: s.id,
        name: s.name,
        description: s.description,
        type: s.type,
        effectType: s.effect_type,
        rarity: s.rarity,
        sectId: s.sect_id,
        sectName: s.sect_id ? (sectMap.get(s.sect_id) ?? '') : '江湖散人',
        realmRequired: required,
        maxLevel,
        learned,
        level,
        maxed: learned && level >= maxLevel,
        realmOk,
        levelCost: Number(s.level_cost ?? 100),
        effectValue: Number(s.effect_value ?? 0),
      };
    });

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /** 秘籍图鉴 */
  getManualCodex = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const realmLevel = await getRealm(userId);
    const manuals = await contentRepository.findAllManuals();
    const owned = new Set((await idleRepository.findManuals(userId)).map((m) => m.manual_id));
    const skills = new Map((await contentRepository.findAllSkills()).map((s) => [s.id, s]));
    const learnedSkills = new Set((await idleRepository.findMartialSkills(userId)).map((m) => m.skill_id));
    const dungeons = await contentRepository.findAllDungeons();
    const maps = new Map((await contentRepository.findAllMaps()).map((m) => [m.id, m.name]));

    const data = manuals.map((m) => {
      const skill = skills.get(m.skill_id);
      const required = Number(m.realm_required ?? 0);
      // 掉落来源：查找引用该秘籍的副本
      const dropFrom = dungeons.find((d) => {
        const drop = d.drop_json
          ? (typeof d.drop_json === 'string' ? JSON.parse(d.drop_json) : d.drop_json)
          : null;
        return drop?.itemId === m.id;
      });
      return {
        manualId: m.id,
        name: m.name,
        description: m.description,
        skillId: m.skill_id,
        skillName: skill?.name ?? '',
        skillIds: m.skill_ids
          ? (typeof m.skill_ids === 'string' ? JSON.parse(m.skill_ids) : m.skill_ids)
          : [],
        rarity: m.rarity,
        realmRequired: required,
        price: Number(m.price ?? 0),
        priceCurrency: m.price_currency,
        owned: owned.has(m.id),
        skillLearned: skill ? learnedSkills.has(skill.id) : false,
        realmOk: realmLevel >= required,
        usable: owned.has(m.id) && realmLevel >= required,
        dropFrom: dropFrom?.id ?? null,
        dropFromName: dropFrom ? `${maps.get(dropFrom.map_id) ?? ''}·${dropFrom.name}` : null,
      };
    });

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /** 武学详情 */
  getMartialDetail = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const skillId = String(req.params.id ?? '');
    const skill = await contentRepository.findSkillById(skillId);
    if (!skill) {
      res.status(404).json({
        code: 404,
        message: `武学不存在：${skillId}`,
        data: null,
        timestamp: Date.now(),
      });
      return;
    }

    const owned = (await idleRepository.findMartialSkills(userId)).find((m) => m.skill_id === skillId);
    const parsed = typeof skill.skill_json === 'string' ? JSON.parse(skill.skill_json) : skill.skill_json;

    res.json({
      code: 0,
      message: 'success',
      data: {
        skillId: skill.id,
        name: skill.name,
        description: skill.description,
        type: skill.type,
        effectType: skill.effect_type,
        rarity: skill.rarity,
        sectId: skill.sect_id,
        realmRequired: Number(skill.realm_required ?? 0),
        maxLevel: Number(skill.max_level ?? 10),
        levelCost: Number(skill.level_cost ?? 100),
        levels: parsed?.levels ?? {},
        learned: !!owned,
        level: owned ? Number(owned.level) : 0,
      },
      timestamp: Date.now(),
    });
  });

  /** 战力构成 */
  getPowerBreakdown = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const breakdown: PowerBreakdown = await powerService.recalcAndSave(userId);
    res.json({
      code: 0,
      message: 'success',
      data: breakdown,
      timestamp: Date.now(),
    });
  });
}

export const codexController = new CodexController();
