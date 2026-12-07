import { LevelTable, SkillDef, SkillEffectType, SkillRarity, SkillType } from './types';

/**
 * 106 门基础武学
 *
 * 命名约定：
 *   内功（internal）  → skill_<sect>_gong 系列
 *   外功（external）  → skill_<sect>_quan / _pal / _san
 *   轻功（light）    → skill_<sect>_bu
 *   绝学（secret）   → skill_<sect>_jue
 *   兵器（weapon）   → skill_<sect>_jian / _dao / _zhang
 *
 * 效果类型决定图标分类与战力派生方式（见 power.service.ts）：
 *   attack / defense / qi_rate / crit / hp / pierce / dodge / exp_rate
 */

/** 等级表生成器：1.35 次幂成长 */
export function levelTable(base: number, maxLevel: number, effect: SkillEffectType): LevelTable {
  const table: LevelTable = {};
  for (let lv = 1; lv <= maxLevel; lv++) {
    const growth = Math.pow(1.35, lv - 1);
    let value = base * growth;
    // 效果按类型取整规则
    switch (effect) {
      case 'crit':
      case 'dodge':
      case 'pierce':
        value = Math.round(value * 1000) / 1000;
        break;
      case 'qi_rate':
      case 'exp_rate':
        value = Math.round(value * 1000) / 1000;
        break;
      default:
        value = Math.round(value);
    }
    table[String(lv)] = value;
  }
  return table;
}

/** 构造武学定义的辅助函数 */
export function skill(
  id: string,
  name: string,
  sect: string,
  type: SkillType,
  effectType: SkillEffectType,
  rarity: SkillRarity,
  realmRequired: number,
  maxLevel: number,
  levelCost: number,
  effectValue: number,
  description: string,
  school?: string
): SkillDef {
  return {
    id,
    name,
    description,
    sect,
    type,
    effectType,
    rarity,
    realmRequired,
    maxLevel,
    levelCost,
    effectValue,
    levels: levelTable(effectValue, maxLevel, effectType),
    school,
  };
}

