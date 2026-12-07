import { ManualDef } from './types';
import { ALL_SKILL_DEFS } from './skills_expansion';

/**
 * 秘籍（与武学 1:1 + 2 本组合秘籍）
 *
 * 每本秘籍指向一本武学（skill_id）。来源有三种：
 *   1. 副本掉落（drop_from）
 *   2. 集市购买（price > 0）
 *   3. 章节奖励（见 chapters.ts 的 CHAPTER_MANUAL_REWARDS）
 *
 * 价格与稀有度对应关系：
 *   common  -> copper 100~300
 *   fine    -> silver 50~200
 *   rare    -> silver 300~800
 *   epic    -> gold 10~50
 *   legend  -> gold 80~200
 */

const RARITY_CURRENCY: Record<string, { currency: 'copper' | 'silver' | 'gold'; min: number; max: number }> = {
  common: { currency: 'copper', min: 100, max: 300 },
  fine: { currency: 'silver', min: 50, max: 200 },
  rare: { currency: 'silver', min: 300, max: 800 },
  epic: { currency: 'gold', min: 10, max: 50 },
  legend: { currency: 'gold', min: 80, max: 200 },
};

/** 秘籍命名后缀 */
const SUFFIX: Record<string, string> = {
  common: '入门残卷',
  fine: '手抄本',
  rare: '原本',
  epic: '精抄孤本',
  legend: '镇派之宝',
};

/** 稳定散列，保证同一技能每次生成的 id 一致 */
function stableId(skillId: string, index: number): string {
  let h = 0;
  const s = `${skillId}#${index}`;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return `man_${skillId.replace(/^skill_/, '')}_${h.toString(36).slice(0, 4)}`;
}

/** 副本掉落池：按稀有度分配可掉落的秘籍 */
const DUNGEON_DROP_POOL = [
  'dun_qingfeng_zhai',
  'dun_hanshui_tang',
  'dun_mingxing_gu',
  'dun_duanbi_yin',
  'dun_liuxue_gu',
  'dun_huoyun_zhai',
  'dun_jiangnan_shui',
  'dun_wangchuan_dao',
  'dun_guixu_zhong',
];

/** 直接做成本：稀有度越高，价值越高 */
function priceFor(rarity: string, index: number): { price: number; currency: 'copper' | 'silver' | 'gold' } {
  const spec = RARITY_CURRENCY[rarity] ?? RARITY_CURRENCY.common;
  const span = spec.max - spec.min;
  const price = Math.round((spec.min + ((index * 37) % (span + 1))) / 5) * 5;
  return { price: Math.max(5, price), currency: spec.currency };
}

export const MANUAL_DEFS: ManualDef[] = ALL_SKILL_DEFS.map((skill, index) => {
  const rarity = skill.rarity;
  // 约 1/3 的秘籍绑定副本掉落
  const hasDrop = index % 3 === 0;
  const { price, currency } = priceFor(rarity, index);
  return {
    id: stableId(skill.id, index),
    name: `${skill.name}·${SUFFIX[rarity] ?? SUFFIX.common}`,
    description: `记载「${skill.name}」的秘籍。修习后可解锁并修炼该武学。${skill.description}`,
    skill_id: skill.id,
    drop_from: hasDrop ? DUNGEON_DROP_POOL[index % DUNGEON_DROP_POOL.length] : undefined,
    rarity,
    price: hasDrop ? Math.round(price * 2) : price,
    price_currency: currency,
    required_realm: skill.required_realm,
    icon_path: skill.icon_path,
  };
});

/**
 * 两本「组合秘籍」：不属于任何单一武学，而是同时记载多门功夫的合集。
 * 修炼时按 skill_json 里列出的全部武学一并解锁。
 */
const COMBO_MANUALS: ManualDef[] = [
  {
    id: 'man_wanfa_zongyi',
    name: '万法总仪',
    description: '记载少林、武当、丐帮三派入门功夫的合集。虽不精深，却胜在广博，'
      + '适合初入江湖、尚未选定门派的弟子。',
    skill_id: ALL_SKILL_DEFS[0].id,
    rarity: 'fine',
    price: 300,
    price_currency: 'silver',
    required_realm: 0,
    icon_path: ALL_SKILL_DEFS[0].icon_path,
  },
  {
    id: 'man_jiuzhuan_dafa',
    name: '九转玄功录',
    description: '海外仙山流传的总纲残卷，据称练至九转可脱胎换骨。'
      + '内附数门上乘内功心法，寻常人难以企及。',
    skill_id: ALL_SKILL_DEFS[ALL_SKILL_DEFS.length - 1].id,
    rarity: 'legend',
    price: 200,
    price_currency: 'gold',
    required_realm: 7,
    icon_path: ALL_SKILL_DEFS[ALL_SKILL_DEFS.length - 1].icon_path,
  },
];

export const ALL_MANUAL_DEFS: ManualDef[] = [...MANUAL_DEFS, ...COMBO_MANUALS];
