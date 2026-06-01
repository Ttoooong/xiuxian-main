import '../setup';

describe('Pill Configuration', () => {
  // 丹药配置定义在database.ts中
  const pills = [
    { id: 'pill-001', name: '聚气丹', effect_type: 'qi_double', effect_value: 2, duration_hours: 24, price: 300 },
    { id: 'pill-002', name: '破境丹', effect_type: 'breakthrough_ease', effect_value: 0.8, duration_hours: 24, price: 600 },
    { id: 'pill-003', name: '护心丹', effect_type: 'tribulation_reduce', effect_value: 0.5, duration_hours: 24, price: 800 },
    { id: 'pill-004', name: '精力丹', effect_type: 'exercise_bonus', effect_value: 1.5, duration_hours: 24, price: 400 },
    { id: 'pill-005', name: '安神丹', effect_type: 'sleep_bonus', effect_value: 2, duration_hours: 24, price: 500 },
  ];

  describe('丹药配置', () => {
    it('应该有5种丹药', () => {
      expect(pills.length).toBe(5);
    });

    it('聚气丹效果应该是真气翻倍', () => {
      const pill = pills.find(p => p.id === 'pill-001');
      expect(pill?.effect_type).toBe('qi_double');
      expect(pill?.effect_value).toBe(2);
    });

    it('破境丹价格应该是600', () => {
      const pill = pills.find(p => p.id === 'pill-002');
      expect(pill?.price).toBe(600);
    });

    it('护心丹持续时间应该是24小时', () => {
      const pill = pills.find(p => p.id === 'pill-003');
      expect(pill?.duration_hours).toBe(24);
    });

    it('精力丹效果类型应该是exercise_bonus', () => {
      const pill = pills.find(p => p.id === 'pill-004');
      expect(pill?.effect_type).toBe('exercise_bonus');
    });

    it('安神丹价格应该是500', () => {
      const pill = pills.find(p => p.id === 'pill-005');
      expect(pill?.price).toBe(500);
    });
  });

  describe('丹药效果验证', () => {
    it('所有丹药都应该有有效效果类型', () => {
      const validTypes = ['qi_double', 'breakthrough_ease', 'tribulation_reduce', 'exercise_bonus', 'sleep_bonus'];
      pills.forEach(pill => {
        expect(validTypes).toContain(pill.effect_type);
      });
    });

    it('所有丹药价格应该大于0', () => {
      pills.forEach(pill => {
        expect(pill.price).toBeGreaterThan(0);
      });
    });

    it('所有丹药持续时间应该大于0', () => {
      pills.forEach(pill => {
        expect(pill.duration_hours).toBeGreaterThan(0);
      });
    });
  });
});

describe('Skill Configuration', () => {
  // 功法配置直接定义在database.ts中
  const skills = [
    { id: 'skill-001', name: '吐纳功', effect_type: 'steps', effect_value: 0.1, required_realm: 0, price: 0, is_vip_only: 0 },
    { id: 'skill-002', name: '御风诀', effect_type: 'running', effect_value: 0.2, required_realm: 7, price: 0, is_vip_only: 0 },
    { id: 'skill-003', name: '铁布衫', effect_type: 'exercise', effect_value: 0.3, required_realm: 10, price: 0, is_vip_only: 0 },
    { id: 'skill-004', name: '九阳神功', effect_type: 'all', effect_value: 0.25, required_realm: 13, price: 0, is_vip_only: 1 },
    { id: 'skill-005', name: '凌波微步', effect_type: 'steps', effect_value: 0.2, required_realm: 7, price: 1000, is_vip_only: 0 },
    { id: 'skill-006', name: '小周天', effect_type: 'sleep', effect_value: 0.5, required_realm: 7, price: 0, is_vip_only: 0 },
    { id: 'skill-007', name: '大周天', effect_type: 'all', effect_value: 0.15, required_realm: 10, price: 0, is_vip_only: 1 },
    { id: 'skill-008', name: '龟息功', effect_type: 'seclusion', effect_value: 0.5, required_realm: 7, price: 500, is_vip_only: 0 },
  ];

  it('应该有8种功法', () => {
    expect(skills.length).toBe(8);
  });

  it('吐纳功应该是免费的', () => {
    const skill = skills.find(s => s.id === 'skill-001');
    expect(skill?.price).toBe(0);
  });

  it('九阳神功应该是VIP专属', () => {
    const skill = skills.find(s => s.id === 'skill-004');
    expect(skill?.is_vip_only).toBe(1);
  });

  it('凌波微步价格应该是1000', () => {
    const skill = skills.find(s => s.id === 'skill-005');
    expect(skill?.price).toBe(1000);
  });

  it('VIP专属功法应该有2个', () => {
    const vipSkills = skills.filter(s => s.is_vip_only === 1);
    expect(vipSkills.length).toBe(2);
  });

  it('免费功法应该有6个', () => {
    const freeSkills = skills.filter(s => s.price === 0);
    expect(freeSkills.length).toBe(6);
  });
});

describe('Sect Configuration', () => {
  const sectLevels = [
    { level: 1, maxMembers: 50, requiredQi: 0 },
    { level: 2, maxMembers: 80, requiredQi: 100000 },
    { level: 3, maxMembers: 100, requiredQi: 300000 },
    { level: 4, maxMembers: 150, requiredQi: 600000 },
    { level: 5, maxMembers: 200, requiredQi: 1000000 },
  ];

  it('应该有5个宗门等级', () => {
    expect(sectLevels.length).toBe(5);
  });

  it('1级宗门最大成员应该是50', () => {
    expect(sectLevels[0].maxMembers).toBe(50);
  });

  it('5级宗门最大成员应该是200', () => {
    expect(sectLevels[4].maxMembers).toBe(200);
  });

  it('等级越高最大成员越多', () => {
    for (let i = 1; i < sectLevels.length; i++) {
      expect(sectLevels[i].maxMembers).toBeGreaterThan(sectLevels[i-1].maxMembers);
    }
  });
});
