import db, { withTransaction } from './database';
import { v4 as uuidv4 } from 'uuid';

export interface Task {
  id: string;
  name: string;
  description: string | null;
  type: string;
  category: 'daily' | 'weekly' | 'monthly';
  target_value: number;
  reward_copper: number;
  reward_silver: number;
  reward_gold: number;
  reward_qi: number;
  reward_stones: number;
  required_realm: number;
  created_at: string;
}

export interface UserTask {
  id: string;
  user_id: string;
  task_id: string;
  period_key: string;
  progress: number;
  completed: number;
  claimed: number;
  started_at: string | null;
  completed_at: string | null;
  claimed_at: string | null;
  created_at: string;
}

export interface TaskReward {
  copper: number;
  silver: number;
  gold: number;
  qi: number;
  stones: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  target_type: string;
  target_value: number;
  reward_copper: number;
  reward_silver: number;
  reward_gold: number;
  reward_qi: number;
  reward_stones: number;
  reward_vip_days: number;
  created_at: string;
}

export interface UserAchievement {
  id: string;
  user_id: string;
  achievement_id: string;
  progress: number;
  unlocked: number;
  unlocked_at: string | null;
  claimed_at: string | null;
  created_at: string;
}

function getDailyPeriodKey(): string {
  return new Date().toISOString().split('T')[0];
}

function getWeeklyPeriodKey(): string {
  const now = new Date();
  const dayOfWeek = now.getUTCDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + mondayOffset));
  return monday.toISOString().split('T')[0];
}

function getMonthlyPeriodKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

class TaskRepository {
  // 获取用户每日任务
  async getUserDailyTasks(userId: string): Promise<(UserTask & Task)[]> {
    const periodKey = getDailyPeriodKey();
    await this.initPeriodTasks(userId, 'daily', periodKey);

    return (await db.all(
      `SELECT ut.*, t.name, t.description, t.type, t.category, t.target_value,
        t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones, t.required_realm
       FROM user_tasks ut
       JOIN tasks t ON ut.task_id = t.id
       WHERE ut.user_id = ? AND ut.period_key = ?
       ORDER BY t.required_realm ASC, t.target_value ASC`,
      [userId, periodKey]
    )) as (UserTask & Task)[];
  }

  // 获取用户每周任务
  async getUserWeeklyTasks(userId: string): Promise<(UserTask & Task)[]> {
    const periodKey = getWeeklyPeriodKey();
    await this.initPeriodTasks(userId, 'weekly', periodKey);

    return (await db.all(
      `SELECT ut.*, t.name, t.description, t.type, t.category, t.target_value,
        t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones, t.required_realm
       FROM user_tasks ut
       JOIN tasks t ON ut.task_id = t.id
       WHERE ut.user_id = ? AND ut.period_key = ?
       ORDER BY t.required_realm ASC, t.target_value ASC`,
      [userId, periodKey]
    )) as (UserTask & Task)[];
  }

  // 获取用户每月任务
  async getUserMonthlyTasks(userId: string): Promise<(UserTask & Task)[]> {
    const periodKey = getMonthlyPeriodKey();
    await this.initPeriodTasks(userId, 'monthly', periodKey);

    return (await db.all(
      `SELECT ut.*, t.name, t.description, t.type, t.category, t.target_value,
        t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones, t.required_realm
       FROM user_tasks ut
       JOIN tasks t ON ut.task_id = t.id
       WHERE ut.user_id = ? AND ut.period_key = ?
       ORDER BY t.required_realm ASC, t.target_value ASC`,
      [userId, periodKey]
    )) as (UserTask & Task)[];
  }

  // 初始化某个周期的任务
  private async initPeriodTasks(userId: string, category: 'daily' | 'weekly' | 'monthly', periodKey: string): Promise<void> {
    await withTransaction(async (tx) => {
      const existing = (await tx.get(
        'SELECT COUNT(*) as count FROM user_tasks WHERE user_id = ? AND period_key = ?',
        [userId, periodKey]
      )) as { count: string };

      if (parseInt(existing.count) > 0) return;

      const tasks = (await tx.get(
        "SELECT id FROM tasks WHERE category = ?",
        [category]
      )) as any;
      // 由于 get 只返回单行，这里需要 all
      const taskList = (await tx.all(
        'SELECT id FROM tasks WHERE category = ?',
        [category]
      )) as { id: string }[];

      const now = new Date().toISOString();
      for (const task of taskList) {
        const id = uuidv4();
        await tx.run(
          `INSERT INTO user_tasks (id, user_id, task_id, period_key, progress, completed, claimed, started_at, created_at)
           VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)`,
          [id, userId, task.id, periodKey, now, now]
        );
      }
    });
  }

  // 增量更新任务进度（用于 action-count 类型：签到、渡劫、购买等）
  async addProgress(userId: string, taskType: string, value: number): Promise<void> {
    const periods = [
      { key: getDailyPeriodKey() },
      { key: getWeeklyPeriodKey() },
      { key: getMonthlyPeriodKey() },
    ];

    for (const period of periods) {
      // 原子增量：直接在 SQL 中计算新进度，避免并发读-改-写竞争
      await db.run(
        `UPDATE user_tasks
         SET progress = LEAST(progress + ?, (SELECT t.target_value FROM tasks t WHERE t.id = user_tasks.task_id)),
             completed = CASE WHEN progress + ? >= (SELECT t.target_value FROM tasks t WHERE t.id = user_tasks.task_id) THEN 1 ELSE completed END,
             completed_at = CASE WHEN progress + ? >= (SELECT t.target_value FROM tasks t WHERE t.id = user_tasks.task_id) THEN ? ELSE completed_at END
         WHERE user_id = ?
           AND task_id IN (SELECT id FROM tasks WHERE type = ?)
           AND period_key = ?
           AND completed = 0`,
        [value, value, value, new Date().toISOString(), userId, taskType, period.key]
      );
    }
  }

