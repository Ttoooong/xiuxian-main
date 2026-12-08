import {
  simulateBattleCore,
  playerCombatant,
  enemyCombatant,
  Combatant,
  __setRandomSource,
  __resetRandomSource,
} from '../../services/battle.service';
import { PowerBreakdown } from '../../services/power.service';
import { REALM_TIERS, realmBase, MAX_REALM_LEVEL } from '../../content/realms';

/**
 * 客户端契约测试（Phase 3.5）
 *
 * Flutter 客户端无法在此环境编译（无 Flutter SDK），
 * 因此用本测试固化「服务端返回的 JSON 结构」，
 * 与客户端 api_service.dart 中的 fromJson 一一对应。
 *
 * 若服务端改了字段名/结构，本测试会失败 → 提醒同步改客户端。
 */

function fighter(overrides: Partial<Combatant> = {}): Combatant {
  return {
    name: '测试者',
    hp: 1000,
    maxHp: 1000,
    attack: 100,
    defense: 50,
    crit: 0,
    dodge: 0,
    level: 1,
    ...overrides,
  };
}

describe('客户端契约（Phase 3.5）', () => {
  describe('境界：REALM_BASE / REALM_TIERS 字段名', () => {
    it('realmBase 必须含 attack/defense/hp/qiRate（客户端 RealmStats.fromJson 依赖）', () => {
      const base = realmBase(0);
      expect(Object.keys(base).sort()).toEqual(
        ['attack', 'defense', 'hp', 'qiRate'].sort(),
      );
      for (const key of ['attack', 'defense', 'hp', 'qiRate']) {
        expect(typeof (base as any)[key]).toBe('number');
      }
    });

    it('REALM_TIERS 每档必须含客户端解析的全部字段', () => {
      for (const tier of REALM_TIERS) {
        expect(typeof tier.level).toBe('number');
        expect(typeof tier.name).toBe('string');
        expect(typeof tier.description).toBe('string');
        expect(typeof tier.qiRequired).toBe('number');
        expect(typeof tier.successRate).toBe('number');
        expect(typeof tier.failureLossRate).toBe('number');
        expect(typeof tier.insightPerFailure).toBe('number');
        expect(typeof tier.insightRateBonus).toBe('number');
      }
    });

    it('境界层级数与 MAX_REALM_LEVEL 一致（客户端展示 15 阶）', () => {
      expect(REALM_TIERS.length).toBe(MAX_REALM_LEVEL + 1);
    });
  });

  describe('战斗日志：BattleRound 字段名', () => {
    it('每回合必须含客户端 BattleRound.fromJson 依赖的全部字段', () => {
      __setRandomSource(() => 0.5);
      try {
        const result = simulateBattleCore(fighter(), fighter({ name: '山匪' }), 5);
        expect(result.log.length).toBeGreaterThan(0);

        for (const round of result.log) {
          expect(typeof round.round).toBe('number');
          expect(typeof round.playerAction).toBe('string');
          expect(typeof round.playerDamage).toBe('number');
          expect(typeof round.playerCritical).toBe('boolean');
          expect(typeof round.enemyAction).toBe('string');
          expect(typeof round.enemyDamage).toBe('number');
          expect(typeof round.enemyCritical).toBe('boolean');
          expect(typeof round.playerHp).toBe('number');
          expect(typeof round.enemyHp).toBe('number');
          // 客户端血条比例依赖这两个上限字段
          expect(typeof round.playerMaxHp).toBe('number');
          expect(typeof round.enemyMaxHp).toBe('number');
          expect(Array.isArray(round.effects)).toBe(true);
        }
      } finally {
        __resetRandomSource();
      }
    });

    it('血量上限必须等于战斗单位的 maxHp', () => {
      __setRandomSource(() => 0.5);
      try {
        const player = fighter({ hp: 800, maxHp: 800 });
        const enemy = fighter({ name: '山匪', hp: 500, maxHp: 500 });
        const result = simulateBattleCore(player, enemy, 3);
        for (const round of result.log) {
          expect(round.playerMaxHp).toBe(800);
          expect(round.enemyMaxHp).toBe(500);
        }
      } finally {
        __resetRandomSource();
      }
    });
  });

  describe('战力构成：PowerBreakdown 字段名', () => {
    it('必须含客户端 PowerBreakdown.fromJson 依赖的字段与嵌套 contributions', () => {
      const breakdown: PowerBreakdown = {
        attack: 10,
        defense: 20,
        hp: 300,
        qiRate: 5,
        power: 100,
        realmBase: realmBase(3),
        contributions: {
          realm: 40,
          skills: 50,
          faction: 10,
        },
        factionId: 'sect_wudang',
        factionBonus: 1.1,
      };

      const keys = Object.keys(breakdown);
      for (const key of [
        'attack',
        'defense',
        'hp',
        'qiRate',
        'power',
        'contributions',
        'factionBonus',
        'factionId',
      ]) {
        expect(keys).toContain(key);
      }

      // 客户端读 contributions.realm / .skills / .faction
      expect(Object.keys(breakdown.contributions).sort()).toEqual(
        ['faction', 'realm', 'skills'].sort(),
      );
    });
  });

  describe('战斗单位：playerCombatant / enemyCombatant', () => {
    it('玩家单位字段名与客户端一致', () => {
      const player = playerCombatant({
        attack: 50,
        defense: 30,
        hp: 200,
        qiRate: 8,
        power: 100,
        realmBase: realmBase(2),
        contributions: { realm: 30, skills: 60, faction: 10 },
        factionId: null,
        factionBonus: 1,
      });
      expect(typeof player.name).toBe('string');
      expect(typeof player.hp).toBe('number');
      expect(typeof player.maxHp).toBe('number');
      expect(typeof player.attack).toBe('number');
      expect(typeof player.defense).toBe('number');
    });

    it('敌人单位从 monster 配置读 hp/attack/defense/crit/dodge', () => {
      const enemy = enemyCombatant({
        name: '山匪',
        hp: 300,
        attack: 25,
        defense: 10,
        crit: 0.05,
        dodge: 0.02,
      });
      expect(enemy.name).toBe('山匪');
      expect(enemy.hp).toBe(300);
      expect(enemy.maxHp).toBe(300);
      expect(enemy.attack).toBe(25);
      expect(enemy.defense).toBe(10);
    });
  });
});
