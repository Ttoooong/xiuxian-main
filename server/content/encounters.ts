import { EncounterDef } from './types';

/**
 * 22 奇遇事件
 *
 * condition_json 决定触发条件：
 *   realmMin / realmMax  境界区间
 *   mapId               指定地图（缺省则任意地图可触发）
 *   probability         每次结算时的触发概率（0~1）
 *
 * options_json 的每个选项独立奖励，玩家做取舍。
 */
export const ENCOUNTER_DEFS: EncounterDef[] = [
  {
    id: 'enc_taoist_gives_book', name: '道人赠书', name_en: 'The Daoist Gift',
    description: '路遇青袍道人，见你根骨不凡，微笑递上一卷残篇便飘然而去。',
    condition_json: { realmMin: 0, realmMax: 3, probability: 0.08 },
    weight: 20,
    options_json: {
      欣然接受: { exp: 80, silver: 60, qi: 20 },
      婉言谢绝: { exp: 30, silver: 120, hp: 15 },
    },
    reward_json: { exp: 40, silver: 30 },
    is_unique: 0,
  },
  {
    id: 'enc_hidden_weapon', name: '古洞兵刃', name_en: 'Buried Arms',
    description: '崖壁裂开一道缝隙，露出锈迹斑斑却仍锋利的古兵。',
    condition_json: { realmMin: 0, probability: 0.1 },
    weight: 18,
    options_json: {
      拔剑而起: { exp: 120, silver: 100, qi: 30 },
      视若无睹: { exp: 50, silver: 50 },
    },
    reward_json: { exp: 60, silver: 40 },
    is_unique: 0,
  },
  {
    id: 'enc_old_herbalist', name: '山野药翁', name_en: 'Mountain Apothecary',
    description: '白发药翁支起小摊，篮中草药泛着异香，售价不菲却货真价实。',
    condition_json: { realmMin: 0, probability: 0.12 },
    weight: 16,
    options_json: {
      购得药材: { hp: 60, silver: -80 },
      讨教医理: { exp: 90, qi: 15 },
    },
    reward_json: { hp: 20 },
    is_unique: 0,
  },
  {
    id: 'enc_sword_in_stone', name: '石中剑', name_en: 'Sword in Stone',
    description: '荒祠石台上一柄古剑半入石中，剑身仍有寒光流转。',
    condition_json: { realmMin: 3, probability: 0.05 },
    weight: 12,
    options_json: {
      拔剑在手: { exp: 260, qi: 60, hp: 40 },
      叩问石台: { exp: 120, silver: 200 },
    },
    reward_json: { exp: 100 },
    is_unique: 1,
  },
  {
    id: 'enc_ambush_bandits', name: '蒙面劫道', name_en: 'Masked Ambush',
    description: '数名蒙面人自道旁跃出，兵器寒光直指你的行囊。',
    condition_json: { realmMin: 0, probability: 0.16 },
    weight: 22,
    options_json: {
      出手镇之: { exp: 140, silver: 90, qi: 25 },
      破财免灾: { silver: -120, hp: 10 },
      施展轻功: { exp: 60, hp: -20 },
    },
    reward_json: { silver: 60 },
    is_unique: 0,
  },
  {
    id: 'enc_wounded_swordsman', name: '负剑客', name_en: 'The Wounded Swordsman',
    description: '道旁躺着一名负伤的剑客，握剑的手仍未松开。',
    condition_json: { realmMin: 1, probability: 0.12 },
    weight: 18,
    options_json: {
      出手施救: { exp: 100, silver: -50, hp: 30 },
      谨慎绕过: { exp: 40, silver: 60 },
    },
    reward_json: { exp: 50 },
    is_unique: 0,
  },
  {
    id: 'enc_mysterious_woman', name: '蒙面女子', name_en: 'The Veiled Woman',
    description: '月下纱衣女子拦路，只问一句「敢不敢同行」。',
    condition_json: { realmMin: 2, probability: 0.07 },
    weight: 12,
    options_json: {
      与她同行: { exp: 200, qi: 50, hp: 30 },
      婉拒其邀: { silver: 150, exp: 30 },
    },
    reward_json: { qi: 20 },
    is_unique: 0,
  },
  {
    id: 'enc_lost_child', name: '迷途孩童', name_en: 'Lost Child',
    description: '孩童蹲在墙角哭泣，衣襟上绣着一个门派徽记。',
    condition_json: { realmMin: 0, probability: 0.1 },
    weight: 16,
    options_json: {
      送其归家: { exp: 80, silver: 150, hp: 20 },
      不予理会: { exp: 20, silver: 30 },
    },
    reward_json: { silver: 40 },
    is_unique: 0,
  },
  {
    id: 'enc_jade_in_mud', name: '泥中玉', name_en: 'Jade in the Mud',
    description: '行路泥泞，脚下似有硬物。拾起竟是一枚温润的古玉。',
    condition_json: { realmMin: 0, probability: 0.14 },
    weight: 20,
    options_json: {
      收下此玉: { exp: 60, silver: 100, qi: 10 },
      弃之不顾: { exp: 40, hp: 10 },
    },
    reward_json: { silver: 30 },
    is_unique: 0,
  },
  {
    id: 'enc_tavern_duel', name: '酒肆斗', name_en: 'Tavern Duel',
    description: '酒肆中两拨人马争执不下，掌柜连声相求，来者却拔了刀。',
    condition_json: { realmMin: 1, probability: 0.13 },
    weight: 18,
    options_json: {
      拔剑相护: { exp: 180, silver: 70, qi: 30 },
      静观其变: { exp: 50, silver: 40 },
    },
    reward_json: { exp: 70 },
    is_unique: 0,
  },
  {
    id: 'enc_forest_hermit', name: '林中隐士', name_en: 'Forest Hermit',
    description: '林中空地有白发老者对弈，见你至，抬手邀你对弈一局。',
    condition_json: { realmMin: 3, probability: 0.08 },
    weight: 12,
    options_json: {
      对弈请教: { exp: 220, qi: 40 },
      观棋不语: { exp: 90, silver: 80 },
    },
    reward_json: { exp: 80 },
    is_unique: 0,
  },
  {
    id: 'enc_poison_wine', name: '蒙汗药酒', name_en: 'Drugged Wine',
    description: '店家殷勤斟酒，却闻得酒中一股极淡的异香。',
    condition_json: { realmMin: 1, probability: 0.11 },
    weight: 16,
    options_json: {
      佯装饮下: { exp: 150, qi: 25, hp: -15 },
      掀翻酒杯: { exp: 90, silver: -60 },
    },
    reward_json: { exp: 50 },
    is_unique: 0,
  },
  {
    id: 'enc_rival_challenge', name: '宿敌挑衅', name_en: 'Challenge of a Rival',
    description: '昔日宿敌拦于道中，衣袖已被血浸透，却仍执剑相向。',
    condition_json: { realmMin: 4, probability: 0.09 },
    weight: 14,
    options_json: {
      应战到底: { exp: 300, qi: 70, hp: -30 },
      绕道而行: { silver: 120, exp: 40 },
    },
    reward_json: { exp: 120 },
    is_unique: 0,
  },
  {
    id: 'enc_ancient_well', name: '古井回音', name_en: 'Echoing Well',
    description: '荒村古井边传来兵刃交击之声，井口幽幽透出寒气。',
    condition_json: { realmMin: 2, probability: 0.09 },
    weight: 12,
    options_json: {
      跃入查看: { exp: 190, qi: 45, hp: -20 },
      封井而去: { exp: 60, silver: 90 },
    },
    reward_json: { exp: 70 },
    is_unique: 0,
  },
  {
    id: 'enc_scroll_in_well', name: '井底残卷', name_en: 'Torn Scroll',
    description: '打捞枯井时，井壁上竟贴着一卷未被水浸的残破秘籍。',
    condition_json: { realmMin: 2, probability: 0.08 },
    weight: 11,
    options_json: {
      揭下残卷: { exp: 240, qi: 50 },
      拓印碑文: { exp: 110, silver: 130 },
    },
    reward_json: { exp: 90 },
    is_unique: 0,
  },
  {
    id: 'enc_wandering_monk', name: '云游僧人', name_en: 'Wandering Monk',
    description: '云游僧人拦路化缘，袈裟下露出的一角竟有刀光。',
    condition_json: { realmMin: 3, probability: 0.08 },
    weight: 12,
    options_json: {
      一较高下: { exp: 250, qi: 55, hp: -25 },
      布施结缘: { silver: -150, exp: 80, hp: 25 },
    },
    reward_json: { exp: 100 },
    is_unique: 0,
  },
  {
    id: 'enc_treasure_guardians', name: '古墓守卫', name_en: 'Tomb Guardians',
    description: '机关石门缓缓开启，两尊铜俑眼中红光大盛。',
    condition_json: { realmMin: 5, probability: 0.07 },
    weight: 10,
    options_json: {
      硬闯石门: { exp: 380, qi: 80, hp: -40 },
      智取机关: { exp: 200, silver: 220 },
    },
    reward_json: { exp: 150 },
    is_unique: 0,
  },
  {
    id: 'enc_silent_killer', name: '无声之影', name_en: 'Silent Shadow',
    description: '灯影忽灭，再亮时你已在三丈之外，身后多了一道影。',
    condition_json: { realmMin: 5, probability: 0.06 },
    weight: 10,
    options_json: {
      转身迎战: { exp: 320, qi: 60, hp: -30 },
      闭目运功: { exp: 150, qi: 90 },
    },
    reward_json: { qi: 30 },
    is_unique: 0,
  },
  {
    id: 'enc_mirror_spirit', name: '镜中影', name_en: 'Mirror Shade',
    description: '古镜中映出的身影比你慢了一拍——它抬起手，指向你的后心。',
    condition_json: { realmMin: 6, probability: 0.06 },
    weight: 10,
    options_json: {
      破镜而出: { exp: 400, qi: 90, hp: -35 },
      以心御镜: { exp: 220, qi: 120 },
    },
    reward_json: { qi: 50 },
    is_unique: 0,
  },
  {
    id: 'enc_immortal_merchant', name: '云游商人', name_en: 'Cloud Merchant',
    description: '云海之上出现一叶孤舟，舟上商人兜售着说不清来路的物件。',
    condition_json: { realmMin: 7, probability: 0.05 },
    weight: 8,
    options_json: {
      买下珍物: { gold: 40, exp: 200 },
      与之攀谈: { exp: 350, qi: 70 },
    },
    reward_json: { qi: 40 },
    is_unique: 0,
  },
  {
    id: 'enc_heavenly_gate', name: '天门', name_en: 'Gate of Heaven',
    description: '云海裂开一道缝隙，缝隙之后有金光，也有寒意。',
    condition_json: { realmMin: 8, probability: 0.04 },
    weight: 6,
    options_json: {
      推门而入: { exp: 600, qi: 150, hp: -50 },
      转身离去: { silver: 500, exp: 120 },
    },
    reward_json: { exp: 200 },
    is_unique: 1,
  },
  {
    id: 'enc_cold_spring', name: '寒泉眼', name_en: 'Cold Spring Eye',
    description: '山坳间一泓寒泉终年不结冰，饮之彻骨，却令人经脉一清。',
    condition_json: { realmMin: 2, realmMax: 8, probability: 0.09 },
    weight: 13,
    options_json: {
      掬水而饮: { exp: 170, qi: 65, hp: -20 },
      沿泉寻找源头: { exp: 130, silver: 160, qi: 25 },
    },
    reward_json: { qi: 25 },
    is_unique: 0,
  },
];
