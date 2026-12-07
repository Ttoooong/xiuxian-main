# 修仙养生录 → 《这就是江湖》化改造计划

## Context

当前项目 `修仙养生录` 是一个「健康数据（步数/睡眠/运动）→ 真气 → 境界突破」的修仙模拟器。后端 Express+TS/MySQL（33.6k 行，239 路由，~50 表），客户端 Flutter（39.8k 行，37 路由/33 页面）。

用户明确选择三项：
1. **改为纯放置武侠** — 健康数据内核降级为辅助玩法，主循环改为《这就是江湖》式：挂机得修为 → 修炼武学 → 闯副本 → 装备 → 战力/境界。
2. **做内容海** — 逐步对齐：20+ 门派、几百种武学、60 章主线、地图副本、奇遇事件、帮派经济。
3. **接入已有 620 张 AI 资产** — 现有 624 张 .jpeg（247MB）在 `lib/` 中 0 引用。

参照物《这就是江湖》：TapTap 7.7 / 64 万关注，20+ 门派、几百种武学、60 章剧情（每 10 章一门秘笈）、数十副本、6 档玉璧 + 90 元月卡、摆摊 + 萃华窟拍卖行、可自创门派自创武学。玩家自建《江湖小数据》Excel 有 41 个 sheet。

**目标产出**：一个内容可热更的放置武侠游戏内核 + 可持续扩充的内容生产流水线，并让已有的 620 张美术资产真正被使用。

---

## 已验证的关键约束（设计前提）

| 约束 | 事实 | 影响 |
|---|---|---|
| 无 ORM | `db.prepare().run/get/all` + `db.run/get/all(sql, params[])` | 仅位置占位符 `?`，params 为数组 |
| SQL 参数内联 | `pool.query()` 而非 `execute()`（为绕开 MySQL LIMIT 参数限制） | 严禁把用户输入拼进 SQL |
| DDL 真源 | `/workspace/server/migrations/001_schema.sql`（45 表，全 `CREATE TABLE IF NOT EXISTS`） | 新增表直接追加即可，零版本记账 |
| 迁移幂等 | `execSqlBatch` 吞 `already exists`/`Duplicate`/`Duplicate key name` | **只加表不改表**；ALTER 必须走 version 14+ |
| 播种陷阱 | `initBaseData()` 是 seed-once（`count===0` 才插，`ON DUPLICATE KEY UPDATE id=id`） | 改 TS 数组不生效；内容包必须自建 upsert-by-id 策略 |
| MySQL 数值 | 数值列返回 string | 需 `typeof v === 'string' ? parseFloat(v) : v` |
| `pool.query` 批处理 | `withTransaction` 的 tx 只有 run/get/all | 批量 upsert 需分批（50 行/批） |
| 既有表 | `skills`/`user_skills.level`/`artifacts`/`sects`/`user_cultivation` 已存在 | 新武学另起 `game_skills`，**不污染既有 `skills` 表**（既有测试可能断言其行数） |
| i18n | 服务端 `req.locale` 已挂，但 service 未接 locale，游戏文案全硬编码中文 | 内容表预留 `name_en`/`description_en` 可空列 |
| 客户端 i18n | 手写 Map，zh/en 各 587 条，key 须 1:1 | 新增 key 两文件同步；建议加 CI 对齐检查 |
| 路由冲突 | 既有 `/sect`（玩家自建宗门）、`/skill`（功法）已占用 | 新路由用 `/faction`（门派）、`/martial`（武学） |
| **pubspec 缺陷** | 声明了 `assets/images/realms/`、`backgrounds/`、`assets/videos/`，但**这三个目录不存在** | `flutter build` 当前即会失败 → 必须先修 |
| 资产结构 | `assets/images/<category>/<entity_pinyin>/<NN_variant>.jpeg`，每实体 20 变体 | 仅 31 个实体（5 pills/6 artifacts/8 herbs/6 pets/6 skills） |

---

## 核心设计决策

### A. 内容数据模型 → 专用表 + 稳定内容 ID + 每次启动幂等 upsert

不用 `content_items` 万能表 + JSON payload。理由：既有表已是专用表风格；无 ORM 下 JSON 需手写反序列化收益低；内容海场景按 type 过滤无法走索引。

**新增 11 张表**（全部追加到 `001_schema.sql`）：

