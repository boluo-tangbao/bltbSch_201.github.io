# 数据模型与校验规范

2026-12-01 首次建档。**权威定义在代码里**：榜单数据的校验规则以 `rank/scripts/validate-data.mjs` 为准，活动数据以 `scripts/verify-activities.mjs` 为准；本文件是索引与生命周期说明，两者不一致时以校验脚本为准并修订本文件。字段填写示例见 [城市归档填写指南](../city-data.md)。

## 数据清单

| 文件 | 内容 | 谁写 | 谁读 |
| --- | --- | --- | --- |
| `rank/src/data/places.json` | 逛店地点（按城市分组） | 作者／Agent 手改 | 榜单、地图、导出、组装脚本 |
| `rank/src/data/shop-directories.json` | 地点 ID → 商圈店单 | 作者／Agent 按研究流程维护 | 详情页、计数、待核清单 |
| `rank/src/data/updates.json` | 新增／调档／调序／内容更新记录 | CI 自动补记调序 + 手记原因 | 更新页 |
| `rank/src/data/site.json` | 标题、署名、评价标准、档位说明、`cityColors`、`recentDays` | 作者 | 全站 |
| `rank/src/data/bilibili-videos.json`、`mall-hours.json`、`community.json` | B 站章节目录、商场营业时间、社区配置 | 作者 | 播放器／详情／QA |
| `rank/src/data/media-previews.json`、`original-links.json`、`trip-nearby.json`、`portrait-previews.json` | **生成物**：预览索引、原件固定版本入口、周边数据 | `rank/scripts/` 构建时生成 | 展示层（不手改、可有仓库副本以便云端构建） |
| `content/activities/<日期：名称>/event.json` | 每场活动唯一元数据 | Agent／作者（`补齐活动配置.cmd` 可辅助） | `prepare-activities.mjs` → manifest |
| `content/personal-snapshots/records.json` | 「此刻的我」记录 | 作者 | 首页组装 |
| `data/video-copies.json`、`data/guangzhou-source-hashes.json` | 视频网页副本与素材哈希台账 | 压缩脚本维护 | 验收与素材核对 |
| `data/rank-visit-archive.json` | 访问实测快照、历史总览、模拟档案、免费版手动读数和同步历史 | 作者／Agent、统计汇总脚本 | `rank/scripts/validate-data.mjs`、统计汇总脚本 |
| `rank/visit-handoff.json`、`rank/public/visits.json` | 封存交接配置与公开的统计汇总（累计打开、近 7 天访客、近 7 天浏览） | 作者确认交接、统计汇总脚本生成快照 | 统计汇总脚本、页脚仅读公开汇总 |

访问档案中的 `historicalOverview` 保存旧快照时间、Umami 查询区间及同域与首页的实测汇总。`combinedPageViews` 用旧快照加快照后浏览量，同域包含首页，其余路径用差值计算。`pageViewBreakdown` 按相对路径保存旧浏览量、依据、快照后实测和接续值。旧依据为 `measured` 或 `estimated`，缺少旧分配时旧值、依据和接续值为 `null`。无法逐路径归属的旧量保留在 `unallocatedLegacyViews`。原始历史推算保存在 `historicalSimulation`，其中 `visitorBreakdowns` 记录旧模型的估算截至日、基数和各维度分布。

免费版 `manualUmamiReports` 可分别填 `recentVisitors`、`recentViews` 和 `postHandoffOpens`。记录含非负整数 `count`、有依据的 `source`，以及带 `+08:00` 的 `startAt` 和 `endAt`。访客与浏览必须来自仪表盘同一次连续七天选择，起止不一致时浏览量不进入公开汇总；首页打开区间起点为封存交接时刻。待取得读数的记录保留 `null`。

## places.json 核心字段

顶层为 `{ "城市": [地点对象] }`，地点内不写 `city`（已按城市分组）。

