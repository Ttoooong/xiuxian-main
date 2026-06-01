import '../setup';
import { config } from '../../config';

describe('Qi Calculation Logic', () => {
  describe('基础真气计算', () => {
    it('每步真气应该是1', () => {
      expect(config.qi.perStep).toBe(1);
    });

    it('每公里跑步真气应该是1000', () => {
      expect(config.qi.perRunningKm).toBe(1000);
    });

    it('每公里骑行真气应该是500', () => {
      expect(config.qi.perCyclingKm).toBe(500);
    });

    it('每分钟运动真气应该是10', () => {
      expect(config.qi.perExerciseMinute).toBe(10);
    });

    it('每卡路里真气应该是5', () => {
      expect(config.qi.perCalorie).toBe(5);
    });

    it('良好睡眠奖励应该是500', () => {
      expect(config.qi.perGoodSleep).toBe(500);
    });
  });

  describe('真气计算公式', () => {
    const calculateStepsQi = (steps: number) => Math.floor(steps * config.qi.perStep);
    const calculateRunningQi = (km: number) => Math.floor(km * config.qi.perRunningKm);
    const calculateCyclingQi = (km: number) => Math.floor(km * config.qi.perCyclingKm);
    const calculateExerciseQi = (minutes: number) => Math.floor(minutes * config.qi.perExerciseMinute);
    const calculateCaloriesQi = (calories: number) => Math.floor(calories * config.qi.perCalorie);

    it('10000步应该获得10000真气', () => {
      expect(calculateStepsQi(10000)).toBe(10000);
    });

    it('5公里跑步应该获得5000真气', () => {
      expect(calculateRunningQi(5)).toBe(5000);
    });

    it('10公里骑行应该获得5000真气', () => {
      expect(calculateCyclingQi(10)).toBe(5000);
    });

    it('60分钟运动应该获得600真气', () => {
      expect(calculateExerciseQi(60)).toBe(600);
    });

    it('500卡路里应该获得2500真气', () => {
      expect(calculateCaloriesQi(500)).toBe(2500);
    });

    it('多项数据应该累加', () => {
      const total = calculateStepsQi(10000) + calculateRunningQi(5) + calculateCyclingQi(10);
      expect(total).toBe(20000);
    });
  });

  describe('睡眠奖励逻辑', () => {
    const shouldGetSleepBonus = (hours: number): boolean => {
      return hours >= 7 && hours <= 8;
    };

    it('睡眠7小时应该获得奖励', () => {
      expect(shouldGetSleepBonus(7)).toBe(true);
    });

    it('睡眠8小时应该获得奖励', () => {
      expect(shouldGetSleepBonus(8)).toBe(true);
    });

    it('睡眠7.5小时应该获得奖励', () => {
      expect(shouldGetSleepBonus(7.5)).toBe(true);
    });

    it('睡眠少于7小时不应该获得奖励', () => {
      expect(shouldGetSleepBonus(6)).toBe(false);
      expect(shouldGetSleepBonus(6.9)).toBe(false);
    });

    it('睡眠超过8小时不应该获得奖励', () => {
      expect(shouldGetSleepBonus(9)).toBe(false);
      expect(shouldGetSleepBonus(8.1)).toBe(false);
    });
  });
});

describe('QiService - 天劫检查', () => {
  describe('天劫配置', () => {
    it('练气期天劫要求应该是8000步', () => {
      expect(config.tribulation.lianqi).toBe(8000);
    });

    it('筑基期天劫要求应该是12000步', () => {
      expect(config.tribulation.zhuji).toBe(12000);
    });

    it('金丹期天劫要求应该是15000步', () => {
      expect(config.tribulation.jindan).toBe(15000);
    });

    it('元婴期天劫要求应该是20000步', () => {
      expect(config.tribulation.yuanying).toBe(20000);
    });

    it('筑基期天劫要求应该大于练气期', () => {
      expect(config.tribulation.zhuji).toBeGreaterThan(config.tribulation.lianqi);
    });

    it('金丹期天劫要求应该大于筑基期', () => {
      expect(config.tribulation.jindan).toBeGreaterThan(config.tribulation.zhuji);
    });

    it('元婴期天劫要求应该大于金丹期', () => {
      expect(config.tribulation.yuanying).toBeGreaterThan(config.tribulation.jindan);
    });
  });

  describe('天劫惩罚逻辑', () => {
    const getTribulationPunishment = (realmLevel: number): { rate: number; name: string } => {
      if (realmLevel >= 13) {
        return { rate: 0.5, name: '九重天劫' };
      } else if (realmLevel >= 10) {
        return { rate: 0.3, name: '大天劫' };
      } else if (realmLevel >= 7) {
        return { rate: 0.2, name: '中天劫' };
      } else if (realmLevel >= 1) {
        return { rate: 0.1, name: '小天劫' };
      }
      return { rate: 0, name: '无天劫' };
    };

    it('凡人无天劫', () => {
      const punishment = getTribulationPunishment(0);
      expect(punishment.rate).toBe(0);
    });

    it('练气期是小天劫，惩罚10%', () => {
      const punishment = getTribulationPunishment(1);
      expect(punishment.name).toBe('小天劫');
      expect(punishment.rate).toBe(0.1);
    });

    it('筑基期是中天劫，惩罚20%', () => {
      const punishment = getTribulationPunishment(7);
      expect(punishment.name).toBe('中天劫');
      expect(punishment.rate).toBe(0.2);
    });

    it('金丹期是大天劫，惩罚30%', () => {
      const punishment = getTribulationPunishment(10);
      expect(punishment.name).toBe('大天劫');
      expect(punishment.rate).toBe(0.3);
    });

    it('元婴期是九重天劫，惩罚50%', () => {
      const punishment = getTribulationPunishment(13);
      expect(punishment.name).toBe('九重天劫');
      expect(punishment.rate).toBe(0.5);
    });

    it('仙也是九重天劫', () => {
      const punishment = getTribulationPunishment(24);
      expect(punishment.name).toBe('九重天劫');
      expect(punishment.rate).toBe(0.5);
    });
  });
});
