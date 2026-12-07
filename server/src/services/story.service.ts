import { contentRepository } from '../models/content.repository';
import { idleRepository } from '../models/idle.repository';
import { wuxingRealmRepository } from '../models/wuxing-realm.repository';
import { userRepository } from '../models/user.repository';
import { powerService } from './power.service';
import { realmTier } from '../content/realms';
import { ValidationError, NotFoundError } from '../utils/errors';

/**
 * 剧情服务（Phase 3.3）
 *
 * 60 章主线的内容结构在 content/chapters.ts 中生成（306 个节点），
 * 本服务负责：
 *   - 读取章节与节点（带玩家进度）
 *   - 推进剧情节点（选择选项 → 发奖 → 记录进度）
 *   - 解锁下一章
 */

/** 章节视图 */
export interface ChapterView {
  id: string;
  name: string;
  description: string;
  chapterNo: number;
  arc: string;
  realmRequired: number;
  mapId: string;
  /** 是否已解锁 */
  unlocked: boolean;
  /** 是否已完成（全部节点已推进） */
  completed: boolean;
  /** 已完成节点数 */
  completedNodes: number;
  /** 总节点数 */
  totalNodes: number;
  /** 锁定的原因 */
  lockedReason?: string;
}

/** 剧情节点视图 */
export interface StoryView {
  id: string;
  chapterId: string;
  chapterNo: number;
  seq: number;
  name: string;
  content: string;
  scene: string;
  isBoss: boolean;
  realmRequired: number;
  /** 是否已完成 */
  completed: boolean;
  /** 玩家选择的选项 id */
  chosenOptionId: string | null;
  /** 是否可选（境界/战力门槛是否满足） */
  selectable: boolean;
  /** 不可选原因 */
  lockedReason?: string;
  /** 选项列表（隐藏选项标记出来） */
  options: Array<{
    id: string;
    text: string;
    result: string;
    reward: any;
    hidden: boolean;
    /** 是否满足门槛 */
    available: boolean;
    lockedReason?: string;
  }>;
  /** 节点奖励 */
  reward: any;
}

/** 推进结果 */
export interface StoryAdvanceResult {
  success: boolean;
  message: string;
  storyId: string;
  optionId: string;
  /** 结果叙述 */
  result: string;
  /** 获得的奖励 */
  rewards: {
    exp: number;
    silver: number;
    gold: number;
    qi: number;
    itemId?: string;
  };
  /** 是否推进到了下一个节点 */
  nextStoryId: string | null;
}

export class StoryService {
  /**
   * 读取玩家可玩的章节列表
   */
  async getChapters(userId: string): Promise<ChapterView[]> {
    const chapters = await contentRepository.findAllChapters();
    const completedIds = new Set(await idleRepository.findCompletedStoryIds(userId));
    const realmLevel = (await wuxingRealmRepository.findByUser(userId))?.realm_level ?? 0;

    const views: ChapterView[] = [];

    for (const ch of chapters) {
      const stories = await contentRepository.findStoriesByChapter(ch.id);
      const completedNodes = stories.filter((s) => completedIds.has(s.id)).length;
      const totalNodes = stories.length;

      // 解锁规则：第 1 章默认解锁；后续章需要前一章完成
      const prev = chapters.find((c) => c.chapter_no === ch.chapter_no - 1);
      let unlocked = true;
      let lockedReason: string | undefined;

      if (prev) {
        const prevStories = await contentRepository.findStoriesByChapter(prev.id);
        const prevCompleted = prevStories.filter((s) => completedIds.has(s.id)).length;
        if (prevCompleted < prevStories.length) {
          unlocked = false;
          lockedReason = `需先完成第 ${prev.chapter_no} 章「${prev.name}」`;
        }
      }

      if (unlocked && realmLevel < Number(ch.realm_required ?? 0)) {
        unlocked = false;
        lockedReason = `境界不足，需「${realmTier(Number(ch.realm_required)).name}」`;
      }

      views.push({
        id: ch.id,
        name: ch.name,
        description: ch.description,
        chapterNo: Number(ch.chapter_no),
        arc: ch.arc,
        realmRequired: Number(ch.realm_required ?? 0),
        mapId: ch.map_id,
        unlocked,
        completed: totalNodes > 0 && completedNodes >= totalNodes,
        completedNodes,
        totalNodes,
        lockedReason,
      });
    }

    return views;
  }

  /**
   * 读取某章的剧情节点
   */
  async getStoriesByChapter(userId: string, chapterId: string): Promise<StoryView[]> {
    const chapters = await contentRepository.findAllChapters();
    const chapter = chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      throw new NotFoundError(`章节不存在：${chapterId}`);
    }

    const realmLevel = (await wuxingRealmRepository.findByUser(userId))?.realm_level ?? 0;
    const completedIds = new Set(await idleRepository.findCompletedStoryIds(userId));
    const progress = await idleRepository.findStoryProgressByChapter(userId, Number(chapter.chapter_no));
    const progressMap = new Map(progress.map((p) => [p.story_id, p.option_id]));
    const breakdown = await powerService.recalcAndSave(userId);

    const stories = await contentRepository.findStoriesByChapter(chapterId);
    const views: StoryView[] = [];