  // 设置任务进度绝对值（用于累计类型：步数、睡眠小时、运动天数等）
  async setProgress(userId: string, taskType: string, value: number): Promise<void> {
    const periods = [
      { key: getDailyPeriodKey() },
      { key: getWeeklyPeriodKey() },
      { key: getMonthlyPeriodKey() },
    ];

    for (const period of periods) {
      // 原子设置：取当前进度和新值中的较大者，避免并发覆盖
      await db.run(
        `UPDATE user_tasks
         SET progress = LEAST(GREATEST(progress, ?), (SELECT t.target_value FROM tasks t WHERE t.id = user_tasks.task_id)),
             completed = CASE WHEN GREATEST(progress, ?) >= (SELECT t.target_value FROM tasks t WHERE t.id = user_tasks.task_id) THEN 1 ELSE completed END,
             completed_at = CASE WHEN GREATEST(progress, ?) >= (SELECT t.target_value FROM tasks t WHERE t.id = user_tasks.task_id) THEN ? ELSE completed_at END
         WHERE user_id = ?
           AND task_id IN (SELECT id FROM tasks WHERE type = ?)
           AND period_key = ?
           AND completed = 0`,
        [value, value, value, new Date().toISOString(), userId, taskType, period.key]
      );
    }
  }

  // 保留旧接口兼容
  async updateProgress(userId: string, taskType: string, value: number): Promise<void> {
    await this.addProgress(userId, taskType, value);
  }

  // 领取任务奖励（事务内版本）
  private async claimRewardInternal(userId: string, taskId: string, tx: any): Promise<TaskReward | null> {
    const result = await tx.run(
      `UPDATE user_tasks SET claimed = 1, claimed_at = ?
       WHERE user_id = ? AND task_id = ? AND completed = 1 AND claimed = 0`,
      [new Date().toISOString(), userId, taskId]
    );

    if (result.changes === 0) return null;

    const reward = (await tx.get(
      `SELECT t.reward_copper as copper, t.reward_silver as silver, t.reward_gold as gold,
              t.reward_qi as qi, t.reward_stones as stones
       FROM user_tasks ut
       JOIN tasks t ON ut.task_id = t.id
       WHERE ut.user_id = ? AND ut.task_id = ?`,
      [userId, taskId]
    )) as TaskReward;

    return reward;
  }

  // 领取任务奖励（独立事务版本）
  async claimReward(userId: string, taskId: string): Promise<TaskReward | null> {
    return await withTransaction(async (tx) => {
      return await this.claimRewardInternal(userId, taskId, tx);
    });
  }
}

export const taskRepository = new TaskRepository();

// 成就仓库
class AchievementRepository {
  async findAll(): Promise<Achievement[]> {
    return (await db.all('SELECT * FROM achievements ORDER BY target_value ASC')) as Achievement[];
  }

  async getUserAchievements(userId: string): Promise<(UserAchievement & Achievement)[]> {
    return (await db.all(
      `SELECT ua.*, a.name, a.description, a.icon, a.target_type, a.target_value,
        a.reward_copper, a.reward_silver, a.reward_gold, a.reward_qi, a.reward_stones, a.reward_vip_days
       FROM user_achievements ua
       JOIN achievements a ON ua.achievement_id = a.id
       WHERE ua.user_id = ?
       ORDER BY ua.unlocked DESC, a.target_value ASC`,
      [userId]
    )) as (UserAchievement & Achievement)[];
  }

  async initUserAchievements(userId: string): Promise<void> {
    await withTransaction(async (tx) => {
      const achievements = (await tx.all('SELECT id FROM achievements')) as { id: string }[];

      for (const ach of achievements) {
        const existing = await tx.get(
          'SELECT id FROM user_achievements WHERE user_id = ? AND achievement_id = ?',
          [userId, ach.id]
        );

        if (!existing) {
          const id = uuidv4();
          const now = new Date().toISOString();
          await tx.run(
            `INSERT INTO user_achievements (id, user_id, achievement_id, progress, unlocked, created_at)
             VALUES (?, ?, ?, 0, 0, ?)`,
            [id, userId, ach.id, now]
          );
        }
      }
    });
  }

  async updateProgress(userId: string, targetType: string, value: number): Promise<void> {
    const achievements = (await db.all(
      `SELECT a.id, a.target_type, a.target_value
       FROM achievements a
       JOIN user_achievements ua ON a.id = ua.achievement_id
       WHERE ua.user_id = ? AND a.target_type = ? AND ua.unlocked = 0`,
      [userId, targetType]
    )) as Achievement[];

    for (const ach of achievements) {
      const newProgress = Math.min(value, ach.target_value);
      const unlocked = newProgress >= ach.target_value ? 1 : 0;
      const unlockedAt = unlocked ? new Date().toISOString() : null;

      await db.run(
        `UPDATE user_achievements SET progress = ?, unlocked = ?, unlocked_at = ? WHERE user_id = ? AND achievement_id = ?`,
        [newProgress, unlocked, unlockedAt, userId, ach.id]
      );
    }
  }
}

export const achievementRepository = new AchievementRepository();