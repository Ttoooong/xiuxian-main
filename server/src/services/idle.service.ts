import { idleRepository } from '../models/idle.repository';
import { contentRepository } from '../models/content.repository';
import { wuxingRealmRepository } from '../models/wuxing-realm.repository';
import { powerService, PowerBreakdown } from './power.service';
import { userRepository } from '../models/user.repository';
import { ValidationError, NotFoundError } from '../utils/errors';
import { realmTier } from '../content/realms';

/**
 * 放置结算服务（Phase 1）
 *
 * 结算模型：compute-on-read 增量法
 *   - 不新增 cron；玩家读取状态时按 elapsed 计算修为增量
 *   - 离线收益上限 12 小时（OFFLINE_CAP_HOURS）
 *   - 修为速率随境界提升（境界越高，单位时间修为越多）
 */

/** 离线收益上限（小时） */
export const OFFLINE_CAP_HOURS = 12;

/** 基础修为速率（每分钟） */
const BASE_EXP_PER_MINUTE = 1;

/** 境界倍率：每阶 +18% */
const REALM_EXP_MULTIPLIER = 0.18;

/** 结算结果 */
export interface SettleResult {
  cultivationExp: number;
  gainedExp: number;
  offlineHours: number;
  capped: boolean;
  lastSettledAt: string;
}

/** 副本结算结果 */
export interface DungeonRunResult {
  success: boolean;
  message: string;
  dungeonId: string;
  dungeonName: string;
  cleared: boolean;
  rewards?: {
    exp: number;
    silver: number;
    gold: number;
    qi: number;
    itemId?: string;
  };
  battleLog?: any[];
}

/** 修炼（升级武学）结果 */
export interface TrainResult {
  success: boolean;
  message: string;
  skillId: string;
  skillName: string;
  level: number;
  maxLevel: number;
  costExp: number;
  remainingExp: number;
}

/** 使用秘籍结果 */
export interface UseManualResult {
  success: boolean;
  message: string;
  manualId: string;
  manualName: string;
  skillId: string;
  skillName: string;
}

/** 读取玩家武侠境界阶 */
export async function getRealm(userId: string): Promise<number> {
  const state = await wuxingRealmRepository.findByUser(userId);
  return state?.realm_level ?? 0;
}

/** 读取玩家门派 */
export async function getSectId(userId: string): Promise<string | null> {
  const row = (await idleRepository.getDb().get(
    'SELECT faction_id FROM user_faction WHERE user_id = ?',
    [userId]
  )) as { faction_id: string } | null;
  return row?.faction_id ?? null;
}

/** 每分钟修为 */
function expPerMinute(realmLevel: number): number {
  return Math.round(BASE_EXP_PER_MINUTE * (1 + realmLevel * REALM_EXP_MULTIPLIER));
}

/**
 * 结算放置收益
 */
export async function settleIdle(userId: string): Promise<SettleResult> {
  const state = await idleRepository.findOrCreate(userId);
  const realmLevel = await getRealm(userId);

  const now = new Date();
  const last = new Date(state.last_settled_at);
  const elapsedMs = now.getTime() - last.getTime();
  const elapsedMinutes = Math.floor(elapsedMs / 60000);

  if (elapsedMinutes <= 0) {
    return {
      cultivationExp: Number(state.cultivation_exp),
      gainedExp: 0,
      offlineHours: 0,
      capped: false,
      lastSettledAt: state.last_settled_at,
    };
  }

  const capMs = OFFLINE_CAP_HOURS * 3600 * 1000;
  const capped = elapsedMs > capMs;
  const effectiveMs = Math.min(elapsedMs, capMs);
  const effectiveMinutes = Math.floor(effectiveMs / 60000);

  const gainedExp = effectiveMinutes * expPerMinute(realmLevel);
  const newExp = Number(state.cultivation_exp) + gainedExp;
  const offlineHours = Math.round((effectiveMs / 3600000) * 100) / 100;
  const newSettledAt = new Date(last.getTime() + effectiveMs).toISOString();

  // 乐观锁：只有当 last_settled_at 未被其他实例改动时才写入
  const locked = await idleRepository.settleWithLock(userId, state.last_settled_at, {
    cultivationExp: newExp,
    offlineHours,
    lastSettledAt: newSettledAt,
  });

  if (!locked) {
    // 其他实例已结算，重新读取
    const fresh = await idleRepository.findByUser(userId);
    return {
      cultivationExp: Number(fresh?.cultivation_exp ?? 0),
      gainedExp: 0,
      offlineHours: 0,
      capped,
      lastSettledAt: fresh?.last_settled_at ?? state.last_settled_at,
    };
  }

  // 修为同步到境界表（突破时从这里扣）
  await wuxingRealmRepository.addExp(userId, gainedExp);

  return {
    cultivationExp: newExp,
    gainedExp,
    offlineHours,
    capped,
    lastSettledAt: newSettledAt,
  };
}

