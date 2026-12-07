# 性能基准（BENCHMARK）

2026-12-01 首次建档。本文件是性能治理的入口与对照台账；测量方法、配置和历史归档机制的完整说明在 [Lighthouse CI 性能检测](../lighthouse-ci.md)，此处不重复，只固化口径、登记结果索引。

## 标准测试环境

| 项 | 口径 |
| --- | --- |
| 工具 | Lighthouse CI 0.16.0 + Lighthouse 13.6.0，无头 Chrome 139（更新 `@lhci/cli` 锁版本须复测自定义 LCP 审计） |
| 对象 | 实际 `_site/` 产物（先 `rank` 构建 → `assemble-site.mjs`），Pages 子路径回环预览；本地模式隔离外部域名并对文本资源走 gzip（2026-12-06 起，与 Pages 压缩口径一致），线上模式含 CDN／缓存／第三方（Umami SDK 加载、收集端点拦截） |
| 采样 | 每页移动默认 + 桌面节流各冷加载 3 次，逐项取中位数；审计矩阵为 10 页 × 2 设备 |
| 运行位置 | GitHub Actions（Ubuntu）历史与 Windows 本机基线分开保存，比较须核对模式、基址、运行器／架构、Chrome 主版本、LHCI/Lighthouse 版本、节流与地图构建选项 |
| 本地复现 | 命令见 `docs/lighthouse-ci.md`「本地复测」；报告写入忽略提交的 `test-results/lighthouse/` |

## 目标与回归标准

- 指标目标：Performance ≥90、LCP ≤2.5s、FCP ≤1.8s、CLS ≤0.1、TBT ≤200ms、SI ≤3.4s。
- 传输预算：`scripts/lighthouse/config.mjs` 的 `transferBudgets.local`（按当前实测中位数留约 25% 余量取整）；`online` 预算待积累同环境线上测量后设置（待实现）。
- 回退判定（`regression.thresholds`）：LCP 同时增加 >20% 且 >500ms、Performance 下降 >5 分、总传输增加 >20%、CLS 增加 >0.05、TBT 同时增加 >25% 且 >75ms；候选中位数须同时超过历史中位数与多数历史快照，且至少 2 条可比历史才触发警告。
- 历史归档：`lighthouse-history` 分支 `history.json`，每模式保留最新 12 次，Git 提交保留更早快照。

## 基线与对照索引（只登记已实测结果）

