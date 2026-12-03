# 0005 Umami Cloud + 手动事件白名单，不蒜子仅作展示

- 状态：已采纳（2026-11-28 上线）
- 相关：`docs/community.md`（接入规则）、`METRICS.md`（机制层事件字典）、`assets/js/analytics.js`、`rank/src/utils/analytics.ts`

## Problem

需要知道哪些页面／商圈被读、为数据驱动迭代提供信号，但站点是静态的（ADR-0001），且读者含未成年同好：不能引入重遥测；不蒜子只显示累计数，无法按页分析；作者还要能一键退出、审计上报内容。

## Analysis

- Google Analytics 等大厂遥测：字段多、退出机制不透明，与“最小上报”冲突。否。
- 自托管 Umami：可控但要服务器，违背成本约束。否。
- Umami Cloud 免费档 + 关闭自动追踪：托管零运维，SDK 可审计，字段可裁剪。选。

## Decision

只上报手动提交的首个 Pageview 与已登记视图；`before-send` 重建请求体，仅允许 `website`、`hostname` 与公开 `url`（去查询参数与 hash，路径来自构建产物与公开地点白名单）；拒绝身份识别、性能与错误遥测；舍弃 UTM 归因。业务事件必须先进事件字典（`docs/governance/METRICS.md`）再进白名单，禁止用户文本／坐标／路线内容。SDK 仅在正式域名公开路径加载；分享页、隐私页等免统计。Do Not Track／GPC 与 localStorage 退出全部支持。

## Implementation

组装脚本逐页注入统计入口，`scripts/verify-analytics.mjs` 校验每页配置与入口数量；两套 Playwright 与线上 Lighthouse 拦截收集端点保证测试不外发；Umami 不可用时 `track()` 静默返回，不阻塞页面。

## Result

49 个公开追踪页 + 5 个免统计页纳入逐页验收；接入成本实测为每冷启动 +4 请求约 6.9 KiB，4 页前后对照与榜单 TBT 复测记录在 `docs/community.md`「性能对比」。业务事件白名单当前为空，属有意的空运行期。
