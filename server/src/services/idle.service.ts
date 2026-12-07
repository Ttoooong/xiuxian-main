import { contentRepository } from '../models/content.repository';
import { idleRepository, UserIdleState } from '../models/idle.repository';
import { userRepository } from '../models/user.repository';
import { withTransaction } from '../models/database';
import db from '../models/database';
import { powerService } from './power.service';
import { ValidationError, NotFoundError, ForbiddenError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * 放置结算服务
 *
 * 结算模型：compute-on-read 增量法
 *   玩家每次上线时，按 (now - last_settled_at) 补算修为。
 *   不新增定时任务 → 多实例部署天然安全（无重复加成的 cron race）。
 *
 * 离线时长上限：默认 12 小时，避免挂机数周一次结算给出巨额修为。
 *
 * 修为公式：
 *   minutes = min(Δ秒 / 60, 上限分钟)
 *   rate    = qi_rate × (1 + Σ武学 qi_rate 加成 / 100)
 *   exp    += minutes × rate
 */

const OFFLINE_CAP_HOURS = 12;

export interface IdleStatus {
  cultivationExp: number;
  power: number;
  attack: number;
  defense: number;
  hp: number;
  qiRate: number;
  currentMap: string | null;
  currentDungeon: string | null;
  /** 本次结算计入的离线分钟数 */
  settledMinutes: number;
  /** 本次结算获得的修为 */
  gainedExp: number;
  /** 离线上限是否触发 */
  capped: boolean;
  lastSettledAt: Date | null;
  pendingDungeonEndsAt: Date | null;
}

export interface IdleSnapshot extends IdleStatus {
  realmLevel: number;
  realmName: string;
  sectId: string | null;
  nextDungeon: { dungeonId: string; name: string; endsAt: Date } | null;
}

/** 玩家当前境界（复用既有 user_cultivation 表） */
async function getRealm(userId: string): Promise<{ level: number; name: string }> {
  const row = await db.get(
    'SELECT realm_level, realm_name FROM user_cultivation WHERE user_id = ?',
    [userId],
  );
  if (!row) return { level: 0, name: '凡人' };
  return {
    level: Number(row.realm_level) || 0,
    name: row.realm_name || '凡人',
  };
}

/**
 * 玩家所属的江湖门派（game_sects）。
 *
 * 注意：既有 sects/sect_members 表是「玩家自建宗门」，与《这就是江湖》的门派
 * 不是一回事，因此这里读的是独立的 player_faction 关联（见 user_faction 表）。
 */
async function getSectId(userId: string): Promise<string | null> {
  const row = await db.get(
    'SELECT faction_id FROM user_faction WHERE user_id = ?',
    [userId],
  );
  return row ? row.faction_id : null;
}

/**
 * 结算玩家的离线收益。
 * 幂等：同一时刻重复调用只会生效一次（乐观锁）。
 */
export async function settleIdle(userId: string): Promise<IdleSnapshot> {
  const state = await idleRepository.findOrCreate(userId);
  const now = new Date();

  const realm = await getRealm(userId);
  const sectId = await getSectId(userId);

  // 计算时间差
  const lastSettled = state.last_settled_at ?? now;
  const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - lastSettled.getTime()) / 1000));
  const capSeconds = OFFLINE_CAP_HOURS * 3600;
  const countedSeconds = Math.min(elapsedSeconds, capSeconds);
  const countedMinutes = countedSeconds / 60;
  const capped = elapsedSeconds > capSeconds;

  // 战力重算（派生值，每次整体重算）
  const breakdown = await powerService.compute(
    realm.level,
    sectId,
    await idleRepository.findMartialSkills(userId),
  );

  // 修为增量
  const qiRateMultiplier = 1 + breakdown.qiRate / 100;
  const gainedExp = Math.floor(countedMinutes * breakdown.qiRate * qiRateMultiplier);
  const newExp = state.cultivation_exp + gainedExp;

  // 落库：乐观锁保证并发下只有一方生效
  const applied = await withTransaction(async (tx) => {
    return idleRepository.settleWithLock(tx, userId, state.last_settled_at, {
      cultivationExp: newExp,
      power: breakdown.power,
      attack: breakdown.attack,
      defense: breakdown.defense,
      hp: breakdown.hp,
      qiRate: breakdown.qiRate,
      lastSettledAt: now,
    });
  });

  if (!applied) {
    // 别的实例已经结算过了，重新读一次状态返回
    const fresh = await idleRepository.findOrCreate(userId);
    return buildSnapshot(fresh, realm, sectId, 0, 0, false);
  }

  // 副本到点结算
  let pendingDungeonEndsAt = state.pending_dungeon_ends_at;
  if (state.current_dungeon && state.pending_dungeon_ends_at) {
    const endsAt = new Date(state.pending_dungeon_ends_at);
    if (endsAt.getTime() <= now.getTime()) {
      await completeDungeonRun(userId, state.current_dungeon);
      await idleRepository.setCurrentDungeon(userId, '', null);
      pendingDungeonEndsAt = null;
    }
  }

  const fresh = await idleRepository.findOrCreate(userId);
  return buildSnapshot(fresh, realm, sectId, countedMinutes, gainedExp, capped);
}

