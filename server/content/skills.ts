import { SkillDef, SkillEffectType, SkillRarity, SkillType } from './types';

/**
 * 106 武学
 *
 * icon_path 指向 assets/images/skills/<entity>/<NN>_*.jpeg，
 * 但客户端当前不使用位图（全部 CustomPainter 程序化绘制），
 * 因此 icon_path 仅作占位，客户端渲染时会优雅回退。
 */

/** 资产目录（与 app/assets/images/skills 对应） */
const SKILL_ASSET_DIR = 'assets/images/skills';

/**
 * 取某个技能实体的第 variant 个变体路径。
 * 变体文件命名为 {NN}_{style}_{angle}_{mood}.jpeg
 */
export function asset(entity: string, variant = 0): string {
  const variants = [
    '01_gold_frontal_cel_shaded',
    '02_silver_frontal_neon_cyber',
    '03_jade_three_quarter_cel_shaded',
    '04_amethyst_three_quarter_neon_cyber',
    '05_sapphire_side_cel_shaded',
    '06_ruby_side_neon_cyber',
    '07_emerald_low_angle_cel_shaded',
    '08_obsidian_low_angle_neon_cyber',
  ];
  const v = variants[variant % variants.length];
  return `${SKILL_ASSET_DIR}/${entity}/${v}.jpeg`;
}

/**
 * 生成每级效果表（1.35 次幂成长）。
 * level 1..maxLevel，effect 字段名即 effect_type。
 */
export function levelTable(base: number, maxLevel: number, effect: string): Record<string, Record<string, number>> {
  const table: Record<string, Record<string, number>> = {};
  for (let lv = 1; lv <= maxLevel; lv++) {
    const value = Math.round(base * Math.pow(1.35, lv - 1) * 100) / 100;
    table[String(lv)] = { [effect]: value };
  }
  return table;
}

interface SkillSeed {
  id: string;
  name: string;
  type: SkillType;
  effect: SkillEffectType;
  base: number;
  rarity: SkillRarity;
  realm: number;
  sect?: string;
  cost: number;
  maxLevel?: number;
  desc: string;
  entity?: string;
}

