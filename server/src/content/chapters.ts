import { ChapterDef, StoryDef, StoryOptionDef } from './types';
import { CHAPTER_DEFS } from './maps';

/**
 * 60 章剧情节点生成
 *
 * 每章 5-6 个节点：Boss 节点为每章最后一个（每 10 章的章末为「大 Boss」）。
 * 剧情节点用模板化叙述 + 分支选项生成，保证：
 *   - 每章至少 1 个隐藏选项（对应竞品的「隐藏武学」）
 *   - 选项按战力门槛分档（requirePower），让高战力玩家有专属路线
 */

/** 节点模板：按大弧划分不同叙事风格 */
interface ArcStyle {
  arc: string;
  /** 开场白模板，{p} = 场景 */
  openings: string[];
  /** 冲突句 */
  conflicts: string[];
  /** 结果句 */
  outcomes: string[];
  /** 选项动作 */
  actions: string[];
}

const ARC_STYLES: ArcStyle[] = [
  {
    arc: '烟雨江南',
    openings: [
      '细雨敲在青瓦上，{p}的巷口灯笼被风吹得摇晃。',
      '你踏进{p}，青石板还留着昨夜的雨痕。',
      '傍晚的{p}起了雾，船娘的号子从河面传来。',
    ],
    conflicts: [
      '一个捂着伤口的人拦住你：「有人在跟踪我。」',
      '巷子深处传来兵刃相击声，有人低喝：「围住他！」',
      '茶棚里的闲汉忽然噤声，目光一齐看向你。',
    ],
    outcomes: [
      '你把那人送到了医馆，对方塞给你一封信。',
      '追兵散去，地上只剩一枚掉落的长命锁。',
      '那闲汉起身一礼，桌上多了一封没有落款的信。',
    ],
    actions: ['拔剑', '暗中观察', '上前询问', '设下埋伏', '不掺和'],
  },
  {
    arc: '华山论剑',
    openings: [
      '{p}的云海翻涌，险道只有一线。',
      '你在{p}遇上两个人正在比剑，谁也没想让路。',
      '夜里的{p}冷得像铁，风里全是要杀人的意思。',
    ],
    conflicts: [
      '持剑人道：「你也是来问剑的？」',
      '一块山石后传来低语：「掌门吩咐，谁都不能上山。」',
      '两人同时出手，剑气把山道削去三尺。',
    ],
    outcomes: [
      '你从交手的缝隙中穿过，剑意留在了身上。',
      '那两人停手，其中一个对你点了点头。',
      '掌门没有出现，但你拿到了一枚令牌。',
    ],
    actions: ['以剑会友', '退避三舍', '偷袭其中一人', '观其破绽'],
  },
  {
    arc: '大漠孤烟',
    openings: [
      '{p}的风裹着沙粒，打在脸上生疼。',
      '商队在{p}停下，镖头说前面不太平。',
      '正午的{p}热得让人睁不开眼，骆驼的铃铛却停了。',
    ],
    conflicts: [
      '沙丘后转出十余骑，为首的用刀背拍着马鞍。',
      '有人倒在沙上，手指还在动。',
      '远处有狼嚎，但追你的不是狼。',
    ],
    outcomes: [
      '沙匪散了，商队的人对你千恩万谢。',
      '你从沙里挖出一柄断刀，刀柄上刻着旧标记。',
      '追兵退了，留下一地药瓶——有人早就在这里等着。',
    ],
    actions: ['纵马迎战', '策马突围', '设伏诱敌', '护住商队'],
  },
  {
    arc: '四海江湖',
    openings: [
      '{p}的江面上起了大雾，桅灯只照得见三尺。',
      '你登上{p}，甲板上的水手都不看你的脸。',
      '运河两岸挂满了灯，龙旗在{p}上空展开。',
    ],
    conflicts: [
      '一个白衣人挡在舱门前：「船票，留下。」',
      '甲板下传来挣扎声，有人在被装箱。',
      '对面船上亮起火把，对方在喊话。',
    ],
    outcomes: [
      '白衣人让开路，你欠下一个人情。',
      '箱子里的人还活着，你得到了一个名字。',
      '两船相撞，你落在了甲板上。',
    ],
    actions: ['亮明身份', '动手', '交涉', '潜入舱底'],
  },
  {
    arc: '雪山之巅',
    openings: [
      '{p}的雪厚得没过了脚踝，四周静得能听见雪落。',
      '你在{p}遇到一个背着钟的人。',
      '{p}的山洞口结着冰，冰后透出火光。',
    ],
    conflicts: [
      '钟声忽然响了一下——这里明明没有钟。',
      '一个声音说：「你身上有很重的煞气。」',
      '雪地上有一行脚印，走进了不该有人的方向。',
    ],
    outcomes: [
      '你循声找到一处石室，里面只有一盏灯。',
      '那人没有再说话，但让开了路。',
      '脚印通向一处祭坛，祭坛上有人等你很久了。',
    ],
    actions: ['追问', '硬闯', '静坐调息', '点燃火把'],
  },
  {
    arc: '古堡禁地',
    openings: [
      '{p}的石门上刻满了字，最下面一行是血写的。',
      '你站在{p}前，铜环上锈迹斑斑，却有新的指印。',
      '{p}深处传来钟声——和雪山那口钟一模一样。',
    ],
    conflicts: [
      '阴影里走出一个人：「三十年了，终于等到你。」',
      '身后的门自己关上了。',
      '地上躺着几具尸体，都是武林好手。',
    ],
    outcomes: [
      '那人说：「进去吧，你本来就该来的。」',
      '你在门缝处找到了另一个出口。',
      '你击碎了挡路的东西，也惊醒了里面的存在。',
    ],
    actions: ['推门而入', '与他交谈', '先行一步', '毁其根本'],
  },
];

