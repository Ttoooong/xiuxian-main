import { ChapterDef, StoryDef } from './types';

/**
 * 60 章主线 + 306 剧情节点
 *
 * 结构：6 个篇章 × 10 章 = 60 章，每章 5~6 个节点。
 * 节点模式：
 *   n1 场景引入
 *   n2 遭遇
 *   n3 转折
 *   n4 / n5 Boss（每 10 章一个大章）或 n4 收束
 *   n5 / n6 收束
 */

interface Arc {
  key: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  realm: number;
  /** 10 个章节名 */
  names: string[];
  /** 10 个场景名（与 names 对应） */
  scenes: string[];
}

const ARCS: Arc[] = [
  {
    key: 'zhongyuan', title: '中原风云', title_en: 'Storms of the Central Plains',
    summary: '中原武林暗流涌动，各方势力为一件秘宝明争暗斗。',
    summary_en: 'Undercurrents swirl as rival factions vie for a hidden treasure.',
    realm: 0,
    names: [
      '市井传闻', '镖局风波', '断魂岭上', '夜雨杀机', '铁布衫之谜',
      '镖旗招展', '山寨火起', '三尺青锋', '血溅清风寨', '中原盟主',
    ],
    scenes: [
      '青石长街', '龙门镖局', '断魂岭山道', '雨夜客栈', '老槐树下',
      '运河码头', '清风寨火场', '断桥', '清风寨残堡', '中原盟大帐',
    ],
  },
  {
    key: 'jiangnan', title: '江南烟雨', title_en: 'Misty Jiangnan',
    summary: '江南水乡表面繁华，暗地里漕运与世家争锋不休。',
    summary_en: 'Beneath the calm waters, clans and smugglers vie for dominance.',
    realm: 1,
    names: [
      '画舫夜话', '水寇来袭', '漕帮令', '沈家刀', '雨夜杀机',
      '医仙之约', '蛊虫惊魂', '画舫沉没', '漕帮总堂', '江南盟主',
    ],
    scenes: [
      '秦淮画舫', '芦花荡口', '漕帮码头', '沈府演武场', '乌篷小船',
      '回春药庐', '瘴气迷谷', '太湖深处', '漕帮总舵', '望川岛',
    ],
  },
  {
    key: 'xiliang', title: '西凉风雪', title_en: 'Wind and Snow of West Liang',
    summary: '戈壁马帮与孤行刀客在西凉相遇，旧日恩怨浮出水面。',
    summary_en: 'Caravan guards and lone blades cross paths in the western wastes.',
    realm: 2,
    names: [
      '黄沙驿道', '马帮围杀', '雪谷初见', '断壁剑气', '风雪夜谈',
      '寒水盟约', '沙匪来袭', '雪刀重现', '断壁崖顶', '西凉盟主',
    ],
    scenes: [
      '戈壁驿站', '沙暴之中', '流雪谷口', '断壁崖', '驿道酒家',
      '寒水塘畔', '大漠孤烟', '流雪深处', '断壁绝顶', '西凉盟帐',
    ],
  },
  {
    key: 'jingchu', title: '荆楚巫蛊', title_en: 'Witchcraft of Jingchu',
    summary: '南疆巫蛊之术现世，医道与毒术的争锋牵动天下。',
    summary_en: 'Sorcery and poison emerge from the south, drawing all eyes.',
    realm: 3,
    names: [
      '苗寨夜行', '蛊虫初现', '火云寨约', '迷雾迷踪', '瘟疫横行',
      '白衣医仙', '毒阵破阵', '山腹秘窟', '迷雾之主', '荆楚盟主',
    ],
    scenes: [
      '苗岭寨门', '竹楼药圃', '火云寨前', '迷雾林道', '疫气弥漫的村',
      '回春药庐', '毒瘴石阵', '幽窟石室', '白雾深处', '荆楚盟台',
    ],
  },
  {
    key: 'xiyu', title: '西域风云', title_en: 'Trouble Beyond the Desert',
    summary: '西域佛国与魔教对峙，中原群雄被迫卷入更深的漩涡。',
    summary_en: 'Buddhist orders clash with dark cults as the vortex deepens.',
    realm: 4,
    names: [
      '大漠商队', '沙盗围困', '双回廊壁画', '归墟传说', '魔教初现',
      '佛门法会', '归墟古冢', '白骨秘窟', '归墟冢主', '西域盟主',
    ],
    scenes: [
      '沙漠驼队', '风沙驿站', '双回廊', '归墟石门', '暗夜魔教坛',
      '古刹法会', '归墟之墓', '白骨洞', '归墟深处', '西域盟城',
    ],
  },
  {
    key: 'donghai', title: '东海仙山', title_en: 'Immortal Isles of the East Sea',
    summary: '海外仙山浮于云海，中原武学的尽头在此揭晓。',
    summary_en: 'Immortal isles rise from the clouds, where all paths converge.',
    realm: 5,
    names: [
      '海船启航', '风浪惊魂', '云窟仙炮', '凌霄旧约', '海外宗门',
      '云海迷航', '仙山论剑', '飞升传说', '凌云台顶', '天下第一',
    ],
    scenes: [
      '渡口海船', '惊涛骇浪', '仙山云窟', '海市蜃楼', '海外宗坛',
      '云海迷航', '仙山之巅', '凌云台下', '凌云台顶', '云海尽头',
    ],
  },
];