| 日期 | 对象提交 | 内容 | 出处 |
| --- | --- | --- | --- |
| 2026-12-07 | 未提交工作区（基于 `95841b7`） | 首屏店单摘要外置 + favicon 瘦身：① `virtual:directory-digest`（58 KiB 原始，只服务搜索／行程站数／对比）改为构建期产出 `data/directory-digest-<hash8>.json` + `<meta>` 注入，新增 `utils/useDirectoryDigest.ts` 在 `window.load` 后 350 ms 才 fetch，六个消费方共用同一 ref；`TripPlanner-*.js` 由 66.8 KiB 降到 8.8 KiB。② `TripPlanDialog` 改为生成的清单链接保留到弹窗卸载再回收、`stops` 变化时自动重新生成，避免摘要晚到让读者手里的下载链接失效。③ favicon 换成 32×32 的 `pineapple-tangbao-32.png`（25,196 → 2,582 B），页头图标仍用原 128 px 文件。时机对照（移动榜单）：打进首屏 JS 2.90 s／`load` 后立即 fetch 3.05 s／`load` 后 350 ms fetch **2.75 s**——立即 fetch 会与脚本抢带宽反而更慢。同口径 A/B（`run-brand-defer` 对 `run-digest-late`，20 组合各 3 次中位数）：移动榜单 Performance 93→**94**、LCP 2.90→**2.75 s**、总传输 408→386 KiB、JS 134→122 KiB、请求 36→37；桌面榜单 LCP 0.63→0.61 s、总传输 381→359 KiB；移动地图 JS 118→106 KiB。断言告警仍 3 条且无新增，CLS 全表 0；`vue-tsc`、162 项单测、验收 120 通过／9 跳过。距 ≤2.5 s 还差 0.25 s ≈ 42 KiB。 | `docs/lighthouse-ci.md`「首屏店单摘要外置与 favicon 瘦身（2026-12-07）」 |
| 2026-12-07 | 未提交工作区（基于 `0a30e08`） | 品牌标延后：页头像素菠萝（`brand/pineapple-tangbao-pixel.png`，25,196 B）原本写在首屏 HTML 里、与 LCP 封面抢带宽，改为 `window.load` 后 300 ms 才挂 `src`；`.brand-mark` 固定 60×44，图标晚到不推移布局，CLS 仍 0。同口径 A/B（`run-font-subset` 对 `run-brand-defer`，20 组合各 3 次中位数）：移动榜单 Performance 90→**93**、LCP 3.08→**2.90 s**、TBT 220→161 ms，总传输 408 KiB 不变、请求 36 不变；桌面榜单 LCP 0.65→0.63 s；桌面地图 0.60→0.58 s；其余组合一致（移动旅行 96→95／2.85→2.93 s 属噪声）。断言告警回到 3 条且无新增。本轮同时标定压缩口径的字节代价：25 KiB ≈ 0.15 s（约 6 ms/KiB，对应 1474 kbps ≈ 184 KiB/s），据此移动榜单距 ≤2.5 s 还差 0.40 s，等价于再移出首屏窗口约 70 KiB。 | `docs/lighthouse-ci.md`「品牌标延后（2026-12-07）」 |
| 2026-12-07 | 未提交工作区（基于 `2374c3f`） | 首屏展示字体重切子集：`zcool-kuaile-guide.woff2` 由 58,012 B 降到 30,564 B（−47%，报告里字体传输 57→30 KiB）。字符集不是估算的，而是在真实页面采集——榜单／地图／QA／更新／路线五页、30 个地点详情的两条入口、筛选深链、工具栏与访问统计弹窗，只统计计算样式首项为 `Guide Cartoon` 的正文，并入 ASCII 与常用标点，共 423 字符，写入 `assets/fonts/zcool-kuaile-guide.charset.txt`。同口径 A/B（`run-gzip-after` 对 `run-font-subset`，20 组合各 3 次中位数）：移动榜单 LCP 3.38→**3.08 s**、总传输 435→**408 KiB**、Performance 90→90；桌面榜单 LCP 0.70→0.65 s、407→380 KiB；移动地图 294→267 KiB；其余 16 组合不用该字体，指标不变，CLS 全表 0。无回归证据两条：① 423 字符逐个比对 cmap，原字体缺的 40 个字与新子集缺失集合完全相同（即无新增回退）；② 7 张关键页面截图改动前后 SHA256 逐张相同。TBT 在记录轮次 163→220 ms，但同轮不加载该字体的首页／文体生活／二次元也从 0 涨到 42–46 ms、同窗口 A/B 为原字体 299 ms 对子集 316 ms、再跑一轮全量 TBT 359 ms 且 LCP 仅差 1 ms，判定为本机负载漂移而非改动影响。工具链装在仓库外临时目录（subset-font + harfbuzzjs + wawoff2 + pako），未改 `rank/package.json`。 | `docs/lighthouse-ci.md`「首屏字体子集（2026-12-07）」 |
| 2026-12-06 | 未提交工作区（基于 `9fbf6a0`） | 本地口径修正 + 榜单首屏图片预取收敛：① `scripts/preview-site.mjs` 对文本资源启用 gzip（线上 Pages 响应头实测 `Content-Encoding: gzip`），同一提交移动榜单由 Performance 76／LCP 5.68 s／FCP 1.50 s 变为 86／3.75 s／0.90 s——此前 2026-12-05—06 各表的 JS／CSS 字节为未压缩原值，与新数字不可混比；② `vNearbyImage` 预取窗口由 `420px` 收到 `0px`（首帧从 16 张封面 301 KiB 降到 6 张 187 KiB）。压缩口径全量 A/B（`run-gzip-before` 对 `run-gzip-after`，20 组合各 3 次中位数）：移动榜单 Performance 86→**90**、LCP 3.75→**3.38 s**、总传输 549→435 KiB、图片 301→187 KiB、请求 44→36；桌面榜单 100→100、LCP 0.72→0.70 s、总传输 444→407 KiB、请求 48→41；其余 18 组合一致（移动旅行 96→95、LCP 2.85→2.93 s 属噪声）。CLS 全表 0。160px 变体因请求集合受 IntersectionObserver 竞速影响出现 3.46/4.14 s 双峰被否决。同时按压缩实测中位数重设 `transferBudgets.local`（约 25% 余量），断言告警 8→3 条且无新增（移动榜单 LCP 3.38 s、移动旅行 2.93 s、移动广州手记 2.63 s）。机制侧记录：Lantern LCP 取「所有节点结束时间的最大值、排除低优先级图片」，`cpuSlowdownMultiplier` 4→1 只改 TBT（166→3 ms）不改 LCP，故此前的「6.2 ms/KiB」与「LCP 由主线程决定」均作废。字体 subset 因本机无 npm／Python／fonttools 未做。 | `docs/lighthouse-ci.md`「本地压缩口径修正与榜单首屏图片预取收敛（2026-12-06）」 |
| 2026-12-06 | `47332cc`（未采纳，无提交） | 首屏 JS 拆包与摘要延后实测，判定不达标并回退。目标是把 `virtual:directory-digest` 移出首屏模块图：改为动态块后移动榜单 Performance 78–79、LCP 5.46 s、TBT 119 ms，但发现 rolldown 把共享 preload 辅助函数放进了 `tagPhysics` 块，导致手机端每次多下 85.5 KiB 装饰代码（脚本 401→488 KiB）；改为构建期 JSON 资源 + 按需 `fetch` 后脚本降到 339 KiB、LCP 5.34 s、桌面 FCP 0.66→0.36 s，却把 `design-system` 裂成 `design-system`(19.7)+`model`(95.0)，`model` 求值落在 FCP 之后使移动榜单 TBT 165→213 ms 越过 200 ms 阈值、Performance 77→76。另单独否决「装饰组件可见时挂载」（LCP 5.46→5.61/6.30 s 双峰、TBT→174 ms）。口径：20 组合各 3 次中位数，`run-css-after` 对 `run-js-digest-json`。 | `docs/lighthouse-ci.md`「首屏 JS 拆包与摘要延后（2026-12-06）」 |
| 2026-12-06 | 未提交工作区（基于 `5993ea8`） | 首屏样式阻塞链收敛：构建后按入口把 9 个阻塞样式表合并为 1 个（`rank/` 10→2 个链接、`guide/` 10→2、`qa/` 6→2、`updates/` 4→2、`route/` 5→2，含未合并的主站 `site-console.css`），并把合并结果里的 `woff2` 提前 `preload`（原链条为 `design-system-*.css` 59.7 KiB → 字体 58.2 KiB）。合并文件与「按原顺序拼接」逐字节相同（118,642 B），级联不变。同机 Chrome 159／local／20 组合各 3 次中位数（`run-css-before` 对 `run-css-after`）：移动榜单 Performance 76→77、LCP 5.92→5.68 s、FCP 1.80→1.50 s、请求 52→44、总传输 925→923 KiB；移动地图 98→100、LCP 1.80→1.35 s、请求 34→26；桌面榜单 98→98、LCP 1.12→1.08 s、FCP 0.40→0.66 s、TBT 13→6 ms；桌面地图 98→99、LCP 1.03→0.99 s。CLS 全表 0。断言告警净减 2 条（移动榜单 FCP、移动地图 FCP 不再命中），残留 Performance／LCP 由 401 KiB 首屏 JS 主导。另记否决项：把样式改为非阻塞（`media=print` 换 `all`）时 FCP 到 0.61 s 但 TBT 涨至 424 ms、LCP 反升至 6.08 s；把 `site-console.css` 一并合并亦更慢（LCP 6.15 s）。 | `docs/lighthouse-ci.md`「首屏样式阻塞链收敛（2026-12-06）」 |
| 2026-12-05 | `ce9c55c`（未采纳，无提交） | 榜单首屏布局减负两阶段实测，均判定无收益并回退：阶段 A 给 `.tier-row`／`.bottom-grid` 加 `content-visibility:auto` + `contain-intrinsic-size`，移动榜单 Performance 76→74、LCP 5.93→5.92 s、FCP 1.80→2.61 s；主线程归因显示整页 `LayoutDuration` 451 ms、最大单次完整布局 368.8 ms 覆盖 1065 box，隐藏整个 `.tier-board` 只省 18 ms，参与布局的 box 从 1065 降到 917 时 `LayoutDuration` 仍为 451±6 ms。阶段 B 原型（首帧只挂第一档、`requestIdleCallback` 逐档补齐，深链／返回／筛选强制全量）Performance 76、LCP 5.75 s、CLS 0.000 但主线程 1026→1176 ms、`LayoutDuration` 451→517 ms，LCP 下降在 ±0.2 s 噪声内。同时记录一个误判陷阱：隐藏第 3–5 档时移动榜单显示 98 分／1.80 s，实为 LCP 元素从首屏封面换成 `guide-entry` 的吉祥物图。字节与元素均无变化，报告未入库。 | `docs/lighthouse-ci.md`「榜单首屏布局减负（2026-12-05）」 |
| 2026-12-05 | `319be48` | 首屏封面优先级收敛：`PlaceImage` 非 LCP 封面 `fetchpriority` 由 `auto` 改为 `low`，首屏只留唯一 `high`（仍只给 `firstPhotoId` 且只预加载这一张）。字节数不变，同机 Chrome 159／local／20 组合同口径 A/B（对 `ea77265`，各 3 次中位数）：移动榜单 Performance 73→75、LCP 6.16→5.93 s、TBT 212→157 ms、总传输 925 KiB 不变；桌面榜单 98→98、LCP 1.14→1.12、FCP 0.68→0.40；移动／桌面地图维持 1.80／1.04 s。移动榜单不再命中 TBT 告警，Performance／LCP／FCP 仍欠账。诊断同时表明首屏 16 张图片共 308 KiB 在 loopback 下 240 ms 内取完、LCP 元素渲染延迟约 387 ms 才是主因，下一步改为削减首屏必须下载并参与布局的内容（约 60 KiB 未使用 CSS、9 个渲染阻塞样式表、首屏组件静态引入）。官方基线仍为 Chrome 139 的 `e38550b`，本行不与它混比。 | `docs/lighthouse-ci.md`「首屏封面优先级收敛（2026-12-05）」 |
| 2026-12-05 | 未提交工作区（基于 `ea00490`） | 首屏店单摘要改为 digest（只留搜索／对比／行程判断字段，账号只留数量）＋ 行程条与清单弹窗拆分：`_site` 首屏引用由榜单 696.0／209.1 KiB（原始／gzip）降至 501.6／152.4，地图 630.6／190.2 降至 435.4／133.0，最大单块 259.7 KiB（74.1 gzip，含整份摘要）降为 68.4（17.1）。同机 Chrome 159／Lighthouse 13.6.0／local 模式对 `ea00490` 做同口径 A/B（各 3 次中位数）：移动榜单 Performance 71→73、LCP 7.50→6.16 s、JS 593→401 KiB、总传输 1120→925 KiB；移动地图 98→98、LCP 1.80→1.80 s、JS 548→355、总 817→621；桌面榜单 96→98、LCP 1.34→1.14；桌面地图 98→98、1.18→1.04；桌面 FCP 0.40→0.68。移动榜单 LCP 仍高于 2.5 s，首屏图片与约 60 KiB 未使用 CSS 是下一步。官方基线仍为 Chrome 139 的 `e38550b`，本行不与它混比。 | `docs/lighthouse-ci.md`「首屏店单 digest 与行程弹窗拆分」 |
| 2026-12-03 | 历史访问弹窗 | 本地构建的首屏 `VisitCounter` JS 从 3,268 B 到 4,619 B，新增触发按钮 CSS 375 B（均为原始字节数）。弹窗 JS 2,969 B、CSS 2,984 B，仅点击后加载；弹窗先按读者端四项统一读数重做，再改为打开时现读实时同域名浏览与访客（只升不降），CSS 由首版 1,551 B 增至 2,984 B。未测 Lighthouse 分数。 | 修改前后 Rank 构建产物与本地 Edge 请求检查 |
| 2026-11-27 | `407b8ac` | 优化前历史基线：20 组合，8 个组合存在未达标指标（移动端榜单 LCP 9.70s、商圈地图 6.31s 为最大瓶颈；桌面手记／活动页 CLS 0.44–0.61） | `docs/lighthouse-ci.md`「历史基线（修改前）」 |
| 2026-11-27—28 | `e8d38f5`→`e38550b` | webp 预览懒加载 + Vite 分屏三项优化后，`rank/dist` 首屏 JS/CSS 原始体积对照：公开路线 917.9→257.6 KiB、QA 672.5→216.5 KiB；榜单／地图本轮主要减 CSS。本轮未重测 Lighthouse 秒数 | `docs/lighthouse-ci.md`「rank 多页面资源拆分」 |
| 2026-11-28 | `e38550b` | 当前初始基线：60 次审计全表（移动榜单 Performance 62 / LCP 6.93s，较 407b8ac 提升） | `docs/lighthouse-ci.md`「当前初始基线」 |
| 2026-11-28 | — | Umami 接入前后对照：4 页移动冷加载六次中位数，每页新增 4 请求约 6.9 KiB；复测后榜单 TBT 差值低于阈值 | `docs/community.md`「性能对比」 |
| 2026-11-02 | 历史 | 按需加载两轮：首页静态依赖 JS 原始体积 1086→1010→947 KiB（非压缩传输量）；发布目录 1774 MiB→约 262 MiB（原件分离） | README「文档入口」 |

