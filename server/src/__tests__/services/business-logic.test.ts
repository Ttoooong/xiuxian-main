import '../setup';
import { REALM_NAMES, RealmLevel } from '../../types';

// ========================================
// 类型定义验证测试
// ========================================

describe('类型定义验证', () => {
  describe('RealmLevel 枚举', () => {
    it('应该有 MORTAL 级别', () => {
      expect(RealmLevel.MORTAL).toBe(0);
    });

    it('应该有多个境界等级', () => {
      const levels = Object.values(RealmLevel).filter(v => typeof v === 'number');
      expect(levels.length).toBeGreaterThan(10);
    });

    it('境界名称应该与等级对应', () => {
      expect(REALM_NAMES[0]).toBe('凡人');
    });
  });

  describe('境界名称映射', () => {
    it('应该有完整的名称映射', () => {
      expect(Object.keys(REALM_NAMES).length).toBeGreaterThan(10);
    });

    it('每个名称应该非空', () => {
      for (const [level, name] of Object.entries(REALM_NAMES)) {
        expect(name).toBeTruthy();
        expect(typeof name).toBe('string');
      }
    });
  });

  describe('境界层级递增', () => {
    it('更高境界应该有更高的等级值', () => {
      const levelValues = Object.values(RealmLevel).filter(v => typeof v === 'number') as number[];
      const sortedLevels = [...levelValues].sort((a, b) => a - b);
      
      expect(sortedLevels[0]).toBe(0);
      expect(sortedLevels[sortedLevels.length - 1]).toBeGreaterThan(sortedLevels[0]);
    });
  });
});

// ========================================
// 配置验证测试
// ========================================

describe('配置验证', () => {
  describe('境界配置完整性', () => {
    it('凡人境界应该存在', () => {
      expect(REALM_NAMES[RealmLevel.MORTAL]).toBeDefined();
    });

    it('境界名称应该包含常见境界', () => {
      const names = Object.values(REALM_NAMES);
      expect(names.some(n => n.includes('练气'))).toBe(true);
      expect(names.some(n => n.includes('筑基'))).toBe(true);
      expect(names.some(n => n.includes('金丹'))).toBe(true);
      expect(names.some(n => n.includes('元婴'))).toBe(true);
    });
  });

  describe('境界数量验证', () => {
    it('应该有足够的境界数量', () => {
      expect(Object.keys(REALM_NAMES).length).toBeGreaterThanOrEqual(20);
    });
  });
});

// ========================================
// 业务逻辑边界测试
// ========================================

describe('业务逻辑边界测试', () => {
  describe('境界突破计算', () => {
    const calculateRealm = (totalQi: number): number => {
      // 简化版：每提升一个境界需要的真气翻倍
      let qiRequired = 1000;
      let level = 0;
      
      while (totalQi >= qiRequired && level < 25) {
        level++;
        qiRequired *= 2;
      }
      
      return level;
    };

    it('0 真气应该是凡人', () => {
      expect(calculateRealm(0)).toBe(0);
    });

    it('1000 真气应该突破到练气', () => {
      expect(calculateRealm(1000)).toBe(1);
    });

    it('高真气应该对应高境界', () => {
      expect(calculateRealm(100000)).toBeGreaterThan(calculateRealm(1000));
    });
  });

  describe('真气加成计算', () => {
    const calculateBonus = (base: number, bonuses: number[]): number => {
      const totalBonus = bonuses.reduce((sum, b) => sum + b, 0);
      return Math.floor(base * (1 + totalBonus));
    };

    it('无加成时应该返回原值', () => {
      expect(calculateBonus(1000, [])).toBe(1000);
    });

    it('有加成时应该增加', () => {
      expect(calculateBonus(1000, [0.1])).toBe(1100);
    });

    it('多个加成应该累加', () => {
      expect(calculateBonus(1000, [0.1, 0.2])).toBe(1300);
    });
  });

  describe('VIP等级计算', () => {
    const getVipLevel = (totalSpend: number): number => {
      if (totalSpend >= 10000) return 5;
      if (totalSpend >= 5000) return 4;
      if (totalSpend >= 2000) return 3;
      if (totalSpend >= 500) return 2;
      if (totalSpend >= 100) return 1;
      return 0;
    };

    it('0 消费应该是 VIP 0', () => {
      expect(getVipLevel(0)).toBe(0);
    });

    it('100 消费应该是 VIP 1', () => {
      expect(getVipLevel(100)).toBe(1);
    });

    it('高消费应该是高 VIP', () => {
      expect(getVipLevel(10000)).toBe(5);
    });
  });

  describe('任务进度计算', () => {
    const calculateProgress = (current: number, required: number): number => {
      if (required === 0) return 100;
      return Math.min(100, Math.floor((current / required) * 100));
    };

    it('0 进度应该是 0%', () => {
      expect(calculateProgress(0, 1000)).toBe(0);
    });

    it('一半进度应该是 50%', () => {
      expect(calculateProgress(500, 1000)).toBe(50);
    });

    it('满进度应该是 100%', () => {
      expect(calculateProgress(1000, 1000)).toBe(100);
    });

    it('超额应该还是 100%', () => {
      expect(calculateProgress(1500, 1000)).toBe(100);
    });
  });
});

