import { SkillDef, SkillEffectType, SkillRarity, SkillType } from './types';
import { SKILL_DEFS, skillAssetPath, skillLevelTable } from './skills';

/**
 * 武学扩充包 —— 补足 24 门派的完整武学体系
 *
 * 目标：让每个门派都有「入门 → 中坚 → 上乘 → 绝学」四档完整传承，
 * 而不是只挂三四门零散功夫。层次越深，境界门槛越高、数值越强。
 *
 * 设计原则：
 *   1. id 唯一且稳定（`skill_<sect>_<层级>_<序号>`），重复生成不漂移。
 *   2. 数值沿用 levelTable 的 1.35 次幂成长，effect_value 为 1 级数值。
 *   3. 层级与 rarity 对应：入门 common/fine，中坚 fine/rare，上乘 rare/epic，绝学 epic/legend。
 *   4. 每个门派至少覆盖 attack / defense / qi_rate 三类效果，
 *      避免只堆攻击导致玩法单调。
 */

interface ExpandSeed {
  id: string;
  name: string;
  /** 归属门派；江湖散功无门派 */
  sect?: string;
  type: SkillType;
  effect: SkillEffectType;
  base: number;
  rarity: SkillRarity;
  realm: number;
  cost: number;
  maxLevel?: number;
  desc: string;
}

/**
 * 24 门派 × 4 层级 × 2~3 门 = 约 110 门扩充武学。
 * 层级命名体现武学品阶：入门 / 中坚 / 上乘 / 绝学。
 */
