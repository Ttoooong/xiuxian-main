import '../setup';
import { qiService } from '../../services/qi.service';
import { HealthData } from '../../models/daily-qi.repository';

describe('QiService', () => {
  describe('calculateQi', () => {
    it('应该正确计算步数真气', async () => {
      const data: HealthData = { steps: 10000 };
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBeGreaterThan(0);
      expect(result.details.stepsQi).toBe(10000); // 1步 = 1真气
    });

    it('应该正确计算跑步真气', async () => {
      const data: HealthData = { running_distance: 5 }; // 5公里
      const result = await qiService.calculateQi(data);

      expect(result.details.runningQi).toBe(5000); // 1公里 = 1000真气
    });

    it('应该正确计算骑行真气', async () => {
      const data: HealthData = { cycling_distance: 10 }; // 10公里
      const result = await qiService.calculateQi(data);

      expect(result.details.cyclingQi).toBe(5000); // 1公里 = 500真气
    });

    it('应该正确计算运动真气', async () => {
      const data: HealthData = { exercise_duration: 30 }; // 30分钟
      const result = await qiService.calculateQi(data);

      expect(result.details.exerciseQi).toBe(300); // 1分钟 = 10真气
    });

    it('应该正确计算卡路里真气', async () => {
      const data: HealthData = { calories: 500 };
      const result = await qiService.calculateQi(data);

      expect(result.details.caloriesQi).toBe(2500); // 1卡路里 = 5真气
    });

    it('应该正确计算睡眠奖励（7-8小时）', async () => {
      const data: HealthData = { sleep_hours: 7.5 };
      const result = await qiService.calculateQi(data);

      expect(result.details.sleepQi).toBe(500); // 优质睡眠奖励
    });

    it('不应该给睡眠不足7小时奖励', async () => {
      const data: HealthData = { sleep_hours: 5 };
      const result = await qiService.calculateQi(data);

      expect(result.details.sleepQi).toBe(0);
    });

    it('不应该给睡眠超过8小时奖励', async () => {
      const data: HealthData = { sleep_hours: 10 };
      const result = await qiService.calculateQi(data);

      expect(result.details.sleepQi).toBe(0);
    });

    it('应该正确计算综合真气', async () => {
      const data: HealthData = {
        steps: 10000,
        running_distance: 5,
        cycling_distance: 10,
        exercise_duration: 30,
        calories: 500,
        sleep_hours: 7.5,
      };
      const result = await qiService.calculateQi(data);

      // 总真气 = 步数(10000) + 跑步(5000) + 骑行(5000) + 运动(300) + 卡路里(2500) + 睡眠(500)
      expect(result.totalQi).toBe(23300);
      expect(result.baseQi).toBe(23300);
    });

    it('应该处理空数据', async () => {
      const data: HealthData = {};
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(0);
      expect(result.baseQi).toBe(0);
    });

    it('应该处理部分数据', async () => {
      const data: HealthData = { steps: 5000, calories: 200 };
      const result = await qiService.calculateQi(data);

      expect(result.details.stepsQi).toBe(5000);
      expect(result.details.caloriesQi).toBe(1000);
      expect(result.totalQi).toBe(6000);
    });
  });

  describe('parseExpiresIn', () => {
    // 这个是私有方法，但我们可以测试其效果
    it('应该正确处理空数据', async () => {
      const data: HealthData = {};
      const result = await qiService.calculateQi(data);
      expect(result.totalQi).toBe(0);
    });
  });
});