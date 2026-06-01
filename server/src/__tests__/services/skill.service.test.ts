import { initTestDatabase, cleanDatabase, createTestUser } from '../helpers/database';
import db from '../../models/database';
import { SkillService } from '../../services/skill.service';

describe('SkillService', () => {
  let service: SkillService;

  beforeAll(async () => {
    await initTestDatabase();
    service = new SkillService();
  });

  afterEach(async () => {
    await cleanDatabase();
  });

  // ===== getSkillShop =====
  describe('getSkillShop', () => {
    it('should return all skills with ownership info', () => {
      const user = createTestUser();
      const skills = service.getSkillShop(user.id);

      expect(skills.length).toBe(8);
      skills.forEach(s => {
        expect(s).toHaveProperty('id');
        expect(s).toHaveProperty('name');
        expect(s).toHaveProperty('owned');
        expect(s).toHaveProperty('level');
        expect(s.owned).toBe(false);
        expect(s.level).toBe(0);
      });
    });

    it('should mark owned skills correctly after learning', () => {
      const user = createTestUser();
      // Give user enough qi and realm for skill-001 (realm 0, price 0)
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-001');

      const skills = service.getSkillShop(user.id);
      const learned = skills.find(s => s.id === 'skill-001');
      const notLearned = skills.find(s => s.id === 'skill-002');

      expect(learned).toBeDefined();
      expect(learned!.owned).toBe(true);
      expect(learned!.level).toBe(1);
      expect(notLearned).toBeDefined();
      expect(notLearned!.owned).toBe(false);
    });
  });

  // ===== getSkillDetail =====
  describe('getSkillDetail', () => {
    it('should return skill with level for owned skill', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-001');

      const detail = service.getSkillDetail('skill-001', user.id);
      expect(detail.id).toBe('skill-001');
      expect(detail.name).toBe('吐纳功');
      expect(detail.owned).toBe(true);
      expect(detail.level).toBe(1);
    });

    it('should return skill with level 0 for unowned skill', () => {
      const user = createTestUser();
      const detail = service.getSkillDetail('skill-001', user.id);

      expect(detail.id).toBe('skill-001');
      expect(detail.owned).toBe(false);
      expect(detail.level).toBe(0);
    });

    it('should throw for non-existent skill', () => {
      const user = createTestUser();
      expect(() => service.getSkillDetail('nonexistent', user.id)).toThrow('功法不存在');
    });
  });

  // ===== learnSkill =====
  describe('learnSkill', () => {
    it('should learn successfully with qi cost', () => {
      const user = createTestUser();
      // skill-005: realm 7, price 1000
      db.run('UPDATE user_cultivation SET realm_level = 7, current_qi = 2000 WHERE user_id = ?', [user.id]);

      const result = service.learnSkill(user.id, 'skill-005');

      expect(result.skill.id).toBe('skill-005');
      expect(result.skill.level).toBe(1);
      expect(result.message).toContain('凌波微步');

      // Qi should be deducted
      const cultivation = db.get('SELECT current_qi FROM user_cultivation WHERE user_id = ?', [user.id]) as { current_qi: number };
      expect(cultivation.current_qi).toBe(1000);
    });

    it('should learn free skill without deducting qi', () => {
      const user = createTestUser();
      // skill-001: realm 0, price 0
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 500 WHERE user_id = ?', [user.id]);

      const result = service.learnSkill(user.id, 'skill-001');

      expect(result.skill.id).toBe('skill-001');
      const cultivation = db.get('SELECT current_qi FROM user_cultivation WHERE user_id = ?', [user.id]) as { current_qi: number };
      expect(cultivation.current_qi).toBe(500);
    });

    it('should prevent duplicate learning', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-001');
      expect(() => service.learnSkill(user.id, 'skill-001')).toThrow('您已学习该功法');
    });

    it('should check realm requirement', () => {
      const user = createTestUser();
      // skill-002 requires realm 7, user at realm 1
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      expect(() => service.learnSkill(user.id, 'skill-002')).toThrow(/需要达到/);
    });

    it('should check VIP requirement for vip-only skills', () => {
      const user = createTestUser();
      // skill-004: realm 13, vip only
      db.run('UPDATE user_cultivation SET realm_level = 13, current_qi = 5000 WHERE user_id = ?', [user.id]);

      expect(() => service.learnSkill(user.id, 'skill-004')).toThrow('该功法仅限 VIP 用户学习');
    });

    it('should check qi sufficiency', () => {
      const user = createTestUser();
      // skill-005: realm 7, price 1000, user has only 500 qi
      db.run('UPDATE user_cultivation SET realm_level = 7, current_qi = 500 WHERE user_id = ?', [user.id]);

      expect(() => service.learnSkill(user.id, 'skill-005')).toThrow(/真气不足/);
    });

    it('should throw for non-existent skill', () => {
      const user = createTestUser();
      expect(() => service.learnSkill(user.id, 'nonexistent')).toThrow('功法不存在');
    });
  });

  // ===== upgradeSkill =====
  describe('upgradeSkill', () => {
    it('should upgrade with scaling cost', () => {
      const user = createTestUser();
      // skill-001: price 0, realm 0
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-001');
      const result = service.upgradeSkill(user.id, 'skill-001');

      expect(result.skill.level).toBe(2);
      expect(result.message).toContain('2 级');
    });

    it('should deduct scaled qi cost on upgrade', () => {
      const user = createTestUser();
      // skill-005: price 1000, realm 7
      db.run('UPDATE user_cultivation SET realm_level = 7, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-005');

      // Upgrade cost at level 1: floor(1000 * 1 * 0.5) = 500
      const beforeQi = (db.get('SELECT current_qi FROM user_cultivation WHERE user_id = ?', [user.id]) as { current_qi: number }).current_qi;
      service.upgradeSkill(user.id, 'skill-005');
      const afterQi = (db.get('SELECT current_qi FROM user_cultivation WHERE user_id = ?', [user.id]) as { current_qi: number }).current_qi;

      expect(beforeQi - afterQi).toBe(500);
    });

    it('should fail when skill not learned', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      expect(() => service.upgradeSkill(user.id, 'skill-001')).toThrow('您尚未学习该功法');
    });

    it('should fail when qi is insufficient', () => {
      const user = createTestUser();
      // skill-008: price 500, realm 7
      db.run('UPDATE user_cultivation SET realm_level = 7, current_qi = 600 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-008');
      // After learning (cost 500), qi = 100
      // Upgrade cost at level 1: floor(500 * 1 * 0.5) = 250, but only 100 qi
      expect(() => service.upgradeSkill(user.id, 'skill-008')).toThrow(/真气不足/);
    });

    it('should throw for non-existent skill', () => {
      const user = createTestUser();
      expect(() => service.upgradeSkill(user.id, 'nonexistent')).toThrow('功法不存在');
    });
  });

  // ===== getQiBonuses =====
  describe('getQiBonuses', () => {
    it('should return empty object when no skills learned', () => {
      const user = createTestUser();
      const bonuses = service.getQiBonuses(user.id);

      expect(bonuses).toEqual({});
    });

    it('should return correct bonus for specific effect type', () => {
      const user = createTestUser();
      // skill-001: qi_bonus, steps, effect_value 0.1
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-001');

      const bonuses = service.getQiBonuses(user.id);
      expect(bonuses.steps).toBeCloseTo(0.1, 5);
    });

    it('should return correct bonus for all-type skill', () => {
      const user = createTestUser();
      // skill-004 is vip only and realm 13; use a different approach
      // Insert a user_vip for this user so they can learn vip-only skills
      const { v4: uuidv4 } = require('uuid');
      const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      db.run(
        'INSERT INTO user_vip (id, user_id, level, expire_at, auto_renew, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [uuidv4(), user.id, 2, futureDate, 0, new Date().toISOString(), new Date().toISOString()]
      );
      db.run('UPDATE user_cultivation SET realm_level = 13, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-004');

      const bonuses = service.getQiBonuses(user.id);
      // skill-004: qi_bonus, all, effect_value 0.25, level 1
      // Should add 0.25 to all types
      expect(bonuses.steps).toBeCloseTo(0.25, 5);
      expect(bonuses.running).toBeCloseTo(0.25, 5);
      expect(bonuses.cycling).toBeCloseTo(0.25, 5);
      expect(bonuses.exercise).toBeCloseTo(0.25, 5);
      expect(bonuses.calories).toBeCloseTo(0.25, 5);
      expect(bonuses.sleep).toBeCloseTo(0.25, 5);
    });

    it('should accumulate bonuses from multiple skills', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET realm_level = 7, current_qi = 5000 WHERE user_id = ?', [user.id]);

      // skill-001: steps, 0.1
      service.learnSkill(user.id, 'skill-001');
      // skill-006: sleep, 0.5
      service.learnSkill(user.id, 'skill-006');

      const bonuses = service.getQiBonuses(user.id);
      expect(bonuses.steps).toBeCloseTo(0.1, 5);
      expect(bonuses.sleep).toBeCloseTo(0.5, 5);
    });

    it('should scale with skill level', () => {
      const user = createTestUser();
      // skill-001: price 0, so upgrade cost is 0
      db.run('UPDATE user_cultivation SET realm_level = 1, current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.learnSkill(user.id, 'skill-001');
      service.upgradeSkill(user.id, 'skill-001');
      service.upgradeSkill(user.id, 'skill-001');

      const bonuses = service.getQiBonuses(user.id);
      // level 3 * effect_value 0.1 = 0.3
      expect(bonuses.steps).toBeCloseTo(0.3, 5);
    });
  });
});
