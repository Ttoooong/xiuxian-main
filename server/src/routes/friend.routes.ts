import { Router } from 'express';
import { friendController } from '../controllers/friend.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate, sendRequestByUsernameSchema } from '../validators';

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

// 好友请求
router.post('/request/:friendId', friendController.sendRequest.bind(friendController));
router.post('/request-by-username', validate(sendRequestByUsernameSchema), friendController.sendRequestByUsername.bind(friendController));
router.post('/accept/:friendId', friendController.acceptRequest.bind(friendController));
router.post('/reject/:friendId', friendController.rejectRequest.bind(friendController));

// 好友管理
router.get('/', friendController.getFriends.bind(friendController));
router.get('/count', friendController.getFriendCount.bind(friendController));
router.get('/check/:targetId', friendController.checkFriendship.bind(friendController));
router.delete('/:friendId', friendController.deleteFriend.bind(friendController));

// 好友请求列表
router.get('/requests/pending', friendController.getPendingRequests.bind(friendController));
router.get('/requests/sent', friendController.getSentRequests.bind(friendController));

// 黑名单
router.post('/block/:targetId', friendController.blockUser.bind(friendController));
router.delete('/block/:targetId', friendController.unblockUser.bind(friendController));
router.get('/blocked', friendController.getBlockedList.bind(friendController));

export default router;