/** 每 10 章通关奖励的秘籍 id（对应 CHAPTER_MANUAL_REWARDS） */
export const CHAPTER_MANUAL_REWARDS: Record<string, string> = {
  chapter_10: 'skill_xianglong_shizhang',
  chapter_20: 'skill_luohan_gun',
  chapter_30: 'skill_chunyang_gong',
  chapter_40: 'skill_mingjian_shu',
  chapter_50: 'skill_qiankun_bu',
  chapter_60: 'skill_jiuyang_shen_gong',
};

/** 章节奖励实际发放的秘籍 id（由 skill_id 反查） */
export const CHAPTER_REWARD_MANUAL_IDS: Record<string, string> = {};

const chapters: ChapterDef[] = [];
const stories: StoryDef[] = [];

/** 选项奖励：每个选项给不同回报，让玩家有取舍感 */
function buildOptions(chapterNo: number, nodeNo: number): Record<string, { exp: number; silver: number; qi?: number; hp?: number }> {
  const seed = chapterNo * 7 + nodeNo;
  return {
    接下此事: { exp: 40 + seed * 3, silver: 30 + seed * 2, qi: 10 + seed },
    出手相助: { exp: 55 + seed * 3, silver: 45 + seed * 2, qi: 15 + seed, hp: 20 + seed },
    冷眼旁观: { exp: 25 + seed * 2, silver: 60 + seed * 3, hp: 10 + seed },
  };
}

for (const arc of ARCS) {
  for (let i = 0; i < arc.names.length; i++) {
    const chapterNo = arc.names.length * ARCS.indexOf(arc) + i + 1;
    const chapterId = `chapter_${chapterNo}`;
    const name = arc.names[i];
    const scene = arc.scenes[i];
    const requiredRealm = arc.realm + i;

    chapters.push({
      id: chapterId,
      chapter_no: chapterNo,
      title: `第${chapterNo}章 ${name}`,
      title_en: `Chapter ${chapterNo}: ${name}`,
      summary: `${arc.title}篇——${name}。${arc.summary}`,
      summary_en: `${arc.title_en} — ${name}. ${arc.summary_en}`,
      required_realm: requiredRealm,
    });

    // 每章 5~6 个节点
    const isBossChapter = chapterNo % 10 === 0 || i === arc.names.length - 1;
    const nodeCount = isBossChapter ? 6 : 5;

    const nodeTitles = [
      `${scene}·初见`,
      `${scene}·遇袭`,
      `${scene}·转折`,
      isBossChapter ? `${scene}·强敌` : `${scene}·抉择`,
      isBossChapter ? `${scene}·决战` : `${scene}·余波`,
      `${scene}·收束`,
    ];

    for (let n = 0; n < nodeCount; n++) {
      const nodeNo = n + 1;
      const isBossNode = isBossChapter && nodeNo === 5;
      const isFinalNode = nodeNo === nodeCount;

      stories.push({
        id: `${chapterId}_n${nodeNo}`,
        chapter_id: chapterId,
        node_no: nodeNo,
        title: nodeTitles[n],
        title_en: nodeTitles[n],
        content: buildContent(arc, name, scene, nodeNo, isBossNode, chapterNo),
        content_en: buildContent(arc, name, scene, nodeNo, isBossNode, chapterNo),
        options_json: isFinalNode ? undefined : buildOptions(chapterNo, nodeNo),
        is_boss: isBossNode ? 1 : 0,
      });
    }
  }
}

/** 生成剧情正文 */
function buildContent(
  arc: Arc,
  chapterName: string,
  scene: string,
  nodeNo: number,
  isBoss: boolean,
  chapterNo: number,
): string {
  const protagonist = '沈砚';
  const lines: string[] = [];

  switch (nodeNo) {
    case 1:
      lines.push(`${scene}。${protagonist}按剑入城，街市喧嚣，却是暴风雨前最后的平静。`);
      lines.push(`一场与「${chapterName}」有关的变故，正悄然逼近。`);
      break;
    case 2:
      lines.push(`夜半，杀机骤起。${protagonist}方踏出客栈，便有黑衣人自暗处现身。`);
      lines.push(`对方出手极快，招路却透着几分熟悉的痕迹——竟与门派所学一脉相承。`);
      break;
    case 3:
      lines.push(`交手方罢，${protagonist}方知其中另有隐情：有人欲借刀杀人。`);
      lines.push(`线索指向城外的${scene}，而真正的对手，或许从未露面。`);
      break;
    case 4:
      if (isBoss) {
        lines.push(`${scene}深处，一道人影负手而立。`);
        lines.push(`「久闻中原少侠之名，今日正好一试高下。」来人正是这一方的主宰。`);
      } else {
        lines.push(`追查之下，线索指向一处隐秘所在。${protagonist}面临抉择：`);
        lines.push(`是顺藤摸瓜查到底，还是暂且抽身另寻线索？`);
      }
      break;
    case 5:
      if (isBoss) {
        lines.push(`决战之巅，刀光剑影交错成网。${protagonist}拼尽全力，终破其招。`);
        lines.push(`尘埃落定之后，对方留下的遗物却指向一个更大的秘密。`);
      } else {
        lines.push(`一番周查，真相终于浮出水面。${protagonist}与同伴将其记录在册。`);
        lines.push(`然而此事牵连甚广，绝非一己之力可以了结。`);
      }
      break;
    default:
      lines.push(`${arc.title}的风波暂告一段落。`);
      lines.push(
        chapterNo % 10 === 0
          ? `大章既成，一份沉甸甸的馈赠落入手中——下一段旅程自此开启。`
          : `${protagonist}收拾行囊，向下一处江湖行去。`,
      );
      break;
  }

  return lines.join('\n');
}

export const CHAPTER_DEFS: ChapterDef[] = chapters;
export const STORY_DEFS: StoryDef[] = stories;
export { ARCS };
