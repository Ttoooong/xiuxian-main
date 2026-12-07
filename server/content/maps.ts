import { DungeonDef, MapDef } from './types';
import { MANUAL_DEFS } from './manuals';

/**
 * 6 地图 + 14 副本
 *
 * 地图按境界线性解锁：
 *   map_zhongyuan  中原      realm 0   起点
 *   map_jiangnan   江南      realm 2
 *   map_xiliang    西凉      realm 4
 *   map_jingchu    荆楚      realm 5
 *   map_xiyu       西域      realm 7
 *   map_donghai    东海      realm 9
 */
export const MAP_DEFS: MapDef[] = [
  {
    id: 'map_zhongyuan', name: '中原', name_en: 'Central Plains',
    description: '天下中枢，州府连绵、门派林立。庙堂与江湖在此角力。',
    required_realm: 0,
  },
  {
    id: 'map_jiangnan', name: '江南', name_en: 'Jiangnan',
    description: '烟雨江南，世家林立。画舫与刀光一同倒映在湖面。',
    required_realm: 2,
  },
  {
    id: 'map_xiliang', name: '西凉', name_en: 'Western Liang',
    description: '戈壁千里，马帮与刀客纵横。马蹄踏过之处，黄沙掩骨。',
    required_realm: 4,
  },
  {
    id: 'map_jingchu', name: '荆楚', name_en: 'Jingchu',
    description: '楚地多雨，山泽雾瘴。蛊毒与巫术在幽谷中滋长。',
    required_realm: 5,
  },
  {
    id: 'map_xiyu', name: '西域', name_en: 'Western Regions',
    description: '大漠孤烟，佛国与魔教并立。风沙掩不住刀光。',
    required_realm: 7,
  },
  {
    id: 'map_donghai', name: '东海', name_en: 'Eastern Sea',
    description: '碧波万里，仙山浮于云海。海外奇术尽聚于此。',
    required_realm: 9,
  },
];

/**
 * 14 副本
 *
 * drop_json 的 itemId 引用既有 artifacts/pills/herbs 表的 id，
 * 或引用 game_manuals 的 id（秘籍掉落）。
 */
/**
 * 按武学名反查秘籍 id。
 * 秘籍 id 由 stableId 生成，副本表里直接写死容易失配，
 * 这里统一通过 skill_id 查询，确保 drop_json 引用的一定存在。
 */
function manualIdFor(skillId: string): string {
  const found = MANUAL_DEFS.find((m) => m.skill_id === skillId);
  return found ? found.id : MANUAL_DEFS[0].id;
}

