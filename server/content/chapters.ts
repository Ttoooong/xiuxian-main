import { ChapterDef, StoryDef } from './types';

/**
 * 主线剧情：60 章
 *
 * 结构对齐《这就是江湖》「大侠之路 60 章，每 10 章给一门秘笈」：
 * - 每章 3-5 个剧情节点
 * - 每 10 章的最后一章是 Boss 章，掉落一门秘籍
 * - 章节门槛挂 required_realm，与境界系统联动
 */

/**
 * 主线大主题，6 段 × 10 章 = 60 章
 * 对应《这就是江湖》的「中原→江南→塞北→西域→东海」推进。
 */
const ARCS: Array<{
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  realm: number;
  names: string[];
  scenes: string[];
}> = [
  {
    title: '初入江湖',
    title_en: 'First Blood',
    summary: '一个连内力都不通的少年，在清风寨前第一次握紧了刀。',
    summary_en: 'A boy who cannot yet channel inner force first grips a blade before Clear Wind Stockade.',
    realm: 0,
    names: [
      '山门之外', '刀在手', '第一滴血', '断刃', '立誓',
      '镖局招工', '风雪初行', '雪崩', '刀下救人', '镖旗不倒',
    ],
    scenes: [
      '镇郊官道', '清风寨外', '寨中甬道', '寨主堂前', '山寨废墟',
      '北地镖局', '风雪山道', '雪谷断崖', '镖车旁', '镖局大堂',
    ],
  },
  {
    title: '江南烟雨',
    title_en: 'Misty Jiangnan',
    summary: '红月楼里的第一场酒，让他遇见了此生最懂他的人。',
    summary_en: 'The first wine at Red Moon Tower brings him the one who truly understands him.',
    realm: 6,
    names: [
      '红月初上', '楼中博弈', '白莲夜渡', '水寇来袭', '一诺千金',
      '断桥复遇', '旧账新仇', '雨夜伏兵', '青冥初现', '红月楼主',
    ],
    scenes: [
      '红月楼前', '红月楼三层', '白莲渡口', '江上水战', '红月楼主',
      '断桥', '客栈后巷', '雨夜长街', '青冥坛', '红月楼顶',
    ],
  },
  {
    title: '西凉黄沙',
    title_en: 'Yellow Sands of Xiliang',
    summary: '商队被劫那日，他终于明白什么是真正的江湖险恶。',
    summary_en: 'The day the caravan was robbed, he learned what true peril means.',
    realm: 9,
    names: [
      '出关西行', '流沙遇匪', '断粮七日', '沙中之城', '刀下留人',
      '风沙迷城', '马帮内讧', '绿林夜宴', '沙垒之影', '流沙尽头',
    ],
    scenes: [
      '西凉关口', '流沙坝道', '无水之地', '沙垒内城', '流沙客栈',
      '风沙驿', '马帮大营', '绿林山寨', '沙垒深处', '流沙尽头',
    ],
  },
  {
    title: '塞北风霜',
    title_en: 'Frost of the North',
    summary: '雪刀门的刀，比北地的风更冷。',
    summary_en: 'The Snow Blade Sect cuts colder than the northern wind.',
    realm: 12,
    names: [
      '北上', '寒山冰谷', '雪刀三试', '御风之岭', '一刀霜寒',
      '冰谷迷踪', '北境商路', '御风之争', '风刀之约', '北境王座',
    ],
    scenes: [
      '北境驿站', '寒山谷口', '雪刀门下', '御风岭顶', '雪刀宗主',
      '冰谷深处', '北境商路', '御风岭侧', '风起岭上', '北境王座',
    ],
  },
  {
    title: '西域魔窟',
    title_en: 'Demon Caverns of the West',
    summary: '佛与魔共处一地，他第一次直面自己的心魔。',
    summary_en: 'Buddhism and demons share one realm — he first faces the demon in his own heart.',
    realm: 15,
    names: [
      '入西域', '灵鹫外殿', '毒瘴迷城', '金刚殿内', '魔影重重',
      '密宗叩门', '琉璃之火', '心魔之境', '万魔之约', '归真之巅',
    ],
    scenes: [
      '西域边关', '灵鹫外殿', '毒瘴迷城', '金刚殿内', '魔影深渊',
      '密宗山门', '琉璃窟', '心魔幻境', '万魔殿', '归真之巅',
    ],
  },
  {
    title: '东海仙山',
    title_en: 'Isles of the Eastern Sea',
    summary: '海外孤岛藏着前朝绝学，也藏着不该惊动的存在。',
    summary_en:
      'Isles beyond the sea hide a former dynasty’s forbidden arts — and something that should not be disturbed.',
    realm: 18,
    names: [
      '渡海', '孤岛残碑', '沉宫遗卷', '归墟海眼', '仙舟引路',
      '风平浪静', '鲛人夜歌', '沉宫深处', '归墟之底', '万川归流',
    ],
    scenes: [
      '渡口风帆', '孤岛残碑', '沉没宫殿', '归墟海眼', '无主仙舟',
      '海上孤舟', '鲛人浅滩', '沉宫内殿', '归墟裂缝', '万川归流处',
    ],
  },
];

