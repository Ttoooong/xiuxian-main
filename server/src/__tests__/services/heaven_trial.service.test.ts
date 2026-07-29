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
    it('should create trial types from config', async () => {
      await HeavenTrialService.initHeavenTrials();

      const types = await HeavenTrialService.getAllTrialTypes();
      expect(types.length).toBeGreaterThan(0);
      expect(types.length).toBe(10);
    });

    it('should not duplicate trial types on repeated init', async () => {
      await HeavenTrialService.initHeavenTrials();
      await HeavenTrialService.initHeavenTrials();

      const types = await HeavenTrialService.getAllTrialTypes();
      expect(types.length).toBe(10);
    });

    it('should include required fields in trial types', async () => {
      await HeavenTrialService.initHeavenTrials();

      const types = await HeavenTrialService.getAllTrialTypes();
      const first = types[0];

      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('name');
      expect(first).toHaveProperty('description');
      expect(first).toHaveProperty('type');
      expect(first).toHaveProperty('difficulty');
      expect(first).toHaveProperty('realm_required');
      expect(first).toHaveProperty('base_reward_copper');
      expect(first).toHaveProperty('base_reward_silver');
      expect(first).toHaveProperty('base_reward_qi');
      expect(first).toHaveProperty('success_rate_base');
      expect(first).toHaveProperty('danger_level');
    });

    it('should include a special trial', async () => {
      await HeavenTrialService.initHeavenTrials();

      const types = await HeavenTrialService.getAllTrialTypes();
      const special = types.filter(t => t.is_special === 1);
      expect(special.length).toBe(1);
      expect(special[0].name).toBe('仙尊传承');
    });
  });

  // ===== createTrial =====
  describe('createTrial', () => {
    let userId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
    });

    it('should create a new trial for user', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);

      expect(trial).not.toBeNull();
      expect(trial!.user_id).toBe(userId);
      expect(trial!.trial_type_id).toBe('trial-qi-1');
      expect(trial!.trial_name).toBe('灵气化形劫');
      expect(trial!.status).toBe('pending');
      expect(trial!.current_round).toBe(0);
      expect(trial!.current_hp).toBe(trial!.max_hp);
    });

    it('should set rounds based on difficulty', async () => {
      const user1 = await createTestUser({ username: 'rounds_easy' });
      const easyTrial = await HeavenTrialService.createTrial(user1.id, 'trial-qi-1', 1);
      expect(easyTrial!.total_rounds).toBe(3);

      const user2 = await createTestUser({ username: 'rounds_normal' });
      const normalTrial = await HeavenTrialService.createTrial(user2.id, 'trial-qi-3', 3);
      expect(normalTrial!.total_rounds).toBe(4);
    });

    it('should set HP based on difficulty', async () => {
      const user1 = await createTestUser({ username: 'hp_easy' });
      const easyTrial = await HeavenTrialService.createTrial(user1.id, 'trial-qi-1', 1);
      expect(easyTrial!.max_hp).toBe(100);

      const user2 = await createTestUser({ username: 'hp_hard' });
      const hardTrial = await HeavenTrialService.createTrial(user2.id, 'trial-foundation-2', 5);
      expect(hardTrial!.max_hp).toBe(150);
    });

    it('should return null for non-existent trial type', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'nonexistent-id', 1);
      expect(trial).toBeNull();
    });

    it('should set realm_before and realm_after correctly', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 3);
      expect(trial!.realm_before).toBe(3);
      expect(trial!.realm_after).toBe(4);
    });
  });

  // ===== startTrial =====
  describe('startTrial', () => {
    let userId: string;
    let trialId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      trialId = trial!.id;
    });

    it('should start a created trial', async () => {
      const started = await HeavenTrialService.startTrial(trialId, userId);

      expect(started).not.toBeNull();
      expect(started!.status).toBe('in_progress');
      expect(started!.started_at).toBeTruthy();
    });

    it('should return null for non-existent trial', async () => {
      const result = await HeavenTrialService.startTrial('nonexistent-id', userId);
      expect(result).toBeNull();
    });
  });

  // ===== getActiveTrial =====
  describe('getActiveTrial', () => {
    let userId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
    });

    it('should return null when no active trial', async () => {
      const active = await HeavenTrialService.getActiveTrial(userId);
      expect(active).toBeNull();
    });

    it('should return the active trial after starting', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      await HeavenTrialService.startTrial(trial!.id, userId);

      const active = await HeavenTrialService.getActiveTrial(userId);
      expect(active).not.toBeNull();
      expect(active!.status).toBe('in_progress');
    });
  });

  // ===== executeRound =====
  describe('executeRound', () => {
    let userId: string;
    let trialId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      trialId = trial!.id;
      await HeavenTrialService.startTrial(trialId, userId);
    });

    it('should handle attack action', async () => {
      const result = await HeavenTrialService.executeRound(trialId, 'attack', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.event).not.toBeNull();
      expect(result.message).toBeTruthy();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should handle defend action', async () => {
      const result = await HeavenTrialService.executeRound(trialId, 'defend', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should handle meditate action', async () => {
      const result = await HeavenTrialService.executeRound(trialId, 'meditate', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should handle use_item action', async () => {
      const result = await HeavenTrialService.executeRound(trialId, 'use_item', userId);

      expect(result.success).toBe(true);
      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });

    it('should fail for non-active trial (pending status)', async () => {
      const otherUser = await createTestUser({ username: 'pending_user' });
      const trial2 = await HeavenTrialService.createTrial(otherUser.id, 'trial-qi-2', 2);
      const result = await HeavenTrialService.executeRound(trial2!.id, 'attack', otherUser.id);

      expect(result.success).toBe(false);
      expect(result.message).toContain('未在进行中');
    });

    it('should fail for non-existent trial', async () => {
      const result = await HeavenTrialService.executeRound('nonexistent-id', 'attack', userId);

      expect(result.success).toBe(false);
      expect(result.trial).toBeNull();
      expect(result.message).toContain('不存在');
    });

    it('should record event logs', async () => {
      await HeavenTrialService.executeRound(trialId, 'attack', userId);

      const logs = await db.all('SELECT * FROM trial_event_logs WHERE trial_id = ?', [trialId]);
      expect(logs.length).toBe(1);
      expect(logs[0].event_type).toBe('attack');
    });

    it('should handle default action for unknown action type', async () => {
      const result = await HeavenTrialService.executeRound(trialId, 'unknown_action', userId);

      expect(result.trial).not.toBeNull();
      expect(result.trial!.current_round).toBe(1);
    });
  });

  // ===== completeTrial =====
  describe('completeTrial', () => {
    let userId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
    });

    it('should distribute rewards on success', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      const trialId = trial!.id;
      await db.run("UPDATE user_heaven_trials SET status = 'success' WHERE id = ?", [trialId]);

      const result = await HeavenTrialService.completeTrial(trialId, userId);

      expect(result.success).toBe(true);
      expect(result.rewards).not.toBeNull();
      expect(result.rewards.copper).toBe(500);
      expect(result.rewards.silver).toBe(0);
      expect(result.rewards.qi).toBe(500);
      expect(result.message).toContain('渡劫成功');
    });

    it('should give consolation reward on failure', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      const trialId = trial!.id;
      // Status remains 'pending' which is not 'success', treated as failure
      const result = await HeavenTrialService.completeTrial(trialId, userId);

      expect(result.success).toBe(false);
      expect(result.rewards.copper).toBe(50); // 10% of 500
      expect(result.rewards.qi).toBe(0);
    });

    it('should return error for non-existent trial', async () => {
      const result = await HeavenTrialService.completeTrial('nonexistent-id', userId);

      expect(result.success).toBe(false);
      expect(result.message).toContain('不存在');
    });
  });

  // ===== skipTrial =====
  describe('skipTrial', () => {
    let userId: string;
    let trialId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      trialId = trial!.id;
    });

    it('should skip trial with copper cost', async () => {
      // Give user enough copper to skip
      await db.run('UPDATE user_cultivation SET copper = 100 WHERE user_id = ?', [userId]);

      const result = await HeavenTrialService.skipTrial(trialId, userId, 50);

      expect(result.success).toBe(true);
      expect(result.message).toContain('跳过');

      const trial = await HeavenTrialService.getTrialById(trialId);
      expect(trial!.status).toBe('skipped');
    });

    it('should deduct copper from user', async () => {
      await db.run('UPDATE user_cultivation SET copper = 100 WHERE user_id = ?', [userId]);
      await HeavenTrialService.skipTrial(trialId, userId, 50);

      const cultivation = await db.get('SELECT copper FROM user_cultivation WHERE user_id = ?', [userId]) as { copper: number };
      expect(cultivation.copper).toBe(50); // 100 - 50
    });

    it('should fail when copper is insufficient', async () => {
      const result = await HeavenTrialService.skipTrial(trialId, userId, 200);

      expect(result.success).toBe(false);
      expect(result.message).toContain('铜钱不足');
    });

    it('should fail for non-existent trial', async () => {
      const result = await HeavenTrialService.skipTrial('nonexistent-id', userId, 50);

      expect(result.success).toBe(false);
      expect(result.message).toContain('不存在');
    });
  });

  // ===== getUserTrialStats =====
  describe('getUserTrialStats', () => {
    let userId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
    });

    it('should return correct statistics for no trials', async () => {
      const stats = await HeavenTrialService.getUserTrialStats(userId);

      expect(stats.total).toBe(0);
      expect(stats.success).toBe(0);
      expect(stats.failed).toBe(0);
      expect(stats.rate).toBe(0);
    });

    it('should return correct statistics with mixed results', async () => {
      const t1 = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      await db.run("UPDATE user_heaven_trials SET status = 'success' WHERE id = ?", [t1!.id]);

      const t2 = await HeavenTrialService.createTrial(userId, 'trial-qi-2', 2);
      await db.run("UPDATE user_heaven_trials SET status = 'failed' WHERE id = ?", [t2!.id]);

      const t3 = await HeavenTrialService.createTrial(userId, 'trial-qi-3', 3);
      await db.run("UPDATE user_heaven_trials SET status = 'success' WHERE id = ?", [t3!.id]);

      const stats = await HeavenTrialService.getUserTrialStats(userId);

      expect(stats.total).toBe(3);
      expect(stats.success).toBe(2);
      expect(stats.failed).toBe(1);
      expect(stats.rate).toBe(67); // 2/3 rounded
    });
  });

  // ===== getAvailableTrials =====
  describe('getAvailableTrials', () => {
    let userId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
    });

    it('should return trials matching user realm level', async () => {
      await db.run('UPDATE user_cultivation SET realm_level = 1 WHERE user_id = ?', [userId]);

      const trials = await HeavenTrialService.getAvailableTrials(userId);
      expect(trials.length).toBeGreaterThan(0);
      trials.forEach(t => {
        expect(t.realm_required).toBe(1);
        expect(t.is_special).toBe(0);
      });
    });

    it('should not include special trials', async () => {
      await db.run('UPDATE user_cultivation SET realm_level = 10 WHERE user_id = ?', [userId]);

      const trials = await HeavenTrialService.getAvailableTrials(userId);
      const special = trials.filter(t => t.is_special === 1);
      expect(special.length).toBe(0);
    });
  });

  // ===== Edge cases =====
  describe('edge cases', () => {
    let userId: string;

    beforeEach(async () => {
      const user = await createTestUser();
      userId = user.id;
      await HeavenTrialService.initHeavenTrials();
    });

    it('cannot start already active trial - stays in_progress', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      await HeavenTrialService.startTrial(trial!.id, userId);

      const result = await HeavenTrialService.startTrial(trial!.id, userId);
      expect(result).not.toBeNull();
      expect(result!.status).toBe('in_progress');
    });

    it('cannot execute round on non-active (pending) trial', async () => {
      const trial = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);

      const result = await HeavenTrialService.executeRound(trial!.id, 'attack', userId);
      expect(result.success).toBe(false);
      expect(result.message).toContain('未在进行中');
    });

    it('should handle multiple users independently', async () => {
      const user2 = await createTestUser({ username: 'user2_test' });

      const trial1 = await HeavenTrialService.createTrial(userId, 'trial-qi-1', 1);
      const trial2 = await HeavenTrialService.createTrial(user2.id, 'trial-qi-1', 1);

      expect(trial1!.id).not.toBe(trial2!.id);
      expect(trial1!.user_id).toBe(userId);
      expect(trial2!.user_id).toBe(user2.id);
    });
  });
});