export const SKILL_DEFS: SkillDef[] = [
  // ========== 武当派 ==========
  skill('skill_taiji_jian', '太极剑', 'sect_wudang', 'weapon', 'attack', 'rare', 3, 10, 120, 12,
    '以太极之理化剑，招式圆转如抱圆守中。', '武当剑法'),
  skill('skill_wudang_quan', '武当拳', 'sect_wudang', 'external', 'defense', 'fine', 1, 10, 60, 8,
    '武当基础拳法，讲究以柔克刚、借力打力。', '武当拳法'),
  skill('skill_shanwu_shugong', '山武缩骨功', 'sect_wudang', 'internal', 'hp', 'rare', 4, 10, 150, 60,
    '缩骨入体，筋骨柔韧，气血深厚。', '武当内功'),
  skill('skill_yunji_gong', '云霁功', 'sect_wudang', 'internal', 'qi_rate', 'rare', 5, 10, 160, 0.08,
    '吐纳云霁，修炼事半功倍。', '武当内功'),

  // ========== 少林寺 ==========
  skill('skill_luohan_fist', '罗汉拳', 'sect_shaolin', 'external', 'attack', 'fine', 1, 10, 55, 10,
    '少林入门拳法，十八罗汉图谱所载。', '少林拳法'),
  skill('skill_shaolin_gong', '少林罗汉功', 'sect_shaolin', 'internal', 'hp', 'fine', 2, 10, 100, 50,
    '罗汉伏魔功，筋骨铜皮铁骨。', '少林内功'),
  skill('skill_yinji_gong', '少林阴劲功', 'sect_shaolin', 'internal', 'attack', 'epic', 7, 10, 220, 18,
    '外家硬功阴劲，伤人于无形。', '少林内功'),
  skill('skill_qinggong_jian', '轻功剑', 'sect_shaolin', 'light_skill', 'dodge', 'rare', 3, 10, 130, 0.06,
    '身随剑走，踏雪无痕。', '少林轻功'),

  // ========== 华山派 ==========
  skill('skill_huashan_sword', '华山剑法', 'sect_huashan', 'weapon', 'attack', 'fine', 1, 10, 65, 11,
    '华山剑宗基础剑法，轻灵缥缈。', '华山剑法'),
  skill('skill_zixia_pu', '紫霞神功', 'sect_huashan', 'internal', 'qi_rate', 'epic', 7, 10, 230, 0.12,
    '紫霞神功，浩然正气，修炼极速。', '华山内功'),
  skill('skill_pure_yang_gong', '纯阳内功', 'sect_huashan', 'internal', 'attack', 'rare', 4, 10, 140, 14,
    '纯阳至刚，霸体无双。', '华山内功'),
  skill('skill_chenqing_gong', '澄清功', 'sect_huashan', 'internal', 'defense', 'fine', 2, 10, 90, 9,
    '澄心清神，护体气劲绵密。', '华山内功'),

  // ========== 峨眉派 ==========
  skill('skill_emei_sword', '峨眉剑法', 'sect_emei', 'weapon', 'attack', 'fine', 1, 10, 62, 11,
    '峨眉派正宗剑法，讲究「后发先至」。', '峨眉剑法'),
  skill('skill_nine_yang_gong', '九阳神功', 'sect_emei', 'internal', 'attack', 'legend', 9, 10, 320, 24,
    '九阳真经大成，刚猛无俦，天下皆知。', '峨眉内功'),
  skill('skill_xiao_er_gong', '小二功法', 'sect_emei', 'internal', 'qi_rate', 'fine', 2, 10, 85, 0.06,
    '小成二气，入门吐纳法门。', '峨眉内功'),
  skill('skill_lingshi_sword', '灵识剑', 'sect_emei', 'secret', 'crit', 'epic', 8, 10, 260, 0.08,
    '以神御剑，杀人于百步之外。', '峨眉绝学'),

  // ========== 二胡派 ==========
  skill('skill_erhu_xuan', '二胡旋', 'sect_ehu', 'weapon', 'attack', 'rare', 5, 10, 175, 15,
    '胡弓音波杀人，绕梁三日不绝。', '二胡派武学'),
  skill('skill_yinhe_gong', '银河功', 'sect_ehu', 'internal', 'qi_rate', 'rare', 6, 10, 190, 0.1,
    '银河倒挂，灵力奔涌如河。', '二胡派内功'),
  skill('skill_chenxin_jue', '沉心诀', 'sect_ehu', 'internal', 'defense', 'rare', 4, 10, 155, 13,
    '沉心静气，外邪不侵。', '二胡派内功'),
  skill('skill_duanchang_pal', '断肠掌', 'sect_ehu', 'weapon', 'attack', 'epic', 8, 10, 265, 19,
    '断肠掌法，中掌者三日必亡。', '二胡派绝学'),

  // ========== 丐帮 ==========
  skill('skill_xianglong_pal', '降龙十八掌', 'sect_gaibang', 'weapon', 'attack', 'legend', 10, 10, 380, 28,
    '丐帮帮主亲传，天下第一掌法，刚猛无俦。', '丐帮绝学'),
  skill('skill_laosheng_gong', '老生功', 'sect_gaibang', 'internal', 'hp', 'fine', 2, 10, 95, 55,
    '老乞丐的粗浅功夫，胜在皮糙肉厚。', '丐帮内功'),
  skill('skill_daoyi_gong', '道一功', 'sect_gaibang', 'internal', 'qi_rate', 'rare', 5, 10, 165, 0.09,
    '道至简，气至纯。', '丐帮内功'),
  skill('skill_tangshan_lu', '唐三路', 'sect_gaibang', 'external', 'attack', 'fine', 3, 10, 105, 10,
    '街头打架的粗浅套路，实用至上。', '丐帮拳脚'),

  // ========== 唐门 ==========
  skill('skill_tangmen_poison', '唐门毒药', 'sect_tangmen', 'weapon', 'attack', 'rare', 5, 10, 170, 13,
    '唐门毒药无色无味，中者立倒。', '唐门武学'),
  skill('skill_liuxin_needle', '流星飞针', 'sect_tangmen', 'weapon', 'attack', 'epic', 7, 10, 250, 17,
    '流星飞针，雨点般泼洒。', '唐门暗器'),
  skill('skill_yufeng_san', '玉蜂散', 'sect_tangmen', 'weapon', 'attack', 'rare', 6, 10, 200, 14,
    '玉蜂针淬毒，见血封喉。', '唐门暗器'),
  skill('skill_menbi_shadow', '门壁影', 'sect_tangmen', 'light_skill', 'dodge', 'rare', 4, 10, 145, 0.07,
    '门壁影身法，缩身如壁。', '唐门身法'),
  skill('skill_tangmen_neidan', '唐门内丹诀', 'sect_tangmen', 'internal', 'qi_rate', 'rare', 5, 10, 170, 0.09,
    '唐门不传之内丹诀，以毒养功，修炼迅捷。', '唐门内功'),

  // ========== 龙孙派 ==========
  skill('skill_longsun_body', '龙孙身法', 'sect_longsun', 'light_skill', 'dodge', 'epic', 8, 10, 255, 0.09,
    '龙孙身法，海外孤岛秘传，飘忽如龙。', '龙孙派身法'),
  skill('skill_haiwa_qigong', '海外奇功', 'sect_longsun', 'internal', 'hp', 'rare', 6, 10, 195, 70,
    '海外奇功，以海养身。', '龙孙派内功'),
  skill('skill_jiaolong_pal', '蛟龙掌', 'sect_longsun', 'weapon', 'attack', 'epic', 9, 10, 275, 21,
    '蛟龙掌力，一掌拍出如蛟龙出海。', '龙孙派掌法'),
  skill('skill_island_sword', '孤岛剑', 'sect_longsun', 'weapon', 'attack', 'rare', 5, 10, 180, 15,
    '孤岛剑法，孤绝凌厉。', '龙孙派剑法'),

  // ========== 星魔门 ==========
  skill('skill_xingmo_gong', '星魔功', 'sect_xingmo', 'internal', 'attack', 'epic', 8, 10, 260, 20,
    '星魔功，以星辰淬体，霸道绝伦。', '星魔门内功'),
  skill('skill_liuhe_lu', '六合禄', 'sect_xingmo', 'internal', 'exp_rate', 'rare', 6, 10, 205, 0.1,
    '六合禄，聚天地财气于一身。', '星魔门内功'),
  skill('skill_bazhen_sword', '八阵剑', 'sect_xingmo', 'weapon', 'attack', 'epic', 9, 10, 285, 22,
    '八阵剑，八方皆是杀招。', '星魔门剑法'),
  skill('skill_moyu_shou', '魔域手', 'sect_xingmo', 'external', 'attack', 'rare', 5, 10, 185, 16,
    '魔域手，掌风所及尽成焦土。', '星魔门掌法'),

  // ========== 嵩山派 ==========
  skill('skill_songshan_sword', '嵩山剑法', 'sect_songshan', 'weapon', 'attack', 'fine', 2, 10, 70, 12,
    '嵩山派剑法，刚猛有余。', '嵩山剑法'),
  skill('skill_cold_moon_gong', '寒月功', 'sect_songshan', 'internal', 'defense', 'rare', 5, 10, 170, 14,
    '寒月功，寒气护体。', '嵩山内功'),
  skill('skill_songshan_fist', '嵩山拳', 'sect_songshan', 'external', 'attack', 'fine', 3, 10, 100, 11,
    '嵩山派基础拳脚。', '嵩山拳法'),
  skill('skill_gangqi_shield', '罡气盾', 'sect_songshan', 'internal', 'defense', 'epic', 8, 10, 270, 20,
    '罡气外放成盾，刀剑难伤。', '嵩山绝学'),

  // ========== 清风派 ==========
  skill('skill_qingfeng_sword', '清风剑法', 'sect_qingfeng', 'weapon', 'attack', 'fine', 2, 10, 72, 11,
    '清风剑法，轻灵飘逸。', '清风剑法'),
  skill('skill_xuansu_gong', '玄素功', 'sect_qingfeng', 'internal', 'qi_rate', 'rare', 5, 10, 175, 0.09,
    '玄素功，玄妙素朴。', '清风内功'),
  skill('skill_liuyun_bu', '流云步', 'sect_qingfeng', 'light_skill', 'dodge', 'fine', 3, 10, 110, 0.06,
    '流云步，身轻如云。', '清风轻功'),
  skill('skill_jinggang_jian', '劲钢剑', 'sect_qingfeng', 'secret', 'pierce', 'epic', 7, 10, 245, 0.1,
    '劲钢剑意，专破护体罡气。', '清风绝学'),

  // ========== 明教 ==========
  skill('skill_mingjiao_gong', '明教神功', 'sect_mingjiao', 'internal', 'attack', 'epic', 7, 10, 245, 19,
    '明教圣火功，焚尽八荒。', '明教内功'),
  skill('skill_qiankun_tui', '乾坤推', 'sect_mingjiao', 'external', 'defense', 'rare', 5, 10, 180, 15,
    '乾坤推手，四两拨千斤。', '明教武学'),
  skill('skill_sunzi_san', '损字诀', 'sect_mingjiao', 'weapon', 'attack', 'rare', 4, 10, 150, 13,
    '损字诀伤人于无形。', '明教绝学'),
  skill('skill_kongming_jian', '空明剑', 'sect_mingjiao', 'weapon', 'attack', 'rare', 6, 10, 195, 16,
    '空明剑意，一剑破万法。', '明教剑法'),

  // ========== 夜行门 ==========
  skill('skill_yehang_gong', '夜行功', 'sect_yexing', 'internal', 'qi_rate', 'rare', 4, 10, 155, 0.1,
    '夜行功，昼伏夜行，修炼加倍。', '夜行门内功'),
  skill('skill_wuxing_shadow', '五行影', 'sect_yexing', 'light_skill', 'dodge', 'epic', 7, 10, 250, 0.1,
    '五行影遁，形如鬼魅。', '夜行门身法'),
  skill('skill_chenmo_jian', '沉默剑', 'sect_yexing', 'weapon', 'attack', 'rare', 6, 10, 205, 16,
    '沉默剑，一击不中不归鞘。', '夜行门剑法'),
  skill('skill_yaodan', '妖丹功', 'sect_yexing', 'internal', 'attack', 'epic', 9, 10, 280, 22,
    '以妖丹淬体，凶戾异常。', '夜行门绝学'),

  // ========== 天会 ==========
  skill('skill_tianhui_gong', '天会功', 'sect_tianhui', 'internal', 'hp', 'fine', 2, 10, 98, 58,
    '漕帮弟子自幼练就的粗浅功夫。', '天会内功'),
  skill('skill_liu_boat_pal', '龙舟掌', 'sect_tianhui', 'external', 'attack', 'fine', 3, 10, 108, 10,
    '龙舟掌力，借水势发力。', '天会掌法'),
  skill('skill_yanyun_sword', '雁云剑', 'sect_tianhui', 'weapon', 'attack', 'rare', 5, 10, 178, 15,
    '雁云剑，快如雁过。', '天会剑法'),
  skill('skill_tiesi_quan', '铁丝拳', 'sect_tianhui', 'external', 'defense', 'rare', 6, 10, 190, 15,
    '铁丝拳，硬桥硬马。', '天会拳法'),

  // ========== 惊钟派 ==========
  skill('skill_jingzhong_gong', '惊钟功', 'sect_jingzhong', 'internal', 'attack', 'rare', 5, 10, 172, 16,
    '惊钟功，震人心魄。', '惊钟派内功'),
  skill('skill_bell_sound', '钟声波', 'sect_jingzhong', 'weapon', 'attack', 'epic', 7, 10, 248, 20,
    '钟声如潮，音波杀人。', '惊钟派绝学'),
  skill('skill_leiting_zhang', '雷霆掌', 'sect_jingzhong', 'weapon', 'attack', 'rare', 6, 10, 198, 17,
    '雷霆掌，出手如电。', '惊钟派掌法'),
  skill('skill_shengsi_gong', '生死功', 'sect_jingzhong', 'internal', 'hp', 'rare', 6, 10, 200, 72,
    '生死功，置之死地而后生。', '惊钟派内功'),

  // ========== 苍松派 ==========
  skill('skill_cangsong_sword', '苍松剑', 'sect_cangsong', 'weapon', 'attack', 'fine', 2, 10, 68, 11,
    '苍松剑法，清冷如松针。', '苍松剑法'),
  skill('skill_songjiao_gong', '松胶功', 'sect_cangsong', 'internal', 'defense', 'fine', 3, 10, 115, 10,
    '松胶功，肌肤坚韧如老松皮。', '苍松内功'),
  skill('skill_qingsi_jian', '青丝剑', 'sect_cangsong', 'weapon', 'attack', 'rare', 5, 10, 182, 15,
    '青丝剑，丝发亦可杀人。', '苍松剑法'),
  skill('skill_liulan_bu', '留兰步', 'sect_cangsong', 'light_skill', 'dodge', 'rare', 5, 10, 165, 0.07,
    '留兰步，步履生香。', '苍松轻功'),

  // ========== 唐园 ==========
  skill('skill_tangyuan_gong', '唐园功', 'sect_tangyuan', 'internal', 'defense', 'rare', 4, 10, 158, 13,
    '唐园家传内功，讲究藏而不露。', '唐园内功'),
  skill('skill_chenji_zhen', '陈迹阵', 'sect_tangyuan', 'secret', 'defense', 'epic', 8, 10, 265, 19,
    '陈迹阵，园中处处机关。', '唐园绝学'),
  skill('skill_qinggong_step', '轻功步', 'sect_tangyuan', 'light_skill', 'dodge', 'fine', 3, 10, 105, 0.06,
    '轻功步，园中借景移形。', '唐园身法'),
  skill('skill_yuzhen_jian', '玉真剑', 'sect_tangyuan', 'weapon', 'attack', 'rare', 6, 10, 196, 16,
    '玉真剑，园主亲传。', '唐园剑法'),

  // ========== 真武宫 ==========
  skill('skill_xuanwu_sword', '玄武重剑', 'sect_zhenwu', 'weapon', 'attack', 'rare', 5, 10, 176, 17,
    '玄武重剑，一剑千钧。', '真武宫剑法'),
  skill('skill_zhenwu_gong', '真武功', 'sect_zhenwu', 'internal', 'defense', 'rare', 6, 10, 202, 16,
    '真武玄功，玄武镇体。', '真武宫内功'),
  skill('skill_beiming_gong', '北冥功', 'sect_zhenwu', 'internal', 'hp', 'epic', 8, 10, 262, 85,
    '北冥神功，吸取他人功力。', '真武宫内功'),
  skill('skill_heyi_bu', '合意步', 'sect_zhenwu', 'light_skill', 'dodge', 'rare', 6, 10, 190, 0.08,
    '合意步，步伐与呼吸相合。', '真武宫身法'),

  // ========== 白云观 ==========
  skill('skill_baiyun_gong', '白云功', 'sect_baiyun', 'internal', 'qi_rate', 'fine', 2, 10, 92, 0.07,
    '白云观基础吐纳功法。', '白云观内功'),
  skill('skill_fulu_shu', '符箓术', 'sect_baiyun', 'secret', 'attack', 'rare', 6, 10, 210, 15,
    '朱笔符箓，一符镇邪。', '白云观符箓'),
  skill('skill_liandan_jian', '炼丹剑', 'sect_baiyun', 'weapon', 'attack', 'rare', 6, 10, 199, 14,
    '炼丹之余所悟的剑意，炉火纯青。', '白云观剑术'),
  skill('skill_yunshu_jian', '云舒剑', 'sect_baiyun', 'weapon', 'attack', 'rare', 7, 10, 240, 18,
    '云舒剑意，如云卷云舒。', '白云观剑法'),

  // ========== 中山剑客 ==========
  skill('skill_zhongshan_jian', '中山剑', 'sect_zhongshan', 'weapon', 'attack', 'fine', 3, 10, 102, 11,
    '中山剑客的看家本领。', '中山剑法'),
  skill('skill_pojian_shi', '破剑式', 'sect_zhongshan', 'secret', 'pierce', 'epic', 8, 10, 258, 0.11,
    '破剑式，专破天下剑招。', '中山剑客绝学'),
  skill('skill_luohan_gong', '罗汉功', 'sect_zhongshan', 'internal', 'hp', 'fine', 3, 10, 110, 60,
    '借自少林的罗汉功，粗浅但扎实。', '中山内功'),
  skill('skill_jingzhuang_gong', '精壮功', 'sect_zhongshan', 'internal', 'attack', 'rare', 5, 10, 168, 15,
    '精壮功，筋骨精壮，膂力惊人。', '中山内功'),

  // ========== 探花府 ==========
  skill('skill_tanhua_gong', '探花功', 'sect_tanhua', 'internal', 'exp_rate', 'rare', 5, 10, 174, 0.08,
    '探花府家传内功，修心养性。', '探花府内功'),
  skill('skill_tanhua_sword', '探花剑', 'sect_tanhua', 'weapon', 'attack', 'rare', 6, 10, 203, 16,
    '探花郎亲手所创，剑走轻灵。', '探花府剑法'),
  skill('skill_zhihai_jian', '指海剑', 'sect_tanhua', 'secret', 'attack', 'epic', 8, 10, 260, 21,
    '指海剑意，一剑可越沧海。', '探花府绝学'),
  skill('skill_fubo_gong', '伏波功', 'sect_tanhua', 'internal', 'defense', 'fine', 3, 10, 112, 11,
    '伏波功，站稳脚跟如履平波。', '探花府内功'),

  // ========== 锦衣卫 ==========
  skill('skill_jinyi_gong', '锦衣功', 'sect_jinyi', 'internal', 'attack', 'rare', 5, 10, 169, 14,
    '北镇抚司秘传，讲究快狠准。', '锦衣卫内功'),
  skill('skill_jinyi_dao', '锦衣刀', 'sect_jinyi', 'weapon', 'attack', 'rare', 6, 10, 205, 17,
    '绣春刀法，招式狠辣。', '锦衣卫刀法'),
  skill('skill_xieyi_shan', '协义衫', 'sect_jinyi', 'internal', 'defense', 'rare', 5, 10, 166, 13,
    '协义衫，刀枪难入。', '锦衣卫内功'),
  skill('skill_dunji_gong', '盾击功', 'sect_jinyi', 'external', 'attack', 'fine', 3, 10, 106, 10,
    '盾击功，以盾为锤。', '锦衣卫武学'),

  // ========== 南北大营 ==========
  skill('skill_bingbing_quan', '兵兵拳', 'sect_nanbei', 'external', 'attack', 'fine', 2, 10, 66, 11,
    '边军拳法，简单实用。', '边军拳法'),
  skill('skill_shenbian_gong', '神鞭功', 'sect_nanbei', 'weapon', 'attack', 'rare', 5, 10, 171, 16,
    '边军神鞭，一鞭定生死。', '边军武学'),
  skill('skill_tieji_bu', '铁脊步', 'sect_nanbei', 'light_skill', 'dodge', 'fine', 3, 10, 104, 0.06,
    '铁脊步，稳如铁骑。', '边军身法'),
  skill('skill_pojiang_san', '破疆三式', 'sect_nanbei', 'secret', 'pierce', 'epic', 8, 10, 266, 0.12,
    '破疆三式，专破重甲。', '边军绝学'),
  skill('skill_bingyuan_gong', '冰原功', 'sect_nanbei', 'internal', 'hp', 'rare', 5, 10, 168, 70,
    '冰原苦寒之地练就的筋骨，抗寒如铁。', '边军内功'),

  // ========== 北马帮 ==========
  skill('skill_beima_gong', '北马功', 'sect_beima', 'internal', 'hp', 'fine', 2, 10, 96, 58,
    '马帮汉子自幼骑马练出的筋骨。', '北马帮内功'),
  skill('skill_liehu_pal', '烈虎掌', 'sect_beima', 'external', 'attack', 'rare', 5, 10, 173, 15,
    '烈虎掌，虎虎生风。', '北马帮掌法'),
  skill('skill_saobing_san', '扫堂三', 'sect_beima', 'weapon', 'attack', 'rare', 6, 10, 201, 15,
    '扫堂三，马贼的看家本领。', '北马帮武学'),
  skill('skill_feng_shan', '风沙拳', 'sect_beima', 'external', 'defense', 'fine', 4, 10, 118, 11,
    '风沙拳，塞北风沙中练就的硬功夫。', '北马帮拳法'),
];
