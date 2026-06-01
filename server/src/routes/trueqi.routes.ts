import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { userRepository } from '../models/user.repository';
import { dailyQiRepository } from '../models/daily-qi.repository';
import { meditationRepository } from '../models/meditation.repository';

const router = Router();

router.use(authMiddleware);

router.get('/overview', (req, res) => {
  const userId = req.userId!;
  const cultivation = userRepository.getCultivation(userId);

  if (!cultivation) {
    res.status(404).json({
      code: 404,
      message: '用户修仙数据不存在',
      timestamp: Date.now(),
    });
    return;
  }

  const today = new Date().toISOString().split('T')[0];
  const todayRecord = dailyQiRepository.findByUserAndDate(userId, today);
  const todayMeditation = meditationRepository.getTotalMinutesToday(userId);

  const todayQiEarned = todayRecord?.qi_earned || 0;
  const todayBonus = todayRecord?.qi_bonus || 0;
  const todayMeditationQi = todayMeditation * 10;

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
        steps: todayRecord?.steps || 0,
        running_km: todayRecord?.running_distance || 0,
        cycling_km: todayRecord?.cycling_distance || 0,
        exercise_minutes: todayRecord?.exercise_duration || 0,
        sleep_hours: todayRecord?.sleep_hours || 0,
      },
    },
    timestamp: Date.now(),
  });
});

router.get('/logs', (req, res) => {
  const userId = req.userId!;
  const days = parseInt(req.query.days as string) || 7;
  const limit = parseInt(req.query.limit as string) || 50;

  const dailyRecords = dailyQiRepository.getHistory(userId, days);
  const meditationRecords = meditationRepository.getUserMeditationHistory(userId, limit);

  const today = new Date().toISOString().split('T')[0];

  const logs: any[] = dailyRecords.map((record) => ({
    date: record.record_date,
    type: 'health',
    qi_earned: record.qi_earned,
    bonus: record.qi_bonus,
    details: {
      steps: record.steps,
      running_km: record.running_distance,
      cycling_km: record.cycling_distance,
      exercise_minutes: record.exercise_duration,
      sleep_hours: record.sleep_hours,
      calories: record.calories,
    },
  }));

  meditationRecords
    .filter((r) => r.session_date >= today)
    .forEach((record) => {
      logs.push({
        date: record.session_date,
        type: 'meditation',
        qi_earned: record.qi_earned,
        bonus: 0,
        details: {
          duration_minutes: record.duration_minutes,
        },
      });
    });

  logs.sort((a, b) => b.date.localeCompare(a.date));

  res.json({
    code: 0,
    message: 'success',
    data: {
      logs: logs.slice(0, limit),
      total: logs.length,
    },
    timestamp: Date.now(),
  });
});

export default router;
