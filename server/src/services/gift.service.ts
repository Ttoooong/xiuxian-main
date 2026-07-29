/**
 * 礼物（互赠）服务
 *
 * 业务规则：
 * - 必须是好友才能互赠
 * - 接收方不能是黑名单内
 * - 发送方铜钱足够
 * - 双方必须是好友（friend.status='accepted'）
 * - 礼物成功后亲密度+对应加成
 */

import db from '../models/database';
import { v4 as uuidv4 } from 'uuid';
import { friendshipRepository } from '../models/friendship.repository';
import { wsBroadcaster } from '../ws/ws-broadcaster';
import { notificationRepository } from '../models/notification.repository';
import { logger } from '../utils/logger';

export interface GiftCatalogItem {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  copper_cost: number;
  intimacy_bonus: number;
}

export interface GiftRecord {
  id: string;
  sender_id: string;
  receiver_id: string;
  gift_id: string;
  message: string | null;
  copper_amount: number;
  intimacy_gained: number;
  created_at: string;
}

export class GiftService {
  async listCatalog(): Promise<GiftCatalogItem[]> {
    return (await db.all(
      `SELECT * FROM gift_catalog WHERE is_active = 1 ORDER BY copper_cost ASC`
    )) as GiftCatalogItem[];
  }

  /**
   * 赠送礼物
   */
  async sendGift(
    senderId: string,
    receiverId: string,
    giftId: string,
    message?: string,
  ): Promise<GiftRecord> {
    if (senderId === receiverId) throw new Error('不能给自己送礼物');

    // 必须是好友
    const isFriend = await friendshipRepository.isFriend(senderId, receiverId);
    if (!isFriend) throw new Error('只能向好友赠送礼物');

    // 不能拉黑对方
    const isBlocked = await friendshipRepository.isBlocked(senderId, receiverId);
    if (isBlocked) throw new Error('无法赠送：双方状态异常');

    // 查询礼物
    const gift = (await db.get(
      `SELECT * FROM gift_catalog WHERE id = ? AND is_active = 1`,
      [giftId]
    )) as GiftCatalogItem | undefined;
    if (!gift) throw new Error('礼物不存在或已下架');

    // 检查发送方铜钱
    const senderCultivation = (await db.get(
      `SELECT copper FROM user_cultivation WHERE user_id = ?`,
      [senderId]
    )) as { copper: number } | undefined;
    if (!senderCultivation || senderCultivation.copper < gift.copper_cost) {
      throw new Error('铜钱不足');
    }

    // 执行赠送
    const recordId = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `UPDATE user_cultivation SET copper = copper - ? WHERE user_id = ?`,
      [gift.copper_cost, senderId]
    );

    await db.run(
      `INSERT INTO user_gifts (id, sender_id, receiver_id, gift_id, message, copper_amount, intimacy_gained, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [recordId, senderId, receiverId, giftId, message || null, gift.copper_cost, gift.intimacy_bonus, now]
    );

    // 增加亲密度（双向，存放在 friendship.intimacy）
    await db.run(
      `UPDATE friendships
       SET intimacy = COALESCE(intimacy, 0) + ?, last_interaction_at = ?
       WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
         AND status = 'accepted'`,
      [gift.intimacy_bonus, now, senderId, receiverId, receiverId, senderId]
    );

    const record = (await db.get(
      `SELECT * FROM user_gifts WHERE id = ?`,
      [recordId]
    )) as GiftRecord;

    // 实时通知接收方
    try {
      wsBroadcaster.toUser(receiverId, 'gift_received', {
        gift_id: giftId,
        gift_name: gift.name,
        gift_icon: gift.icon,
        sender_id: senderId,
        message: message || null,
        intimacy_gained: gift.intimacy_bonus,
      }, { topic: `user:${receiverId}`, persist: false });

      // 写通知
      const senderUser = (await db.get(`SELECT nickname, username FROM users WHERE id = ?`, [senderId])) as { nickname: string | null; username: string } | undefined;
      await notificationRepository.create(
        receiverId,
        'gift_received',
        `${senderUser?.nickname || senderUser?.username || '道友'}赠送了你${gift.name}`,
        message || `亲密度+${gift.intimacy_bonus}`,
        { gift_id: giftId, sender_id: senderId },
      );
    } catch (err) {
      logger.error('gift notify failed', { error: (err as Error).message });
    }

    return record;
  }

  async listSentGifts(userId: string, limit: number = 50): Promise<(GiftRecord & { gift_name: string; gift_icon: string | null; receiver_name: string })[]> {
    return (await db.all(
      `SELECT ug.*, gc.name as gift_name, gc.icon as gift_icon, u.nickname as receiver_name
       FROM user_gifts ug
       JOIN gift_catalog gc ON ug.gift_id = gc.id
       JOIN users u ON ug.receiver_id = u.id
       WHERE ug.sender_id = ?
       ORDER BY ug.created_at DESC
       LIMIT ?`,
      [userId, limit]
    )) as any[];
  }

  async listReceivedGifts(userId: string, limit: number = 50): Promise<(GiftRecord & { gift_name: string; gift_icon: string | null; sender_name: string })[]> {
    return (await db.all(
      `SELECT ug.*, gc.name as gift_name, gc.icon as gift_icon, u.nickname as sender_name
       FROM user_gifts ug
       JOIN gift_catalog gc ON ug.gift_id = gc.id
       JOIN users u ON ug.sender_id = u.id
       WHERE ug.receiver_id = ?
       ORDER BY ug.created_at DESC
       LIMIT ?`,
      [userId, limit]
    )) as any[];
  }
}

export const giftService = new GiftService();