/** 节点奖励档位 */
const REWARD_TIERS = [
  { exp: 40, silver: 60, qi: 100 },
  { exp: 80, silver: 140, qi: 240 },
  { exp: 140, silver: 260, qi: 480 },
  { exp: 220, silver: 420, qi: 800 },
  { exp: 340, silver: 700, qi: 1300 },
];

/** 章节所属大弧的样式 */
function styleFor(arc: string): ArcStyle {
  return ARC_STYLES.find((s) => s.arc === arc) ?? ARC_STYLES[0];
}

/** 生成一段稳定的伪随机数（按 seed 决定），保证内容可复现 */
function seeded(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/**
 * 生成单章的剧情节点
 */
function buildChapterStories(chapter: ChapterDef, chapterIndex: number): StoryDef[] {
  const style = styleFor(chapter.arc);
  const isBossChapter = chapter.chapterNo % 10 === 0;
  const nodeCount = isBossChapter ? 6 : 5;
  const stories: StoryDef[] = [];

  for (let i = 0; i < nodeCount; i++) {
    const seq = i + 1;
    const seed = chapter.chapterNo * 100 + i;
    const isLast = i === nodeCount - 1;
    // 每章最后一个节点为 Boss（每 10 章为「大 Boss」）
    const isBoss = isLast;
    const tierIndex = Math.min(REWARD_TIERS.length - 1, isBoss ? 3 + (chapterIndex % 2) : i);

    const scene = chapter.name;
    const opening = style.openings[Math.floor(seeded(seed) * style.openings.length)];
    const conflict = style.conflicts[Math.floor(seeded(seed + 1) * style.conflicts.length)];
    const outcome = style.outcomes[Math.floor(seeded(seed + 2) * style.outcomes.length)];

    const content = isBoss
      ? `${opening}${conflict}这一战避无可避——${chapter.name}的守关人挡在门前。`
      : `${opening}${conflict}`;

    const options: StoryOptionDef[] = [];
    const actionCount = isBoss ? 4 : 3;

    for (let a = 0; a < actionCount; a++) {
      const action = style.actions[Math.floor(seeded(seed * 10 + a) * style.actions.length)];
      const tier = REWARD_TIERS[Math.min(REWARD_TIERS.length - 1, tierIndex + (a > 1 ? 1 : 0))];
      const option: StoryOptionDef = {
        id: `opt_${chapter.chapterNo}_${seq}_${a}`,
        text: action,
        result: isBoss
          ? `你以「${action}」应战，一战之后，${outcome}`
          : `${action}之后，${outcome}`,
        reward: {
          exp: tier.exp,
          silver: tier.silver,
          qi: tier.qi,
        },
      };
      // 战力门槛分档：给高战力玩家专属路线
      if (a === actionCount - 1) {
        option.requirePower = 200 + chapter.chapterNo * 60;
        option.text = `${action}（需要高深修为）`;
      }
      options.push(option);
    }

    // 每章至少一个隐藏选项（对应竞品的隐藏武学）
    options.push({
      id: `opt_${chapter.chapterNo}_${seq}_hidden`,
      text: '追查暗处的线索',
      result: '你在不起眼的角落发现了一处暗格——原来如此。',
      hidden: true,
      reward: {
        exp: REWARD_TIERS[tierIndex].exp * 2,
        silver: REWARD_TIERS[tierIndex].silver * 2,
        qi: REWARD_TIERS[tierIndex].qi * 2,
      },
    });

    stories.push({
      id: `st_${chapter.chapterNo}_${seq}`,
      chapterId: chapter.id,
      chapterNo: chapter.chapterNo,
      seq,
      name: isBoss ? `${chapter.name}·终` : `${chapter.name}·${seq}`,
      content,
      scene,
      options,
      isBoss,
      realmRequired: chapter.realmRequired,
      reward: isBoss
        ? {
            exp: REWARD_TIERS[tierIndex].exp * 3,
            silver: REWARD_TIERS[tierIndex].silver * 3,
            qi: REWARD_TIERS[tierIndex].qi * 3,
          }
        : undefined,
    });
  }

  return stories;
}

/** 生成全部 60 章的剧情节点 */
export function buildStories(): StoryDef[] {
  const all: StoryDef[] = [];
  CHAPTER_DEFS.forEach((chapter, index) => {
    all.push(...buildChapterStories(chapter, index));
  });
  return all;
}