/** 每章的节点模板：3-5 个节点，最后一节点为 boss */
function buildStories(): StoryDef[] {
  const stories: StoryDef[] = [];
  let chapterNo = 0;
  let manualCounter = 0;

  for (let arcIdx = 0; arcIdx < ARCS.length; arcIdx++) {
    const arc = ARCS[arcIdx];
    for (let nameIdx = 0; nameIdx < arc.names.length; nameIdx++) {
      chapterNo++;
      const chapterId = `chapter_${String(chapterNo).padStart(2, '0')}`;
      const isBossChapter = (chapterNo % 10 === 0) || nameIdx === arc.names.length - 1;
      const chapter: ChapterDef = {
        id: chapterId,
        chapter_no: chapterNo,
        title: `${arc.title}·${arc.names[nameIdx]}`,
        title_en: `${arc.title_en} - ${arc.names[nameIdx]}`,
        summary: arc.summary,
        summary_en: arc.summary_en,
        required_realm: arc.realm + nameIdx,
      };
      chapters.push(chapter);

      // 节点 1：场景引入
      stories.push({
        id: `${chapterId}_n1`,
        chapter_id: chapterId,
        node_no: 1,
        title: arc.names[nameIdx],
        content: `你来到${arc.scenes[nameIdx]}。\n\n江湖的路是从这里开始的 —— 没有人会告诉你下一站在哪里，也不会有人告诉你这条路能不能走通。你只能自己往前走。`,
        options_json: [
          { text: '继续前行', nextNodeId: `${chapterId}_n2` },
        ],
      });

      // 节点 2：遭遇
      stories.push({
        id: `${chapterId}_n2`,
        chapter_id: chapterId,
        node_no: 2,
        title: '不期而遇',
        content: `一道人影拦在前路。\n\n"${arc.names[nameIdx]}……你也配来？"\n\n对方显然不是来叙旧的。刀已出鞘，你退无可退。`,
        options_json: [
          { text: '拔刀相迎', nextNodeId: `${chapterId}_n3` },
          { text: '以退为进', nextNodeId: `${chapterId}_n3` },
        ],
      });

      // 节点 3：转折
      stories.push({
        id: `${chapterId}_n3`,
        chapter_id: chapterId,
        node_no: 3,
        title: '一线之间',
        content: `刀光一闪，你堪堪架住。\n\n就在这一瞬，你忽然明白了对方话里的意思 —— 江湖不是打打杀杀，是人情世故。这一战之后，要么是仇人，要么是故交。`,
        options_json: [
          { text: '收刀，抱拳', nextNodeId: `${chapterId}_n4` },
          { text: '乘胜追击', nextNodeId: `${chapterId}_n4` },
        ],
      });

      // 节点 4-5：章节收束 / Boss
      if (isBossChapter) {
        stories.push({
          id: `${chapterId}_n4`,
          chapter_id: chapterId,
          node_no: 4,
          title: '守关者',
          content: `${arc.scenes[nameIdx]}深处，一道身影负手而立。\n\n"这一路走来，你可知自己在练什么？"\n\n他的气息压得你几乎喘不过气 —— 这才是真正的高手。`,
          is_boss: 1,
          options_json: [
            { text: '拼死一战', nextNodeId: `${chapterId}_n5` },
          ],
        });
        stories.push({
          id: `${chapterId}_n5`,
          chapter_id: chapterId,
          node_no: 5,
          title: '破关',
          content: `刀断，人未倒。\n\n你赢了。守关者低头看着你，忽然笑了一声："这一路，你走对了。"\n\n他丢给你一件东西，转身消失在风里。`,
          options_json: [
            { text: '拾起战利品', nextNodeId: `${chapterId}_n6` },
          ],
        });
        stories.push({
          id: `${chapterId}_n6`,
          chapter_id: chapterId,
          node_no: 6,
          title: '新的旅程',
          content: `拾起那件东西的一瞬，你感到体内真气为之一振。\n\n这一章到此为止，但江湖还长。前面的路，有人比你先走过，也有人正等着你去追。`,
          options_json: [],
        });
      } else {
        stories.push({
          id: `${chapterId}_n4`,
          chapter_id: chapterId,
          node_no: 4,
          title: '尘埃落定',
          content: `风停了。\n\n你站在原地，看着自己的手 —— 那上面有血，也有汗。这已经不是第一次了，但每一次，你都更清楚自己要走的是哪条路。`,
          options_json: [
            { text: '收刀，继续上路', nextNodeId: `${chapterId}_n5` },
          ],
        });
        stories.push({
          id: `${chapterId}_n5`,
          chapter_id: chapterId,
          node_no: 5,
          title: '新的旅程',
          content: `前方路还很长。\n\n但至少现在，你知道自己不是一个人在这条路上走。`,
          options_json: [],
        });
      }
      manualCounter++;
    }
  }
  return stories;
}

/** 每 10 章对应的秘籍奖励（挂到该章的最后一节） */
export const CHAPTER_MANUAL_REWARDS: Record<string, string> = {
  chapter_10: 'man_qiankun_bu',
  chapter_20: 'man_luohan_gun',
  chapter_30: 'man_chunyang_gong',
  chapter_40: 'man_mingjian_shu',
  chapter_50: 'man_xianglong_shibazhang',
  chapter_60: 'man_jiuyang_shengong',
};

const chapters: ChapterDef[] = [];
export const CHAPTER_DEFS: ChapterDef[] = chapters;
export const STORY_DEFS: StoryDef[] = buildStories();
