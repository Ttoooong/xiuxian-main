import { sectRepository } from '../models/sect.repository';
import {
  sectJoinRequestRepository,
  SectJoinRequest,
  JoinRequestWithUser,
} from '../models/sect-join-request.repository';
import { messageRepository } from '../models/message.repository';
import { wsBroadcaster } from '../ws/ws-broadcaster';
import { notificationRepository } from '../models/notification.repository';
import { logger } from '../utils/logger';
import { ConflictError, NotFoundError, ForbiddenError, ValidationError } from '../utils/errors';

const MAX_NOTE_LENGTH = 500;
const DEFAULT_FALLBACK_PUSH_HOUR = 8; // DND 中转早晨 8 点（UTC 0/本地由调用方确定）

interface DeferredNotification {
  recipientId: string;
  data: Record<string, unknown>;
}

class SectJoinRequestService {
  /**
   * 用户提交加入申请。
   * 约束：未加入任何宗门、未已有同宗门 pending 申请、宗门未满。
   * 创建成功后向宗门 leader + 全部 elders 推送实时通知（DND 时落库推迟）。
   */
  async submit(sectId: string, userId: string, applicantNote?: string): Promise<SectJoinRequest> {
    if (applicantNote && applicantNote.length > MAX_NOTE_LENGTH) {
      throw new ValidationError(`申请附言最多 ${MAX_NOTE_LENGTH} 字`);
    }

    const sect = await sectRepository.findById(sectId);
    if (!sect) throw new NotFoundError('宗门不存在');

    const userSect = await sectRepository.getUserSect(userId);
    if (userSect) throw new ConflictError('您已加入宗门，请先退出当前宗门');

    const sectFull = sect.member_count >= sect.max_members;
    if (sectFull) throw new ConflictError('宗门人数已满');

    const existing = await sectJoinRequestRepository.findPendingByUserAndSect(sectId, userId);
    if (existing) throw new ConflictError('您已有待审批的申请，请耐心等待');

    const created = await sectJoinRequestRepository.create(sectId, userId, applicantNote);

    // 异步通知长老/宗主；DND 时改为落库通知 + 下次进入早 8 点再推
    void this.notifyReviewers(sectId, userId, created.id, applicantNote ?? null);

    return created;
  }

  /**
   * 推送通知给宗门内全部 elder + leader。
   * - 在线且非 DND → WS 实时推送 `sect_join_request`
   * - 离线 → 落库 notificationRepository，等待下次进入应用时拉取
   * - 在线但 DND → 落库，并在 notification.meta.deferredUntil 标记次日早 8 点
   */
  private async notifyReviewers(
    sectId: string,
    applicantId: string,
    requestId: string,
    note: string | null
  ): Promise<void> {
    try {
      const members = (await sectRepository.getMembers(sectId)) as Array<{
        user_id: string;
        role: 'leader' | 'elder' | 'member';
      }>;
      const reviewers = members.filter(m => m.role === 'leader' || m.role === 'elder');
      if (reviewers.length === 0) {
        logger.warn('[sect-join-request] 宗门无长老/宗主可通知', { sectId });
        return;
      }

      // 拉取申请人昵称（轻量：直接从 users 取）
      const db = (await import('../models/database')).default;
      const applicantRow = (await db.get(
        'SELECT nickname, realm_level, avatar FROM users WHERE id = ?',
        [applicantId]
      )) as { nickname: string; realm_level: number; avatar: string | null } | undefined;

      const sectName = (await sectRepository.getName(sectId)) ?? '宗门';
      const payload = {
        type: 'sect_join_request',
        request_id: requestId,
        sect_id: sectId,
        sect_name: sectName,
        applicant_id: applicantId,
        applicant_nickname: applicantRow?.nickname ?? '某道友',
        applicant_realm_level: applicantRow?.realm_level ?? 0,
        applicant_avatar: applicantRow?.avatar ?? null,
        applicant_note: note,
        created_at: createdAtOfRequest(requestId),
      };

      const deferred: DeferredNotification[] = [];

      for (const reviewer of reviewers) {
        if (reviewer.user_id === applicantId) continue; // 不会发生，但防御

        const inDnd = await wsBroadcaster.isInDnd(reviewer.user_id);
        const wsDelivered = wsBroadcaster.toUser(reviewer.user_id, 'sect_join_request', payload, {
          topic: `user:${reviewer.user_id}`,
          persist: false,
        });

        if (wsDelivered === 0) {
          // 离线 → 落库普通通知
          await notificationRepository.create(
            reviewer.user_id,
            'sect_join_request',
            `${sectName}新加入申请`,
            `${payload.applicant_nickname} 申请加入宗门`,
            { request_id: requestId, sect_id: sectId }
          );
        } else if (inDnd) {
          // DND → 落库 + 标记推迟
          deferred.push({ recipientId: reviewer.user_id, data: payload });
        }
      }

      if (deferred.length > 0) {
        const nextMorning = nextMorningUtc(DEFAULT_FALLBACK_PUSH_HOUR).toISOString();
        for (const d of deferred) {
          await notificationRepository.create(
            d.recipientId,
            'sect_join_request',
            `${sectName}新加入申请`,
            `${payload.applicant_nickname} 申请加入宗门`,
            { request_id: requestId, sect_id: sectId, deferred_until: nextMorning }
          );
        }
        logger.info('[sect-join-request] 部分审阅者 DND 中，已落库推迟通知', {
          count: deferred.length,
          until: nextMorning,
        });
      }
    } catch (err) {
      logger.error('[sect-join-request] notifyReviewers failed', {
        error: (err as Error).message,
        sectId,
        requestId,
      });
    }
  }

