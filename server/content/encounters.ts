import { EncounterDef } from './types';

/**
 * 奇遇事件
 *
 * 对标《这就是江湖》的「奇遇」系统：
 * - 挂机/游历时按 weight 权重抽取
 * - condition_json 控制触发条件（境界区间、所在地图、基础概率）
 * - options_json 提供选项，不同选择给不同奖励
 * - is_unique = 1 表示全服/全角色仅触发一次
 */

export const ENCOUNTER_DEFS: EncounterDef[] = [
  // ---------- 无条件奇遇（低境界也常见） ----------
  {
    id: 'enc_old_man_teaches',
    name: '白发老者',
    description:
      '路边巨石上坐着一个白发老者，闭目不动。你经过时他忽然睁眼：「小子，你握刀的姿势错了。」',
    condition_json: { realmMin: 0, probability: 0.06 },
    weight: 30,
    options_json: [
      { text: '虚心求教', rewardJson: { exp: 60, silver: 20 } },
      { text: '拱手走开', rewardJson: { exp: 15 } },
    ],
    reward_json: { exp: 60, silver: 20 },
  },
  {
    id: 'enc_tavern_story',
    name: '酒肆奇闻',
    description:
      '酒肆角落里有两个人在低声争论「北境到底有没有鬼」。你坐下听了一盏茶的功夫，竟听出些门道。',
    condition_json: { realmMin: 0, probability: 0.08 },
    weight: 35,
    options_json: [
      { text: '请他们喝一碗', rewardJson: { exp: 40, silver: 10 } },
      { text: '默默听着', rewardJson: { exp: 25 } },
    ],
    reward_json: { exp: 40, silver: 10 },
  },
  {
    id: 'enc_wounded_swordsman',
    name: '负剑之人',
    description:
      '一个浑身是血的剑客倒在路边，手里死死攥着一柄断剑。他睁眼看见你，嘴唇翕动：「替我……送到……」',
    condition_json: { realmMin: 1, probability: 0.05 },
    weight: 25,
    options_json: [
      { text: '接过断剑，送他一程', rewardJson: { exp: 90, silver: 45, qi: 20 } },
      { text: '收下断剑，独自离开', rewardJson: { exp: 50, itemId: 'art_qingfeng_jian' } },
    ],
    reward_json: { exp: 90, silver: 45 },
  },
  {
    id: 'enc_catastrophe_herb',
    name: '断崖灵草',
    description:
      '你攀上断崖采药，意外发现一株从未见过的草，叶片泛着微光。伸手去摘时，你犹豫了。',
    condition_json: { realmMin: 0, probability: 0.05 },
    weight: 22,
    options_json: [
      { text: '连根拔起', rewardJson: { exp: 70, itemId: 'herb_lingzhi' } },
      { text: '只取几片叶子', rewardJson: { exp: 30, qi: 15 } },
    ],
    reward_json: { exp: 70 },
  },
  {
    id: 'enc_money_litter',
    name: '荒庙遗金',
    description:
      '荒废的山神庙里，蒲团下压着一个布包。你打开一角 —— 是黄金，还带着体温。',
    condition_json: { realmMin: 0, probability: 0.04 },
    weight: 18,
    options_json: [
      { text: '尽数取走', rewardJson: { exp: 30, silver: 200 } },
      { text: '取一半，留一半', rewardJson: { exp: 60, silver: 100 } },
    ],
    reward_json: { exp: 60, silver: 200 },
  },
  {
    id: 'enc_rooster_crows',
    name: '公鸡引路',
    description:
      '一只花公鸡在前面引路，走了三里地，通向一处无名的山洞。洞口有字：「入者问己。」',
    condition_json: { realmMin: 0, probability: 0.03 },
    weight: 12,
    options_json: [
      { text: '入洞一探', rewardJson: { exp: 120, qi: 30 } },
      { text: '随鸡而去', rewardJson: { exp: 45, silver: 30 } },
    ],
    reward_json: { exp: 120 },
  },

  // ---------- 中境界奇遇 ----------
  {
    id: 'enc_secluded_master',
    name: '隐士点拨',
    description:
      '一个看似普通的樵夫，忽然用一根树枝点破了你的招式破绽。他说自己「年轻时也走过江湖」。',
    condition_json: { realmMin: 3, probability: 0.05 },
    weight: 26,
    options_json: [
      { text: '请教三招', rewardJson: { exp: 260, qi: 60 } },
      { text: '默默记下', rewardJson: { exp: 120 } },
    ],
    reward_json: { exp: 260, qi: 60 },
  },
  {
    id: 'enc_bijian_lenshi',
    name: '比剑',
    description:
      '客栈二楼临窗的位置坐着一位剑客，桌上摆着两柄剑，一柄给你，一柄给他。「比一场，输的请酒。」',
    condition_json: { realmMin: 4, probability: 0.045 },
    weight: 24,
    options_json: [
      { text: '拔剑', rewardJson: { exp: 380, silver: 80 } },
      { text: '推辞', rewardJson: { exp: 80 } },
    ],
    reward_json: { exp: 380, silver: 80 },
  },
  {
    id: 'enc_brotherhood',
    name: '结拜',
    description:
      '一位与你年纪相仿的少侠邀你共饮。酒过三巡，他提出结拜：「江湖路远，有个照应。」',
    condition_json: { realmMin: 2, probability: 0.035 },
    weight: 16,
    options_json: [
      { text: '折箭为誓', rewardJson: { exp: 200, silver: 120 } },
      { text: '婉拒', rewardJson: { exp: 60 } },
    ],
    reward_json: { exp: 200, silver: 120 },
  },
  {
    id: 'enc_secret_manual',
    name: '石壁残谱',
    description:
      '崖壁上刻着一套拳谱，被雨水侵蚀得只剩一半。你用手指描摹那些凹痕，忽然发现最后一式竟在另一块石头上。',
    condition_json: { realmMin: 5, probability: 0.035 },
    weight: 20,
    options_json: [
      { text: '临摹全篇', rewardJson: { exp: 520, qi: 90 } },
      { text: '记下就走', rewardJson: { exp: 180 } },
    ],
    reward_json: { exp: 520, qi: 90 },
  },
  {
    id: 'enc_mysterious_gift',
    name: '夜半来客',
    description:
      '半夜有人叩门，递进来一个包裹便走。包裹里是一本秘籍、一张字条：「有人托我转交于你。」',
    condition_json: { realmMin: 6, probability: 0.03 },
    weight: 18,
    options_json: [
      { text: '收下', rewardJson: { exp: 700, itemId: 'man_qinggong_liuyun' } },
      { text: '追出去查问', rewardJson: { exp: 350, silver: 200 } },
    ],
    reward_json: { exp: 700 },
  },
  {
    id: 'enc_ambush',
    name: '绿林邀约',
    description:
      '三名蒙面人从林中现身，为首者抛来一封信：「江湖路窄，不如一起做个买卖。」',
    condition_json: { realmMin: 4, probability: 0.05 },
    weight: 22,
    options_json: [
      { text: '接下买卖', rewardJson: { exp: 300, silver: 400 } },
      { text: '拔刀拒之', rewardJson: { exp: 420, qi: 50 } },
    ],
    reward_json: { exp: 420, silver: 400 },
  },

  // ---------- 高境界奇遇 ----------
  {
    id: 'enc_sword_tomb',
    name: '剑冢',
    description:
      '山谷深处插满了断剑，每一柄都曾属于一位名动天下的剑客。风一吹，剑鸣如潮。',
    condition_json: { realmMin: 8, probability: 0.03 },
    weight: 22,
    options_json: [
      { text: '取走其中一柄', rewardJson: { exp: 1600, itemId: 'art_qingfeng_jian' } },
      { text: '为它们上一炷香', rewardJson: { exp: 900, qi: 200 } },
    ],
    reward_json: { exp: 1600 },
  },
  {
    id: 'enc_immortal_cave',
    name: '仙人洞府',
    description:
      '瀑布后竟藏着一处洞府，壁上刻着「此处有仙，问心方入」。洞中石桌上摆着一卷未动的竹简。',
    condition_json: { realmMin: 10, probability: 0.025 },
    weight: 20,
    options_json: [
      { text: '取走竹简', rewardJson: { exp: 3200, itemId: 'man_jiuyang_shengong' } },
      { text: '叩问己心后离开', rewardJson: { exp: 1800, qi: 400 } },
    ],
    reward_json: { exp: 3200 },
  },
  {
    id: 'enc_demon_encounter',
    name: '魔影',
    description:
      '月圆之夜，你在林中遇到一个与自己一模一样的人。他笑着举起刀：「你是假的，我才是真的。」',
    condition_json: { realmMin: 9, probability: 0.03 },
    weight: 18,
    options_json: [
      { text: '以心破幻', rewardJson: { exp: 2400, qi: 350 } },
      { text: '出刀', rewardJson: { exp: 2800, silver: 500 } },
    ],
    reward_json: { exp: 2400 },
  },
  {
    id: 'enc_fate_gambler',
    name: '命数赌局',
    description:
      '一个瞎眼老僧摆开三枚铜钱：「以命相赌，赌运道改不改。押上你的十年寿元，或者你的全部身家。」',
    condition_json: { realmMin: 11, probability: 0.02 },
    weight: 16,
    options_json: [
      { text: '押寿元', rewardJson: { exp: 4200, qi: 500 } },
      { text: '押身家', rewardJson: { exp: 1200, silver: 3000 } },
    ],
    reward_json: { exp: 4200 },
  },
  {
    id: 'enc_return_void',
    name: '归墟回响',
    description:
      '海面下有光在闪。你潜到深处，看见一座沉没的宫殿，宫中竟坐着一位仍在打坐的人。',
    condition_json: { realmMin: 13, probability: 0.02 },
    weight: 14,
    options_json: [
      { text: '与他对弈一局', rewardJson: { exp: 6000, qi: 800 } },
      { text: '取走殿中之物', rewardJson: { exp: 3000, itemId: 'man_lingbo_weibu' } },
    ],
    reward_json: { exp: 6000 },
  },

  // ---------- 地图限定奇遇 ----------
  {
    id: 'enc_jiangnan_dream',
    name: '江南雨梦',
    description:
      '江南的雨下了三天。你在桥上站了半夜，忽然觉得有人从身后走过 —— 回头，只有雨丝。',
    condition_json: { realmMin: 3, mapId: 'map_jiangnan', probability: 0.05 },
    weight: 24,
    options_json: [
      { text: '追上去', rewardJson: { exp: 320, qi: 70 } },
      { text: '在桥上坐到天明', rewardJson: { exp: 180, silver: 60 } },
    ],
    reward_json: { exp: 320 },
  },
  {
    id: 'enc_desert_old_well',
    name: '沙中枯井',
    description:
      '西凉的沙丘后有一口枯井，井壁上刻满了名字 —— 全是没能走出这片沙漠的人。',
    condition_json: { realmMin: 6, mapId: 'map_xiliang', probability: 0.05 },
    weight: 22,
    options_json: [
      { text: '在井中取水', rewardJson: { exp: 480, qi: 90 } },
      { text: '记住井壁上的名字', rewardJson: { exp: 600, silver: 100 } },
    ],
    reward_json: { exp: 600 },
  },
  {
    id: 'enc_snow_peak',
    name: '雪峰留书',
    description:
      '雪刀门后山的绝壁上，有人在石上刻了一行字：「到此方知山高。」字迹被风雪磨得几乎看不清。',
    condition_json: { realmMin: 9, mapId: 'map_jingchu', probability: 0.045 },
    weight: 20,
    options_json: [
      { text: '临摹此字', rewardJson: { exp: 1400, qi: 200 } },
      { text: '在崖下守一夜', rewardJson: { exp: 900, silver: 200 } },
    ],
    reward_json: { exp: 1400 },
  },
  {
    id: 'enc_buddha_grotto',
    name: '佛窟残经',
    description:
      '石窟深处供着一尊残佛，佛前的经卷早已散佚，只剩下一页压在香炉下。',
    condition_json: { realmMin: 12, mapId: 'map_xiyu', probability: 0.04 },
    weight: 18,
    options_json: [
      { text: '取走残经', rewardJson: { exp: 3600, qi: 450 } },
      { text: '为残佛重燃香火', rewardJson: { exp: 2000, silver: 800 } },
    ],
    reward_json: { exp: 3600 },
  },
  {
    id: 'enc_heavenly_boat',
    name: '仙舟',
    description:
      '海上有船驶过，船上没有人。船头挂着一盏灯，灯上写着你的名字。',
    condition_json: { realmMin: 15, mapId: 'map_donghai', probability: 0.03 },
    weight: 16,
    options_json: [
      { text: '登船', rewardJson: { exp: 7000, qi: 900 } },
      { text: '目送它远去', rewardJson: { exp: 3500, silver: 2000 } },
    ],
    reward_json: { exp: 7000 },
  },
];