const FACTION_EXPANSIONS: Record<string, ExpandSeed[]> = {
  shaolin: [
    { id: 'skill_shaolin_ruyi_zhang', name: '如意神掌', sect: 'shaolin', type: 'external', effect: 'attack', base: 15, rarity: 'fine', realm: 1, cost: 140, desc: '少林三十六路掌法之精要，掌随意动，劲力收放自如。' },
    { id: 'skill_shaolin_yulu_gong', name: '玉露功', sect: 'shaolin', type: 'internal', effect: 'qi_rate', base: 8, rarity: 'fine', realm: 1, cost: 150, desc: '吐纳玉露润泽经脉，修行进度稳步上行。' },
    { id: 'skill_shaolin_wuzu_gong', name: '无住功', sect: 'shaolin', type: 'internal', effect: 'defense', base: 13, rarity: 'fine', realm: 2, cost: 190, desc: '心无挂碍、气无定势，护体真气随之圆融无碍。' },
    { id: 'skill_shaolin_luohan_yin', name: '罗汉印', sect: 'shaolin', type: 'secret', effect: 'attack', base: 26, rarity: 'rare', realm: 4, cost: 400, desc: '十八罗汉手印化入掌法，一印之下力重千钧。' },
    { id: 'skill_shaolin_daxiang_gong', name: '大象功', sect: 'shaolin', type: 'internal', effect: 'hp', base: 32, rarity: 'rare', realm: 4, cost: 380, desc: '佛门横练至刚之法，筋骨如象，气血如炉。' },
    { id: 'skill_shaolin_wuliang_jin', name: '无量劲', sect: 'shaolin', type: 'internal', effect: 'attack', base: 30, rarity: 'epic', realm: 6, cost: 620, maxLevel: 15, desc: '少林不传之秘，劲力如海无量，随心而动无有穷尽。' },
    { id: 'skill_shaolin_buding_jin', name: '不动明王印', sect: 'shaolin', type: 'secret', effect: 'defense', base: 38, rarity: 'legend', realm: 8, cost: 1100, maxLevel: 12, desc: '坐禅入定可入无我境地，一身刀兵加身亦如清风拂面。' },
  ],
  wudang: [
    { id: 'skill_wudang_taiji_zhang', name: '太极掌', sect: 'wudang', type: 'external', effect: 'defense', base: 14, rarity: 'fine', realm: 1, cost: 140, desc: '以拳化掌，劲走圆弧，四两拨千斤。' },
    { id: 'skill_wudang_sanhuan_tui', name: '三环推手', sect: 'wudang', type: 'external', effect: 'dodge', base: 11, rarity: 'fine', realm: 2, cost: 200, desc: '连推三环，劲走螺旋，敌进我退总是先手。' },
    { id: 'skill_wudang_taiji_zhen', name: '太极真劲', sect: 'wudang', type: 'internal', effect: 'attack', base: 25, rarity: 'rare', realm: 4, cost: 420, desc: '内劲透出，敌之一身劲力尽数还施彼身。' },
    { id: 'skill_wudang_wuji_taiji', name: '无极太极', sect: 'wudang', type: 'secret', effect: 'defense', base: 34, rarity: 'epic', realm: 6, cost: 600, maxLevel: 15, desc: '太极之无极形态，敌力愈强则我之防御愈厚。' },
    { id: 'skill_wudang_zhenwu_jian', name: '真武剑诀', sect: 'wudang', type: 'external', effect: 'attack', base: 34, rarity: 'epic', realm: 6, cost: 580, desc: '武当镇派剑诀，剑气冲霄如真武降世。' },
    { id: 'skill_wudang_qingwu_jue', name: '清微诀', sect: 'wudang', type: 'internal', effect: 'qi_rate', base: 20, rarity: 'legend', realm: 8, cost: 1050, maxLevel: 12, desc: '道门无上心法，清微之下真气自生不息。' },
  ],
  tangmen: [
    { id: 'skill_tangmen_liuxing_fa', name: '流星手法', sect: 'tangmen', type: 'external', effect: 'crit', base: 12, rarity: 'fine', realm: 2, cost: 195, desc: '暗器出手如流星赶月，专打咽喉眉心。' },
    { id: 'skill_tangmen_wudu_tang', name: '五毒内功', sect: 'tangmen', type: 'internal', effect: 'hp', base: 14, rarity: 'fine', realm: 2, cost: 200, desc: '唐门养毒于身的内门心法，抗毒愈强。' },
    { id: 'skill_tangmen_liuxin_gong', name: '流星心法', sect: 'tangmen', type: 'internal', effect: 'qi_rate', base: 12, rarity: 'fine', realm: 2, cost: 205, desc: '唐门弟子入门内息法，暗器手法需以内力催发。' },
    { id: 'skill_tangmen_yaoyan_fa', name: '要眼法', sect: 'tangmen', type: 'external', effect: 'crit', base: 14, rarity: 'rare', realm: 3, cost: 280, desc: '唐门绝技，专攻敌目，一击即令其失去战力。' },
    { id: 'skill_tangmen_nezha_lei', name: '哪吒雷', sect: 'tangmen', type: 'weapon', effect: 'attack', base: 27, rarity: 'rare', realm: 4, cost: 400, desc: '唐门火器暗器合璧之术，轰然炸响。' },
    { id: 'skill_tangmen_wudu_jifa', name: '五毒济世', sect: 'tangmen', type: 'secret', effect: 'pierce', base: 20, rarity: 'epic', realm: 6, cost: 660, desc: '以毒攻毒兼济世，解毒与施毒同出一源。' },
    { id: 'skill_tangmen_qinggong_ji', name: '踏雪无痕', sect: 'tangmen', type: 'light_skill', effect: 'dodge', base: 18, rarity: 'epic', realm: 5, cost: 520, desc: '轻功之极致，落处不沾半点飞尘。' },
    { id: 'skill_tangmen_lihe_jifa', name: '六合手法', sect: 'tangmen', type: 'secret', effect: 'crit', base: 22, rarity: 'legend', realm: 8, cost: 1080, maxLevel: 12, desc: '唐门至高绝学，六合之内无可遁形。' },
  ],
  huajianmen: [
    { id: 'skill_huajianmen_qingfeng', name: '清风剑法', sect: 'huajianmen', type: 'external', effect: 'attack', base: 21, rarity: 'fine', realm: 3, cost: 205, desc: '华山入门剑法，清风徐来却暗藏杀机。' },
    { id: 'skill_huajianmen_yueying', name: '月影剑', sect: 'huajianmen', type: 'external', effect: 'dodge', base: 13, rarity: 'fine', realm: 3, cost: 225, desc: '剑随身走如月影随身，剑未至而影先到。' },
    { id: 'skill_huajianmen_changfeng', name: '长风破浪', sect: 'huajianmen', type: 'external', effect: 'attack', base: 28, rarity: 'rare', realm: 4, cost: 390, desc: '剑气长驱直入，一往无前不折。' },
    { id: 'skill_huajianmen_zhenyue', name: '镇月式', sect: 'huajianmen', type: 'secret', effect: 'crit', base: 18, rarity: 'epic', realm: 6, cost: 630, desc: '华山七剑绝技，一式之下天地失色。' },
    { id: 'skill_huajianmen_jianxin', name: '剑心通明', sect: 'huajianmen', type: 'internal', effect: 'exp_rate', base: 14, rarity: 'epic', realm: 6, cost: 600, desc: '心与剑通，修炼任何剑法皆事半功倍。' },
    { id: 'skill_huajianmen_hunyuan', name: '混元剑气', sect: 'huajianmen', type: 'internal', effect: 'attack', base: 40, rarity: 'legend', realm: 8, cost: 1120, maxLevel: 12, desc: '华山不传之秘，剑气混元如渊如海。' },
  ],
  beimabang: [
    { id: 'skill_beimabang_kuaidao', name: '快刀斩', sect: 'beimabang', type: 'external', effect: 'crit', base: 13, rarity: 'fine', realm: 1, cost: 145, desc: '镖师走镖必备，三刀之内取人性命。' },
    { id: 'skill_beimabang_tieshang', name: '铁掌', sect: 'beimabang', type: 'external', effect: 'defense', base: 12, rarity: 'fine', realm: 2, cost: 185, desc: '粗布包裹铁掌，专破护体硬气功。' },
    { id: 'skill_beimabang_hufeng', name: '呼风枪', sect: 'beimabang', type: 'weapon', effect: 'attack', base: 19, rarity: 'rare', realm: 3, cost: 300, desc: '枪出带风啸，镖行路上无人敢挡。' },
    { id: 'skill_beimabang_liuyun', name: '流云镖', sect: 'beimabang', type: 'secret', effect: 'pierce', base: 15, rarity: 'rare', realm: 4, cost: 350, desc: '镖旗作暗器，专破甲胄缝隙。' },
    { id: 'skill_beimabang_tiesha', name: '铁沙披身', sect: 'beimabang', type: 'internal', effect: 'hp', base: 28, rarity: 'rare', realm: 4, cost: 360, desc: '以铁沙练体，寻常刀剑难以破其皮肉。' },
    { id: 'skill_beimabang_wanjiao', name: '万里镖旗', sect: 'beimabang', type: 'weapon', effect: 'attack', base: 32, rarity: 'epic', realm: 6, cost: 600, desc: '北马帮帮主绝技，旗影翻飞如万军辟易。' },
    { id: 'skill_beimabang_bianjiang', name: '边江令', sect: 'beimabang', type: 'secret', effect: 'attack', base: 42, rarity: 'legend', realm: 8, cost: 1150, maxLevel: 12, desc: '北马帮走镖三十年的看家绝学，一令既出，沿途绿林皆要辟易。' },
  ],
  tancefu: [
    { id: 'skill_tancefu_shenwu_gong', name: '神武功', sect: 'tancefu', type: 'internal', effect: 'qi_rate', base: 15, rarity: 'fine', realm: 4, cost: 315, desc: '探花府内修心法，杀人之余亦养浩然之气。' },
    { id: 'skill_tancefu_tieqian', name: '铁签手', sect: 'tancefu', type: 'secret', effect: 'pierce', base: 13, rarity: 'fine', realm: 4, cost: 320, desc: '细长铁签专破内腑阴招，伤人于无形。' },
    { id: 'skill_tancefu_wuxie', name: '无相步', sect: 'tancefu', type: 'light_skill', effect: 'dodge', base: 14, rarity: 'rare', realm: 4, cost: 340, desc: '身如无相，纵然当面亦难辨其所在。' },
    { id: 'skill_tancefu_yeyi', name: '夜义剑法', sect: 'tancefu', type: 'external', effect: 'attack', base: 26, rarity: 'rare', realm: 4, cost: 370, desc: '专为夜间行动所创，剑光无声而致命。' },
    { id: 'skill_tancefu_buxing', name: '无形无影', sect: 'tancefu', type: 'secret', effect: 'dodge', base: 20, rarity: 'epic', realm: 6, cost: 640, desc: '探花府不传之秘，形影俱消。' },
    { id: 'skill_tancefu_tanhua_yi', name: '探花易', sect: 'tancefu', type: 'secret', effect: 'crit', base: 19, rarity: 'epic', realm: 6, cost: 660, desc: '改换面貌气度，杀人于谈笑之间。' },
    { id: 'skill_tancefu_zhaoyi', name: '朝天子', sect: 'tancefu', type: 'weapon', effect: 'attack', base: 38, rarity: 'legend', realm: 8, cost: 1100, maxLevel: 12, desc: '探花府镇府之宝，一击定生死。' },
  ],
  huazhong_xianpao: [
    { id: 'skill_huazhong_lianpao', name: '连环炮', sect: 'huazhong_xianpao', type: 'weapon', effect: 'attack', base: 34, rarity: 'rare', realm: 5, cost: 470, desc: '一炮未停二炮已至，火光连成一线。' },
    { id: 'skill_huazhong_huoyu', name: '火雨诀', sect: 'huazhong_xianpao', type: 'secret', effect: 'pierce', base: 16, rarity: 'rare', realm: 5, cost: 480, desc: '火雨倾盆，避无可避。' },
    { id: 'skill_huazhong_bengshan', name: '崩山掌', sect: 'huazhong_xianpao', type: 'external', effect: 'attack', base: 35, rarity: 'epic', realm: 6, cost: 590, desc: '掌风崩山，海外仙山秘传。' },
    { id: 'skill_huazhong_yandian', name: '焰典', sect: 'huazhong_xianpao', type: 'internal', effect: 'attack', base: 30, rarity: 'epic', realm: 6, cost: 640, desc: '海外火功总纲，焚山煮海亦不为过。' },
    { id: 'skill_huazhong_jinqi', name: '金睛火眼', sect: 'huazhong_xianpao', type: 'secret', effect: 'crit', base: 18, rarity: 'epic', realm: 7, cost: 720, desc: '目生金芒，敌人弱点尽收眼底。' },
    { id: 'skill_huazhong_bulie_pao', name: '不留一炮', sect: 'huazhong_xianpao', type: 'weapon', effect: 'attack', base: 44, rarity: 'legend', realm: 9, cost: 1200, maxLevel: 12, desc: '海外仙山无上炮法，一炮之下不留余地。' },
  ],
  xuanyuan_shijia: [
    { id: 'skill_xuanyuan_houyi', name: '厚back剑势', sect: 'xuanyuan_shijia', type: 'external', effect: 'defense', base: 16, rarity: 'fine', realm: 4, cost: 300, desc: '剑势沉稳，兼具攻伐与守御。' },
    { id: 'skill_xuanyuan_qijue', name: '骑诀', sect: 'xuanyuan_shijia', type: 'light_skill', effect: 'dodge', base: 13, rarity: 'fine', realm: 4, cost: 320, desc: '人马合一，骑战之术尽在其中。' },
    { id: 'skill_xuanyuan_tieyi', name: '铁衣诀', sect: 'xuanyuan_shijia', type: 'internal', effect: 'hp', base: 26, rarity: 'rare', realm: 4, cost: 360, desc: '软甲内衬铁片，刀枪难入。' },
    { id: 'skill_xuanyuan_lieji', name: '烈驹诀', sect: 'xuanyuan_shijia', type: 'light_skill', effect: 'crit', base: 16, rarity: 'rare', realm: 5, cost: 400, desc: '人马合一之际，一击致命。' },
    { id: 'skill_xuanyuan_zhanhun', name: '战魂', sect: 'xuanyuan_shijia', type: 'internal', effect: 'attack', base: 36, rarity: 'epic', realm: 7, cost: 700, desc: '上古战魂附体，战意不衰。' },
    { id: 'skill_xuanyuan_jiuzhan', name: '九战剑诀', sect: 'xuanyuan_shijia', type: 'weapon', effect: 'attack', base: 42, rarity: 'legend', realm: 9, cost: 1150, maxLevel: 12, desc: '轩辕世家九代先人血铸的剑诀。' },
  ],
  gaibang: [
    { id: 'skill_gaibang_hongquan', name: '洪拳', sect: 'gaibang', type: 'internal', effect: 'hp', base: 15, rarity: 'fine', realm: 1, cost: 140, desc: '丐帮弟子人人都会的粗浅内功，硬桥硬马。' },
    { id: 'skill_gaibang_liuxin', name: '六畜掌', sect: 'gaibang', type: 'external', effect: 'dodge', base: 12, rarity: 'fine', realm: 1, cost: 130, desc: '街头打架混战练就，出拳没个定规。' },
    { id: 'skill_gaibang_tieqiao', name: '铁拐功', sect: 'gaibang', type: 'weapon', effect: 'attack', base: 18, rarity: 'fine', realm: 2, cost: 185, desc: '丐帮弟子随身铁拐，既是兵器也是拐杖。' },
    { id: 'skill_gaibang_bagong', name: '八步掌', sect: 'gaibang', type: 'light_skill', effect: 'dodge', base: 14, rarity: 'rare', realm: 3, cost: 280, desc: '八步之内身形已至敌后。' },
    { id: 'skill_gaibang_saolei', name: '扫雷鞭', sect: 'gaibang', type: 'weapon', effect: 'crit', base: 16, rarity: 'rare', realm: 4, cost: 330, desc: '鞭走缠绵，专寻空隙下狠手。' },
    { id: 'skill_gaibang_shisanjia', name: '十三家拳', sect: 'gaibang', type: 'external', effect: 'attack', base: 24, rarity: 'rare', realm: 4, cost: 360, desc: '丐帮拳法总汇，十三家各具所长。' },
    { id: 'skill_gaibang_jiuxiao', name: '九爪龙功', sect: 'gaibang', type: 'secret', effect: 'attack', base: 40, rarity: 'legend', realm: 9, cost: 1150, maxLevel: 12, desc: '丐帮帮主不传之秘，九爪探物骨碎金断。' },
  ],
  hefeng_pai: [
    { id: 'skill_hefeng_yunshu', name: '云舒', sect: 'hefeng_pai', type: 'light_skill', effect: 'dodge', base: 12, rarity: 'fine', realm: 2, cost: 190, desc: '身法轻柔如云舒卷，落地不惊草芥。' },
    { id: 'skill_hefeng_nuanying', name: '暖影', sect: 'hefeng_pai', type: 'external', effect: 'attack', base: 19, rarity: 'fine', realm: 2, cost: 195, desc: '剑光温润，招式却绵里藏针。' },
    { id: 'skill_hefeng_fengyan', name: '风眼', sect: 'hefeng_pai', type: 'external', effect: 'crit', base: 15, rarity: 'rare', realm: 4, cost: 340, desc: '看准风中那一点静止，一击即中。' },
    { id: 'skill_hefeng_liushuang', name: '流霜手', sect: 'hefeng_pai', type: 'secret', effect: 'pierce', base: 17, rarity: 'rare', realm: 4, cost: 350, desc: '指尖凝霜，触之经脉尽封。' },
    { id: 'skill_hefeng_yunduo', name: '云朵诀', sect: 'hefeng_pai', type: 'internal', effect: 'qi_rate', base: 16, rarity: 'epic', realm: 6, cost: 620, desc: '内息如云自聚，修为一日千里。' },
    { id: 'skill_hefeng_jiuxiao', name: '鹤翔九霄', sect: 'hefeng_pai', type: 'light_skill', effect: 'dodge', base: 26, rarity: 'legend', realm: 9, cost: 1150, maxLevel: 12, desc: '鹤风派镇派轻功，一纵九霄。' },
  ],
  chushanmen: [
    { id: 'skill_chushan_jianyi_yi', name: '剑意初成', sect: 'chushanmen', type: 'internal', effect: 'exp_rate', base: 11, rarity: 'fine', realm: 3, cost: 215, desc: '以身合剑之始，修行一日千里。' },
    { id: 'skill_chushan_liuyun_jian', name: '流云剑', sect: 'chushanmen', type: 'external', effect: 'attack', base: 22, rarity: 'fine', realm: 3, cost: 230, desc: '剑如流云舒卷，来去无踪。' },
    { id: 'skill_chushan_suizhou', name: '随舟', sect: 'chushanmen', type: 'light_skill', effect: 'dodge', base: 13, rarity: 'rare', realm: 4, cost: 330, desc: '心如随舟浮水，敌力无处着力。' },
    { id: 'skill_chushan_wuxing_zhen', name: '五行真解', sect: 'chushanmen', type: 'secret', effect: 'pierce', base: 19, rarity: 'epic', realm: 6, cost: 650, desc: '五行轮转相生相克，敌招自解。' },
    { id: 'skill_chushan_jianyi_jue', name: '剑意诀', sect: 'chushanmen', type: 'internal', effect: 'attack', base: 32, rarity: 'epic', realm: 7, cost: 700, desc: '楚山剑修不传之秘，意到剑随。' },
    { id: 'skill_chushan_yujian', name: '御剑诀', sect: 'chushanmen', type: 'secret', effect: 'attack', base: 46, rarity: 'legend', realm: 9, cost: 1200, maxLevel: 12, desc: '人剑分离千里取首，楚山绝学极致。' },
  ],
  mingjianzhai: [
    { id: 'skill_mingjianzhai_daoyi', name: '刀意', sect: 'mingjianzhai', type: 'external', effect: 'crit', base: 15, rarity: 'fine', realm: 4, cost: 310, desc: '一刀既出，念头不改。' },
    { id: 'skill_mingjianzhai_qinggang', name: '青钢手', sect: 'mingjianzhai', type: 'external', effect: 'attack', base: 22, rarity: 'fine', realm: 4, cost: 320, desc: '铸剑者的手上功夫，一握便知斤两。' },
    { id: 'skill_mingjianzhai_zhuti', name: '铸体功', sect: 'mingjianzhai', type: 'internal', effect: 'hp', base: 30, rarity: 'rare', realm: 5, cost: 380, desc: '铸剑炉前炼体，筋骨如精铁。' },
    { id: 'skill_mingjianzhai_jianxin', name: '剑心', sect: 'mingjianzhai', type: 'internal', effect: 'crit', base: 20, rarity: 'epic', realm: 7, cost: 690, desc: '心即是剑，出手不疑。' },
    { id: 'skill_mingjianzhai_qingshi', name: '青石诀', sect: 'mingjianzhai', type: 'internal', effect: 'defense', base: 32, rarity: 'epic', realm: 7, cost: 660, desc: '心坚如青石，外物不能移。' },
    { id: 'skill_mingjianzhai_wuming', name: '无名剑', sect: 'mingjianzhai', type: 'weapon', effect: 'attack', base: 48, rarity: 'legend', realm: 9, cost: 1250, maxLevel: 12, desc: '无名之剑，无招之式，斩尽眼前一切阻碍。' },
  ],
  wanfa_men: [
    { id: 'skill_wanfa_men_hun_yuan', name: '混元一气', sect: 'wanfa_men', type: 'internal', effect: 'qi_rate', base: 14, rarity: 'fine', realm: 4, cost: 320, desc: '万法门入门心法，包容诸家。' },
    { id: 'skill_wanfa_men_zhihuan', name: '指环功', sect: 'wanfa_men', type: 'external', effect: 'crit', base: 14, rarity: 'fine', realm: 4, cost: 330, desc: '手上功夫驳杂却样样拿得出手。' },
    { id: 'skill_wanfa_men_tongyi', name: '通一门', sect: 'wanfa_men', type: 'internal', effect: 'exp_rate', base: 16, rarity: 'rare', realm: 5, cost: 420, desc: '触类旁通，兼修数门而皆精进。' },
    { id: 'skill_wanfa_men_bahuan', name: '八荒六合', sect: 'wanfa_men', type: 'external', effect: 'attack', base: 30, rarity: 'epic', realm: 7, cost: 680, desc: '八方六合俱在掌握，一招出而八面来敌俱退。' },
    { id: 'skill_wanfa_men_wunian', name: '无念', sect: 'wanfa_men', type: 'internal', effect: 'defense', base: 34, rarity: 'epic', realm: 7, cost: 650, desc: '心无杂念则气不外泄，护体浑厚。' },
    { id: 'skill_wanfa_men_zongyi', name: '万法总归', sect: 'wanfa_men', type: 'secret', effect: 'attack', base: 50, rarity: 'legend', realm: 9, cost: 1250, maxLevel: 12, desc: '万法归一，抬手便是绝学。' },
  ],
  xuedao: [
    { id: 'skill_xuedao_hanying', name: '寒影刀', sect: 'xuedao', type: 'external', effect: 'attack', base: 24, rarity: 'fine', realm: 5, cost: 400, desc: '刀影如寒雾中的魅影。' },
    { id: 'skill_xuedao_bingxin', name: '冰心诀', sect: 'xuedao', type: 'internal', effect: 'defense', base: 20, rarity: 'rare', realm: 5, cost: 420, desc: '心如冰湖，任他风浪不起波澜。' },
    { id: 'skill_xuedao_duanbing', name: '断冰掌', sect: 'xuedao', type: 'external', effect: 'pierce', base: 18, rarity: 'rare', realm: 5, cost: 430, desc: '掌风所至，冰裂如帛。' },
    { id: 'skill_xuedao_liuying', name: '留影刀', sect: 'xuedao', type: 'secret', effect: 'dodge', base: 19, rarity: 'epic', realm: 6, cost: 650, desc: '刀过留影，人已无踪。' },
    { id: 'skill_xuedao_hanshen', name: '寒神功', sect: 'xuedao', type: 'internal', effect: 'attack', base: 34, rarity: 'epic', realm: 7, cost: 690, desc: '寒气入体，愈战愈寒。' },
    { id: 'skill_xuedao_liubing', name: '流冰刀诀', sect: 'xuedao', type: 'weapon', effect: 'attack', base: 46, rarity: 'legend', realm: 9, cost: 1220, maxLevel: 12, desc: '雪刀一脉绝学，刀过处冰雪随行。' },
  ],
  lingjiao: [
    { id: 'skill_lingjiao_hanchan', name: '寒蝉蛊', sect: 'lingjiao', type: 'secret', effect: 'hp', base: 22, rarity: 'fine', realm: 6, cost: 480, desc: '入体则寒热交替，生不如死。' },
    { id: 'skill_lingjiao_moxin', name: '魔心', sect: 'lingjiao', type: 'internal', effect: 'attack', base: 28, rarity: 'rare', realm: 6, cost: 500, desc: '魔气攻心，战力暴涨。' },
    { id: 'skill_lingjiao_tianxiang', name: '天象蛊', sect: 'lingjiao', type: 'secret', effect: 'pierce', base: 22, rarity: 'epic', realm: 7, cost: 700, desc: '蛊虫代主受尽万毒而不死。' },
    { id: 'skill_lingjiao_wuying', name: '无影诀', sect: 'lingjiao', type: 'light_skill', effect: 'dodge', base: 20, rarity: 'epic', realm: 7, cost: 680, desc: '西域幻术身法，杀人无影无踪。' },
    { id: 'skill_lingjiao_moyu_zhong', name: '魔域真解', sect: 'lingjiao', type: 'internal', effect: 'qi_rate', base: 24, rarity: 'epic', realm: 7, cost: 720, desc: '魔域之中真气奔涌如潮。' },
    { id: 'skill_lingjiao_wannian_gu', name: '万年蛊', sect: 'lingjiao', type: 'secret', effect: 'attack', base: 48, rarity: 'legend', realm: 9, cost: 1240, maxLevel: 12, desc: '灵教教主亲饲之蛊，一头噬尽天下武学。' },
  ],
  zhongshan_jianke: [
    { id: 'skill_zhongshan_qingping_jian', name: '青萍剑诀', sect: 'zhongshan_jianke', type: 'external', effect: 'attack', base: 18, rarity: 'fine', realm: 2, cost: 190, desc: '中原游侠必修之剑诀。' },
    { id: 'skill_zhongshan_jianxin', name: '剑心诀', sect: 'zhongshan_jianke', type: 'internal', effect: 'qi_rate', base: 14, rarity: 'fine', realm: 2, cost: 200, desc: '游侠剑客的内息法门，走南闯北最需此功打底。' },
    { id: 'skill_zhongshan_fengjiao', name: '风角', sect: 'zhongshan_jianke', type: 'light_skill', effect: 'dodge', base: 12, rarity: 'fine', realm: 2, cost: 195, desc: '侧身借风而行，滑不留手。' },
    { id: 'skill_zhongshan_yizhi', name: '一指禅', sect: 'zhongshan_jianke', type: 'secret', effect: 'pierce', base: 13, rarity: 'rare', realm: 3, cost: 290, desc: '一根手指点破护体真气。' },
    { id: 'skill_zhongshan_wanjian', name: '万剑归宗', sect: 'zhongshan_jianke', type: 'external', effect: 'attack', base: 27, rarity: 'rare', realm: 4, cost: 380, desc: '剑客独行，却以万剑护身。' },
    { id: 'skill_zhongshan_jiuxiao', name: '九霄剑气', sect: 'zhongshan_jianke', type: 'secret', effect: 'crit', base: 21, rarity: 'epic', realm: 7, cost: 690, desc: '剑气冲霄，一击致命。' },
    { id: 'skill_zhongshan_yi_jian', name: '一剑', sect: 'zhongshan_jianke', type: 'weapon', effect: 'attack', base: 44, rarity: 'legend', realm: 9, cost: 1180, maxLevel: 12, desc: '一生只出一剑，出则无回。' },
  ],
  qingming_jiao: [
    { id: 'skill_qingming_yulu_shu', name: '玉露术', sect: 'qingming_jiao', type: 'secret', effect: 'hp', base: 18, rarity: 'fine', realm: 3, cost: 225, desc: '秘制药露固本培元。' },
    { id: 'skill_qingming_neidan', name: '内丹术', sect: 'qingming_jiao', type: 'internal', effect: 'qi_rate', base: 12, rarity: 'fine', realm: 3, cost: 230, desc: '内丹温养，修为稳步精进。' },
    { id: 'skill_qingming_guzhang', name: '鼓掌毒掌', sect: 'qingming_jiao', type: 'external', effect: 'attack', base: 21, rarity: 'rare', realm: 4, cost: 330, desc: '掌毒随鼓点渗入敌体。' },
    { id: 'skill_qingming_wuxi', name: '无息毒', sect: 'qingming_jiao', type: 'secret', effect: 'pierce', base: 19, rarity: 'epic', realm: 6, cost: 620, desc: '中毒之后浑然不觉，待发作已无力回天。' },
    { id: 'skill_qingming_qingming_gong', name: '清明功', sect: 'qingming_jiao', type: 'internal', effect: 'exp_rate', base: 14, rarity: 'epic', realm: 6, cost: 610, desc: '心清明则气通达，修行一日千里。' },
    { id: 'skill_qingming_huichun', name: '回春妙手', sect: 'qingming_jiao', type: 'secret', effect: 'hp', base: 40, rarity: 'legend', realm: 9, maxLevel: 12, cost: 1200, desc: '起死回生，医武双绝的至高境界。' },
  ],
  taixuan_dao: [
    { id: 'skill_taixuan_xuangu', name: '玄谷吐纳', sect: 'taixuan_dao', type: 'internal', effect: 'qi_rate', base: 13, rarity: 'fine', realm: 4, cost: 300, desc: '玄门静坐吐纳，真气自生。' },
    { id: 'skill_taixuan_fuzhang', name: '伏彰法', sect: 'taixuan_dao', type: 'secret', effect: 'crit', base: 14, rarity: 'fine', realm: 4, cost: 310, desc: '符箓加身，敌人气机一滞。' },
    { id: 'skill_taixuan_huojian', name: '火剑诀', sect: 'taixuan_dao', type: 'external', effect: 'attack', base: 24, rarity: 'rare', realm: 5, cost: 370, desc: '剑气携火，焚身夺魄。' },
    { id: 'skill_taixuan_leyin', name: '雷音', sect: 'taixuan_dao', type: 'secret', effect: 'pierce', base: 20, rarity: 'epic', realm: 7, cost: 680, desc: '雷声所至之处，万法俱灭。' },
    { id: 'skill_taixuan_xuankan', name: '玄坎真诀', sect: 'taixuan_dao', type: 'internal', effect: 'defense', base: 32, rarity: 'epic', realm: 7, cost: 660, desc: '道家玄坎，护体真气浑然天成。' },
    { id: 'skill_taixuan_zhenyan', name: '真言大道', sect: 'taixuan_dao', type: 'secret', effect: 'attack', base: 46, rarity: 'legend', realm: 9, cost: 1240, maxLevel: 12, desc: '真言既出，天地为之色变。' },
  ],
  jinyi_lan: [
    { id: 'skill_jinyi_lan_wei_dao', name: '卫刀', sect: 'jinyi_lan', type: 'weapon', effect: 'defense', base: 16, rarity: 'fine', realm: 5, cost: 390, desc: '御前带刀，进可攻退可守。' },
    { id: 'skill_jinyi_lan_shenbing', name: '神兵诀', sect: 'jinyi_lan', type: 'internal', effect: 'attack', base: 24, rarity: 'rare', realm: 5, cost: 410, desc: '借神兵之锐，出手更狠更准。' },
    { id: 'skill_jinyi_lan_yingzi', name: '影字诀', sect: 'jinyi_lan', type: 'light_skill', effect: 'dodge', base: 14, rarity: 'rare', realm: 5, cost: 420, desc: '身形如影随行，捕风捉影。' },
    { id: 'skill_jinyi_lan_liuhun', name: '六魂斩', sect: 'jinyi_lan', type: 'secret', effect: 'crit', base: 19, rarity: 'epic', realm: 7, cost: 690, desc: '一刀斩魂，锦衣卫密审之刑。' },
    { id: 'skill_jinyi_lan_jinwei', name: '锦卫真气', sect: 'jinyi_lan', type: 'internal', effect: 'hp', base: 30, rarity: 'epic', realm: 7, cost: 670, desc: '御前武学，气血雄浑。' },
    { id: 'skill_jinyi_lan_canglong', name: '藏龙刀', sect: 'jinyi_lan', type: 'weapon', effect: 'attack', base: 48, rarity: 'legend', realm: 9, maxLevel: 12, cost: 1230, desc: '锦衣卫指挥使佩刀，刀名藏龙。' },
  ],
  tangshan_yinsi: [
    { id: 'skill_tangshan_luohan_zhang', name: '罗汉掌', sect: 'tangshan_yinsi', type: 'external', effect: 'attack', base: 15, rarity: 'fine', realm: 2, cost: 165, desc: '嵩山少林入门掌法。' },
    { id: 'skill_tangshan_huixiang', name: '慧相功', sect: 'tangshan_yinsi', type: 'internal', effect: 'hp', base: 16, rarity: 'fine', realm: 2, cost: 170, desc: '佛门养气功夫，筋骨结实。' },
    { id: 'skill_tangshan_wuyi', name: '无意掌', sect: 'tangshan_yinsi', type: 'external', effect: 'dodge', base: 12, rarity: 'fine', realm: 3, cost: 215, desc: '无意之中掌已至。' },
    { id: 'skill_tangshan_shenyi', name: '神yi指', sect: 'tangshan_yinsi', type: 'secret', effect: 'pierce', base: 17, rarity: 'rare', realm: 4, cost: 340, desc: '一指点破护体真气，劲透骨髓。' },
    { id: 'skill_tangshan_daxiang', name: '大象渡', sect: 'tangshan_yinsi', type: 'internal', effect: 'defense', base: 24, rarity: 'rare', realm: 5, cost: 390, desc: '横练功夫如大象负山。' },
    { id: 'skill_tangshan_wuliang', name: '无量劫', sect: 'tangshan_yinsi', type: 'secret', effect: 'attack', base: 42, rarity: 'legend', realm: 9, cost: 1160, maxLevel: 12, desc: '嵩山一脉的最高武学，一劫一世界。' },
  ],
  xingxiu_dao: [
    { id: 'skill_xingxiu_quzheng', name: '蛊虫正法', sect: 'xingxiu_dao', type: 'secret', effect: 'hp', base: 18, rarity: 'fine', realm: 5, cost: 400, desc: '以蛊养身，百毒不侵。' },
    { id: 'skill_xingxiu_yinhe', name: '银河诀', sect: 'xingxiu_dao', type: 'internal', effect: 'qi_rate', base: 13, rarity: 'fine', realm: 5, cost: 410, desc: '星河倒悬，真气奔涌。' },
    { id: 'skill_xingxiu_liuxing', name: '流星连环', sect: 'xingxiu_dao', type: 'secret', effect: 'crit', base: 17, rarity: 'rare', realm: 5, cost: 420, desc: '暗器连珠，专打要害。' },
    { id: 'skill_xingxiu_dunxing', name: '遁星身法', sect: 'xingxiu_dao', type: 'light_skill', effect: 'dodge', base: 19, rarity: 'epic', realm: 7, cost: 680, desc: '身法诡异难测，飘若游星。' },
    { id: 'skill_xingxiu_wannian', name: '万星蛊', sect: 'xingxiu_dao', type: 'secret', effect: 'pierce', base: 24, rarity: 'epic', realm: 7, cost: 720, desc: '万虫噬体，中者立毙。' },
    { id: 'skill_xingxiu_xingjun', name: '星君降', sect: 'xingxiu_dao', type: 'secret', effect: 'attack', base: 46, rarity: 'legend', realm: 9, cost: 1210, maxLevel: 12, desc: '西域星宿一脉的至高禁术。' },
  ],
  wanquan_zhai: [
    { id: 'skill_wanquan_zhenshu', name: '针书', sect: 'wanquan_zhai', type: 'secret', effect: 'pierce', base: 15, rarity: 'fine', realm: 3, cost: 250, desc: '针法亦可杀人，医家亦懂杀人。' },
    { id: 'skill_wanquan_yangsheng', name: '养生功', sect: 'wanquan_zhai', type: 'internal', effect: 'hp', base: 17, rarity: 'fine', realm: 3, cost: 255, desc: '驻颜养生，寿元绵长。' },
    { id: 'skill_wanquan_sishi', name: '四时针灸', sect: 'wanquan_zhai', type: 'secret', effect: 'hp', base: 22, rarity: 'rare', realm: 4, cost: 340, desc: '按时节施针，起死回生。' },
    { id: 'skill_wanquan_yishou_zhen', name: '异兽针', sect: 'wanquan_zhai', type: 'secret', effect: 'attack', base: 23, rarity: 'rare', realm: 4, cost: 350, desc: '以针驱兽，兽助主人撕咬。' },
    { id: 'skill_wanquan_jiuqiao', name: '九窍通', sect: 'wanquan_zhai', type: 'internal', effect: 'exp_rate', base: 13, rarity: 'epic', realm: 6, cost: 620, desc: '医理通达，兼通武学，触类旁通。' },
    { id: 'skill_wanquan_huichun_zhen', name: '回春针', sect: 'wanquan_zhai', type: 'secret', effect: 'hp', base: 42, rarity: 'legend', realm: 9, cost: 1200, maxLevel: 12, desc: '万泉斋医武双绝的至高针法。' },
  ],
  mengshi_jia: [
    { id: 'skill_mengshi_qiangfa', name: '孟氏枪法', sect: 'mengshi_jia', type: 'weapon', effect: 'attack', base: 19, rarity: 'fine', realm: 2, cost: 180, desc: '江南孟氏家传枪法，抖扎挑拦。' },
    { id: 'skill_mengshi_kaiyi', name: '开易', sect: 'mengshi_jia', type: 'external', effect: 'dodge', base: 11, rarity: 'fine', realm: 2, cost: 185, desc: '拳随意动，收放自如。' },
    { id: 'skill_mengshi_shufa', name: '书法功', sect: 'mengshi_jia', type: 'internal', effect: 'exp_rate', base: 10, rarity: 'fine', realm: 2, cost: 165, desc: '抄经练字亦能增进修为。' },
    { id: 'skill_mengshi_qianbi', name: '潜笔', sect: 'mengshi_jia', type: 'external', effect: 'crit', base: 14, rarity: 'rare', realm: 3, cost: 280, desc: '一笔点出，如剑如枪。' },
    { id: 'skill_mengshi_junyin', name: '钧音', sect: 'mengshi_jia', type: 'internal', effect: 'defense', base: 20, rarity: 'rare', realm: 4, cost: 340, desc: '刚柔并济，外柔内刚。' },
    { id: 'skill_mengshi_manji', name: '满江红', sect: 'mengshi_jia', type: 'weapon', effect: 'attack', base: 38, rarity: 'legend', realm: 9, cost: 1180, maxLevel: 12, desc: '孟氏枪法极致，一枪扫尽千军。' },
  ],
  tianji_ge: [
    { id: 'skill_tianji_bianli', name: '变力', sect: 'tianji_ge', type: 'external', effect: 'dodge', base: 12, rarity: 'fine', realm: 4, cost: 320, desc: '借力打力，敌劲为我用。' },
    { id: 'skill_tianji_zhihuan', name: '指环', sect: 'tianji_ge', type: 'secret', effect: 'crit', base: 13, rarity: 'fine', realm: 4, cost: 330, desc: '机关指环，内藏机簧。' },
    { id: 'skill_tianji_qiankun', name: '乾坤机', sect: 'tianji_ge', type: 'secret', effect: 'pierce', base: 16, rarity: 'rare', realm: 5, cost: 420, desc: '机关暗器，巧夺天工。' },
    { id: 'skill_tianji_yiren', name: '易容术', sect: 'tianji_ge', type: 'secret', effect: 'dodge', base: 17, rarity: 'rare', realm: 5, cost: 430, desc: '改换面貌，悄然无声。' },
    { id: 'skill_tianji_buji', name: '卜记', sect: 'tianji_ge', type: 'internal', effect: 'exp_rate', base: 18, rarity: 'epic', realm: 7, cost: 700, desc: '推演天机，窥探先机。' },
    { id: 'skill_tianji_jueming', name: '绝命局', sect: 'tianji_ge', type: 'secret', effect: 'attack', base: 44, rarity: 'legend', realm: 9, cost: 1210, maxLevel: 12, desc: '天机阁终极机关术，局中之人十死无生。' },
  ],
};