function buildSnapshot(
  state: UserIdleState,
  realm: { level: number; name: string },
  sectId: string | null,
  settledMinutes: number,
  gainedExp: number,
  capped: boolean,
): IdleSnapshot {
  return {
    realmLevel: realm.level,
    realmName: realm.name,
    sectId,
    cultivationExp: state.cultivation_exp,
    power: state.power,
    attack: state.attack,
    defense: state.defense,
    hp: state.hp,
    qiRate: state.qi_rate,
    currentMap: state.current_map,
    currentDungeon: state.current_dungeon || null,
    settledMinutes: Math.round(settledMinutes),
    gainedExp,
    capped,
    lastSettledAt: state.last_settled_at,
    pendingDungeonEndsAt: state.pending_dungeon_ends_at,
    nextDungeon: null,
  };
}

/**
 * 完成一次副本挑战。
 * 产出修为 + 银两 + 可能的秘籍/道具掉落。
 */
async function completeDungeonRun(userId: string, dungeonId: string): Promise<void> {
  const dungeon = await contentRepository.findDungeonById(dungeonId);
  if (!dungeon) return;

  const realm = await getRealm(userId);
  // 境界不足则副本挑战失败，没有收益
  if (dungeon.required_realm > realm.level) return;

  const today = new Date().toISOString().slice(0, 10);
  const runCount = await idleRepository.findDungeonRunCount(userId, dungeonId, today);
  if (runCount >= dungeon.max_daily_runs) return;

  const state = await idleRepository.findOrCreate(userId);
  const gainedExp = dungeon.base_exp_reward;
  const gainedSilver = dungeon.base_silver;

  await idleRepository.incrementDungeonRun(userId, dungeonId, today, {
    exp: gainedExp,
    silver: gainedSilver,
  });

  await idleRepository.setCultivationExp(userId, state.cultivation_exp + gainedExp);

  // 银两入账（原先只记进 last_reward_json，玩家实际没拿到钱）
  if (gainedSilver > 0) {
    await userRepository.addSilver(userId, gainedSilver);
  }

  // 掉落判定
  let dropJson: Array<{ itemId: string; chance: number; qty: number }> = [];
  try {
    dropJson = dungeon.drop_json ? JSON.parse(dungeon.drop_json) : [];
  } catch {
    dropJson = [];
  }
  for (const drop of dropJson) {
    if (Math.random() > drop.chance) continue;
    // 秘籍掉落：解锁对应武学
    if (drop.itemId.startsWith('man_')) {
      const manual = await contentRepository.findManualById(drop.itemId);
      if (!manual) continue;
      await idleRepository.grantManual(userId, manual.id);
      await idleRepository.grantMartialSkill(userId, manual.skill_id);
    } else {
      // 既有道具（artifact/pill/herb）走 user_artifacts 等表，此处只记录数量
      logger.info(`[idle] 副本 ${dungeonId} 掉落道具 ${drop.itemId} x${drop.qty}`);
    }
  }
}

/**
 * 进入副本（挂机挑战）。
 * 副本耗时由 duration_seconds 决定，到点后由 settleIdle 结算。
 */
