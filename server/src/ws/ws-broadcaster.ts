/**
 * 统一的 WebSocket 广播器
 *
 * 设计目标：
 * - 提供高层次的 toUser / toRoom / broadcast / subscribe 语义
 * - 与 chat.ws.ts 解耦：任何 service / controller 都可独立调用
 * - 不依赖 chat.ws.ts 的具体实现（避免循环依赖）
 * - 支持离线时入队通知（offline_messages）
 * - 支持勿扰时段静默
 *
 * 注意：chat.ws.ts 是实际的消息路由（推送 WS 帧），本服务是面向业务的发布器。
 */

import { logger } from '../utils/logger';
import { settingsRepository } from '../models/settings.repository';
import db from '../models/database';
import { v4 as uuidv4 } from 'uuid';

// ==================== 类型 ====================

export type WsEvent =
  | 'message'
  | 'typing'
  | 'read_receipt'
  | 'presence'
  | 'notification'
  | 'message_updated'
  | 'message_deleted'
  | 'message_recalled'
  | 'reaction_added'
  | 'reaction_removed'
  | 'room_joined'
  | 'room_left'
  | 'room_members'
  | 'moments_post_created'
  | 'moments_post_liked'
  | 'moments_post_unliked'
  | 'moments_post_deleted'
  | 'moments_post_commented'
  | 'friend_status_changed'
  | 'gift_received'
  | 'block_changed'
  | 'connected'
  | 'disconnected'
  | 'error'
  | 'sect_join_request'
  | 'sect_join_approved'
  | 'sect_join_rejected';

export interface WsBroadcastEnvelope {
  event: WsEvent;
  topic?: string;
  data: any;
  ts: string;
}

// ==================== 抽象层 ====================

/**
 * 抽象的 WebSocket 路由器
 *
 * chat.ws.ts 需要实现该接口并通过 setWsRouter 注入；
 * 这样 broadcaster 与 chat.ws.ts 解耦。
 */
export interface WsRouter {
  sendToUser(userId: string, payload: WsBroadcastEnvelope): number;
  sendToRoom(roomId: string, payload: WsBroadcastEnvelope, excludeUserId?: string): number;
  sendToTopic(topic: string, payload: WsBroadcastEnvelope): number;
  getOnlineUserIds(): string[];
  isOnline(userId: string): boolean;
}

let _router: WsRouter | null = null;

export function setWsRouter(router: WsRouter): void {
  _router = router;
  logger.info('WsBroadcaster: router injected');
}

export function getWsRouter(): WsRouter | null {
  return _router;
}

// ==================== 推送器接口 ====================

export interface PushAdapter {
  pushToDevice(userId: string, payload: WsBroadcastEnvelope): Promise<void>;
}

// 默认空实现 — 真实推送通道由块3 提供
let _pushAdapter: PushAdapter | null = null;
export function setPushAdapter(adapter: PushAdapter): void {
  _pushAdapter = adapter;
}

// ==================== 主接口 ====================

class WsBroadcaster {
  /**
   * 推送给指定用户（在线直推，不在线入离线队列 + 推送通道）
   */
  toUser(userId: string, event: WsEvent, data: any, options?: { topic?: string; persist?: boolean }): number {
    if (!_router) return 0;
    const envelope: WsBroadcastEnvelope = {
      event,
      topic: options?.topic,
      data,
      ts: new Date().toISOString(),
    };
    const sent = _router.sendToUser(userId, envelope);

    // 不在线 → 走离线消息队列（如果调用方希望持久化）
    if (sent === 0 && options?.persist) {
      void this.persistOffline(userId, envelope);
    }
    return sent;
  }

  /**
   * 推送给房间所有成员
   */
  toRoom(roomId: string, event: WsEvent, data: any, excludeUserId?: string): number {
    if (!_router) return 0;
    const envelope: WsBroadcastEnvelope = {
      event,
      topic: `room:${roomId}`,
      data,
      ts: new Date().toISOString(),
    };
    return _router.sendToRoom(roomId, envelope, excludeUserId);
  }

  /**
   * 推送给所有在线用户（慎用）
   */
  broadcast(event: WsEvent, data: any): number {
    if (!_router) return 0;
    const envelope: WsBroadcastEnvelope = {
      event,
      data,
      ts: new Date().toISOString(),
    };
    return _router.sendToTopic('*', envelope);
  }

  /**
   * 是否在线
   */
  isOnline(userId: string): boolean {
    return _router?.isOnline(userId) ?? false;
  }

  /**
   * 获取在线用户列表
   */
  getOnlineUserIds(): string[] {
    return _router?.getOnlineUserIds() ?? [];
  }

  /**
   * 离线消息持久化
   */
  private async persistOffline(userId: string, envelope: WsBroadcastEnvelope): Promise<void> {
    try {
      // 仅持久化需要稍后展示的事件类型
      if (!['message', 'notification', 'gift_received'].includes(envelope.event)) return;

      if (envelope.event === 'message') {
        const m = envelope.data?.message;
        if (!m) return;
        await db.run(
          `INSERT INTO offline_messages (id, user_id, message_id, room_id, preview, sender_name, is_read, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
          [
            uuidv4(),
            userId,
            m.id,
            envelope.data?.roomId || '',
            (m.content || '').substring(0, 80),
            envelope.data?.sender_name || '',
            new Date().toISOString(),
          ]
        );
      }
    } catch (err) {
      logger.error('persistOffline error', { error: (err as Error).message, userId });
    }
  }

  /**
   * 勿扰时段检查：返回是否处于勿扰状态
   */
  async isInDnd(userId: string): Promise<boolean> {
    try {
      const settings = await settingsRepository.findById(userId);
      if (!settings || !settings.dnd_enabled) return false;
      const start = settings.dnd_start_time;
      const end = settings.dnd_end_time;
      if (!start || !end) return false;

      const now = new Date();
      const hh = now.getHours().toString().padStart(2, '0');
      const mm = now.getMinutes().toString().padStart(2, '0');
      const cur = `${hh}:${mm}`;
      if (start <= end) {
        return cur >= start && cur <= end;
      }
      // 跨夜
      return cur >= start || cur <= end;
    } catch {
      return false;
    }
  }

  /**
   * 带勿扰感知的推送通知
   */
  async toUserWithDnd(
    userId: string,
    event: WsEvent,
    data: any,
    options?: { topic?: string; persist?: boolean; skipPush?: boolean },
  ): Promise<{ wsDelivered: boolean; pushDelivered: boolean; dnd: boolean }> {
    const inDnd = await this.isInDnd(userId);
    const wsDelivered = this.toUser(userId, event, data, options) > 0;

    let pushDelivered = false;
    if (!wsDelivered && !inDnd && !options?.skipPush && _pushAdapter) {
      try {
        await _pushAdapter.pushToDevice(userId, {
          event,
          topic: options?.topic,
          data,
          ts: new Date().toISOString(),
        });
        pushDelivered = true;
      } catch (err) {
        logger.error('pushAdapter error', { error: (err as Error).message, userId });
      }
    }

    return { wsDelivered, pushDelivered, dnd: inDnd };
  }
}

export const wsBroadcaster = new WsBroadcaster();