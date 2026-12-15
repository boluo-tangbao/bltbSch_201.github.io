# 长期开发原则

本文件是站点与榜单后续开发的最高指导约束。与 [AGENTS.md](../../AGENTS.md)（具体维护规则）冲突时，业务规则以 AGENTS.md 及其链接的分项文档为准，工程原则以本文件为准。每条原则都给出**可检查的落地方式**，不满足检查条件的改动不视为遵循。

分工：本文件单一负责**工程原则**与成果记录机制（载体分工、更新触发条件）；业务维护规则（媒体素材、活动记录、旅行手记、首页入口、店铺榜单与研究）只在 [AGENTS.md](../../AGENTS.md) 维护，此处不复写其摘要。

## 1. 业务深化（主线）

以真实读者／作者需求为出发点，拒绝无意义的功能堆砌。

- 新需求必须能回答：谁在什么场景下使用、解决什么问题、不做会怎样。写不出来的不做。
- 功能优先级以实际使用证据排序（作者日常维护流程、Umami／不蒜子数据、读者建议与 GitHub Issues），而非“看起来酷”。
- 每完成一个功能，在 [ROADMAP.md](ROADMAP.md) 更新状态，并在 [CHANGELOG.md](CHANGELOG.md) 登记；无对应需求记录的改动先补需求记录。

## 2. 数据治理（标准）

业务数据结构化、持久化、可校验、可追溯。

- 所有业务数据存放在被 Git 跟踪的 JSON 中（见 [DATA_SCHEMA.md](DATA_SCHEMA.md)），禁止把唯一事实写进可重生成的清单、临时脚本输出或页面文案。
- 字段规范与校验规则集中在 `rank/scripts/validate-data.mjs` 与 `scripts/verify-*.mjs`；新增字段必须同步新增校验，CI 的 `npm run validate:data` 是唯一验收口径。
- 地点、活动、店铺使用稳定 ID，改名不改 ID；来源、核对日期（`checkedAt`／`visitedAt`／`updatedAt`）与依据必须保留，可追溯到原始出处（`docs/research-sources.md`）。
- 待核数据与已确认数据必须分层展示，不得混入计数（店单三档规则见 `docs/shop-directory-rules.md`）。

## 3. 前端架构（规范）

解耦、抽象、分层，明确模块职责，避免重复逻辑与过度设计。

- 分层边界：数据层（`rank/src/data/*.json`、`content/**`）→ 生成层（`rank/scripts/`、`scripts/*.mjs`）→ 展示层（`rank/src/`、`assets/`、根目录 HTML）。展示层不直接读文件系统，生成层不含交互逻辑。
- 主站与榜单共用逻辑（统计入口、页面元信息、组装）放在 `scripts/` 与 `assets/js/`，不得在 rank 内复制一份。
- 重量级功能包一律走 `Deferred*.vue` 按需加载外壳（见 [ADR 0003](adr/0003-deferred-feature-loading.md)），首屏不请求未触发的功能模块。
- 抽象以复用为前提：出现第二处相同逻辑时才抽公共组件；只有一个调用方时不做预留式抽象。
- 模块职责与依赖关系记录在 [ARCHITECTURE.md](ARCHITECTURE.md)，新增模块或改变依赖方向时必须同步更新。

## 4. 性能治理（基准）

以量化指标评价优化效果，防止性能回退。

- 唯一性能口径：Lighthouse CI 移动／桌面冷加载各三次的中位数，环境和阈值见 [BENCHMARK.md](BENCHMARK.md) 与 `docs/lighthouse-ci.md`。主观感受、单次跑分不作为“优化成功”的依据。
- 任何可能影响首屏或传输量的改动（媒体、脚本拆分、第三方 SDK、字体）合入前后都要对照基线；超出回归阈值必须在 PR 中说明并更新基线记录。
- 优化收益必须给出可复现数字（如“首页静态依赖 JS 由 1086 KiB 降至 1010 KiB”），并写入 [CHANGELOG.md](CHANGELOG.md) 与相关 ADR。

## 5. 数据驱动（反馈）

基于真实用户行为与业务指标发现问题、制定决策、实施迭代并验证效果。

- 事件必须先在 [METRICS.md](METRICS.md) 的事件字典登记（名称、触发时机、允许字段），再在 `assets/js/analytics.js` 白名单实现上报；未登记不上报，不携带任何用户文本、坐标或路线内容。
- 指标口径固定并写进 METRICS.md：Pageview、公开地点浏览、计次口径（不蒜子不去重）等，禁止同一指标多种算法。
- 迭代闭环：发现问题 → 提出改动 → 上线 → 用指标对比验证 → 在 ROADMAP 记录结论。验证不了的改动不算数据驱动。
- 当前 Umami 事件白名单仅含 `rank_home_open`（榜单首页完整打开／刷新）；页面级 Pageview 仍是主要业务信号，不得虚构“转化率”“留存”等结论。