// ========================================
// 数据验证测试
// ========================================

describe('数据验证测试', () => {
  describe('用户数据验证', () => {
    const validateUserData = (data: any): { valid: boolean; errors: string[] } => {
      const errors: string[] = [];
      
      if (!data.username || data.username.length < 3) {
        errors.push('用户名至少3个字符');
      }
      
      if (!data.password || data.password.length < 6) {
        errors.push('密码至少6个字符');
      }
      
      if (data.email && !data.email.includes('@')) {
        errors.push('邮箱格式不正确');
      }
      
      return { valid: errors.length === 0, errors };
    };

    it('有效数据应该通过验证', () => {
      const result = validateUserData({
        username: 'testuser',
        password: '123456',
        email: 'test@example.com',
      });
      
      expect(result.valid).toBe(true);
      expect(result.errors.length).toBe(0);
    });

    it('短用户名应该失败', () => {
      const result = validateUserData({
        username: 'ab',
        password: '123456',
      });
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('用户名至少3个字符');
    });

    it('短密码应该失败', () => {
      const result = validateUserData({
        username: 'testuser',
        password: '12345',
      });
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('密码至少6个字符');
    });

    it('无效邮箱应该失败', () => {
      const result = validateUserData({
        username: 'testuser',
        password: '123456',
        email: 'invalid',
      });
      
      expect(result.valid).toBe(false);
    });
  });

  describe('健康数据验证', () => {
    const validateHealthData = (data: any): { valid: boolean; errors: string[] } => {
      const errors: string[] = [];
      
      if (data.steps !== undefined && data.steps < 0) {
        errors.push('步数不能为负');
      }
      
      if (data.running_distance !== undefined && data.running_distance < 0) {
        errors.push('跑步距离不能为负');
      }
      
      if (data.calories !== undefined && data.calories < 0) {
        errors.push('卡路里不能为负');
      }
      
      return { valid: errors.length === 0, errors };
    };

    it('有效健康数据应该通过', () => {
      const result = validateHealthData({
        steps: 5000,
        running_distance: 3,
        calories: 300,
      });
      
      expect(result.valid).toBe(true);
    });

    it('负数应该失败', () => {
      const result = validateHealthData({
        steps: -100,
      });
      
      expect(result.valid).toBe(false);
    });
  });
});

// ========================================
// 排序和分页测试
// ========================================

describe('排序和分页测试', () => {
  describe('数组排序', () => {
    it('应该能升序排序', () => {
      const arr = [3, 1, 2];
      const sorted = arr.sort((a, b) => a - b);
      
      expect(sorted).toEqual([1, 2, 3]);
    });

    it('应该能降序排序', () => {
      const arr = [3, 1, 2];
      const sorted = arr.sort((a, b) => b - a);
      
      expect(sorted).toEqual([3, 2, 1]);
    });

    it('应该能按对象属性排序', () => {
      const users = [
        { name: 'Bob', score: 30 },
        { name: 'Alice', score: 50 },
        { name: 'Charlie', score: 20 },
      ];
      
      const sorted = users.sort((a, b) => b.score - a.score);
      
      expect(sorted[0].name).toBe('Alice');
      expect(sorted[1].name).toBe('Bob');
      expect(sorted[2].name).toBe('Charlie');
    });
  });

  describe('数组分页', () => {
    const paginate = <T>(arr: T[], page: number, limit: number): T[] => {
      const start = (page - 1) * limit;
      const end = start + limit;
      return arr.slice(start, end);
    };

    it('应该能分页', () => {
      const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      
      expect(paginate(arr, 1, 3)).toEqual([1, 2, 3]);
      expect(paginate(arr, 2, 3)).toEqual([4, 5, 6]);
      expect(paginate(arr, 3, 3)).toEqual([7, 8, 9]);
    });

    it('超出范围应该返回空数组', () => {
      const arr = [1, 2, 3];
      
      expect(paginate(arr, 2, 3)).toEqual([]);
    });
  });
});
