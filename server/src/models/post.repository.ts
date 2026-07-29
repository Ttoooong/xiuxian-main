/**
 * 帖子（道友动态）仓库
 *
 * 帖子可见性：
 * - public：所有人可见
 * - friends：好友可见
 * - private：仅自己可见
 */

import db from './database';
import { v4 as uuidv4 } from 'uuid';

export type PostVisibility = 'public' | 'friends' | 'private';

export interface Post {
  id: string;
  user_id: string;
  content: string;
  images: string | null; // JSON array of URLs
  visibility: string;
  created_at: string;
  updated_at: string;
}

export interface PostLike {
  id: string;
  post_id: string;
  user_id: string;
  created_at: string;
}

export interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
}

class PostRepository {
  // ==================== 帖子 ====================

  async create(userId: string, content: string, images: string[] = [], visibility: PostVisibility = 'public'): Promise<Post> {
    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO posts (id, user_id, content, images, visibility, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, content, JSON.stringify(images), visibility, now, now]
    );
    return (await db.get('SELECT * FROM posts WHERE id = ?', [id])) as Post;
  }

  async findById(id: string): Promise<Post | null> {
    return (await db.get('SELECT * FROM posts WHERE id = ?', [id])) as Post | null;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const result = await db.run(
      `DELETE FROM posts WHERE id = ? AND user_id = ?`,
      [id, userId]
    );
    return result.changes > 0;
  }

  /**
   * Feed：好友 + 自己的帖子（公开 / 好友可见）
   */
  async getFeed(userId: string, limit: number = 20, offset: number = 0): Promise<(Post & { author_nickname: string; author_avatar: string | null; author_realm: string; like_count: number; comment_count: number; liked: boolean })[]> {
    return (await db.all(
      `SELECT p.*,
              u.nickname as author_nickname,
              u.avatar as author_avatar,
              uc.realm_name as author_realm,
              (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as like_count,
              (SELECT COUNT(*) FROM post_comments pc WHERE pc.post_id = p.id) as comment_count,
              EXISTS(SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = ?) as liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       LEFT JOIN user_cultivation uc ON u.id = uc.user_id
       WHERE (
         p.visibility = 'public'
         OR p.user_id = ?
         OR (p.visibility = 'friends' AND EXISTS(
           SELECT 1 FROM friendships f
           WHERE ((f.user_id = ? AND f.friend_id = p.user_id) OR (f.user_id = p.user_id AND f.friend_id = ?))
             AND f.status = 'accepted'
         ))
       )
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, userId, userId, userId, limit, offset]
    )) as any[];
  }

  async getUserPosts(userId: string, viewerId: string, limit: number = 20, offset: number = 0): Promise<(Post & { like_count: number; comment_count: number; liked: boolean })[]> {
    return (await db.all(
      `SELECT p.*,
              (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as like_count,
              (SELECT COUNT(*) FROM post_comments pc WHERE pc.post_id = p.id) as comment_count,
              EXISTS(SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = ?) as liked
       FROM posts p
       WHERE p.user_id = ?
         AND (
           p.visibility = 'public'
           OR p.user_id = ?
           OR (p.visibility = 'friends' AND EXISTS(
             SELECT 1 FROM friendships f
             WHERE ((f.user_id = ? AND f.friend_id = ?) OR (f.user_id = ? AND f.friend_id = ?))
               AND f.status = 'accepted'
           ))
         )
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [viewerId, userId, viewerId, viewerId, userId, viewerId, userId, limit, offset]
    )) as any[];
  }

  // ==================== 点赞 ====================

  async like(postId: string, userId: string): Promise<boolean> {
    const existing = await db.get(
      `SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?`,
      [postId, userId]
    );
    if (existing) return false;

    const id = uuidv4();
    await db.run(
      `INSERT INTO post_likes (id, post_id, user_id, created_at) VALUES (?, ?, ?, ?)`,
      [id, postId, userId, new Date().toISOString()]
    );
    return true;
  }

  async unlike(postId: string, userId: string): Promise<boolean> {
    const result = await db.run(
      `DELETE FROM post_likes WHERE post_id = ? AND user_id = ?`,
      [postId, userId]
    );
    return result.changes > 0;
  }

  async getLikes(postId: string): Promise<PostLike[]> {
    return (await db.all(
      `SELECT * FROM post_likes WHERE post_id = ? ORDER BY created_at DESC`,
      [postId]
    )) as PostLike[];
  }

  // ==================== 评论 ====================

  async comment(postId: string, userId: string, content: string, parentId: string | null = null): Promise<PostComment> {
    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO post_comments (id, post_id, user_id, parent_id, content, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, postId, userId, parentId, content, now]
    );
    return (await db.get('SELECT * FROM post_comments WHERE id = ?', [id])) as PostComment;
  }

  async deleteComment(commentId: string, userId: string): Promise<boolean> {
    const result = await db.run(
      `DELETE FROM post_comments WHERE id = ? AND user_id = ?`,
      [commentId, userId]
    );
    return result.changes > 0;
  }

  async getComments(postId: string, limit: number = 50, offset: number = 0): Promise<(PostComment & { author_nickname: string; author_avatar: string | null })[]> {
    return (await db.all(
      `SELECT pc.*, u.nickname as author_nickname, u.avatar as author_avatar
       FROM post_comments pc
       JOIN users u ON pc.user_id = u.id
       WHERE pc.post_id = ?
       ORDER BY pc.created_at ASC
       LIMIT ? OFFSET ?`,
      [postId, limit, offset]
    )) as any[];
  }
}

export const postRepository = new PostRepository();