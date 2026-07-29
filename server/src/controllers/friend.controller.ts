import { Request, Response, NextFunction } from 'express';
import { friendService } from '../services/friend.service';
import { auditService } from '../services/audit.service';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class FriendController {
  // 发送好友请求
  sendRequest = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { friendId } = req.params;

    const result = await friendService.sendRequest(userId, friendId);

    res.json({
      code: 0,
      message: result.message,
      data: result.friendship,
      timestamp: Date.now(),
    });
  });

  // 通过用户名发送好友请求
  sendRequestByUsername = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { username } = req.body;

    const result = await friendService.sendRequestByUsername(userId, username);

    res.json({
      code: 0,
      message: result.message,
      data: result.friendship,
      timestamp: Date.now(),
    });
  });

  // 接受好友请求
  acceptRequest = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { friendId } = req.params;

    const result = await friendService.acceptRequest(userId, friendId);

    void auditService.record(userId, 'add_friend', { type: 'user', id: friendId });

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 拒绝好友请求
  rejectRequest = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { friendId } = req.params;

    const result = await friendService.rejectRequest(userId, friendId);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 删除好友
  deleteFriend = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { friendId } = req.params;

    const result = await friendService.deleteFriend(userId, friendId);

    void auditService.record(userId, 'remove_friend', { type: 'user', id: friendId });

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 获取好友列表
  getFriends = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const friends = await friendService.getFriends(userId);

    res.json({
      code: 0,
      message: 'success',
      data: friends,
      timestamp: Date.now(),
    });
  });

  // 获取收到的好友请求
  getPendingRequests = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const requests = await friendService.getPendingRequests(userId);

    res.json({
      code: 0,
      message: 'success',
      data: requests,
      timestamp: Date.now(),
    });
  });

  // 获取发送的好友请求
  getSentRequests = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const requests = await friendService.getSentRequests(userId);

    res.json({
      code: 0,
      message: 'success',
      data: requests,
      timestamp: Date.now(),
    });
  });

  // 拉黑用户
  blockUser = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { targetId } = req.params;

    const result = await friendService.blockUser(userId, targetId);

    void auditService.record(userId, 'block_user', { type: 'user', id: targetId }, {
      reason: req.body?.reason,
    });

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 取消拉黑
  unblockUser = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { targetId } = req.params;

    const result = await friendService.unblockUser(userId, targetId);

    void auditService.record(userId, 'unblock_user', { type: 'user', id: targetId });

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 获取黑名单
  getBlockedList = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const blocked = await friendService.getBlockedList(userId);

    res.json({
      code: 0,
      message: 'success',
      data: blocked,
      timestamp: Date.now(),
    });
  });

  // 获取好友数量
  getFriendCount = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const count = await friendService.getFriendCount(userId);

    res.json({
      code: 0,
      message: 'success',
      data: { count },
      timestamp: Date.now(),
    });
  });

  // 检查好友关系
  checkFriendship = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { targetId } = req.params;

    const result = await friendService.checkFriendship(userId, targetId);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });
}

export const friendController = new FriendController();