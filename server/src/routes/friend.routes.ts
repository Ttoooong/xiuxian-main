import { Router } from 'express';
import { friendController } from '../controllers/friend.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate, sendRequestByUsernameSchema } from '../validators';
import { friendRecommendationService } from '../services/friend-recommendation.service';
import { friendshipRepository } from '../models/friendship.repository';
import { userRepository } from '../models/user.repository';
import db from '../models/database';

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

// 好友请求
router.post('/request/:friendId', friendController.sendRequest.bind(friendController));
router.post('/request-by-username', validate(sendRequestByUsernameSchema), friendController.sendRequestByUsername.bind(friendController));
router.post('/accept/:friendId', friendController.acceptRequest.bind(friendController));
router.post('/reject/:friendId', friendController.rejectRequest.bind(friendController));

// 好友管理
router.get('/', friendController.getFriends.bind(friendController));
router.get('/count', friendController.getFriendCount.bind(friendController));
router.get('/check/:targetId', friendController.checkFriendship.bind(friendController));
router.delete('/:friendId', friendController.deleteFriend.bind(friendController));

// 好友请求列表
router.get('/requests/pending', friendController.getPendingRequests.bind(friendController));
router.get('/requests/sent', friendController.getSentRequests.bind(friendController));

// 黑名单
router.post('/block/:targetId', friendController.blockUser.bind(friendController));
router.delete('/block/:targetId', friendController.unblockUser.bind(friendController));
router.get('/blocked', friendController.getBlockedList.bind(friendController));

// ==================== 块2 新增：推荐 / 搜索 / 备注 / 亲密度 / 资料 ====================

// 好友推荐
router.get('/recommendations', async (req, res, next) => {
  try {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 50);
    const list = await friendRecommendationService.getRecommendations(userId, limit);
    res.json({ code: 0, message: 'success', data: list, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 搜索用户
router.get('/search', async (req, res, next) => {
  try {
    const keyword = (req.query.q as string || '').trim();
    if (!keyword) {
      return res.json({ code: 0, message: 'success', data: [], timestamp: Date.now() });
    }
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 50);
    const list = await friendRecommendationService.searchUsers(keyword, limit);
    res.json({ code: 0, message: 'success', data: list, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 好友资料（详细）
router.get('/profile/:userId', async (req, res, next) => {
  try {
    const viewerId = req.userId!;
    const targetUserId = req.params.userId;

    const user = await userRepository.getProfile(targetUserId);
    if (!user) {
      return res.status(404).json({ code: 404, message: '用户不存在', timestamp: Date.now() });
    }

    // 亲密度
    const friendship = await friendshipRepository.findAcceptedBetween(viewerId, targetUserId);

    // 宗门
    const sect = (await db.get(
      `SELECT s.id as sect_id, s.name as sect_name FROM sects s
       JOIN sect_members sm ON s.id = sm.sect_id
       WHERE sm.user_id = ?`,
      [targetUserId]
    )) as any;

    res.json({
      code: 0,
      message: 'success',
      data: {
        ...user,
        remark: friendship?.remark ?? null,
        intimacy: friendship?.intimacy ?? 0,
        last_interaction_at: friendship?.last_interaction_at ?? null,
        is_friend: !!friendship,
        sect_id: sect?.sect_id ?? null,
        sect_name: sect?.sect_name ?? null,
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

// 设置备注
router.put('/remark/:friendId', async (req, res, next) => {
  try {
    const userId = req.userId!;
    const { friendId } = req.params;
    const { remark } = req.body as { remark: string };

    if (remark && remark.length > 30) {
      return res.status(400).json({ code: 400, message: '备注最多30字符', timestamp: Date.now() });
    }

    const friendship = await friendshipRepository.findAcceptedBetween(userId, friendId);
    if (!friendship) {
      return res.status(404).json({ code: 404, message: '好友关系不存在', timestamp: Date.now() });
    }

    await friendshipRepository.updateRemark(friendship.id, remark || null);

    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 拉黑原因更新
router.put('/block/:targetId/reason', async (req, res, next) => {
  try {
    const userId = req.userId!;
    const { targetId } = req.params;
    const { reason } = req.body as { reason: string };

    const updated = await friendshipRepository.updateBlockReason(userId, targetId, reason || null);
    res.json({ code: 0, message: 'success', data: { updated }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;