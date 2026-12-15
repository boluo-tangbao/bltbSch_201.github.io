# Lighthouse CI 性能检测

## 自动运行

| 触发 | 测试内容 | 报告位置 |
| --- | --- | --- |
| 向 `main` 发起或更新 Pull Request | 构建 PR 合并候选提交，组装 `_site/` 后审计。 | PR 的 **Checks** → **Lighthouse CI** |
| 推送 `main` | 部署成功后启动独立工作流，按原运行的产物 ID 取得实际发布包，核对构建 SHA 后审计。 | **Lighthouse after Pages deployment** → **Lighthouse on the Pages build** |
| 手动运行 | Actions → **Lighthouse CI** → **Run workflow**。`local` 构建选定分支，`online` 审计当前部署。 | 对应运行的 **Summary** |
| 每周一 18:17 UTC | 对 `configure-pages` 返回的 HTTPS 基址运行线上审计。 | **Lighthouse CI** → **Lighthouse on live Pages** |

工作流沿用实际 Pages 子路径、榜单构建和站点组装。主分支复用已打包文件，避免二次构建。线上审计包含 Pages 的 CDN、响应压缩及第三方请求，其中 Umami SDK 保持加载和执行，收集请求由 Lighthouse 拦截。本地模式用同一预览服务器，通过 Chrome 的解析规则屏蔽外部域名并禁用代理，减少外部域名带来的波动。候选构建使用公开站点资源，百度地图部署配置由正式构建注入。 [Umami 性能对比与隔离说明](community.md)

发布工作流在榜单构建前恢复按素材及编码配置保存的预览缓存。素材内容变化时生成新的预览，发布包沿用当前素材清单。1440／390／320px 的发布前验收使用两个 Playwright worker。Lighthouse 所需的产物 ID、构建 SHA、Pages 基址和地图配置标志单独存入 Actions 附件。

每个页面分别以 Lighthouse 的移动默认配置和桌面节流配置冷加载三次。每项指标与每类资源独立取中位数，LCP 元素、资源 URL 和诊断选用 LCP 居中的那次运行。报告中的 `site-lcp-resource` 从 Lighthouse 追踪提取对应图片 URL，文字 LCP 的资源栏可以为空。`diagnostics.json` 还记录三次独立测量、主要请求以及线上外部请求的状态和传输量。

更新 `@lhci/cli` 锁定版本时，复测两个设备的自定义 LCP 审计，确认文字节点和图片 URL 仍可读取。

运行页的 **Summary** 列出核心指标、预算警告和历史变化。**Artifacts** 中的 `lighthouse-local-<attempt>` 或 `lighthouse-online-<attempt>` 保存三次 HTML、JSON、LHCI 断言、摘要及快照，保留 30 天。下载后可双击 HTML 查看请求链、首屏截图和布局偏移。性能指标或预算超限只发表警告。构建失败、路由失效、Lighthouse 执行错误、浏览器或报告不完整会使相应审计作业失败并显示原因。Pages 部署依赖原有构建及验收作业。

## 指标、预算和回退阈值

配置集中在 [config.mjs](../scripts/lighthouse/config.mjs)。`pages` 中的路径相对于 Pages 基址，`''` 对应首页。`metrics` 保留统一优化目标。

| Performance | LCP | FCP | CLS | TBT | Speed Index |
| ---: | ---: | ---: | ---: | ---: | ---: |
| ≥90 | ≤2.5 s | ≤1.8 s | ≤0.1 | ≤200 ms | ≤3.4 s |

`transferBudgets.local` 按页面及设备限制总传输、图片、JS、CSS 和请求数。字节类预算单位为 KiB，`requests` 是请求个数。例如 `transferBudgets.local['rank/'].mobile.total` 是移动榜单的总传输上限。预算以当前实测中位数为基准，保留约 25% 余量后按适合的单位向上取整（2026-12-06 起本地预览对文本资源走 gzip，预算即压缩后字节）。`transferBudgets.online` 使用相同结构，待积累同环境线上测量后可设置独立预算。两种模式都运行相同的核心指标目标和历史回退比较。

`regression.thresholds` 支持调整相对变化和绝对变化。默认检测 LCP 同时增加超过 20% 和 500 ms、Performance 下降超过 5 分、总传输增加超过 20%、CLS 增加超过 0.05，以及 TBT 同时增加超过 25% 和 75 ms。增加或减少的方向可通过 `direction` 配置，时间型绝对阈值单位为毫秒。单条可比历史会展示差值，至少两条独立工作流的可比历史才触发回退警告。候选取三次的中位数，并须同时超过历史中位数和大多数历史快照的阈值。`minBaselines` 和 `window` 调整历史样本数。

## 持久历史和可比性

主分支成功的本地产物审计，以及默认分支成功的线上审计，由独立写入作业将快照存到 `lighthouse-history` 分支的 `history.json`。每种模式保留最新 12 次供自动比较，分支的 Git 提交保留更早快照。写入作业只下载小型 JSON，使用 GitHub 提供的令牌。PR 使用只读令牌，并在 Checks 摘要中以精确的 PR 基准 SHA 提供差值。缺少对应记录时显示原因。

在线审计会在开始和结束分别读取部署产物 `lighthouse-version.json`。旧部署缺少版本文件时仍生成报告，摘要标记待测 SHA 未知，跳过历史比较和归档。审计期间的部署变化会报告执行失败。比较会核对模式、站点基址、运行器和架构、Chrome 主版本、Lighthouse 与 LHCI 版本、设备／节流设置和适用的地图构建选项。Windows 实测初始基线与 Ubuntu Actions 历史分开。

2026-11-28 本机试跑能访问线上首页，三个移动端样本均超过 Lighthouse 加载时限，且报告记录了未完成的资源请求。本机试跑随后结束，原始样本见 `test-results/lighthouse/online-20261128/`。上线此配置后，可在 Actions 手动运行 `online`，确认 20 个组合均采集完整、摘要显示实际部署 SHA，且历史归档作业成功。

## 本地复测

在仓库根目录用 PowerShell 和 Node.js 24 执行。已生成同一提交的 `_site/` 时，从安装 Lighthouse CI 开始。移动和桌面审计串行执行，避免同机同时运行其他重负载测试。

```powershell
$env:SITE_BASE = '/bltbSch_201.github.io/rank/'
npm --prefix rank ci
npm --prefix rank run build
$env:SITE_BASE = '/bltbSch_201.github.io/'
node scripts/assemble-site.mjs

npm --prefix scripts/lighthouse ci
$env:CHROME_PATH = 'C:\Path\To\chrome.exe'
node scripts/lighthouse/run.mjs
node --test scripts/lighthouse/comparison.test.mjs
```

