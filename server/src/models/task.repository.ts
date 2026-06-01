import db from './database';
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
  const dayOfWeek = now.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  return monday.toISOString().split('T')[0];
}

function getMonthlyPeriodKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

class TaskRepository {
  // 获取用户每日任务
  getUserDailyTasks(userId: string): (UserTask & Task)[] {
    const periodKey = getDailyPeriodKey();
    this.initPeriodTasks(userId, 'daily', periodKey);

    const stmt = db.prepare(`
      SELECT ut.*, t.name, t.description, t.type, t.category, t.target_value,
        t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones, t.required_realm
      FROM user_tasks ut
      JOIN tasks t ON ut.task_id = t.id
      WHERE ut.user_id = ? AND ut.period_key = ?
      ORDER BY t.required_realm ASC, t.target_value ASC
    `);
    return stmt.all(userId, periodKey) as (UserTask & Task)[];
  }

  // 获取用户每周任务
  getUserWeeklyTasks(userId: string): (UserTask & Task)[] {
    const periodKey = getWeeklyPeriodKey();
    this.initPeriodTasks(userId, 'weekly', periodKey);

    const stmt = db.prepare(`
      SELECT ut.*, t.name, t.description, t.type, t.category, t.target_value,
        t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones, t.required_realm
      FROM user_tasks ut
      JOIN tasks t ON ut.task_id = t.id
      WHERE ut.user_id = ? AND ut.period_key = ?
      ORDER BY t.required_realm ASC, t.target_value ASC
    `);
    return stmt.all(userId, periodKey) as (UserTask & Task)[];
  }

  // 获取用户每月任务
  getUserMonthlyTasks(userId: string): (UserTask & Task)[] {
    const periodKey = getMonthlyPeriodKey();
    this.initPeriodTasks(userId, 'monthly', periodKey);

    const stmt = db.prepare(`
      SELECT ut.*, t.name, t.description, t.type, t.category, t.target_value,
        t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones, t.required_realm
      FROM user_tasks ut
      JOIN tasks t ON ut.task_id = t.id
      WHERE ut.user_id = ? AND ut.period_key = ?
      ORDER BY t.required_realm ASC, t.target_value ASC
    `);
    return stmt.all(userId, periodKey) as (UserTask & Task)[];
  }

  // 初始化某个周期的任务
  private initPeriodTasks(userId: string, category: 'daily' | 'weekly' | 'monthly', periodKey: string): void {
    const existing = db.prepare(
      'SELECT COUNT(*) as count FROM user_tasks WHERE user_id = ? AND period_key = ?'
    ).get(userId, periodKey) as { count: number };

    if (existing.count > 0) return;

    const tasks = db.prepare(
      "SELECT id FROM tasks WHERE category = ?"
    ).all(category) as { id: string }[];

    const now = new Date().toISOString();
    for (const task of tasks) {
      const id = uuidv4();
      db.prepare(`
        INSERT INTO user_tasks (id, user_id, task_id, period_key, progress, completed, claimed, started_at, created_at)
        VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)
      `).run(id, userId, task.id, periodKey, now, now);
    }
  }

  // 增量更新任务进度（用于 action-count 类型：签到、渡劫、购买等）
  addProgress(userId: string, taskType: string, value: number): void {
    const periods = [
      { key: getDailyPeriodKey() },
      { key: getWeeklyPeriodKey() },
      { key: getMonthlyPeriodKey() },
    ];

    for (const period of periods) {
      const tasks = db.prepare(`
        SELECT ut.id, ut.progress, t.target_value
        FROM user_tasks ut
        JOIN tasks t ON ut.task_id = t.id
        WHERE ut.user_id = ? AND t.type = ? AND ut.period_key = ? AND ut.completed = 0
      `).all(userId, taskType, period.key) as { id: string; progress: number; target_value: number }[];

      for (const task of tasks) {
        const newProgress = Math.min(task.progress + value, task.target_value);
        const completed = newProgress >= task.target_value ? 1 : 0;
        const completedAt = completed ? new Date().toISOString() : null;

        db.prepare('UPDATE user_tasks SET progress = ?, completed = ?, completed_at = ? WHERE id = ?')
          .run(newProgress, completed, completedAt, task.id);
      }
    }
  }