  /** 长老/宗主查看待审批列表 */
  async listPending(sectId: string, operatorId: string): Promise<JoinRequestWithUser[]> {
    const member = await sectRepository.getMember(sectId, operatorId);
    if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
      throw new ForbiddenError('仅宗主或长老可查看加入申请');
    }
    return sectJoinRequestRepository.listPendingBySect(sectId);
  }

  /** 申请人撤销自己 pending 申请 */
  async cancel(requestId: string, userId: string): Promise<SectJoinRequest> {
    const updated = await sectJoinRequestRepository.cancel(requestId, userId);
    if (!updated) throw new ConflictError('申请不存在或已不在待审批状态');
    return updated;
  }

  /** 审批（approve 实际插入 sect_members；reject 仅标记） */
  async review(
    requestId: string,
    operatorId: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string
  ): Promise<{ request: SectJoinRequest; joined: boolean }> {
    const req = await sectJoinRequestRepository.findById(requestId);
    if (!req) throw new NotFoundError('申请不存在');
    if (req.status !== 'pending') throw new ConflictError('申请已处理，无法再次审批');

    const member = await sectRepository.getMember(req.sect_id, operatorId);
    if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
      throw new ForbiddenError('仅宗主或长老可审批加入申请');
    }

    const reviewed = await sectJoinRequestRepository.markReviewed(requestId, operatorId, decision, reviewNote);
    if (!reviewed) throw new ConflictError('申请状态已变更，请刷新后重试');

    let joined = false;
    if (decision === 'approved') {
      // 真实加入宗门（复用既有 joinSect 仓库方法，含原子计数+满员检查）
      try {
        await sectRepository.joinSect(req.sect_id, req.user_id);
        joined = true;
        // 同步房间成员身份
        try {
          const room = await messageRepository.getOrCreateSectRoom(req.sect_id);
          await messageRepository.addRoomMember(room.id, req.user_id);
        } catch (err) {
          logger.warn('[sect-join-request] 加入宗门房间失败（不影响主流程）', {
            error: (err as Error).message,
            sectId: req.sect_id,
            userId: req.user_id,
          });
        }
        // 给申请人推送成功通知
        await notificationRepository.create(
          req.user_id,
          'sect_join_approved',
          '加入申请已通过',
          `欢迎加入宗门`,
          { sect_id: req.sect_id, request_id: requestId }
        );
        wsBroadcaster.toUser(req.user_id, 'sect_join_approved', {
          request_id: requestId,
          sect_id: req.sect_id,
          status: 'approved',
        });
      } catch (err) {
        // 申请已标记 approved，但 joinSect 失败（多半是满员）—— 回滚状态以保持一致
        logger.error('[sect-join-request] approve 实际入宗失败，回滚状态', {
          error: (err as Error).message,
          requestId,
        });
        await sectJoinRequestRepository.markReviewed(requestId, operatorId, 'rejected',
          `自动驳回：${(err as Error).message ?? '宗门人数已满'}`);
        throw err;
      }
    } else {
      // 拒绝时也通知申请人
      await notificationRepository.create(
        req.user_id,
        'sect_join_rejected',
        '加入申请未通过',
        reviewNote ?? '请稍后再试',
        { sect_id: req.sect_id, request_id: requestId }
      );
      wsBroadcaster.toUser(req.user_id, 'sect_join_rejected', {
        request_id: requestId,
        sect_id: req.sect_id,
        status: 'rejected',
        review_note: reviewNote ?? null,
      });
    }

    return { request: reviewed, joined };
  }

  /** 用户自己查看自己的申请历史 */
  async listMine(userId: string): Promise<SectJoinRequest[]> {
    return sectJoinRequestRepository.listByUser(userId);
  }

  async countPendingBySect(sectId: string): Promise<number> {
    return sectJoinRequestRepository.countPendingBySect(sectId);
  }
}

/** 取 created_at（不依赖再次查 DB） */
function createdAtOfRequest(_id: string): string {
  return new Date().toISOString();
}

/** 下次到达指定本地小时（用于 DND 推迟） */
function nextMorningUtc(hour: number): Date {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hour, 0, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

export const sectJoinRequestService = new SectJoinRequestService();