/** 内部辅助功法（修炼类，自身战力低但加成高） */
const INTERNAL: SkillSeed[] = [
  { id: 'skill_roxiang_gong', name: '柔象功', type: 'internal', effect: 'defense', base: 8, rarity: 'common', realm: 0, sect: 'shaolin', cost: 60, desc: '以柔化刚的少林入门内功，卸力守御之效。', entity: 'jiuyang_shengong' },
  { id: 'skill_yijin_jing', name: '易筋经', type: 'internal', effect: 'hp', base: 40, rarity: 'legend', realm: 7, sect: 'shaolin', cost: 600, maxLevel: 20, desc: '洗髓易筋，脱胎换骨，少林至高无上之宝典。', entity: 'jiuyang_shengong' },
  { id: 'skill_huoyun_gong', name: '火云功', type: 'internal', effect: 'attack', base: 12, rarity: 'fine', realm: 1, sect: 'shaolin', cost: 120, desc: '少林外家刚猛功法，运劲如烈火燎原。', entity: 'yufeng_jue' },
  { id: 'skill_quantong_jue', name: '全通诀', type: 'internal', effect: 'qi_rate', base: 6, rarity: 'fine', realm: 2, sect: 'shaolin', cost: 180, desc: '少林吐纳法门，胜在绵长持久，修行极稳。', entity: 'jiuyang_shengong' },
  { id: 'skill_tiebu_shan', name: '铁布衫', type: 'internal', effect: 'defense', base: 10, rarity: 'common', realm: 0, sect: 'beimabang', cost: 60, desc: '横练外家功夫，刀枪难入，寻常镖师看家本领。', entity: 'tiebu_shan' },
  { id: 'skill_shanfu_jian', name: '山斧剑', type: 'external', effect: 'attack', base: 14, rarity: 'common', realm: 0, sect: 'beimabang', cost: 80, desc: '北地镖师常用剑法，粗犷实用，一招定生死。', entity: 'tiebu_shan' },
  { id: 'skill_beima_gunfa', name: '北马刀法', type: 'external', effect: 'attack', base: 18, rarity: 'fine', realm: 2, sect: 'beimabang', cost: 160, desc: '马帮刀客在马背上练就的刀法，势猛而快。', entity: 'tiebu_shan' },
  { id: 'skill_taiji_jian', name: '太极剑', type: 'external', effect: 'attack', base: 20, rarity: 'rare', realm: 2, sect: 'wudang', cost: 220, desc: '以柔克刚的剑意，四两拨千斤，后发先至。', entity: 'xiaozhoutian' },
  { id: 'skill_chunyang_gong', name: '纯阳功', type: 'internal', effect: 'qi_rate', base: 12, rarity: 'rare', realm: 3, sect: 'wudang', cost: 300, desc: '武当正宗内功，纯阳至刚，真气浩瀚如江。', entity: 'yufeng_jue' },
  { id: 'skill_qinggong_gong', name: '轻功', type: 'light_skill', effect: 'dodge', base: 8, rarity: 'common', realm: 0, sect: 'wudang', cost: 70, desc: '提气纵身，落地无声，可避多数寻常攻击。', entity: 'lingbo_weibu' },
  { id: 'skill_wudang_quan', name: '武当拳', type: 'external', effect: 'attack', base: 16, rarity: 'fine', realm: 1, sect: 'wudang', cost: 130, desc: '武当入门拳法，架势端方，进退有据。', entity: 'xiaozhoutian' },
  { id: 'skill_tangmen_wanli', name: '唐门万力', type: 'external', effect: 'attack', base: 17, rarity: 'fine', realm: 2, sect: 'tangmen', cost: 150, desc: '唐门暗器手法配合内力，一击千钧。', entity: 'tuna_gong' },
  { id: 'skill_duzhen_shu', name: '毒针术', type: 'secret', effect: 'pierce', base: 10, rarity: 'rare', realm: 3, sect: 'tangmen', cost: 260, desc: '淬毒暗器，无视寻常护甲，见血封喉。', entity: 'tuna_gong' },
  { id: 'skill_lianxing_zhen', name: '连星针', type: 'secret', effect: 'crit', base: 9, rarity: 'rare', realm: 3, sect: 'tangmen', cost: 280, desc: '七星连珠，暗器出手连绵不绝，极易暴击。', entity: 'tuna_gong' },
  { id: 'skill_zixiao_jian', name: '紫霄剑', type: 'external', effect: 'attack', base: 26, rarity: 'epic', realm: 4, sect: 'huajianmen', cost: 420, desc: '华山七剑之一，剑气冲霄，凌厉无匹。', entity: 'xiaozhoutian' },
  { id: 'skill_huashan_nei', name: '华山内息', type: 'internal', effect: 'qi_rate', base: 10, rarity: 'fine', realm: 3, sect: 'huajianmen', cost: 200, desc: '华山派内功心法，清冽如山泉，修至深处气自华。', entity: 'yufeng_jue' },
  { id: 'skill_jianyi_wuxin', name: '剑意无锋', type: 'secret', effect: 'crit', base: 12, rarity: 'epic', realm: 5, sect: 'huajianmen', cost: 500, desc: '以意御剑，不拘招式，一击即中要害。', entity: 'xiaozhoutian' },
  { id: 'skill_panyu_pianfa', name: '翩羽剑法', type: 'external', effect: 'dodge', base: 11, rarity: 'fine', realm: 3, sect: 'huajianmen', cost: 210, desc: '剑随身走，翩若惊鸿，避实击虚。', entity: 'lingbo_weibu' },
  { id: 'skill_tanhua_san', name: '探花三式', type: 'external', effect: 'attack', base: 24, rarity: 'rare', realm: 4, sect: 'tancefu', cost: 360, desc: '探花府不传之学，三式连环，式式夺命。', entity: 'xiaozhoutian' },
  { id: 'skill_yinji_sanshou', name: '阴疾三手', type: 'secret', effect: 'crit', base: 15, rarity: 'epic', realm: 5, sect: 'tancefu', cost: 520, desc: '出手阴狠，专寻经脉薄弱处下杀手。', entity: 'tuna_gong' },
  { id: 'skill_buque_zhen', name: '不缺针', type: 'secret', effect: 'pierce', base: 14, rarity: 'rare', realm: 4, sect: 'tancefu', cost: 380, desc: '细针破甲，专破护体真气， needles 细若发丝。', entity: 'tuna_gong' },
  { id: 'skill_huazhong_pao', name: '华中仙炮', type: 'weapon', effect: 'attack', base: 40, rarity: 'legend', realm: 7, sect: 'huazhong_xianpao', cost: 800, maxLevel: 15, desc: '海外仙山火器，一炮之威可碎山岳，中原罕见。', entity: 'yufeng_jue' },
  { id: 'skill_xianpao_tun', name: '仙炮吞焰', type: 'internal', effect: 'qi_rate', base: 14, rarity: 'epic', realm: 6, sect: 'huazhong_xianpao', cost: 600, desc: '吞纳炮火余劲反哺自身，愈战愈猛。', entity: 'yufeng_jue' },
  { id: 'skill_yuheng_gong', name: '御衡功', type: 'internal', effect: 'defense', base: 20, rarity: 'rare', realm: 5, sect: 'huazhong_xianpao', cost: 400, desc: '以气御物，平衡刚柔，护体气墙坚不可摧。', entity: 'jiuyang_shengong' },
  { id: 'skill_xuanyuan_jian', name: '轩辕剑', type: 'weapon', effect: 'attack', base: 36, rarity: 'legend', realm: 7, sect: 'xuanyuan_shijia', cost: 760, maxLevel: 15, desc: '轩辕世家世代传承的神兵剑诀，出鞘天地失色。', entity: 'xiaozhoutian' },
  { id: 'skill_zhanma_shu', name: '战马术', type: 'light_skill', effect: 'dodge', base: 9, rarity: 'fine', realm: 3, sect: 'xuanyuan_shijia', cost: 200, desc: '骑战之姿移步如风，人马一体。', entity: 'lingbo_weibu' },
  { id: 'skill_tieji_shenjin', name: '铁骑神筋', type: 'internal', effect: 'hp', base: 30, rarity: 'rare', realm: 4, sect: 'xuanyuan_shijia', cost: 340, desc: '千锤百炼的筋骨，寻常刀剑难以撼动分毫。', entity: 'tiebu_shan' },
  { id: 'skill_xianglong_shizhang', name: '降龙十八掌', type: 'external', effect: 'attack', base: 44, rarity: 'legend', realm: 7, sect: 'gaibang', cost: 820, maxLevel: 18, desc: '丐帮镇帮之学，刚猛无俦，一掌开碑裂石。', entity: 'yufeng_jue' },
  { id: 'skill_xiaoyaoquan', name: '逍遥拳', type: 'external', effect: 'dodge', base: 13, rarity: 'fine', realm: 2, sect: 'gaibang', cost: 180, desc: '拳随意动，身法飘忽不着边际。', entity: 'lingbo_weibu' },
  { id: 'skill_luohan_gun', name: '罗汉棍', type: 'weapon', effect: 'attack', base: 22, rarity: 'fine', realm: 2, sect: 'gaibang', cost: 170, desc: '棍扫八方势不可当，降魔除邪的粗犷功夫。', entity: 'tiebu_shan' },
  { id: 'skill_hunshifa', name: '混世十三鞭', type: 'external', effect: 'crit', base: 14, rarity: 'rare', realm: 4, sect: 'gaibang', cost: 330, desc: '鞭走偏锋，缠斗中寻隙一击致命。', entity: 'tiebu_shan' },
  { id: 'skill_hefeng_wuxin', name: '鹤风无影', type: 'light_skill', effect: 'dodge', base: 14, rarity: 'rare', realm: 3, sect: 'hefeng_pai', cost: 240, desc: '踏雪无痕的轻身功法，衣袂翻飞如鹤影。', entity: 'lingbo_weibu' },
  { id: 'skill_lingbo_weibu', name: '凌波微步', type: 'light_skill', effect: 'dodge', base: 18, rarity: 'epic', realm: 5, cost: 480, desc: '身法踏水无痕，借力滑行堪称天下第一轻功。', entity: 'lingbo_weibu' },
  { id: 'skill_yunshuang_san', name: '云霜散', type: 'secret', effect: 'pierce', base: 12, rarity: 'fine', realm: 3, sect: 'hefeng_pai', cost: 260, desc: '寒霜内力透体而出，冻彻敌手经脉。', entity: 'yufeng_jue' },
  { id: 'skill_yujian_shu', name: '御剑术', type: 'secret', effect: 'attack', base: 38, rarity: 'epic', realm: 6, sect: 'chushanmen', cost: 680, desc: '人剑分离，千里之外取敌首级如探囊取物。', entity: 'xiaozhoutian' },
  { id: 'skill_chushan_jianyi', name: '楚山剑意', type: 'internal', effect: 'crit', base: 13, rarity: 'rare', realm: 4, sect: 'chushanmen', cost: 320, desc: '以意驭剑，剑意纯粹，出手一击必中。', entity: 'xiaozhoutian' },
  { id: 'skill_wuxing_jian', name: '五行剑', type: 'external', effect: 'attack', base: 28, rarity: 'epic', realm: 5, sect: 'chushanmen', cost: 500, desc: '金木水火土五行轮转，剑气变幻莫测。', entity: 'xiaozhoutian' },
  { id: 'skill_mingjian_shu', name: '明剑术', type: 'secret', effect: 'attack', base: 42, rarity: 'legend', realm: 7, sect: 'mingjianzhai', cost: 900, maxLevel: 18, desc: '明剑斋不传之秘，一往无前，斩尽一切阻碍。', entity: 'xiaozhoutian' },
  { id: 'skill_chunjian_yi', name: '纯剑意', type: 'internal', effect: 'crit', base: 16, rarity: 'epic', realm: 6, sect: 'mingjianzhai', cost: 620, desc: '心中只有一剑，念头一起便已出剑。', entity: 'xiaozhoutian' },
  { id: 'skill_hanying_bo', name: '寒影波', type: 'secret', effect: 'dodge', base: 15, rarity: 'rare', realm: 5, sect: 'mingjianzhai', cost: 460, desc: '寒光如影随形，残影重重，真假难辨。', entity: 'lingbo_weibu' },
  { id: 'skill_wanfa_hun', name: '万法混元', type: 'internal', effect: 'qi_rate', base: 18, rarity: 'epic', realm: 6, sect: 'wanfa_men', cost: 640, desc: '万法归一，混元真气包容万象，修为一日千里。', entity: 'jiuyang_shengong' },
  { id: 'skill_wanfu_tong', name: '万法通', type: 'internal', effect: 'exp_rate', base: 12, rarity: 'rare', realm: 5, sect: 'wanfa_men', cost: 440, desc: '触类旁通，修行任何武学都能事半功倍。', entity: 'jiuyang_shengong' },
  { id: 'skill_baihuan_zhuan', name: '百环转', type: 'external', effect: 'attack', base: 25, rarity: 'rare', realm: 4, sect: 'wanfa_men', cost: 350, desc: '环环相扣，一招接一招，敌人难以脱身。', entity: 'lingbo_weibu' },
  { id: 'skill_xuedao_liu', name: '雪刀六式', type: 'external', effect: 'attack', base: 30, rarity: 'epic', realm: 6, sect: 'xuedao', cost: 600, desc: '极寒之地的刀法，六式既出，冰雪封天。', entity: 'tiebu_shan' },
  { id: 'skill_bingxin_po', name: '冰心破', type: 'internal', effect: 'attack', base: 18, rarity: 'rare', realm: 5, sect: 'xuedao', cost: 420, desc: '心如冰湖不起波澜，出刀亦不带半分情绪。', entity: 'yufeng_jue' },
  { id: 'skill_hanshan_gong', name: '寒山功', type: 'internal', effect: 'hp', base: 26, rarity: 'fine', realm: 3, sect: 'xuedao', cost: 250, desc: '采寒气入体，抗寒强身，筋骨如铁。', entity: 'tiebu_shan' },
  { id: 'skill_lingjiao_gu', name: '灵教蛊术', type: 'secret', effect: 'pierce', base: 20, rarity: 'epic', realm: 6, sect: 'lingjiao', cost: 700, desc: '万蛊噬心，中者七日七夜不得安宁。', entity: 'tuna_gong' },
  { id: 'skill_huanzhen_shu', name: '幻真术', type: 'secret', effect: 'dodge', base: 16, rarity: 'rare', realm: 5, sect: 'lingjiao', cost: 480, desc: '幻术迷心，真假难辨，敌人出手便已落空。', entity: 'lingbo_weibu' },
  { id: 'skill_moyu_gong', name: '魔域功', type: 'internal', effect: 'qi_rate', base: 16, rarity: 'epic', realm: 6, sect: 'lingjiao', cost: 660, desc: '魔气入体，修为暴涨，代价是心性渐失。', entity: 'yufeng_jue' },
  { id: 'skill_zhongshan_jian', name: '中山剑', type: 'external', effect: 'attack', base: 23, rarity: 'fine', realm: 3, sect: 'zhongshan_jianke', cost: 230, desc: '游侠剑客的看家本事，快意恩仇。', entity: 'xiaozhoutian' },
  { id: 'skill_saoyang_san', name: '扫阳三', type: 'external', effect: 'crit', base: 11, rarity: 'fine', realm: 2, sect: 'zhongshan_jianke', cost: 190, desc: '拦腰一扫，快准狠，直取中路。', entity: 'xiaozhoutian' },
  { id: 'skill_qingping_jian', name: '青萍剑', type: 'external', effect: 'attack', base: 19, rarity: 'fine', realm: 3, sect: 'zhongshan_jianke', cost: 200, desc: '剑如青萍浮水，看似无力却暗藏杀机。', entity: 'xiaozhoutian' },
  { id: 'skill_qingming_yulu', name: '青冥玉露', type: 'internal', effect: 'hp', base: 24, rarity: 'rare', realm: 4, sect: 'qingming_jiao', cost: 330, desc: '秘制药露固本培元，疗伤圣品。', entity: 'jiuyang_shengong' },
  { id: 'skill_liuxin_zhensu', name: '六心真素', type: 'secret', effect: 'pierce', base: 13, rarity: 'rare', realm: 4, sect: 'qingming_jiao', cost: 340, desc: '药力渗入经脉，专破护体真元。', entity: 'tuna_gong' },
  { id: 'skill_guzhang_gong', name: '鼓掌功', type: 'internal', effect: 'defense', base: 14, rarity: 'fine', realm: 3, sect: 'qingming_jiao', cost: 210, desc: '震荡内劲护体，兼伤敌于内。', entity: 'jiuyang_shengong' },
  { id: 'skill_fuli_shu', name: '符箓术', type: 'secret', effect: 'attack', base: 26, rarity: 'rare', realm: 4, sect: 'taixuan_dao', cost: 360, desc: '朱笔书符，烈焰焚身，隔空取敌。', entity: 'tuna_gong' },
  { id: 'skill_taixuan_dao', name: '太玄道', type: 'internal', effect: 'qi_rate', base: 20, rarity: 'epic', realm: 6, sect: 'taixuan_dao', cost: 650, desc: '玄门正宗，静坐吐纳则真气自生。', entity: 'jiuyang_shengong' },
  { id: 'skill_lingyun_tianxia', name: '凌云天下', type: 'external', effect: 'attack', base: 32, rarity: 'epic', realm: 5, sect: 'taixuan_dao', cost: 520, desc: '剑符合一，一击之下天地变色。', entity: 'xiaozhoutian' },
  { id: 'skill_jinyi_dao', name: '锦衣刀', type: 'external', effect: 'attack', base: 27, rarity: 'epic', realm: 5, sect: 'jinyi_lan', cost: 480, desc: '御前带刀，出手极快，讲究一击必斩。', entity: 'tiebu_shan' },
  { id: 'skill_lieyan_gong', name: '烈焰功', type: 'internal', effect: 'attack', base: 16, rarity: 'rare', realm: 5, sect: 'jinyi_lan', cost: 430, desc: '真气如炎，出招带灼热烈焰。', entity: 'yufeng_jue' },
  { id: 'skill_shenxing_bu', name: '神行步', type: 'light_skill', effect: 'dodge', base: 15, rarity: 'epic', realm: 5, sect: 'jinyi_lan', cost: 490, desc: '身法快逾奔雷，瞬息间已至敌前。', entity: 'lingbo_weibu' },
  { id: 'skill_tieshan_gong', name: '铁山功', type: 'internal', effect: 'defense', base: 16, rarity: 'fine', realm: 3, sect: 'tangshan_yinsi', cost: 220, desc: '嵩山少林横练功夫，稳如山岳。', entity: 'tiebu_shan' },
  { id: 'skill_xingxiu_qiu', name: '星宿蛊', type: 'secret', effect: 'pierce', base: 18, rarity: 'epic', realm: 6, sect: 'xingxiu_dao', cost: 690, desc: '星宿驱虫之术，中蛊者神魂渐失。', entity: 'tuna_gong' },
  { id: 'skill_chonghuan_shu', name: '冲环术', type: 'secret', effect: 'dodge', base: 14, rarity: 'rare', realm: 5, sect: 'xingxiu_dao', cost: 450, desc: '连环暗器乱射，避实就虚。', entity: 'tuna_gong' },
  { id: 'skill_yinhe_gong', name: '银河功', type: 'internal', effect: 'qi_rate', base: 15, rarity: 'rare', realm: 5, sect: 'xingxiu_dao', cost: 440, desc: '星河倒悬，真气奔涌如银河倾泻。', entity: 'yufeng_jue' },
  { id: 'skill_wanquan_zhen', name: '万泉针', type: 'secret', effect: 'hp', base: 22, rarity: 'rare', realm: 4, sect: 'wanquan_zhai', cost: 320, desc: '万泉斋针灸之术，起死回生亦非虚言。', entity: 'tuna_gong' },
  { id: 'skill_bujin_gong', name: '布津功', type: 'internal', effect: 'hp', base: 25, rarity: 'fine', realm: 3, sect: 'wanquan_zhai', cost: 230, desc: '养生气功，驻颜强体，不显老态。', entity: 'jiuyang_shengong' },
  { id: 'skill_yishou_shu', name: '异兽术', type: 'secret', effect: 'attack', base: 24, rarity: 'rare', realm: 4, sect: 'wanquan_zhai', cost: 350, desc: '以音御兽，异兽助战，爪牙犀利。', entity: 'tiebu_shan' },
  { id: 'skill_mengshi_qiang', name: '孟氏枪', type: 'weapon', effect: 'attack', base: 21, rarity: 'fine', realm: 2, sect: 'mengshi_jia', cost: 180, desc: '江南孟氏家传枪法，枪出如龙，抖扎挑拦无一不精。', entity: 'tiebu_shan' },
  { id: 'skill_ruyi_quan', name: '如意拳', type: 'external', effect: 'dodge', base: 10, rarity: 'common', realm: 1, sect: 'mengshi_jia', cost: 110, desc: '拳随意动，收放自如，化解来势。', entity: 'xiaozhoutian' },
  { id: 'skill_yushu_shu', name: '玉书法', type: 'internal', effect: 'exp_rate', base: 9, rarity: 'fine', realm: 2, sect: 'mengshi_jia', cost: 160, desc: '书法养性，抄经练字亦能增进修为。', entity: 'jiuyang_shengong' },
  { id: 'skill_tianji_suan', name: '天机算', type: 'secret', effect: 'exp_rate', base: 15, rarity: 'epic', realm: 6, sect: 'tianji_ge', cost: 640, desc: '推演天机，窥探一线先机，修行速度冠绝天下。', entity: 'jiuyang_shengong' },
  { id: 'skill_yiren_shu', name: '易容术', type: 'secret', effect: 'dodge', base: 13, rarity: 'rare', realm: 4, sect: 'tianji_ge', cost: 340, desc: '改换面貌，敌友难辨，悄然无声。', entity: 'lingbo_weibu' },
  { id: 'skill_liuxing_zhen', name: '流星针', type: 'secret', effect: 'crit', base: 15, rarity: 'epic', realm: 5, sect: 'tianji_ge', cost: 510, desc: '流星赶月，暗器连珠，专打要害。', entity: 'tuna_gong' },
];

