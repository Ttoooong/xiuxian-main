import { SkillDef, SkillEffectType, SkillRarity, SkillType } from './types';
import { levelTable, SKILL_DEFS } from './skills';

/**
 * 武学内容海扩充包（Phase 2）
 *
 * 24 门派各 7 门扩充武学（入门 / 中坚 / 上乘 / 绝学），共 168 门；
 * 外加 61 门江湖散功（无门派）。
 * 与 SKILL_DEFS（106 门）合计 335 门。
 */

/** 扩充武学种子 */
export interface ExpandSeed {
  /** 习得所需境界 */
  realm: number;
  name: string;
  /** 效果类型 */
  effect: SkillEffectType;
  /** 1 级效果值 */
  value: number;
  /** 稀有度 */
  rarity: SkillRarity;
  /** 满级 */
  maxLevel: number;
  /** 升级消耗基数 */
  cost: number;
  /** 描述 */
  desc: string;
  /** 武学类型 */
  type: SkillType;
}

/** 门派扩充包：每个门派 7 门 */
export const FACTION_EXPANSIONS: Record<string, ExpandSeed[]> = {
  sect_wudang: [
    { realm: 1, name: '武当长拳', effect: 'attack', value: 9, rarity: 'common', maxLevel: 10, cost: 45, desc: '武当派最基础的拳法，行云流水。', type: 'external' },
    { realm: 2, name: '云手', effect: 'defense', value: 8, rarity: 'common', maxLevel: 10, cost: 48, desc: '双手圆转，卸力借劲皆在一念。', type: 'external' },
    { realm: 3, name: '梯云纵', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 115, desc: '纵身而上，梯云直上。', type: 'light_skill' },
    { realm: 4, name: '回风掌', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 145, desc: '掌风回旋，一击之后劲力不减。', type: 'external' },
    { realm: 5, name: '混元一气功', effect: 'hp', value: 72, rarity: 'rare', maxLevel: 10, cost: 185, desc: '元气混一，气血悠长。', type: 'internal' },
    { realm: 6, name: '太极推手', effect: 'defense', value: 16, rarity: 'rare', maxLevel: 10, cost: 195, desc: '四两拨千斤的太极真意。', type: 'external' },
    { realm: 9, name: '太极无极', effect: 'attack', value: 24, rarity: 'legend', maxLevel: 10, cost: 400, desc: '太极圆转，无始无终，武当至高绝学。', type: 'internal' },
  ],
  sect_shaolin: [
    { realm: 1, name: '少林罗汉拳', effect: 'attack', value: 9, rarity: 'common', maxLevel: 10, cost: 44, desc: '十八罗汉图谱所载，变化三十六路。', type: 'external' },
    { realm: 2, name: '韦陀杵', effect: 'defense', value: 9, rarity: 'common', maxLevel: 10, cost: 50, desc: '十三式韦陀杵，护身亦能伤敌。', type: 'external' },
    { realm: 3, name: '少林轻功提纵术', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 112, desc: '提纵之术，落地无声。', type: 'light_skill' },
    { realm: 4, name: '金钟罩', effect: 'hp', value: 85, rarity: 'rare', maxLevel: 10, cost: 165, desc: '外家硬功，铜皮铁骨。', type: 'internal' },
    { realm: 5, name: '大金刚指', effect: 'pierce', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 178, desc: '少林七十二绝技之一，指力刚猛。', type: 'weapon' },
    { realm: 6, name: '拈花指', effect: 'crit', value: 0.05, rarity: 'rare', maxLevel: 10, cost: 186, desc: '拈花一笑，指落无声。', type: 'weapon' },
    { realm: 7, name: '般若掌', effect: 'attack', value: 22, rarity: 'epic', maxLevel: 10, cost: 250, desc: '般若掌力，掌下不留活口。', type: 'external' },
  ],
  sect_huashan: [
    { realm: 1, name: '华山剑诀', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 50, desc: '华山派入门剑法三十六路。', type: 'weapon' },
    { realm: 2, name: '清心诀', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 52, desc: '清心寡欲，吐纳更速。', type: 'internal' },
    { realm: 3, name: '轻云步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 108, desc: '步履轻云，不沾尘埃。', type: 'light_skill' },
    { realm: 4, name: '华山玉女剑', effect: 'attack', value: 15, rarity: 'fine', maxLevel: 10, cost: 148, desc: '玉女剑十九式，秀而不弱。', type: 'weapon' },
    { realm: 5, name: '归元养气功', effect: 'hp', value: 70, rarity: 'rare', maxLevel: 10, cost: 180, desc: '归元养气，气血绵长。', type: 'internal' },
    { realm: 7, name: '独孤九剑', effect: 'pierce', value: 0.13, rarity: 'legend', maxLevel: 10, cost: 380, desc: '无招胜有招，破尽天下剑式。', type: 'secret' },
    { realm: 8, name: '紫霞神掌', effect: 'attack', value: 21, rarity: 'epic', maxLevel: 10, cost: 268, desc: '紫霞真气注入掌中，浩然正大。', type: 'external' },
  ],
  sect_emei: [
    { realm: 1, name: '峨眉刺', effect: 'attack', value: 9, rarity: 'common', maxLevel: 10, cost: 46, desc: '峨眉入门短刺，稳准狠。', type: 'weapon' },
    { realm: 2, name: '般若心经', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 51, desc: '静心凝神，修为渐进。', type: 'internal' },
    { realm: 3, name: '燕返身法', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 110, desc: '身如燕返，滑不留手。', type: 'light_skill' },
    { realm: 4, name: '峨眉双剑', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 142, desc: '双剑合璧，配合天衣无缝。', type: 'weapon' },
    { realm: 5, name: '清音内力', effect: 'defense', value: 12, rarity: 'rare', maxLevel: 10, cost: 172, desc: '清音内力，护体无形。', type: 'internal' },
    { realm: 6, name: '佛光普照', effect: 'hp', value: 88, rarity: 'rare', maxLevel: 10, cost: 190, desc: '佛光护体，刀剑难伤。', type: 'internal' },
    { realm: 7, name: '天竺剑法', effect: 'crit', value: 0.07, rarity: 'epic', maxLevel: 10, cost: 252, desc: '源自天竺，剑路诡谲。', type: 'secret' },
  ],
  sect_ehu: [
    { realm: 1, name: '胡琴拨弦', effect: 'attack', value: 9, rarity: 'common', maxLevel: 10, cost: 48, desc: '拨弦为刃，音波杀人。', type: 'weapon' },
    { realm: 2, name: '养气诀', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 54, desc: '养气蓄势，绵长不绝。', type: 'internal' },
    { realm: 3, name: '旋音步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 114, desc: '旋身如弦，飘忽不定。', type: 'light_skill' },
    { realm: 4, name: '断肠指', effect: 'pierce', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 150, desc: '二胡派暗器手法，认穴极准。', type: 'weapon' },
    { realm: 5, name: '摄魂曲', effect: 'defense', value: 13, rarity: 'rare', maxLevel: 10, cost: 178, desc: '一曲摄魂，护体真气自动护主。', type: 'internal' },
    { realm: 6, name: '裂石指', effect: 'attack', value: 20, rarity: 'rare', maxLevel: 10, cost: 205, desc: '一指裂石，指力刚猛无俦。', type: 'weapon' },
    { realm: 7, name: '天魔琴音', effect: 'attack', value: 23, rarity: 'epic', maxLevel: 10, cost: 268, desc: '一曲终了，满堂皆寂。', type: 'secret' },
  ],
  sect_gaibang: [
    { realm: 1, name: '狗皮膏药功', effect: 'hp', value: 60, rarity: 'common', maxLevel: 10, cost: 47, desc: '丐帮入门功夫，摔打筋骨。', type: 'internal' },
    { realm: 2, name: '打狗棒法', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 53, desc: '丐帮代代相传的棒法。', type: 'weapon' },
    { realm: 3, name: '醉汉步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 112, desc: '摇摇晃晃，脚下却稳。', type: 'light_skill' },
    { realm: 4, name: '逍遥拳', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 146, desc: '逍遥自在，出拳随意。', type: 'external' },
    { realm: 5, name: '混元一气功', effect: 'hp', value: 75, rarity: 'rare', maxLevel: 10, cost: 176, desc: '丐帮不传之秘，气力深湛。', type: 'internal' },
    { realm: 6, name: '擒拿手', effect: 'defense', value: 15, rarity: 'rare', maxLevel: 10, cost: 198, desc: '江湖擒拿，快准狠。', type: 'external' },
    { realm: 7, name: '降龙二十八掌', effect: 'attack', value: 25, rarity: 'epic', maxLevel: 10, cost: 270, desc: '降龙十八掌的 precursors，掌力更雄。', type: 'weapon' },
  ],
  sect_tangmen: [
    { realm: 1, name: '袖箭', effect: 'attack', value: 9, rarity: 'common', maxLevel: 10, cost: 45, desc: '藏于袖中的机括暗器。', type: 'weapon' },
    { realm: 2, name: '毒烟功', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 52, desc: '唐门毒烟，吸入即倒。', type: 'internal' },
    { realm: 3, name: '提纵术', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 113, desc: '唐门轻功，落地无声。', type: 'light_skill' },
    { realm: 4, name: '诸葛针', effect: 'pierce', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 148, desc: '细如牛毛，伤人于无形。', type: 'weapon' },
    { realm: 5, name: '毒功', effect: 'attack', value: 17, rarity: 'rare', maxLevel: 10, cost: 180, desc: '唐门毒功，见血封喉。', type: 'internal' },
    { realm: 6, name: '五毒掌', effect: 'attack', value: 20, rarity: 'rare', maxLevel: 10, cost: 202, desc: '五毒掌力，触之即溃。', type: 'external' },
    { realm: 7, name: '千机幻影', effect: 'dodge', value: 0.11, rarity: 'epic', maxLevel: 10, cost: 265, desc: '唐门绝学，残影重重。', type: 'secret' },
  ],
  sect_longsun: [
    { realm: 1, name: '龙形桩', effect: 'hp', value: 58, rarity: 'common', maxLevel: 10, cost: 46, desc: '站桩练气，筋骨渐强。', type: 'internal' },
    { realm: 2, name: '海潮掌', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 53, desc: '掌势如潮，一浪高过一浪。', type: 'external' },
    { realm: 3, name: '鱼龙身法', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 115, desc: '身如游鱼，滑不着手。', type: 'light_skill' },
    { realm: 4, name: '龙吟功', effect: 'attack', value: 15, rarity: 'fine', maxLevel: 10, cost: 149, desc: '一声龙吟，震慑四方。', type: 'internal' },
    { realm: 5, name: '蛟龙劲', effect: 'attack', value: 17, rarity: 'rare', maxLevel: 10, cost: 179, desc: '劲如蛟龙，一击破甲。', type: 'internal' },
    { realm: 6, name: '龙鳞身', effect: 'defense', value: 16, rarity: 'rare', maxLevel: 10, cost: 203, desc: '真气化鳞，刀剑难入。', type: 'internal' },
    { realm: 7, name: '龙孙御龙诀', effect: 'attack', value: 24, rarity: 'epic', maxLevel: 10, cost: 272, desc: '龙孙派不传之秘，御龙控敌。', type: 'secret' },
  ],
  sect_xingmo: [
    { realm: 1, name: '星辉诀', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 47, desc: '吸纳星辉，夜间修炼尤佳。', type: 'internal' },
    { realm: 2, name: '魔爪', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 54, desc: '十指如钩，撕裂皮肉。', type: 'external' },
    { realm: 3, name: '星移步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 116, desc: '身形如星位移，眨眼即逝。', type: 'light_skill' },
    { realm: 4, name: '魔血功', effect: 'hp', value: 80, rarity: 'fine', maxLevel: 10, cost: 152, desc: '以魔血淬体，痛楚非常。', type: 'internal' },
    { realm: 5, name: '裂空手', effect: 'pierce', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 182, desc: '隔空裂空，掌风如刃。', type: 'external' },
    { realm: 6, name: '幽冥掌', effect: 'attack', value: 21, rarity: 'rare', maxLevel: 10, cost: 206, desc: '幽冥掌力，阴寒蚀骨。', type: 'external' },
    { realm: 7, name: '星魔解体大法', effect: 'attack', value: 26, rarity: 'epic', maxLevel: 10, cost: 275, desc: '星魔门至高绝学，解体星河。', type: 'secret' },
  ],
  sect_songshan: [
    { realm: 1, name: '嵩山刀法', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 48, desc: '嵩山派入门刀法，势大力沉。', type: 'weapon' },
    { realm: 2, name: '内息法', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 50, desc: '调匀内息，蓄力持久。', type: 'internal' },
    { realm: 3, name: '踏雪步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 111, desc: '踏雪无痕，雪地不留印。', type: 'light_skill' },
    { realm: 4, name: '寒冰掌', effect: 'attack', value: 15, rarity: 'fine', maxLevel: 10, cost: 147, desc: '掌风带寒，冻人骨髓。', type: 'external' },
    { realm: 5, name: '金刚罡气', effect: 'defense', value: 14, rarity: 'rare', maxLevel: 10, cost: 174, desc: '罡气护体，刀枪不入。', type: 'internal' },
    { realm: 6, name: '大嵩山刀法', effect: 'attack', value: 20, rarity: 'rare', maxLevel: 10, cost: 200, desc: '嵩山刀法精髓，斩石断金。', type: 'weapon' },
    { realm: 8, name: '五岳并尊诀', effect: 'attack', value: 23, rarity: 'epic', maxLevel: 10, cost: 270, desc: '并吞五岳剑法，霸气无双。', type: 'secret' },
  ],
  sect_qingfeng: [
    { realm: 1, name: '清风剑式', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 47, desc: '清风派基础剑法，清而不弱。', type: 'weapon' },
    { realm: 2, name: '静心功', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 51, desc: '静心凝神，杂念不生。', type: 'internal' },
    { realm: 3, name: '清风步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 110, desc: '身轻如风，落地无声。', type: 'light_skill' },
    { realm: 4, name: '拂云剑', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 145, desc: '剑拂云开，一往无前。', type: 'weapon' },
    { realm: 5, name: '玄真功', effect: 'hp', value: 70, rarity: 'rare', maxLevel: 10, cost: 173, desc: '玄真养元，气血充沛。', type: 'internal' },
    { realm: 6, name: '剑心通明', effect: 'crit', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 198, desc: '心与剑合，出手必中要害。', type: 'internal' },
    { realm: 8, name: '清风拂柳', effect: 'dodge', value: 0.1, rarity: 'epic', maxLevel: 10, cost: 264, desc: '清风派绝学，来去无踪。', type: 'secret' },
  ],
  sect_mingjiao: [
    { realm: 1, name: '圣火功', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 49, desc: '明教入门圣火功，灼热逼人。', type: 'internal' },
    { realm: 2, name: '明王拳', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 52, desc: '明教外家拳法，刚猛无理。', type: 'external' },
    { realm: 3, name: '流光步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 114, desc: '流光掠影，快如电闪。', type: 'light_skill' },
    { realm: 4, name: '烈焰掌', effect: 'attack', value: 15, rarity: 'fine', maxLevel: 10, cost: 150, desc: '掌中烈焰，触之即燃。', type: 'external' },
    { realm: 5, name: '圣火护体', effect: 'defense', value: 14, rarity: 'rare', maxLevel: 10, cost: 178, desc: '圣火环身，邪祟不侵。', type: 'internal' },
    { realm: 6, name: '大日真经', effect: 'attack', value: 21, rarity: 'rare', maxLevel: 10, cost: 204, desc: '大日如来神功，火海焚身。', type: 'internal' },
    { realm: 7, name: '焚天诀', effect: 'attack', value: 25, rarity: 'epic', maxLevel: 10, cost: 276, desc: '焚天神功，赤地千里。', type: 'secret' },
  ],
  sect_yexing: [
    { realm: 1, name: '夜息法', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 48, desc: '夜中吐纳，效率倍增。', type: 'internal' },
    { realm: 2, name: '匕首术', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 51, desc: '短兵相接，出手要快。', type: 'weapon' },
    { realm: 3, name: '鬼影步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 113, desc: '形如鬼影，来去无踪。', type: 'light_skill' },
    { realm: 4, name: '毒雾功', effect: 'attack', value: 15, rarity: 'fine', maxLevel: 10, cost: 149, desc: '毒雾弥漫，杀人无形。', type: 'internal' },
    { realm: 5, name: '夜行衣', effect: 'defense', value: 13, rarity: 'rare', maxLevel: 10, cost: 176, desc: '夜行装备，能挡寻常刀剑。', type: 'internal' },
    { realm: 6, name: '夺魂掌', effect: 'crit', value: 0.07, rarity: 'rare', maxLevel: 10, cost: 202, desc: '掌中藏针，专取要害。', type: 'external' },
    { realm: 9, name: '万毒噬心', effect: 'attack', value: 26, rarity: 'epic', maxLevel: 10, cost: 280, desc: '夜行门终极毒功，闻之丧胆。', type: 'secret' },
  ],
  sect_tianhui: [
    { realm: 1, name: '漕帮棍法', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 46, desc: '扛麻袋的棍法，粗猛实用。', type: 'weapon' },
    { realm: 2, name: '水磨功', effect: 'hp', value: 58, rarity: 'common', maxLevel: 10, cost: 50, desc: '常年泡在水里练出的筋骨。', type: 'internal' },
    { realm: 3, name: '撑篙步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 109, desc: '撑篙而行的身法，稳而不乱。', type: 'light_skill' },
    { realm: 4, name: '开山刀法', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 143, desc: '运河船工的开山刀，一刀两断。', type: 'weapon' },
    { realm: 5, name: '漕帮气功', effect: 'qi_rate', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 172, desc: '漕帮秘传，养气蓄力。', type: 'internal' },
    { realm: 6, name: '铁索缠身', effect: 'defense', value: 15, rarity: 'rare', maxLevel: 10, cost: 196, desc: '铁索护身，刀砍不进去。', type: 'external' },
    { realm: 8, name: '总舵令', effect: 'attack', value: 22, rarity: 'epic', maxLevel: 10, cost: 262, desc: '总舵令牌所载，令行禁止。', type: 'secret' },
  ],
  sect_jingzhong: [
    { realm: 1, name: '撞钟功', effect: 'hp', value: 60, rarity: 'common', maxLevel: 10, cost: 47, desc: '撞钟千次，力大无穷。', type: 'internal' },
    { realm: 2, name: '钟鸣拳', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 52, desc: '出拳如钟鸣，声震四野。', type: 'external' },
    { realm: 3, name: '踏雪无痕', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 112, desc: '雪山行走，脚下无声。', type: 'light_skill' },
    { realm: 4, name: '金钟罩', effect: 'defense', value: 14, rarity: 'fine', maxLevel: 10, cost: 148, desc: '金钟护体，邪法难侵。', type: 'internal' },
    { realm: 5, name: '音波功', effect: 'attack', value: 17, rarity: 'rare', maxLevel: 10, cost: 176, desc: '以内力催发音波，伤人于无形。', type: 'internal' },
    { realm: 6, name: '惊雷掌', effect: 'attack', value: 21, rarity: 'rare', maxLevel: 10, cost: 204, desc: '掌出如雷，惊心动魄。', type: 'external' },
    { realm: 7, name: '大悲钟', effect: 'attack', value: 25, rarity: 'epic', maxLevel: 10, cost: 273, desc: '一声大悲钟，满山皆寂。', type: 'secret' },
  ],
  sect_cangsong: [
    { realm: 1, name: '松针剑', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 45, desc: '剑如松针，绵密无声。', type: 'weapon' },
    { realm: 2, name: '凝霜功', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 50, desc: '凝神静气，霜雪不侵。', type: 'internal' },
    { realm: 3, name: '松影步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 108, desc: '影如松摇，摇曳难追。', type: 'light_skill' },
    { realm: 4, name: '苍松十三剑', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 144, desc: '苍松派正传剑法，一式一剑。', type: 'weapon' },
    { realm: 5, name: '松针护体', effect: 'defense', value: 13, rarity: 'rare', maxLevel: 10, cost: 170, desc: '护体真气如松针密布。', type: 'internal' },
    { realm: 6, name: '断松式', effect: 'pierce', value: 0.07, rarity: 'rare', maxLevel: 10, cost: 198, desc: '一剑断松，锐不可当。', type: 'secret' },
    { realm: 8, name: '万松不老', effect: 'hp', value: 92, rarity: 'epic', maxLevel: 10, cost: 258, desc: '苍松派至高心法，万松不老。', type: 'internal' },
  ],
  sect_tangyuan: [
    { realm: 1, name: '园中拳', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 46, desc: '园丁所授的粗浅拳脚。', type: 'external' },
    { realm: 2, name: '息壤功', effect: 'hp', value: 58, rarity: 'common', maxLevel: 10, cost: 49, desc: '养息如壤，静而能久。', type: 'internal' },
    { realm: 3, name: '移花步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 110, desc: '借景移形，园中如履平地。', type: 'light_skill' },
    { realm: 4, name: '落叶掌', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 142, desc: '掌势如落叶，看似轻柔实则致命。', type: 'external' },
    { realm: 5, name: '九宫步', effect: 'defense', value: 13, rarity: 'rare', maxLevel: 10, cost: 174, desc: '园中九宫布局，步步皆守。', type: 'light_skill' },
    { realm: 6, name: '唐园剑诀', effect: 'attack', value: 20, rarity: 'rare', maxLevel: 10, cost: 200, desc: '唐园不传之剑诀。', type: 'weapon' },
    { realm: 9, name: '园中无门', effect: 'dodge', value: 0.12, rarity: 'epic', maxLevel: 10, cost: 275, desc: '唐园绝学，园中本就没有门。', type: 'secret' },
  ],
  sect_zhenwu: [
    { realm: 1, name: '玄武刀', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 47, desc: '北境军刀，重若无物。', type: 'weapon' },
    { realm: 2, name: '养玄武功', effect: 'hp', value: 62, rarity: 'common', maxLevel: 10, cost: 51, desc: '玄武养身，厚积薄发。', type: 'internal' },
    { realm: 3, name: '玄甲步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 112, desc: '身披重甲仍能进退自如。', type: 'light_skill' },
    { realm: 4, name: '龟息功', effect: 'qi_rate', value: 0.06, rarity: 'fine', maxLevel: 10, cost: 148, desc: '龟息养气，久久不衰。', type: 'internal' },
    { realm: 5, name: '玄冥掌', effect: 'attack', value: 17, rarity: 'rare', maxLevel: 10, cost: 175, desc: '玄冥掌力，阴柔难防。', type: 'external' },
    { realm: 6, name: '真武剑阵', effect: 'defense', value: 16, rarity: 'rare', maxLevel: 10, cost: 202, desc: '剑阵守御，滴水不漏。', type: 'secret' },
    { realm: 9, name: '玄武镇北', effect: 'attack', value: 25, rarity: 'epic', maxLevel: 10, cost: 272, desc: '真武宫至高绝学，玄武镇北。', type: 'secret' },
  ],
  sect_baiyun: [
    { realm: 1, name: '白云吐纳', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 45, desc: '白云观基础吐纳，平和中正。', type: 'internal' },
    { realm: 2, name: '太极剑', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 50, desc: '道家养生的剑式，绵长无力。', type: 'weapon' },
    { realm: 3, name: '云步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 109, desc: '云中漫步，飘然物外。', type: 'light_skill' },
    { realm: 4, name: '松风剑', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 144, desc: '松涛阵阵，剑意森然。', type: 'weapon' },
    { realm: 5, name: '金丹护体', effect: 'hp', value: 70, rarity: 'rare', maxLevel: 10, cost: 172, desc: '金丹护体，百邪不侵。', type: 'internal' },
    { realm: 6, name: '符水疗伤', effect: 'exp_rate', value: 0.07, rarity: 'rare', maxLevel: 10, cost: 196, desc: '道家符水，妙用无穷。', type: 'internal' },
    { realm: 8, name: '一粒金丹', effect: 'attack', value: 22, rarity: 'epic', maxLevel: 10, cost: 260, desc: '一粒金丹吞入腹，始知我命不由天。', type: 'internal' },
  ],
  sect_zhongshan: [
    { realm: 1, name: '游侠剑', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 46, desc: '无名剑客的行路剑法。', type: 'weapon' },
    { realm: 2, name: '强身功', effect: 'hp', value: 60, rarity: 'common', maxLevel: 10, cost: 50, desc: '走江湖的底子功夫。', type: 'internal' },
    { realm: 3, name: '燕归巢', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 108, desc: '轻身功夫，来去如燕。', type: 'light_skill' },
    { realm: 4, name: '游龙剑', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 141, desc: '剑走游龙，行踪不定。', type: 'weapon' },
    { realm: 5, name: '养剑诀', effect: 'qi_rate', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 170, desc: '人剑相养，剑随心动。', type: 'internal' },
    { realm: 6, name: '一剑光寒', effect: 'crit', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 197, desc: '一剑光寒十九州。', type: 'secret' },
    { realm: 9, name: '无剑胜有剑', effect: 'attack', value: 24, rarity: 'epic', maxLevel: 10, cost: 268, desc: '中山剑客最高境界，手中有剑心中无剑。', type: 'secret' },
  ],
  sect_tanhua: [
    { realm: 1, name: '绣春刀法', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 48, desc: '官家刀法，规整实用。', type: 'weapon' },
    { realm: 2, name: '读书功', effect: 'exp_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 50, desc: '读万卷书，行万里路。', type: 'internal' },
    { realm: 3, name: '游园步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 111, desc: '探花府轻身步法。', type: 'light_skill' },
    { realm: 4, name: '翰墨剑', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 146, desc: '以笔为剑，落笔成招。', type: 'weapon' },
    { realm: 5, name: '清心诀', effect: 'qi_rate', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 174, desc: '为官清心，武亦清心。', type: 'internal' },
    { realm: 6, name: '护国大阵', effect: 'defense', value: 15, rarity: 'rare', maxLevel: 10, cost: 199, desc: '探花府家传阵法，护身御敌。', type: 'secret' },
    { realm: 9, name: '指日可待', effect: 'attack', value: 24, rarity: 'epic', maxLevel: 10, cost: 270, desc: '探花府绝学，弹指之间取人性命。', type: 'secret' },
  ],
  sect_jinyi: [
    { realm: 1, name: '北镇抚司刀', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 47, desc: '官差佩刀，专门缉凶。', type: 'weapon' },
    { realm: 2, name: '养气功', effect: 'hp', value: 62, rarity: 'common', maxLevel: 10, cost: 49, desc: '北镇抚司基础养身功。', type: 'internal' },
    { realm: 3, name: '飞身步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 110, desc: '缉拿要犯时的身法。', type: 'light_skill' },
    { realm: 4, name: '绣春刀法', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 144, desc: '锦衣卫正统刀法，招招夺命。', type: 'weapon' },
    { realm: 5, name: '铁布衫', effect: 'defense', value: 13, rarity: 'rare', maxLevel: 10, cost: 172, desc: '抗得住刑讯的皮肉功夫。', type: 'internal' },
    { realm: 6, name: '追风六步', effect: 'dodge', value: 0.08, rarity: 'rare', maxLevel: 10, cost: 198, desc: '追捕高手时的极速身法。', type: 'light_skill' },
    { realm: 9, name: '奉旨杀人', effect: 'attack', value: 25, rarity: 'epic', maxLevel: 10, cost: 274, desc: '锦衣卫绝学，奉旨即可杀人。', type: 'secret' },
  ],
  sect_nanbei: [
    { realm: 1, name: '边军拳', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 45, desc: '军营里教的粗浅拳脚。', type: 'external' },
    { realm: 2, name: '熬身功', effect: 'hp', value: 60, rarity: 'common', maxLevel: 10, cost: 48, desc: '边关苦寒熬出的好身板。', type: 'internal' },
    { realm: 3, name: '骑射步', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 107, desc: '马背上的身法，稳健灵活。', type: 'light_skill' },
    { realm: 4, name: '狼牙棒', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 140, desc: '边军标配狼牙棒。', type: 'weapon' },
    { realm: 5, name: '铁骑功', effect: 'hp', value: 74, rarity: 'rare', maxLevel: 10, cost: 170, desc: '人马合一，气力惊人。', type: 'internal' },
    { realm: 6, name: '万夫不当', effect: 'defense', value: 16, rarity: 'rare', maxLevel: 10, cost: 196, desc: '千军万马之中亦能自保。', type: 'internal' },
    { realm: 9, name: '镇北将军', effect: 'attack', value: 24, rarity: 'epic', maxLevel: 10, cost: 268, desc: '南北大营最高武学，一军之魂。', type: 'secret' },
  ],
  sect_beima: [
    { realm: 1, name: '马帮拳', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 46, desc: '马背上打出来的拳。', type: 'external' },
    { realm: 2, name: '骑术', effect: 'qi_rate', value: 0.05, rarity: 'common', maxLevel: 10, cost: 48, desc: '与马相合的呼吸法。', type: 'internal' },
    { realm: 3, name: '马踏飞燕', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 108, desc: '纵身跃马，轻如飞燕。', type: 'light_skill' },
    { realm: 4, name: '马刀', effect: 'attack', value: 14, rarity: 'fine', maxLevel: 10, cost: 142, desc: '马刀斩人，一刀两断。', type: 'weapon' },
    { realm: 5, name: '风沙内功', effect: 'hp', value: 72, rarity: 'rare', maxLevel: 10, cost: 172, desc: '塞北风沙中练就的筋骨。', type: 'internal' },
    { realm: 6, name: '马踏飞燕·绝', effect: 'crit', value: 0.07, rarity: 'rare', maxLevel: 10, cost: 198, desc: '踏燕追击，一击致命。', type: 'light_skill' },
    { realm: 8, name: '马帮圣手', effect: 'attack', value: 22, rarity: 'epic', maxLevel: 10, cost: 258, desc: '北马帮帮主亲传绝学。', type: 'secret' },
  ],
};

/** 江湖散功种子（无门派） */
export const WANDERING_SEEDS: ExpandSeed[] = [
  { realm: 1, name: '街头拳', effect: 'attack', value: 9, rarity: 'common', maxLevel: 10, cost: 42, desc: '市井打架练出的粗浅功夫。', type: 'external' },
  { realm: 1, name: '跑江湖的', effect: 'qi_rate', value: 0.04, rarity: 'common', maxLevel: 10, cost: 40, desc: '常年赶路的养气法子。', type: 'internal' },
  { realm: 2, name: '粗布衣功', effect: 'hp', value: 55, rarity: 'common', maxLevel: 10, cost: 45, desc: '不花钱也能练的法子。', type: 'internal' },
  { realm: 2, name: '把式刀', effect: 'attack', value: 10, rarity: 'common', maxLevel: 10, cost: 48, desc: '走镖把式的看家刀法。', type: 'weapon' },
  { realm: 2, name: '江湖腿', effect: 'dodge', value: 0.04, rarity: 'common', maxLevel: 10, cost: 44, desc: '轻功底子，转身就走。', type: 'light_skill' },
  { realm: 3, name: '铁布衫（散）', effect: 'defense', value: 9, rarity: 'common', maxLevel: 10, cost: 52, desc: '江湖流传的粗浅横练功。', type: 'internal' },
  { realm: 3, name: '五形拳', effect: 'attack', value: 12, rarity: 'fine', maxLevel: 10, cost: 100, desc: '形意五行拳，刚柔并济。', type: 'external' },
  { realm: 3, name: '穿云掌', effect: 'attack', value: 12, rarity: 'fine', maxLevel: 10, cost: 102, desc: '一掌穿云，快而不乱。', type: 'external' },
  { realm: 4, name: '游方僧功', effect: 'hp', value: 66, rarity: 'fine', maxLevel: 10, cost: 138, desc: '游方僧人的粗浅武艺。', type: 'internal' },
  { realm: 4, name: '醉八仙', effect: 'dodge', value: 0.05, rarity: 'fine', maxLevel: 10, cost: 140, desc: '醉步八仙，摇摇晃晃。', type: 'light_skill' },
  { realm: 4, name: '金刚指', effect: 'pierce', value: 0.04, rarity: 'fine', maxLevel: 10, cost: 143, desc: '硬桥硬马的一指。', type: 'weapon' },
  { realm: 5, name: '玄门吐纳', effect: 'qi_rate', value: 0.06, rarity: 'fine', maxLevel: 10, cost: 165, desc: '不知从哪里学来的吐纳法。', type: 'internal' },
  { realm: 5, name: '铁沙掌', effect: 'attack', value: 15, rarity: 'fine', maxLevel: 10, cost: 168, desc: '掌如铁沙，触之生疼。', type: 'external' },
  { realm: 5, name: '踏雪无痕', effect: 'dodge', value: 0.06, rarity: 'fine', maxLevel: 10, cost: 170, desc: '轻功不俗，来去无声。', type: 'light_skill' },
  { realm: 6, name: '江湖秘传', effect: 'attack', value: 18, rarity: 'rare', maxLevel: 10, cost: 196, desc: '不知名的前辈留下一本无名册子。', type: 'internal' },
  { realm: 6, name: '百毒掌', effect: 'attack', value: 18, rarity: 'rare', maxLevel: 10, cost: 198, desc: '以毒淬掌，中者立倒。', type: 'external' },
  { realm: 6, name: '护体罡气', effect: 'defense', value: 13, rarity: 'rare', maxLevel: 10, cost: 200, desc: '不知从哪里学来的护体法门。', type: 'internal' },
  { realm: 7, name: '追风剑', effect: 'crit', value: 0.06, rarity: 'rare', maxLevel: 10, cost: 246, desc: '剑势追风，一击致命。', type: 'weapon' },
  { realm: 7, name: '龙虎功', effect: 'hp', value: 85, rarity: 'rare', maxLevel: 10, cost: 250, desc: '少林俗家弟子偷学的法门。', type: 'internal' },
  { realm: 7, name: '无形掌', effect: 'pierce', value: 0.07, rarity: 'rare', maxLevel: 10, cost: 252, desc: '掌风无形，隔空伤人。', type: 'external' },
  { realm: 8, name: '天罡剑气', effect: 'attack', value: 20, rarity: 'rare', maxLevel: 10, cost: 258, desc: '剑气离体，隔空斩敌。', type: 'secret' },
  { realm: 8, name: '霸体功', effect: 'defense', value: 16, rarity: 'rare', maxLevel: 10, cost: 260, desc: '站着不动，任你打。', type: 'internal' },
  { realm: 8, name: '千里独行', effect: 'dodge', value: 0.08, rarity: 'rare', maxLevel: 10, cost: 262, desc: '独行千里，不惹是非。', type: 'light_skill' },
  { realm: 9, name: '无名绝学', effect: 'attack', value: 22, rarity: 'epic', maxLevel: 10, cost: 268, desc: '无名的武功，无名的威力。', type: 'secret' },
  { realm: 9, name: '天罡真气', effect: 'qi_rate', value: 0.1, rarity: 'epic', maxLevel: 10, cost: 270, desc: '天罡境才修得成的真气。', type: 'internal' },
  { realm: 9, name: '不灭之身', effect: 'hp', value: 100, rarity: 'epic', maxLevel: 10, cost: 272, desc: '传闻中打不死的体魄。', type: 'internal' },
  { realm: 9, name: '破军式', effect: 'pierce', value: 0.11, rarity: 'epic', maxLevel: 10, cost: 274, desc: '一技破万法，专破护体真气。', type: 'weapon' },
  { realm: 10, name: '武林绝学·残卷', effect: 'attack', value: 23, rarity: 'epic', maxLevel: 10, cost: 276, desc: '前朝遗留下来的残缺绝学。', type: 'secret' },
  { realm: 10, name: '无极心法', effect: 'exp_rate', value: 0.11, rarity: 'epic', maxLevel: 10, cost: 278, desc: '修一分，得三分。', type: 'internal' },
  { realm: 10, name: '游神身法', effect: 'dodge', value: 0.1, rarity: 'epic', maxLevel: 10, cost: 280, desc: '神游太虚，身在何处连自己都说不清。', type: 'light_skill' },
  { realm: 10, name: '裂石掌', effect: 'attack', value: 24, rarity: 'epic', maxLevel: 10, cost: 282, desc: '一掌碎石，掌风裂地。', type: 'external' },
  { realm: 11, name: '归元真解', effect: 'hp', value: 110, rarity: 'epic', maxLevel: 10, cost: 284, desc: '真气归元返璞，返老还童。', type: 'internal' },
  { realm: 11, name: '剑心通明诀', effect: 'crit', value: 0.09, rarity: 'epic', maxLevel: 10, cost: 286, desc: '心即是剑，剑即是心。', type: 'internal' },
  { realm: 11, name: '罡气护体', effect: 'defense', value: 18, rarity: 'epic', maxLevel: 10, cost: 288, desc: '罡气成甲，刀枪不入。', type: 'internal' },
  { realm: 11, name: '追魂夺魄掌', effect: 'attack', value: 25, rarity: 'epic', maxLevel: 10, cost: 290, desc: '一掌追魂，隔空夺魄。', type: 'external' },
  { realm: 12, name: '天罡剑气诀', effect: 'pierce', value: 0.13, rarity: 'epic', maxLevel: 10, cost: 292, desc: '天罡剑气，可破一切护体真气。', type: 'secret' },
  { realm: 12, name: '玄天真解', effect: 'qi_rate', value: 0.13, rarity: 'epic', maxLevel: 10, cost: 294, desc: '玄天真气，修养无双。', type: 'internal' },
  { realm: 12, name: '缩地成寸', effect: 'dodge', value: 0.12, rarity: 'epic', maxLevel: 10, cost: 296, desc: '一步千里，缩地成寸。', type: 'light_skill' },
  { realm: 12, name: '开山一击', effect: 'attack', value: 26, rarity: 'epic', maxLevel: 10, cost: 298, desc: '一击开山，天崩地裂。', type: 'weapon' },
  { realm: 13, name: '归元合一', effect: 'hp', value: 130, rarity: 'legend', maxLevel: 10, cost: 380, desc: '真气与气血合一，返璞归真。', type: 'internal' },
  { realm: 13, name: '万剑归宗', effect: 'attack', value: 27, rarity: 'legend', maxLevel: 10, cost: 382, desc: '万剑归宗，一式破万式。', type: 'secret' },
  { realm: 13, name: '踏雪无痕·极', effect: 'dodge', value: 0.14, rarity: 'legend', maxLevel: 10, cost: 384, desc: '踏雪无痕，登峰造极。', type: 'light_skill' },
  { realm: 13, name: '天罡护体', effect: 'defense', value: 20, rarity: 'legend', maxLevel: 10, cost: 386, desc: '天罡境真气成铠，世间少有能破者。', type: 'internal' },
  { realm: 14, name: '仙人之武', effect: 'attack', value: 29, rarity: 'legend', maxLevel: 10, cost: 390, desc: '仙人之武，非人间所学。', type: 'secret' },
  { realm: 14, name: '混沌真气', effect: 'qi_rate', value: 0.15, rarity: 'legend', maxLevel: 10, cost: 392, desc: '混沌初开，真气归一。', type: 'internal' },
  { realm: 14, name: '不死之身', effect: 'hp', value: 150, rarity: 'legend', maxLevel: 10, cost: 394, desc: '传说中的不死之躯。', type: 'internal' },
  { realm: 14, name: '破界一击', effect: 'pierce', value: 0.16, rarity: 'legend', maxLevel: 10, cost: 396, desc: '一击破界，捅破天穹。', type: 'weapon' },
];

/** 把扩充种子转成武学定义 */
function toSkill(
  seed: ExpandSeed,
  sect: string | undefined,
  id: string,
  name: string
): SkillDef {
  return {
    id,
    name,
    description: seed.desc,
    sect,
    type: seed.type,
    effectType: seed.effect,
    rarity: seed.rarity,
    realmRequired: seed.realm,
    maxLevel: seed.maxLevel,
    levelCost: seed.cost,
    effectValue: seed.value,
    levels: levelTable(seed.value, seed.maxLevel, seed.effect),
  };
}

/** 门派的扩充武学 id */
export function expansionIds(sectId: string): string[] {
  const seeds = FACTION_EXPANSIONS[sectId] ?? [];
  return seeds.map((s, i) => `skill_${sectId.replace(/^sect_/, '')}_ex${i + 1}`);
}

/** 门派的扩充武学 id → 名称 */
export function expansionName(sectId: string, index: number): string {
  return FACTION_EXPANSIONS[sectId]?.[index]?.name ?? '';
}

/** 散功 id */
export function wanderId(index: number): string {
  return `skill_wander_${index + 1}`;
}

/** 全部扩充武学定义 */
export const EXPANSION_SKILL_DEFS: SkillDef[] = [
  // 门派扩充
  ...Object.entries(FACTION_EXPANSIONS).flatMap(([sectId, seeds]) =>
    seeds.map((seed, i) =>
      toSkill(seed, sectId, expansionIds(sectId)[i], seed.name)
    )
  ),
  // 江湖散功
  ...WANDERING_SEEDS.map((seed, i) => toSkill(seed, undefined, wanderId(i), seed.name)),
];

/** 全部武学定义：基础 106 + 扩充 */
export const ALL_SKILL_DEFS: SkillDef[] = [...SKILL_DEFS, ...EXPANSION_SKILL_DEFS];
