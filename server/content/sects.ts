import { SectDef } from './types';
import { FACTION_EXPANSIONS } from './skills_expansion';

/**
 * 24 门派
 *
 * 势力类型划分：
 *   orthodox  正道   —— 华山/武当/少林/唐门/华山剑派等
 *   unorthodox 魔道   —— 魔教/日月神教等
 *   neutral   中立   —— 丐帮/唐门/巨鲸帮等
 *   sect      世家   —— 轩辕世家/中原神剑门等
 *   royal     朝廷   —— 锦衣卫/东厂等
 *
 * skill_ids 引用 game_skills.id，生成器会做交叉引用校验。
 *
 * 每个门派的 skill_ids = 基础武学（4 门核心）+ 扩充武学（入门/中坚/上乘/绝学），
 * 形成完整的传承脉络，而不是零散几门功夫。
 */

/** 从扩充包取某门派的全部武学 id */
function expansionIds(sectId: string): string[] {
  return (FACTION_EXPANSIONS[sectId] ?? []).map((s) => s.id);
}

/** 门派核心武学 + 扩充武学 */
function lineage(sectId: string, core: string[]): string[] {
  return [...core, ...expansionIds(sectId)];
}

export const SECT_DEFS: SectDef[] = [
  {
    id: 'shaolin', name: '少林派', name_en: 'Shaolin Temple',
    description: '禅宗祖庭，以易筋经与金刚不坏之身名震天下。门人重武德轻杀伐。',
    faction_type: 'orthodox', base_attack: 18, base_defense: 26, base_qi_rate: 12,
    recruit_cost: 200, required_realm: 0, max_members: 120,
    skill_ids: lineage('shaolin', ['skill_roxiang_gong', 'skill_yijin_jing', 'skill_huoyun_gong', 'skill_quantong_jue']),
  },
  {
    id: 'wudang', name: '武当派', name_en: 'Wudang Sect',
    description: '内家拳祖庭，以太极剑意与纯阳内息著称。门下弟子清静无为，出手却绵里藏针。',
    faction_type: 'orthodox', base_attack: 20, base_defense: 22, base_qi_rate: 20,
    recruit_cost: 240, required_realm: 1, max_members: 110,
    skill_ids: lineage('wudang', ['skill_taiji_jian', 'skill_chunyang_gong', 'skill_qinggong_gong', 'skill_wudang_quan']),
  },
  {
    id: 'tangmen', name: '唐门', name_en: 'Tang Clan',
    description: '蜀中暗器世家，毒药机关冠绝天下。轻功卓绝，擅以暗器夺敌于百里之外。',
    faction_type: 'neutral', base_attack: 24, base_defense: 16, base_qi_rate: 16,
    recruit_cost: 260, required_realm: 2, max_members: 90,
    skill_ids: lineage('tangmen', ['skill_tangmen_wanli', 'skill_qinggong_gong', 'skill_duzhen_shu', 'skill_lianxing_zhen']),
  },
  {
    id: 'huajianmen', name: '华山剑派', name_en: 'Huashan Sect',
    description: '五岳剑派之首，以剑名世。剑气凌厉孤高，素有「君子剑」之风。',
    faction_type: 'orthodox', base_attack: 28, base_defense: 18, base_qi_rate: 14,
    recruit_cost: 280, required_realm: 3, max_members: 100,
    skill_ids: lineage('huajianmen', ['skill_zixiao_jian', 'skill_huashan_nei', 'skill_jianyi_wuxin', 'skill_panyu_pianfa']),
  },
  {
    id: 'beimabang', name: '北马帮', name_en: 'Northern Caravan',
    description: '走北地的马帮世家，镖行天下。刀马雄浑，闯荡四方而消息灵通。',
    faction_type: 'neutral', base_attack: 22, base_defense: 24, base_qi_rate: 10,
    recruit_cost: 180, required_realm: 0, max_members: 130,
    skill_ids: lineage('beimabang', ['skill_beima_gunfa', 'skill_tiebu_shan', 'skill_shanfu_jian']),
  },
  {
    id: 'tancefu', name: '探花府', name_en: 'Tanhua Manor',
    description: '朝廷重臣府中豢养的江湖高手，文武双全，擅长情报与暗杀。',
    faction_type: 'royal', base_attack: 26, base_defense: 20, base_qi_rate: 15,
    recruit_cost: 320, required_realm: 4, max_members: 70,
    skill_ids: lineage('tancefu', ['skill_tanhua_san', 'skill_yinji_sanshou', 'skill_buque_zhen']),
  },
  {
    id: 'huazhong_xianpao', name: '华中仙炮', name_en: 'Huazhong Immortal Cannon',
    description: '海外仙山一脉，衣着华贵不似中原武学，掌中火力却能摧山断岳。',
    faction_type: 'unorthodox', base_attack: 32, base_defense: 14, base_qi_rate: 18,
    recruit_cost: 400, required_realm: 5, max_members: 60,
    skill_ids: lineage('huazhong_xianpao', ['skill_huazhong_pao', 'skill_xianpao_tun', 'skill_yuheng_gong']),
  },
  {
    id: 'xuanyuan_shijia', name: '轩辕世家', name_en: 'Xuanyuan Clan',
    description: '传承千年的上古世家，铸剑与骑战并重，府中藏有神兵利器。',
    faction_type: 'sect', base_attack: 30, base_defense: 28, base_qi_rate: 12,
    recruit_cost: 360, required_realm: 4, max_members: 85,
    skill_ids: lineage('xuanyuan_shijia', ['skill_xuanyuan_jian', 'skill_zhanma_shu', 'skill_tieji_shenjin']),
  },
  {
    id: 'gaibang', name: '丐帮', name_en: 'Beggars Sect',
    description: '天下第一大帮，帮众遍布天下。降龙十八掌刚猛，逍遥拳法飘忽。',
    faction_type: 'neutral', base_attack: 24, base_defense: 22, base_qi_rate: 18,
    recruit_cost: 200, required_realm: 1, max_members: 150,
    skill_ids: lineage('gaibang', ['skill_xianglong_shizhang', 'skill_xiaoyaoquan', 'skill_luohan_gun', 'skill_hunshifa']),
  },
  {
    id: 'hefeng_pai', name: '鹤风派', name_en: 'Crane Wind School',
    description: '云游四海的女侠所创，讲究轻身御风与借力打力，门下多出奇制胜。',
    faction_type: 'neutral', base_attack: 22, base_defense: 18, base_qi_rate: 20,
    recruit_cost: 260, required_realm: 2, max_members: 80,
    skill_ids: lineage('hefeng_pai', ['skill_hefeng_wuxin', 'skill_lingbo_weibu', 'skill_yunshuang_san']),
  },
  {
    id: 'chushanmen', name: '楚山门', name_en: 'Chushan Sect',
    description: '楚地剑修门派，讲究以身合剑，御剑千里取敌首级。',
    faction_type: 'orthodox', base_attack: 30, base_defense: 16, base_qi_rate: 16,
    recruit_cost: 300, required_realm: 3, max_members: 85,
    skill_ids: lineage('chushanmen', ['skill_yujian_shu', 'skill_chushan_jianyi', 'skill_wuxing_jian']),
  },
  {
    id: 'mingjianzhai', name: '明剑斋', name_en: 'Mingjian Studio',
    description: '铸剑与剑修并立的名斋，剑意纯粹，最重「一往无前」的心境。',
    faction_type: 'orthodox', base_attack: 34, base_defense: 15, base_qi_rate: 15,
    recruit_cost: 340, required_realm: 4, max_members: 75,
    skill_ids: lineage('mingjianzhai', ['skill_mingjian_shu', 'skill_chunjian_yi', 'skill_hanying_bo']),
  },
  {
    id: 'wanfa_men', name: '万法门', name_en: 'Wanfa Sect',
    description: '兼收各派之长，主张万法归一。门中弟子多兼修数门武学。',
    faction_type: 'neutral', base_attack: 26, base_defense: 24, base_qi_rate: 22,
    recruit_cost: 320, required_realm: 4, max_members: 95,
    skill_ids: lineage('wanfa_men', ['skill_wanfa_hun', 'skill_wanfu_tong', 'skill_baihuan_zhuan']),
  },
  {
    id: 'xuedao', name: '雪刀', name_en: 'Snow Blade',
    description: '北境雪山上的独行刀客，刀意凛冽孤绝，常年行走于极寒之地。',
    faction_type: 'unorthodox', base_attack: 32, base_defense: 20, base_qi_rate: 12,
    recruit_cost: 380, required_realm: 5, max_members: 65,
    skill_ids: lineage('xuedao', ['skill_xuedao_liu', 'skill_bingxin_po', 'skill_hanshan_gong']),
  },
  {
    id: 'lingjiao', name: '灵教', name_en: 'Spirit Cult',
    description: '西域魔教，以蛊毒与幻术制人。教主行事不择手段，门人阴狠难测。',
    faction_type: 'unorthodox', base_attack: 30, base_defense: 18, base_qi_rate: 24,
    recruit_cost: 420, required_realm: 6, max_members: 70,
    skill_ids: lineage('lingjiao', ['skill_lingjiao_gu', 'skill_huanzhen_shu', 'skill_moyu_gong']),
  },
  {
    id: 'zhongshan_jianke', name: '中山剑客', name_en: 'Zhongshan Swordsmen',
    description: '中原剑客的松散联盟，多为游侠剑客独自行走，讲究快意恩仇。',
    faction_type: 'neutral', base_attack: 28, base_defense: 20, base_qi_rate: 16,
    recruit_cost: 240, required_realm: 2, max_members: 120,
    skill_ids: lineage('zhongshan_jianke', ['skill_zhongshan_jian', 'skill_saoyang_san', 'skill_qingping_jian']),
  },
  {
    id: 'qingming_jiao', name: '清明教', name_en: 'Qingming Cult',
    description: '江南秘宗教门，讲究医道与毒术并行，门中弟子多为女子。',
    faction_type: 'sect', base_attack: 22, base_defense: 22, base_qi_rate: 20,
    recruit_cost: 280, required_realm: 3, max_members: 85,
    skill_ids: lineage('qingming_jiao', ['skill_qingming_yulu', 'skill_liuxin_zhensu', 'skill_guzhang_gong']),
  },
  {
    id: 'taixuan_dao', name: '太玄道', name_en: 'Taixuan Dao',
    description: '玄门正宗，符箓与内丹并重，讲究清净无为与因果轮回。',
    faction_type: 'orthodox', base_attack: 20, base_defense: 28, base_qi_rate: 24,
    recruit_cost: 320, required_realm: 4, max_members: 90,
    skill_ids: lineage('taixuan_dao', ['skill_fuli_shu', 'skill_taixuan_dao', 'skill_lingyun_tianxia']),
  },
  {
    id: 'jinyi_lan', name: '锦衣卫', name_en: 'Jinyiwei',
    description: '皇帝近卫，训练有素，行动如风。刀法与轻功皆为一时之选。',
    faction_type: 'royal', base_attack: 30, base_defense: 26, base_qi_rate: 14,
    recruit_cost: 400, required_realm: 5, max_members: 60,
    skill_ids: lineage('jinyi_lan', ['skill_jinyi_dao', 'skill_lieyan_gong', 'skill_shenxing_bu']),
  },
  {
    id: 'tangshan_yinsi', name: '嵩山少林寺', name_en: 'Songshan Shaolin',
    description: '北地嵩山的武学宗派，与南方少林同源而别传，佛门重地。',
    faction_type: 'orthodox', base_attack: 20, base_defense: 28, base_qi_rate: 14,
    recruit_cost: 260, required_realm: 2, max_members: 95,
    skill_ids: lineage('tangshan_yinsi', ['skill_luohan_gun', 'skill_roxiang_gong', 'skill_tieshan_gong']),
  },
  {
    id: 'xingxiu_dao', name: '星宿道', name_en: 'Xingxiu Dao',
    description: '西域星宿一脉，擅驱虫驭兽与暗器，行事诡秘难测。',
    faction_type: 'unorthodox', base_attack: 28, base_defense: 20, base_qi_rate: 20,
    recruit_cost: 380, required_realm: 5, max_members: 70,
    skill_ids: lineage('xingxiu_dao', ['skill_xingxiu_qiu', 'skill_chonghuan_shu', 'skill_yinhe_gong']),
  },
  {
    id: 'wanquan_zhai', name: '万泉斋', name_en: 'Wanquan Studio',
    description: '医武兼修的隐世别院，针石之术冠绝天下，亦通晓养生驻颜之术。',
    faction_type: 'sect', base_attack: 18, base_defense: 26, base_qi_rate: 22,
    recruit_cost: 300, required_realm: 3, max_members: 80,
    skill_ids: lineage('wanquan_zhai', ['skill_wanquan_zhen', 'skill_bujin_gong', 'skill_yishou_shu']),
  },
  {
    id: 'mengshi_jia', name: '孟氏家', name_en: 'Meng Clan',
    description: '江南书香门第以武传家，枪法与书法并称，刚柔并济。',
    faction_type: 'sect', base_attack: 26, base_defense: 22, base_qi_rate: 16,
    recruit_cost: 260, required_realm: 2, max_members: 85,
    skill_ids: lineage('mengshi_jia', ['skill_mengshi_qiang', 'skill_ruyi_quan', 'skill_yushu_shu']),
  },
  {
    id: 'tianji_ge', name: '天机阁', name_en: 'Tianji Pavilion',
    description: '消息与机关并重的隐世组织，门中弟子多精于暗器、阵法与易容。',
    faction_type: 'neutral', base_attack: 24, base_defense: 24, base_qi_rate: 18,
    recruit_cost: 340, required_realm: 4, max_members: 75,
    skill_ids: lineage('tianji_ge', ['skill_tianji_suan', 'skill_yiren_shu', 'skill_liuxing_zhen']),
  },
];
