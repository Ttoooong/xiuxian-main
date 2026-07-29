/**
 * 在线状态服务
 *
 * 数据源：chat.ws.ts 中的 userSockets（按 userId → Set<ws>）
 * 持久化：user_cultivation.last_seen_at
 */

import { userRepository } from '../models/user.repository';
import { wsBroadcaster } from '../ws/ws-broadcaster';

export interface PresenceInfo {
  user_id: string;
  online: boolean;
  last_seen_at: string | null;
}

class PresenceService {
  /** 更新用户最近活跃时间 */
  async touchLastSeen(userId: string): Promise<void> {
    try {
      await userRepository.touchLastSeen(userId);
    } catch (err) {
      // best-effort, ignore failures
    }
  }

  /** 获取若干用户的在线状态 */
  async getPresence(userIds: string[]): Promise<PresenceInfo[]> {
    if (userIds.length === 0) return [];
    // userRepository 暂无批量 last_seen 查询；为保持架构一致先加一个辅助方法
    const rows = await userRepository.getLastSeenBatch(userIds);
    return rows.map(r => ({
      user_id: r.user_id,
      online: wsBroadcaster.isOnline(r.user_id),
      last_seen_at: r.last_seen_at,
    }));
  }

  /** 单个用户在线状态 */
  async getOne(userId: string): Promise<PresenceInfo> {
    const list = await this.getPresence([userId]);
    return list[0] ?? { user_id: userId, online: false, last_seen_at: null };
  }

  /** 心跳超时清理：标记为离线并广播 */
  async markOffline(userId: string): Promise<void> {
    await this.touchLastSeen(userId);
    wsBroadcaster.toUser(userId, 'presence', { user_id: userId, online: false });
  }
}

export const presenceService = new PresenceService();