export async function enterDungeon(userId: string, dungeonId: string): Promise<IdleSnapshot> {
  const dungeon = await contentRepository.findDungeonById(dungeonId);
  if (!dungeon) throw new NotFoundError('副本不存在');

  const realm = await getRealm(userId);
  if (dungeon.required_realm > realm.level) {
    throw new ForbiddenError(`境界不足，需要 ${dungeon.required_realm} 阶`);
  }

  // 先结算已有收益，避免时长计算起点错误
  await settleIdle(userId);

  const today = new Date().toISOString().slice(0, 10);
  const runCount = await idleRepository.findDungeonRunCount(userId, dungeonId, today);
  if (runCount >= dungeon.max_daily_runs) {
    throw new ValidationError(`今日该副本挑战次数已用尽（${dungeon.max_daily_runs} 次）`);
  }

  const endsAt = new Date(Date.now() + dungeon.duration_seconds * 1000);
  await idleRepository.setCurrentDungeon(userId, dungeon.id, endsAt);

  const state = await idleRepository.findOrCreate(userId);
  const sectId = await getSectId(userId);
  const snapshot = buildSnapshot(state, realm, sectId, 0, 0, false);
  snapshot.nextDungeon = { dungeonId: dungeon.id, name: dungeon.name, endsAt };
  return snapshot;
}

/**
 * 修炼武学：消耗修为提升武学等级。
 * @param skillId game_skills.id
 */
export async function trainSkill(userId: string, skillId: string): Promise<{
  skillId: string;
  level: number;
  maxLevel: number;
  expSpent: number;
  expLeft: number;
}> {
  const skill = await contentRepository.findSkillById(skillId);
  if (!skill) throw new NotFoundError('武学不存在');

  const realm = await getRealm(userId);
  if (skill.required_realm > realm.level) {
    throw new ForbiddenError(`境界不足，需要 ${skill.required_realm} 阶`);
  }

  const owned = await idleRepository.findMartialSkills(userId);
  const mine = owned.find((s) => s.skill_id === skillId);
  if (!mine) throw new ForbiddenError('尚未习得该武学');

  if (mine.level >= skill.max_level) {
    throw new ValidationError('该武学已达最高等级');
  }

  // 升级所需修为随等级递增
  const expCost = Math.floor(skill.level_cost * Math.pow(1.5, mine.level - 1));

  const state = await idleRepository.findOrCreate(userId);
  if (state.cultivation_exp < expCost) {
    throw new ValidationError('修为不足，无法修炼');
  }

  const ok = await idleRepository.levelUpMartialSkill(userId, skillId, skill.max_level);
  if (!ok) throw new ValidationError('修炼失败');

  await idleRepository.setCultivationExp(userId, state.cultivation_exp - expCost);

  // 等级变了 → 战力必须重算
  await powerService.recalcAndSave(userId, realm.level, await getSectId(userId));

  const after = await idleRepository.findMartialSkills(userId);
  const newLevel = after.find((s) => s.skill_id === skillId)?.level ?? mine.level;

  return {
    skillId,
    level: newLevel,
    maxLevel: skill.max_level,
    expSpent: expCost,
    expLeft: Math.max(0, state.cultivation_exp - expCost),
  };
}

/**
 * 使用秘籍：解锁对应武学。
 */
export async function useManual(userId: string, manualId: string): Promise<{
  manualId: string;
  skillId: string;
  skillName: string;
  alreadyOwned: boolean;
}> {
  const manual = await contentRepository.findManualById(manualId);
  if (!manual) throw new NotFoundError('秘籍不存在');

  const realm = await getRealm(userId);
  if (manual.required_realm > realm.level) {
    throw new ForbiddenError(`境界不足，需要 ${manual.required_realm} 阶`);
  }

  const ownsManual = await idleRepository.hasManual(userId, manualId);
  if (!ownsManual) {
    throw new ForbiddenError('尚未拥有该秘籍');
  }

  const skill = await contentRepository.findSkillById(manual.skill_id);
  if (!skill) throw new NotFoundError('秘籍对应的武学不存在');

  const granted = await idleRepository.grantMartialSkill(userId, skill.id);

  // 解锁武学 → 战力重算
  await powerService.recalcAndSave(userId, realm.level, await getSectId(userId));

  return {
    manualId: manual.id,
    skillId: skill.id,
    skillName: skill.name,
    alreadyOwned: !granted,
  };
}
