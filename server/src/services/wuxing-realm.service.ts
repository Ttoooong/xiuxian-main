import {
  breakthroughSuccessRate,
  isMaxRealm,
  MAX_REALM_LEVEL,
  nextRealmTier,
  REALM_BASE,
  realmTier,
  RealmTier,
} from '../content/realms';
import { wuxingRealmRepository, WuxingRealmState } from '../models/wuxing-realm.repository';
import { ValidationError, NotFoundError } from '../utils/errors';

/**
 * 武侠境界服务（Phase 3.1）
 *
 * 突破流程：
 *   1. 校验当前阶未满级、修为足够
 *   2. 消耗修为（目标阶的 qiRequired）
 *   3. 按成功率判定（基础成功率 + 破境心得加成）
 *   4. 成功 → 升阶；失败 → 损失部分修为、增加破境心得
 *   5. 写入突破历史
 */

/** 突破结果 */
export interface BreakthroughResult {
  success: boolean;
  fromRealm: number;
  toRealm: number;
  fromName: string;
  toName: string;
  /** 本次实际成功率 */
  rate: number;
  /** 随机判定值（0-1），<= rate 即成功 */
  roll: number;
  /** 消耗的修为 */
  costExp: number;
  /** 失败时损失的修为 */
  lostExp: number;
  /** 失败时获得的破境心得 */
  insightGained: number;
  /** 剩余修为 */
  remainingExp: number;
  message: string;
  /** 突破后的属性（成功时） */
  stats?: { attack: number; defense: number; hp: number; qiRate: number };
}

export class WuxingRealmService {
  /**
   * 获取用户当前境界状态（不存在则创建）
   */
  async getState(userId: string): Promise<WuxingRealmState> {
    return wuxingRealmRepository.findOrCreate(userId);
  }

  /**
   * 获取当前境界 + 下一阶信息（供客户端展示）
   */
  async getRealmInfo(userId: string) {
    const state = await this.getState(userId);
    const current = realmTier(state.realm_level);
    const next = nextRealmTier(state.realm_level);

    return {
      realmLevel: state.realm_level,
      realmName: state.realm_name,
      stage: state.stage,
      stageName: current.stageName,
      cultivationExp: state.cultivation_exp,
      insight: state.insight,
      breakthroughAttempts: state.breakthrough_attempts,
      successCount: state.success_count,
      failCount: state.fail_count,
      maxLevel: MAX_REALM_LEVEL,
      isMax: isMaxRealm(state.realm_level),
      current: this.tierView(current),
      next: next ? this.tierView(next) : null,
      nextRate: next ? breakthroughSuccessRate(state.realm_level, state.insight) : null,
      stats: REALM_BASE[state.realm_level],
    };
  }

  /** 境界配置的客户端视图 */
  private tierView(tier: RealmTier) {
    return {
      level: tier.level,
      name: tier.name,
      nameEn: tier.nameEn,
      stage: tier.stage,
      stageName: tier.stageName,
      layerName: tier.layerName,
      description: tier.description,
      qiRequired: tier.qiRequired,
      successRate: tier.successRate,
      failureLossRate: tier.failureLossRate,
      insightPerFailure: tier.insightPerFailure,
      insightRateBonus: tier.insightRateBonus,
      sectAccessLevel: tier.sectAccessLevel,
      stats: REALM_BASE[tier.level],
    };
  }

  /**
   * 全部 15 阶配置（供客户端展示境界图）
   */
  getAllTiers() {
    return REALM_BASE.map((_, level) => this.tierView(realmTier(level)));
  }

  /**
   * 突破
   * @param bonus 额外成功率加成（丹药/装备/宠物），0-1
   */
  async breakthrough(userId: string, bonus = 0): Promise<BreakthroughResult> {
    const state = await this.getState(userId);

    if (isMaxRealm(state.realm_level)) {
      throw new ValidationError(`已达最高境界「${realmTier(MAX_REALM_LEVEL).name}」，无法继续突破`);
    }

    const next = nextRealmTier(state.realm_level)!;
    const current = realmTier(state.realm_level);

    if (state.cultivation_exp < next.qiRequired) {
      throw new ValidationError(
        `修为不足：突破「${next.name}」需要 ${next.qiRequired} 修为，当前仅有 ${state.cultivation_exp}`
      );
    }

    const rate = breakthroughSuccessRate(state.realm_level, state.insight, bonus);
    const roll = Math.random();

    // 消耗突破所需修为
    const costExp = next.qiRequired;
    await wuxingRealmRepository.consumeExp(userId, costExp);

    const success = roll <= rate;
    let lostExp = 0;
    let insightGained = 0;

    if (success) {
      await wuxingRealmRepository.applySuccess(
        userId, state.realm_level, next.level, next.name, next.stage
      );
      await wuxingRealmRepository.addBreakthroughRecord({
        user_id: userId,
        from_realm: state.realm_level,
        to_realm: next.level,
        success: true,
        roll,
        rate,
        cost_exp: costExp,
        lost_exp: 0,
        insight_gained: 0,
      });
    } else {
      // 失败：损失部分修为（不归零），并获得破境心得
      lostExp = Math.round(costExp * next.failureLossRate);
      if (lostExp > 0) {
        await wuxingRealmRepository.consumeExp(userId, lostExp);
      }
      insightGained = next.insightPerFailure > 0 ? Math.round(next.insightPerFailure * 100) : 1;
      await wuxingRealmRepository.applyFailure(userId, state.realm_level, insightGained);
      await wuxingRealmRepository.addBreakthroughRecord({
        user_id: userId,
        from_realm: state.realm_level,
        to_realm: next.level,
        success: false,
        roll,
        rate,
        cost_exp: costExp,
        lost_exp: lostExp,
        insight_gained: insightGained,
      });
    }

    const after = await this.getState(userId);

    return {
      success,
      fromRealm: state.realm_level,
      toRealm: next.level,
      fromName: current.name,
      toName: next.name,
      rate,
      roll,
      costExp,
      lostExp,
      insightGained,
      remainingExp: after.cultivation_exp,
      message: success
        ? `突破成功！你已晋升为「${next.name}」。`
        : `突破失败，道基受损（损失 ${lostExp} 修为）。破境心得 +${insightGained}，下次成功率提升。`,
      stats: success ? REALM_BASE[next.level] : undefined,
    };
  }

  /**
   * 突破历史
   */
  async getHistory(userId: string, limit = 20) {
    return wuxingRealmRepository.findBreakthroughHistory(userId, limit);
  }

  /**
   * 校验玩家是否达到指定境界
   */
  async hasReached(userId: string, required: number): Promise<boolean> {
    const state = await this.getState(userId);
    return state.realm_level >= required;
  }

  /**
   * 读取玩家当前境界阶（不创建）
   */
  async getRealmLevel(userId: string): Promise<number> {
    const state = await wuxingRealmRepository.findByUser(userId);
    return state?.realm_level ?? 0;
  }
}

export const wuxingRealmService = new WuxingRealmService();
