# 变更日志（CHANGELOG）

2026-12-01 建档，同日按 Git 全量提交历史（2026-06-09 起约 250 次提交）重写。按日期分段记录关键功能、内容里程碑、技术改进与规范变更；同主题连续小步提交合并为一条并标注提交号，纯改错级提交不单独列行。条目只写已发布且可验证的事实，性能数字必须附测量口径与出处。新条目加在最上方。

旧条目中的原提交号按历史出处保留；2026-12-11 重建后的版本编号以对照表为准。

## 2026-12-15 P1 收口：访问统计入库核对与线上基线观察

- **`rank_home_open` 入库核对通过**：[data/rank-visit-archive.json](../data/rank-visit-archive.json) 的 `syncCheckpoint`（更新于 `2026-12-14T21:13:39Z`）记录交接后 `umamiOpens` 165、首页累计 `total` 1006（交接基数 841），`after` 逐日 12-04～12-14 全部为正；同域累计为基点 2,434＋693 Pageview＝3,127。公开汇总 `rank/public/visits.json` 同步为 `total` 1006、`domainTotal` 3127。[METRICS 事件字典](METRICS.md)将 `rank_home_open` 状态改为已上线，P1 访问统计两项（建站以来访问总览、Rank 页脚交接）收口。
- **线上 Lighthouse 观察项仍在等定时快照**：2026-12-14 18:17 UTC 的每周定时 `online` 截至 2026-12-15 上午尚未出现在 Actions 运行列表（此前两次实际启动延迟约 14 h、12 h）；12-09 起 `lighthouse-history` 新增 4 条均为部署后 `local` 模式审计，不参与 `online` 对照。移动榜单线上 LCP 2.43→3.10 s 的噪声／回退判定继续挂在 [ROADMAP](ROADMAP.md) 观察项。

## 2026-12-11 按选定版本重建仓库历史

- 按用户确认保留 36 份完整版本快照，剔除原清单中含 LFS 的 15 个版本；每份保留快照的 tree 与原版一致，版本名称写入新提交说明，原标签不再保留。[版本提交号对照](history-rebuild-20261211.json)
- Lighthouse 历史报告以独立根提交保留全部文件，旧业务分支及原标签移出日常仓库引用；原 Git 对象已独立镜像备份并通过完整性检查。本轮不下载、删除 LFS 原件，也不把 Git 引用清理等同于 GitHub 物理回收。
- 部署流程在强制推送时改用新提交作为排名比较基准，避免旧祖先不存在导致首轮部署失败；普通推送仍使用原 before 基准。
- 本地验收：163 项单元测试通过，数据校验、类型检查、构建、组装、发布资源、活动和统计检查通过；Playwright 120 项通过、9 项跳过。[技术决策与边界](adr/0010-selected-history-rebuild.md)


## 2026-12-08 首屏 JS 换分块策略：构建期 JSON 与数据瘦身

