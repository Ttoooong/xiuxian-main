/**
 * 宗门禁言 REST 接口
 */

import { Router, NextFunction } from 'express';
import { sectMuteService, MuteDuration } from '../services/sect-mute.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { sectRepository } from '../models/sect.repository';
import { logger } from '../utils/logger';

const router = Router({ mergeParams: true });
router.use(authMiddleware);

async function assertCanManage(sectId: string, userId: string): Promise<{ ok: boolean; role?: string }> {
  const row = await sectRepository.getMember(sectId, userId);
  if (!row) return { ok: false };
  if (row.role === 'leader' || row.role === 'elder') return { ok: true, role: row.role };
  return { ok: false };
}

// 禁言
router.post('/', async (req, res, next: NextFunction) => {
  try {
    const sectId = (req.params as { sectId?: string }).sectId!;
    const operatorId = req.userId!;
    const { user_id, duration, reason } = req.body as {
      user_id: string; duration: MuteDuration; reason?: string;
    };

    const perm = await assertCanManage(sectId, operatorId);
    if (!perm.ok) {
      return res.status(403).json({ code: 403, message: '无权操作', timestamp: Date.now() });
    }

    // 长老不能禁言同等级或更高的成员
    if (perm.role === 'elder') {
      const target = await sectRepository.getMember(sectId, user_id);
      if (target && (target.role === 'leader' || target.role === 'elder')) {
        return res.status(403).json({ code: 403, message: '长老无法禁言同等级成员', timestamp: Date.now() });
      }
    }

    const result = await sectMuteService.mute(sectId, operatorId, user_id, duration, reason);
    logger.info(`Sect mute: sect=${sectId} op=${operatorId} target=${user_id} duration=${duration}`);
    res.json({ code: 0, message: 'success', data: result, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 解禁
router.delete('/:userId', async (req, res, next: NextFunction) => {
  try {
    const sectId = (req.params as { sectId?: string }).sectId!;
    const operatorId = req.userId!;
    const targetUserId = req.params.userId;

    const perm = await assertCanManage(sectId, operatorId);
    if (!perm.ok) {
      return res.status(403).json({ code: 403, message: '无权操作', timestamp: Date.now() });
    }
    if (perm.role === 'elder') {
      const target = await sectRepository.getMember(sectId, targetUserId);
      if (target && (target.role === 'leader' || target.role === 'elder')) {
        return res.status(403).json({ code: 403, message: '长老无法解禁同等级成员', timestamp: Date.now() });
      }
    }

    const ok = await sectMuteService.unmute(sectId, operatorId, targetUserId);
    res.json({ code: 0, message: 'success', data: { unmute: ok }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 获取被禁言列表
router.get('/', async (req, res, next: NextFunction) => {
  try {
    const sectId = (req.params as { sectId?: string }).sectId!;
    const list = await sectMuteService.getMutedMembers(sectId);
    res.json({ code: 0, message: 'success', data: list, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;