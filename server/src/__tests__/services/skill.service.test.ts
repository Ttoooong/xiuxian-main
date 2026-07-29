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
    it('should return all skills with ownership info', async () => {
      const user = await createTestUser();
      const skills = await service.getSkillShop(user.id);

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

    it('should mark owned skills correctly after learning', async () => {
      const user = await createTestUser();
      // Give user enough qi and realm for skill-001 (realm 0, price 0)
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-001');

      const skills = await service.getSkillShop(user.id);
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
    it('should return skill with level for owned skill', async () => {
      const user = await createTestUser();
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-001');

      const detail = await service.getSkillDetail('skill-001', user.id);
      expect(detail.id).toBe('skill-001');
      expect(detail.name).toBe('吐纳功');
      expect(detail.owned).toBe(true);
      expect(detail.level).toBe(1);
    });

    it('should return skill with level 0 for unowned skill', async () => {
      const user = await createTestUser();
      const detail = await service.getSkillDetail('skill-001', user.id);

      expect(detail.id).toBe('skill-001');
      expect(detail.owned).toBe(false);
      expect(detail.level).toBe(0);
    });

    it('should throw for non-existent skill', async () => {
      const user = await createTestUser();
      await expect(service.getSkillDetail('nonexistent', user.id)).rejects.toThrow('功法不存在');
    });
  });

  // ===== learnSkill =====
  describe('learnSkill', () => {
    it('should learn successfully with qi cost', async () => {
      const user = await createTestUser();
      // skill-005: realm 7, price 1000
      await db.run('UPDATE user_cultivation SET realm_level = 7, copper = 2000 WHERE user_id = ?', [user.id]);

      const result = await service.learnSkill(user.id, 'skill-005');

      expect(result.skill.id).toBe('skill-005');
      expect(result.skill.level).toBe(1);
      expect(result.message).toContain('凌波微步');

      // Qi should be deducted
      const cultivation = await db.get('SELECT copper FROM user_cultivation WHERE user_id = ?', [user.id]) as { copper: number };
      expect(cultivation.copper).toBe(1000);
    });

    it('should learn free skill without deducting qi', async () => {
      const user = await createTestUser();
      // skill-001: realm 0, price 0
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 500 WHERE user_id = ?', [user.id]);

      const result = await service.learnSkill(user.id, 'skill-001');

      expect(result.skill.id).toBe('skill-001');
      const cultivation = await db.get('SELECT copper FROM user_cultivation WHERE user_id = ?', [user.id]) as { copper: number };
      expect(cultivation.copper).toBe(500);
    });

    it('should prevent duplicate learning', async () => {
      const user = await createTestUser();
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-001');
      await expect(service.learnSkill(user.id, 'skill-001')).rejects.toThrow('您已学习该功法');
    });

    it('should check realm requirement', async () => {
      const user = await createTestUser();
      // skill-002 requires realm 7, user at realm 1
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await expect(service.learnSkill(user.id, 'skill-002')).rejects.toThrow(/需要达到/);
    });

    it('should check VIP requirement for vip-only skills', async () => {
      const user = await createTestUser();
      // skill-004: realm 13, vip only
      await db.run('UPDATE user_cultivation SET realm_level = 13, copper = 5000 WHERE user_id = ?', [user.id]);

      await expect(service.learnSkill(user.id, 'skill-004')).rejects.toThrow('该功法仅限 VIP 用户学习');
    });

    it('should check qi sufficiency', async () => {
      const user = await createTestUser();
      // skill-005: realm 7, price 1000, user has only 500 qi
      await db.run('UPDATE user_cultivation SET realm_level = 7, copper = 500 WHERE user_id = ?', [user.id]);

      await expect(service.learnSkill(user.id, 'skill-005')).rejects.toThrow(/铜钱不足/);
    });

    it('should throw for non-existent skill', async () => {
      const user = await createTestUser();
      await expect(service.learnSkill(user.id, 'nonexistent')).rejects.toThrow('功法不存在');
    });
  });

  // ===== upgradeSkill =====
  describe('upgradeSkill', () => {
    it('should upgrade with scaling cost', async () => {
      const user = await createTestUser();
      // skill-001: price 0, realm 0
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-001');
      const result = await service.upgradeSkill(user.id, 'skill-001');

      expect(result.skill.level).toBe(2);
      expect(result.message).toContain('2 级');
    });

    it('should deduct scaled qi cost on upgrade', async () => {
      const user = await createTestUser();
      // skill-005: price 1000, realm 7
      await db.run('UPDATE user_cultivation SET realm_level = 7, copper = 5000 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-005');

      // Upgrade cost at level 1: floor(1000 * 1 * 0.5) = 500
      const beforeCopper = (await db.get('SELECT copper FROM user_cultivation WHERE user_id = ?', [user.id]) as { copper: number }).copper;
      await service.upgradeSkill(user.id, 'skill-005');
      const afterCopper = (await db.get('SELECT copper FROM user_cultivation WHERE user_id = ?', [user.id]) as { copper: number }).copper;

      expect(beforeCopper - afterCopper).toBe(500);
    });

    it('should fail when skill not learned', async () => {
      const user = await createTestUser();
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await expect(service.upgradeSkill(user.id, 'skill-001')).rejects.toThrow('您尚未学习该功法');
    });

    it('should fail when qi is insufficient', async () => {
      const user = await createTestUser();
      // skill-008: price 500, realm 7
      await db.run('UPDATE user_cultivation SET realm_level = 7, copper = 600 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-008');
      // After learning (cost 500), qi = 100
      // Upgrade cost at level 1: floor(500 * 1 * 0.5) = 250, but only 100 qi
      await expect(service.upgradeSkill(user.id, 'skill-008')).rejects.toThrow(/铜钱不足/);
    });

    it('should throw for non-existent skill', async () => {
      const user = await createTestUser();
      await expect(service.upgradeSkill(user.id, 'nonexistent')).rejects.toThrow('功法不存在');
    });
  });

  // ===== getQiBonuses =====
  describe('getQiBonuses', () => {
    it('should return empty object when no skills learned', async () => {
      const user = await createTestUser();
      const bonuses = await service.getQiBonuses(user.id);

      expect(bonuses).toEqual({});
    });

    it('should return correct bonus for specific effect type', async () => {
      const user = await createTestUser();
      // skill-001: qi_bonus, steps, effect_value 0.1
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-001');

      const bonuses = await service.getQiBonuses(user.id);
      expect(bonuses.steps).toBeCloseTo(0.1, 5);
    });

    it('should return correct bonus for all-type skill', async () => {
      const user = await createTestUser();
      // skill-004 is vip only and realm 13; use a different approach
      // Insert a user_vip for this user so they can learn vip-only skills
      const { v4: uuidv4 } = require('uuid');
      const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      await db.run(
        'INSERT INTO user_vip (id, user_id, level, expire_at, auto_renew, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [uuidv4(), user.id, 2, futureDate, 0, new Date().toISOString(), new Date().toISOString()]
      );
      await db.run('UPDATE user_cultivation SET realm_level = 13, gold = 5 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-004');

      const bonuses = await service.getQiBonuses(user.id);
      // skill-004: qi_bonus, all, effect_value 0.25, level 1
      // Should add 0.25 to all types
      expect(bonuses.steps).toBeCloseTo(0.25, 5);
      expect(bonuses.running).toBeCloseTo(0.25, 5);
      expect(bonuses.cycling).toBeCloseTo(0.25, 5);
      expect(bonuses.exercise).toBeCloseTo(0.25, 5);
      expect(bonuses.calories).toBeCloseTo(0.25, 5);
      expect(bonuses.sleep).toBeCloseTo(0.25, 5);
    });

    it('should accumulate bonuses from multiple skills', async () => {
      const user = await createTestUser();
      await db.run('UPDATE user_cultivation SET realm_level = 7, copper = 5000 WHERE user_id = ?', [user.id]);

      // skill-001: steps, 0.1
      await service.learnSkill(user.id, 'skill-001');
      // skill-006: sleep, 0.5
      await service.learnSkill(user.id, 'skill-006');

      const bonuses = await service.getQiBonuses(user.id);
      expect(bonuses.steps).toBeCloseTo(0.1, 5);
      expect(bonuses.sleep).toBeCloseTo(0.5, 5);
    });

    it('should scale with skill level', async () => {
      const user = await createTestUser();
      // skill-001: price 0, so upgrade cost is 0
      await db.run('UPDATE user_cultivation SET realm_level = 1, copper = 5000 WHERE user_id = ?', [user.id]);

      await service.learnSkill(user.id, 'skill-001');
      await service.upgradeSkill(user.id, 'skill-001');
      await service.upgradeSkill(user.id, 'skill-001');

      const bonuses = await service.getQiBonuses(user.id);
      // level 3 * effect_value 0.1 = 0.3
      expect(bonuses.steps).toBeCloseTo(0.3, 5);
    });
  });
});