export const DUNGEON_DEFS: DungeonDef[] = [  {
    id: 'dun_qingfeng_zhai', map_id: 'map_zhongyuan',
    name: '清风寨', name_en: 'Breeze Stockade',
    description: '中原官道旁的一处山寨，土匪盘踞多年，官府屡剿不除。',
    required_realm: 0, recommended_power: 100,
    base_qi_reward: 20, base_exp_reward: 30, base_silver: 50,
    duration_seconds: 300, max_daily_runs: 3, difficulty: 1,
    drop_json: [
      { itemId: 'artifact-001', chance: 0.2, qty: 1 },
      { itemId: 'pill-001', chance: 0.15, qty: 1 },
    ],
    monster_json: [
      { name: '山贼喽啰', hp: 60, attack: 8 },
      { name: '清风寨头目', hp: 150, attack: 14 },
    ],
  },
  {
    id: 'dun_hanshui_tang', map_id: 'map_zhongyuan',
    name: '寒水塘', name_en: 'Coldwater Marsh',
    description: '城郊的荒废水塘，传闻水下埋着前朝官员的兵器。',
    required_realm: 1, recommended_power: 220,
    base_qi_reward: 30, base_exp_reward: 45, base_silver: 80,
    duration_seconds: 420, max_daily_runs: 3, difficulty: 2,
    drop_json: [
      { itemId: 'artifact-002', chance: 0.18, qty: 1 },
      { itemId: 'pill-003', chance: 0.12, qty: 1 },
    ],
    monster_json: [
      { name: '塘中水鬼', hp: 120, attack: 12 },
      { name: '寒水塘守墓人', hp: 260, attack: 20 },
    ],
  },
  {
    id: 'dun_mingxing_gu', map_id: 'map_zhongyuan',
    name: '明心谷', name_en: 'Clear Heart Valley',
    description: '幽静山谷，传闻有高僧坐化，遗留佛门法宝。',
    required_realm: 2, recommended_power: 380,
    base_qi_reward: 45, base_exp_reward: 70, base_silver: 120,
    duration_seconds: 600, max_daily_runs: 3, difficulty: 3,
    drop_json: [
      { itemId: 'artifact-005', chance: 0.15, qty: 1 },
      { itemId: manualIdFor('skill_jiuyang_shen_gong'), chance: 0.05, qty: 1 },
    ],
    monster_json: [
      { name: '守谷武僧', hp: 200, attack: 18 },
      { name: '明心谷长老', hp: 400, attack: 28 },
    ],
  },
  {
    id: 'dun_jiangnan_shui', map_id: 'map_jiangnan',
    name: '江南水寨', name_en: 'Jiangnan Water Fort',
    description: '水乡深处的漕运据点，水寇横行，往来商船苦不堪言。',
    required_realm: 2, recommended_power: 450,
    base_qi_reward: 55, base_exp_reward: 85, base_silver: 150,
    duration_seconds: 600, max_daily_runs: 3, difficulty: 3,
    drop_json: [
      { itemId: 'artifact-002', chance: 0.16, qty: 1 },
      { itemId: 'herb-003', chance: 0.2, qty: 2 },
    ],
    monster_json: [
      { name: '水寇头目', hp: 240, attack: 22 },
      { name: '漕运把总', hp: 460, attack: 32 },
    ],
  },
  {
    id: 'dun_wangchuan_dao', map_id: 'map_jiangnan',
    name: '望川岛', name_en: 'Wangchuan Isle',
    description: '太湖深处的孤岛，退隐高手在此论剑，风雨无阻。',
    required_realm: 3, recommended_power: 600,
    base_qi_reward: 70, base_exp_reward: 110, base_silver: 200,
    duration_seconds: 720, max_daily_runs: 3, difficulty: 4,
    drop_json: [
      { itemId: 'artifact-003', chance: 0.12, qty: 1 },
      { itemId: manualIdFor('skill_qiankun_bu'), chance: 0.05, qty: 1 },
    ],
    monster_json: [
      { name: '守岛剑客', hp: 300, attack: 26 },
      { name: '望川岛主', hp: 560, attack: 38 },
    ],
  },
  {
    id: 'dun_liuxue_gu', map_id: 'map_xiliang',
    name: '流雪谷', name_en: 'Drifting Snow Valley',
    description: '西凉腹地的雪谷，刮骨的风雪中有人练刀。',
    required_realm: 4, recommended_power: 780,
    base_qi_reward: 90, base_exp_reward: 150, base_silver: 280,
    duration_seconds: 780, max_daily_runs: 3, difficulty: 5,
    drop_json: [
      { itemId: 'artifact-004', chance: 0.12, qty: 1 },
      { itemId: 'pill-005', chance: 0.12, qty: 1 },
    ],
    monster_json: [
      { name: '雪谷刀客', hp: 380, attack: 32 },
      { name: '雪刀客', hp: 700, attack: 44 },
    ],
  },
  {
    id: 'dun_duanbi_yin', map_id: 'map_xiliang',
    name: '断壁崖', name_en: 'Broken Cliff',
    description: '被剑气削平的崖壁，二十年前那场决战留下的痕迹。',
    required_realm: 4, recommended_power: 850,
    base_qi_reward: 100, base_exp_reward: 170, base_silver: 320,
    duration_seconds: 840, max_daily_runs: 3, difficulty: 5,
    drop_json: [
      { itemId: 'artifact-001', chance: 0.1, qty: 1 },
      { itemId: manualIdFor('skill_luohan_gun'), chance: 0.06, qty: 1 },
    ],
    monster_json: [
      { name: '崖下剑魂', hp: 420, attack: 36 },
      { name: '断壁守剑人', hp: 820, attack: 50 },
    ],
  },
  {
    id: 'dun_huoyun_zhai', map_id: 'map_jingchu',
    name: '火云寨', name_en: 'Fire Cloud Fort',
    description: '荆楚群山深处的山寨，寨主自封「火云真人」，实为蛊师。',
    required_realm: 5, recommended_power: 1000,
    base_qi_reward: 120, base_exp_reward: 200, base_silver: 400,
    duration_seconds: 900, max_daily_runs: 3, difficulty: 6,
    drop_json: [
      { itemId: 'artifact-003', chance: 0.1, qty: 1 },
      { itemId: 'pill-002', chance: 0.1, qty: 1 },
    ],
    monster_json: [
      { name: '火云寨弟子', hp: 480, attack: 42 },
      { name: '火云真人', hp: 980, attack: 58 },
    ],
  },
  {
    id: 'dun_moyu_lin', map_id: 'map_jingchu',
    name: '迷雾林', name_en: 'Mist Forest',
    description: '林中终年不散的白雾，方向感在此形同虚设。',
    required_realm: 5, recommended_power: 1100,
    base_qi_reward: 135, base_exp_reward: 230, base_silver: 460,
    duration_seconds: 960, max_daily_runs: 3, difficulty: 6,
    drop_json: [
      { itemId: 'herb-004', chance: 0.2, qty: 2 },
      { itemId: 'artifact-006', chance: 0.08, qty: 1 },
    ],
    monster_json: [
      { name: '林中蛊虫', hp: 520, attack: 46 },
      { name: '迷雾主人', hp: 1100, attack: 64 },
    ],
  },
  {
    id: 'dun_shuanghui_lu', map_id: 'map_xiyu',
    name: '双回廊', name_en: 'Twin Corridor',
    description: '大漠中一处古寺的回廊，壁画记载着西域失传的武学。',
    required_realm: 7, recommended_power: 1400,
    base_qi_reward: 170, base_exp_reward: 300, base_silver: 620,
    duration_seconds: 1080, max_daily_runs: 3, difficulty: 7,
    drop_json: [
      { itemId: 'artifact-005', chance: 0.08, qty: 1 },
      { itemId: manualIdFor('skill_chunyang_gong'), chance: 0.06, qty: 1 },
    ],
    monster_json: [
      { name: '守廊沙僧', hp: 640, attack: 54 },
      { name: '双回廊主', hp: 1350, attack: 72 },
    ],
  },
  {
    id: 'dun_guixu_zhong', map_id: 'map_xiyu',
    name: '归墟冢', name_en: 'Guixu Tomb',
    description: '传说中通往虚无之地的古冢，进去的人没有一个回来过。',
    required_realm: 8, recommended_power: 1750,
    base_qi_reward: 220, base_exp_reward: 400, base_silver: 850,
    duration_seconds: 1200, max_daily_runs: 2, difficulty: 8,
    drop_json: [
      { itemId: 'artifact-006', chance: 0.06, qty: 1 },
      { itemId: manualIdFor('skill_mingjian_shu'), chance: 0.05, qty: 1 },
    ],
    monster_json: [
      { name: '归墟阴将', hp: 820, attack: 66 },
      { name: '归墟冢主', hp: 1800, attack: 88 },
    ],
  },
  {
    id: 'dun_xianshan_zhai', map_id: 'map_donghai',
    name: '仙山云窟', name_en: 'Immortal Mountain Grotto',
    description: '东海仙山之巅的云窟，海外奇术的源头。',
    required_realm: 9, recommended_power: 2100,
    base_qi_reward: 280, base_exp_reward: 520, base_silver: 1100,
    duration_seconds: 1320, max_daily_runs: 2, difficulty: 9,
    drop_json: [
      { itemId: 'artifact-005', chance: 0.06, qty: 1 },
      { itemId: 'pill-002', chance: 0.06, qty: 1 },
    ],
    monster_json: [
      { name: '云窟守兽', hp: 1000, attack: 78 },
      { name: '仙山守者', hp: 2200, attack: 100 },
    ],
  },
  {
    id: 'dun_lingyun_zhai', map_id: 'map_donghai',
    name: '凌云台', name_en: 'Cloudsoaring Terrace',
    description: '浮于云海之上的高台，传说在此可得飞升之机。',
    required_realm: 10, recommended_power: 2600,
    base_qi_reward: 350, base_exp_reward: 680, base_silver: 1500,
    duration_seconds: 1440, max_daily_runs: 2, difficulty: 10,
    drop_json: [
      { itemId: 'artifact-005', chance: 0.05, qty: 1 },
      { itemId: manualIdFor('skill_xianglong_shizhang'), chance: 0.04, qty: 1 },
    ],
    monster_json: [
      { name: '台前武士', hp: 1200, attack: 90 },
      { name: '凌云台主', hp: 2600, attack: 118 },
    ],
  },
  {
    id: 'dun_jiuyang_gu', map_id: 'map_zhongyuan',
    name: '九阳古窟', name_en: 'Nine Sun Grotto',
    description: '少林禁地之一，据传藏有第九阳真经的残卷。',
    required_realm: 6, recommended_power: 1250,
    base_qi_reward: 150, base_exp_reward: 260, base_silver: 520,
    duration_seconds: 1020, max_daily_runs: 2, difficulty: 7,
    drop_json: [
      { itemId: 'artifact-001', chance: 0.05, qty: 1 },
      { itemId: manualIdFor('skill_jiuyang_shen_gong'), chance: 0.08, qty: 1 },
    ],
    monster_json: [
      { name: '守窟武僧', hp: 580, attack: 50 },
      { name: '九阳护法', hp: 1250, attack: 70 },
    ],
  },
];