## 6. 工程质量（保障）

自动化测试、CI/CD、异常处理与文档维护贯穿开发全过程。

- 每次推送 `main` 必经：单元测试（`npm test`）→ 数据校验 → 类型检查 → 构建 → 发布验收（`verify-published-site`、`verify-analytics`、`npm run test:acceptance`）→ Pages 部署 → 部署后 Lighthouse 审计。任一失败即停止发布，线上保留旧版本。
- 行为变更必须补对应测试：数据规则进 `validate:data`，交互进 Playwright（`rank/tests/`、acceptance），验收断言优先“可复现的客观条件”（如首屏不请求功能包）。
- 异常处理以用户可恢复为准：模块加载失败提供刷新入口、高清图失败回退缩略图、导出失败给出原因（现状见 README「排错与回退」）。
- 文档随代码更新：改了数据字段更新 DATA_SCHEMA，改了流水线更新 ARCHITECTURE，做了非平凡技术选型写 ADR。历史验收过程记录不留存多份，Git 历史即归档（见 AGENTS.md 精简归档规则）。

## 7. 成本控制（约束）

保持 GitHub Pages 静态部署架构，无明确业务需求不引入自建后端、服务器及额外基础设施。

- 允许：GitHub Pages／Actions、免费或已有额度的第三方（Umami Cloud、不蒜子、B 站嵌入、百度地图 AK）、仓库内静态资源。
- 新增任何需要付费、需要长期运维（服务器、数据库、定时任务服务）的能力前，必须先说明无法用静态数据 + 第三方托管实现的理由，写入 ROADMAP 评审、经作者确认。
- Actions 用量、发布包 900 MiB 验收预算、Pages 1 GB 上限属于持续监控项；超限先走 `scripts/prepare-pages-upload.mjs` 等既有机制，而不是升级基础设施。
- 保持“云端仅靠仓库内已提交素材即可构建”的终态，避免依赖任何单机环境；迁移目标与素材操作流程以 [视觉素材说明](../visual-assets.md) 和 [AGENTS.md](../../AGENTS.md) 的媒体素材章节为准，本文只约束架构方向。

---

## 成果记录机制总则

所有重要技术成果按 **Problem → Analysis → Decision → Implementation → Result** 记录，保留可验证、可复现、可量化的证据：

| 载体 | 记录什么 |
| --- | --- |
| [ROADMAP.md](ROADMAP.md) | 业务路线、需求、优先级、状态（已实现／进行中／待实现／长期规划） |
| [ARCHITECTURE.md](ARCHITECTURE.md) | 模块职责、依赖方向、构建与发布流水线 |
| [DATA_SCHEMA.md](DATA_SCHEMA.md) | 数据模型、字段规范、校验与生命周期（权威在 `rank/scripts/validate-data.mjs`／`scripts/verify-activities.mjs`） |
| [BENCHMARK.md](BENCHMARK.md) | 测试环境、基线、优化前后对照、回归标准（数据出自 `docs/lighthouse-ci.md`） |
| [METRICS.md](METRICS.md) | 事件字典、指标口径、数据驱动迭代记录（接入细节在 `docs/community.md`） |
| [CHANGELOG.md](CHANGELOG.md) | 关键功能与技术改进，量化数字须带口径与出处 |
| [adr/](adr/) | 有备选方案取舍的技术决策的完整五段记录 |

约束：区分已实现、待实现与长期规划，禁止虚构成果、指标或“未复测当已验证”；性能数字必须注明口径；细节性业务规则仍写各栏目既有文档，本表只做载体分工。

## 更新触发条件

| 触发事件 | 必须更新的文档 |
| --- | --- |
| 新需求确认、功能上线、路线调整 | ROADMAP.md、CHANGELOG.md |
| 新增／拆分模块、改变依赖或构建流水线 | ARCHITECTURE.md |
| 数据字段、校验规则、ID 或路径规则变化 | DATA_SCHEMA.md（与 `validate-data.mjs` 同步） |
| 影响首屏／传输量的改动合入 | BENCHMARK.md（基线对照表新增记录） |
| 新增统计事件、指标口径变化或数据驱动迭代收尾 | METRICS.md（与 `docs/community.md` 同步） |
| 做出有备选方案取舍的技术决策（影响架构／成本／隐私或引入第三方） | `adr/` 新增一篇 |
| 一次较大的迭代结束 | CHANGELOG.md 汇总条目 |
