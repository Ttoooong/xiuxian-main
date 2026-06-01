import { initTestDatabase, cleanDatabase, createTestUser } from '../helpers/database';
import db from '../../models/database';
import { HeavenTrialService } from '../../services/heaven_trial.service';

describe('HeavenTrialService', () => {
  beforeAll(async () => {
    await initTestDatabase();
  });

  afterEach(async () => {
    await cleanDatabase();
  });

  // ===== initHeavenTrials =====
  describe('initHeavenTrials', () => {
    it('should create trial types from config', () => {
      HeavenTrialService.initHeavenTrials();

      const types = HeavenTrialService.getAllTrialTypes();
      expect(types.length).toBeGreaterThan(0);
      expect(types.length).toBe(10);
    });

    it('should not duplicate trial types on repeated init', () => {
      HeavenTrialService.initHeavenTrials();
      HeavenTrialService.initHeavenTrials();

      const types = HeavenTrialService.getAllTrialTypes();
      expect(types.length).toBe(10);
    });

    it('should include required fields in trial types', () => {
      HeavenTrialService.initHeavenTrials();

      const types = HeavenTrialService.getAllTrialTypes();
      const first = types[0];

      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('name');
      expect(first).toHaveProperty('description');
      expect(first).toHaveProperty('type');
      expect(first).toHaveProperty('difficulty');
      expect(first).toHaveProperty('realm_required');
      expect(first).toHaveProperty('base_reward_stones');
      expect(first).toHaveProperty('base_reward_qi');
      expect(first).toHaveProperty('success_rate_base');
      expect(first).toHaveProperty('danger_level');
    });

    it('should include a special trial', () => {
      HeavenTrialService.initHeavenTrials();

      const types = HeavenTrialService.getAllTrialTypes();
      const special = types.filter(t => t.is_special === 1);
      expect(special.length).toBe(1);
      expect(special[0].name).toBe('仙尊传承');
    });
  });

  // ===== createTrial =====
  describe('createTrial', () => {
    let userId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
    });

    it('should create a new trial for user', () => {
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);

      expect(trial).not.toBeNull();
      expect(trial!.user_id).toBe(userId);
      expect(trial!.trial_type_id).toBe('trial-qi-1');
      expect(trial!.trial_name).toBe('灵气化形劫');
      expect(trial!.status).toBe('pending');
      expect(trial!.current_round).toBe(0);
      expect(trial!.current_hp).toBe(trial!.max_hp);
    });

    it('should set rounds based on difficulty', () => {
      const easyTrial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      expect(easyTrial!.total_rounds).toBe(3);

      const normalTrial = HeavenTrialService.createTrial(userId, 'trial-qi-3', 3);
      expect(normalTrial!.total_rounds).toBe(4);
    });

    it('should set HP based on difficulty', () => {
      const easyTrial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      expect(easyTrial!.max_hp).toBe(100);

      const hardTrial = HeavenTrialService.createTrial(userId, 'trial-foundation-2', 5);
      expect(hardTrial!.max_hp).toBe(150);
    });

    it('should return null for non-existent trial type', () => {
      const trial = HeavenTrialService.createTrial(userId, 'nonexistent-id', 1);
      expect(trial).toBeNull();
    });

    it('should set realm_before and realm_after correctly', () => {
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 3);
      expect(trial!.realm_before).toBe(3);
      expect(trial!.realm_after).toBe(4);
    });
  });

  // ===== startTrial =====
  describe('startTrial', () => {
    let userId: string;
    let trialId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      trialId = trial!.id;
    });

    it('should start a created trial', () => {
      const started = HeavenTrialService.startTrial(trialId);

      expect(started).not.toBeNull();
      expect(started!.status).toBe('in_progress');
      expect(started!.started_at).toBeTruthy();
    });

    it('should return null for non-existent trial', () => {
      const result = HeavenTrialService.startTrial('nonexistent-id');
      expect(result).toBeNull();
    });
  });

  // ===== getActiveTrial =====
  describe('getActiveTrial', () => {
    let userId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
    });

    it('should return null when no active trial', () => {
      const active = HeavenTrialService.getActiveTrial(userId);
      expect(active).toBeNull();
    });

    it('should return the active trial after starting', () => {
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      HeavenTrialService.startTrial(trial!.id);

      const active = HeavenTrialService.getActiveTrial(userId);
      expect(active).not.toBeNull();
      expect(active!.status).toBe('in_progress');
    });
  });

  // ===== executeRound =====
  describe('executeRound', () => {
    let userId: string;
    let trialId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      trialId = trial!.id;
      HeavenTrialService.startTrial(trialId);
    });

    it('should handle attack action', () => {
      const result = HeavenTrialService.executeRound(trialId, 'attack', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.event).not.toBeNull();
      expect(result.message).toBeTruthy();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should handle defend action', () => {
      const result = HeavenTrialService.executeRound(trialId, 'defend', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should handle meditate action', () => {
      const result = HeavenTrialService.executeRound(trialId, 'meditate', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should handle use_item action', () => {
      const result = HeavenTrialService.executeRound(trialId, 'use_item', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should fail for non-active trial (pending status)', () => {
      const trial2 = HeavenTrialService.createTrial(userId, 'trial-qi-2', 2);
      const result = HeavenTrialService.executeRound(trial2!.id, 'attack', userId);

      expect(result.success).toBe(false);
      expect(result.message).toContain('未在进行中');
    });

    it('should fail for non-existent trial', () => {
      const result = HeavenTrialService.executeRound('nonexistent-id', 'attack', userId);

      expect(result.success).toBe(false);
      expect(result.trial).toBeNull();
      expect(result.message).toContain('不存在');
    });

    it('should record event logs', () => {
      HeavenTrialService.executeRound(trialId, 'attack', userId);

      const logs = db.all('SELECT * FROM trial_event_logs WHERE trial_id = ?', [trialId]);
      expect(logs.length).toBe(1);
      expect(logs[0].event_type).toBe('attack');
    });

    it('should handle default action for unknown action type', () => {
      const result = HeavenTrialService.executeRound(trialId, 'unknown_action', userId);

      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });
  });

  // ===== completeTrial =====
  describe('completeTrial', () => {
    let userId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
    });

    it('should distribute rewards on success', () => {
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      const trialId = trial!.id;
      db.run("UPDATE user_heaven_trials SET status = 'success' WHERE id = ?", [trialId]);

      const result = HeavenTrialService.completeTrial(trialId, userId);

      expect(result.success).toBe(true);
      expect(result.rewards).not.toBeNull();
      expect(result.rewards.stones).toBe(100);
      expect(result.rewards.qi).toBe(500);
      expect(result.message).toContain('渡劫成功');
    });

    it('should give consolation reward on failure', () => {
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      const trialId = trial!.id;
      // Status remains 'pending' which is not 'success', treated as failure
      const result = HeavenTrialService.completeTrial(trialId, userId);

      expect(result.success).toBe(false);
      expect(result.rewards.stones).toBe(10); // 10% of 100
      expect(result.rewards.qi).toBe(0);
    });

    it('should return error for non-existent trial', () => {
      const result = HeavenTrialService.completeTrial('nonexistent-id', userId);

      expect(result.success).toBe(false);
      expect(result.message).toContain('不存在');
    });
  });

  // ===== skipTrial =====
  describe('skipTrial', () => {
    let userId: string;
    let trialId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      trialId = trial!.id;
    });

    it('should skip trial with stone cost', () => {
      const result = HeavenTrialService.skipTrial(trialId, userId, 50);

      expect(result.success).toBe(true);
      expect(result.message).toContain('跳过');

      const trial = HeavenTrialService.getTrialById(trialId);
      expect(trial!.status).toBe('skipped');
    });

    it('should deduct stones from user', () => {
      HeavenTrialService.skipTrial(trialId, userId, 50);

      const cultivation = db.get('SELECT stones FROM user_cultivation WHERE user_id = ?', [userId]) as { stones: number };
      expect(cultivation.stones).toBe(50); // 100 - 50
    });

    it('should fail when copper is insufficient', () => {
      const result = HeavenTrialService.skipTrial(trialId, userId, 200);

      expect(result.success).toBe(false);
      expect(result.message).toContain('铜钱不足');
    });

    it('should fail for non-existent trial', () => {
      const result = HeavenTrialService.skipTrial('nonexistent-id', userId, 50);

      expect(result.success).toBe(false);
      expect(result.message).toContain('不存在');
    });
  });

  // ===== getUserTrialStats =====
  describe('getUserTrialStats', () => {
    let userId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
    });

    it('should return correct statistics for no trials', () => {
      const stats = HeavenTrialService.getUserTrialStats(userId);

      expect(stats.total).toBe(0);
      expect(stats.success).toBe(0);
      expect(stats.failed).toBe(0);
      expect(stats.rate).toBe(0);
    });

    it('should return correct statistics with mixed results', () => {
      const t1 = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      db.run("UPDATE user_heaven_trials SET status = 'success' WHERE id = ?", [t1!.id]);

      const t2 = HeavenTrialService.createTrial(userId, 'trial-qi-2', 2);
      db.run("UPDATE user_heaven_trials SET status = 'failed' WHERE id = ?", [t2!.id]);

      const t3 = HeavenTrialService.createTrial(userId, 'trial-qi-3', 3);
      db.run("UPDATE user_heaven_trials SET status = 'success' WHERE id = ?", [t3!.id]);

      const stats = HeavenTrialService.getUserTrialStats(userId);

      expect(stats.total).toBe(3);
      expect(stats.success).toBe(2);
      expect(stats.failed).toBe(1);
      expect(stats.rate).toBe(67); // 2/3 rounded
    });
  });

  // ===== getAvailableTrials =====
  describe('getAvailableTrials', () => {
    let userId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
    });

    it('should return trials matching user realm level', () => {
      db.run('UPDATE user_cultivation SET realm_level = 1 WHERE user_id = ?', [userId]);

      const trials = HeavenTrialService.getAvailableTrials(userId);
      expect(trials.length).toBeGreaterThan(0);
      trials.forEach(t => {
        expect(t.realm_required).toBe(1);
        expect(t.is_special).toBe(0);
      });
    });

    it('should not include special trials', () => {
      db.run('UPDATE user_cultivation SET realm_level = 10 WHERE user_id = ?', [userId]);

      const trials = HeavenTrialService.getAvailableTrials(userId);
      const special = trials.filter(t => t.is_special === 1);
      expect(special.length).toBe(0);
    });
  });

  // ===== Edge cases =====
  describe('edge cases', () => {
    let userId: string;

    beforeEach(() => {
      const user = createTestUser();
      userId = user.id;
      HeavenTrialService.initHeavenTrials();
    });

    it('cannot start already active trial - stays in_progress', () => {
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      HeavenTrialService.startTrial(trial!.id);

      const result = HeavenTrialService.startTrial(trial!.id);
      expect(result).not.toBeNull();
      expect(result!.status).toBe('in_progress');
    });

    it('cannot execute round on non-active (pending) trial', () => {
      const trial = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);

      const result = HeavenTrialService.executeRound(trial!.id, 'attack', userId);
      expect(result.success).toBe(false);
      expect(result.message).toContain('未在进行中');
    });

    it('should handle multiple users independently', () => {
      const user2 = createTestUser({ username: 'user2_test' });

      const trial1 = HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      const trial2 = HeavenTrialService.createTrial(user2.id, 'trial-qi-1', 1);

      expect(trial1!.id).not.toBe(trial2!.id);
      expect(trial1!.user_id).toBe(userId);
      expect(trial2!.user_id).toBe(user2.id);
    });
  });
});