- `content_pack_versions` — 内容包版本标记（`pack`+`version` 唯一），驱动增量同步
- `game_sects` — 门派模板（20+），含 `faction_type`/`base_attack`/`base_defense`/`base_qi_rate`/`required_realm`/`skill_ids JSON`/`emblem`
- `game_skills` — 武学（含秘籍本体），含 `type`/`effect_type`/`effect_value`/`level_cost`/`max_level`/`required_sect`/`rarity`/`icon_path`/`skill_json JSON`（数值表）
- `game_manuals` — 秘籍（可学习/可升级的武学），`skill_id`→`game_skills.id`，含 `drop_from`
- `game_maps` — 地图，含 `background`
- `game_dungeons` — 副本，含 `map_id`/`recommended_power`/`base_*_reward`/`duration_seconds`/`max_daily_runs`/`drop_json`/`monster_json`
- `game_chapters` — 主线章节（60 章），`chapter_no` 唯一
- `game_stories` — 剧情节点树，`chapter_id`+`node_no` 唯一，`content MEDIUMTEXT`/`options_json`
- `game_encounters` — 奇遇事件，`condition_json`/`weight`/`options_json`/`reward_json`
- `user_idle_state` — 挂机状态（修为/战力/攻防/每分钟修为/当前地图/当前副本/挂机起点/上次结算）
- `user_dungeon_runs` — 每日副本次数（`user_id`+`dungeon_id`+`run_date` 唯一）
- `user_story_progress` — 剧情进度（`user_id`+`chapter_id`+`node_id` 唯一）

**i18n**：表内存中文 `name`/`description`，预留 `name_en`/`description_en` 可空列，API 按 `Accept-Language` 选择，缺失回退中文。

**播种策略（绕开 seed-once 陷阱）**：独立于 `initBaseData()`，新建 `ContentSeeder`：
1. 内容源是 **TypeScript 数据文件**（`server/content/*.ts`），类型化、可写循环/组合生成
2. `server/scripts/build-content.ts` 生成 → `server/content/dist/*.json`
3. 启动时 `ContentSeeder.sync(pack, version, items)`：
   - 按稳定 ID **upsert**（`ON DUPLICATE KEY UPDATE name=VALUES(name), ...` — 注意**不是** `id=id`，后者不更新内容）
   - 对比 `content_pack_versions.version`，删除不在新版本中的废弃行
   - 版本不变则跳过（避免每次启动全量写库）

### B. 放置结算引擎 → compute-on-read 增量法（不新增 cron）

与既有 health sync 的 differential 思路一致。理由：现有 `app.ts` 已有 12 个 cron，再加每分钟 cron 在多实例下会重复结算；compute-on-read 天然幂等、服务重启不丢进度。

```
settle(userId):
  last = last_settled_at ?? created_at
  minutes = min(Δseconds/60, offline_hours_capped(12h))
  rate = qi_rate × (1 + Σ武学qi_rate加成) × 副本加成 × VIP加成
  cultivation_exp += minutes × rate
  if current_dungeon && pending_dungeon_ends_at <= now: 结算副本通关
  power = 派生重算(境界 + user_skills.level + 装备 + 宠物 + 秘籍)
  UPDATE last_settled_at = now
```

**关键**：
- 修为 `cultivation_exp` 与既有 `user_cultivation.current_qi`（真气）是两种资源，分开存；真气保留给旧健康玩法
- 战力/攻防是**派生值**，必须重算不可累加，否则 buff 叠加失控
- **必须在 `withTransaction` 内对 `user_idle_state` 行加锁**（`SELECT ... FOR UPDATE`），或乐观锁 `UPDATE ... WHERE last_settled_at = ?` 检查影响行数 —— 这是放置游戏最致命的数值 bug
- 修炼武学消耗修为提升既有 `user_skills.level`（列已存在），上限受 `game_skills.max_level` 约束

### C. 资产接入 → 新建 `ContentImage` 组件 + `icon_path` 字段

`AppImage` 是网络专用（`CachedNetworkImage`），不能复用。新建 `app/lib/core/widgets/content_image.dart`，用 `Image.asset` + `errorBuilder` 静默回退到现有 CustomPainter 图标。

**路径映射**：内容包生成器按「资产目录名 + 变体序号」写入 `game_skills.icon_path` 等字段。目录不存在 → `errorBuilder` → 回退 `SkillIconWidget`/`PillIconWidget`/`ItemIconWidget`。**天然支持「先有内容后补图」**。

**APK 体积必须先解决**（否则 Phase 2 无法分发）：247MB 超 Google Play 100MB 限制。方案：
- Phase 0 生成缩略图（WebP 256×256，~15KB/张，624 张 ≈ 9MB）作为主包资源
- 原图走 CDN 下载 + 本地缓存
- 若坚持本地全量则必须用 AAB + Play Asset Delivery

### D. 客户端页面

