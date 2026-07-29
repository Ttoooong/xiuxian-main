import { Router } from 'express';
import { leaderboardController } from '../controllers/leaderboard.controller';
import { optionalAuthMiddleware, authMiddleware } from '../middleware/auth.middleware';
import { validateQuery, leaderboardQuerySchema } from '../validators';

const router = Router();

router.get('/', optionalAuthMiddleware, validateQuery(leaderboardQuerySchema), leaderboardController.getLeaderboard.bind(leaderboardController));
router.get('/xian', optionalAuthMiddleware, leaderboardController.getXianLeaderboard.bind(leaderboardController));
router.get('/daily', optionalAuthMiddleware, leaderboardController.getDailyLeaderboard.bind(leaderboardController));
router.get('/weekly', optionalAuthMiddleware, leaderboardController.getWeeklyLeaderboard.bind(leaderboardController));
router.get('/monthly', optionalAuthMiddleware, leaderboardController.getMonthlyLeaderboard.bind(leaderboardController));

router.get('/my-rank', authMiddleware, leaderboardController.getUserRank.bind(leaderboardController));

router.get('/ranks/true-qi', optionalAuthMiddleware, leaderboardController.getTrueQiRank.bind(leaderboardController));
router.get('/ranks/steps', optionalAuthMiddleware, leaderboardController.getStepsRank.bind(leaderboardController));
router.get('/ranks/realm', optionalAuthMiddleware, leaderboardController.getRealmRank.bind(leaderboardController));
router.get('/realtime', optionalAuthMiddleware, leaderboardController.getRealtimeTop10.bind(leaderboardController));
router.get('/ranks/my-rank', authMiddleware, leaderboardController.getMyRank.bind(leaderboardController));

export default router;
