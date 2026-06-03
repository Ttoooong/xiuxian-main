import { taskRepository, achievementRepository, TaskReward } from '../models/task.repository';
import { userRepository } from '../models/user.repository';
import { notificationRepository } from '../models/notification.repository';
import db from '../models/database';
import { withTransactionSync } from '../models/database';
import { ConflictError, NotFoundError } from '../utils/errors';

export interface ClaimTaskResult {
  reward: TaskReward;
  currency: { copper: number; silver: number; gold: number; stones: number };
}

export interface ClaimAchievementResult {
  reward: TaskReward & { vip_days: number };
  currency: { copper: number; silver: number; gold: number; stones: number };
}

class TaskService {
  // 获取每日任务
  getDailyTasks(userId: string) {
    return taskRepository.getUserDailyTasks(userId);
  }

  // 获取每周任务
  getWeeklyTasks(userId: string) {
    return taskRepository.getUserWeeklyTasks(userId);
  }

  // 获取每月任务
  getMonthlyTasks(userId: string) {
    return taskRepository.getUserMonthlyTasks(userId);
  }

  // 领取任务奖励
  claimTaskReward(userId: string, taskId: string): ClaimTaskResult {
    return withTransactionSync(() => {
      const reward = taskRepository.claimRewardInternal(userId, taskId);
      if (!reward) {
        throw new ConflictError('任务未完成或已领取');
      }

      this.dispenseReward(userId, reward);

      const currency = userRepository.getCurrency(userId);
      return { reward, currency };
    });
  }

  // 领取成就奖励
  claimAchievementReward(userId: string, achievementId: string): ClaimAchievementResult {
    return withTransactionSync(() => {
      // 原子标记已领取（防止并发重复领取）
      const claimResult = db.prepare(
        "UPDATE user_achievements SET claimed_at = ? WHERE user_id = ? AND achievement_id = ? AND unlocked = 1 AND claimed_at IS NULL"
      ).run(new Date().toISOString(), userId, achievementId);

      if (claimResult.changes === 0) {
        throw new ConflictError('奖励已领取或成就未解锁');
      }

      const userAch = db.prepare(`
        SELECT ua.*, a.name, a.reward_copper, a.reward_silver, a.reward_gold, a.reward_qi, a.reward_stones, a.reward_vip_days
        FROM user_achievements ua
        JOIN achievements a ON ua.achievement_id = a.id
        WHERE ua.user_id = ? AND ua.achievement_id = ?
      `).get(userId, achievementId) as any;

      const reward: TaskReward & { vip_days: number } = {
        copper: userAch.reward_copper || 0,
        silver: userAch.reward_silver || 0,
        gold: userAch.reward_gold || 0,
        qi: userAch.reward_qi || 0,
        stones: userAch.reward_stones || 0,
        vip_days: userAch.reward_vip_days || 0,
      };

      this.dispenseReward(userId, reward);

      // 发放VIP天数
      if (reward.vip_days > 0) {
        const vipRepo = require('../models/vip.repository').vipRepository;
        vipRepo.grantVipDays(userId, reward.vip_days);
      }

      const rewardDesc = this.describeReward(reward);
      notificationRepository.create(userId, 'achievement_unlocked', '成就奖励已领取', `「${userAch.name}」奖励：${rewardDesc}`);

      const currency = userRepository.getCurrency(userId);
      return { reward, currency };
    });
  }

