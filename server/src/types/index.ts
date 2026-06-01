// 用户状态枚举
export enum UserStatus {
  ACTIVE = 1,
  INACTIVE = 0,
  BANNED = -1,
}

// 境界等级枚举
export enum RealmLevel {
  MORTAL = 0,           // 凡人
  LIANQI_1 = 1,         // 练气一层
  LIANQI_2 = 2,         // 练气二层
  LIANQI_3 = 3,         // 练气三层
  LIANQI_4 = 4,         // 练气四层
  LIANQI_5 = 5,         // 练气五层
  LIANQI_6 = 6,         // 练气六层
  ZHUJI_EARLY = 7,      // 筑基初期
  ZHUJI_MID = 8,        // 筑基中期
  ZHUJI_LATE = 9,       // 筑基后期
  JINDAN_EARLY = 10,    // 金丹初期
  JINDAN_MID = 11,      // 金丹中期
  JINDAN_LATE = 12,     // 金丹后期
  YUANYING_EARLY = 13,  // 元婴初期
  YUANYING_MID = 14,    // 元婴中期
  YUANYING_LATE = 15,   // 元婴后期
  LIANXU_EARLY = 16,    // 炼虚初期
  LIANXU_MID = 17,      // 炼虚中期
  LIANXU_LATE = 18,     // 炼虚后期
  HETI = 19,            // 合体
  DUJIE = 20,           // 渡劫
  DACHENG = 21,         // 大乘
  SHENGREN = 22,        // 圣人
  SHEN = 23,            // 神
  XIAN = 24,            // 仙
}

// 境界名称映射
export const REALM_NAMES: Record<number, string> = {
  [RealmLevel.MORTAL]: '凡人',
  [RealmLevel.LIANQI_1]: '练气一层',
  [RealmLevel.LIANQI_2]: '练气二层',
  [RealmLevel.LIANQI_3]: '练气三层',
  [RealmLevel.LIANQI_4]: '练气四层',
  [RealmLevel.LIANQI_5]: '练气五层',
  [RealmLevel.LIANQI_6]: '练气六层',
  [RealmLevel.ZHUJI_EARLY]: '筑基初期',
  [RealmLevel.ZHUJI_MID]: '筑基中期',
  [RealmLevel.ZHUJI_LATE]: '筑基后期',
  [RealmLevel.JINDAN_EARLY]: '金丹初期',
  [RealmLevel.JINDAN_MID]: '金丹中期',
  [RealmLevel.JINDAN_LATE]: '金丹后期',
  [RealmLevel.YUANYING_EARLY]: '元婴初期',
  [RealmLevel.YUANYING_MID]: '元婴中期',
  [RealmLevel.YUANYING_LATE]: '元婴后期',
  [RealmLevel.LIANXU_EARLY]: '炼虚初期',
  [RealmLevel.LIANXU_MID]: '炼虚中期',
  [RealmLevel.LIANXU_LATE]: '炼虚后期',
  [RealmLevel.HETI]: '合体',
  [RealmLevel.DUJIE]: '渡劫',
  [RealmLevel.DACHENG]: '大乘',
  [RealmLevel.SHENGREN]: '圣人',
  [RealmLevel.SHEN]: '神',
  [RealmLevel.XIAN]: '仙',
};

// 突破任务状态
export enum BreakthroughStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

// 排行榜类型
export enum LeaderboardType {
  XIAN = 'xian',           // 仙榜（境界+真气）
  DAILY = 'daily',         // 日行榜
  WEEKLY = 'weekly',       // 周修榜
  MONTHLY = 'monthly',     // 月道榜
  SECT = 'sect',           // 宗门榜
}

// 宗门等级
export enum SectLevel {
  LEVEL_1 = 1,
  LEVEL_2 = 2,
  LEVEL_3 = 3,
  LEVEL_4 = 4,
  LEVEL_5 = 5,
}

// 宗门配置
export const SECT_CONFIG: Record<number, { maxMembers: number; requiredQi: number; bonus: number }> = {
  [SectLevel.LEVEL_1]: { maxMembers: 50, requiredQi: 1000000, bonus: 0 },
  [SectLevel.LEVEL_2]: { maxMembers: 100, requiredQi: 5000000, bonus: 0.05 },
  [SectLevel.LEVEL_3]: { maxMembers: 200, requiredQi: 20000000, bonus: 0.10 },
  [SectLevel.LEVEL_4]: { maxMembers: 500, requiredQi: 100000000, bonus: 0.15 },
  [SectLevel.LEVEL_5]: { maxMembers: 1000, requiredQi: 500000000, bonus: 0.20 },
};
