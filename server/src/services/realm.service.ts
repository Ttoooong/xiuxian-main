import { breakthroughRepository, REALM_CONFIG } from '../models/breakthrough.repository';
import { userRepository, UserCultivation } from '../models/user.repository';
import { RealmLevel, REALM_NAMES } from '../types';
import { NotFoundError, ForbiddenError, ConflictError } from '../utils/errors';
import { pillService } from './pill.service';
import db, { withTransactionSync } from '../models/database';

export interface BreakthroughStatus {
  canBreakthrough: boolean;
  reason?: string;
  currentRealm: { level: number; name: string };
  targetRealm: { level: number; name: string; qiRequired: number };
  task?: {
    id: string;
    status: string;
    progress: {
      steps: { current: number; required: number; percent: number };
      running: { current: number; required: number; percent: number };
      cycling: { current: number; required: number; percent: number };
      exercise: { current: number; required: number; percent: number };
      overall: number;
    };
    expiresAt: string;
  };
}

export interface StartBreakthroughResult {
  success: boolean;
  task?: {
    id: string;
    targetRealm: number;
    requirements: {
      steps: number;
      running: number;
      cycling: number;
      exercise: number;
    };
    expiresAt: string;
  };
  message: string;
}

export interface CompleteBreakthroughResult {
  success: boolean;
  newRealm: { level: number; name: string };
  message: string;
}

export class RealmService {
  // 获取突破状态
  getBreakthroughStatus(userId: string): BreakthroughStatus {
    const cultivation = userRepository.getCultivation(userId);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }

    const currentLevel = cultivation.realm_level;
    const nextLevel = currentLevel + 1;

    // 检查是否已达最高境界
    if (nextLevel > RealmLevel.XIAN) {
      return {
        canBreakthrough: false,
        reason: '已达最高境界，无法继续突破',
        currentRealm: { level: currentLevel, name: REALM_NAMES[currentLevel] || '未知' },
        targetRealm: { level: currentLevel, name: REALM_NAMES[currentLevel] || '未知', qiRequired: 0 },
      };
    }

    const nextConfig = REALM_CONFIG[nextLevel];
    if (!nextConfig) {
      return {
        canBreakthrough: false,
        reason: '下一境界配置不存在',
        currentRealm: { level: currentLevel, name: REALM_NAMES[currentLevel] || '未知' },
        targetRealm: { level: nextLevel, name: REALM_NAMES[nextLevel] || '未知', qiRequired: 0 },
      };
    }

    // 检查真气是否足够
    const qiSufficient = cultivation.total_qi >= nextConfig.qiRequired;

    // 检查是否有进行中的突破任务
    const activeTask = breakthroughRepository.findActiveByUser(userId);

    const status: BreakthroughStatus = {
      canBreakthrough: qiSufficient && !activeTask,
      currentRealm: { level: currentLevel, name: REALM_NAMES[currentLevel] || '未知' },
      targetRealm: { 
        level: nextLevel, 
        name: REALM_NAMES[nextLevel] || '未知', 
        qiRequired: nextConfig.qiRequired 
      },
    };

    if (!qiSufficient) {
      status.reason = `真气不足，需要${nextConfig.qiRequired}真气，当前${cultivation.total_qi}真气`;
    } else if (activeTask) {
      status.reason = '已有进行中的突破任务';
      status.task = {
        id: activeTask.id,
        status: activeTask.status,
        progress: breakthroughRepository.getProgress(activeTask),
        expiresAt: activeTask.expires_at!,
      };
    }