/**
 * 进入副本并结算
 */
export async function enterDungeon(userId: string, dungeonId: string): Promise<DungeonRunResult> {
  const dungeon = await contentRepository.findDungeonById(dungeonId);
  if (!dungeon) {
    throw new NotFoundError(`副本不存在：${dungeonId}`);
  }

  // 先结算放置收益（保证境界/修为是最新的）
  await settleIdle(userId);

  const realmLevel = await getRealm(userId);
  if (realmLevel < dungeon.realm_required) {
    const need = realmTier(dungeon.realm_required).name;
    throw new ValidationError(
      `境界不足：需要「${need}」（${dungeon.realm_required} 阶），当前为「${realmTier(realmLevel).name}」`
    );
  }

  // 战力门槛
  const breakdown = await powerService.recalcAndSave(userId);
  if (breakdown.power < dungeon.power_required) {
    throw new ValidationError(
      `战力不足：需要 ${dungeon.power_required}，当前 ${breakdown.power}`
    );
  }

  // 每日次数限制
  const runCount = await idleRepository.findDungeonRunCount(userId, dungeonId);
  if (runCount >= dungeon.daily_limit) {
    throw new ValidationError(`今日次数已用尽（${runCount}/${dungeon.daily_limit}），明日再来`);
  }

  // 解析怪物与掉落
  const monster = dungeon.monster_json
    ? (typeof dungeon.monster_json === 'string'
        ? JSON.parse(dungeon.monster_json)
        : dungeon.monster_json)
    : null;

  const drop = dungeon.drop_json
    ? (typeof dungeon.drop_json === 'string' ? JSON.parse(dungeon.drop_json) : dungeon.drop_json)
    : {};
  const firstClearDrop = dungeon.first_clear_drop_json
    ? (typeof dungeon.first_clear_drop_json === 'string'
        ? JSON.parse(dungeon.first_clear_drop_json)
        : dungeon.first_clear_drop_json)
    : null;

  // 回合制战斗（Phase 3.4 由 battle.service 接管；此处先走兜底判定）
  const { simulateBattle } = await import('./battle.service');
  const battle = await simulateBattle(userId, monster, breakdown);

  if (!battle.win) {
    await idleRepository.incrementDungeonRun(userId, dungeonId, null, battle.log);
    return {
      success: false,
      message: `挑战失败：${battle.message ?? '被敌人击退'}`,
      dungeonId,
      dungeonName: dungeon.name,
      cleared: false,
      battleLog: battle.log,
    };
  }

  // 首通额外奖励
  const isFirstClear = runCount === 0;
  const rewards = {
    exp: Number(drop.exp ?? 0) + (isFirstClear ? Number(firstClearDrop?.exp ?? 0) : 0),
    silver: Number(drop.silver ?? 0) + (isFirstClear ? Number(firstClearDrop?.silver ?? 0) : 0),
    gold: Number(drop.gold ?? 0) + (isFirstClear ? Number(firstClearDrop?.gold ?? 0) : 0),
    qi: Number(drop.qi ?? 0) + (isFirstClear ? Number(firstClearDrop?.qi ?? 0) : 0),
    itemId: (isFirstClear ? firstClearDrop?.itemId : undefined) ?? drop.itemId,
  };

  // 发奖：修为（境界）、银两（货币）
  if (rewards.qi > 0) {
    await wuxingRealmRepository.addExp(userId, rewards.qi);
  }
  if (rewards.silver > 0) {
    await userRepository.addSilver(userId, rewards.silver);
  }
  if (rewards.gold > 0) {
    await userRepository.addGold(userId, rewards.gold);
  }

  await idleRepository.incrementDungeonRun(userId, dungeonId, rewards, battle.log);

  return {
    success: true,
    message: isFirstClear ? `首次通关「${dungeon.name}」！` : `通关「${dungeon.name}」`,
    dungeonId,
    dungeonName: dungeon.name,
    cleared: true,
    rewards,
    battleLog: battle.log,
  };
}

