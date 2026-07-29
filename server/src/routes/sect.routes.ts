import { Router } from 'express';
import { sectController } from '../controllers/sect.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate, createSectSchema } from '../validators';

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

// 宗门 CRUD
router.post('/', validate(createSectSchema), sectController.createSect.bind(sectController));
router.get('/', sectController.getSectList.bind(sectController));
router.get('/search', sectController.searchSects.bind(sectController));
router.get('/my', sectController.getMySect.bind(sectController));
router.get('/leaderboard', sectController.getLeaderboard.bind(sectController));
router.get('/config', sectController.getSectLevelConfig.bind(sectController));
router.get('/:sectId', sectController.getSect.bind(sectController));

// 宗门成员管理
router.get('/:sectId/members', sectController.getSectMembers.bind(sectController));
router.post('/:sectId/join', sectController.joinSect.bind(sectController));
router.post('/:sectId/leave', sectController.leaveSect.bind(sectController));
router.post('/:sectId/elder/:targetUserId', sectController.setElder.bind(sectController));
router.delete('/:sectId/elder/:targetUserId', sectController.removeElder.bind(sectController));
router.post('/:sectId/transfer/:targetUserId', sectController.transferLeadership.bind(sectController));
router.post('/:sectId/upgrade', sectController.upgradeSect.bind(sectController));
router.delete('/:sectId', sectController.dismissSect.bind(sectController));

// ============ 加入申请（Plan 2 T4.3）============
// 注意：固定路径必须放在 `:sectId` 之前，否则会被通配匹配掉
router.get('/join-requests/mine', sectController.listMyJoinRequests.bind(sectController));
router.post('/:sectId/join-request', sectController.submitJoinRequest.bind(sectController));
router.get('/:sectId/join-requests', sectController.listPendingJoinRequests.bind(sectController));
router.post('/join-requests/:requestId/cancel', sectController.cancelJoinRequest.bind(sectController));
router.post('/join-requests/:requestId/review', sectController.reviewJoinRequest.bind(sectController));

export default router;
