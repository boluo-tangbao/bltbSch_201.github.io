# Rank 访问统计交接

当前状态是本地实现待发布。交接配置 [rank/visit-handoff.json](../rank/visit-handoff.json) 为 `null`，公开汇总是 `pending`。第一阶段可先部署首页打开事件，待确认 Umami 实际入库后再封存首页读数。近 7 天访客可先接入只读看板。

## 旧计数覆盖

| 页面（以当前项目基址为准） | 旧接入证据 |
| --- | --- |
| `rank/` 榜单首页 | `rank/src/App.vue` 挂载 `VisitCounter`，最早随 `530fca8` 发布。 |
| `rank/guide/` 地图 | `rank/src/Guide.vue` 挂载同一组件，最早随 `530fca8` 发布。 |
| `rank/qa/` QA 与建议 | `rank/src/Qa.vue` 挂载同一组件，最早随 `530fca8` 发布。 |
| `rank/updates/` 全部更新 | `062b821` 新增 `rank/src/Updates.vue` 和更新页入口，源码接入日期为 2026-10-03（北京时间）。 |

旧组件仅在正式主机动态加载不蒜子 2.3，页脚读取 `site_pv`。最早核实的成功部署为 **2026-09-20 10:25:11（北京时间）**，当时使用 `/jimmyGu.github.io/rank/`，随后 `f5e4071` 将默认基址改为 `/bltbSch_201.github.io/rank/`。2026-11-29 14:49:26 成功部署的 `d7fb319` 包含现有 Umami 接入及旧组件。 [首次部署状态](https://api.github.com/repos/boluo-tangbao/bltbSch_201.github.io/deployments/6548149530/statuses) · [现行部署状态](https://api.github.com/repos/boluo-tangbao/bltbSch_201.github.io/deployments/8141472980/statuses)

Git 历史与现行构建只发现表中四页挂载旧组件。Rank 路线分享、城市指南、独立城市／地点介绍，以及同项目的个人首页、活动、文体、二次元、旅行页没有旧组件。正式站的静态 HTML 和榜单 JS 与源码证据相符。域名根路径返回 404。同域另一个 Pages 项目现行公开源码的首页、博客、教育和项目页均未发现不蒜子接入。这些线索只能确认已核对页面的接入情况，域名计数器的完整历史贡献无法还原。两个基址时期也无法用当前首页的 `page_pv` 回填。 [同域项目现行源码](https://github.com/boluo-tangbao/jimmyGu.github.io/tree/main)

## 历史档案

| 记录日（北京时间） | 来源与范围 | 读数 |
| --- | --- | ---: |
| 2026-11-30 | 用户提供的不蒜子 `site_pv`，整个 `boluo-tangbao.github.io` | 2,183 |
| 2026-11-30 | 用户提供的不蒜子 `page_pv`，现行榜单首页 | 670 |

这是现有最早的数值快照。两个读数的准确时分秒及原始响应未提供，各范围目前只有一次快照。取得第二个同服务、同路径范围的读数后，可标注具体区间并用后值减前值。[rank-visit-archive.json](../data/rank-visit-archive.json) 保存旧快照、用户提供的 Umami 三天截图转录，以及单独标明的逐日、逐路径和访客模拟。不蒜子 `site_uv` 暂无实测读数，Umami 截图中的 26 位访客按其原区间保存。档案不进入 Pages 发布目录。

现有 Umami Pageview 在打开已知商圈、返回列表及部分浏览器恢复时也会发送。已有 Pageview 无法单凭路径证明是整页打开。档案按北京时间保存已核实的首页打开事件每日汇总，缺日以 `null` 表示。首日、交接日和最新查询日可含部分时段。交接日的前后用同一个时刻切开，公开累计计入交接后部分。

## 网页显示

- 榜单首页累计打开使用封存的不蒜子首页读数加交接后首页完整打开次数。
- 近 7 天站点访客使用同一 Umami 网站属性、正式域名、页面浏览的一次区间汇总。区间为所示截止时刻向前 7 × 24 小时，可由只读看板、授权 API 或仪表盘实测提供。 [Umami 网站汇总 API](https://docs.umami.is/docs/api-reference/get-website-stats)
- 两项分别保留上次查询成功值与更新时间。网页读取的 `rank/visits.json` 只含这两项汇总和状态，历史明细、交接证据与模型保存在仓库档案中。

## 免费版看板自动同步

1. 在 Umami 的 **Boards** 列表找到当前站点的 Website Board。添加 Metrics bar 和 Events chart，点 **Share**，在无痕窗口确认看板公开内容与可选日期。查询需要域名和事件筛选权限，分享设置如有 **Allow filters**，请开启。 [Umami 看板分享](https://docs.umami.is/docs/add-a-board)
2. 将生成的 `https://cloud.umami.is/share/…` 原始链接存入仓库 **Settings → Secrets and variables → Actions**，名称为 `UMAMI_SHARE_URL`。链接和获取的分享令牌只用于 Actions 的只读查询。Umami 看板的分享视图对持链接者可见。
3. 工作流随代码发布后，在 Actions 手动运行 Pages 工作流并勾选 `verify_umami_share`。这次运行只验证两项的汇总读取权限，不更新文件或触发部署。若首页打开采集尚未上线，事件暂时为 0 也可完成权限验证。正式交接仍需在采集上线后确认 `rank_home_open` 入库。
4. 正常部署和每天北京时间约 08:23 的定时运行，会使用看板读取汇总。同步失败时沿用最近成功值与原截止时间，两项分别更新。有 `UMAMI_API_KEY` 时，正常同步优先使用授权 API。 [Umami 分享授权接口](https://docs.umami.is/docs/api-reference/get-share-by-slug)

## 免费版手动补录

Umami Cloud Hobby 可继续采集统计。API access 属于 Pro 及以上套餐。免费版还可从仪表盘或官方导出核对后手动补录。 [Umami 套餐](https://umami.is/pricing) · [Umami 官方导出](https://docs.umami.is/docs/cloud/export-data)

在 Umami 的 Preferences 选北京时间。在网站 Overview 选择最近 7 个完整自然日，把 `Visitors`、起始日零点、最后一日结束后的零点和来源写入 [访问档案](../data/rank-visit-archive.json) 的 `manualUmamiReports.recentVisitors`。例如所选范围为 11 月 26 日到 12 月 2 日，起止为 `2026-11-26T00:00:00+08:00` 和 `2026-12-03T00:00:00+08:00`。字段为 `count`、`startAt`、`endAt`、`source`。只拿到快照且区间未知时，先留在历史档案。

首页打开事件上线后，在 Events 确认 `rank_home_open` 有实测记录，把事件查询区间、数量与来源填入交接配置的 `verified`，再封存不蒜子首页读数。后续将从交接精确时刻起算的 `rank_home_open` 累计填入 `manualUmamiReports.postHandoffOpens`，字段同上，`startAt` 等于交接时刻。仪表盘日期选择器只能按天时，用官方导出核对实际事件时间；未核实时保留已有公开累计。

运行 `node scripts/refresh-rank-visits.mjs` 可本地生成汇总，正常 Pages 构建也会执行。两项各按自己的截止时间更新，相同或较早的快照沿用原汇总，累计读数回退需要重新核对。

## API 路径与交接依据

1. 发布事件采集阶段，保留 `rank/visit-handoff.json` 的 `null` 值。`rank_home_open` 只在当前 Rank 首页文档加载 SDK 后提交一次，支持带筛选或商圈链接的初次加载、刷新及 `index.html` 入口。页面内筛选、切换详情、组件重挂载和浏览器恢复同一个文档沿用原打开。现有 Pageview 和退出统计、DNT、GPC 等设置继续生效。
2. 使用看板分享 Secret 或有当前网站查询权限的 `UMAMI_API_KEY`。在默认分支手动运行 Pages 工作流，填写 `verify_rank_visits_from`，起点用已核实的事件上线时间，格式 `YYYY-MM-DDTHH:mm:ss+08:00`。这次运行只查询，不部署。日志给出北京时间查询起止、首页打开事件总数和近 7 天站点访客。也可在受控终端提供同名环境变量，再运行 `node scripts/refresh-rank-visits.mjs --verify-from <北京时间>`。将成功查询的区间、读数和 Actions 运行链接留作证据。 [Umami Cloud API Key](https://docs.umami.is/docs/cloud/api-key) · [事件时间序列](https://docs.umami.is/docs/api-reference/get-website-event-series)
3. 确认旧 `page_pv` 的键覆盖现行榜单首页计数范围，保留原始读数证据。旧脚本通过 Referer 请求 JSONP，浏览器不会发送片段，但查询参数和 `index.html` 能随同域来源路径出现。确认服务对这些入口如何处理；若分别落在不同键，须取得可核实的去重范围和读数，再封存。按实际读数时间（北京时间精确到秒）编辑 `rank/visit-handoff.json`，使用下列结构，所有尖括号均为待填写字段：

   ```text
   at       = <不蒜子交接读数时间，+08:00>
   scope    = /bltbSch_201.github.io/rank/
   old      = { metric: "page_pv", count, source, scopeEvidence }
   verified = { from, through, count, source }
   ```

   `verified.from` 与 `verified.through` 来自同一次成功 Umami 查询，结束时间不得晚于 `at`。`scopeEvidence` 记录旧指标、路径与别名处理。`source` 记录可追溯的公开依据或脱敏存档位置。如需收录旧基址或其它页面，先重新审定口径，当前实现只接受现行首页。
4. 发布封存配置。首次成功的 API 查询才会生成 `active` 汇总，页脚随后停止加载不蒜子。Umami 查询以 `at` 为界，`[verified.from, at)` 用于趋势，`[at, updatedAt)` 用于新累计。核对页脚等于旧首页读数加交接后打开次数，并核对更新时间与 JSON 来源。首次查询失败会阻止切换；后续查询失败保留最近一次成功汇总及其原更新时间。

汇总随正常 Pages 构建刷新，定时任务在北京时间每天约 08:23 运行。GitHub Actions 将成功结果记入档案的 `syncCheckpoint`，公开页脚仅使用同源静态汇总。首页事件查询重读最近两天，已归档日期可跨服务保留期复查。