/** 江湖散功：不属于任何门派，各地名士所创，门槛低但上限不低 */
const WANDERING_SEEDS: ExpandSeed[] = [
  { id: 'skill_wander_tuna_gong', name: '吐纳功', type: 'internal', effect: 'qi_rate', base: 7, rarity: 'common', realm: 0, cost: 60, desc: '最粗浅的吐纳法门，胜在无门槛，谁都能练。' },
  { id: 'skill_wander_san_zhuan', name: '三转身', type: 'light_skill', effect: 'dodge', base: 8, rarity: 'common', realm: 0, cost: 65, desc: '街头打架练出的闪避本能。' },
  { id: 'skill_wander_tie_gan', name: '铁杆拳', type: 'external', effect: 'attack', base: 11, rarity: 'common', realm: 0, cost: 70, desc: '光靠一股蛮力，也能打出点名堂。' },
  { id: 'skill_wander_cao_die', name: '草莽刀', type: 'external', effect: 'attack', base: 13, rarity: 'common', realm: 1, cost: 100, desc: '绿林好汉的看家本事，粗暴直接。' },
  { id: 'skill_wander_lu_yin', name: '鹿饮溪', type: 'internal', effect: 'hp', base: 12, rarity: 'common', realm: 0, cost: 70, desc: '山野间的养身之法，久饮筋骨轻健。' },
  { id: 'skill_wander_qing_ning', name: '轻宁拳', type: 'external', effect: 'dodge', base: 9, rarity: 'common', realm: 1, cost: 95, desc: '招式轻灵不伤筋骨，女子所喜。' },
  { id: 'skill_wander_po_lang_po', name: '破浪掌', type: 'external', effect: 'attack', base: 15, rarity: 'common', realm: 1, cost: 105, desc: '水边人家所传，掌风开浪。' },
  { id: 'skill_wander_zhen_xiu', name: '针绣', type: 'secret', effect: 'pierce', base: 9, rarity: 'common', realm: 2, cost: 150, desc: '绣娘防身的针法，细若游丝。' },
  { id: 'skill_wander_huo_quan', name: '火拳', type: 'external', effect: 'attack', base: 16, rarity: 'common', realm: 1, cost: 110, desc: '市井卖艺的把式，热闹好看。' },
  { id: 'skill_wander_yun_jian', name: '晕剑', type: 'external', effect: 'crit', base: 12, rarity: 'common', realm: 2, cost: 155, desc: '西域舞剑者的身段，晃人眼目便取人性命。' },
  { id: 'skill_wander_gu_yi', name: '古意刀', type: 'external', effect: 'attack', base: 18, rarity: 'common', realm: 2, cost: 165, desc: '不知何代传下的古刀法，招式古拙。' },
  { id: 'skill_wander_yun_shan', name: '云衫功', type: 'internal', effect: 'defense', base: 10, rarity: 'common', realm: 1, cost: 85, desc: '以柔劲护体，摔不坏、砍不深。' },
  { id: 'skill_wander_ke_zhang', name: '壳掌', type: 'external', effect: 'defense', base: 13, rarity: 'common', realm: 1, cost: 100, desc: '缩骨卸力的笨功夫，挨打耐打。' },
  { id: 'skill_wander_qian_kun_dun', name: '乾坤盾', type: 'internal', effect: 'hp', base: 15, rarity: 'common', realm: 2, cost: 150, desc: '护住要害的粗浅法门。' },
  { id: 'skill_wander_shuang_tui', name: '双腿功', type: 'light_skill', effect: 'dodge', base: 10, rarity: 'common', realm: 2, cost: 155, desc: '专练下盘，腿脚极快。' },
  { id: 'skill_wander_jiu_zhou', name: '九州拳', type: 'external', effect: 'attack', base: 17, rarity: 'common', realm: 2, cost: 160, desc: '走遍九州搜集来的拳式，杂而不纯。' },
  { id: 'skill_wander_xiang_lu', name: '香炉掌', type: 'external', effect: 'attack', base: 18, rarity: 'common', realm: 3, cost: 200, desc: '庙祝看家本事，借香火之力。' },
  { id: 'skill_wander_lu_shan', name: '鹿山步', type: 'light_skill', effect: 'dodge', base: 11, rarity: 'common', realm: 3, cost: 205, desc: '山鹿一般轻捷无声。' },
  { id: 'skill_wander_shan_zhai', name: '山寨刀法', type: 'weapon', effect: 'attack', base: 19, rarity: 'common', realm: 3, cost: 210, desc: '绿林山寨的粗犷刀法，人多势众。' },
  { id: 'skill_wander_yao_shi', name: '药师拳', type: 'external', effect: 'hp', base: 14, rarity: 'common', realm: 3, cost: 190, desc: '走方郎中自保的拳脚，伤人不重。' },
  { id: 'skill_wander_xiao_gu', name: '小古拳', type: 'external', effect: 'attack', base: 19, rarity: 'common', realm: 3, cost: 195, desc: '乡野拳师的小拳路，实用。' },
  { id: 'skill_wander_qing_feng', name: '清风步', type: 'light_skill', effect: 'dodge', base: 13, rarity: 'common', realm: 4, cost: 260, desc: '踏风而行，最是省力。' },
  { id: 'skill_wander_ci_pai', name: '慈悲刀', type: 'external', effect: 'defense', base: 15, rarity: 'common', realm: 4, cost: 265, desc: '出刀留三分，护人不伤己。' },
  { id: 'skill_wander_shu_lang', name: '术浪掌', type: 'external', effect: 'attack', base: 19, rarity: 'common', realm: 4, cost: 270, desc: '卖艺僧人的掌法，招式花哨。' },
  { id: 'skill_wander_zhong_qiu', name: '中秋刀', type: 'weapon', effect: 'crit', base: 14, rarity: 'common', realm: 4, cost: 275, desc: '节庆所舞的刀法，取个喜庆名字。' },
  { id: 'skill_wander_yao_chuan', name: '药传', type: 'internal', effect: 'hp', base: 18, rarity: 'common', realm: 5, cost: 310, desc: '草药养身，虽慢却无隐患。' },
  { id: 'skill_wander_jiang_hu_qi', name: '江湖气', type: 'internal', effect: 'qi_rate', base: 11, rarity: 'common', realm: 5, cost: 320, desc: '混迹江湖者自有其门道，修为稳步增长。' },
  { id: 'skill_wander_shu_qi', name: '书奇', type: 'secret', effect: 'exp_rate', base: 12, rarity: 'common', realm: 5, cost: 325, desc: '读遍奇书轶闻，触类旁通。' },
];