- **标签玩具不再拖整份榜单数据进首屏**：电脑端的下落标签只用到 `id/name/city/tier/order/published`，却 `import '../data/places.json'`，把 20.9 KiB gzip 的完整榜单绑进了首屏 `design-system` 块。新增 `virtual:place-tags` 只导出这六个字段并按 `order` 预排序，`utils/placeTags.ts` 的 `placeTagBatch`／`placeTagTier` 改为 `TagPlace` 泛型；`design-system-*.js` 由 35.7 KiB gzip 降到 **14.8**。
- **图集字段剥离后按需注水**：`gallery` 占 `places.json` 的 70.5 KiB 原始（gzip 10.7），只在详情图集与导出里用。榜单首屏改读 `virtual:places-board`（`gallery` 置空），新增 `utils/placeGallery.ts` 从完整 `places.json` 建 `id → gallery` Map，`PlaceDetail` 的图集章节与 `<PlaceGallery>`、`ExportPanel` 的 `selectedPlaces`／`allPlaces` 改为注水后渲染；完整数据落在懒块 `placeGallery-*.js`（23.5 KiB gzip）。
- **最近更新改构建期 JSON + `load` 后 350 ms fetch**：`virtual:board-meta` 只留 `latestUpdateDate`（供 `contentDate`），65 条更新写 `data/board-updates-<hash8>.json`（带 `summary` 的条目剔掉只服务更新页的长 `note`），`<meta name="board-updates">` 注入地址，新增 `utils/useBoardUpdates.ts` 按摘要外置实测的最佳时机取回；最近更新区块在数据到达前不渲染。
- **对比弹窗点击时才加载**：新增 `DeferredPlaceCompare.vue`，按钮点击后 `defineAsyncComponent` 取 `PlaceCompare`（8.2 kB），弹窗加 `autoOpen`／`hideTrigger` props 与 `close`／`count` emit 复用同一份实现——按钮上的已选数量由弹窗在每次选择变化时回传，弹窗打开期间也会实时更新，不只在点击入口时读一次。按钮计数刻意内联读 `localStorage`——抽成共享 helper 会被 rolldown 合并回首屏块，把对比逻辑一起拖回来（2026-12-06 踩过的坑）。
- **同机 Edge 149／local／榜单单页 3 次中位数**（基线 `d916b30`）：移动端 Performance 95→**96**、LCP 2.64→**2.552 s**、FCP 0.90 s 不变、TBT 141→**124 ms**、SI 1.28→**1.13 s**、JS 121.9→**99.4 KiB**、总传输 273.5→**242.9 KiB**；桌面端 100 分不变、LCP 0.59→**0.548 s**、FCP 0.42→**0.24 s**、总传输 274.0→**243.4 KiB**、请求 40→39。图片 74.2 KiB 与请求 34 不变，CLS 全表 0；观测侧 LCP 由 321 ms 中位降到 **294 ms**（291／301／294）。移动 LCP 距 ≤2.5 s 仍差 52 ms，余量全在 Lantern 4× CPU 的首屏拼装（元素渲染延迟 268–278 ms），网络侧只剩 24 ms。`transferBudgets.local['rank/']` 收紧为移动 `total 304 / images 92 / js 124 / requests 42`、桌面 `total 304 / images 96 / js 124 / requests 48`。
- **脚手架同步修复**：`rank/tests/serve-fixture.mjs` 的 fixture 服务是 `configFile: false`，新增虚拟模块后 fixture／empty 两套服务整页白屏（12 项浏览器测试失败）。已在 fixture 服务内实现同样的 `virtual:places-board`／`virtual:place-tags`／`virtual:board-meta` 并写 `public/fixture-board-updates.json` + `<meta name="board-updates">`；今后新增虚拟模块必须同时补 fixture 实现。
- **首次跑通线上（`online`）Lighthouse 基线**：Actions 手动 dispatch `mode=online`（run `48011647582`，Chrome 158，部署版本 `a7d8436`），20 个组合（10 页 × 2 设备 × 3 次）**全部 ≥90 分**（最低移动榜单 93，13 个组合满分），CLS 全表 0，快照写入 `lighthouse-history` 分支。移动榜单 93 分／LCP 3.10 s／TBT 97 ms／总传输 249.0 KiB／JS 103.5 KiB；桌面榜单 99 分／0.83 s／248.5 KiB。与同日定时 `online`（`c2aa1a7`，改动前）对照：移动榜单 Performance 96→93、LCP 2.43→3.10 s、TBT 150→97 ms、总传输 279.7→249.0 KiB、JS 125.7→103.5 KiB——字节与主线程改善、线上 LCP 反升，而本地同口径是改善，按单次线上基线记录、待下次定时判定。`transferBudgets.online` 随之落地（各留 25% 余量）。 [线上基线](../lighthouse-ci.md#线上基线2026-12-08)
- **Matter 物理块不再被首屏牵连**：线上基线露出 `rank/guide/` 脚本 106.0→134.9 KiB，根因是 rolldown 把 `model`／`shopDirectory`／`cities` 等共享模块并进 `tagPhysics-*.js`，于是 `PlaceCompare` 静态引入的 `tierLabel` 落在物理块里、各入口还给该动态块发 `modulepreload`（手机不挂标签玩具也照下 27 KiB Matter）。`rank/vite.config.ts` 用 `build.modulePreload.resolveDependencies` 摘掉 preload、用 `build.rolldownOptions.output.advancedChunks` 把 `src/utils/tagPhysics.ts` 钉成独立块：guide 脚本 **134.9→108.6 KiB**、总传输 **274.7→248.4 KiB**，榜单 96 分／99.5 KiB／243.0 KiB 不变；`place-tags` 验收 6 通过／6 跳过。
- **店单复核改为分批产出**：`scripts/generate-shop-review.mjs` 新增 `--area <城市／商圈关键词>`，只输出该范围的分批视图（默认打印到终端，必须显式 `--output` 才落盘，避免分批视图覆盖全量 `docs/maintenance/review-queue.md`），并在结尾打印按优先级与商圈／城市的计数分布，便于一次挑 10–15 项做完。用法与节奏写入 [店铺核对清单](../shop-verification.md) 与 [ROADMAP](ROADMAP.md)「运转节奏」。
- 验证：`vue-tsc --noEmit`、163 项单元测试、`npm run build`、浏览器测试 101 通过／1 跳过（与改动前一致）；详情图集、完整 HTML 导出（含图集）、对比弹窗、最近更新徽标、行程与地图入口均回归通过。 [性能记录](BENCHMARK.md) [详细对照](../lighthouse-ci.md#首屏-js-分块构建期-json-与数据瘦身2026-12-08)

## 2026-12-07 标签玩具收敛与首屏字体子集

- **展示字体按真实渲染字符重切子集**：`rank/src/assets/fonts/zcool-kuaile-guide.woff2` 由 58,012 B 降到 30,564 B（−47%，报告里字体传输 57→30 KiB）。字符集在真实页面采集（榜单／地图／QA／更新／路线五页、30 个地点详情的两条入口、筛选深链、工具栏与访问统计弹窗，只取计算样式首项为 `Guide Cartoon` 的正文）后并入 ASCII 与常用标点，共 423 字符，落在同目录 `zcool-kuaile-guide.charset.txt`；子集化用 harfbuzz 的 WASM 构建（`subset-font` + `harfbuzzjs` + `wawoff2`），工具链装在仓库外临时目录，未改 `rank/package.json`。
- **同口径 A/B（20 组合各 3 次中位数）**（`run-gzip-after` 对 `run-font-subset`）：移动榜单 LCP 3.38→**3.08 s**、总传输 435→**408 KiB**、Performance 90→90；桌面榜单 LCP 0.70→0.65 s、407→380 KiB；移动地图 294→267 KiB、桌面地图 334→307 KiB；其余 16 个组合不使用该字体，指标不变。CLS 全表 0。
- **无回归**：① 423 字符逐个比对 cmap，原字体缺的 40 个字与新子集缺失集合完全相同——这些字今天就在走 `Microsoft YaHei` 回退，本次未新增回退（顺带记一笔既有问题：`停业`、`历史` 等字在这份字库里本来就没有）；② 7 张关键页面截图（榜单桌面／手机、工具栏、地图详情、更新、QA、路线）改动前后 SHA256 逐张相同。TBT 在记录轮次 163→220 ms，但同轮不加载该字体的页面也涨 42–46 ms、同窗口 A/B 为 299 对 316 ms，判定为本机负载漂移。
- 验证：`vue-tsc --noEmit`、162 项单元测试、`_site` 产物上 Playwright 验收 120 项通过／9 项跳过。记录在 [共享视觉规则](../visual-rules.md)，方法与复现命令见 [Lighthouse CI 性能检测](../lighthouse-ci.md#首屏字体子集2026-12-07)。
- **品牌标延后**：页头像素菠萝（`brand/pineapple-tangbao-pixel.png`，25,196 B PNG）原本与 LCP 封面一起在首屏 HTML 里被发现，改为 `window.load` 后 300 ms 才挂 `src`；`.brand-mark` 固定 60×44，图标晚到不推移布局，CLS 仍 0，两侧字母签名是纯文本、始终立即显示。同口径 A/B（`run-font-subset` 对 `run-brand-defer`）：移动榜单 Performance 90→**93**、LCP 3.08→**2.90 s**、TBT 220→161 ms，总传输与请求数不变；桌面榜单 LCP 0.65→0.63 s、桌面地图 0.60→0.58 s。断言告警回到 3 条且无新增。本轮标定压缩口径的字节代价约 6 ms/KiB（25 KiB ≈ 0.15 s，对应 1474 kbps），据此距 ≤2.5 s 还差约 70 KiB。
- **首屏店单摘要外置**：`virtual:directory-digest`（58 KiB 原始，只服务搜索、行程站数、商圈对比）改为构建期产出 `data/directory-digest-<hash8>.json` 并通过 `<meta name="directory-digest">` 注入地址；新增 `utils/useDirectoryDigest.ts`，在 `window.load` 后 350 ms 才 fetch，六个消费方共用同一 `shallowRef`。`TripPlanner-*.js` 由 66.8 KiB 降到 8.8 KiB。时机很关键：打进首屏 JS 时 LCP 2.90 s，`load` 后立即 fetch 反而 3.05 s（与脚本抢带宽），延后 350 ms 才落到 **2.75 s**。同时修一处副作用——`TripPlanDialog` 生成的清单链接保留到弹窗卸载再回收、`stops` 变化时自动重新生成，避免摘要晚到让读者手里的下载链接失效。
- **favicon 瘦身**：128×128 的 25,196 B PNG 按 32×32 重采样为 `pineapple-tangbao-32.png`（2,582 B，−90%），`index.html` 的 `<link rel="icon">` 改指向它；页头图标仍用原 128 px 文件。
- **同口径 A/B（20 组合各 3 次中位数）**（`run-brand-defer` 对 `run-digest-late`）：移动榜单 Performance 93→**94**、LCP 2.90→**2.75 s**、总传输 408→**386 KiB**、首屏 JS 134→**122 KiB**、请求 36→37；桌面榜单 LCP 0.63→0.61 s、总传输 381→359 KiB；移动地图 JS 118→106 KiB。其余组合不变，CLS 全表 0，断言告警仍 3 条且无新增。距 ≤2.5 s 还差 0.25 s ≈ 42 KiB，下一步是把移动端封面降到 240w 一档。
- **背景下落标签（商圈实体标签玩具）收紧为电脑端专属**：触屏拖拽与页面滚动互相抢手势、窄留白里胶囊堆成一撮，收益小于干扰。`FallingPlaceTags.vue` 的启用条件改为「视口宽度 ≥1024px 且 `hover: hover` 且 `pointer: fine` 同时命中」，再叠加原有的一侧 ≥88px、高 ≥260px 留白判断；不满足时 `<aside class="falling-place-toys">` 整块不渲染，`tagPhysics-*.js`（含 Matter）不下载。窗口跨过门槛时自动创建／清理，电脑端行为（收起偏好、拖拽、减少动态时的静态标签、再掉一次）不变。
- 新增验收：`tests/acceptance/place-tags.spec.ts` 增加「有足够留白的触屏平板也不加载物理模块」用例（1024×1366 + `hasTouch`），验证宽度达标但指针为 coarse 时仍不启用且无横向溢出；该文件 6 通过／6 跳过。
- **首屏屏外角色立绘不再预取**（`82542e4`）：榜单首屏之外的 `MascotMoments` 两张立绘各约 43.5 KiB，原本写 `loading="lazy"`，但 Chromium 的懒加载阈值把视口外约 2400 px 内的图片也立刻取回（实测 190 ms 就开始下载），等于和 LCP 封面抢带宽。改用 `vNearbyImage`（IntersectionObserver，`rootMargin: 0px`）后只有真正进入视口才挂 `src`，容器尺寸不变、无布局位移。移动榜单单页复测（3 次中位数）：LCP 2.75→**2.67 s**、总传输 386→**302 KiB**、请求 37→35；全量确认 2.75→**2.68 s**、386.5→**301.5 KiB**、图片 187.4→**102.4 KiB**。
- **广州手记首屏封面延后**：`guangzhou-travel.html` 四张当天封面原本 47 ms 一起下载（143+75+75+131 KiB），而 Lantern 的悲观 LCP 图把所有节点当渲染阻塞串行处理，第四天那份 131 KiB 直接压到 LCP 上。`scripts/guangzhou-overview.mjs` 改为只给选中那天写 `src`／`srcset` + `eager` + `high`，其余三张写 `data-src`／`data-srcset`（保留 `sizes` 与宽高，占位与布局不变）；`assets/js/photo-journal.js` 新增 `hydrateDeferredCovers()`，模块求值时用 IntersectionObserver（`rootMargin: 0px`）观察，进入视口才挂 `src` 并置 `fetchpriority=low`，点击切换某天时 `select()` 改为 `high` 立即补下载。单页探针（移动 3 次中位数）：Performance 97→**98**、LCP 2,627→**2,327 ms**、总传输 448,272→**314,524 B**、图片请求 4→3；桌面 100 分不变。全量 A/B（`run-digest-late` 对 `run-gz-defer`）：移动广州手记 97→**98**、LCP 2.63→**2.33 s**、总传输 437.6→**307.0 KiB**、请求 11→10。断言告警 3→**2 条**（移动榜单 LCP、移动旅行 LCP，后者按要求保留），CLS 全表 0；`transferBudgets.local` 广州手记项收紧为移动 `total 352 / images 320`、桌面 `total 256 / images 240`。新增单测断言首张仍是 `src`+`eager`+`high`、其余只有 `data-src`；行为回归确认移动端首帧只请求 3 张、滚到底部补第 4 张、点最后一天正常切换，`.day-strip` 高度仍是 710／450 px。记录在 [共享视觉规则](../visual-rules.md)，方法与复现见 [Lighthouse CI 性能检测](../lighthouse-ci.md#广州手记首屏封面延后2026-12-07)。
- **移动端卡片封面补 240w 档**：预览原本只有 160／320／640／1280 四档，手机紧凑视图卡片在 412 px 视口下 96 px 宽、`sizes` 报 103 px × DPR 1.75 ≈ 181 设备像素，正好卡在 160 与 320 之间只能取 320，每张封面多花约 40% 字节。`rank/scripts/prepare-media.mjs` 增加 `medium`（`<hash>-240.webp`，质量 72／effort 4 与既有档位一致；预览目录与 `media-previews.json` 都是 `.gitignore` 的构建产物，`npm run build` 自动补齐），`imageSources.ts` 在 160w 与 320w 之间插入 `240w`，`vite.config.ts` 的 `board-cover-previews` 把 `medium` 透传给 `PlaceImage`。按渲染宽度实测：412×823 DPR 1.75 与 390×844 DPR 2 改用 240，360×740 DPR 3 仍取 320，1440 桌面仍是 160，`scrollHeight` 与改动前一致。同口径 A/B（`run-gz-defer` 对 `run-preview-240`）：移动榜单 Performance 93→**95**、总传输 301.5→**273.5 KiB**、图片 102.4→**74.2 KiB**、TBT 192→**155 ms**、SI 1.50→**1.38 s**；LCP 模拟值 2.68→**2.65 s**（只降 0.03 s，因为被削的四张 low 封面本就在 LCP 图之外、LCP 封面 7 KiB 在 21 ms 就下载完，剩下 2.3 s 是 Lantern 4× CPU 的主线程排队），但观测值 `observedLargestContentfulPaint` 由 340／355／487 ms 变为 319／321／330 ms（中位数 355→**321 ms**，且消掉 487 ms 长尾）。CLS 全表 0，断言告警仍 2 条无新增；`transferBudgets.local` 移动榜单按实测收紧为 `total 344 / images 96`。

## 2026-12-06 首屏样式阻塞链收敛

- **本地 Lighthouse 口径修正为 gzip**：`scripts/preview-site.mjs` 对 `.html/.css/.js/.mjs/.json/.svg/.xml/.txt` 在客户端接受 `gzip` 时压缩响应并补 `Content-Encoding`／`Vary`，按「路径 + mtime + 大小」缓存，视频音频 `Range` 保持明文。依据是线上 Pages 响应头实测 `Content-Encoding: gzip`——此前 `local` 数字把 401 KiB 原始 JS／129 KiB CSS 当成传输量，放大三倍以上。同一提交 `9fbf6a0` 移动榜单由 Performance 76／LCP 5.68 s／FCP 1.50 s 变为 **86／3.75 s／0.90 s**；2026-12-05—06 各表因此不可与新数字混比。
- **榜单首屏图片预取收敛**：`vNearbyImage` 的 `rootMargin` 由 `420px 0px` 收到 `0px`，首帧只请求进入视口的封面（16 张 301 KiB → 6 张 187 KiB），滚动时由 IntersectionObserver 补加载；卡片尺寸、`fetchpriority=high` 的唯一 LCP 封面与预加载均不变。160px 变体因请求集合受观测时机竞速影响出现 3.46／4.14 s 双峰，否决。
- **同口径全量 A/B（20 组合各 3 次中位数）**（`run-gzip-before` 对 `run-gzip-after`）：移动榜单 Performance 86→**90**、LCP 3.75→**3.38 s**、总传输 549→435 KiB、请求 44→36；桌面榜单 100、LCP 0.72→0.70 s、总传输 444→407 KiB、请求 48→41；其余 18 组合指标一致（移动旅行 96→95、LCP 2.85→2.93 s 属噪声）。CLS 全表 0。
- **传输预算重设**：`transferBudgets.local` 按本轮压缩实测中位数各留约 25% 余量重算（例如移动榜单 `total 544 / images 240 / js 168 / css 40 / requests 45`），断言告警 8→3 条且**无新增**：移动榜单 LCP 3.38 s、移动旅行 LCP 2.93 s、移动广州手记 LCP 2.63 s。
- **作废两条旧结论**：①「约 6.2 ms/KiB」是未压缩口径的拟合；②「LCP 由主线程决定」被 `cpuSlowdownMultiplier` 4→1 的对照否掉（TBT 166→3 ms，LCP 5.68→5.71 s）。机制上 Lantern 的 LCP 取「所有节点结束时间的最大值，排除低优先级图片节点」，故低优先级图片字节不进该指标。
- 验证：`vue-tsc --noEmit`、162 项单元测试、`_site` 产物上 Playwright 验收 119 项通过／7 项跳过。 [性能记录](BENCHMARK.md) [详细对照](../lighthouse-ci.md#本地压缩口径修正与榜单首屏图片预取收敛2026-12-06)
- **按入口合并阻塞样式表 + 字体提前 `preload`**：`rank/vite.config.ts` 新增构建后插件 `entry-style-coalesce`，对每个入口 HTML 按原有 `<link>` 顺序把该入口自己的 CSS 拼接成单个 `assets/styles-<hash8>.css`（级联顺序不变，原文件仍保留供运行时动态 CSS 注入），并把合并结果里的 `woff2` 提到 `<head>` 预加载。各入口链接数：`rank/` 10→2、`rank/guide/` 10→2、`rank/qa/` 6→2、`rank/updates/` 4→2、`rank/route/` 5→2（含未合并的主站 `site-console.css`）。合并文件与「按原顺序拼接」逐字节相同（118,642 B 校验通过）。`SKIP_ENTRY_CSS_MERGE=1` 可在构建时关闭，仅用于同口径 A/B。
- **同机 Chrome 159／local／20 组合各 3 次中位数**（`run-css-before` 对 `run-css-after`）：移动榜单 Performance 76→77、LCP 5.92→5.68 s、FCP 1.80→1.50 s、TBT 134→165 ms、请求 52→44、总传输 925→923 KiB；移动地图 98→**100**、LCP 1.80→1.35 s、请求 34→26；桌面榜单 98、LCP 1.12→1.08 s（FCP 0.40→0.66 s、TBT 13→6 ms）；桌面地图 98→99、LCP 1.03→0.99 s。CLS 全表 0。断言告警净减 2 条（移动榜单 FCP、移动地图 FCP 不再命中）；桌面榜单图片预算告警在前后两轮一致，属既有预算漂移。
- **两个否决项（已实测，勿再重复）**：① 把样式表改为非阻塞（`media=print` 换 `all`）时 FCP 可到 0.61 s，但 TBT 涨到 424 ms、LCP 反升 6.08 s——省下的只是把样式重算推到主线程窗口里；② 顺带把 `site-console.css`（13.3 KiB）并进合并文件更慢（LCP 6.15 s）。样式表必须保持阻塞，能做的只有把数量降到 1。
- 验证：`vue-tsc --noEmit`、162 项单元测试、`_site` 产物上 Playwright 验收 119 项通过／7 项跳过；375／768／1440 三档 `scrollHeight` 仍为 4233／3342／3283、首行卡片 rect 逐项一致，深链 `rank/#place-card-shanghai-shop-020` 与返回均正常，无 4xx 请求。 [性能记录](BENCHMARK.md) [详细对照](../lighthouse-ci.md#首屏样式阻塞链收敛2026-12-06)
- **首屏 JS 拆包与摘要延后（同日实测，未采纳并回退）**：先核对口径——首屏脚本 401 KiB 是本地不压缩的原始字节，gzip 后仅 129 KiB（24%），图片 301 KiB（55%）才是传输大头；但 LCP 由主线程决定，故仍试模块图。摘要改动态块后移动榜单 Performance 78–79、LCP 5.46 s、TBT 119 ms，却因 rolldown 把共享 preload 辅助函数放进 `tagPhysics` 块，手机端每页多下 85.5 KiB 装饰代码；改构建期 JSON 资源＋按需 `fetch` 后脚本 401→339 KiB、LCP 5.34 s、桌面 FCP 0.66→0.36 s，但 `design-system` 裂成 `design-system`(19.7)+`model`(95.0)，`model` 求值落在 FCP 之后使移动榜单 TBT 165→213 ms 越过阈值、Performance 77→76。装饰组件「可见时挂载」亦单独否决（LCP 双峰 5.61/6.30 s）。按「告警集合不得新增、Performance 不得下降」回退，`main` 保持在 `47332cc`。

## 2026-12-05 榜单／地图首屏瘦身

- **首屏布局减负两阶段实测，均否决**（无代码改动）：先按「让首屏之外的内容不参与首次布局」给 `.tier-row`／`.bottom-grid` 加 `content-visibility:auto` + `contain-intrinsic-size`，同机 Chrome 159／local／移动榜单 3 次中位数：Performance 76→74、LCP 5.93→5.92 s、FCP 1.80→2.61 s。主线程归因（`Performance.getMetrics` 5 次中位数 + trace）显示整页 `LayoutDuration` 451 ms、最大单次完整布局 368.8 ms 覆盖 1065 个 box，隐藏整个 `.tier-board` 只省 18 ms，参与布局的 box 从 1065 降到 917 时 `LayoutDuration` 仍 451±6 ms。再做首帧只挂第一档、`requestIdleCallback` 逐档补齐的原型（深链／返回／筛选强制全量，并对首屏之外的居间区块用 `visibility:hidden` 保住占位）：Performance 76、LCP 5.75 s、CLS 0.000，但累计主线程 1026→1176 ms、`LayoutDuration` 451→517 ms，LCP 降幅在本轮 ±0.2 s 噪声内，按约定不硬上并全部回退。两侧的原件、数据与视觉均未改动。 [性能记录](BENCHMARK.md) [详细对照](../lighthouse-ci.md#榜单首屏布局减负2026-12-05两阶段实测与负结果)
- **一个必须记录的误判陷阱**：隐藏第 3–5 档或整块榜单时移动榜单会显示 98 分／LCP 1.80 s，但那不是首屏变快——`site-lcp-resource` 审计里 LCP 元素已从首屏封面换成 `guide-entry` 的吉祥物图（无网络依赖，等于 FCP）。今后判断首屏减负必须同时核对 LCP 元素选择器，不能只看秒数。
- **首屏封面优先级收敛**（`319be48`）：诊断显示榜单 LCP 的元素渲染延迟约 387 ms、首屏 16 张图片在 loopback 下 240 ms 内全部取完，字节不是直接成因，抢占顺序才是。因此只把 `PlaceImage` 的非 LCP 封面由 `fetchpriority="auto"` 改为 `low`，首屏保留唯一 `high`（仍只给 `firstPhotoId` 卡片，`coverPreviews` 也只预加载这一张）。字节数完全不变，同机 Chrome 159／local／20 组合同口径 A/B：移动榜单 Performance 73→75、LCP 6.16→5.93 s、TBT 212→157 ms（不再命中 TBT 告警），桌面 FCP 0.68→0.40 s，地图两组合维持原状。
- **店单摘要改为构建期 digest**：`virtual:directory-summary` → `virtual:directory-digest`，只保留搜索、商圈对比、行程站数与保存行程复核所需的 `name/aliases/floor/status/operatingConfirmation/evidenceLabel/limited/inactive.reason` 与账号数量；完整店单依据仍由详情模块读取。跨档期一致性由 `rank/tests/directory-digest.test.mjs` 对全部地点／店铺与档期边界逐项比对（替换原 `directory-summary` 测试）。
- **行程条与清单弹窗拆分**：首屏只留 `.trip-plan-entry`／`.trip-plan-dock` 外壳并用 digest 计算站数；`TripPlanDialog`、`TripPlanArchive`、`TripJourney`、导出与分享面板按需加载，`DeferredFeature` 增加 `archive` 事件转发，弹窗首次打开后常驻、关闭只收起。
- **量化结果**（`_site` 首屏 script＋modulepreload＋stylesheet 直接引用，gzip 逐文件）：榜单 209.1→152.4 KiB、地图 190.2→133.0 KiB；最大单块 259.7 KiB／74.1 KiB gzip → 68.4／17.1。同机 Chrome 159／Lighthouse 13.6.0 local 模式对 `ea00490` 做 20 组合同口径 A/B（各 3 次中位数）：移动榜单 Performance 71→73、LCP 7.50→6.16 s、JS 593→401 KiB；移动地图 LCP 1.80 s 不变、JS 548→355 KiB；桌面榜单 96→98、LCP 1.34→1.14 s。官方基线仍为 Chrome 139 的 `e38550b`，不与之混比。 [性能记录](BENCHMARK.md)
- 验证：`vue-tsc --noEmit`、162 项单元测试、`_site` 产物上 Playwright 验收 119 项通过／7 项跳过；另以临时脚本在榜单、地图与公开路线页走通“选店 → 查看清单 → 保存／恢复行程 → 关闭后重开 → 清空”。Lighthouse local 20 组合已跑完（20/20 有效），移动榜单 LCP 仍高于 2.5 s，首屏图片与未使用 CSS 列为下一步。

## 2026-12-04 访问统计收尾

- **全站累计改为可持续增长**（同日后续）：归档基点 `domainBaseline`（2,434 @ 2026-12-03 14:43:34）加之后的同域 Umami Pageview，同步脚本每次读取基点至今的合计并写入 `rank/public/visits.json` 的 `domainTotal`/`domainUpdatedAt`，读数回退时保留最近一次成功值。页脚「总浏览」与弹窗「全站累计」都读该值，取不到时回退归档 2,434；页脚不再加载不蒜子，弹窗只用不蒜子抬高「总访客」。不蒜子现行 `site_pv` 2,280 已低于接续值，说明旧键被重置，因此不再作为全站累计来源。

- **页脚与历史弹窗统一读数**（`d1cf08e`）：黑色页脚只留「总浏览 + 访客统计截至」，详情移入按需加载的「历史访问统计」弹窗；交接前用同域实时读数抬高归档值、取不到时保留归档截面，全站累计与首页累计、总访客、近 7 天访客共用一套口径。读者端不出现统计服务名与「估算」字样。
- 文案与可访问性：卡片统一为「全站累计」，同步 QA 统计说明与 `visit-history-dialog` 用例；页脚按钮保持紧凑外观，点击区域维持 44px。
- 交接状态：`rank_home_open` 自 2026-12-03 12:06 起入库，早于该点 0 次；按归档接续封存 `combined_views` 841（775 + 交接前 Pageview 66），交接点 2026-12-04T17:39:05+08:00，事件区间 31 次。`rank/public/visits.json` 已生成 `active` 汇总（total 841，更新于 2026-12-04T17:49:15+08:00），页脚停止加载不蒜子，首页累计改为 841 加交接后打开事件。

## 2026-11-24 ～ 2026-12-01 性能与统计专项

- **全站 Lighthouse CI**（`ba96e66`，修复 record 问题 `c62b031`）：PR／部署后／手动／每周一线上四触发，10 页 × 移动桌面各 3 次取中位数，`lighthouse-history` 分支保存快照并做回退警告；初始基线与优化前对照见 `docs/lighthouse-ci.md`。
- **加载优化**（`e8d38f5`→`e38550b`）：webp 预览懒加载、首屏优先级与缓存命中（`e8d38f5`）；Vite 分屏三项优化使公开路线页首屏 JS 原始体积 917.9→257.6 KiB、QA 页 672.5→216.5 KiB（`rank/dist` 直接引用口径，未含动态请求）。
- **Umami 统计接入**（`d7fb319`）：手动 Pageview、事件白名单、退出统计与 DNT/GPC、逐页验收，SDK 提前到页面 load 事件前启动；接入前后 4 页对照（每页 +4 请求约 6.9 KiB）见 `docs/community.md`。
- 修复性能优化引入的显示错误（`9b59999`）；**Actions 部署提速**（`91a605b`）。
- 内容：12.7 白金与沸点重新链接（`407b8ac`）、25 年鑫耀与 CPSP 补录（`1ec69e9`）。

## 2026-11-14 ～ 2026-11-23 内容大爆发与栏目定型

- **文体生活合并**（`aec46a6`）：体育＋艺术栏目合一；cosplay 修图规范建档（`17f8215`）；ACL 赛事新增并同步 activities 上传规则（`5a969b0`）；米哈游访问与财复同盟补图（`3983457`）。
- **旅行内容批量上线**（11-19～22）：兰州武威与杭州手记发布＋精选原图入口（`9a5da8b`、`ca61150`、`475285f`）、慈溪短途旅行（`791118a`、`8fb1e42`）、广州与其他旅行图片（`38282ff`、`5c495e3`）、4—5 月生活记录（杭州、兰州、方舟，`ce26984` 等 3 次）、2—4 月四场活动（`87fa84e`）；随后兰州／杭州内容缩减（`63a7053`、`bb83aaa`）与视频删剪（`44da94c`）。
- **活动补齐防漏机制**：补登缺失 `event.json`（`2371bbb`、`d647425`）→ 从流程上解决新增活动容易漏 `event.json` 的问题（`0a149d0`）；活动命名统一规则（`3af65d9`）；快闪分类修正与三场新活动（`cd6811c`、`1e3a117`）；上港、BW 等活动图（`a4805fd`、`4987015`）；白金／伞咖／emi 桑／1999／沸点／华师中北等活动内容多轮（`d2e78bf` 等 5 次，11-22）。
- **「此刻的我」上线**（`6038bcc`）：首页新增阶段性自我记录卡片。
- **巡礼与旅行页**：圣地巡礼板块大更新＋日本旅行地图制作（`f5a3489`、`dc5369f`）、巡礼文档（`f45bd15`）、旅行页功能增加（`2d34d96`）、旅行手账更新模板改版（`5a97ab3`）、日本旅行页问题修正（`57af9d1`）。
- **视觉与体验**：个人主页背景改为黑川茜（`fbe4bc5`）；rank 组件漫画手帐／P5 风格重做（`fc0389b`）；页面切换过渡及转场多轮修复（`9dfd8b6`、`17fff1d`、`37d589d`、`9386790`）；初访者视角体验优化两轮（`7d10e95`、`9ce1121`）＋阅读感受优化（`ceb8514`）；导航与控制台可移动范围（`42a0414`）；鼠标指针 Q 版化（`2c7f13c`）；rank 默认展示调整与视图改版（`9d2a6f0`、`863b8dc`）；个人页内容体积缩减（`9e88362`）；命名前后统一（`5528c5f`）；携程往返机票查询验证上线（`a5ca1cc`）。

## 2026-11-02 ～ 2026-11-13 发布质量、隐私与 Night 模式

- **自动发布验收**（`2efbf6a`、`6797a57`）：verify 脚本 + Playwright 三视口验收，任一失败停止发布；同期清理临时副本、建立预览图流程（`0ba9a46`）。
- **按需加载两轮**（`35b9ae7`）：首页静态依赖 JS 原始体积 1086→947 KiB（原始体积非传输量）；发布目录原件分离实测 1774 MiB→约 262 MiB。
- **行程本机安全保存**（`e2da0fb`）：口令加密命名保存与恢复；选店改为有意的浏览模式（`3e091cb`）；心愿单／想要名单格式改进（`bff65c3`、`f733b06`）。
- **分享与城市指南**（`c20d4e2`）：手机阅读优化、分享入口与城市指南完善；页面与界面优化多轮（`7e264c5`、`68b250d`、`c166943`）。
- **Night 模式全面落地**（11-12）：切换与残留样式修正（`1430cff`、`6758b6a`）、控制台样式（`db905cc`）、黑夜样式连续调整（`1902ce9`）、链接方式更新（`5d26129`）、档位变化提醒（`0acb4f5`）、手机端优化与响应式测试（`cdc7df8`、`2347311`、`fd465a0`）。
- 榜单浏览与地点详情优化、首次进入提醒弹窗（`e2c59c8`）；**商圈对比**上线（`2680e94`）；侧边 tag 样式与控制台音乐、跨页背景音乐（`768278d`、`fbb4f73`）；二次元工具改进与右弹窗修复（`3d7b0ae`、`65d457b`）；活动记录上线并改用免 LFS 压缩视频发布（`580b20c`）；文档更新与验收修改（`3d6727c`、`a424ac4`、`0c8bd3a`）。

## 2026-10-24 ～ 2026-11-01 店单治理与行程规划起步

- **店单规则定型**（`162ae4d`）：停止营业历史单列、研究档案精简；苏州广州谷店一览调整（`53f672e`）；常规谷店卡片统一（`6023678`）。
- **上海商圈店单密集扩充**（10-26～31）：南京路百联（`9e3d3e0`）、五角场万达两遍核查（`6626196`、`2e95f8a`）、五角场百联多重搜索确认（`90a5698`）、南方百联与百联小提示（`d9af891`、`283c294`）、环球港与长宁巴黎春天初筛（`8965a08`）、美罗城与 TPY（`81a7070`）、鑫耀光环（`92c707d`）、长宁龙之梦（`63dc850`）、悦荟（`9b7ebde`、`75dc52d`）；合并店铺记录与图集路径修复（`d5375ee`）。
- **行程规划接入真实数据**（`34f1b93`）：店单与地图路线接入；商场营业时间带出处与打烊提醒（`cb40b38`）。
- 页面导航功能（`619e8e7`）、10 月新图片与新功能（`709ff5e`、`4e97369`）、footer 与 tag 微调（`b59afe4`）、网页小需求调整（`4469a00`）、布局更新（`589ce47`）。

## 2026-10-13 ～ 2026-10-20 移动体验与研究流程

- **手机端集中优化**（10-13～15）：图片滑动观看与搜索增强（`3f0fd81`）、手机页面连续多轮优化（`447f827`、`113d005`、`44b98c4`）、搜索导出优化（`2a39dff`）、隐私图片删减与加载加速（`f1499ea`）、阅读体验样式（`bde2f2f`）。
- **三城复核轮**（10-19～20）：苏州全面更新（`3be8088`）、上海新世界／华盛／世百／大悦城二次检查（`4863381`）、动漫星城与时尚天河图集（`fad8590`、`93f4580`）、苏州上海广州结构性复核（`499773f`）、地王广场网图（`f463fd3`）、沪苏穗 B 站视频章节补齐（`d6d1e58`）、已知小问题修正（`aff46c1`）。
- 店单展示规则更换＋人广谷店列表（`9452fa7`）、静安大悦城店单自动更新（`563b264`）、营业中判断标准更换（`830fc12`）、CI 自动记录排名更新（`3f03705`）、上海大部分商圈视频定位（`33b89cb`）、部分图片视频压缩提交（10-09 多次）。

## 2026-10-01 ～ 2026-10-10 漫画风、像素人与主站重构

- **漫画手帐视觉基线**（10-01～03）：榜单漫画风（`36ec7b9`、`0246fb1`）、统一页头与像素角色条（`19466ea`）、像素人／角色立绘系列约 10 次提交 →「大更新，主要是像素人和样板」（`062b821`）。
- **主站重构**（`3980753`）：重构主站资源目录与活动元数据管理、精简 md 数量（`b13f243`）——现 `content/` + `scripts/` 结构的起点；上海店铺内容（`4b61722`）。
- 图片视频预览优化（`84ad901`）、排行标准增加与首页风格（`ed36698`）、社交媒体收集动漫星城店铺信息（`5480378`）、谷店一览与排名修改（`e406c5f`）、上海快闪实拍上传（10-09 多次）、部署问题修复（`838fcd7`）、样式与图片小改（`b8448af`、`a2b83b1`）。

## 2026-09-18 ～ 2026-09-30 榜单奠基

- **从零建站**（09-18～19）：空榜单＋导出＋Pages 部署（`c1a690a`）→ 图片榜单＋独立地图与视频指南（`073cddd`、`afd5f80`）→ 访问计数、反馈页与榜单留言（`530fca8`）。
- **内容奠基大提交**（09-20）：上海与广州具体评价一次性写入（`d6066cd`，提交语“工作量巨大”）；店铺按城市分组、精简字段定型；地图组件多轮迭代（09-19～23）、tag 补充与评级更新（`2bb8ab2`）。
- 更新机制优化（`77dd8e7`）与** Actions 自动更新 updates.json**（`99e7fe3`）；网图与站内可播放视频引入（`5105bb4`）、details 详细评价更新美化（`7a04ed4`、`a580b6b`）、苏州内容上线与图集规范化（`8f87a23`、`e61d10c`、`d249ddd`）、「大更新」（`1045821`）、网页细节修改（`08e5158`）。

---

## 记录规范

- 触发：功能上线、技术改进、规范/口径变更、有量化数字的优化（见 DEVELOPMENT_PRINCIPLES「更新触发条件」）。
- 格式：日期段标题 + 分组条目；数字必须带口径（如“原始体积”“中位数”）与出处（提交号或文档）；失败与回退也如实记录（参照 `docs/maintenance/ci-retrospective-2026-11-18.md`）。
- 聚合原则：同主题连续小步（“继续优化”“改错”类）合并为一条并标注代表提交号；里程碑式内容提交保留原意；素材级提交按轮次归行。
- 重大技术决策不在这里展开，链接对应 ADR。
