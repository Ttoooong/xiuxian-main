import { initTestDatabase, cleanDatabase, createTestUser } from '../helpers/database';
import db from '../../models/database';
import { PillService } from '../../services/pill.service';

describe('PillService', () => {
  let service: PillService;

  beforeAll(async () => {
    await initTestDatabase();
    service = new PillService();
  });

  afterEach(async () => {
    await cleanDatabase();
  });

  // ===== getPillShop =====
  describe('getPillShop', () => {
    it('should return all pills', () => {
      const pills = service.getPillShop();

      expect(pills.length).toBe(5);
      pills.forEach(p => {
        expect(p).toHaveProperty('id');
        expect(p).toHaveProperty('name');
        expect(p).toHaveProperty('effect_type');
        expect(p).toHaveProperty('effect_value');
        expect(p).toHaveProperty('price');
        expect(p).toHaveProperty('duration_hours');
      });
    });

    it('should include pill details', () => {
      const pills = service.getPillShop();
      const pill = pills.find(p => p.id === 'pill-001');

      expect(pill).toBeDefined();
      expect(pill!.name).toBe('聚气丹');
      expect(pill!.effect_type).toBe('qi_double');
      expect(pill!.effect_value).toBe(2);
      expect(pill!.price).toBe(300);
    });
  });

  // ===== getPillDetail =====
  describe('getPillDetail', () => {
    it('should return pill info', () => {
      const pill = service.getPillDetail('pill-001');

      expect(pill.id).toBe('pill-001');
      expect(pill.name).toBe('聚气丹');
      expect(pill.effect_type).toBe('qi_double');
      expect(pill.effect_value).toBe(2);
      expect(pill.duration_hours).toBe(24);
      expect(pill.price).toBe(300);
    });

    it('should throw for non-existent pill', () => {
      expect(() => service.getPillDetail('nonexistent')).toThrow('丹药不存在');
    });
  });

  // ===== buyPill =====
  describe('buyPill', () => {
    it('should add to inventory with qi cost', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 1000 WHERE user_id = ?', [user.id]);

      const result = service.buyPill(user.id, 'pill-001', 1);

      expect(result.pill.id).toBe('pill-001');
      expect(result.quantity).toBe(1);
      expect(result.message).toContain('聚气丹');

      // Qi should be deducted
      const cultivation = db.get('SELECT current_qi FROM user_cultivation WHERE user_id = ?', [user.id]) as { current_qi: number };
      expect(cultivation.current_qi).toBe(700); // 1000 - 300

      // Inventory should have the pill
      const quantity = db.get('SELECT quantity FROM user_pills WHERE user_id = ? AND pill_id = ?', [user.id, 'pill-001']) as { quantity: number };
      expect(quantity.quantity).toBe(1);
    });

    it('should accumulate quantity when buying same pill', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 2000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 1);
      service.buyPill(user.id, 'pill-001', 2);

      const quantity = db.get('SELECT quantity FROM user_pills WHERE user_id = ? AND pill_id = ?', [user.id, 'pill-001']) as { quantity: number };
      expect(quantity.quantity).toBe(3);
    });

    it('should prevent buying when qi insufficient', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 100 WHERE user_id = ?', [user.id]);

      expect(() => service.buyPill(user.id, 'pill-001', 1)).toThrow(/真气不足/);
    });

    it('should handle buying multiple quantity', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 3000 WHERE user_id = ?', [user.id]);

      const result = service.buyPill(user.id, 'pill-001', 3);

      expect(result.quantity).toBe(3);
      const cultivation = db.get('SELECT current_qi FROM user_cultivation WHERE user_id = ?', [user.id]) as { current_qi: number };
      expect(cultivation.current_qi).toBe(2100); // 3000 - 300*3
    });

    it('should throw for non-existent pill', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 1000 WHERE user_id = ?', [user.id]);

      expect(() => service.buyPill(user.id, 'nonexistent', 1)).toThrow('丹药不存在');
    });
  });

  // ===== usePill =====
  describe('usePill', () => {
    it('should consume from inventory and create effect', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 1000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 1);
      const result = service.usePill(user.id, 'pill-001');

      expect(result.effect.pill_id).toBe('pill-001');
      expect(result.effect.effect_type).toBe('qi_double');
      expect(result.effect.effect_value).toBe(2);
      expect(result.pill.name).toBe('聚气丹');
      expect(result.message).toContain('聚气丹');

      // Quantity should be 0
      const quantity = db.get('SELECT quantity FROM user_pills WHERE user_id = ? AND pill_id = ?', [user.id, 'pill-001']) as { quantity: number };
      expect(quantity.quantity).toBe(0);
    });

    it('should prevent use when none in inventory', () => {
      const user = createTestUser();

      expect(() => service.usePill(user.id, 'pill-001')).toThrow('您没有该丹药');
    });

    it('should throw for non-existent pill', () => {
      const user = createTestUser();

      expect(() => service.usePill(user.id, 'nonexistent')).toThrow('丹药不存在');
    });
  });

  // ===== getActiveEffects =====
  describe('getActiveEffects', () => {
    it('should return unexpired effects', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 2000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 1);
      service.usePill(user.id, 'pill-001');

      const effects = service.getActiveEffects(user.id);

      expect(effects.length).toBe(1);
      expect(effects[0].pill_id).toBe('pill-001');
      expect(effects[0].pill_name).toBe('聚气丹');
      expect(effects[0].effect_type).toBe('qi_double');
      expect(effects[0].remaining_hours).toBeGreaterThan(0);
    });

    it('should return empty array when no effects', () => {
      const user = createTestUser();
      const effects = service.getActiveEffects(user.id);

      expect(effects).toEqual([]);
    });

    it('should return multiple effects from different pills', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 1);
      service.buyPill(user.id, 'pill-004', 1);
      service.usePill(user.id, 'pill-001');
      service.usePill(user.id, 'pill-004');

      const effects = service.getActiveEffects(user.id);

      expect(effects.length).toBe(2);
      const types = effects.map(e => e.effect_type).sort();
      expect(types).toEqual(['exercise_bonus', 'qi_double']);
    });

    it('should not include expired effects', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 1000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 1);
      service.usePill(user.id, 'pill-001');

      // Manually expire the effect
      const pastDate = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      db.run('UPDATE pill_effects SET expires_at = ? WHERE user_id = ?', [pastDate, user.id]);

      const effects = service.getActiveEffects(user.id);
      expect(effects.length).toBe(0);
    });
  });

  // ===== getEffectBonus =====
  describe('getEffectBonus', () => {
    it('should return 0 when no effects', () => {
      const user = createTestUser();
      const bonus = service.getEffectBonus(user.id, 'qi_double');

      expect(bonus).toBe(0);
    });

    it('should calculate total bonus from effects', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 2000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 1);
      service.usePill(user.id, 'pill-001');

      const bonus = service.getEffectBonus(user.id, 'qi_double');
      expect(bonus).toBe(2);
    });

    it('should sum multiple effects of same type', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 5000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 2);
      service.usePill(user.id, 'pill-001');
      service.usePill(user.id, 'pill-001');

      const bonus = service.getEffectBonus(user.id, 'qi_double');
      expect(bonus).toBe(4); // 2 + 2
    });

    it('should return 0 for unrelated effect type', () => {
      const user = createTestUser();
      db.run('UPDATE user_cultivation SET current_qi = 2000 WHERE user_id = ?', [user.id]);

      service.buyPill(user.id, 'pill-001', 1);
      service.usePill(user.id, 'pill-001');

      const bonus = service.getEffectBonus(user.id, 'exercise_bonus');
      expect(bonus).toBe(0);
    });
  });
});
