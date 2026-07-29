import { taskRepository, achievementRepository, TaskReward } from '../models/task.repository';
import { userRepository } from '../models/user.repository';
import { notificationRepository } from '../models/notification.repository';
import { vipRepository } from '../models/vip.repository';
import db, { withTransaction } from '../models/database';
import { ConflictError } from '../utils/errors';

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
  async getDailyTasks(userId: string) {
    return await taskRepository.getUserDailyTasks(userId);
  }

  // 获取每周任务
  async getWeeklyTasks(userId: string) {
    return await taskRepository.getUserWeeklyTasks(userId);
  }

  // 获取每月任务
  async getMonthlyTasks(userId: string) {
    return await taskRepository.getUserMonthlyTasks(userId);
  }

  // 领取任务奖励
  async claimTaskReward(userId: string, taskId: string): Promise<ClaimTaskResult> {
    return await withTransaction(async (tx) => {
      const reward = await (taskRepository as any).claimRewardInternal(userId, taskId, tx);
      if (!reward) {
        throw new ConflictError('任务未完成或已领取');
      }

      await this.dispenseReward(userId, reward, tx);

      const currency = await userRepository.getCurrency(userId);
      return { reward, currency };
    });
  }

  // 领取成就奖励
  async claimAchievementReward(userId: string, achievementId: string): Promise<ClaimAchievementResult> {
    return await withTransaction(async (tx) => {
      // 原子标记已领取（防止并发重复领取）
      const claimResult = await tx.run(
        "UPDATE user_achievements SET claimed_at = ? WHERE user_id = ? AND achievement_id = ? AND unlocked = 1 AND claimed_at IS NULL",
        [new Date().toISOString(), userId, achievementId]
      );

      if (claimResult.changes === 0) {
        throw new ConflictError('奖励已领取或成就未解锁');
      }

      const userAch = (await tx.get(
        `SELECT ua.*, a.name, a.reward_copper, a.reward_silver, a.reward_gold, a.reward_qi, a.reward_stones, a.reward_vip_days
         FROM user_achievements ua
         JOIN achievements a ON ua.achievement_id = a.id
         WHERE ua.user_id = ? AND ua.achievement_id = ?`
      , [userId, achievementId])) as any;

      const reward: TaskReward & { vip_days: number } = {
        copper: userAch.reward_copper || 0,
        silver: userAch.reward_silver || 0,
        gold: userAch.reward_gold || 0,
        qi: userAch.reward_qi || 0,
        stones: userAch.reward_stones || 0,
        vip_days: userAch.reward_vip_days || 0,
      };

      await this.dispenseReward(userId, reward, tx);

      if (reward.vip_days > 0) {
        await vipRepository.grantVipDays(userId, reward.vip_days);
      }

      const rewardDesc = this.describeReward(reward);
      await notificationRepository.create(userId, 'achievement_unlocked', '成就奖励已领取', `「${userAch.name}」奖励：${rewardDesc}`);

      const currency = await userRepository.getCurrency(userId);
      return { reward, currency };
    });
  }

  // 同步健康数据进度
  async syncProgress(
    userId: string,
    data: { steps?: number; sleep_hours?: number; exercise_duration?: number; realm_level?: number }
  ) {
    const { steps, sleep_hours, exercise_duration, realm_level } = data;

    // === 每日步数 ===
    if (steps && steps > 0) {
      taskRepository.setProgress(userId, 'daily_steps', steps);

      const weekStart = this.getWeekStart();
      const monthStart = this.getMonthStart();

      const weeklySteps = (await db.get(
        "SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ? AND record_date >= ?",
        [userId, weekStart]
      )) as { total: number } | undefined;
      taskRepository.setProgress(userId, 'weekly_steps', Number(weeklySteps?.total ?? 0));

      const monthlySteps = (await db.get(
        "SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ? AND record_date >= ?",
        [userId, monthStart]
      )) as { total: number } | undefined;
      taskRepository.setProgress(userId, 'monthly_steps', Number(monthlySteps?.total ?? 0));
    }

    // === 每日睡眠 ===
    if (sleep_hours && sleep_hours > 0) {
      taskRepository.setProgress(userId, 'daily_sleep', Math.floor(sleep_hours));

      const weekStart = this.getWeekStart();
      const monthStart = this.getMonthStart();

      const weeklySleepDays = (await db.get(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND sleep_hours >= 7",
        [userId, weekStart]
      )) as { days: number } | undefined;
      taskRepository.setProgress(userId, 'weekly_sleep_days', Number(weeklySleepDays?.days ?? 0));

      const monthlySleepDays = (await db.get(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND sleep_hours >= 7",
        [userId, monthStart]
      )) as { days: number } | undefined;
      taskRepository.setProgress(userId, 'monthly_sleep_days', Number(monthlySleepDays?.days ?? 0));
    }

    // === 每日运动 ===
    if (exercise_duration && exercise_duration > 0) {
      taskRepository.setProgress(userId, 'daily_exercise', exercise_duration);

      const weekStart = this.getWeekStart();
      const monthStart = this.getMonthStart();

      const weeklyExerciseDays = (await db.get(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND exercise_duration > 0",
        [userId, weekStart]
      )) as { days: number } | undefined;
      taskRepository.setProgress(userId, 'weekly_exercise_days', Number(weeklyExerciseDays?.days ?? 0));

      const monthlyExerciseDays = (await db.get(
        "SELECT COUNT(*) as days FROM daily_qi_records WHERE user_id = ? AND record_date >= ? AND exercise_duration > 0",
        [userId, monthStart]
      )) as { days: number } | undefined;
      taskRepository.setProgress(userId, 'monthly_exercise_days', Number(monthlyExerciseDays?.days ?? 0));
    }

    // === 成就进度 ===
    if (steps && steps > 0) {
      const totalSteps = (await db.get(
        'SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ?',
        [userId]
      )) as { total: number } | undefined;
      await achievementRepository.updateProgress(userId, 'total_steps', Number(totalSteps?.total ?? 0));
    }
    // 从数据库读取实际境界等级，不信任客户端传入值
    const cultivation = (await db.get(
      'SELECT realm_level FROM user_cultivation WHERE user_id = ?',
      [userId]
    )) as { realm_level: number } | undefined;
    if (cultivation && cultivation.realm_level > 0) {
      await achievementRepository.updateProgress(userId, 'realm', cultivation.realm_level);
    }

    return await userRepository.getCurrency(userId);
  }

  // 动作触发：签到
  async onCheckin(userId: string): Promise<void> {
    await taskRepository.addProgress(userId, 'daily_checkin', 1);
    await taskRepository.addProgress(userId, 'weekly_checkin', 1);
    await taskRepository.addProgress(userId, 'monthly_checkin', 1);
  }

  // 动作触发：购买物品
  async onBuy(userId: string): Promise<void> {
    await taskRepository.addProgress(userId, 'daily_buy', 1);
  }

  // 动作触发：天劫成功
  async onTrialSuccess(userId: string): Promise<void> {
    await taskRepository.addProgress(userId, 'daily_trial', 1);
    await taskRepository.addProgress(userId, 'weekly_trials', 1);
    await taskRepository.addProgress(userId, 'monthly_trials', 1);
  }

  // 动作触发：境界突破
  async onBreakthrough(userId: string): Promise<void> {
    await taskRepository.addProgress(userId, 'monthly_breakthrough', 1);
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
  private async dispenseReward(userId: string, reward: TaskReward, tx?: any): Promise<void> {
    if (reward.copper > 0) await userRepository.addCopper(userId, reward.copper, tx);
    if (reward.silver > 0) await userRepository.addSilver(userId, reward.silver, tx);
    if (reward.gold > 0) await userRepository.addGold(userId, reward.gold, tx);
    if (reward.qi > 0) await userRepository.addQi(userId, reward.qi, tx);
    if (reward.stones > 0) await userRepository.addStones(userId, reward.stones, tx);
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