新增 feature 均遵循现有约定：`features/<f>/{data/services/,presentation/{bloc,pages/,widgets/}}`，无 `domain/` 层；`abstract class ... extends Equatable` 的 event/state；`registerLazySingleton` for service / `registerFactory` for bloc；`context.push('/path')` 导航。

| 路由 | 页面 | Bloc | 复用视觉组件 |
|---|---|---|---|
| `/jianghu` | 江湖主页（挂机收益条 + 属性面板） | `JianghuBloc` | `RealmEmblemWidget` |
| `/faction` | 门派列表（20+） | `FactionBloc` | `RealmEmblemWidget(tier)` |
| `/martial` | 武学总览 + 升级 | `MartialBloc` | `SkillIconWidget(category, level)` |
| `/manual` | 秘籍图鉴 | `ManualBloc` | `ContentImage` |
| `/map` | 地图列表 | `MapBloc` | `ContentImage` |
| `/dungeon/:dungeonId` | 副本详情 | `DungeonBloc` | `ItemIconWidget` |
| `/story` | 主线剧情（60 章节点式） | `StoryBloc` | `ItemIconWidget` |
| `/encounter` | 奇遇弹窗 | `EncounterBloc` | `EmptyView` |
| `/guild` | 帮派市集 | `GuildBloc` | `EmptyView` |

首页入口：`home_page.dart` 的 `_buildQuickActions` 追加一行 3 个 `_buildActionButton(icon, t('xxx.title'), color, () => context.push('/xxx'))`。

### E. 放置式主循环（对标《这就是江湖》）

```
挂机(离线结算修为) → 修炼武学(耗修为升 user_skills.level) → 闯副本(挂机通关,掉落秘籍/装备)
   → 装备/秘籍加成 → 战力(派生) → 境界突破(复用既有 realm.service) → 解锁新地图/门派
```

主线：60 章节点树，章节门槛挂 `required_realm`，通关给秘籍/门派凭证。
奇遇：按 `condition_json`（realm/map/概率）权重抽取，弹窗 + 选项 + 奖励。
门派：`game_sects` 模板 + 玩家加入 → 解锁该门派专属武学（`game_skills.required_sect`）。
帮派经济：复用既有 `orders`/货币体系，做玩家间摆摊 + 拍卖（萃华窟）。

---

## 分阶段实施

### Phase 0 — 地基（必须先做，否则后续全是返工）
1. **修 pubspec 缺陷**：补 `assets/images/realms/.gitkeep`、`backgrounds/.gitkeep`、`assets/videos/.gitkeep`（当前 `flutter build` 即失败）
2. 内容源骨架 `server/content/{sects,skills,manuals,maps,dungeons,chapters,stories,encounters}.ts`
3. 生成器 `server/scripts/build-content.ts` → `server/content/dist/*.json`
4. `server/migrations/001_schema.sql` 追加 11 张表 DDL
5. `src/models/content.repository.ts`（upsert-by-id 批量 50/批 + deleteNotIn）+ `src/services/content.seeder.ts`
6. 挂机启动同步：`app.ts` 中 `initBaseData()` 之后调用 `contentSeeder.syncAll()`
7. 资产缩略图生成脚本 + `app/assets/images/asset_manifest.json`（31 实体 × 20 变体路径映射）

### Phase 1 — 挂机核心（可玩）
- `src/models/idle.repository.ts`、`src/services/idle.service.ts`、`src/services/power.service.ts`
- `src/controllers/idle.controller.ts`、`src/routes/idle.routes.ts`（注册到 `src/routes/index.ts` + endpoints map）
- Flutter：`/jianghu` 主页 + `JianghuBloc` + `IdleApiService` + DI 注册 + 路由
- **产出可玩闭环**：挂机得修为 → 花修为升 `user_skills.level` → 战力上涨

### Phase 2 — 武学内容海
- 内容包扩到 200+ 武学（生成器批量产出，非手写）
- 秘籍系统 + 掉落
- `ContentImage` + `icon_path` 接入（pills/artifacts/skills 目录映射）
- `/martial`、`/manual` 页

### Phase 3 — 副本与地图
- `game_maps`/`game_dungeons`/`user_dungeon_runs`
- `/map`、`/dungeon/:id`，挂机自动通关结算

### Phase 4 — 剧情与奇遇
- 60 章 `game_chapters` + `game_stories` 节点树
- `game_encounters` 权重抽取
- `/story`（节点式阅读器 + 选项）、奇遇弹窗

### Phase 5 — 门派与帮派经济
- 20+ `game_sects`（各带 5-8 专属武学）
- `/faction` 页 + 加入/拜师
- 摆摊 + 拍卖行（复用既有 `orders`/货币）

