import { Router } from 'express';
import { taskController } from '../controllers/task.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate, syncProgressSchema } from '../validators';

const router = Router();

router.use(authMiddleware);

// 每日任务
router.get('/daily', taskController.getDailyTasks.bind(taskController));

// 每周任务
router.get('/weekly', taskController.getWeeklyTasks.bind(taskController));

// 每月任务
router.get('/monthly', taskController.getMonthlyTasks.bind(taskController));

// 领取任务奖励
router.post('/:taskId/claim', taskController.claimTaskReward.bind(taskController));

// 成就系统
router.get('/achievements', taskController.getAllAchievements.bind(taskController));
router.get('/achievements/mine', taskController.getUserAchievements.bind(taskController));
router.post('/achievements/:achievementId/claim', taskController.claimAchievementReward.bind(taskController));

// 同步进度
router.post('/sync-progress', validate(syncProgressSchema), taskController.syncProgress.bind(taskController));

export default router;
