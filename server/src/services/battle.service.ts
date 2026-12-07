import crypto from 'crypto';
import { PowerBreakdown } from './power.service';

/**
 * 武侠回合制战斗引擎（Phase 3.4）
 *
 * 与 trial-strategy 的关系：
 *   沿用其伤害公式 `damage = floor((baseDamage + attackBonus) * (isCritical ? 1.5 : 1))`
 *   与护体/神通/暴击的分支语义，但去掉了「玩家手动选招」的交互，
 *   改为自动策略（AI 决策）—— 放置类玩法需要无输入结算。
 *
 * 战斗双方：
 *   玩家：PowerBreakdown 派生的 attack / defense / hp / qiRate
 *   敌人：monster_json 的 hp / attack / defense / crit / dodge / skillIds
 */

/** 战斗单位 */
export interface Combatant {
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  crit: number;
  dodge: number;
  /** 技能 id 列表 */
  skillIds?: string[];
  level: number;
}

/** 单回合日志 */
export interface BattleRound {
  round: number;
  /** 玩家行动描述 */
  playerAction: string;
  playerDamage: number;
  playerCritical: boolean;
  /** 敌人行动描述 */
  enemyAction: string;
  enemyDamage: number;
  enemyCritical: boolean;
  playerHp: number;
  enemyHp: number;
  /** 我方血量上限（用于客户端绘制血条比例） */
  playerMaxHp: number;
  /** 敌方血量上限（用于客户端绘制血条比例） */
  enemyMaxHp: number;
  /** 本回合是否使用了护体/神通等特殊效果 */
  effects: string[];
}

/** 战斗结果 */
export interface BattleResult {
  win: boolean;
  rounds: number;
  log: BattleRound[];
  message: string;
  playerHpLeft: number;
  enemyHpLeft: number;
}

/** 玩家侧的战斗单位（由战力构成派生） */
export function playerCombatant(breakdown: PowerBreakdown): Combatant {
  return {
    name: '少侠',
    hp: breakdown.hp,
    maxHp: breakdown.hp,
    attack: breakdown.attack,
    defense: breakdown.defense,
    // 暴击/闪避来自武学加成（power.service 已折算进 power，这里给出保守基准）
    crit: 0.1,
    dodge: 0.05,
    level: 0,
  };
}

/** 敌人战斗单位（从 monster_json 构造） */
export function enemyCombatant(monster: any): Combatant {
  const m = monster ?? {};
  return {
    name: m.name ?? '敌人',
    hp: Number(m.hp ?? 100),
    maxHp: Number(m.hp ?? 100),
    attack: Number(m.attack ?? 10),
    defense: Number(m.defense ?? 5),
    crit: Number(m.crit ?? 0.05),
    dodge: Number(m.dodge ?? 0.03),
    skillIds: Array.isArray(m.skillIds) ? m.skillIds : [],
    level: Number(m.level ?? 1),
  };
}

/**
 * 随机源
 *
 * 默认使用加密安全随机源；测试可注入确定性随机源以复现战斗结果。
 */
let randomSource: () => number = () => {
  const bytes = crypto.randomBytes(8);
  let value = 0;
  for (let i = 0; i < 8; i++) {
    value = value * 256 + bytes[i];
  }
  return value / (256 * 256 * 256 * 256 * 256 * 256 * 256 * 256);
};

/** 供测试注入确定性随机源 */
export function __setRandomSource(fn: () => number): void {
  randomSource = fn;
}

/** 恢复默认随机源 */
export function __resetRandomSource(): void {
  randomSource = () => {
    const bytes = crypto.randomBytes(8);
    let value = 0;
    for (let i = 0; i < 8; i++) {
      value = value * 256 + bytes[i];
    }
    return value / (256 * 256 * 256 * 256 * 256 * 256 * 256 * 256);
  };
}

/** 安全随机数 */
function secureRandom(): number {
  return randomSource();
}

/**
 * 单次攻击结算
 * @param attacker 攻方
 * @param defender 守方
 * @param damageRatio 伤害倍率（神通 1.5，燃烧真气 1.3）
 */
