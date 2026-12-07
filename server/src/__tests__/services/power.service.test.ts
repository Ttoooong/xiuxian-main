import '../setup';
import { powerService } from '../../services/power.service';
import { contentRepository } from '../../models/content.repository';

// 战力是纯计算，mock 掉仓储层
jest.mock('../../models/content.repository', () => ({
  contentRepository: {
    findSectById: jest.fn(),
    findSkillById: jest.fn(),
  },
}));

const mockedRepo = contentRepository as jest.Mocked<typeof contentRepository>;

describe('PowerService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('基础属性', () => {
    it('境界越高基础战力越高', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue(null);

      const low = await powerService.compute(0, null, []);
      const high = await powerService.compute(5, null, []);

      expect(high.power).toBeGreaterThan(low.power);
      expect(high.attack).toBeGreaterThan(low.attack);
      expect(high.hp).toBeGreaterThan(low.hp);
    });

    it('超出境界表上限时按最高阶计算', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue(null);

      const max = await powerService.compute(10, null, []);
      const overflow = await powerService.compute(99, null, []);

      expect(overflow.power).toBe(max.power);
    });
  });

  describe('门派加成', () => {
    it('门派应提升攻击与防御', async () => {
      mockedRepo.findSkillById.mockResolvedValue(null);
      mockedRepo.findSectById.mockResolvedValue({
        id: 'shaolin',
        name: '少林派',
        name_en: null,
        description: null,
        description_en: null,
        emblem: null,
        faction_type: 'orthodox',
        base_attack: 18,
        base_defense: 26,
        base_qi_rate: 12,
        recruit_cost: 200,
        required_realm: 0,
        max_members: 120,
        skill_ids: null,
        sort_order: 0,
      });

      const bare = await powerService.compute(3, null, []);
      const withSect = await powerService.compute(3, 'shaolin', []);

      expect(withSect.attack).toBe(bare.attack + 18);
      expect(withSect.defense).toBe(bare.defense + 26);
      expect(withSect.qiRate).toBe(bare.qiRate + 12);
      expect(withSect.power).toBeGreaterThan(bare.power);
    });
  });

  describe('武学加成', () => {
    it('应按等级表生效而不是 effect_value', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue({
        id: 'skill_test',
        name: '测试武功',
        name_en: null,
        description: null,
        description_en: null,
        type: 'external',
        effect_type: 'attack',
        effect_value: 10,
        level_cost: 100,
        max_level: 10,
        required_realm: 0,
        required_sect: null,
        rarity: 'common',
        icon_path: null,
        skill_json: JSON.stringify({ '1': { attack: 10 }, '2': { attack: 20 }, '3': { attack: 40 } }),
        is_vip_only: 0,
        sort_order: 0,
      });

      const level1 = await powerService.compute(0, null, [{ skill_id: 'skill_test', level: 1 }]);
      const level3 = await powerService.compute(0, null, [{ skill_id: 'skill_test', level: 3 }]);

      expect(level1.attack).toBe(10 + 10); // 基础 10 + 等级表 10
      expect(level3.attack).toBe(10 + 40); // 基础 10 + 等级表 40
    });

    it('skill_json 损坏时应回退到 effect_value', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue({
        id: 'skill_broken',
        name: '损坏数据',
        name_en: null,
        description: null,
        description_en: null,
        type: 'external',
        effect_type: 'attack',
        effect_value: 33,
        level_cost: 100,
        max_level: 10,
        required_realm: 0,
        required_sect: null,
        rarity: 'common',
        icon_path: null,
        skill_json: '{invalid json',
        is_vip_only: 0,
        sort_order: 0,
      });

      const result = await powerService.compute(0, null, [{ skill_id: 'skill_broken', level: 5 }]);
      expect(result.attack).toBe(10 + 33);
    });

    it('找不到的武学应被忽略而不是报错', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue(null);

      const result = await powerService.compute(0, null, [{ skill_id: 'missing', level: 3 }]);
      expect(result.attack).toBe(10);
    });
  });

  describe('派生值语义', () => {
    it('战力是派生值 —— 同样的输入必须得到同样的输出', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue({
        id: 'skill_derived',
        name: '派生测试',
        name_en: null,
        description: null,
        description_en: null,
        type: 'external',
        effect_type: 'attack',
        effect_value: 20,
        level_cost: 100,
        max_level: 10,
        required_realm: 0,
        required_sect: null,
        rarity: 'common',
        icon_path: null,
        skill_json: null,
        is_vip_only: 0,
        sort_order: 0,
      });

      const skills = [{ skill_id: 'skill_derived', level: 2 }];
      const first = await powerService.compute(4, null, skills);
      const second = await powerService.compute(4, null, skills);

      // 重算不应导致数值累加
      expect(second.power).toBe(first.power);
      expect(second.attack).toBe(first.attack);
    });

    it('武学等级降低后战力应同步下降', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue({
        id: 'skill_scale',
        name: '缩放测试',
        name_en: null,
        description: null,
        description_en: null,
        type: 'external',
        effect_type: 'attack',
        effect_value: 10,
        level_cost: 100,
        max_level: 10,
        required_realm: 0,
        required_sect: null,
        rarity: 'common',
        icon_path: null,
        skill_json: JSON.stringify({ '1': { attack: 10 }, '5': { attack: 50 } }),
        is_vip_only: 0,
        sort_order: 0,
      });

      const high = await powerService.compute(0, null, [{ skill_id: 'skill_scale', level: 5 }]);
      const low = await powerService.compute(0, null, [{ skill_id: 'skill_scale', level: 1 }]);

      expect(low.power).toBeLessThan(high.power);
    });
  });

  describe('贡献明细', () => {
    it('应记录每个加成来源', async () => {
      mockedRepo.findSectById.mockResolvedValue(null);
      mockedRepo.findSkillById.mockResolvedValue({
        id: 'skill_trace',
        name: '太极剑',
        name_en: null,
        description: null,
        description_en: null,
        type: 'external',
        effect_type: 'attack',
        effect_value: 20,
        level_cost: 100,
        max_level: 10,
        required_realm: 0,
        required_sect: null,
        rarity: 'rare',
        icon_path: null,
        skill_json: null,
        is_vip_only: 0,
        sort_order: 0,
      });

      const result = await powerService.compute(0, null, [{ skill_id: 'skill_trace', level: 1 }]);
      expect(result.contributions).toHaveLength(1);
      expect(result.contributions[0].source).toBe('太极剑');
      expect(result.contributions[0].effectType).toBe('attack');
    });
  });
});