### Phase 6 — 内容海工业化（持续）
- 生成器模板化：门派 × 武学 × 副本 组合展开，人工只写「风味」部分
- LLM 辅助起草 → 人工审校 → JSON 落地

---

## 关键文件清单

**服务端（新增）**
- `server/migrations/001_schema.sql` — 追加 11 张表
- `server/content/*.ts` — 内容源数据（类型化）
- `server/scripts/build-content.ts` — 生成器
- `server/src/models/content.repository.ts`、`idle.repository.ts`
- `server/src/services/content.seeder.ts`、`idle.service.ts`、`power.service.ts`
- `server/src/controllers/content.controller.ts`、`idle.controller.ts`
- `server/src/routes/content.routes.ts`、`idle.routes.ts`

**服务端（修改）**
- `server/src/routes/index.ts` — 注册新路由 + endpoints map
- `server/src/app.ts` — 挂 `contentSeeder.syncAll()`
- `server/src/validators/index.ts` — 新增 Joi schema
- `server/package.json` — `build:content` script

**客户端（新增）**
- `app/lib/core/widgets/content_image.dart`
- `app/lib/features/{jianghu,faction,martial,manual,map,dungeon,story,encounter,guild}/...`

**客户端（修改）**
- `app/lib/core/di/injection.dart` — 新模块注册
- `app/lib/core/router/app_router.dart` — 新路由
- `app/lib/l10n/strings_zh.dart` / `strings_en.dart` — 新增 key（两表同步）
- `app/lib/features/home/presentation/pages/home_page.dart` — 快捷入口
- `app/pubspec.yaml` — 补缺失目录声明 + 缩略图资源

---

## 风险与对策

1. **并发双倍结算**（放置游戏最致命）→ 事务内 `SELECT ... FOR UPDATE` 或乐观锁校验影响行数
2. **播种失效**（seed-once 陷阱）→ 自建 upsert-by-id + 版本差集删除，绝不复用 `initBaseData` 模式
3. **只加表不改表** → `001_schema.sql` 的 `CREATE TABLE IF NOT EXISTS` 零成本幂等；任何 ALTER 走 version 14+ 迁移
4. **APK 247MB 超限** → Phase 0 先出缩略图 + CDN 方案，否则 Phase 2 无法分发
5. **pubspec 目录缺失导致构建失败** → Phase 0 第一件事
6. **SQL 注入** → `pool.query` 参数内联；内容 ID 生成器保证 `[a-z0-9_-]` 白名单，服务端入库前正则过滤
7. **i18n key 不对齐** → CI 加 zh/en key 集合对比检查（与 `server_ci.yml` 并列）
8. **BIGINT 精度** → `cultivation_exp` 用 `BIGINT` 会超 JS 安全整数，改用 `DECIMAL` 或服务端做字符串运算
9. **既有测试破坏** → 不往既有 `skills` 表塞数据；新表独立命名 `game_*`
10. **路由冲突** → 新路由避开 `/sect`、`/skill`

---

## 验证方式

**服务端**
```bash
cd /workspace/server
npm run build:content          # 生成内容 JSON
npx tsc --noEmit              # 类型检查（CI 同款）
npx jest --coverage           # 现有 56 个测试文件必须全绿
docker compose up -d mysql    # 起 MySQL
npm run dev                   # 启动，验证：
  - 启动日志出现内容包同步成功 + 内容条数
  - GET /api/v1/content/skills 返回 200+ 条
  - GET /api/v1/idle/status 首次与二次调用修为增量正确（间隔 60s → 修为 ≈ qi_rate）
  - 并发压测：10 个并发 GET /idle/status，总修为 ≈ 单次 × 10（验证无重复结算）
```

**客户端**
```bash
cd /workspace/app
flutter analyze                 # 0 error
flutter test                    # 29 单测 + 4 集成测试
flutter build apk --release     # 验证 assets 声明已修复
```
- 真机走查：`/jianghu` 挂机条实时增长、离线 1 小时回来见离线收益（上限 12h）、`/martial` 升武学后战力上涨、`/map`→`/dungeon` 挂机通关掉落、`/story` 章节节点可推进
- 验证 `ContentImage` 缺失图回退到 CustomPainter 图标（不白屏）
- 验证英文 locale 下新页面无中文渗漏

**内容体量验收**
```bash
mysql> SELECT COUNT(*) FROM game_skills;    -- Phase 2 后 ≥ 200
mysql> SELECT COUNT(*) FROM game_sects;     -- Phase 5 后 ≥ 20
mysql> SELECT COUNT(*) FROM game_chapters;  -- Phase 4 后 = 60
```
