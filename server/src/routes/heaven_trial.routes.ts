import { Router, Request, Response, NextFunction } from 'express';
import { HeavenTrialService } from '../services/heaven_trial.service';
import { userRepository } from '../models/user.repository';
import { authMiddleware } from '../middleware/auth.middleware';
import { config } from '../config';
import { validate, createTrialSchema, trialActionSchema, skipTrialSchema, addPreparationSchema } from '../validators';

const router = Router();

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// 所有路由需要认证
router.use(authMiddleware);

// 初始化天劫数据
router.get('/types', asyncHandler(async (req: Request, res: Response) => {
  await HeavenTrialService.initHeavenTrials();
  const types = await HeavenTrialService.getAllTrialTypes();
  res.json({ code: 0, message: 'success', data: types, timestamp: Date.now() });
}));

// 获取可用的天劫
router.get('/available', asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId!;
  const trials = await HeavenTrialService.getAvailableTrials(userId);
  res.json({ code: 0, message: 'success', data: trials, timestamp: Date.now() });
}));

// 创建新的天劫
router.post('/create', validate(createTrialSchema), asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId!;
  const { trial_type_id } = req.body;

  // 检查用户境界
  const cultivation = await userRepository.getCultivation(userId);
  if (!cultivation) {
    res.status(400).json({ code: 400, message: '用户修仙数据不存在', timestamp: Date.now() });
    return;
  }

  // 检查是否已有进行中的天劫
  const activeTrial = await HeavenTrialService.getActiveTrial(userId);
  if (activeTrial) {
    res.status(400).json({ code: 400, message: '已有进行中的天劫', timestamp: Date.now() });
    return;
  }

  const trial = await HeavenTrialService.createTrial(userId, trial_type_id, cultivation.realm_level);
  if (!trial) {
    res.status(400).json({ code: 400, message: '天劫类型不存在', timestamp: Date.now() });
    return;
  }

  res.json({ code: 0, message: '天劫已创建', data: trial, timestamp: Date.now() });
}));

// 获取用户当前进行中的天劫
router.get('/active/current', asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId!;
  const trial = await HeavenTrialService.getActiveTrial(userId);

  if (!trial) {
    res.json({ code: 0, message: '暂无进行中的天劫', data: null, timestamp: Date.now() });
    return;
  }

  res.json({ code: 0, message: 'success', data: trial, timestamp: Date.now() });
}));

// 获取天劫历史
router.get('/history/list', asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId!;
  const limit = Math.min(parseInt(req.query.limit as string) || 10, 100);

  const trials = await HeavenTrialService.getUserTrials(userId, limit);
  res.json({ code: 0, message: 'success', data: trials, timestamp: Date.now() });
}));

// 获取天劫统计
router.get('/stats/summary', asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId!;
  const stats = await HeavenTrialService.getUserTrialStats(userId);
  res.json({ code: 0, message: 'success', data: stats, timestamp: Date.now() });
}));

// 获取天劫详情（/:trialId 必须在静态路由之后）
router.get('/:trialId', asyncHandler(async (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const userId = req.userId!;
  const trial = await HeavenTrialService.getTrialById(trialId);

  if (!trial) {
    res.status(404).json({ code: 404, message: '天劫记录不存在', timestamp: Date.now() });
    return;
  }

  // 验证天劫归属
  if (trial.user_id !== userId) {
    res.status(403).json({ code: 403, message: '无权访问此天劫', timestamp: Date.now() });
    return;
  }

  res.json({ code: 0, message: 'success', data: trial, timestamp: Date.now() });
}));

// 开始渡劫
router.post('/:trialId/start', asyncHandler(async (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const userId = req.userId!;
  const trial = await HeavenTrialService.startTrial(trialId, userId);

  if (!trial) {
    res.status(400).json({ code: 400, message: '天劫记录不存在', timestamp: Date.now() });
    return;
  }

  res.json({ code: 0, message: '渡劫开始！', data: trial, timestamp: Date.now() });
}));

// 执行天劫回合
router.post('/:trialId/action', validate(trialActionSchema), asyncHandler(async (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const userId = req.userId!;
  const { action } = req.body;

  const result = await HeavenTrialService.executeRound(trialId, action, userId);

  // 如果天劫完成，发放奖励（completeTrial 内部已调用 taskService.onTrialSuccess）
  if (result.trial && (result.trial.status === 'success' || result.trial.status === 'failed')) {
    const rewardResult = await HeavenTrialService.completeTrial(trialId, userId);
    result.message += '\n' + rewardResult.message;
    (result as any).rewards = rewardResult.rewards;
  }

  res.json({
    code: result.success ? 0 : 400,
    message: result.message,
    data: {
      trial: result.trial,
      event: result.event,
      rewards: (result as any).rewards
    },
    timestamp: Date.now()
  });
}));

// 跳过天劫
router.post('/:trialId/skip', validate(skipTrialSchema), asyncHandler(async (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const userId = req.userId!;

  const cost = config.game.trialSkipCostCopper;

  const result = await HeavenTrialService.skipTrial(trialId, userId, cost);

  res.json({
    code: result.success ? 0 : 400,
    message: result.message,
    timestamp: Date.now()
  });
}));

// 添加渡劫准备加成
router.post('/preparation/add', validate(addPreparationSchema), asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId!;
  const { trial_id, preparation_type, bonus_type, bonus_value } = req.body;

  await HeavenTrialService.addPreparation(userId, trial_id, preparation_type, bonus_type, bonus_value || 10);

  res.json({ code: 0, message: '加成已添加', timestamp: Date.now() });
}));

export default router;