function resolveAttack(
  attacker: Combatant,
  defender: Combatant,
  damageRatio = 1
): { damage: number; critical: boolean; dodged: boolean } {
  // 闪避判定
  if (secureRandom() < defender.dodge) {
    return { damage: 0, critical: false, dodged: true };
  }

  // 暴击判定
  const critical = secureRandom() < attacker.crit;

  // 伤害公式（沿用 trial-strategy）
  const baseDamage = attacker.attack;
  const reduction = Math.min(0.75, defender.defense / (defender.defense + 120));
  const raw = (baseDamage) * (1 - reduction) * damageRatio;
  const damage = Math.max(1, Math.floor(raw * (critical ? 1.5 : 1)));

  return { damage, critical, dodged: false };
}

/**
 * 战斗主循环
 */
export function simulateBattleCore(
  player: Combatant,
  enemy: Combatant,
  maxRounds = 20
): BattleResult {
  const log: BattleRound[] = [];
  let playerHp = player.hp;
  let enemyHp = enemy.hp;
  let rounds = 0;

  while (rounds < maxRounds && playerHp > 0 && enemyHp > 0) {
    rounds++;

    // ---- 玩家行动 ----
    const playerEffects: string[] = [];
    let playerAction = '出手';
    let pDamage = 0;
    let pCritical = false;

    // 玩家血量过低时优先防御（回血并减伤）
    const hpPercent = playerHp / player.maxHp;
    if (hpPercent < 0.25) {
      playerAction = '凝神护体';
      playerEffects.push('defend');
      const heal = Math.floor(player.maxHp * 0.06);
      playerHp = Math.min(player.maxHp, playerHp + heal);
    } else {
      // 神通：血量健康时有概率使用强力招式
      const useSpecial = hpPercent > 0.6 && secureRandom() < 0.25;
      if (useSpecial) {
        playerAction = '施展绝学';
        playerEffects.push('special_skill');
        const hit = resolveAttack(player, enemy, 1.5);
        pDamage = hit.damage;
        pCritical = hit.critical;
        if (hit.dodged) playerAction = '施展绝学，却被闪开了';
      } else {
        const hit = resolveAttack(player, enemy, 1);
        pDamage = hit.damage;
        pCritical = hit.critical;
        if (hit.dodged) playerAction = '出手，却被闪开了';
      }
    }

    enemyHp = Math.max(0, enemyHp - pDamage);

    // 敌人已倒下则结束本回合
    if (enemyHp <= 0) {
      log.push({
        round: rounds,
        playerAction,
        playerDamage: pDamage,
        playerCritical: pCritical,
        enemyAction: '—',
        enemyDamage: 0,
        enemyCritical: false,
        playerHp,
        enemyHp,
        playerMaxHp: player.maxHp,
        enemyMaxHp: enemy.maxHp,
        effects: playerEffects,
      });
      break;
    }

    // ---- 敌人行动 ----
    const enemyEffects: string[] = [];
    let enemyAction = '反扑';
    let eDamage = 0;
    let eCritical = false;

    // 敌人血量低时也倾向防御
    const eHpPercent = enemyHp / enemy.maxHp;
    if (eHpPercent < 0.2 && secureRandom() < 0.4) {
      enemyAction = '收缩防守';
      enemyEffects.push('defend');
    } else {
      const hit = resolveAttack(enemy, player, 1);
      eDamage = hit.damage;
      eCritical = hit.critical;
      if (hit.dodged) enemyAction = '反扑，却被闪开了';
    }

    playerHp = Math.max(0, playerHp - eDamage);

    log.push({
      round: rounds,
      playerAction,
      playerDamage: pDamage,
      playerCritical: pCritical,
      enemyAction,
      enemyDamage: eDamage,
      enemyCritical: eCritical,
      playerHp,
      enemyHp,
      playerMaxHp: player.maxHp,
      enemyMaxHp: enemy.maxHp,
      effects: [...playerEffects, ...enemyEffects],
    });
  }

  const win = enemyHp <= 0 && playerHp > 0;
  const message = win
    ? `战胜「${enemy.name}」`
    : playerHp <= 0
      ? `不敌「${enemy.name}」，被击退`
      : `激战 ${maxRounds} 回合未分胜负，判定失败`;

  return {
    win,
    rounds,
    log,
    message,
    playerHpLeft: playerHp,
    enemyHpLeft: enemyHp,
  };
}

/**
 * 为玩家执行一场副本战斗
 */
export async function simulateBattle(
  userId: string,
  monster: any,
  breakdown: PowerBreakdown
): Promise<BattleResult> {
  const player = playerCombatant(breakdown);
  const enemy = enemyCombatant(monster);
  const maxRounds = Number(monster?.maxRounds ?? 20);
  return simulateBattleCore(player, enemy, maxRounds);
}
