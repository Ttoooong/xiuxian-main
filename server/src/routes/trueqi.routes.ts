import { Router, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { userRepository } from '../models/user.repository';
import { dailyQiRepository } from '../models/daily-qi.repository';
import { meditationRepository } from '../models/meditation.repository';

const router = Router();

router.use(authMiddleware);

router.get('/overview', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const cultivation = await userRepository.getCultivation(userId);

    if (!cultivation) {
      res.status(404).json({
        code: 404,
        message: '用户修仙数据不存在',
        timestamp: Date.now(),
      });
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const todayRecord = await dailyQiRepository.findByUserAndDate(userId, today);
    const todayMeditation = await meditationRepository.getTotalMinutesToday(userId);

    const todayQiEarned = todayRecord?.qi_earned || 0;
    const todayBonus = todayRecord?.qi_bonus || 0;
    // 使用实际冥想记录的真气（含功法加成），而非硬编码基础值
    const todayMeditationQi = await meditationRepository.getTotalQiFromMeditation(userId, today);

    // 查询本周真气总量（统一使用UTC）
    const now = new Date();
    const dayOfWeek = now.getUTCDay() === 0 ? 6 : now.getUTCDay() - 1; // 周一为0
    const weekStartDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayOfWeek)).toISOString().split('T')[0];
    const weeklyRecords = await dailyQiRepository.findByUserAndDateRange(userId, weekStartDate, today);
    const weeklyQiEarned = weeklyRecords.reduce((sum, r) => sum + r.qi_earned + r.qi_bonus, 0);

    // 查询本月真气总量（统一使用UTC）
    const monthStartDate = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
    const monthlyRecords = await dailyQiRepository.findByUserAndDateRange(userId, monthStartDate, today);
    const monthlyQiEarned = monthlyRecords.reduce((sum, r) => sum + r.qi_earned + r.qi_bonus, 0);

    res.json({
      code: 0,
      message: 'success',
      data: {
        current_qi: cultivation.current_qi,
        total_qi: cultivation.total_qi,
        realm_level: cultivation.realm_level,
        realm_name: cultivation.realm_name,
        today: {
          qi_earned: todayQiEarned,
          meditation_minutes: todayMeditation,
          meditation_qi: todayMeditationQi,
          bonus_qi: todayBonus,
          total: todayQiEarned + todayBonus + todayMeditationQi,
        },
        weekly: {
          steps: weeklyRecords.reduce((sum, r) => sum + (r.steps || 0), 0),
          running_km: weeklyRecords.reduce((sum, r) => sum + (r.running_distance || 0), 0),
          cycling_km: weeklyRecords.reduce((sum, r) => sum + (r.cycling_distance || 0), 0),
          exercise_minutes: weeklyRecords.reduce((sum, r) => sum + (r.exercise_duration || 0), 0),
          sleep_hours: weeklyRecords.reduce((sum, r) => sum + (r.sleep_hours || 0), 0),
        },
        // 前端 TrueQiOverview 期望的字段
        current_true_qi: cultivation.current_qi,
        total_earned: cultivation.total_qi,
        total_spent: 0,
        today_earned: todayQiEarned + todayBonus + todayMeditationQi,
        this_week_earned: weeklyQiEarned,
        this_month_earned: monthlyQiEarned,
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/logs', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const days = Math.min(parseInt(req.query.days as string) || 7, 365);
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);

    const dailyRecords = await dailyQiRepository.getHistory(userId, days);
    const meditationRecords = await meditationRepository.getUserMeditationHistory(userId, limit);

    const startDate = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];

    const logs: any[] = dailyRecords.map((record, index) => ({
      id: index + 1,
      type: 'health',
      amount: record.qi_earned + record.qi_bonus,
      description: `步数:${record.steps}, 跑步:${record.running_distance}km, 骑行:${record.cycling_distance}km`,
      created_at: record.record_date + 'T00:00:00Z',
    }));

    let logIndex = logs.length;
    meditationRecords
      .filter((r) => r.session_date >= startDate)
      .forEach((record) => {
        logIndex++;
        logs.push({
          id: logIndex,
          type: 'meditation',
          amount: record.qi_earned,
          description: `冥想${record.duration_minutes}分钟`,
          created_at: record.session_date + 'T00:00:00Z',
        });
      });

    // 先按时间升序排序，计算余额后再反转为降序
    logs.sort((a, b) => a.created_at.localeCompare(b.created_at));

    // 计算查询范围之前的历史余额（健康数据 + 冥想记录）
    const todayDate = new Date().toISOString().split('T')[0];
    const firstLogDate = logs.length > 0 ? logs[0].created_at.split('T')[0] : todayDate;
    const allBeforeRange = await dailyQiRepository.findByUserAndDateRange(userId, '2000-01-01', firstLogDate);
    let runningBalance = allBeforeRange.reduce((sum, r) => sum + r.qi_earned + r.qi_bonus, 0);
    // 减去第一天的（因为 findByUserAndDateRange 是闭区间）
    if (logs.length > 0) {
      const firstDayRecords = allBeforeRange.filter(r => r.record_date === firstLogDate);
      runningBalance -= firstDayRecords.reduce((sum, r) => sum + r.qi_earned + r.qi_bonus, 0);
    }
    // 加上范围前的冥想记录真气
    const allMeditationBefore = (await meditationRepository.getUserMeditationHistory(userId, 10000))
      .filter(r => r.session_date < firstLogDate);
    runningBalance += allMeditationBefore.reduce((sum, r) => sum + r.qi_earned, 0);

    for (const log of logs) {
      runningBalance += log.amount;
      log.balance_after = runningBalance;
    }
    logs.reverse();

    res.json({
      code: 0,
      message: 'success',
      data: {
        logs: logs.slice(0, limit),
        total: logs.length,
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
