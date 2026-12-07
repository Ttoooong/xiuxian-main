import { Request, Response, NextFunction } from 'express';
import { storyService } from '../services/story.service';
import { encounterService } from '../services/encounter.service';
import { contentRepository } from '../models/content.repository';
import { getRealm } from '../services/idle.service';

/**
 * 剧情控制器（Phase 3.3）
 */

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class StoryController {
  /** 章节列表（含玩家进度） */
  getChapters = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const chapters = await storyService.getChapters(userId);
    res.json({
      code: 0,
      message: 'success',
      data: chapters,
      timestamp: Date.now(),
    });
  });

  /** 某章的剧情节点 */
  getStories = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const chapterId = String(req.params.chapterId ?? '');
    const stories = await storyService.getStoriesByChapter(userId, chapterId);
    res.json({
      code: 0,
      message: 'success',
      data: stories,
      timestamp: Date.now(),
    });
  });

  /** 当前应推进的节点 */
  getCurrentNode = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const chapterId = String(req.params.chapterId ?? '');
    const node = await storyService.getCurrentNode(userId, chapterId);
    res.json({
      code: 0,
      message: 'success',
      data: node,
      timestamp: Date.now(),
    });
  });

  /** 推进剧情 */
  advance = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const storyId = String(req.params.id ?? req.body?.storyId ?? '');
    const optionId = String(req.body?.optionId ?? '');
    const result = await storyService.advance(userId, storyId, optionId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /** 奇遇图鉴 */
  getEncounters = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const encounters = await encounterService.listEncounters(userId);
    res.json({
      code: 0,
      message: 'success',
      data: encounters,
      timestamp: Date.now(),
    });
  });

  /** 选择奇遇选项 */
  chooseEncounter = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const encounterId = String(req.params.id ?? req.body?.encounterId ?? '');
    const optionId = String(req.body?.optionId ?? '');
    const result = await encounterService.choose(userId, encounterId, optionId);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /** 尝试触发奇遇（探索接口） */
  triggerEncounter = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const realmLevel = await getRealm(userId);
    const mapId = req.body?.mapId ? String(req.body.mapId) : null;
    const result = await encounterService.tryTrigger(userId, mapId, realmLevel);
    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /** 剧情大纲（章节摘要 + 节点数） */
  getOutline = asyncHandler(async (_req: Request, res: Response) => {
    const chapters = await contentRepository.findAllChapters();
    const stories = await contentRepository.findAllStories();
    const counts = new Map<string, number>();
    for (const s of stories) {
      counts.set(s.chapter_id, (counts.get(s.chapter_id) ?? 0) + 1);
    }
    res.json({
      code: 0,
      message: 'success',
      data: chapters.map((c) => ({
        id: c.id,
        name: c.name,
        chapterNo: Number(c.chapter_no),
        arc: c.arc,
        description: c.description,
        realmRequired: Number(c.realm_required ?? 0),
        nodeCount: counts.get(c.id) ?? 0,
      })),
      timestamp: Date.now(),
    });
  });
}

export const storyController = new StoryController();
