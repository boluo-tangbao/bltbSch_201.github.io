# 访问统计、QA 与留言

不蒜子提供历史累计快照，Umami 提供正式站的按页访问量。建站以来的总览结合旧快照、历史推算和 Umami 实测。历史总览及独立的页脚同步流程见 [建站以来访问统计与 Rank 页脚交接](rank-visit-handoff.md)。

## 已接入的位置

- 图片总榜与页底留言：`/bltbSch_201.github.io/rank/`，留言锚点 `#guestbook`。
- QA 与建议：`/bltbSch_201.github.io/rank/qa/`。与原有 `guide/` 一样是独立 HTML 入口，可直接访问和刷新。
- 榜单、地图、QA 与全部更新页的页脚显示访问累计。

## 不蒜子访问统计

旧页脚使用不蒜子同域名累计。2026-12-04 起全站累计改为归档基点加之后的 Umami Pageview 持续增长，首页累计接续榜单首页读数，完整打开或刷新记一次；旧计数只在弹窗中用于抬高总访客。详见 [Rank 访问统计交接](rank-visit-handoff.md)。

本地验收只使用本地 Pages 产物或模拟正式响应，拦截统计收集请求且禁用 Service Worker。

## Umami Cloud 访问统计

### 接入与页面范围

在 `rank/` 运行 `npm run build` 生成 Vue 的 Vite 多页面产物。在仓库根目录运行 `node scripts/assemble-site.mjs`，将它与根目录静态页一同复制到 `_site/`，生成城市与地点介绍，然后统一在最终 HTML 加入一个异步模块脚本。入口按实际发布文件计算公开路径，读取对应详情页的已发布商圈 ID。模块可在图片等资源仍加载时检查统计条件并启动 Umami SDK。GitHub Actions 构建验收会检查每页的配置和入口数量，并验证延迟图片不会阻塞首条上报。

| 页面 | Pageview |
| --- | --- |
| 首页、文体、二次元、活动、旅行及各独立手记 | 每次打开页面记录其公开路径 |
| 榜单、地图、问答、更新、城市指南、城市与地点介绍 | 每次打开页面记录其公开路径 |
| Vue 榜单／地图内打开已发布商圈 | 记录对应 `rank/places/<id>/` 路径。返回列表时记录列表路径，重复的路由信号合并为一次 |
| 查询、筛选、滚动锚点和同一地点的搜索定位 | 沿用当前 Pageview |
| 路线分享页、隐私说明页、巡礼演示及旧重定向入口 | 不加载 SDK。重定向后的正式目标页按自身规则记录 |

目前最终产物有 49 个公开追踪页和 5 个免统计页。新增正式静态页应进入现有 Pages 组装流程并包含完整的 `<head>`。新增 Vite 页面先登记入口，新增生成页继续由组装脚本输出。三类页面均自动接入。对于私密、测试或仅执行跳转的页面，在 `<head>` 声明 `<meta name="site-analytics" content="off">`。新增需要计数的页内视图时，应明确它的公开路径，并核查初次进入、返回和重复信号。

### 隔离与退出