把 `CHROME_PATH` 设置为本机 Chrome 或 Chromium 的可执行文件路径。报告写入 `test-results/lighthouse/run-*/`。复测线上可运行 `node scripts/lighthouse/run.mjs --online https://boluo-tangbao.github.io/bltbSch_201.github.io/`。 [Lighthouse CI 配置文档](https://github.com/GoogleChrome/lighthouse-ci/blob/v0.16.0/docs/configuration.md)

## 当前初始基线

2026-11-28 对 `e38550b4009130bb9cf84eaa814d6f27c372bbea` 的实际 `_site/` 产物完成 60 次审计。浏览器为 Windows x64 的 Chrome 139.0.7207.2，审计运行于 Node.js 24.22.3、LHCI 0.16.0、Lighthouse 13.6.0，榜单使用本机 Node.js 25.9.0 构建。测试使用 `/bltbSch_201.github.io/` 子路径、回环预览和 Chrome 外部域名隔离。榜单未注入百度地图部署配置。初始基线保留在此文档，原始 HTML、JSON、诊断及快照位于本地 `test-results/lighthouse/run-C1Nz2t/`。表中资源列单位为 KiB。

| 设备 | 页面 | 路径 | 有效运行 | Performance | LCP | FCP | CLS | TBT | SI | 总传输 | 图片 | JS | CSS | 请求数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 移动端 | 首页 | / | 3/3 | 100 | 1.38 s | 1.38 s | 0.000 | 25.0 ms | 1.45 s | 627.6 | 504.1 | 41.5 | 51.3 | 24 |
| 移动端 | 逛店榜单 | rank/ | 3/3 | 62 | 6.93 s | 5.58 s | 0.000 | 72.2 ms | 5.58 s | 1025.5 | 216.1 | 586.6 | 132.1 | 46 |
| 移动端 | 商圈地图 | rank/guide/ | 3/3 | 67 | 5.11 s | 5.11 s | 0.000 | 130.1 ms | 5.11 s | 808.1 | 67.3 | 541.4 | 111.4 | 31 |
| 移动端 | 城市指南 | rank/cities/ | 3/3 | 100 | 1.06 s | 1.05 s | 0.000 | 64.0 ms | 1.05 s | 48.3 | 0.0 | 24.5 | 18.5 | 8 |
| 移动端 | 活动记录 | activities.html | 3/3 | 100 | 1.36 s | 1.36 s | 0.000 | 1.5 ms | 1.36 s | 485.7 | 232.1 | 50.6 | 41.5 | 23 |
| 移动端 | 文体生活 | culture.html | 3/3 | 99 | 2.16 s | 1.28 s | 0.000 | 0.0 ms | 1.28 s | 191.3 | 86.3 | 39.7 | 41.5 | 18 |
| 移动端 | 二次元 | anime.html | 3/3 | 100 | 1.28 s | 1.28 s | 0.000 | 0.0 ms | 1.28 s | 287.1 | 180.8 | 39.7 | 41.5 | 19 |
| 移动端 | 旅行 | travel.html | 3/3 | 95 | 2.93 s | 1.35 s | 0.000 | 0.0 ms | 1.35 s | 415.5 | 314.7 | 38.3 | 48.5 | 18 |
| 移动端 | 广州旅行手记 | guangzhou-travel.html | 3/3 | 96 | 2.78 s | 1.21 s | 0.000 | 0.0 ms | 1.21 s | 460.3 | 420.7 | 15.9 | 14.7 | 10 |
| 移动端 | 日本旅行 | japan-travel.html | 3/3 | 100 | 1.51 s | 1.51 s | 0.003 | 26.0 ms | 1.51 s | 201.4 | 0.0 | 64.9 | 42.8 | 16 |
| 桌面端 | 首页 | / | 3/3 | 95 | 1.53 s | 0.33 s | 0.000 | 0.0 ms | 0.44 s | 1766.1 | 1642.6 | 41.5 | 51.3 | 29 |
| 桌面端 | 逛店榜单 | rank/ | 3/3 | 94 | 1.31 s | 1.09 s | 0.000 | 0.0 ms | 1.09 s | 962.4 | 153.1 | 586.6 | 132.1 | 51 |
| 桌面端 | 商圈地图 | rank/guide/ | 3/3 | 96 | 1.21 s | 0.97 s | 0.001 | 16.0 ms | 0.97 s | 915.7 | 107.2 | 541.4 | 111.4 | 32 |
| 桌面端 | 城市指南 | rank/cities/ | 3/3 | 100 | 0.34 s | 0.28 s | 0.000 | 0.0 ms | 0.28 s | 50.6 | 2.3 | 24.5 | 18.5 | 10 |
| 桌面端 | 活动记录 | activities.html | 3/3 | 100 | 0.75 s | 0.33 s | 0.001 | 0.0 ms | 0.33 s | 523.1 | 269.5 | 50.6 | 41.5 | 26 |
| 桌面端 | 文体生活 | culture.html | 3/3 | 100 | 0.52 s | 0.32 s | 0.000 | 0.0 ms | 0.32 s | 193.6 | 88.6 | 39.7 | 41.5 | 20 |
| 桌面端 | 二次元 | anime.html | 3/3 | 100 | 0.52 s | 0.33 s | 0.000 | 0.0 ms | 0.34 s | 289.4 | 183.2 | 39.7 | 41.5 | 21 |
| 桌面端 | 旅行 | travel.html | 3/3 | 100 | 0.50 s | 0.33 s | 0.000 | 0.0 ms | 0.36 s | 345.8 | 245.0 | 38.3 | 48.5 | 21 |
| 桌面端 | 广州旅行手记 | guangzhou-travel.html | 3/3 | 100 | 0.48 s | 0.28 s | 0.000 | 0.0 ms | 0.28 s | 245.7 | 206.1 | 15.9 | 14.7 | 10 |
| 桌面端 | 日本旅行 | japan-travel.html | 3/3 | 100 | 0.54 s | 0.37 s | 0.002 | 0.0 ms | 0.37 s | 203.7 | 2.3 | 64.9 | 42.8 | 18 |

20 个页面和设备组合中，4 个移动端组合触发目标警告，桌面端全部达到六项初始目标。移动榜单及地图的 FCP 分别为 5.58 秒和 5.11 秒，Lighthouse 均报告渲染阻塞请求；两页的 JS 首次传输分别约 587 KiB 和 541 KiB。榜单的 LCP 对应“南京路百联”封面，地图的 LCP 元素是标题“从全国，到一座城”。两页应优先缩短首屏渲染链，榜单还可验证让封面更早被浏览器发现的收益。

移动旅行入口和广州手记的 LCP 分别为 2.93 秒与 2.78 秒，对应“大佛寺”与“从祠堂到夜街”的图片。桌面首页图片传输约 1.60 MiB，占首次总传输约 93%。可根据报告中的实际图片 URL 和尺寸调整首屏图片交付，保留日本旅行原字节图片的既有规则。

旧基线使用了不同的代码及联网策略，当前数据不能用于量化此前改动的提速幅度。

## 历史基线（修改前）

2026-11-27 对提交 `407b8ac` 重新构建的 `_site/` 实测。环境为 Windows、无头 Chrome 139、Lighthouse CI 0.16.0 和 Lighthouse 13.6.0。预览使用项目的 Pages 子路径与本地 HTTP 服务，含 Lighthouse 默认模拟节流。本地服务的响应和线上 Pages 的压缩、CDN、缓存及第三方服务可用性存在差异（其中压缩差异已于 2026-12-06 补齐，此前各表的 JS／CSS 字节为原始未压缩值，不与之后的数字混比）。榜单构建未注入部署用的百度地图配置。与后续数据比较时建议使用相同浏览器和运行环境。

原始记录位于本地 `test-results/lighthouse-baseline-407b8ac/` 的 `mobile/.lighthouseci/` 和 `desktop/.lighthouseci/`，每次运行分别保存 HTML 和 JSON。下面的路径相对于站点基址。

| 设备 | 页面 | 路径 | 有效运行 | Performance | LCP | CLS | TBT | 未达标项目 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| 移动端 | 首页 | / | 3/3 | 100 | 1.36 s | 0.000 | 6.5 ms | 达标 |
| 移动端 | 逛店榜单 | rank/ | 3/3 | **57** | **9.70 s** | 0.000 | 132.5 ms | Performance、LCP |
| 移动端 | 商圈地图 | rank/guide/ | 3/3 | **61** | **6.31 s** | 0.000 | 97.0 ms | Performance、LCP |
| 移动端 | 城市指南 | rank/cities/ | 3/3 | 100 | 1.29 s | 0.000 | 39.0 ms | 达标 |
| 移动端 | 活动记录 | activities.html | 3/3 | 98 | 1.36 s | 0.092 | 0.5 ms | 达标 |
| 移动端 | 文体生活 | culture.html | 3/3 | 91 | **3.04 s** | **0.109** | 45.0 ms | LCP、CLS |
| 移动端 | 二次元 | anime.html | 3/3 | 100 | 1.29 s | 0.000 | 18.0 ms | 达标 |
| 移动端 | 旅行 | travel.html | 3/3 | **81** | **5.11 s** | 0.000 | 25.0 ms | Performance、LCP |
| 移动端 | 广州旅行手记 | guangzhou-travel.html | 3/3 | 96 | 2.38 s | 0.080 | 0.0 ms | 达标 |
| 移动端 | 日本旅行 | japan-travel.html | 3/3 | 91 | 1.51 s | **0.188** | 17.6 ms | CLS |
| 桌面端 | 首页 | / | 3/3 | 95 | 1.53 s | 0.000 | 0.0 ms | 达标 |
| 桌面端 | 逛店榜单 | rank/ | 3/3 | 90 | 1.65 s | 0.000 | 24.0 ms | 达标 |
| 桌面端 | 商圈地图 | rank/guide/ | 3/3 | 92 | 1.50 s | 0.001 | 17.0 ms | 达标 |
| 桌面端 | 城市指南 | rank/cities/ | 3/3 | 100 | 0.31 s | 0.000 | 0.0 ms | 达标 |
| 桌面端 | 活动记录 | activities.html | 3/3 | **77** | 0.78 s | **0.588** | 0.0 ms | Performance、CLS |
| 桌面端 | 文体生活 | culture.html | 3/3 | 98 | 0.66 s | 0.091 | 0.0 ms | 达标 |
| 桌面端 | 二次元 | anime.html | 3/3 | 99 | 0.68 s | 0.074 | 0.0 ms | 达标 |
| 桌面端 | 旅行 | travel.html | 3/3 | 99 | 0.91 s | 0.000 | 0.0 ms | 达标 |
| 桌面端 | 广州旅行手记 | guangzhou-travel.html | 3/3 | **78** | 0.49 s | **0.612** | 0.0 ms | Performance、CLS |
| 桌面端 | 日本旅行 | japan-travel.html | 3/3 | **80** | 0.37 s | **0.445** | 0.0 ms | Performance、CLS |

### 主要瓶颈与优化建议

1. **移动端榜单和商圈地图的首屏渲染。** 榜单 LCP 9.70 秒，三次范围 9.48–11.81 秒。LCP 是「南京路百联」卡片封面，现有高优先级设置生效，初始 HTML 中仍无法发现该图。商圈地图 LCP 6.31 秒，候选元素是「从全国，到一座城」标题。两页在首屏都请求约 262 KiB 的浏览模块、215 KiB 的素材索引模块和 124 KiB 的共享模块，均为资源原始体积。建议让默认首屏卡片和封面在初始文档可发现，延后载入仅在详情及打开原图时使用的数据，并用报告验证拆分首屏与工具面板样式的效果。
2. **桌面端异步内容进入后发生位移。** 广州手记 CLS 0.612，活动记录 0.588，日本旅行 0.445。日本旅行移动端也达到 0.188。报告分别标出手记主内容、活动列表区和日本旅行索引或出处区发生移动。建议为活动筛选与首排、手记首张图文、地图和说明区预留与最终状态相符的空间，或在组装时输出稳定的首屏结构。日本旅行可用占位容器维持原字节照片策略。
3. **移动端旅行和文体生活的封面发现偏晚。** 旅行页首张大佛寺封面使用懒加载，LCP 三次在 2.08–5.19 秒之间，中位数 5.11 秒，图片诊断估算该页约有 784 KiB 的传输缩减空间。建议将首屏确认为 LCP 的封面改为优先请求，校对 `sizes` 与实际显示宽度，其余封面继续按需加载。文体生活的首屏活动封面要等约 153 KiB 的活动清单到达才插入，移动端 LCP 为 3.04 秒、CLS 为 0.109。建议在构建时输出首条预览或先提供精简索引，并为预览卡片保留空间。

20 个组合中 8 个存在未达标指标，全部组合的 TBT 中位数均在目标内。上述体积和节省量来自本地 Lighthouse 诊断，实际收益需在改动后复测。

## rank 多页面资源拆分（2026-11-27—28）

在现有五个 Vite 入口上拆分依赖，没有新增城市入口或改变稳定地点链接。普通 QA 页只加载建议表单；同时带有 `place`、`shop` 参数时，页面先显示，再加载纠错上下文。加载中与失败时禁止提交不完整的纠错信息，失败可刷新重试，无效店铺恢复普通建议表单。

公开路线使用 `scripts/route-catalog.mjs` 生成的字段白名单，保留地点、位置、楼层及营业判断所需事实。账号只保留存在性标记，不携带账号地址；不提前按构建日期过滤快闪，仍在浏览器使用中国时区日期判断。公开路线点击“管理想逛清单”才加载完整行程工具及其所需数据。原始店单、来源和日期均保持不变。

样式维护边界：

- 现有基础样式文件保留公共规则；`src/styles/pages/board-*.css` 和 `map-*.css` 分别由榜单、地图入口导入。片段紧邻对应基础文件，保持原有层叠顺序。
- `src/styles/detail.css` 随 `PlaceDetail.vue` 加载；`src/styles/export.css` 随 `ExportPanel.vue` 加载，并先于 `export-poster.css`。
- 跨组件的昼夜主题规则仍共用，避免切换主题或关闭弹窗后外观变化。工具入口按钮保留首屏样式，工具主体按实际使用加载。
- 检查重复覆盖，仅移除同条件下两处完全相同的规则（角色悬停、手机搜索框字号）；保留响应式和主题的有意覆盖，不按选择器重复就删除规则。

下面统计修改前后 `rank/dist` 各 HTML 直接引用及预加载的 JS、CSS，单位 KiB；gzip 为逐文件本地估算。不含图片、字体、站点公共脚本及后续动态请求，不能等同于完整网络流量或 LCP 提速比例。

| 页面 | JS 原始体积：前 → 后 | CSS 原始体积：前 → 后 | JS＋CSS gzip：前 → 后 |
| --- | ---: | ---: | ---: |
| 榜单 | 558.5 → 558.8 | 156.6 → 117.4 | 210.4 → 204.3 |
| 地图 | 513.9 → 514.2 | 152.7 → 96.8 | 194.9 → 185.4 |
| 公开路线 | 917.9 → 257.6 | 135.9 → 62.7 | 271.8 → 92.9 |
| 问答／反馈 | 672.5 → 216.5 | 117.1 → 62.2 | 199.7 → 88.0 |
| 更新记录 | 228.4 → 228.4 | 110.3 → 58.4 | 96.6 → 86.5 |

主要收益集中在 QA 和路线入口；榜单与地图本轮主要减少 CSS，原有浏览逻辑和首屏数据仍有优化空间。本轮未重测 Lighthouse 秒数，也未发布到线上。

### 本轮验证

本地运行环境为 Windows、Node.js 25.9.0、Edge；CI 仍使用项目规定的 Node.js 24。完整构建与 154 项单元测试通过；随后收紧路线字段后，对营业判断、路线和导航再跑的 30 项针对性单测、最终类型检查及生产构建通过。精简路线数据与完整数据按全部地点／店铺、多个档期边界逐项比较，结果一致。

浏览器完成 24 项针对性检查：新增入口加载与昼夜布局 12 项、导出 6 项、纠错 3 项、行程 3 项。覆盖 390／1440px、延迟加载、失败后刷新、无效链接、纠错提交参数、路线去重与加入清单、行程工具打开／关闭，以及弹窗关闭后按钮样式。手机昼夜截图已人工查看；修改前后主要元素计算样式对比一致，路线页新增的管理按钮除外。测试没有实际向 GitHub 提交内容。

修正测试夹具的两个共享 CSS 路径替换，并让纠错／行程用例正常关闭已有的“出发前留意”弹窗、展开清单入口。行程日期测试改为仅固定日期而保留真实计时器，移除重复的模拟时钟下截图步骤。最后一组 6 项用例均输出 `ok`，但 Windows 测试服务收尾进程未自动退出，已手动停止，未将其记作正常退出的完整测试运行。另有旧 `guide.spec.ts` 仍断言已不存在的标题“下一站，去哪逛？”，本轮没有改写该旧整套用例；不宣称全量浏览器测试通过。

## 首屏店单 digest 与行程弹窗拆分（2026-12-05）

针对 2026-11-28 基线中移动榜单 LCP 仍为 6.93 s、地图 5.11 s（首屏需先下载约 587／541 KiB JS）的问题，本轮只动首屏依赖，不改数据与业务规则：

- 店单摘要收敛为构建期 digest：原来随首屏注入的摘要保留 `note`、`description`、`pendingReview`、账号对象等字段，单独压缩仍约 68 KiB gzip；digest 只留搜索、对比与行程判断所需的 `name/aliases/floor/status/operatingConfirmation/evidenceLabel/limited/inactive.reason/accountCount` 与 `checkedAt`，完整依据仍由详情模块读取。跨档期搜索／对比／行程一致性由 `rank/tests/directory-digest.test.mjs` 逐项比对。
- 行程条与清单弹窗拆分：首屏只保留 `.trip-plan-entry`／`.trip-plan-dock` 外壳（读 digest 计算站数），`TripPlanDialog`、`TripPlanArchive`、`TripJourney`、导出与分享面板改为按需加载；弹窗首次打开后常驻，关闭只收起，恢复行程后再次调用其 `open()`。

同一 `_site` 产物直接引用（script＋modulepreload＋stylesheet 链接，gzip 逐文件计算）对照：

| 页面 | 文件数 | 原始体积 | gzip |
| --- | --- | --- | --- |
| 移动榜单 `rank/` | 29 → 29 | 696.0 → 501.6 KiB | 209.1 → 152.4 KiB |
| 商圈地图 `rank/guide/` | 26 → 25 | 630.6 → 435.4 KiB | 190.2 → 133.0 KiB |

`rank/` 首屏最大单块由 259.7 KiB（74.1 KiB gzip，含整份店单摘要）降为 68.4 KiB（17.1 KiB gzip，含 digest 与行程条外壳）；清单弹窗、本机行程与完整行程模块不再出现在 modulepreload 列表中。

### Lighthouse 同口径 A/B（2026-12-05）

为排除浏览器版本差异，用 `git worktree` 在 `ea00490` 重建改动前产物（同一台机器、Chrome 159、Lighthouse 13.6.0、LHCI 0.16.0、local 模式、`loopback-only-v1`、每组合 3 次冷加载取中位数），与本次 `_site` 逐组合比较，20/20 有效。浏览器主版本仍与 2026-11-28 官方基线（Chrome 139）不同，因此下表只作本次前后的同环境对照，官方基线保持不变。

| 组合 | Performance | LCP | FCP | TBT | JS | 总传输 |
| --- | --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 71 → 73 | 7.50 → 6.16 s | 1.80 → 1.80 s | 214 → 212 ms | 593 → 401 KiB | 1120 → 925 KiB |
| 移动地图 `rank/guide/` | 98 → 98 | 1.80 → 1.80 s | 1.80 → 1.80 s | 47 → 50 ms | 548 → 355 KiB | 817 → 621 KiB |
| 桌面榜单 `rank/` | 96 → 98 | 1.34 → 1.14 s | 0.40 → 0.68 s | 17 → 20 ms | 593 → 401 KiB | 1014 → 820 KiB |
| 桌面地图 `rank/guide/` | 98 → 98 | 1.18 → 1.04 s | 0.40 → 0.65 s | 0 → 0 ms | 548 → 355 KiB | 857 → 661 KiB |

其余 16 个组合的 Performance 与 LCP 在噪声范围内不变（首页、城市指南、活动、文体、二次元、旅行、手记、日本旅行均在 92–100 分）。移动榜单仍是本轮主战场：LCP 6.16 s、TBT 212 ms，Lighthouse 诊断指向渲染阻塞约 1.2 s、约 60 KiB 未使用 CSS 与约 169 KiB 图片传输可省；首屏图片总量 301 KiB 与 52 个请求是下一步重点。地图的 LCP 等于 FCP（1.80 s，恰在 ≤1.8 s 阈值上），本轮减字节未改变该下限。移动旅行（3.38 s）与广州手记（2.78 s）的图片 LCP 与本轮改动无关，维持原状。

移动榜单的 LCP 元素仍是「上海 · 南京路百联」封面（320w，约 12 KiB）；预加载已生效，但卡片插入与其余首屏图片争用带宽使 LCP 落在 6.16 s。TBT 与 FCP 的下限由首屏 CSS/JS 链决定，减少字节后并未同步下降，说明后续应改为**减少首屏必须下载的内容**（首屏图片数量、未使用 CSS），而不是继续压缩同一批文件。

验证：`vue-tsc --noEmit`、162 项单元测试、`_site` 产物上的 Playwright 验收 119 项通过／7 项跳过，另用临时脚本在榜单、地图与公开路线页走通“选店 → 查看清单 → 保存／恢复行程 → 关闭后重新打开 → 清空”并确认无控制台错误。Lighthouse local 模式 20 组合已跑完（3 次中位数，20/20 有效）：本次报告在忽略提交的 `test-results/lighthouse/run-8x8RWe/`，改动前对照由临时 `git worktree` 在 `ea00490` 重建后测得，用完已删除。

### 首屏封面优先级收敛（2026-12-05）

先看诊断再动手：`lcp-breakdown-insight` 显示榜单 LCP 的 TTFB 3.6 ms、资源加载延迟 10.9 ms、加载耗时 13.9 ms，而元素渲染延迟约 387 ms；`network-requests` 显示 16 张首屏图片共 308 KiB 全部在 240 ms 内取完，LCP 封面（320w，12 KiB）本身只用了 5 ms。也就是说本地 loopback 下图片字节不是 LCP 的直接成因，节流模拟放大的是主线程渲染工作与首屏请求的抢占顺序。

据此只做一件最小且可回退的事：`PlaceImage` 的非 LCP 封面由 `fetchpriority="auto"` 改为 `low`，首屏保留唯一 `high`（`priority` 仍只给 `firstPhotoId` 卡片的封面，`vite.config.ts` 的 `coverPreviews` 也只预加载这一张）。改动后 Chrome 不再把首屏其余 4 张 320w 封面与站徽标为 High，LCP 封面在带宽竞争里排到前面。

同机、同 Chrome 159、同 local 模式对上一轮产物（`ea77265`，即 `run-8x8RWe`）逐组合比较，20/20 有效：

| 组合 | Performance | LCP | FCP | TBT | 总传输 | 图片 |
| --- | --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 73 → 75 | 6.16 → 5.93 s | 1.80 → 1.80 s | 212 → 157 ms | 925 → 925 KiB | 301 → 301 KiB |
| 桌面榜单 `rank/` | 98 → 98 | 1.14 → 1.12 s | 0.68 → 0.40 s | 20 → 15 ms | 820 → 820 KiB | 196 → 196 KiB |
| 移动地图 `rank/guide/` | 98 → 98 | 1.80 → 1.80 s | 1.80 → 1.80 s | 50 → 45 ms | 621 → 621 KiB | 67 → 67 KiB |
| 桌面地图 `rank/guide/` | 98 → 98 | 1.04 → 1.04 s | 0.65 → 0.65 s | 0 → 0 ms | 661 → 661 KiB | 107 → 107 KiB |

字节数完全不变，只有顺序变化带来移动榜单 LCP −223 ms、TBT −55 ms；其余 16 个组合在噪声范围内。断言集合同步收敛：移动榜单不再命中 TBT 阈值告警（157 ms < 200 ms），Performance／LCP／FCP 仍是已知欠账。

结论：**首屏图片的剩余空间在“数量”而不在“体积”**——16 张共 308 KiB 里可省的主要是同时段并发数；真正的下一步杠杆仍是减少首屏必须下载并参与布局的内容（约 60 KiB 未使用 CSS、9 个渲染阻塞样式表、首屏组件的静态引入）。报告在 `test-results/lighthouse/run-cover/`。

## 榜单首屏布局减负（2026-12-05）：两阶段实测与负结果

原计划按「先让首屏之外的内容不参与首次布局与绘制」下探 LCP：阶段 A 给 `.tier-row`／`.bottom-grid` 加 `content-visibility: auto` + `contain-intrinsic-size`，阶段 B 再做首屏分批挂载。两阶段都实测过，**结论是不采纳**，原因如下；本轮没有代码改动，只留数据与结论，避免把无收益且增加复杂度的逻辑合入。

### 阶段 A：`content-visibility` 不成立

同机 Chrome 159／Lighthouse 13.6.0／LHCI 0.16.0／local／`loopback-only-v1`／移动榜单／各 3 次冷加载取中位数（基线为 HEAD `ce9c55c` 产物，与 `run-cover` 的 75 分／5.93 s 一致）：

| 变体 | Performance | LCP | FCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- |
| 基线 | 76 | 5.93 s | 1.80 s | 136 ms | 0.000 |
| A：`.tier-row` 全行 + `.bottom-grid` | 74 | 5.92 s | **2.61 s** | 101 ms | 0.000 |
| A′：只对第 2 档以后的行 | 73 | 5.93 s | **2.60 s** | 133 ms | 0.000 |

LCP 完全不动，FCP 反而 +0.8 s，Performance −2～−3 分。主线程归因（412×823、4× CPU 节流、`Performance.getMetrics`、5 次中位数）：整页 `LayoutDuration` 451 ms、`RecalcStyleDuration` 78 ms、`TaskDuration` 1026 ms；trace 里最大的一次完整布局 368.8 ms 覆盖 1065 个 box，把 `.tier-board` 整块隐藏只省 18 ms（451→435）。加 `content-visibility` 后参与布局的 box 从 1065 降到 917，`LayoutDuration` 仍在 451±6 ms（451/456/444 三档变体）。**榜单布局本来就不是这段时间的去处**，跳过首屏之外的布局换不到分数。

### 阶段 B：分批挂载只带来噪声级收益，成本更高

原型：首帧只挂第一档（`tierLimit = 1`），首帧后用 `requestIdleCallback` 逐档补齐；`restoreBoardFocus()`／`restoreTierFocus()` 在滚动前强制全量挂载，带筛选或深链（`#place-card-*`、`#tier-meaning-*`、`history.state.tangbaoBoardPosition`）时首帧即全量。

| 变体 | Performance | LCP | FCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- |
| 基线 | 76 | 5.93 s | 1.80 s | 136 ms | 0.000 |
| B 原型（含可见区停顿修复） | 76 | 5.75 s | 1.80 s | 135 ms | 0.000 |

LCP 只降 0.18 s（本轮噪声约 ±0.2 s，不能算可解释下降），而累计主线程从 1026 → 1176 ms、`LayoutDuration` 451 → 517 ms（逐档补齐要多次布局），换来的是深链／返回／筛选三条保障路径的复杂度。按「阶段 A 收益不达预期不硬上 B」的约定未提交。

### 一个会误判的陷阱

把第 3–5 档或整块榜单 `display:none` 时，移动榜单会显示 98 分／LCP 1.80 s；但这并不代表首屏真的变快——`site-lcp-resource` 审计里的 LCP 元素从 `#place-card-shanghai-shop-002` 的封面换成了 `guide-entry` 里的吉祥物图片（无网络依赖，等于 FCP）。阶段 B 第一版没处理「首屏之外下移」时也出现过 96 分／1.80 s，补上居间区块的 `visibility: hidden`（保住占位、避免可见区跳动，CLS 从 0.075 回到 0.000）后，LCP 元素立刻回到封面，分数回到 76／5.75 s。**以后判断「首屏减负」必须同时核对 LCP 元素选择器，不能只看秒数。**

### 残留瓶颈与结论

- LCP 元素仍是首屏第一张封面（320w，约 12 KiB）。它在 HTML 内联脚本里已经 `preload`（`fetchpriority=high`），追加一条显式 `<link rel=preload>` 无变化；LCP 图改 `decoding="sync"` 无变化（5.75 s）；把其余 15 张首屏封面隐藏（少 180 KiB 图片）只到 5.71 s。
- 也就是说 Lantern 把这张封面的绘制排在首屏整批资源之后：401 KiB JS（含 468 KB 的 `shop-directories` 块）、9 个渲染阻塞样式表、总传输 925 KiB。**真正的杠杆是首屏必须下载的字节与阻塞链路（未使用 CSS 约 60 KiB、样式表数量、JS 拆包），不是 DOM 数量或布局**。
- 本轮验证方式：`vue-tsc --noEmit`、162 项单元测试、`_site` 产物上 Playwright 验收 119 项通过／7 项跳过（全部在回退后的 HEAD 产物上跑）；占位与滚动校验用临时脚本在 375／768／1440 三个宽度记录 `scrollHeight`（4233／3342／3283）与第一行卡片 `getBoundingClientRect()`，原型与基线完全一致；锚点／返回用 `rank/#place-card-shanghai-shop-020` 与「详情 → `history.back()`」实走。临时脚本与实验产物未提交。

## 首屏样式阻塞链收敛（2026-12-06）

上一节的负结果指向同一件事：LCP 不是 DOM／布局买的，而是「FCP 之后被 4× CPU 放大的主线程」＝ `mainthread-work-breakdown` 合计约 1.1 s（`Other` 454 ms、`Style & Layout` 364 ms、`Script Evaluation` 182 ms）。因此本轮只处理样式侧的阻塞链。

### 先定位链条

`render-blocking-insight` 列出 10 个阻塞样式表（估算可省 1190 ms），`network-dependency-tree-insight` 的最长链是 `design-system-*.css`（59.7 KiB）→ `zcool-kuaile-guide-*.woff2`（58.2 KiB）——字体只有在最大的那份 CSS 下载并解析后才会被发现，等于多一个 RTT。榜单页首屏样式共 9 个文件、115.9 KiB（另有主站共享 `site-console.css` 13.3 KiB）。

### 变体对照（移动榜单，3 次取中位数，同一 `_site`）

| 变体 | Performance | LCP | FCP | TBT | 结论 |
| --- | --- | --- | --- | --- | --- |
| 基线（9 个样式表） | 76 | 5.92 s | 1.80 s | 134 ms | — |
| 只加字体 `preload` | 77 | 5.83 s | 1.80 s | **80 ms** | 最省事的小杠杆 |
| 9 → 1 合并 | 77 | 5.78 s | **1.50 s** | 145 ms | FCP 收益明确 |
| 合并 + 字体 `preload` | 78 | **5.68 s** | 1.50 s | 83 ms | **采纳** |
| 合并时把 `site-console.css` 也并进去 | 76 | 6.15 s | 1.50 s | 141 ms | 否：多 13 KiB 反而更慢 |
| 全部改为非阻塞（`media=print` 换 `all`） | 68 | 6.08 s | 0.61 s | **424 ms** | 否：省下的只是把工作推到主线程窗口里 |

「非阻塞」一档说明得很清楚：FCP 能到 0.61 s，但样式重算与 JS 挤在同一段时间，TBT 涨到 424 ms、LCP 反而 6.08 s。**样式表必须保持阻塞（避免无样式闪屏与后置重排），能做的是把它们的数量降到 1。**

### 实现

`rank/vite.config.ts` 新增构建后插件 `entry-style-coalesce`：对每个入口 HTML，按原有 `<link rel="stylesheet">` 顺序把该入口自己的 CSS 拼接为一个 `assets/styles-<hash8>.css`，用单个链接替换（级联顺序不变，原文件仍保留供运行时动态 CSS 注入），并把合并结果里出现的 `woff2` 提到 `<head>` 做 `preload`。

- 每个入口独立处理：`rank/` 10→2 个样式表链接、`rank/guide/` 10→2、`rank/qa/` 6→2、`rank/updates/` 4→2、`rank/route/` 5→2（含未合并的主站 `site-console.css`）。
- 合并后文件内容与「按原顺序拼接」逐字节相同（118,642 B 校验通过），所以渲染与级联完全不变。
- 存储的动态组件 CSS（`PlaceDetail-*`、`ExportPanel-*` 等）不在此范围内，`rank/tests/acceptance/entry-loading.spec.ts` 仍能验证它们按需加载。
- `SKIP_ENTRY_CSS_MERGE=1` 可在构建时关闭合并，仅用于同口径 A/B。

### Lighthouse 同口径 A/B（20 组合、3 次中位数、local）

改动前后各跑一轮完整套件（同一台机器、Chrome 159、Lighthouse 13.6.0、LHCI 0.16.0），报告在 `test-results/lighthouse/run-css-before/`、`run-css-after/`：

| 组合 | Performance | LCP | FCP | TBT | CLS | 请求数 | 总传输 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 76 → 77 | 5.92 → 5.68 s | **1.80 → 1.50 s** | 134 → 165 ms | 0.000 → 0.000 | 52 → 44 | 925 → 923 KiB |
| 移动地图 `rank/guide/` | 98 → **100** | 1.80 → 1.35 s | 1.80 → 1.35 s | 41 → 32 ms | 0.000 → 0.000 | 34 → 26 | 621 → 619 KiB |
| 桌面榜单 `rank/` | 98 → 98 | 1.12 → 1.08 s | 0.40 → 0.66 s | 13 → 6 ms | 0.000 → 0.000 | 56 → 48 | 820 → 817 KiB |
| 桌面地图 `rank/guide/` | 98 → 99 | 1.03 → 0.99 s | 0.64 → 0.60 s | 0 → 0 ms | 0.001 → 0.000 | 35 → 27 | 661 → 659 KiB |

其余 16 个组合的 Performance／LCP／FCP 均在噪声范围内不变（首页、城市指南、活动、文体、二次元、旅行、手记、日本旅行 92–100 分）。CLS 全表为 0，未从 0 变为非 0。

断言告警**净减少 2 条**：移动榜单 FCP（1.80 → 1.50 s）与移动地图 FCP（1.80 → 1.35 s）不再命中阈值。残留告警为移动榜单 Performance／LCP、活动记录预算、旅行 LCP、广州手记 LCP、桌面活动记录预算，以及**桌面榜单图片预算**——最后这条在改动前后两轮里完全一致（images 均为 196 KiB > 192 KiB 预算），属既有预算漂移，不由本轮引入。桌面榜单 FCP 由 0.40 升到 0.66 s 是并列 1 个大文件的代价，仍在阈值内，且 LCP／TBT 同时下降。

### 结论与残留

样式侧能拿的都拿到了：FCP −300 ms、LCP −0.24 s、移动地图升到满分、请求数减 8。但移动榜单 LCP 仍为 5.68 s，**距离 ≤2.5 s 的目标仍靠 JS 主导的瓶颈**：首屏 JS 401 KiB（`shop-directories` 单块 468 KB 原始／104 KiB gzip 在静态图里）、`Other` 主线程约 450 ms。下一步应当做 JS 拆包与首屏非必需模块的延后，而不是继续在 CSS 上加码；`nonblocking` 变体已经证明把样式工作推到主线程窗口会直接反噬 LCP。

## 首屏 JS 拆包与摘要延后（2026-12-06）：实测与负结果

先厘清口径：本地 LHCI 的预览服务不压缩，所以「JS 401 KiB」是原始字节。按首屏实际加载的 20 个脚本逐个 gzip 后是 **129.2 KiB（24%）**，而图片 301.1 KiB（55%）、字体 56.7 KiB（10%）才是真实传输的大头。但 LCP 由主线程决定（`Other` 454 ms + `Style & Layout` 364 ms + `Script Evaluation` 182 ms，4× CPU 后约 4.2 s），所以 JS／模块图仍是 LCP 的主杠杆。

> 2026-12-06 更正：本节「LCP 由主线程决定」的结论已被推翻——把 `cpuSlowdownMultiplier` 从 4 调到 1 后 TBT 从 166 ms 降到 3 ms，LCP 仍在 5.7 s 附近；同时预览服务已改为 gzip。机制与修正后的数字见[本地压缩口径修正与榜单首屏图片预取收敛（2026-12-06）](#本地压缩口径修正与榜单首屏图片预取收敛2026-12-06)。

### 试过的组合

目标是把 `virtual:directory-digest`（只服务搜索、行程站数、对比表）与装饰组件移出首屏模块图。移动榜单、3 次中位数：

| 变体 | Performance | LCP | FCP | TBT | 首屏 JS |
| --- | --- | --- | --- | --- | --- |
| 基线（摘要随 `TripPlanner` 块同步加载） | 77 | 5.68 s | 1.50 s | 165 ms | 401 KiB |
| 摘要改为 `import()` 动态块 | 78–79 | 5.46 s | 1.50 s | 119 ms | 343 KiB |
| 摘要改为 JSON 资源 + 按需 fetch | 76 | **5.34 s** | 1.50 s | **213 ms** | 339 KiB |
| 再把 `MascotMoments` 改成可见时挂载 | 74–76 | 5.61–6.30 s | 1.50 s | 174 ms | — |

装饰组件的可见性延后直接变差（LCP 5.46 → 5.61/6.30 s 双峰、TBT 119 → 174 ms），已单独否决。

### 两个 chunk 图的坑

1. **动态 `import()` 会把共享的 preload 辅助函数拉进来。** 摘要改成动态块后，rolldown 把辅助函数放进了 `tagPhysics-*.js`（85.5 KiB 的下落标签物理引擎），于是摘要块 `import{...}from"./tagPhysics-*.js"` —— 手机端每访问一次榜单或地图就多下 85 KiB 装饰代码（`run-js-split`：脚本 401→488 KiB，且 `tagPhysics` 出现在移动端请求里）。给装饰组件加 `min-width: 1100px` 的加载门槛也不能改变辅助函数的落点。
2. **改用 JSON 资源绕开了坑 1，但引入新的分块碎片化。** 摘要变成 `data/directory-digest-<hash>.json`（构建期 `emitFile` + `<meta name="directory-digest">` 注入）后，`design-system` 块由 124.6 KiB 裂成 `design-system`(19.7) + `model`(95.0)，`model` 的解析求值落在 FCP 之后，`Other` 主线程上升、TBT 越过 200 ms 阈值。

### 同口径全量 A/B（20 组合、3 次中位数）

`run-css-after`（当前 HEAD `47332cc`）对 `run-js-digest-json`：

| 组合 | Performance | LCP | FCP | TBT | JS | 请求数 |
| --- | --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 77 → 76 | 5.68 → **5.34 s** | 1.50 → 1.50 s | 165 → **213 ms** | 401 → 339 KiB | 44 → 46 |
| 移动地图 `rank/guide/` | 100 → 100 | 1.35 → 1.35 s | 1.35 → 1.35 s | 32 → 64 ms | 355 → 292 KiB | 26 → 28 |
| 桌面榜单 `rank/` | 98 → 99 | 1.08 → 0.99 s | 0.66 → 0.36 s | 6 → 0 ms | 401 → 345 KiB | 48 → 52 |
| 桌面地图 `rank/guide/` | 99 → 99 | 0.99 → 0.85 s | 0.60 → 0.32 s | 0 → 0 ms | 355 → 299 KiB | 27 → 31 |

字节与 LCP 都真的降了，但**移动榜单 TBT 165 → 213 ms 越过 200 ms 阈值，断言集合新增一条告警**，Performance 同时 −1。按「告警集合不得新增、Performance 不得下降」的验收线，本轮不采纳，已全部回退，`main` 保持在 `47332cc`。

### 结论与下一步

- 首屏 JS 确实有 60 KiB 级空间（摘要 58.6 KiB + 装饰 14 KiB），但**当前 rolldown 的分块启发式会把省下的字节以别的形式还回去**：要么把 preload 辅助函数推到装饰块上（+85 KiB），要么把 `model` 裂成独立块（TBT +48 ms）。在能显式控制 chunk 分组（`build.rolldownOptions.output.advancedChunks`）之前，重复这条路收益不确定。
- 下一步建议顺序：① 先做与模块图无关的字节项（字体 subset 56.7 KiB → 几 KiB、品牌 PNG 24.8 KiB → webp、首屏之外两张 42.5 KiB 的 `*-pixel.webp` 延后）；② 用 `advancedChunks` 固定「首屏基础块 / 装饰块 / 数据块」三组后再试摘要延后；③ 若仍要动 LCP，重点应放在 `Other`（454 ms）而非脚本求值（182 ms）。

## 本地压缩口径修正与榜单首屏图片预取收敛（2026-12-06）

### 先修口径：本地预览改为 gzip

线上 Pages 对文本资源是压缩传输的，本地预览一直是明文直出，两者口径差了一倍以上。对已部署站点取响应头可验证：

```text
HTTP/1.1 200 OK
Content-Encoding: gzip
Vary: Accept-Encoding
```

同一份产物下，移动榜单的「首屏 JS 401 KiB／CSS 129 KiB」在本机是**原始字节**，而线上实际只传 134 KiB／28 KiB。这意味着 2026-12-05—12-06 期间所有 `local` 数字里，JS 与 CSS 的权重被放大了约 3 倍，据此得出的「LCP 由主线程决定」「约 6.2 ms/KiB」等结论都建立在错误口径上。

修正落在 [scripts/preview-site.mjs](../scripts/preview-site.mjs)：对 `.html/.css/.js/.mjs/.json/.svg/.xml/.txt` 在客户端接受 `gzip` 时压缩响应，补 `Content-Encoding: gzip` 与 `Vary: Accept-Encoding`，按「路径 + mtime + 大小」缓存压缩结果；视频／音频的 `Range` 请求保持明文直出。同一提交 `9fbf6a0` 的移动榜单因此从 Performance 76／LCP 5.68 s／FCP 1.50 s 变为 **86／3.75 s／0.90 s**。

### LCP 到底怎么算（实测反推）

读 Lighthouse 自带的 Lantern 实现可以确认三件事：

- `LargestContentfulPaint.getEstimateFromSimulation` 取的是**所有节点结束时间的最大值，但排除低优先级图片节点**；`getFirstPaintBasedGraph` 只保留在观测首帧（本轮约 350 ms）之前结束的节点。
- CPU 倍率只影响 TBT／INP：把 `cpuSlowdownMultiplier` 从 4 调到 1，TBT 166 → 3 ms，而 LCP 5.68 → 5.71 s（噪声内）。
- 由此得出可检验的预测：低优先级图片既不进最大值、也几乎不参与共享带宽，**删多少都不会动 LCP**。

实测与预测一致——压缩口径下的两次全量对照里，高优先级字节都是 659 KiB，移动榜单 LCP 分别 5.68 s／5.67 s；把预取窗口收紧后低优先级图片从 301 KiB 降到 187 KiB，不压缩口径下 LCP 仍是 5.67 s，压缩口径下才降 0.38 s。

### 榜单首屏图片预取收敛

`vNearbyImage` 之前用 `rootMargin: '420px 0px'`，本意是「比浏览器原生 lookahead 短」，但在 412×823 的视口里 420 px 已经覆盖到第 5 行卡片：首帧就发出 16 张封面（301 KiB），而真正可见的只有 6 张。改为按视口触发（`0px`）后，只有进入视口的封面才写 `srcset`／`src`。

| 预取窗口 | Performance | LCP | FCP | TBT | 总传输 | 图片 | 请求数 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 420 px（原状） | 86 | 3.75 s | 0.90 s | 200 ms | 549 KiB | 301 KiB | 44 |
| 160 px | 85 | 3.46–4.14 s（不稳定） | 0.90 s | 163 ms | 586 KiB | 233 KiB | 39 |
| 0 px（采纳） | **90** | **3.38 s** | 0.90 s | 163 ms | **435 KiB** | **187 KiB** | **36** |

160 px 那档被否决：请求集合取决于 IntersectionObserver 触发时机与首帧的竞速，三次跑出 3.46 与 4.14 s 双峰。0 px 三次均为 3.38 s，且是本轮唯一把 Performance 推过 90 的改动。代价是滚动时下一行封面会先空出约 100–200 ms（原本靠预取掩盖），换取少下 114 KiB。

### 同口径全量 A/B（20 组合、3 次中位数）

`run-gzip-before`（`9fbf6a0` + 压缩预览，预取 420 px）对 `run-gzip-after`（同上 + 预取 0 px）：

| 组合 | Performance | LCP | 总传输 | 图片 | 请求数 |
| --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 86 → **90** | 3.75 → **3.38 s** | 549 → **435 KiB** | 301 → 187 KiB | 44 → 36 |
| 桌面榜单 `rank/` | 100 → 100 | 0.72 → 0.70 s | 444 → 407 KiB | 196 → 160 KiB | 48 → 41 |
| 移动地图 `rank/guide/` | 100 → 100 | 0.90 → 0.90 s | 294 → 294 KiB | 67 → 67 KiB | 26 → 26 |
| 桌面地图 `rank/guide/` | 100 → 100 | 0.66 → 0.66 s | 334 → 334 KiB | 107 → 107 KiB | 27 → 27 |
| 移动旅行 `travel.html` | 96 → 95 | 2.85 → 2.93 s | 468 → 468 KiB | 432 → 432 KiB | 20 → 20 |
| 移动广州手记 | 97 → 97 | 2.63 → 2.63 s | 438 → 438 KiB | 421 → 421 KiB | 11 → 11 |

其余 14 个组合的 Performance／LCP／传输完全一致（首页、城市指南、活动记录、文体生活、二次元、日本旅行及对应桌面端），CLS 全表 0。

### 预算重设与断言集合

`transferBudgets.local` 原先按未压缩字节设定（`rank/` 移动端 `js: 736`、`css: 168`），压缩口径下已失去意义。改为按本轮 `run-gzip-after` 的 20 组合中位数各留约 25% 余量重算（字节按 8 KiB、请求按 5 个向上取整，`images`／`js`／`css` 下限分别为 32／16／16 KiB），例如移动榜单 `total 544 / images 240 / js 168 / css 40 / requests 45`。

重设后断言告警由 8 条降到 3 条，且无新增：移动榜单 LCP 3.38 s、移动旅行 LCP 2.93 s、移动广州手记 LCP 2.63 s。移动榜单 Performance（90）、移动地图 FCP、桌面榜单图片预算、活动记录图片／请求数预算均已通过。

### 结论与残留

- 移动榜单 LCP 从 5.68 s 降到 **3.38 s**、Performance 76 → 90，**仍差 0.88 s 到 ≤2.5 s**。剩余高优先级字节：JS 134 KiB、字体 57 KiB（21%）、CSS 28 KiB、品牌 PNG 约 25 KiB×2。
- 字体 subset 是下一个最大单项，但本机没有 npm／Python／fonttools，`rank/node_modules` 也没有字体处理库，本轮无法生成子集；若要做，需先补工具链。
- 品牌 PNG 在报告里出现两次（favicon 与页头 `<img>`），是本机 `Cache-Control: no-store` 导致的重复下载；线上 Pages 有 600 s 缓存，真实用户只下一次，不应按「两份」优化。
- 之前的「6.2 ms/KiB」与「LCP 由主线程决定」都作废：前者是未压缩口径的拟合，后者被 `cpuSlowdownMultiplier 1` 的对照直接否掉。
- 后续可评估的两条：① 补工具链后做字体 subset（预计再 −0.4～0.5 s）；② 在压缩口径下重跑「摘要延后／`advancedChunks` 分块」——当时的否决是在未压缩口径下做的，TBT 与 LCP 的权衡需要重测。

## 首屏字体子集（2026-12-07）

### 为什么字体是下一个目标

展示字体 `zcool-kuaile-guide.woff2` 由 `@font-face`（`rank/src/manga-theme.css`）声明、并由 `entry-style-coalesce` 提到 `<head>` 预加载，属高优先级文本资源；压缩口径下移动榜单首屏字体 57 KiB，占非图片字节的 27%。但这份文件并不是全字库：它本来就是个子集，含 638 个字形、623 个 cmap 码位，而站点实际渲染到的字符只有约 300 多个。

### 做法

子集化用 harfbuzz 的 WASM 构建（npm `subset-font` 2.10.0 + `harfbuzzjs` + `wawoff2` + `pako`），装在**仓库外**的临时目录，不写入 `rank/package.json`（避免锁文件与 CI `npm ci` 失配）。

字符集不是猜的，而是在真实页面上采集：用 Playwright 打开榜单、地图、QA、更新、路线五页，遍历 30 个已公开地点的详情（榜单与地图两条入口各一遍）、筛选深链，并在单元格与工具栏展开后逐层扫描，只统计「计算样式里 `font-family` 首项是 `Guide Cartoon`」的元素正文，再并入 ASCII、常用中英标点与「访问统计」弹窗、行程面板的模板文案。结果写入 `rank/src/assets/fonts/zcool-kuaile-guide.charset.txt`（423 字符），与字体文件放在一起，便于以后重新生成。

### 字节与指标

字体：**58,012 → 30,564 B（−47%）**；报告里的字体传输 57 → 30 KiB。

`run-gzip-after`（57 KiB 字体）对 `run-font-subset`（30 KiB 字体），20 组合各 3 次中位数：

| 组合 | Performance | LCP | FCP | TBT | 总传输 | 请求数 |
| --- | --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 90 → 90 | 3.38 → **3.08 s** | 0.90 → 0.90 s | 163 → 220 ms | 435 → **408 KiB** | 36 → 36 |
| 桌面榜单 `rank/` | 100 → 100 | 0.70 → **0.65 s** | 0.42 → 0.24 s | 4 → 21 ms | 407 → 380 KiB | 41 → 41 |
| 移动地图 `rank/guide/` | 100 → 100 | 0.90 → 0.90 s | 0.90 → 0.90 s | 29 → 46 ms | 294 → 267 KiB | 26 → 26 |
| 桌面地图 `rank/guide/` | 100 → 100 | 0.66 → 0.60 s | 0.39 → 0.40 s | 0 → 0 ms | 334 → 307 KiB | 27 → 27 |

其余 16 个组合不使用这份字体，字节与指标不变。CLS 全表 0。

### 无回归的两条硬证据

1. **字符覆盖完全对齐。** 把 423 字符逐个比对 cmap：原字体缺 40 个（`° ± ÷ — ‘ ’ ← ↑ → ↓ ↗ ↘ ◆ ◇ ○ ● ★ ☆ ✦ ✧ 〈 〉 《 》 『 』 【 】 の 七 业 了 停 凑 力 历 压 又 取 史 景 止 沢 活 理 睦 空 紧 经 至 舒 营 观 连 门 附 额 首 ！ ～`），新子集缺的**是同一批**——即这些字符今天就已经在走 `Microsoft YaHei` 回退，本次没有新增任何回退。（顺带记一笔既有问题：`停业`、`历史`、`活动` 等字在这份字库里本来就没有，属早先切子集时的遗漏；要修需要从上游 `google/fonts` 重新下载完整字库再切，会连带改动全部字形轮廓，不在本轮范围。）
2. **像素级同图。** 改动前后各截 7 张图（榜单桌面 1440、榜单手机 390、工具栏展开、地图地点详情、更新、QA、路线），SHA256 逐张相同。

### TBT 为什么看起来变差了

`run-font-subset` 里移动榜单 TBT 163 → 220 ms，多了一条告警；同一轮里**不加载这份字体的首页、文体生活、二次元也从 0 ms 涨到 42～46 ms**，说明是本机负载漂移。按同一时间窗重做的 A/B：原字体 3 次中位数 299 ms、子集 316 ms；再跑一遍全量则 TBT 359 ms、Performance 86（LCP 仍是 3.078 s，两次全量只差 1 ms）。结论：LCP 与字节是确定的，TBT 在本机波动 160～360 ms，不足以判定改动影响。

### 复现

```powershell
# 任意目录，避免污染仓库依赖
npm i --no-save subset-font harfbuzzjs wawoff2 pako
node -e "const fs=require('fs');const s=fs.readFileSync('rank/src/assets/fonts/zcool-kuaile-guide.charset.txt','utf8');require('subset-font')(fs.readFileSync('rank/src/assets/fonts/zcool-kuaile-guide.woff2'),s,{targetFormat:'woff2'}).then(b=>fs.writeFileSync('rank/src/assets/fonts/zcool-kuaile-guide.woff2',b))"
```

新增文案若出现该字体里没有的字，会安静回退到 `Microsoft YaHei`（不出现方块）；需要让新字也用卡通体时，把字符补进 `charset.txt` 后按上面命令重新生成，再跑一次截图比对。

## 品牌标延后（2026-12-07）

页头那枚 44×44 的像素菠萝是 `rank/brand/pineapple-tangbao-pixel.png`（128×128，25,196 B，PNG 不可再压），由 `BrandEmblem.vue` 直接写在首屏 HTML 里，于是和 LCP 封面一样在解析阶段就被发现、按 High 优先度抢占带宽。

改法是把它从首屏让开：`BrandEmblem.vue` 先只渲染两侧的字母签名（纯文本，无请求），等 `window.load` 之后 300 ms 再把 `src` 挂上去。容器 `.brand-mark` 固定 60×44 且用 grid 居中，所以图标晚到也不会推移任何布局（CLS 仍为 0）。

`run-font-subset` 对 `run-brand-defer`，20 组合各 3 次中位数：

| 组合 | Performance | LCP | TBT | 总传输 | 请求数 |
| --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 90 → **93** | 3.08 → **2.90 s** | 220 → 161 ms | 408 KiB 不变 | 36 → 36 |
| 桌面榜单 `rank/` | 100 → 100 | 0.65 → **0.63 s** | 21 → 4 ms | 380 → 381 KiB | 41 → 41 |
| 桌面地图 `rank/guide/` | 100 → 100 | 0.60 → 0.58 s | 0 → 0 ms | 307 KiB 不变 | 27 → 27 |

其余组合一致（移动旅行 96 → 95、LCP 2.85 → 2.93 s 属噪声）。断言告警回到 3 条，**没有新增**：移动榜单 LCP、移动旅行 LCP、移动广州手记 LCP。

字节总量没变（图标照样下载），变的是它落在观测首帧之后，因此不再进入 Lantern 的 LCP 图。这一条也把「压缩口径下每 KiB 的代价」标定出来了：25 KiB ≈ 0.15 s，约 **6 ms/KiB**，与实际带宽 1474 kbps（≈184 KiB/s）吻合。

按这个系数，移动榜单还差 0.40 s 到 ≤2.5 s，等价于从首屏窗口里再拿掉约 **70 KiB**。

## 首屏店单摘要外置与 favicon 瘦身（2026-12-07）

两个都是「把字节挪出首屏窗口」的做法，一起测。

### 摘要改成按需 JSON

`virtual:directory-digest` 是构建期从 `shop-directories.json` 裁出的店单摘要（58 KiB 原始），只服务三件事：搜索索引、行程站数、商圈对比。它原本被 `App.vue` / `Guide.vue` / `TripPlanner.vue` 静态引入，随着首屏一起下载，落在 `TripPlanner-*.js` 块里（该块 66.8 KiB 原始，其中绝大部分是这份摘要）。

改法：

- `vite.config.ts` 的 `directory-digest` 插件在 `closeBundle` 写出 `data/directory-digest-<hash8>.json`，并通过 `<meta name="directory-digest">` 把地址注入各入口 HTML；`configureServer` 为开发服务器直出同一份 JSON。
- 新增 `src/utils/useDirectoryDigest.ts`：等 `window.load` 之后 350 ms 才 `fetch`，结果放在模块级 `shallowRef` 里；搜索、行程、对比共用同一份，数据到达后依赖它的 `computed` 自动重算。
- 六个消费方改成读这个 ref，首屏不再打包摘要 —— `TripPlanner-*.js` 由 66.8 KiB 降到 8.8 KiB。

**为什么会晚 350 ms**：实测过三种时机，差别很大，而且方向反直觉。

| 摘要交付方式 | 移动榜单 LCP | 首屏 JS | 总传输 |
| --- | --- | --- | --- |
| 打进首屏 JS（原状） | 2.90 s | 134 KiB | 408 KiB |
| `load` 后立即 fetch | 3.05 s | 122 KiB | 386 KiB |
| `load` 后 350 ms fetch | **2.75 s** | 122 KiB | 386 KiB |

立即 fetch 反而更慢：那份请求会和已发出的脚本抢带宽，把 LCP 封面往后推；等到观测首帧（约 350 ms）之后再取，它就整段落在窗口之外，等于「免费」。

### 一处必须同时修的副作用

`TripPlanDialog` 原来在 `stops` 变化时 `revokeObjectURL` 掉已生成的清单文件。摘要晚到会让 `stops` 在读者点完「生成清单文件」之后才变化，于是刚拿到的下载链接失效（验收里表现为 `fetch(blob:)` 失败）。改为：生成过的链接保留到弹窗卸载再统一回收，`stops` 变化时自动重新生成一份新链接，读者手里的旧链接继续可用。

### favicon 瘦身

`pineapple-tangbao-pixel.png` 是 128×128、25,196 B，被同时用作 favicon 和页头图标。favicon 只需要 16–32 px，于是按 32×32 重采样出 `pineapple-tangbao-32.png`（**2,582 B**，−90%），`index.html` 的 `<link rel="icon">` 改指向它；页头仍用原 128 px 文件（已延后到 `load` 之后）。

### 同口径 A/B（20 组合、3 次中位数）

`run-brand-defer` 对 `run-digest-late`：

| 组合 | Performance | LCP | TBT | 总传输 | JS | 请求数 |
| --- | --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 93 → **94** | 2.90 → **2.75 s** | 161 → 161 ms | 408 → **386 KiB** | 134 → **122 KiB** | 36 → 37 |
| 桌面榜单 `rank/` | 100 → 100 | 0.63 → 0.61 s | 4 → 4 ms | 381 → 359 KiB | 134 → 122 KiB | 41 → 42 |
| 移动地图 `rank/guide/` | 100 → 100 | 0.90 → 0.90 s | 31 → 56 ms | 267 → 268 KiB | 118 → **106 KiB** | 26 → 27 |
| 桌面地图 `rank/guide/` | 100 → 100 | 0.58 → 0.58 s | 0 → 0 ms | 307 KiB 不变 | 118 → 106 KiB | 27 → 28 |

其余组合不变（首页、城市指南、活动记录、文体生活、二次元、旅行、广州手记、日本旅行）。桌面榜单的 FCP 在 0.24 与 0.42 s 之间来回跳，属既有噪声。CLS 全表 0。

断言告警仍是 3 条、无新增：移动榜单 LCP 2.75 s、移动旅行 LCP 2.93 s、移动广州手记 LCP 2.63 s。

### 残留

移动榜单 LCP **2.75 s**，距 ≤2.5 s 还差 **0.25 s ≈ 42 KiB**。此时首屏窗口内的构成：JS 122 KiB、字体 30 KiB、CSS 28 KiB，以及低优先级但要占带宽的 6 张封面（约 162 KiB）。按 6 ms/KiB 折算，剩下最有效的一刀是把移动端封面从 320w 降到 240w 一档（约 −40 KiB），不必再动 JS 结构。

## 首屏屏外角色立绘不再预取（2026-12-07）

榜单首屏之外的 `MascotMoments` 两张角色立绘（各约 43.5 KiB）原本写的是 `loading="lazy"`，但 Chromium 的懒加载阈值会把视口外约 2400 px 以内的图片也立刻取回——实测这两张在 190 ms 就已经下载，等于和 LCP 封面抢同一段带宽。改法与榜单封面一致：接 `vNearbyImage`（IntersectionObserver，`rootMargin: 0px`），真正进入视口才挂 `:src`；容器尺寸不变，滚动到该段时才出现，无布局位移。

移动榜单单页复测（3 次中位数）：LCP 2.75 → **2.67 s**，总传输 386 → **302 KiB**，请求 37 → 35。随后同轮全量（`run-gz-defer`）确认：移动榜单 Performance 94→93（TBT 161→192 ms，属本机噪声）、LCP 2.75→**2.68 s**、总传输 386.5→**301.5 KiB**、图片 187.4→**102.4 KiB**、请求 37→35。

## 广州手记首屏封面延后（2026-12-07）

`guangzhou-travel.html` 的四张当天封面并排在首屏：选中那天 320 px 高，其余三张各 118 px。四张都写着 `loading="lazy"`，但同样被 Chromium 的懒加载阈值覆盖——它们在 47 ms 一起开下（143 + 75 + 75 + 131 KiB），而这份文档再没有别的请求。Lantern 的悲观 LCP 图把所有节点都当渲染阻塞串行处理，于是这 131 KiB「没人等着看」的第四天封面直接压到了 LCP 上：`lcp-discovery-insight` 明确报 `requestDiscoverable` 为 false、`site-lcp-resource` 的 LCP 元素渲染延迟只有 97 ms，问题不在绘制而在带宽排队。

改法分两层：

1. **构建期**（`scripts/guangzhou-overview.mjs`）：只有 `data-selected="true"` 的第一张写 `src`／`srcset` + `loading="eager"` + `fetchpriority="high"`；其余三张改写成 `data-src`／`data-srcset`，保留 `sizes`、`width`／`height`，所以占位与布局一字未变。
2. **运行期**（`assets/js/photo-journal.js` 的 `hydrateDeferredCovers()`）：模块求值时用 `IntersectionObserver`（`rootMargin: 0px`）观察带 `data-src` 的封面，进入视口才挂 `src`／`srcset` 并把 `fetchpriority` 设为 `low`（它们只是非选中卡的暗化背景）；点击切换到某天时 `select()` 会把该卡改为 `high` 并立即补下载，做到「选中即见」。

两个为什么不：不用 `loading="lazy"`——榜单那边已实测 Chromium 的懒加载阈值可覆盖到视口外 2400 px，只有显式 IntersectionObserver 才能把请求真正推到首帧之后；不把第一张直接写进 HTML——日路由（`?day=`）会把整块 `#trip-overview` 藏起来，写进 HTML 反而让日路由白下 143 KiB。

单页同口径探针（`guangzhou-travel.html` 移动，3 次中位数）：

| 指标 | 改动前 | 改动后 |
| --- | --- | --- |
| Performance | 97 | **98** |
| LCP | 2,627／2,627／2,632 ms | **2,327／2,329／2,329 ms** |
| FCP | 902 ms | 901 ms |
| CLS | 0 | 0 |
| 总传输 | 448,272 B（437.8 KiB） | **314,524 B（307.1 KiB）** |
| 图片请求 | 4 张／430,870 B | **3 张／296,807 B** |
| 桌面 LCP | 461 ms | 463 ms（100 分不变，223.2 → 223.4 KiB） |

全量 20 组合（`run-digest-late` 对 `run-gz-defer`，各 3 次中位数；两轮之间还包含上面那条立绘改动的移动榜单变化）：

| 组合 | Performance | LCP | 总传输 | 图片 | 请求数 |
| --- | --- | --- | --- | --- | --- |
| 移动广州手记 | 97 → **98** | 2.63 → **2.33 s** | 437.6 → **307.0 KiB** | 420.8 → **289.9 KiB** | 11 → 10 |
| 桌面广州手记 | 100 → 100 | 0.46 → 0.46 s | 223.0 → 223.4 KiB | 206.2 KiB 不变 | 11 → 11 |

断言告警 3 → **2 条**（移动榜单 LCP、移动旅行 LCP），广州手记的 LCP 告警消失且没有新增；CLS 全表 0。`transferBudgets.local` 的广州手记项按新实测收紧为移动 `total 352 / images 320`、桌面 `total 256 / images 240`（仍留约 15% 余量）。新增单测 `rank/tests/guangzhou-journal.test.mjs` 里的「overview only requests the selected day cover」断言首张仍是 `src` + `eager` + `high`、其余三张只有 `data-src` 且不带 `loading`／`fetchpriority`。

行为回归（临时 Playwright 脚本，412×823 与 1440×900）：移动端首帧只请求 3 张封面、滚到底部才补上第 4 张；点最后一天能正常切换（`data-selected="true"`、链接出现、图片 `naturalWidth > 0`、`sizes` 切到选中档）；`.day-strip` 高度仍是 710 px／450 px，四张卡片的位置与改动前逐个相同；桌面端四张全部在首帧就位。

### 残留

移动广州手记 LCP **2.33 s**，已进 ≤2.5 s 线内，剩下的构成是 FCP 0.90 s 与 LCP 封面本身的 140 KiB。仍留在首屏视口内的两张非选中封面（118 px 高的暗化背景，各 75 KiB）要再削只能真的生成短裁切变体（372×118，约 3.15:1），属于新增派生素材，未在本轮做。移动榜单与移动旅行的 LCP 告警按要求保留不动。

## 移动端卡片封面补 240w 档（2026-12-07）

榜单预览原本只有 160／320／640／1280 四档。手机紧凑视图的卡片在 412 px 视口下只有 96 px 宽，`sizes` 报 103 px，乘 DPR 1.75 需要约 181 个设备像素——正好卡在 160 与 320 中间，浏览器只能取 320，于是每张封面多花约 40% 的字节。

改法是把 240 这一档补进去，四处配套：

- `rank/scripts/prepare-media.mjs` 增加 `medium`（`<hash>-240.webp`），宽度序列变为 160／240／320／640／1280，质量与既有档位一致（72，effort 4）；预览目录与 `media-previews.json` 都是 `.gitignore` 的生成物，构建（`npm run build` → `prepare:media`）会自动补齐，本地已有的旧清单也会在下一次构建时补上 240，未进版控的字节数不变。
- `rank/src/utils/imageSources.ts` 的 `previewSources()` 在 160w 与 320w 之间插入 `240w` 候选，`Preview` 类型加可选 `medium`。
- `rank/vite.config.ts` 的 `board-cover-previews` 虚拟模块把 `medium` 一起透传给 `PlaceImage`，否则榜单卡片拿不到这一档。
- `rank/tests/media.test.mjs` 的尺寸断言把 `medium` 纳入逐档校验。

按渲染宽度实测的选择结果（Playwright，同一构建）：412×823 DPR 1.75、390×844 DPR 2 都改用 `-240.webp`；360×740 DPR 3 因为 `sizes` 报 86 px × 3 = 258 > 240，仍取 320；1440 桌面仍是 160（未变）。`scrollHeight` 与改动前逐像素一致（4235 px @412）。

同口径 A/B（`run-gz-defer` 对 `run-preview-240`，20 组合各 3 次中位数）：

| 组合 | Performance | LCP | FCP | TBT | SI | 总传输 | 图片 | 请求数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 移动榜单 `rank/` | 93 → **95** | 2.68 → **2.65 s** | 0.90 → 0.90 s | 192 → **155 ms** | 1.50 → **1.38 s** | 301.5 → **273.5 KiB** | 102.4 → **74.2 KiB** | 35 → 35 |
| 桌面榜单 `rank/` | 100 → 100 | 0.59 → 0.59 s | 0.42 → 0.42 s | 5 → 5 ms | 0.44 → 0.45 s | 273.8 → 274.0 KiB | 74.7 KiB 不变 | 40 → 40 |
| 广州手记／地图／其余 18 组合 | 不变 | 不变 | 不变 | — | — | 不变 | 不变 | — |

CLS 全表仍为 0，断言告警仍是 2 条（移动榜单 LCP、移动旅行 LCP），无新增。

### 为什么 LCP 只降了 0.03 s

28 KiB 换来的 LCP 变化远小于此前标定的 6 ms/KiB，原因是**这一轮动的不在 LCP 关键路径上**。逐次运行的数据一致说明这一点：

- LCP 元素是第一张卡片封面，本来就是 `fetchpriority=high`，12 KiB → 7 KiB，但在 trace 里它 **19 ms 发起、21–26 ms 就结束了**——本地回环下它从来不是被带宽拖住的那一个；
- 被削掉的是四张 `low` 封面，它们在 trace 里 162–173 ms 才发起，落在 LCP 图之外；
- 两次运行的 `lcp-breakdown-insight` 都是「TTFB 3 ms + 资源延迟 10–46 ms + 加载 9–18 ms + 元素渲染延迟 294–420 ms」，即观测侧 LCP ≈ 0.32 s，而 Lighthouse 报的 2.65 s 是 Lantern 在 4× CPU + 1474 kbps 下的悲观模拟值，多出来的 2.3 s 全部来自主线程排队。

换成**观测值**看，这一轮是实打实的收益：`metrics` 审计里的 `observedLargestContentfulPaint` 由 340／355／487 ms 变为 319／321／330 ms（中位数 355 → **321 ms**），不仅快 34 ms，还消掉了 487 ms 那个长尾——说明真机冷启动时首屏拼装的抖动变小了。总字节与图片字节的下降（−28 KiB / −28%）在真实移动网络上比模拟值更可信。

### 残留

移动榜单 LCP 仍是 2.65 s，距 ≤2.5 s 差 0.15 s，但**再削图片已经没有意义**：首屏剩余字节构成是 JS 122 KiB、字体 30 KiB、CSS 27.5 KiB，图片只剩 74 KiB 且 LCP 那张 7 KiB。要动只能动 JS 的 122 KiB（2026-12-06 的拆包尝试因 `model` 块使 TBT 越过 200 ms 被否决，若重做需换分块策略），或接受当前水平。移动旅行的 2.85 s 告警按要求保留。

## 首屏 JS 分块：构建期 JSON 与数据瘦身（2026-12-08）

上一轮留下的判断是「图片侧已无空间，要动只能动首屏 JS 的 122 KiB」。2026-12-06 的失败样本已经证明**动态 import 这条路在 rolldown 下不成立**：它把 `design-system` 裂成 `design-system`(19.7) + `model`(95.0)，求值落在 FCP 之后把 TBT 抬到 213 ms。这一轮换的策略是「不拆模块图，只把不该进首屏的数据请出去」，四处改动互相独立、可单独回退。

### 先看首屏 JS 的构成

用一次临时的 `generateBundle` 审计（只在 `CHUNK_AUDIT=1` 时注册，收尾已删除）打印每个首屏块里的 `moduleIds`，看到的问题不是「逻辑太多」而是「数据错位」：

- `design-system`（35.7 KiB gzip）里塞着**完整 `places.json` 20.9 KiB**。真凶是 `FallingPlaceTags.vue`——电脑端的装饰性下落标签只用到 `id/name/city/tier/order/published` 六个字段，却 `import '../data/places.json'`。
- `updates`（11.3 KiB gzip）是 65 条更新记录，首屏只展示两条与卡片徽标。
- `PlaceCompare`（8.4 KiB gzip）只有点开对比弹窗才需要，却是静态引入。
- `gallery` 字段占 `places.json` 的 70.5 KiB 原始（gzip 后 10.7），只在详情图集与导出里用。

### 做法

1. **标签用瘦切片**：新增 `virtual:place-tags`，构建期只导出六个字段并按 `order` 预排序；`utils/placeTags.ts` 的 `placeTagBatch`／`placeTagTier` 改成 `TagPlace` 泛型，`FallingPlaceTags` 不再摸 `places.json`。`design-system` 35.7 → **14.8 KiB gzip**。
2. **图集剥离后注水**：新增 `virtual:places-board`，给榜单首屏的每个地点把 `gallery` 置空；新增 `utils/placeGallery.ts` 从完整 `places.json` 建 `id → gallery` 的 Map，`PlaceDetail` 的图集章节判断与 `<PlaceGallery>`、`ExportPanel` 的 `selectedPlaces`／`allPlaces` 都改成「先取瘦记录、再注水」。完整数据跟着懒块 `placeGallery-*.js`（23.5 KiB gzip）走，只在详情或导出时才下载。
3. **更新记录改构建期 JSON**：`virtual:board-meta` 只留 `latestUpdateDate`（`contentDate` 需要），65 条更新改为构建期写 `data/board-updates-<hash8>.json`，带 `summary` 的条目顺便把长 `note` 剔掉（那些文案只服务更新页）。`<meta name="board-updates">` 注入地址，`utils/useBoardUpdates.ts` 在 `window.load` 后 350 ms fetch——沿用摘要外置实测出来的最佳时机（立即 fetch 会与脚本抢带宽），最近更新区块在数据到达前不渲染。
4. **对比弹窗点击时才加载**：新增 `DeferredPlaceCompare.vue` 渲染原按钮，点击后 `defineAsyncComponent` 取 `PlaceCompare`，并给它加 `autoOpen`／`hideTrigger` props 与 `close` emit 以复用同一份弹窗。按钮上的「已选数量」刻意内联读取 `localStorage`——抽成共享 helper 会被 rolldown 合并进首屏块，把 17.8 KiB 的对比逻辑一起拖回来，这正是上一轮踩到的坑。

### 同机实测（Edge 149／local／榜单单页 3 次中位数）

| 组合 | Performance | LCP | FCP | TBT | SI | JS | 总传输 | 请求数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 移动榜单（基线 `d916b30`） | 95 | 2.64 s | 0.90 s | 141 ms | 1.28 s | 121.9 KiB | 273.5 KiB | 34 |
| 移动榜单（本轮） | **96** | **2.552 s** | 0.90 s | **124 ms** | **1.13 s** | **99.4 KiB** | **242.9 KiB** | 34 |
| 桌面榜单（基线） | 100 | 0.59 s | 0.42 s | 5 ms | 0.44 s | 121.9 KiB | 274.0 KiB | 40 |
| 桌面榜单（本轮） | 100 | **0.548 s** | **0.24 s** | 0 ms | **0.388 s** | **99.4 KiB** | **243.4 KiB** | **39** |

图片 74.2 KiB 不变，CLS 全表 0。观测侧同样有收益：`observedLargestContentfulPaint` 由 319／321／330 ms 变为 **291／301／294 ms**（中位 321 → 294 ms），LCP 元素仍是第一张 `fetchpriority=high` 的卡片封面，`lcp-breakdown-insight` 显示「TTFB 4 ms + 资源延迟 11 ms + 加载 9 ms + 元素渲染延迟 268–278 ms」——网络早就结束，慢的是 4× CPU 下的首屏拼装。

### 残留

移动 LCP 2.552 s 距 ≤2.5 s 还差 **52 ms**（3 次 2552／2552／2552，方差已经收敛到 0）。剩余首屏 JS 99.4 KiB 的构成是 `main` 20.9 + `runtime-core` 24.4 + `design-system` 14.8 + `filters` 5.5 + `MascotMoments` 6.2 + `TripPlanner` 4.2 + 其余小块，再往下要么拆 Vue 运行时（不可行），要么继续挪装饰组件（`MascotMoments`／`TripPlanner` 已在首屏可视区边缘，挪走会改变布局）；本机 Edge 口径的这 52 ms 属于可接受范围，以 CI 的 Chrome 结果为准。`transferBudgets.local['rank/']` 按新实测收紧为移动 `total 304 / images 92 / js 124 / requests 42`、桌面 `total 304 / images 96 / js 124 / requests 48`。

### 一个必须同步修的脚手架坑

`rank/tests/serve-fixture.mjs` 用 `configFile: false` 另起 Vite 服务并拷一份 `src`，所以 `vite.config.ts` 里的虚拟模块在 fixture 模式下**一个都不存在**——本轮新增四个虚拟模块后，fixture 与 empty 两套服务直接白屏，12 项浏览器测试报「元素等不到」。修法是在 fixture 服务里同样实现 `virtual:places-board`／`virtual:place-tags`／`virtual:board-meta`（读拷贝后的 fixture JSON）并写一份 `public/fixture-board-updates.json` + `<meta name="board-updates">`。**新增虚拟模块时必须同时补 fixture 实现**，否则只在生产构建里通过。

### 后续修正：Matter 块被共享模块拖进首屏（2026-12-08）

线上基线一跑就露出一个本地没注意的副作用：`rank/guide/` 的脚本从 106.0 涨到 134.9 KiB（本地同口径）。原因是 rolldown 把 `model`／`shopDirectory`／`cities` 等共享小模块并进了 `tagPhysics-*.js`——也就是 Matter 物理那块，于是 `PlaceCompare` 静态 `import` 到的 `tierLabel` 落在物理块里，guide 一加载对比入口就必须连带下载 27 KiB 的 Matter；同时各入口还会给这个动态块发 `modulepreload`，手机根本不用标签玩具也照下。

两处一起改（`rank/vite.config.ts`）：

```ts
build: {
  modulePreload: { resolveDependencies: (_id, deps) => deps.filter(dep => !dep.includes('tagPhysics')) },
  rolldownOptions: {
    output: { advancedChunks: { groups: [{ name: 'tagPhysics', test: /[\\/]src[\\/]utils[\\/]tagPhysics\.ts/ }] } },
  },
}
```

前者把动态块从入口的 preload 列表里摘掉（玩具挂载时仍按需 `import()`），后者把 Matter 钉进独立块，避免共享工具再被卷进来。本地同机复核（Edge 149／local／3 次中位数）：`rank/guide/` 脚本 **134.9 → 108.6 KiB**、总传输 **274.7 → 248.4 KiB**、Performance 100／LCP 0.90 s 不变；首页榜单 96 分、脚本 99.5 KiB、总传输 243.0 KiB 不变；`place-tags` 验收 6 通过／6 跳过，桌面拖拽与「触屏平板不加载物理模块」均仍成立。

## 线上基线（2026-12-08）

第一次把 Actions 的 `online` 模式跑通：run [48011647582](https://github.com/boluo-tangbao/bltbSch_201.github.io/actions/runs/48011647582)，2026-12-08 07:33 UTC 手动 dispatch，`ubuntu-24.04` + Chrome 158.0.8127.88，10 页 × 2 设备 × 3 次，`complete=true`，快照已写入 `lighthouse-history` 分支。审计对象是部署版本 `a7d8436`（即本轮首屏 JS 改动 + 自动提交）。

| 组合 | Performance | LCP | FCP | TBT | SI | 总传输 | JS | 请求数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 首页 `''` 移动／桌面 | 100／94 | 0.95／1.60 s | 0.95／0.29 s | 0／0 ms | 0.95／0.40 s | 677.4／1696.9 KiB | 21.0／21.0 KiB | 31／30 |
| 榜单 `rank/` 移动／桌面 | **93**／99 | 3.10／0.83 s | 1.12／0.29 s | 97／0 ms | 1.21／0.39 s | 249.0／248.5 KiB | 103.5／103.5 KiB | 37／42 |
| 地图 `rank/guide/` 移动／桌面 | 100／99 | 1.11／0.85 s | 1.11／0.30 s | 30／0 ms | 1.11／0.32 s | 280.5／280.8 KiB | 139.7／139.8 KiB | 32／32 |
| 城市指南 `rank/cities/` | 100／100 | 0.79／0.24 s | — | 0／0 ms | — | 56.8／56.8 KiB | 15.4／15.6 KiB | 11／11 |
| 活动记录 移动／桌面 | 98／100 | 2.48／0.75 s | 0.97／0.31 s | 0／0 ms | 0.97／0.33 s | 637.5／723.7 KiB | 25.2／25.3 KiB | 36／39 |
| 文体生活 移动／桌面 | 98／100 | 2.49／0.72 s | — | 0／0 ms | — | 174.8／176.2 KiB | 21.8／21.8 KiB | 21／21 |
| 二次元 移动／桌面 | 100／100 | 0.94／0.71 s | — | 0／0 ms | — | 223.4／303.3 KiB | 22.0／22.0 KiB | 22／22 |
| 旅行 移动／桌面 | 97／100 | 2.52／0.69 s | — | 0／0 ms | — | 473.2／283.9 KiB | 20.5／20.4 KiB | 22／22 |
| 广州手记 移动／桌面 | 98／100 | 2.34／0.69 s | — | 0／0 ms | — | 312.3／228.6 KiB | 13.9／13.8 KiB | 12／13 |
| 日本旅行 移动／桌面 | 98／100 | 2.47／0.28 s | — | 0／0 ms | — | 117.3／101.4 KiB | 31.0／30.9 KiB | 19／19 |

**20 个组合全部 ≥90 分**（最低移动榜单 93，13 个组合满分），CLS 全表 0。

与同日 06:06 UTC 的定时 `online`（`c2aa1a7`，首屏 JS 改动之前）同环境对照，移动榜单：Performance 96→**93**、LCP 2.43→**3.10 s**、TBT 150→**97 ms**、总传输 279.7→**249.0 KiB**、JS 125.7→**103.5 KiB**。字节与本机主线程都改善，唯独 LCP 反升 0.67 s——而本地 loopback 同口径是 2.64→2.55 s（改善）。两次线上运行之间没有可比的第三个样本，且线上 LCP 受 CDN 与 Umami 加载抖动影响较大，**本轮按「单次线上基线」记录，不下结论**；等下一次定时（周一 18:17 UTC）或再手动跑一次形成 2 个可比快照后再判断是否需要回退。

截至 2026-12-15 上午，2026-12-14 18:17 UTC 的定时 `online` 尚未出现在 Actions 运行列表；此前两次定时（12-01、12-08）实际分别于 08:33 UTC、06:06 UTC 启动（延迟约 14 h、12 h），故第 2 个可比线上快照仍待产出。12-09 起 `lighthouse-history` 新增的 4 条快照均为部署后 `local` 模式审计，不与 `online` 混比；其中 2026-12-14 移动榜单为 96 分／LCP 2.56 s，仅作本地回归参考。

`transferBudgets.online` 按本次实测中位数各留 25% 余量落地（字节向上取 8 KiB、请求向上取 5）。其中 `rank/guide/` 的上限是按**修正前**那次测量写的（280.5 KiB／139.7 KiB），比修正后的本地值（248.4／108.6）宽，属有意留出的上界，等下一次线上跑完再收紧。