    for (const s of stories) {
      const completed = completedIds.has(s.id);
      const required = Number(s.realm_required ?? 0);
      let selectable = !completed && realmLevel >= required;
      let lockedReason: string | undefined;
      if (!selectable && !completed) {
        lockedReason = `境界不足，需「${realmTier(required).name}」`;
      }

      const rawOptions = typeof s.options_json === 'string'
        ? JSON.parse(s.options_json)
        : (s.options_json ?? []);

      const options = rawOptions.map((o: any) => {
        const needPower = Number(o.requirePower ?? 0);
        const needRealm = Number(o.requireRealm ?? 0);
        let available = true;
        let oLocked: string | undefined;
        if (needPower > 0 && breakdown.power < needPower) {
          available = false;
          oLocked = `战力需 ${needPower}（当前 ${breakdown.power}）`;
        }
        if (needRealm > 0 && realmLevel < needRealm) {
          available = false;
          oLocked = `境界需 ${needRealm} 阶`;
        }
        return {
          id: o.id,
          text: o.text,
          result: o.result,
          reward: o.reward ?? null,
          hidden: !!o.hidden,
          available,
          lockedReason: oLocked,
        };
      });

      views.push({
        id: s.id,
        chapterId: s.chapter_id,
        chapterNo: Number(s.chapter_no),
        seq: Number(s.seq),
        name: s.name,
        content: s.content,
        scene: s.scene ?? '',
        isBoss: Number(s.is_boss) === 1,
        realmRequired: required,
        completed,
        chosenOptionId: progressMap.get(s.id) ?? null,
        selectable,
        lockedReason,
        options,
        reward: typeof s.reward_json === 'string' ? JSON.parse(s.reward_json) : s.reward_json,
      });
    }

    return views;
  }

  /**
   * 推进剧情节点（选择选项）
   */
  async advance(
    userId: string,
    storyId: string,
    optionId: string
  ): Promise<StoryAdvanceResult> {
    const story = await contentRepository.findStoryById(storyId);
    if (!story) {
      throw new NotFoundError(`剧情节点不存在：${storyId}`);
    }

    const completedIds = await idleRepository.findCompletedStoryIds(userId);
    if (completedIds.includes(storyId)) {
      throw new ValidationError('该剧情节点已完成');
    }

    const realmLevel = (await wuxingRealmRepository.findByUser(userId))?.realm_level ?? 0;
    const required = Number(story.realm_required ?? 0);
    if (realmLevel < required) {
      throw new ValidationError(
        `境界不足：需要「${realmTier(required).name}」（${required} 阶），当前为「${realmTier(realmLevel).name}」`
      );
    }

    const rawOptions = typeof story.options_json === 'string'
      ? JSON.parse(story.options_json)
      : (story.options_json ?? []);
    const option = rawOptions.find((o: any) => o.id === optionId);
    if (!option) {
      throw new ValidationError(`选项不存在：${optionId}`);
    }

    // 战力门槛
    const breakdown = await powerService.recalcAndSave(userId);
    const needPower = Number(option.requirePower ?? 0);
    if (needPower > 0 && breakdown.power < needPower) {
      throw new ValidationError(
        `战力不足：该选项需要 ${needPower} 战力，当前 ${breakdown.power}`
      );
    }
    const needRealm = Number(option.requireRealm ?? 0);
    if (needRealm > 0 && realmLevel < needRealm) {
      throw new ValidationError(`境界不足：该选项需要 ${needRealm} 阶`);
    }

    // 汇总奖励：选项奖励 + 节点奖励（Boss）
    const optionReward = option.reward ?? {};
    const nodeReward = typeof story.reward_json === 'string'
      ? JSON.parse(story.reward_json)
      : (story.reward_json ?? {});

    const rewards = {
      exp: Number(optionReward.exp ?? 0) + Number(nodeReward.exp ?? 0),
      silver: Number(optionReward.silver ?? 0) + Number(nodeReward.silver ?? 0),
      gold: Number(optionReward.gold ?? 0) + Number(nodeReward.gold ?? 0),
      qi: Number(optionReward.qi ?? 0) + Number(nodeReward.qi ?? 0),
      itemId: optionReward.itemId ?? nodeReward.itemId,
    };

    // 发奖
    if (rewards.qi > 0) {
      await wuxingRealmRepository.addExp(userId, rewards.qi);
    }
    if (rewards.silver > 0) {
      await userRepository.addSilver(userId, rewards.silver);
    }
    if (rewards.gold > 0) {
      await userRepository.addGold(userId, rewards.gold);
    }

    // 记录进度
    await idleRepository.completeStoryNode(
      userId,
      storyId,
      Number(story.chapter_no),
      optionId
    );

    // 找到下一个节点
    const siblings = await contentRepository.findStoriesByChapter(story.chapter_id);
    const idx = siblings.findIndex((s) => s.id === storyId);
    const next = idx >= 0 ? siblings[idx + 1] : null;

    return {
      success: true,
      message: '剧情推进',
      storyId,
      optionId,
      result: option.result ?? '',
      rewards,
      nextStoryId: next?.id ?? null,
    };
  }

  /**
   * 当前应推进的节点（玩家进入某章时的「继续」入口）
   */
  async getCurrentNode(userId: string, chapterId: string): Promise<StoryView | null> {
    const views = await this.getStoriesByChapter(userId, chapterId);
    const pending = views.find((v) => !v.completed);
    return pending ?? null;
  }
}

export const storyService = new StoryService();