  // 设置任务进度绝对值（用于累计类型：步数、睡眠小时、运动天数等）
  setProgress(userId: string, taskType: string, value: number): void {
    const periods = [
      { key: getDailyPeriodKey() },
      { key: getWeeklyPeriodKey() },
      { key: getMonthlyPeriodKey() },
    ];

    for (const period of periods) {
      const tasks = db.prepare(`
        SELECT ut.id, ut.progress, t.target_value
        FROM user_tasks ut
        JOIN tasks t ON ut.task_id = t.id
        WHERE ut.user_id = ? AND t.type = ? AND ut.period_key = ? AND ut.completed = 0
      `).all(userId, taskType, period.key) as { id: string; progress: number; target_value: number }[];

      for (const task of tasks) {
        const newProgress = Math.min(Math.max(task.progress, value), task.target_value);
        const completed = newProgress >= task.target_value ? 1 : 0;
        const completedAt = completed ? new Date().toISOString() : null;

        db.prepare('UPDATE user_tasks SET progress = ?, completed = ?, completed_at = ? WHERE id = ?')
          .run(newProgress, completed, completedAt, task.id);
      }
    }
  }

  // 保留旧接口兼容
  updateProgress(userId: string, taskType: string, value: number): void {
    this.addProgress(userId, taskType, value);
  }

  // 领取任务奖励
  claimReward(userId: string, taskId: string): TaskReward | null {
    const userTask = db.prepare(`
      SELECT ut.*, t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones
      FROM user_tasks ut
      JOIN tasks t ON ut.task_id = t.id
      WHERE ut.user_id = ? AND ut.task_id = ? AND ut.completed = 1 AND ut.claimed = 0
    `).get(userId, taskId) as (UserTask & TaskReward) | undefined;

    if (!userTask) return null;

    db.prepare('UPDATE user_tasks SET claimed = 1, claimed_at = ? WHERE id = ?')
      .run(new Date().toISOString(), userTask.id);

    return {
      copper: userTask.reward_copper,
      silver: userTask.reward_silver,
      gold: userTask.reward_gold,
      qi: userTask.reward_qi,
      stones: userTask.reward_stones,
    };
  }
}

export const taskRepository = new TaskRepository();

// 成就仓库
class AchievementRepository {
  findAll(): Achievement[] {
    const stmt = db.prepare('SELECT * FROM achievements ORDER BY target_value ASC');
    return stmt.all() as Achievement[];
  }

  getUserAchievements(userId: string): (UserAchievement & Achievement)[] {
    const stmt = db.prepare(`
      SELECT ua.*, a.name, a.description, a.icon, a.target_type, a.target_value,
        a.reward_copper, a.reward_silver, a.reward_gold, a.reward_qi, a.reward_stones, a.reward_vip_days
      FROM user_achievements ua
      JOIN achievements a ON ua.achievement_id = a.id
      WHERE ua.user_id = ?
      ORDER BY ua.unlocked DESC, a.target_value ASC
    `);
    return stmt.all(userId) as (UserAchievement & Achievement)[];
  }

  initUserAchievements(userId: string): void {
    const achievements = db.prepare('SELECT id FROM achievements').all() as { id: string }[];

    for (const ach of achievements) {
      const existing = db.prepare('SELECT id FROM user_achievements WHERE user_id = ? AND achievement_id = ?')
        .get(userId, ach.id);

      if (!existing) {
        const id = uuidv4();
        const now = new Date().toISOString();
        db.prepare(`
          INSERT INTO user_achievements (id, user_id, achievement_id, progress, unlocked, created_at)
          VALUES (?, ?, ?, 0, 0, ?)
        `).run(id, userId, ach.id, now);
      }
    }
  }

  updateProgress(userId: string, targetType: string, value: number): void {
    const achievements = db.prepare(`
      SELECT a.id, a.target_type, a.target_value
      FROM achievements a
      JOIN user_achievements ua ON a.id = ua.achievement_id
      WHERE ua.user_id = ? AND a.target_type = ? AND ua.unlocked = 0
    `).all(userId, targetType) as Achievement[];

    for (const ach of achievements) {
      const newProgress = Math.min(value, ach.target_value);
      const unlocked = newProgress >= ach.target_value ? 1 : 0;
      const unlockedAt = unlocked ? new Date().toISOString() : null;

      db.prepare(`
        UPDATE user_achievements SET progress = ?, unlocked = ?, unlocked_at = ? WHERE user_id = ? AND achievement_id = ?
      `).run(newProgress, unlocked, unlockedAt, userId, ach.id);
    }
  }
}

export const achievementRepository = new AchievementRepository();
