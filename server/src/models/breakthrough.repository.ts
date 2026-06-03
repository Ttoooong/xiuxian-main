import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';
import { BreakthroughStatus, RealmLevel } from '../types';

export interface BreakthroughTask {
  id: string;
  user_id: string;
  target_realm: number;
  status: string;
  required_steps: number;
  required_running: number;
  required_cycling: number;
  required_exercise: number;
  current_steps: number;
  current_running: number;
  current_cycling: number;
  current_exercise: number;
  started_at: string | null;
  completed_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

// 境界配置：真气要求和突破任务
export const REALM_CONFIG: Record<number, { qiRequired: number; task: Partial<BreakthroughTask> }> = {
  [RealmLevel.LIANQI_1]: {
    qiRequired: 1000,
    task: { required_steps: 5000 }
  },
  [RealmLevel.LIANQI_2]: {
    qiRequired: 2000,
    task: { required_steps: 8000 }
  },
  [RealmLevel.LIANQI_3]: {
    qiRequired: 3000,
    task: { required_steps: 10000 }
  },
  [RealmLevel.LIANQI_4]: {
    qiRequired: 4000,
    task: { required_steps: 8000, required_running: 3 }
  },
  [RealmLevel.LIANQI_5]: {
    qiRequired: 5000,
    task: { required_steps: 10000, required_running: 5 }
  },
  [RealmLevel.LIANQI_6]: {
    qiRequired: 6000,
    task: { required_steps: 8000 } // 连续7天达标
  },
  [RealmLevel.ZHUJI_EARLY]: {
    qiRequired: 8000,
    task: { required_steps: 10000, required_running: 5, required_exercise: 30 }
  },
  [RealmLevel.ZHUJI_MID]: {
    qiRequired: 10000,
    task: { required_steps: 12000, required_running: 8, required_exercise: 40 }
  },
  [RealmLevel.ZHUJI_LATE]: {
    qiRequired: 12000,
    task: { required_steps: 10000 } // 连续14天达标
  },
  [RealmLevel.JINDAN_EARLY]: {
    qiRequired: 20000,
    task: { required_steps: 15000, required_running: 10 }
  },
  [RealmLevel.JINDAN_MID]: {
    qiRequired: 25000,
    task: { required_steps: 15000, required_running: 10, required_exercise: 60 }
  },
  [RealmLevel.JINDAN_LATE]: {
    qiRequired: 30000,
    task: { required_steps: 12000 } // 连续30天达标
  },
  [RealmLevel.YUANYING_EARLY]: {
    qiRequired: 50000,
    task: { required_steps: 20000, required_running: 21 }
  },
  [RealmLevel.YUANYING_MID]: {
    qiRequired: 60000,
    task: { required_steps: 20000, required_running: 21, required_exercise: 60 }
  },
  [RealmLevel.YUANYING_LATE]: {
    qiRequired: 80000,
    task: { required_steps: 15000 } // 连续60天达标
  },
  [RealmLevel.LIANXU_EARLY]: {
    qiRequired: 100000,
    task: { required_steps: 25000, required_running: 42 }
  },
  [RealmLevel.LIANXU_MID]: {
    qiRequired: 120000,
    task: { required_steps: 25000, required_running: 42, required_exercise: 90 }
  },
  [RealmLevel.LIANXU_LATE]: {
    qiRequired: 150000,
    task: { required_steps: 20000 } // 连续100天达标
  },
  [RealmLevel.HETI]: {
    qiRequired: 200000,
    task: { required_steps: 30000, required_running: 50, required_exercise: 120 }
  },
  [RealmLevel.DUJIE]: {
    qiRequired: 500000,
    task: { required_steps: 30000, required_running: 60, required_exercise: 150 }
  },
  [RealmLevel.DACHENG]: {
    qiRequired: 1000000,
    task: { required_steps: 35000, required_running: 70 }
  },
  [RealmLevel.SHENGREN]: {
    qiRequired: 5000000,
    task: { required_steps: 40000, required_running: 80, required_exercise: 180 }
  },
  [RealmLevel.SHEN]: {
    qiRequired: 10000000,
    task: { required_steps: 50000, required_running: 100 }
  },
  [RealmLevel.XIAN]: {
    qiRequired: 100000000,
    task: { required_steps: 60000, required_running: 150, required_exercise: 240 }
  },
};

export class BreakthroughRepository {
  // 创建突破任务
  create(userId: string, targetRealm: number): BreakthroughTask {
    const id = uuidv4();
    const now = new Date().toISOString();
    const config = REALM_CONFIG[targetRealm];
    
    if (!config) {
      throw new Error(`Invalid target realm: ${targetRealm}`);
    }

    // 任务有效期：7天
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const stmt = db.prepare(`
      INSERT INTO breakthrough_tasks 
      (id, user_id, target_realm, status, required_steps, required_running, required_cycling, 
       required_exercise, current_steps, current_running, current_cycling, current_exercise,
       started_at, expires_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id, userId, targetRealm, BreakthroughStatus.IN_PROGRESS,
      config.task.required_steps || 0,
      config.task.required_running || 0,
      config.task.required_cycling || 0,
      config.task.required_exercise || 0,
      now, expiresAt.toISOString(), now, now
    );

    return this.findById(id)!;
  }

  // 创建突破任务（破境丹减免版）
  createWithEase(userId: string, targetRealm: number, easeRate: number): BreakthroughTask {
    const id = uuidv4();
    const now = new Date().toISOString();
    const config = REALM_CONFIG[targetRealm];

    if (!config) {
      throw new Error(`Invalid target realm: ${targetRealm}`);
    }

    // 任务有效期：7天
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // 按 easeRate 降低任务需求
    const easeMultiplier = 1 - Math.min(easeRate, 0.5);

    const stmt = db.prepare(`
      INSERT INTO breakthrough_tasks
      (id, user_id, target_realm, status, required_steps, required_running, required_cycling,
       required_exercise, current_steps, current_running, current_cycling, current_exercise,
       started_at, expires_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?, ?, ?)
    `);

    stmt.run(
      id, userId, targetRealm, BreakthroughStatus.IN_PROGRESS,
      Math.floor((config.task.required_steps || 0) * easeMultiplier),
      Math.floor((config.task.required_running || 0) * easeMultiplier),
      Math.floor((config.task.required_cycling || 0) * easeMultiplier),
      Math.floor((config.task.required_exercise || 0) * easeMultiplier),
      now, expiresAt.toISOString(), now, now
    );

    return this.findById(id)!;
  }

  // 根据 ID 查找任务
  findById(id: string, tx?: TransactionWrapper): BreakthroughTask | null {
    if (tx) {
      return tx.get('SELECT * FROM breakthrough_tasks WHERE id = ?', [id]) as BreakthroughTask | null;
    }
    const stmt = db.prepare('SELECT * FROM breakthrough_tasks WHERE id = ?');
    return stmt.get(id) as BreakthroughTask | null;
  }

  // 查找用户当前的突破任务
  findActiveByUser(userId: string, tx?: TransactionWrapper): BreakthroughTask | null {
    if (tx) {
      return tx.get(`
        SELECT * FROM breakthrough_tasks
        WHERE user_id = ? AND status = ?
        ORDER BY created_at DESC
        LIMIT 1
      `, [userId, BreakthroughStatus.IN_PROGRESS]) as BreakthroughTask | null;
    }
    const stmt = db.prepare(`
      SELECT * FROM breakthrough_tasks
      WHERE user_id = ? AND status = ?
      ORDER BY created_at DESC
      LIMIT 1
    `);
    return stmt.get(userId, BreakthroughStatus.IN_PROGRESS) as BreakthroughTask | null;
  }

  // 查找用户所有突破任务
  findByUser(userId: string, tx?: TransactionWrapper): BreakthroughTask[] {
    if (tx) {
      return tx.all('SELECT * FROM breakthrough_tasks WHERE user_id = ? ORDER BY created_at DESC', [userId]) as BreakthroughTask[];
    }
    const stmt = db.prepare('SELECT * FROM breakthrough_tasks WHERE user_id = ? ORDER BY created_at DESC');
    return stmt.all(userId) as BreakthroughTask[];
  }

  // 更新突破任务进度
  updateProgress(id: string, progress: {
    current_steps?: number;
    current_running?: number;
    current_cycling?: number;
    current_exercise?: number;
  }, tx?: TransactionWrapper): BreakthroughTask | null {
    const fields: string[] = ['updated_at = ?'];
    const values: any[] = [new Date().toISOString()];

    if (progress.current_steps !== undefined) {
      fields.push('current_steps = ?');
      values.push(progress.current_steps);
    }
    if (progress.current_running !== undefined) {
      fields.push('current_running = ?');
      values.push(progress.current_running);
    }
    if (progress.current_cycling !== undefined) {
      fields.push('current_cycling = ?');
      values.push(progress.current_cycling);
    }
    if (progress.current_exercise !== undefined) {
      fields.push('current_exercise = ?');
      values.push(progress.current_exercise);
    }

    values.push(id);

    if (tx) {
      tx.run(`UPDATE breakthrough_tasks SET ${fields.join(', ')} WHERE id = ?`, values);
    } else {
      const stmt = db.prepare(`UPDATE breakthrough_tasks SET ${fields.join(', ')} WHERE id = ?`);
      stmt.run(...values);
    }

    return this.findById(id, tx);
  }

  // 完成突破任务（原子状态转换，防止重复完成）
  complete(id: string): { task: BreakthroughTask | null; success: boolean } {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE breakthrough_tasks
      SET status = ?, completed_at = ?, updated_at = ?
      WHERE id = ? AND status = ?
    `);
    const result = stmt.run(BreakthroughStatus.COMPLETED, now, now, id, BreakthroughStatus.IN_PROGRESS);
    return { task: this.findById(id), success: result.changes > 0 };
  }

