/**
 * 道友动态（朋友圈）REST 接口
 */

import { Router, NextFunction } from 'express';
import { postRepository, PostVisibility } from '../models/post.repository';
import { authMiddleware } from '../middleware/auth.middleware';
import { wsBroadcaster } from '../ws/ws-broadcaster';
import { userRepository } from '../models/user.repository';

const router = Router();
router.use(authMiddleware);

// Feed
router.get('/feed', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const posts = await postRepository.getFeed(userId, limit, offset);
    res.json({ code: 0, message: 'success', data: posts, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 获取某人的帖子
router.get('/user/:userId', async (req, res, next: NextFunction) => {
  try {
    const viewerId = req.userId!;
    const targetUserId = req.params.userId;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const posts = await postRepository.getUserPosts(targetUserId, viewerId, limit, offset);
    res.json({ code: 0, message: 'success', data: posts, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 发布动态
router.post('/', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { content, images, visibility } = req.body as {
      content: string; images?: string[]; visibility?: PostVisibility;
    };
    if (!content || !content.trim()) {
      return res.status(400).json({ code: 400, message: '内容不能为空', timestamp: Date.now() });
    }
    if (content.length > 2000) {
      return res.status(400).json({ code: 400, message: '内容最多2000字符', timestamp: Date.now() });
    }

    const post = await postRepository.create(userId, content.trim(), images || [], visibility || 'public');
    const author = await userRepository.findById(userId);

    // 实时推送给好友和关注者
    wsBroadcaster.broadcast('moments_post_created', {
      post: { ...post, author_nickname: author?.nickname || author?.username, author_avatar: author?.avatar },
    });

    res.json({ code: 0, message: 'success', data: post, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 删除动态
router.delete('/:postId', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const ok = await postRepository.delete(req.params.postId, userId);
    if (!ok) {
      return res.status(404).json({ code: 404, message: '帖子不存在或无权删除', timestamp: Date.now() });
    }
    wsBroadcaster.broadcast('moments_post_deleted', { post_id: req.params.postId });
    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 点赞
router.post('/:postId/like', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const post = await postRepository.findById(req.params.postId);
    if (!post) {
      return res.status(404).json({ code: 404, message: '帖子不存在', timestamp: Date.now() });
    }
    const ok = await postRepository.like(req.params.postId, userId);
    if (ok) {
      wsBroadcaster.broadcast('moments_post_liked', {
        post_id: req.params.postId,
        user_id: userId,
      });
      // 通知帖子作者
      if (post.user_id !== userId) {
        wsBroadcaster.toUser(post.user_id, 'notification', {
          type: 'post_liked',
          post_id: post.id,
          from_user_id: userId,
        }, { topic: `user:${post.user_id}`, persist: false });
      }
    }
    res.json({ code: 0, message: 'success', data: { liked: ok }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 取消点赞
router.delete('/:postId/like', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    await postRepository.unlike(req.params.postId, userId);
    wsBroadcaster.broadcast('moments_post_unliked', {
      post_id: req.params.postId,
      user_id: userId,
    });
    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 评论
router.post('/:postId/comments', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { content, parent_id } = req.body as { content: string; parent_id?: string };
    if (!content || !content.trim()) {
      return res.status(400).json({ code: 400, message: '评论不能为空', timestamp: Date.now() });
    }
    const post = await postRepository.findById(req.params.postId);
    if (!post) {
      return res.status(404).json({ code: 404, message: '帖子不存在', timestamp: Date.now() });
    }

    const comment = await postRepository.comment(req.params.postId, userId, content.trim(), parent_id || null);

    wsBroadcaster.broadcast('moments_post_commented', {
      post_id: req.params.postId,
      comment,
    });

    // 通知帖子作者
    if (post.user_id !== userId) {
      wsBroadcaster.toUser(post.user_id, 'notification', {
        type: 'post_commented',
        post_id: post.id,
        from_user_id: userId,
        preview: content.trim().substring(0, 50),
      }, { topic: `user:${post.user_id}`, persist: false });
    }

    res.json({ code: 0, message: 'success', data: comment, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 评论列表
router.get('/:postId/comments', async (req, res, next: NextFunction) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const comments = await postRepository.getComments(req.params.postId, limit, offset);
    res.json({ code: 0, message: 'success', data: comments, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;