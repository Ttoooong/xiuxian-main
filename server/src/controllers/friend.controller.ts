import { Request, Response, NextFunction } from 'express';
import { friendService } from '../services/friend.service';

export class FriendController {
  // 发送好友请求
  sendRequest(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { friendId } = req.params;

      const result = friendService.sendRequest(userId, friendId);

      res.json({
        code: 0,
        message: result.message,
        data: result.friendship,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 通过用户名发送好友请求
  sendRequestByUsername(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { username } = req.body;

      const result = friendService.sendRequestByUsername(userId, username);

      res.json({
        code: 0,
        message: result.message,
        data: result.friendship,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 接受好友请求
  acceptRequest(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { friendId } = req.params;

      const result = friendService.acceptRequest(userId, friendId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 拒绝好友请求
  rejectRequest(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { friendId } = req.params;

      const result = friendService.rejectRequest(userId, friendId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 删除好友
  deleteFriend(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { friendId } = req.params;

      const result = friendService.deleteFriend(userId, friendId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取好友列表
  getFriends(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const friends = friendService.getFriends(userId);

      res.json({
        code: 0,
        message: 'success',
        data: friends,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取收到的好友请求
  getPendingRequests(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const requests = friendService.getPendingRequests(userId);

      res.json({
        code: 0,
        message: 'success',
        data: requests,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取发送的好友请求
  getSentRequests(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const requests = friendService.getSentRequests(userId);

      res.json({
        code: 0,
        message: 'success',
        data: requests,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 拉黑用户
  blockUser(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { targetId } = req.params;

      const result = friendService.blockUser(userId, targetId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 取消拉黑
  unblockUser(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { targetId } = req.params;

      const result = friendService.unblockUser(userId, targetId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取黑名单
  getBlockedList(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const blocked = friendService.getBlockedList(userId);

      res.json({
        code: 0,
        message: 'success',
        data: blocked,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取好友数量
  getFriendCount(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const count = friendService.getFriendCount(userId);

      res.json({
        code: 0,
        message: 'success',
        data: { count },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 检查好友关系
  checkFriendship(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { targetId } = req.params;

      const result = friendService.checkFriendship(userId, targetId);

      res.json({
        code: 0,
        message: 'success',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const friendController = new FriendController();
