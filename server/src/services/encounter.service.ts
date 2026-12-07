import { contentRepository } from '../models/content.repository';
import { idleRepository } from '../models/idle.repository';
import { wuxingRealmRepository } from '../models/wuxing-realm.repository';
import { userRepository } from '../models/user.repository';
import { realmTier } from '../content/realms';

/**
 * 奇遇服务（Phase 3.3）
 *
 * 奇遇在玩家进入副本/结算时按概率触发：
 *   - 唯一奇遇（is_unique）只触发一次
 *   - 非唯一奇遇每次按概率判定
 *   - 条件：境界区间 + 地图
 */

/** 奇遇触发结果 */
export interface EncounterTriggerResult {
  /** 是否触发 */
  triggered: boolean;
  /** 触发的奇遇 */
  encounter?: {
    id: string;
    name: string;
    description: string;
    outcome: string;
    options: Array<{
      id: string;
      text: string;
      result: string;
      reward: any;
    }>;
  };
  /** 概率判定值（用于调试） */
  roll?: number;
}

export class EncounterService {
  /**
   * 在指定地图尝试触发奇遇
   */
  async tryTrigger(
    userId: string,
    mapId: string | null,
    realmLevel: number
  ): Promise<EncounterTriggerResult> {
    const encounters = await contentRepository.findAllEncounters();
    const triggered = new Set(await idleRepository.findTriggeredEncounterIds(userId));

    // 过滤出满足条件且未触发的唯一奇遇 + 全部可重复奇遇
    const candidates = encounters.filter((e) => {
      const cond = typeof e.condition_json === 'string'
        ? JSON.parse(e.condition_json)
        : (e.condition_json ?? {});
      const realmMin = Number(cond.realmMin ?? 0);
      const realmMax = Number(cond.realmMax ?? 14);
      if (realmLevel < realmMin || realmLevel > realmMax) return false;
      if (cond.mapId && cond.mapId !== mapId) return false;
      if (Number(e.is_unique) === 1 && triggered.has(e.id)) return false;
      return true;
    });

    if (candidates.length === 0) {
      return { triggered: false };
    }

    // 逐个按概率判定
    for (const e of candidates) {
      const cond = typeof e.condition_json === 'string'
        ? JSON.parse(e.condition_json)
        : (e.condition_json ?? {});
      const probability = Number(cond.probability ?? 0.1);
      const roll = Math.random();
      if (roll >= probability) continue;

      const options = typeof e.options_json === 'string'
        ? JSON.parse(e.options_json)
        : (e.options_json ?? []);

      return {
        triggered: true,
        roll,
        encounter: {
          id: e.id,
          name: e.name,
          description: e.description,
          outcome: e.outcome ?? '',
          options: options.map((o: any) => ({
            id: o.id,
            text: o.text,
            result: o.result,
            reward: o.reward ?? null,
          })),
        },
      };
    }

    return { triggered: false };
  }

  /**
   * 选择奇遇选项并发奖
   */
  async choose(
    userId: string,
    encounterId: string,
    optionId: string
  ): Promise<{ success: boolean; message: string; result: string; rewards: any }> {
    const encounter = await contentRepository.findEncounterById(encounterId);
    if (!encounter) {
      return { success: false, message: '奇遇不存在', result: '', rewards: null };
    }

    const already = await idleRepository.hasEncounter(userId, encounterId);
    if (already) {
      return { success: false, message: '该奇遇已触发过', result: '', rewards: null };
    }

    const options = typeof encounter.options_json === 'string'
      ? JSON.parse(encounter.options_json)
      : (encounter.options_json ?? []);
    const option = options.find((o: any) => o.id === optionId);
    if (!option) {
      return { success: false, message: '选项不存在', result: '', rewards: null };
    }

    const reward = option.reward ?? {};
    const rewards = {
      exp: Number(reward.exp ?? 0),
      silver: Number(reward.silver ?? 0),
      gold: Number(reward.gold ?? 0),
      qi: Number(reward.qi ?? 0),
      itemId: reward.itemId,
    };

    if (rewards.qi > 0) {
      await wuxingRealmRepository.addExp(userId, rewards.qi);
    }
    if (rewards.silver > 0) {
      await userRepository.addSilver(userId, rewards.silver);
    }
    if (rewards.gold > 0) {
      await userRepository.addGold(userId, rewards.gold);
    }

    // 记录触发（唯一奇遇据此保证只触发一次）
    await idleRepository.recordEncounter(userId, encounterId, optionId);

    return {
      success: true,
      message: '奇遇已结算',
      result: option.result ?? '',
      rewards,
    };
  }

  /**
   * 列出玩家可触发的奇遇（供客户端展示奇遇图鉴）
   */
  async listEncounters(userId: string) {
    const encounters = await contentRepository.findAllEncounters();
    const triggered = new Set(await idleRepository.findTriggeredEncounterIds(userId));
    const realmLevel = (await wuxingRealmRepository.findByUser(userId))?.realm_level ?? 0;

    return encounters.map((e) => {
      const cond = typeof e.condition_json === 'string'
        ? JSON.parse(e.condition_json)
        : (e.condition_json ?? {});
      const realmMin = Number(cond.realmMin ?? 0);
      const realmMax = Number(cond.realmMax ?? 14);
      const inRealm = realmLevel >= realmMin && realmLevel <= realmMax;
      const options = typeof e.options_json === 'string'
        ? JSON.parse(e.options_json)
        : (e.options_json ?? []);
      return {
        id: e.id,
        name: e.name,
        description: e.description,
        outcome: e.outcome ?? '',
        isUnique: Number(e.is_unique) === 1,
        triggered: triggered.has(e.id),
        probability: Number(cond.probability ?? 0),
        realmMin,
        realmMax,
        realmRange: `${realmTier(realmMin).name} - ${realmTier(realmMax).name}`,
        available: inRealm && !(Number(e.is_unique) === 1 && triggered.has(e.id)),
        options: options.map((o: any) => ({
          id: o.id,
          text: o.text,
          reward: o.reward ?? null,
        })),
      };
    });
  }
}

export const encounterService = new EncounterService();
