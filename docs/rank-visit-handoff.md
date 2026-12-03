# 建站以来访问统计与 Rank 页脚交接

建站以来的历史档案以旧不蒜子实测、历史推算和 Umami 实测接续。逐日、页面和其他缺项可保留推算，重叠时段优先采用实测。首页打开事件已部署，实际入库仍在核对。公开页脚继续使用独立的交接配置 [rank/visit-handoff.json](../rank/visit-handoff.json)，其状态为 `pending`。这个状态不影响历史档案计算。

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

| 快照时间（北京时间） | 来源与范围 | 读数 |
| --- | --- | ---: |
| 2026-11-30 00:36:15 | 不蒜子 `site_pv`，整个 `boluo-tangbao.github.io` | 2,183 |
| 2026-11-30 00:36:15 | 不蒜子 `page_pv`，现行榜单首页 | 670 |
| 2026-11-30 00:36:15 | 不蒜子 `site_uv`，整个 `boluo-tangbao.github.io` | 891 |

三项读数来自同一份 HTTP 200 的不蒜子 JSONP 原始响应，Referer 是正式榜单首页。查询命令、响应时间和原始返回值留在 Codex 聊天「现在之前的不蒜子统计有没有用户访问的数据？」中。[结构化访问档案](../data/rank-visit-archive.json) 保存旧快照、Umami 截图和查询结果，以及单独标明的逐日、逐路径、访客和会话推算。

### 建站以来累计浏览

本次总览以 **2026-12-03 14:43:34（北京时间）** 为截至时间。旧快照之前的累计用不蒜子实测值，自 **11 月 30 日 00:36:16** 起用 Umami 同一范围的 Pageview 接续。Umami 从 11 月 29 日起的记录可用于补充这几天的趋势，其中落在快照之前的浏览已由旧累计覆盖。

| 范围 | 旧累计 | 快照后 Umami | 接续总数 |
| --- | ---: | ---: | ---: |
| 同域名 | 2,183 | 251 | **2,434** |
| 榜单首页 | 670 | 105 | **775** |
| 同域名内其余路径合计（按差值） | 1,513 | 146 | **1,659** |

旧同域名读数包含无法逐路径还原的历史贡献，故 2,434 按域名报告。首页后段使用精确路径 `/bltbSch_201.github.io/rank/`。Umami 的普通 Pageview 包含从商圈详情返回榜单等记录，接续总数的单位为「浏览」。旧数据的逐日、逐路径归属由现有模型补齐，日期或路径有 Umami 实测时优先使用实测。

访客和会话按区间展示。不蒜子快照累计 **891 位访客**。同域名快照后 Umami 实测 **25 位访客、34 次会话**，其中榜单首页为 **22 位访客、23 次会话**。跨服务无法确认访客是否重复，建站以来独立访客总数无法从这些汇总精确计算。历史会话仍可参考模型中的 **1,600 次**估算。Umami 从 11 月 29 日起的完整观测为同域名 **32 位访客、42 次会话、282 次浏览**，其中首页为 **26 位访客、28 次会话、122 次浏览**，该区间与旧快照重叠。

### 分页面浏览

访问档案的 `historicalOverview.pageViewBreakdown` 收录 30 条路径。旧首页使用不蒜子实测值，其余历史路径沿用原来的分配估算，Umami 区间内的浏览来自按路径分组的实测。25 条有实测浏览的路径合计 251 次，与同区间的同域总数一致。

| 页面 | 快照前 | 快照后实测 | 接续浏览 |
| --- | ---: | ---: | ---: |
| 榜单首页 | 实测 670 | 105 | 775 |
| 新世界城 | 估算 181 | 17 | 约 198 |
| 南京路百联 | 估算 169 | 14 | 约 183 |
| 华盛小亭 | 估算 145 | 18 | 约 163 |
| 地图找店 | 估算 48 | 5 | 约 53 |

旧模型中尚未分配到具体路径的 60 次继续保留。部分路径只有后段实测，旧值与接续总数留空。路径级浏览可以汇总，路径级访客可能重复。

### 访客构成

旧阶段按原模型估算到 2026 年 11 月 30 日。各维度都以同一批 **1,400 位模拟访客**为基数，维度之间不相加。不蒜子同域实测 **891 位**单独保留。

| 维度 | 旧阶段估算分布 |
| --- | --- |
| 国家或地区 | 中国大陆 1,077（76.9%）、中国香港 161（11.5%）、美国 108（7.7%）、英国 54（3.9%） |
| 设备 | 手机 1,023（73.1%）、桌面 377（26.9%） |
| 操作系统 | Android 754（53.9%）、Windows 377（26.9%）、iOS 269（19.2%） |
| 浏览器分类 | Edge 592（42.3%）、Chrome 431（30.8%）、iOS 浏览器 269（19.2%）、Firefox 108（7.7%） |

档案采用原模型中的浏览器标签。访客构成只补入旧阶段估算，Umami 共享看板用于读取网站流量及事件汇总。

GitHub Secret 保存分享链接供 Actions 使用。Umami 分享页对持链接者开放。按站长要求，访客构成与访客明细不作为本项目分享看板的公开内容。[Umami 分享范围](https://docs.umami.is/docs/add-a-board#share-a-board) · [GitHub Secrets](https://docs.github.com/en/actions/concepts/security/secrets)

现有 Umami Pageview 在打开已知商圈、返回列表及部分浏览器恢复时也会发送。已有 Pageview 无法单凭路径证明是整页打开。档案按北京时间保存已核实的首页打开事件每日汇总，缺日以 `null` 表示。首日、交接日和最新查询日可含部分时段。交接日的前后用同一个时刻切开，公开累计计入交接后部分。

## 对外显示文案

历史总览标题使用「网站访问统计」。实测项可标注「网页采集数据」。含历史推算的图表加一行说明「数据来自不蒜子和 Umami，早期缺失明细为估算」。纯估算的访客构成标注「早期访客构成（估算）」。

## 现有网页的独立显示流程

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
