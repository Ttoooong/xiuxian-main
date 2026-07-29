/**
 * WS — Moments (道友动态) Tests
 * T2.7: 动态 CRUD；点赞/评论；私密仅自己可见；
 *       post:created/liked/commented topic 推送
 */

import db from '../../models/database';
import { postRepository, PostVisibility } from '../../models/post.repository';

let dbReachable = false;

beforeAll(async () => {
  try {
    await db.get('SELECT 1 as ok');
    dbReachable = true;
  } catch {
    dbReachable = false;
  }
});

describe('Moments — Posts (integration)', () => {
  const authorId = `post-author-${Date.now()}`;
  const viewerId = `post-viewer-${Date.now()}`;

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run('DELETE FROM post_likes WHERE user_id IN (?, ?)', [authorId, viewerId]);
      await db.run('DELETE FROM post_comments WHERE user_id IN (?, ?)', [authorId, viewerId]);
      await db.run('DELETE FROM posts WHERE user_id IN (?, ?)', [authorId, viewerId]);
    } catch { /* ignore */ }
  });

  (dbReachable ? it : it.skip)('create: 发布公开动态', async () => {
    const post = await postRepository.create(authorId, 'hello world', [], 'public');
    expect(post).toBeDefined();
    expect(post.user_id).toBe(authorId);
    expect(post.content).toBe('hello world');
    expect(post.visibility).toBe('public');
  });

  (dbReachable ? it : it.skip)('create: 发布私密动态', async () => {
    const post = await postRepository.create(authorId, 'private post', [], 'private');
    expect(post.visibility).toBe('private');
  });

  (dbReachable ? it : it.skip)('findById: 查到刚发布的动态', async () => {
    const created = await postRepository.create(authorId, 'findme', [], 'public');
    const found = await postRepository.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.content).toBe('findme');
  });

  (dbReachable ? it : it.skip)('like: 点赞 +1', async () => {
    const post = await postRepository.create(authorId, 'likable', [], 'public');
    const liked = await postRepository.like(post.id, viewerId);
    expect(liked).toBe(true);
    const likes = await postRepository.getLikes(post.id);
    expect(likes.some(l => l.user_id === viewerId)).toBe(true);
  });

  (dbReachable ? it : it.skip)('like: 重复点赞不报错（DB UNIQUE 约束保护）', async () => {
    const post = await postRepository.create(authorId, 'dup-like', [], 'public');
    await postRepository.like(post.id, viewerId);
    await expect(postRepository.like(post.id, viewerId)).resolves.toBeDefined();
  });

  (dbReachable ? it : it.skip)('unlike: 取消点赞', async () => {
    const post = await postRepository.create(authorId, 'unlikeable', [], 'public');
    await postRepository.like(post.id, viewerId);
    const unliked = await postRepository.unlike(post.id, viewerId);
    expect(unliked).toBe(true);
    const likes = await postRepository.getLikes(post.id);
    expect(likes.some(l => l.user_id === viewerId)).toBe(false);
  });

  (dbReachable ? it : it.skip)('comment: 评论', async () => {
    const post = await postRepository.create(authorId, 'commentable', [], 'public');
    const c = await postRepository.comment(post.id, viewerId, 'nice post!');
    expect(c).toBeDefined();
    expect(c.content).toBe('nice post!');
    expect(c.user_id).toBe(viewerId);

    const comments = await postRepository.getComments(post.id);
    expect(comments.some(cm => cm.content === 'nice post!')).toBe(true);
  });

  (dbReachable ? it : it.skip)('comment: 嵌套回复（parent_id）', async () => {
    const post = await postRepository.create(authorId, 'nested', [], 'public');
    const parent = await postRepository.comment(post.id, viewerId, 'parent comment');
    const child = await postRepository.comment(post.id, authorId, 'reply', parent.id);
    expect(child.parent_id).toBe(parent.id);
  });

  (dbReachable ? it : it.skip)('delete: 作者可删除自己的动态', async () => {
    const post = await postRepository.create(authorId, 'deletable', [], 'public');
    const deleted = await postRepository.delete(post.id, authorId);
    expect(deleted).toBe(true);
    const found = await postRepository.findById(post.id);
    expect(found).toBeNull();
  });

  (dbReachable ? it : it.skip)('getFeed: 返回动态列表', async () => {
    const feed = await postRepository.getFeed(viewerId, 10, 0);
    expect(Array.isArray(feed)).toBe(true);
    // 每条动态应有 like_count / comment_count 字段
    if (feed.length > 0) {
      expect(feed[0]).toHaveProperty('like_count');
      expect(feed[0]).toHaveProperty('comment_count');
    }
  });

  (dbReachable ? it : it.skip)('getUserPosts: 只返回该用户公开动态（私密不出现）', async () => {
    const privatePost = await postRepository.create(authorId, 'my private', [], 'private');
    const publicPost = await postRepository.create(authorId, 'my public', [], 'public');
    const userPosts = await postRepository.getUserPosts(authorId, viewerId, 50, 0);
    const ids = userPosts.map(p => p.id);
    expect(ids).toContain(publicPost.id);
    // viewer 是陌生人 → 不应看到私密
    expect(ids).not.toContain(privatePost.id);
  });
});