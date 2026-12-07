import {
  simulateBattleCore,
  playerCombatant,
  enemyCombatant,
  Combatant,
  BattleResult,
  __setRandomSource,
  __resetRandomSource,
} from '../../services/battle.service';
import { PowerBreakdown } from '../../services/power.service';

/** 构造一个确定性的战斗单位 */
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

/** 固定随机源：让暴击/闪避判定可复现 */
function withFixedRandom<T>(value: number, fn: () => T): T {
  __setRandomSource(() => value);
  try {
    return fn();
  } finally {
    __resetRandomSource();
  }
}

describe('回合制战斗引擎（Phase 3.4）', () => {
  describe('战斗单位构造', () => {
    it('玩家单位应由战力构成派生', () => {
      const breakdown = {
        attack: 120, defense: 60, hp: 800, qiRate: 20, power: 1000,
        contributions: { realm: 0, skills: 0, faction: 0 },
        realmBase: { attack: 10, defense: 10, hp: 100, qiRate: 10 },
        factionId: null, factionBonus: 1,
      } as PowerBreakdown;

      const c = playerCombatant(breakdown);
      expect(c.attack).toBe(120);
      expect(c.defense).toBe(60);
      expect(c.hp).toBe(800);
      expect(c.maxHp).toBe(800);
    });

    it('敌人单位应从 monster_json 构造', () => {
      const c = enemyCombatant({
        name: '山贼头目', level: 3, hp: 260, attack: 22, defense: 12,
        crit: 0.06, dodge: 0.03, skillIds: ['skill_a'],
      });
      expect(c.name).toBe('山贼头目');
      expect(c.hp).toBe(260);
      expect(c.attack).toBe(22);
      expect(c.skillIds).toEqual(['skill_a']);
    });

    it('怪物配置缺失时应给出安全默认值', () => {
      const c = enemyCombatant(undefined);
      expect(c.hp).toBe(100);
      expect(c.attack).toBe(10);
      expect(c.name).toBe('敌人');
    });
  });

  describe('战斗结算', () => {
    it('强者应能击败弱者', () => {
      const result = simulateBattleCore(
        fighter({ attack: 200, hp: 2000, defense: 20 }),
        fighter({ name: '杂兵', attack: 10, hp: 200, defense: 5 })
      );
      expect(result.win).toBe(true);
      expect(result.enemyHpLeft).toBe(0);
      expect(result.log.length).toBeGreaterThan(0);
    });

    it('弱者应被击败', () => {
      const result = simulateBattleCore(
        fighter({ attack: 10, hp: 200, defense: 5 }),
        fighter({ name: '强敌', attack: 200, hp: 2000, defense: 20 })
      );
      expect(result.win).toBe(false);
      expect(result.playerHpLeft).toBe(0);
    });

    it('战斗不应超过最大回合数', () => {
      const result = simulateBattleCore(
        fighter({ attack: 10, hp: 100000, defense: 100 }),
        fighter({ name: '肉盾', attack: 10, hp: 100000, defense: 100 }),
        7
      );
      expect(result.rounds).toBeLessThanOrEqual(7);
      expect(result.win).toBe(false);
    });

    it('应记录逐回合日志', () => {
      const result = simulateBattleCore(
        fighter({ attack: 200, hp: 2000 }),
        fighter({ name: '杂兵', attack: 10, hp: 200 })
      );
      expect(result.log.length).toBe(result.rounds);
      for (const round of result.log) {
        expect(round.round).toBeGreaterThan(0);
        expect(round.playerHp).toBeGreaterThanOrEqual(0);
        expect(round.enemyHp).toBeGreaterThanOrEqual(0);
        expect(typeof round.playerAction).toBe('string');
        expect(typeof round.enemyAction).toBe('string');
      }
    });

    it('敌人血量应随回合单调不增', () => {
      const result = simulateBattleCore(
        fighter({ attack: 100, hp: 2000 }),
        fighter({ name: '杂兵', attack: 5, hp: 3000 })
      );
      for (let i = 1; i < result.log.length; i++) {
        expect(result.log[i].enemyHp).toBeLessThanOrEqual(result.log[i - 1].enemyHp);
      }
    });

    it('闪避应让该回合不造成伤害', () => {
      // 闪避率 1.0 → 必定闪避
      const result = simulateBattleCore(
        fighter({ attack: 100, hp: 2000, dodge: 1 }),
        fighter({ name: '幻影', attack: 5, hp: 500 })
      );
      // 玩家必定闪避，敌人无法造成伤害；但玩家仍会攻击
      for (const round of result.log) {
        expect(round.enemyDamage).toBe(0);
      }
    });

    it('护体应减少受到的伤害', () => {
      const sumDamage = (r: BattleResult) =>
        r.log.reduce((s, x) => s + x.enemyDamage, 0);

      // 固定随机源，确保两次战斗的随机序列完全一致，唯一变量是守方防御值
      const noDefense = withFixedRandom(0.5, () =>
        simulateBattleCore(
          fighter({ attack: 100, hp: 5000, defense: 0 }),
          fighter({ name: '敌', attack: 100, hp: 5000, defense: 0 })
        )
      );
      const withDefense = withFixedRandom(0.5, () =>
        simulateBattleCore(
          fighter({ attack: 100, hp: 5000, defense: 200 }),
          fighter({ name: '敌', attack: 100, hp: 5000, defense: 0 })
        )
      );
      expect(sumDamage(withDefense)).toBeLessThan(sumDamage(noDefense));
    });

    it('玩家血量过低时应触发防御回血', () => {
      const result = simulateBattleCore(
        fighter({ attack: 1, hp: 300, defense: 0 }),
        fighter({ name: '强敌', attack: 60, hp: 5000, defense: 0 })
      );
      const hasDefend = result.log.some((r) => r.effects.includes('defend'));
      expect(hasDefend).toBe(true);
    });

    it('战斗结果消息应可读', () => {
      const result = simulateBattleCore(
        fighter({ attack: 200, hp: 2000 }),
        fighter({ name: '杂兵', attack: 10, hp: 100 })
      );
      expect(result.message).toContain('杂兵');
    });
  });

  describe('确定性', () => {
    it('固定随机源时战斗结果可复现', () => {
      const a = withFixedRandom(0.5, () =>
        simulateBattleCore(
          fighter({ attack: 50, hp: 1000 }),
          fighter({ name: '敌', attack: 30, hp: 1000 })
        )
      );
      const b = withFixedRandom(0.5, () =>
        simulateBattleCore(
          fighter({ attack: 50, hp: 1000 }),
          fighter({ name: '敌', attack: 30, hp: 1000 })
        )
      );
      expect(a.rounds).toBe(b.rounds);
      expect(a.win).toBe(b.win);
      expect(a.enemyHpLeft).toBe(b.enemyHpLeft);
    });
  });
});