  // 任务失败（过期，原子状态转换）
  fail(id: string): { task: BreakthroughTask | null; success: boolean } {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE breakthrough_tasks
      SET status = ?, updated_at = ?
      WHERE id = ? AND status = ?
    `);
    const result = stmt.run(BreakthroughStatus.FAILED, now, id, BreakthroughStatus.IN_PROGRESS);
    return { task: this.findById(id), success: result.changes > 0 };
  }

  // 检查任务是否完成
  isTaskCompleted(task: BreakthroughTask): boolean {
    return (
      task.current_steps >= task.required_steps &&
      task.current_running >= task.required_running &&
      task.current_cycling >= task.required_cycling &&
      task.current_exercise >= task.required_exercise
    );
  }

  // 获取任务完成进度
  getProgress(task: BreakthroughTask): {
    steps: { current: number; required: number; percent: number };
    running: { current: number; required: number; percent: number };
    cycling: { current: number; required: number; percent: number };
    exercise: { current: number; required: number; percent: number };
    overall: number;
  } {
    const stepsPercent = task.required_steps > 0
      ? Math.min(1, task.current_steps / task.required_steps)
      : 1;
    const runningPercent = task.required_running > 0
      ? Math.min(1, task.current_running / task.required_running)
      : 1;
    const cyclingPercent = task.required_cycling > 0
      ? Math.min(1, task.current_cycling / task.required_cycling)
      : 1;
    const exercisePercent = task.required_exercise > 0
      ? Math.min(1, task.current_exercise / task.required_exercise)
      : 1;

    // 只对有实际需求的项目求平均，需求为0的项目不参与计算
    const percents: number[] = [];
    if (task.required_steps > 0) percents.push(stepsPercent);
    if (task.required_running > 0) percents.push(runningPercent);
    if (task.required_cycling > 0) percents.push(cyclingPercent);
    if (task.required_exercise > 0) percents.push(exercisePercent);

    const overall = percents.length > 0
      ? percents.reduce((sum, p) => sum + p, 0) / percents.length
      : 1;

    return {
      steps: { current: task.current_steps, required: task.required_steps, percent: stepsPercent },
      running: { current: task.current_running, required: task.required_running, percent: runningPercent },
      cycling: { current: task.current_cycling, required: task.required_cycling, percent: cyclingPercent },
      exercise: { current: task.current_exercise, required: task.required_exercise, percent: exercisePercent },
      overall,
    };
  }

  // 清理过期任务
  expireOverdueTasks(): number {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE breakthrough_tasks 
      SET status = ?, updated_at = ?
      WHERE status = ? AND expires_at < ?
    `);
    const result = stmt.run(BreakthroughStatus.FAILED, now, BreakthroughStatus.IN_PROGRESS, now);
    return result.changes;
  }
}

export const breakthroughRepository = new BreakthroughRepository();