- SDK 只在 `https://boluo-tangbao.github.io/bltbSch_201.github.io/` 的匹配公开路径加载。localhost、Vite 开发、其他域名和同域其他路径的预览均不加载第三方 SDK。将来改正式域名或 Pages 基址时，需同步修改 [analytics.js](../assets/js/analytics.js)、Pages 设置及 Umami 网站配置。
- 两套 Playwright 配置都拦截 Umami 收集域名的浏览器网络解析，适用于直接打开线上页面以及测试自行新建的浏览器上下文。专门的验收使用本地 Pages 产物模拟生产网址，并拦截、检查和应答收集请求。
- 现有本地 Lighthouse CI 使用隔离网络的本机预览。线上 Lighthouse 保留对真实 SDK 的下载和执行，仅拦截 `gateway.umami.is/api/send` 收集端点。
- 在站点首页页脚打开「隐私与访问统计」，点击「退出统计」。也可在正式站点同源控制台执行 `localStorage.setItem('umami.disabled', '1')`。需要恢复时点击「恢复统计」，或执行 `localStorage.removeItem('umami.disabled')` 并刷新。按浏览器配置文件分别设置，同源下的 Umami 页面共享此设置。支持浏览器提供的 Do Not Track 和 Global Privacy Control。设置从后续访问或发送生效，已记录的访问不受影响。 [Umami 排除自己的访问](https://docs.umami.is/docs/exclude-my-own-visits)

### 数据范围

正式 SDK 在生产网址、公开路径和隐私偏好检查通过后异步加载，自动追踪已关闭。站点手动提交首个 Pageview 和已确认的公开视图切换，SDK 的 `before-send` 对每次发送重建请求体。当前仅允许 `website`、`hostname` 和公开 `url`。路径来自构建产物和公开地点白名单，去掉所有查询参数和原始 hash。拒绝身份识别、性能和错误遥测等其他类型。没有上报页面标题、浏览器来源页、语言、屏幕尺寸或业务存储。SDK 下载不发 Referer，收集请求的跨站 Referer 最多包含站点源地址。服务仍可从网络请求获得 IP 和浏览器标头等连接信息。 [Umami Tracker 配置](https://docs.umami.is/docs/tracker-configuration) · [指标定义](https://docs.umami.is/docs/metric-definitions)

本机行程功能是榜单和地图上的独立交互。统计入口不读取行程状态、表单、密码、坐标、备注和加密存档，退出设置只检查 `umami.disabled`。公开旅行手记按静态页面记录，路线分享页完全免统计。SDK 属于页面第三方脚本的运行时信任边界，相关保护见 [本机保存与隐私](trip-planner.md#本机保存与隐私)。

此阶段舍弃 UTM 和广告点击参数，后台不会得到基于它们的渠道归因。若后续需要渠道统计，可先定义固定的来源枚举，按允许的键和值映射。所有自由文本、完整来源页与其余 URL 参数继续排除。

### 业务事件服务

Vue／TypeScript 可从 `rank/src/utils/analytics.ts` 导入服务。静态页在有入口时可使用 `window.siteAnalytics?.track(...)`。`isEnabled()` 表示当前允许发送且 SDK 已加载。SDK 不可用、被拦截或尚未加载时，调用直接返回，无需等待或重试。

```ts
import { analytics } from './utils/analytics'

// 未来在事件白名单登记后，由对应业务交互调用。
analytics.track('city_selected', { city: 'shanghai' })
const available = analytics.isEnabled()
```

业务事件白名单目前只含 `rank_home_open`：榜单首页文档完整打开或刷新后由统计入口提交一次，只带固定事件名和公开路径。其余业务事件仍为空。扩展时先在 [事件字典](governance/METRICS.md) 登记，再在 [analytics.js](../assets/js/analytics.js) 配置有限字段值。事件字段仅使用公开 ID 或离散枚举，行程和反馈只使用操作类型。

### 性能对比

在同一台 Windows 主机上交替测试接入前和接入后的 Pages 产物。每个页面两轮各做三次移动端冷加载，表中给出六次中位数。使用 Lighthouse 13.6.0 和 Edge 137，以本机 HTTPS 模拟正式域名，文本使用 gzip，真实 Cloud SDK 在浏览器中执行，收集的 CORS 预检和 POST 在本机应答。两组使用相同节流和 1.5 秒静默窗口。SDK 响应与收集响应分别设定 120 ms 和 80 ms 延迟。实际 Cloud 网络延迟仍随地区和网络运营商变化。

| 页面 | Performance | FCP / SI（ms） | LCP（ms） | TBT（ms） | CLS | 请求数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 首页 | 100 → 100 | 1359 → 1360 | 1359 → 1360 | 10 → 1 | 0.009 → 0.009 | 25 → 32 |
| 逛店榜单 | 76 → 79.5 | 3156 → 3167 | 4243 → 3902 | 103 → 190 | <0.001 → <0.001 | 47 → 51 |
| 商圈地图 | 87 → 85.5 | 3150 → 3011 | 3150 → 3033 | 21 → 25 | <0.001 → <0.001 | 32 → 36 |
| 日本旅行 | 99 → 99 | 1514 → 1503 | 1725 → 1604 | 45 → 33 | 0.003 → 0.003 | 17 → 21 |

每个冷启动新增站内统计模块、SDK、CORS 预检与 Pageview POST 四个请求。这四项在 Lighthouse 中记录的响应传输合计约 6.9 KiB。首页的部分接入后样本还捕获了原有的三张个人切片预览图，首页总传输中位数从约 546 KiB 增至 671 KiB。未调整媒体加载策略。较快离开页面或拦截脚本的访问可能缺失。

榜单在合并样本里的 TBT 超过现有回退阈值。结束并行浏览器回归后，单独用同配置复测三次，中位数为 Performance 79 → 80、LCP 4204 → 4203 ms、TBT 41 → 50 ms，差值低于阈值。带长任务明细的样本未发现由站内统计模块或 Cloud SDK 发起的长任务。

### 验收与上线核查

- 构建后从仓库根目录运行 `node scripts/verify-published-site.mjs` 和 `node scripts/verify-analytics.mjs`。第二项默认使用模拟 SDK。设定 `UMAMI_TRACKER_FILE` 为从 Cloud 下载的实际 `script.js`，即可用相同的请求拦截验证实际脚本及请求体。
- 统计验收结束时保留请求拦截，阻止新请求并等待正在处理的请求收尾。旅行页音频等后台请求可以在此阶段完成；浏览器和预览服务器关闭后才报告通过。
- 首次发布后，核对 Umami Cloud 的网站记录对应 `boluo-tangbao.github.io` 及代码中的 Website ID。用一个未退出统计的浏览器窗口打开站点首页，再打开一个公开页面。开发者工具 Network 中检查 `script.js` 和 `api/send` 的响应，确认 Overview／Realtime 出现这两个公开路径。核验后，站长日常使用的浏览器可恢复退出设置。已有对应网站记录时无需另建网站或增设 GitHub Secret。 [Umami 收集数据说明](https://docs.umami.is/docs/collect-data)
- 本轮验证拦截了 Cloud 收集请求。实际发布与后台入库已确认（2026-11-28 上线；2026-12-15 核对 `rank_home_open` 持续入库，见 [访问统计交接](rank-visit-handoff.md)）。中国大陆网络可达性未单独测速，仅以读者端持续产生 Pageview 为间接证据。

本地 Node 24 构建、类型检查、最终发布资源检查、154 项单元测试、5 项 Lighthouse 比较测试和活动专项均通过。Umami 模拟 SDK 与真实 SDK 各捕获 10 次受控收集，并验证筛选、返回、敏感字段、退出统计及 SDK 拦截。

发布验收三个视口合计 119 项通过、7 项按用例条件跳过。本机合跑在浏览器清理阶段触及总时限，窄屏用例已单独跑完。旧版浏览器套件分批执行合计 70 项通过、30 项失败、1 项跳过。接入前后的 B 站店单用例都显示 17 条，对照旧断言预期的 19 条。日本旅行专项的原图请求断言在接入前后都额外捕获了相同的三张原图。其余旧用例失败未逐项做基线复测。

## 建议与留言

配置在 `rank/src/data/community.json`，其中存放仓库和作者 B 站主页链接。QA 建议列表读取公开 GitHub API，不需要登录，不在前端使用令牌。

- 新留言入口跳转到作者的 [B 站主页](https://space.bilibili.com/251080996)，访客登录后可在 B 站私信；私信不在网站公开展示。历史 GitHub 留言仍保留在 Issue #1，但不再显示在网站。
- QA 表单打开 GitHub 新 Issue 页面并预填标题/正文，**必须在 GitHub 完成最终提交**。标题限 70 字、说明限 600 字，避免 URL 超过服务器长度限制。需要更多信息可在 GitHub 编辑提交内容。
- 店单中每条可见记录在右上角提供铅笔图标纠错入口（悬停提示、读屏名称均说明用途），不再重复显示整行“信息有变化”提示。点击跳到 QA 并从现有公开数据带入店名、城市、所在逛店地点、原记录位置及原页面链接；可选择搬迁、闭店、楼层变化、营业状态或其他信息。访客填写变化情况与公告链接／实地观察日期后，按“内容纠错”前往 GitHub 提交，也可复制纠错内容后通过 B 站私信反馈。600 字限制包含自动带入信息；刷新链接可恢复店铺上下文，未知地点／店名按普通建议表单处理。反馈本身不自动改动营业状态或核对日期。
- 使用 `.github/ISSUE_TEMPLATE/rank-feedback.md` 自动附加 `rank-feedback` 标签；不能使用需要仓库写权限的 `labels` URL 参数，否则普通访客可能无法提交。网站读取该标签下全部状态的 Issue，排除 PR，每页 20 条。
- QA 建议列表从 GitHub Issues 加载；打开页面或点击刷新时获取最新内容。API 限流/网络失败会保留已加载内容并提示直接去 GitHub 查看；没有离线假数据。
- GitHub 建议按纯文本呈现，不执行提交者的 HTML；建议公开展示。B 站私信仅在 B 站对话中可见。

## 作者日常管理

日常私信在 B 站处理。QA 建议在带 `rank-feedback` 标签的 Issues 中回复和跟进；关闭后网站显示“已关闭”，不等同于已经完成。添加/移除该标签可以收录/移出建议列表。

建议表单采用 **GitHub 登录后提交**，不是匿名投稿，也没有内嵌 OAuth 登录窗口；日常交流使用 B 站私信。未来需要匿名或站内直接提交建议，应接入带服务端校验、存储和管理能力的后端，不能把管理令牌放到网页。

GitHub 官方参考：[从 URL 创建 Issue 与参数权限](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue#creating-an-issue-from-a-url-query)、[公开评论 API](https://docs.github.com/en/rest/issues/comments)。

