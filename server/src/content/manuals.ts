import { ManualDef, SkillDef } from './types';

/**
 * 秘籍与武学 1:1 生成
 *
 * 每门武学对应一本秘籍（学会秘籍才能修炼对应武学）。
 * 另有 2 本组合秘籍，包含多门武学。
 */

/** 稳定 id 生成：man_<skill名>_<hash> */
export function stableId(skillId: string, index: number): string {
  let hash = 0;
  const s = `${skillId}#${index}`;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  // 索引参与哈希后仍可能与高位碰撞，这里再混入一次索引的独立盐，
  // 保证不同 index 一定得到不同 id（截断到 6 位 base36 后仍可区分）
  const salt = (index * 2654435761) >>> 0;
  const mixed = (hash ^ salt) >>> 0;
  return `man_${skillId.replace(/^skill_/, '')}_${mixed.toString(36).slice(0, 6)}_${index}`;
}

/** 秘籍价格按稀有度 */
const RARITY_PRICE: Record<string, { price: number; currency: 'copper' | 'silver' | 'gold' }> = {
  common: { price: 200, currency: 'copper' },
  fine: { price: 800, currency: 'copper' },
  rare: { price: 3, currency: 'silver' },
  epic: { price: 12, currency: 'silver' },
  legend: { price: 2, currency: 'gold' },
};

/**
 * 由武学定义生成秘籍列表
 */
export function buildManuals(skills: SkillDef[]): ManualDef[] {
  const manuals: ManualDef[] = [];

  for (const skill of skills) {
    const tier = RARITY_PRICE[skill.rarity] ?? RARITY_PRICE.fine;
    manuals.push({
      id: stableId(skill.id, 0),
      name: `${skill.name}秘籍`,
      description: `记载「${skill.name}」的秘籍。习得后方可修炼此门武学。`,
      skillId: skill.id,
      rarity: skill.rarity,
      realmRequired: skill.realmRequired,
      price: tier.price,
      priceCurrency: tier.currency,
    });
  }

  // 组合秘籍：包含多门武学
  const comboManuals: ManualDef[] = [
    {
      id: 'man_wanfa_zongyi',
      name: '万法宗义',
      description: '总览百家武学之源，包含多门内外家绝学。',
      skillId: 'skill_wudang_quan',
      skillIds: [
        'skill_taiji_jian',
        'skill_wudang_quan',
        'skill_shanwu_shugong',
        'skill_yunji_gong',
        'skill_luohan_fist',
        'skill_shaolin_gong',
        'skill_qinggong_jian',
      ],
      rarity: 'epic',
      realmRequired: 5,
      price: 20,
      priceCurrency: 'silver',
    },
    {
      id: 'man_jiuzhuan_dafa',
      name: '九转大法',
      description: '武林传说中的至高心法，修炼可直通天罡。',
      skillId: 'skill_nine_yang_gong',
      skillIds: [
        'skill_nine_yang_gong',
        'skill_xianglong_pal',
        'skill_beiming_gong',
        'skill_zhenwu_gong',
        'skill_bingbing_quan',
      ],
      rarity: 'legend',
      realmRequired: 9,
      price: 5,
      priceCurrency: 'gold',
    },
  ];

  return [...manuals, ...comboManuals];
}

/** 由武学 id 反查秘籍 id */
export function manualIdFor(skillId: string, manuals: ManualDef[]): string | undefined {
  return manuals.find((m) => m.skillId === skillId)?.id;
}