/** 汇总所有扩充武学 */
const EXPANSION_SEEDS: ExpandSeed[] = [
  ...Object.values(FACTION_EXPANSIONS).flat(),
  ...WANDERING_SEEDS,
];

/** 幂等：若某 id 已在基础武学中存在则跳过 */
const existingIds = new Set(SKILL_DEFS.map((s) => s.id));

export const EXPANSION_SKILL_DEFS: SkillDef[] = EXPANSION_SEEDS
  .filter((seed) => !existingIds.has(seed.id))
  .map((seed, index) => {
    const maxLevel = seed.maxLevel ?? 10;
    return {
      id: seed.id,
      name: seed.name,
      description: seed.desc,
      type: seed.type,
      effect_type: seed.effect,
      effect_value: seed.base,
      level_cost: seed.cost,
      max_level: maxLevel,
      required_realm: seed.realm,
      required_sect: seed.sect,
      rarity: seed.rarity,
      icon_path: skillAssetPath('jiuyang_shengong', index % 8),
      skill_json: skillLevelTable(seed.base, maxLevel, seed.effect),
      is_vip_only: 0,
    };
  });

/** 全部武学 = 基础 + 扩充 */
export const ALL_SKILL_DEFS: SkillDef[] = [...SKILL_DEFS, ...EXPANSION_SKILL_DEFS];

export { FACTION_EXPANSIONS };
