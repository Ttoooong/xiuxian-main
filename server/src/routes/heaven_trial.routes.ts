import { Router, Request, Response } from 'express';
import { HeavenTrialService } from '../services/heaven_trial.service';
import { userRepository } from '../models/user.repository';
import { authMiddleware } from '../middleware/auth.middleware';
import { config } from '../config';
import { taskService } from '../services/task.service';

const router = Router();

// 所有路由需要认证
router.use(authMiddleware);

// 初始化天劫数据
router.get('/types', (req: Request, res: Response) => {
  HeavenTrialService.initHeavenTrials();
  const types = HeavenTrialService.getAllTrialTypes();
  res.json({ code: 0, message: 'success', data: types, timestamp: Date.now() });
});

// 获取可用的天劫
router.get('/available', (req: Request, res: Response) => {
  const userId = req.userId!;
  const trials = HeavenTrialService.getAvailableTrials(userId);
  res.json({ code: 0, message: 'success', data: trials, timestamp: Date.now() });
});

// 创建新的天劫
router.post('/create', (req: Request, res: Response) => {
  const userId = req.userId!;
  const { trial_type_id } = req.body;
  
  if (!trial_type_id) {
    return res.json({ code: 400, message: '请选择天劫类型', timestamp: Date.now() });
  }

  // 检查用户境界
  const cultivation = userRepository.getCultivation(userId);
  if (!cultivation) {
    return res.json({ code: 400, message: '用户修仙数据不存在', timestamp: Date.now() });
  }

  // 检查是否已有进行中的天劫
  const activeTrial = HeavenTrialService.getActiveTrial(userId);
  if (activeTrial) {
    return res.json({ code: 400, message: '已有进行中的天劫', timestamp: Date.now() });
  }

  const trial = HeavenTrialService.createTrial(userId, trial_type_id, cultivation.realm_level);
  if (!trial) {
    return res.json({ code: 400, message: '天劫类型不存在', timestamp: Date.now() });
  }

  res.json({ code: 0, message: '天劫已创建', data: trial, timestamp: Date.now() });
});

// 获取天劫详情
router.get('/:trialId', (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const trial = HeavenTrialService.getTrialById(trialId);
  
  if (!trial) {
    return res.json({ code: 404, message: '天劫记录不存在', timestamp: Date.now() });
  }

  res.json({ code: 0, message: 'success', data: trial, timestamp: Date.now() });
});

// 获取用户当前进行中的天劫
router.get('/active/current', (req: Request, res: Response) => {
  const userId = req.userId!;
  const trial = HeavenTrialService.getActiveTrial(userId);
  
  if (!trial) {
    return res.json({ code: 0, message: '暂无进行中的天劫', data: null, timestamp: Date.now() });
  }

  res.json({ code: 0, message: 'success', data: trial, timestamp: Date.now() });
});

// 开始渡劫
router.post('/:trialId/start', (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const trial = HeavenTrialService.startTrial(trialId);
  
  if (!trial) {
    return res.json({ code: 400, message: '天劫记录不存在', timestamp: Date.now() });
  }

  res.json({ code: 0, message: '渡劫开始！', data: trial, timestamp: Date.now() });
});

// 执行天劫回合
router.post('/:trialId/action', (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const userId = req.userId!;
  const { action } = req.body; // attack, defend, meditate, use_item
  
  const validActions = ['attack', 'defend', 'meditate', 'use_item'];
  if (!action || !validActions.includes(action)) {
    return res.json({ code: 400, message: '无效的行动', timestamp: Date.now() });
  }

  const result = HeavenTrialService.executeRound(trialId, action, userId);
  
  // 如果天劫完成，发放奖励
  if (result.trial && (result.trial.status === 'success' || result.trial.status === 'failed')) {
    const rewardResult = HeavenTrialService.completeTrial(trialId, userId);
    result.message += '\n' + rewardResult.message;
    (result as any).rewards = rewardResult.rewards;
    if (result.trial.status === 'success') {
      taskService.onTrialSuccess(userId);
    }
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
});

// 跳过天劫
router.post('/:trialId/skip', (req: Request, res: Response) => {
  const trialId = req.params.trialId;
  const userId = req.userId!;
  const { copper_cost } = req.body;

  const cost = copper_cost || config.game.trialSkipCostCopper;

  const result = HeavenTrialService.skipTrial(trialId, userId, cost);

  res.json({
    code: result.success ? 0 : 400,
    message: result.message,
    timestamp: Date.now()
  });
});

// 获取天劫历史
router.get('/history/list', (req: Request, res: Response) => {
  const userId = req.userId!;
  const limit = parseInt(req.query.limit as string) || 10;
  
  const trials = HeavenTrialService.getUserTrials(userId, limit);
  res.json({ code: 0, message: 'success', data: trials, timestamp: Date.now() });
});

// 获取天劫统计
router.get('/stats/summary', (req: Request, res: Response) => {
  const userId = req.userId!;
  const stats = HeavenTrialService.getUserTrialStats(userId);
  res.json({ code: 0, message: 'success', data: stats, timestamp: Date.now() });
});

// 添加渡劫准备加成
router.post('/preparation/add', (req: Request, res: Response) => {
  const userId = req.userId!;
  const { trial_id, preparation_type, bonus_type, bonus_value } = req.body;
  
  if (!trial_id || !preparation_type || !bonus_type) {
    return res.json({ code: 400, message: '参数不完整', timestamp: Date.now() });
  }

  HeavenTrialService.addPreparation(userId, trial_id, preparation_type, bonus_type, bonus_value || 10);
  
  res.json({ code: 0, message: '加成已添加', timestamp: Date.now() });
});

export default router;
