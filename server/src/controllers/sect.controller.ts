import { Request, Response, NextFunction } from 'express';
import { sectService } from '../services/sect.service';
import { sectJoinRequestService } from '../services/sect-join-request.service';
import { auditService } from '../services/audit.service';
import { wsBroadcaster } from '../ws/ws-broadcaster';
import { sectRepository } from '../models/sect.repository';
import { userRepository } from '../models/user.repository';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class SectController {
  // 创建宗门
  createSect = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { name, description } = req.body;

    const result = await sectService.createSect({
      name,
      description,
      leader_id: userId,
    });

    res.status(201).json({
      code: 0,
      message: result.message,
      data: result.sect,
      timestamp: Date.now(),
    });
  });

  // 获取宗门详情
  getSect = asyncHandler(async (req: Request, res: Response) => {
    const { sectId } = req.params;
    const sect = await sectService.getSect(sectId);

    res.json({
      code: 0,
      message: 'success',
      data: sect,
      timestamp: Date.now(),
    });
  });

  // 获取宗门列表
  getSectList = asyncHandler(async (req: Request, res: Response) => {
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(req.query.page_size as string) || 20, 1), 100);
    const limit = pageSize;
    const offset = (page - 1) * pageSize;

    const result = await sectService.getSectList(limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 搜索宗门
  searchSects = asyncHandler(async (req: Request, res: Response) => {
    const keyword = req.query.keyword as string | undefined;
    if (!keyword || keyword.trim().length === 0) {
      res.status(400).json({ code: 400, message: '请输入搜索关键词', timestamp: Date.now() });
      return;
    }
    const sects = await sectService.searchSects(keyword.trim());

    res.json({
      code: 0,
      message: 'success',
      data: sects,
      timestamp: Date.now(),
    });
  });

  // 加入宗门
  joinSect = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId } = req.params;

    const result = await sectService.joinSect(sectId, userId);

    void auditService.record(userId, 'join_sect', { type: 'sect', id: sectId });

    // 通知宗主和长老有新成员加入
    const members = await sectRepository.getMembers(sectId);
    const notifiable = members.filter(m => m.role === 'leader' || m.role === 'elder');
    const joiner = await userRepository.findById(userId);
    const joinerName = joiner?.username || userId;
    for (const m of notifiable) {
      if (m.user_id !== userId) {
        wsBroadcaster.toUser(m.user_id, 'notification', {
          type: 'sect_member_joined',
          sect_id: sectId,
          sect_name: result.sect.name,
          user_id: userId,
          username: joinerName,
        }, { topic: `sect:${sectId}`, persist: true });
      }
    }

    res.json({
      code: 0,
      message: result.message,
      data: { member: result.member, sect: result.sect },
      timestamp: Date.now(),
    });
  });

  // 退出宗门
  leaveSect = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await sectService.leaveSect(userId);

    // leaveSect 不返回 sect_id（接口约定）；审计维度靠 userId 即可
    void auditService.record(userId, 'leave_sect', { type: 'sect', id: '' });

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // ============ 加入申请（Plan 2 T4.3）============

  submitJoinRequest = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId } = req.params;
    const { applicant_note } = (req.body ?? {}) as { applicant_note?: string };
    const request = await sectJoinRequestService.submit(sectId, userId, applicant_note);
    void auditService.record(userId, 'submit_join_request', { type: 'sect', id: sectId }, {
      request_id: request.id,
    });
    res.json({ code: 0, message: '申请已提交，等待审批', data: request, timestamp: Date.now() });
  });

  listPendingJoinRequests = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId } = req.params;
    const items = await sectJoinRequestService.listPending(sectId, userId);
    res.json({ code: 0, message: 'success', data: items, timestamp: Date.now() });
  });

  cancelJoinRequest = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { requestId } = req.params;
    const request = await sectJoinRequestService.cancel(requestId, userId);
    res.json({ code: 0, message: '已撤销申请', data: request, timestamp: Date.now() });
  });

  reviewJoinRequest = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { requestId } = req.params;
    const { decision, review_note } = (req.body ?? {}) as {
      decision: 'approved' | 'rejected';
      review_note?: string;
    };
    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ code: 400, message: 'decision 必须为 approved/rejected', timestamp: Date.now() });
      return;
    }
    const result = await sectJoinRequestService.review(requestId, userId, decision, review_note);
    void auditService.record(userId, decision === 'approved' ? 'approve_join_request' : 'reject_join_request', {
      type: 'sect_join_request', id: requestId,
    }, { review_note });
    res.json({
      code: 0,
      message: decision === 'approved' ? '已批准加入' : '已拒绝加入',
      data: result,
      timestamp: Date.now(),
    });
  });

  listMyJoinRequests = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const items = await sectJoinRequestService.listMine(userId);
    res.json({ code: 0, message: 'success', data: items, timestamp: Date.now() });
  });

  // 获取我的宗门
  getMySect = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await sectService.getUserSect(userId);

    res.json({
      code: 0,
      message: result ? 'success' : '未加入宗门',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取宗门成员
  getSectMembers = asyncHandler(async (req: Request, res: Response) => {
    const { sectId } = req.params;
    const members = await sectService.getSectMembers(sectId);

    res.json({
      code: 0,
      message: 'success',
      data: members,
      timestamp: Date.now(),
    });
  });

  // 设置长老
  setElder = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId, targetUserId } = req.params;

    const result = await sectService.setElder(sectId, targetUserId, userId);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 移除长老
  removeElder = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId, targetUserId } = req.params;

    const result = await sectService.removeElder(sectId, targetUserId, userId);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 转让掌门
  transferLeadership = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId, targetUserId } = req.params;

    const result = await sectService.transferLeadership(sectId, targetUserId, userId);

    void auditService.record(userId, 'dismiss_sect', { type: 'sect', id: sectId }, {
      reason: `transferred_to:${targetUserId}`,
    });

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 解散宗门
  dismissSect = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId } = req.params;

    const result = await sectService.dismissSect(sectId, userId);

    void auditService.record(userId, 'dismiss_sect', { type: 'sect', id: sectId });

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 升级宗门
  upgradeSect = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { sectId } = req.params;

    const result = await sectService.upgradeSect(sectId, userId);

    res.json({
      code: 0,
      message: result.message,
      data: { newLevel: result.newLevel },
      timestamp: Date.now(),
    });
  });

  // 获取宗门排行榜
  getLeaderboard = asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 100, 1), 500);
    const sects = await sectService.getLeaderboard(limit);

    res.json({
      code: 0,
      message: 'success',
      data: sects,
      timestamp: Date.now(),
    });
  });

  // 获取宗门等级配置
  getSectLevelConfig = asyncHandler(async (req: Request, res: Response) => {
    const config = sectService.getSectLevelConfig();

    const data = Object.entries(config).map(([level, cfg]) => ({
      level: parseInt(level, 10),
      name: `等级${level}`,
      max_members: cfg.maxMembers,
      required_true_qi: cfg.requiredQi,
      bonus: cfg.bonus,
    }));

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });
}

export const sectController = new SectController();