- 必填：`id`（小写字母数字连字符、全站唯一、发布后不改）、`name`（≤160 字）、`tier`（`hang/top/above/npc/bad` 五档）、`order`（有限数字；`rankWithinTier` 开启时同档公开条目不得重复）、`summary`（≤600 字，卡片短评）、`details`（字符串可空，长文与优缺点）、`tags`（文字数组）、`published`（布尔）、`updatedAt`（真实 YYYY-MM-DD）。
- 可空／可选：`visitedAt`（年月或年月日，可 null）、`location`（文字地址、或 `{lat,lng,coordinateSystem:"wgs84",address}` 对象，纬度限 ±85.05）、`cover`（`images/places/` 下相对路径或 null）＋ `coverPosition`、`gallery`（对象数组：`src` 必须位于 `images/places/`，图片任意常见格式、视频仅 MP4，`type`、`alt` 必填，`group`、`poster`、`sourceName` 可选）、`aliases`（去首尾空格、≤160 字、不重复）、`changeNotice`（改版提醒：`title`/`summary` 必填，`ratingNote` 可选）、`visitNotes`、`nearbyVisits`（`name/address/note` 必填、`theme` 限三值、`sourceUrl` 必须 HTTPS）。
- 已移除字段（出现即校验失败）：`city`、`pros`、`cons`、`coverAlt`、`isDemo`、`video`。

## shop-directories.json 核心规则

顶层为 `{ 地点ID: { area, checkedAt, notice?, shops: [] } }`。

- 每店必填 `name`（同商圈内不重复）与 `note`；可选 `aliases`、`floor`（未知省略）、`description`、`limited`（限时／快闪，`scope: "theme"` 时须经 `hostShop` 关联本商圈常设店）、`accounts`、`sources`。
- `status` 五值：`recent/listed/older/unverified/closed`；展示分档（当前营业／展开更多／停止营业历史／隐藏）按 [店铺一览固定维护规则](../shop-directory-rules.md) 执行。
- `sources` 必须有 `label`；有 `url` 时须为无凭据的 HTTPS，无 `url` 时须 `providedBy: "user"` 并给 `dateLabel`。
- `checkedAt` 为真实日期；增量维护只补缺口、沿用原核对日（AGENTS.md 2026-10-19）。

## updates.json 记录

数组，每条必填 `id`（唯一）、`date`、`type`（`added/tier-change/ranking-change/edited`）、`note`（原因）；`edited` 可带 `category`（`content/gallery/map`）。指向地点用 `placeId`（旧）或 `placeIds`/`changes`（批量，二选一；调档每处须给不同的合法 `fromTier/toTier`），目标必须存在且 `date ≤ place.updatedAt`。

## event.json（活动）

必填 `id`（稳定，改名不变）、`name`、`date`、`dateLabel`（模糊日期保留原文）、`topic`（acg/sports/art/travel/life/other 之一，每场一个主题）、`category`（可多类型归类的形式描述）。素材与元数据同目录混放；仅 B 站链接的活动必须有出处的 `previewImage`。命名与类型规则见 [活动记录维护](../activities.md)。

## 生命周期

1. **录入**：用户提供素材／结论 → 按对应流程（研究流程、活动补齐）写入 JSON，来源与日期一并登记。
2. **校验**：本地或 CI 跑 `npm run validate:data`（`rank/`）与 `node scripts/verify-activities.mjs`；失败信息含文件、ID、原因。
3. **生成**：构建时派生预览索引、店单摘要、路线目录；派生物不回写事实。
4. **发布**：`_site/` 只带公开条目（`published: true`）与审核后媒体；未提交／缺替代素材的原件保留站内副本避免断链。
5. **复核**：`npm run review:shops` 按中国时区生成待核清单（可重生成，不写唯一人工笔记）；闭店／迁址须有依据，按规则单列历史。
6. **退役**：条目不删除，改 `published`/`status` 并登记 `updates.json`，保持 ID 与旧链接可解析。

## 更新触发条件

- 新增／改名／删除任何字段、枚举值或路径约束 → 同一改动内更新 `validate-data.mjs`（或 `verify-activities.mjs`）与本文件。
- 新增一类数据文件（如新栏目） → 本文件「数据清单」加一行并写明读写方。
- 校验通过标准变化（长度上限、日期口径、ID 规则） → 本文件对应小节修订并在 CHANGELOG 记一笔。