/** 各门派绝技与江湖散功（补足至 106 条） */
const EXTRAS: SkillSeed[] = [
  { id: 'skill_jiuyang_zhua', name: '九阳爪', type: 'external', effect: 'attack', base: 29, rarity: 'epic', realm: 5, cost: 500, desc: '凌厉爪法，一抓之下皮开肉绽。', entity: 'yufeng_jue' },
  { id: 'skill_liu_guang_bu', name: '流光步', type: 'light_skill', effect: 'dodge', base: 12, rarity: 'fine', realm: 2, cost: 190, desc: '身形如流光一掠，快得看不清。', entity: 'lingbo_weibu' },
  { id: 'skill_zhentian_da', name: '震天刀', type: 'weapon', effect: 'attack', base: 33, rarity: 'epic', realm: 5, cost: 530, desc: '一刀落地声震四野，霸道至极。', entity: 'tiebu_shan' },
  { id: 'skill_wulei_zhang', name: '五雷掌', type: 'external', effect: 'attack', base: 25, rarity: 'rare', realm: 4, cost: 370, desc: '掌心雷劲，轰然炸响。', entity: 'xiaozhoutian' },
  { id: 'skill_qingfeng_jian', name: '青锋剑', type: 'external', effect: 'attack', base: 20, rarity: 'fine', realm: 2, cost: 185, desc: '寻常青钢长剑，却是江湖立身之本。', entity: 'xiaozhoutian' },
  { id: 'skill_duzhen_wan', name: '淬毒丸', type: 'secret', effect: 'pierce', base: 11, rarity: 'fine', realm: 3, cost: 240, desc: '内含剧毒，入口即化。', entity: 'tuna_gong' },
  { id: 'skill_hanfeng_jian', name: '寒锋剑', type: 'external', effect: 'attack', base: 24, rarity: 'rare', realm: 4, cost: 350, desc: '剑锋泛寒气，触之即伤。', entity: 'xiaozhoutian' },
  { id: 'skill_tianlong_bu', name: '天龙步', type: 'light_skill', effect: 'dodge', base: 14, rarity: 'rare', realm: 4, cost: 330, desc: '步法如龙行云走，飘忽难测。', entity: 'lingbo_weibu' },
  { id: 'skill_jixing_zhuan', name: '极星转', type: 'external', effect: 'crit', base: 12, rarity: 'fine', realm: 3, cost: 250, desc: '周身如星光疾转，攻击密不透风。', entity: 'xiaozhoutian' },
  { id: 'skill_luohan_quan', name: '罗汉拳', type: 'external', effect: 'defense', base: 12, rarity: 'common', realm: 1, cost: 120, desc: '少林基础拳法，架势敦厚，攻守兼备。', entity: 'xiaozhoutian' },
  { id: 'skill_daxue_wei', name: '大雪围', type: 'secret', effect: 'dodge', base: 13, rarity: 'rare', realm: 4, cost: 350, desc: '雪幕蔽天，敌人目不能视。', entity: 'lingbo_weibu' },
  { id: 'skill_yinmo_gong', name: '阴摩功', type: 'internal', effect: 'defense', base: 15, rarity: 'rare', realm: 4, cost: 340, desc: '阴气护体，寻常阳刚功夫难以克制。', entity: 'jiuyang_shengong' },
  { id: 'skill_duanma_bu', name: '断马步', type: 'light_skill', effect: 'dodge', base: 11, rarity: 'fine', realm: 3, cost: 210, desc: '下盘稳固，纵跃之间亦不失准头。', entity: 'lingbo_weibu' },
  { id: 'skill_xuanshui_jian', name: '玄水剑', type: 'external', effect: 'attack', base: 26, rarity: 'rare', realm: 4, cost: 370, desc: '剑势如水，绵密不绝。', entity: 'xiaozhoutian' },
  { id: 'skill_qinggang_gun', name: '青钢棍', type: 'weapon', effect: 'attack', base: 18, rarity: 'common', realm: 1, cost: 130, desc: '寻常铁棍，走的是扎实刚猛路子。', entity: 'tiebu_shan' },
  { id: 'skill_jinlian_hua', name: '金莲花', type: 'secret', effect: 'hp', base: 20, rarity: 'fine', realm: 3, cost: 260, desc: '疗伤奇药，起死回生。', entity: 'jiuyang_shengong' },
  { id: 'skill_wanshou_wushou', name: '万毒解', type: 'secret', effect: 'hp', base: 23, rarity: 'rare', realm: 4, cost: 330, desc: '独门解毒之法，百毒不侵。', entity: 'jiuyang_shengong' },
  { id: 'skill_tieqiao_gong', name: '铁桥功', type: 'internal', effect: 'defense', base: 18, rarity: 'rare', realm: 4, cost: 320, desc: '横练如铁桥，棍棒加身亦难断其骨。', entity: 'tiebu_shan' },
  { id: 'skill_fengyun_bu', name: '风云步', type: 'light_skill', effect: 'dodge', base: 13, rarity: 'fine', realm: 3, cost: 220, desc: '踏风而行，衣袂带起风声。', entity: 'lingbo_weibu' },
  { id: 'skill_liehuo_quan', name: '烈火拳', type: 'external', effect: 'attack', base: 19, rarity: 'fine', realm: 2, cost: 175, desc: '拳风带火，灼热逼人。', entity: 'xiaozhoutian' },
  { id: 'skill_qingming_taiji', name: '清明太极', type: 'external', effect: 'dodge', base: 10, rarity: 'common', realm: 1, cost: 125, desc: '以静制动，借力打力。', entity: 'xiaozhoutian' },
  { id: 'skill_suizhen_zhang', name: '碎针掌', type: 'secret', effect: 'pierce', base: 10, rarity: 'fine', realm: 3, cost: 245, desc: '掌中藏针，触体即入。', entity: 'tuna_gong' },
  { id: 'skill_jiuyang_shen_gong', name: '九阳神功', type: 'internal', effect: 'qi_rate', base: 30, rarity: 'legend', realm: 7, cost: 1000, maxLevel: 20, desc: '少林扫地僧所传，内力刚猛无俦，返璞归真。', entity: 'jiuyang_shengong' },
  { id: 'skill_qiankun_bu', name: '乾坤步', type: 'light_skill', effect: 'dodge', base: 22, rarity: 'epic', realm: 6, cost: 620, desc: '一步踏出乾坤倒转，避开万法。', entity: 'lingbo_weibu' },
  { id: 'skill_chunyang_dao', name: '纯阳刀', type: 'weapon', effect: 'attack', base: 34, rarity: 'epic', realm: 6, cost: 560, desc: '刀意纯阳，斩尽阴邪。', entity: 'tiebu_shan' },
  { id: 'skill_mingjian_shu_adv', name: '明剑术·进阶', type: 'secret', effect: 'crit', base: 19, rarity: 'legend', realm: 8, cost: 1100, maxLevel: 12, desc: '明剑斋不传之秘进阶，一往无前，斩尽一切阻碍。', entity: 'xiaozhoutian' },
  { id: 'skill_zhujing_bu', name: '逐影步', type: 'light_skill', effect: 'dodge', base: 16, rarity: 'rare', realm: 4, cost: 340, desc: '追逐自己影子的步法，残影处处皆是。', entity: 'lingbo_weibu' },
  { id: 'skill_hanshan_jian', name: '含山剑', type: 'external', effect: 'attack', base: 28, rarity: 'rare', realm: 4, cost: 380, desc: '剑势沉稳如山，一招既出便不留余地。', entity: 'xiaozhoutian' },
  { id: 'skill_liuyun_gong', name: '流云功', type: 'internal', effect: 'exp_rate', base: 11, rarity: 'fine', realm: 3, cost: 200, desc: '心如流云自在，修行无有阻碍。', entity: 'jiuyang_shengong' },
  { id: 'skill_liehuo_zhang', name: '烈火掌', type: 'external', effect: 'attack', base: 22, rarity: 'fine', realm: 3, cost: 210, desc: '掌心真火灼灼，一掌落下余烬不灭。', entity: 'xiaozhoutian' },
  { id: 'skill_wuxing_lu', name: '五毒录', type: 'secret', effect: 'pierce', base: 17, rarity: 'epic', realm: 6, cost: 670, desc: '以毒攻毒，五毒齐发，中者立倒。', entity: 'tuna_gong' },
  { id: 'skill_tianlong_wei', name: '天龙卫刀', type: 'weapon', effect: 'attack', base: 31, rarity: 'epic', realm: 5, cost: 520, desc: '军中卫刀演武之法，进则破敌，退亦可守。', entity: 'tiebu_shan' },
];

const ALL_SEEDS: SkillSeed[] = [...INTERNAL, ...EXTRAS];

export const SKILL_DEFS: SkillDef[] = ALL_SEEDS.map((s, index) => {
  const maxLevel = s.maxLevel ?? 10;
  return {
    id: s.id,
    name: s.name,
    description: s.desc,
    type: s.type,
    effect_type: s.effect,
    effect_value: s.base,
    level_cost: s.cost,
    max_level: maxLevel,
    required_realm: s.realm,
    required_sect: s.sect,
    rarity: s.rarity,
    icon_path: asset(s.entity ?? 'jiuyang_shengong', index % 8),
    skill_json: levelTable(s.base, maxLevel, s.effect),
    is_vip_only: 0,
  };
});

export { asset as skillAssetPath, levelTable as skillLevelTable };