    return status;
  }

  // 开始突破任务
  startBreakthrough(userId: string): StartBreakthroughResult {
    const cultivation = userRepository.getCultivation(userId);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }

    const currentLevel = cultivation.realm_level;
    const nextLevel = currentLevel + 1;

    // 检查是否已达最高境界
    if (nextLevel > RealmLevel.XIAN) {
      return { success: false, message: '已达最高境界，无法继续突破' };
    }

    const nextConfig = REALM_CONFIG[nextLevel];
    if (!nextConfig) {
      return { success: false, message: '下一境界配置不存在' };
    }

    // 检查真气是否足够
    if (cultivation.total_qi < nextConfig.qiRequired) {
      return { 
        success: false, 
        message: `真气不足，需要${nextConfig.qiRequired}真气，当前${cultivation.total_qi}真气` 
      };
    }

    // 检查是否有进行中的突破任务
    const activeTask = breakthroughRepository.findActiveByUser(userId);
    if (activeTask) {
      return {
        success: false,
        message: '已有进行中的突破任务，请先完成或等待过期'
      };
    }

    // 原子操作：创建突破任务 + 扣除真气（防止并发重复创建）
    const { hasEffect, easeRate } = pillService.hasBreakthroughEase(userId);
    let task: any;
    withTransactionSync(() => {
      // 再次检查（事务内防并发）
      const activeInTx = breakthroughRepository.findActiveByUser(userId);
      if (activeInTx) {
        throw new ConflictError('已有进行中的突破任务');
      }

      task = hasEffect
        ? breakthroughRepository.createWithEase(userId, nextLevel, easeRate)
        : breakthroughRepository.create(userId, nextLevel);

      // 只从 total_qi 扣除，current_qi 按实际扣除量减少
      const qiDeducted = Math.min(nextConfig.qiRequired, cultivation.total_qi);
      userRepository.updateCultivation(userId, {
        total_qi: Math.max(0, cultivation.total_qi - qiDeducted),
        current_qi: Math.max(0, cultivation.current_qi - qiDeducted),
      });
    });

    return {
      success: true,
      task: {
        id: task.id,
        targetRealm: task.target_realm,
        requirements: {
          steps: task.required_steps,
          running: task.required_running,
          cycling: task.required_cycling,
          exercise: task.required_exercise,
        },
        expiresAt: task.expires_at!,
      },
      message: `突破任务已开启，目标：${REALM_NAMES[nextLevel]}`,
    };
  }

  // 完成突破
  completeBreakthrough(userId: string, taskId: string): CompleteBreakthroughResult {
    const cultivation = userRepository.getCultivation(userId);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }

    const task = breakthroughRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('突破任务不存在');
    }

    if (task.user_id !== userId) {
      throw new ForbiddenError('无权操作此任务');
    }

    if (task.status !== 'in_progress') {
      throw new ConflictError('任务状态异常');
    }

    // 检查任务是否完成
    if (!breakthroughRepository.isTaskCompleted(task)) {
      const progress = breakthroughRepository.getProgress(task);
      return { 
        success: false, 
        newRealm: { level: cultivation.realm_level, name: cultivation.realm_name },
        message: `突破任务未完成，当前进度：${progress.overall.toFixed(1)}%` 
      };
    }

    // 完成突破（使用事务确保原子性）
    const newRealmLevel = task.target_realm;
    const newRealmName = REALM_NAMES[newRealmLevel] || '未知';

    withTransactionSync(() => {
      const { success } = breakthroughRepository.complete(taskId);
      if (!success) {
        throw new ConflictError('任务状态异常，可能已被完成');
      }
      // 使用原子 SQL 递增，避免读取旧值
      db.prepare('UPDATE user_cultivation SET realm_level = ?, realm_name = ?, breakthrough_count = breakthrough_count + 1, updated_at = ? WHERE user_id = ?')
        .run(newRealmLevel, newRealmName, new Date().toISOString(), userId);
    });

    return {
      success: true,
      newRealm: { level: newRealmLevel, name: newRealmName },
      message: `恭喜突破成功！晋升为${newRealmName}`,
    };
  }

  // 获取所有境界配置
  getAllRealms(): Array<{
    level: number;
    name: string;
    qiRequired: number;
    task: {
      steps: number;
      running: number;
      cycling: number;
      exercise: number;
    };
  }> {
    return Object.entries(REALM_CONFIG).map(([level, config]) => ({
      level: parseInt(level, 10),
      name: REALM_NAMES[parseInt(level, 10)] || '未知',
      qiRequired: config.qiRequired,
      task: {
        steps: config.task.required_steps || 0,
        running: config.task.required_running || 0,
        cycling: config.task.required_cycling || 0,
        exercise: config.task.required_exercise || 0,
      },
    }));
  }

  // 获取用户境界信息
  getUserRealm(userId: string): UserCultivation {
    const cultivation = userRepository.getCultivation(userId);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }
    return cultivation;
  }
}

export const realmService = new RealmService();