  // 同步健康数据进度
  syncProgress(userId: string, data: { steps?: number; sleep_hours?: number; exercise_duration?: number; realm_level?: number }) {
    const { steps, sleep_hours, exercise_duration, realm_level } = data;

    // === 每日步数 ===
    if (steps && steps > 0) {
      // 每日步数：设置绝对值（取最大值，防止回退）
      taskRepository.setProgress(userId, 'daily_steps', steps);

      // 每周/每月累计步数：从 daily_qi_records 计算
      const weekStart = this.getWeekStart();
      const monthStart = this.getMonthStart();

      const weeklySteps = db.prepare(
        "SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ? AND record_date >= ?"
      ).get(userId, weekStart) as { total: number };
      taskRepository.setProgress(userId, 'weekly_steps', weeklySteps.total);

      const monthlySteps = db.prepare(
        "SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ? AND record_date >= ?"
      ).get(userId, monthStart) as { total: number };
      taskRepository.setProgress(userId, 'monthly_steps', monthlySteps.total);
    }

    // === 每日睡眠 ===
    if (sleep_hours && sleep_hours > 0) {
      taskRepository.setProgress(userId, 'daily_sleep', Math.floor(sleep_hours));

      // 每周/每月睡眠达标天数
      const weekStart = this.getWeekStart();
      const monthStart = this.getMonthStart();

      const weeklySleepDays = db.prepare(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND sleep_hours >= 7"
      ).get(userId, weekStart) as { days: number };
      taskRepository.setProgress(userId, 'weekly_sleep_days', weeklySleepDays.days);

      const monthlySleepDays = db.prepare(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND sleep_hours >= 7"
      ).get(userId, monthStart) as { days: number };
      taskRepository.setProgress(userId, 'monthly_sleep_days', monthlySleepDays.days);
    }

    // === 每日运动 ===
    if (exercise_duration && exercise_duration > 0) {
      taskRepository.setProgress(userId, 'daily_exercise', exercise_duration);

      // 每周/每月运动天数
      const weekStart = this.getWeekStart();
      const monthStart = this.getMonthStart();

      const weeklyExerciseDays = db.prepare(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND exercise_duration > 0"
      ).get(userId, weekStart) as { days: number };
      taskRepository.setProgress(userId, 'weekly_exercise_days', weeklyExerciseDays.days);

      const monthlyExerciseDays = db.prepare(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND exercise_duration > 0"
      ).get(userId, monthStart) as { days: number };
      taskRepository.setProgress(userId, 'monthly_exercise_days', monthlyExerciseDays.days);
    }

    // === 成就进度 ===
    if (steps && steps > 0) {
      const totalSteps = db.prepare('SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ?')
        .get(userId) as { total: number };
      achievementRepository.updateProgress(userId, 'total_steps', totalSteps.total);
    }
    // 从数据库读取实际境界等级，不信任客户端传入值
    const cultivation = db.prepare('SELECT realm_level FROM user_cultivation WHERE user_id = ?').get(userId) as { realm_level: number } | undefined;
    if (cultivation && cultivation.realm_level > 0) {
      achievementRepository.updateProgress(userId, 'realm', cultivation.realm_level);
    }

    return userRepository.getCurrency(userId);
  }

  // 动作触发：签到
  onCheckin(userId: string): void {
    taskRepository.addProgress(userId, 'daily_checkin', 1);
    taskRepository.addProgress(userId, 'weekly_checkin', 1);
    taskRepository.addProgress(userId, 'monthly_checkin', 1);
  }

  // 动作触发：购买物品
  onBuy(userId: string): void {
    taskRepository.addProgress(userId, 'daily_buy', 1);
  }

  // 动作触发：天劫成功
  onTrialSuccess(userId: string): void {
    taskRepository.addProgress(userId, 'daily_trial', 1);
    taskRepository.addProgress(userId, 'weekly_trials', 1);
    taskRepository.addProgress(userId, 'monthly_trials', 1);
  }

  // 动作触发：境界突破
  onBreakthrough(userId: string): void {
    taskRepository.addProgress(userId, 'monthly_breakthrough', 1);
  }

  // 辅助方法：获取本周一日期（使用 UTC 避免时区问题）
  private getWeekStart(): string {
    const now = new Date();
    const dayOfWeek = now.getUTCDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + mondayOffset));
    return monday.toISOString().split('T')[0];
  }

  // 辅助方法：获取本月1号日期
  private getMonthStart(): string {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
  }

  // 发放奖励
  private dispenseReward(userId: string, reward: TaskReward): void {
    if (reward.copper > 0) userRepository.addCopper(userId, reward.copper);
    if (reward.silver > 0) userRepository.addSilver(userId, reward.silver);
    if (reward.gold > 0) userRepository.addGold(userId, reward.gold);
    if (reward.qi > 0) userRepository.addQi(userId, reward.qi);
    if (reward.stones > 0) userRepository.addStones(userId, reward.stones);
  }

  // 描述奖励
  private describeReward(reward: TaskReward & { vip_days?: number }): string {
    const parts: string[] = [];
    if (reward.copper > 0) parts.push(`${reward.copper}铜钱`);
    if (reward.silver > 0) parts.push(`${reward.silver}银两`);
    if (reward.gold > 0) parts.push(`${reward.gold}金锭`);
    if (reward.qi > 0) parts.push(`${reward.qi}真气`);
    if (reward.vip_days && reward.vip_days > 0) parts.push(`${reward.vip_days}天VIP`);
    return parts.join(' + ');
  }
}

export const taskService = new TaskService();