/**
 * 修炼武学（消耗修为升级）
 */
export async function trainSkill(userId: string, skillId: string): Promise<TrainResult> {
  const skill = await contentRepository.findSkillById(skillId);
  if (!skill) {
    throw new NotFoundError(`武学不存在：${skillId}`);
  }

  const owned = await idleRepository.findMartialSkills(userId);
  const mine = owned.find((m) => m.skill_id === skillId);
  if (!mine) {
    throw new ValidationError(`尚未习得「${skill.name}」，需先获得对应秘籍`);
  }

  const level = Number(mine.level);
  const maxLevel = Number(skill.max_level ?? 10);
  if (level >= maxLevel) {
    return {
      success: false,
      message: `「${skill.name}」已达满级（${maxLevel}）`,
      skillId,
      skillName: skill.name,
      level,
      maxLevel,
      costExp: 0,
      remainingExp: 0,
    };
  }

  // 境界门槛
  const realmLevel = await getRealm(userId);
  const required = Number(skill.realm_required ?? 0);
  if (realmLevel < required) {
    throw new ValidationError(
      `境界不足：修炼「${skill.name}」需要 ${realmTier(required).name}（${required} 阶）`
    );
  }

  // 升级消耗：floor(level_cost * 1.5^(level-1))
  const baseCost = Number(skill.level_cost ?? 100);
  const costExp = Math.floor(baseCost * Math.pow(1.5, level - 1));

  const realmState = await wuxingRealmRepository.findOrCreate(userId);
  if (Number(realmState.cultivation_exp) < costExp) {
    throw new ValidationError(
      `修为不足：升级「${skill.name}」需要 ${costExp} 修为，当前仅有 ${Math.floor(Number(realmState.cultivation_exp))}`
    );
  }

  await wuxingRealmRepository.consumeExp(userId, costExp);
  const newLevel = await idleRepository.levelUpMartialSkill(userId, skillId, maxLevel);

  // 战力重算（派生值）
  await powerService.recalcAndSave(userId);

  const after = await wuxingRealmRepository.findByUser(userId);

  return {
    success: true,
    message: `「${skill.name}」修炼至 ${newLevel} 级`,
    skillId,
    skillName: skill.name,
    level: newLevel,
    maxLevel,
    costExp,
    remainingExp: Math.floor(Number(after?.cultivation_exp ?? 0)),
  };
}

/**
 * 使用秘籍（解锁对应武学）
 */
export async function useManual(userId: string, manualId: string): Promise<UseManualResult> {
  const manual = await contentRepository.findManualById(manualId);
  if (!manual) {
    throw new NotFoundError(`秘籍不存在：${manualId}`);
  }

  const owned = await idleRepository.hasManual(userId, manualId);
  if (!owned) {
    throw new ValidationError(`尚未拥有「${manual.name}」`);
  }

  const realmLevel = await getRealm(userId);
  const required = Number(manual.realm_required ?? 0);
  if (realmLevel < required) {
    throw new ValidationError(
      `境界不足：研习「${manual.name}」需要 ${realmTier(required).name}（${required} 阶）`
    );
  }

  // 组合秘籍：解锁全部包含的武学
  const skillIds: string[] = manual.skill_ids
    ? (typeof manual.skill_ids === 'string'
        ? JSON.parse(manual.skill_ids)
        : manual.skill_ids)
    : [manual.skill_id];

  const unlocked: string[] = [];
  for (const sid of skillIds) {
    const already = await idleRepository.hasMartialSkill(userId, sid);
    if (!already) {
      await idleRepository.grantMartialSkill(userId, sid);
      unlocked.push(sid);
    }
  }

  await powerService.recalcAndSave(userId);

  const firstSkill = await contentRepository.findSkillById(skillIds[0]);

  return {
    success: true,
    message: unlocked.length > 0
      ? `研习「${manual.name}」，习得 ${unlocked.length} 门武学`
      : `「${manual.name}」中的武学你已全部习得`,
    manualId,
    manualName: manual.name,
    skillId: skillIds[0],
    skillName: firstSkill?.name ?? '',
  };
}

/**
 * 获取玩家战力构成
 */
export async function getPower(userId: string): Promise<PowerBreakdown> {
  return powerService.recalcAndSave(userId);
}