## 待办（进行中／待实现）

- 线上基线补全：2026-11-28 本机试跑移动端 3 样本均超时，尚未验证 Actions `online` 模式 20 组合完整采集与历史归档。
- `transferBudgets.online` 设置：依赖上一条。
- 分屏优化后的 Lighthouse 复测：2026-11-28 基线已部分覆盖（`e38550b`），移动端榜单 LCP 6.93s 距 ≤2.5s 目标仍远。2026-12-05 已完成首屏店单 digest 与行程弹窗拆分（同机 Chrome 159 对 `ea00490` 的 20 组合同口径 A/B：移动榜单 Performance 71→73、LCP 7.50→6.16 s，两页首屏 JS 各减约 192 KiB）与首屏封面优先级收敛（`319be48`：移动榜单 73→75、LCP 5.93 s、TBT 157 ms）。同日已实测并否决两条「继续减 DOM／布局」的路线：`content-visibility`（Perf 76→74、LCP 不动、FCP +0.8 s）与首帧只挂第一档的分批挂载（LCP 5.75 s 落在噪声内，主线程反而 +150 ms）。2026-12-06 转做样式阻塞链：按入口把 9 个阻塞样式表合并为 1 个并把字体提前 `preload`，移动榜单 76→77、LCP 5.92→5.68 s、FCP 1.80→1.50 s（FCP 告警消除）、请求 52→44，移动地图 98→100、LCP 1.80→1.35 s。实测也确认「样式改非阻塞」会反噬（TBT 424 ms、LCP 6.08 s）。2026-12-06 又试首屏 JS 拆包与摘要延后：摘要改动态块后 LCP 5.46 s、TBT 119 ms，但 rolldown 把 preload 辅助函数放进 `tagPhysics` 块、手机端多下 85.5 KiB；改 JSON 资源后脚本 401→339 KiB、LCP 5.34 s，却把 `model` 裂成独立 95 KiB 块，移动榜单 TBT 165→213 ms 越过 200 ms 阈值并新增告警，按验收线回退未提交。同日末段先修口径再动图片：本地预览改为 gzip（对齐 Pages），同一提交移动榜单从 76／5.68 s 变为 86／3.75 s，说明此前多轮「LCP 由主线程决定」的判断是未压缩口径造成的；随后把图片预取窗口从 420px 收到 0px，移动榜单 86→**90**、LCP 3.75→**3.38 s**、图片 301→187 KiB、请求 44→36，并据压缩实测重设全部 `transferBudgets.local`，断言告警 8→3 条且无新增。2026-12-07 把展示字体按真实渲染字符重切子集：58,012→30,564 B，移动榜单 LCP 3.38→**3.08 s**、总传输 435→408 KiB，桌面榜单 0.70→0.65 s，逐字符 cmap 与 7 张截图均证明无回退（原字体缺的 40 个字新子集同样缺，属既有问题）。下一步：① 移动榜单 LCP 仍差 0.58 s 到 ≤2.5 s，剩余高优先级字节为 JS 134 KiB、CSS 28 KiB、字体 30 KiB；② 在压缩口径下重跑摘要延后与 `advancedChunks` 分块（原否决结论需重测）；③ `online` 模式仍待 Actions 跑通。

## 更新触发条件

- 任何影响首屏、传输量或第三方脚本的改动合入 `main` → 本文件「基线与对照索引」追加一行（前后数字、提交、出处链接）。
- 重新建立基线（换浏览器主版本、Pages 基址、预算或阈值调整） → 更新「标准测试环境／目标与回归标准」并在 `docs/lighthouse-ci.md` 同步。
- 线上审计首次完整成功 → 勾销「待办」并记录归档位置。
- 禁止登记未实测数字；估算必须标注“估算”及来源。
