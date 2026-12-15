# 0009 免费版 Rank 访问汇总

- 状态：已采纳并上线（2026-12-04 正式交接；2026-12-15 核对 `rank_home_open` 持续入库）

## Problem

Rank 需要展示首页累计打开和近七天访客。Umami Cloud Hobby 缺少授权 API，站点继续使用 GitHub Pages 静态托管。

## Analysis

Pro 的 API 可自动读取，但需要改变套餐。专用看板 Share URL 会让持链接者看到配置的报表，且可使用分享令牌查询获授权的汇总。仪表盘手动抄录与官方导出可使用现有账号，并保留明确来源。 [Umami 套餐](https://umami.is/pricing) · [看板分享](https://docs.umami.is/docs/add-a-board)

## Decision

作者选择使用专用看板。分享链接存于 Actions Secret，由构建阶段只读查询。近七天访客和交接后累计分别更新，公开端使用静态汇总。保留授权 API 与手动补录方式。

## Implementation

`refresh-rank-visits.mjs` 核对分享类型与网站授权范围，读取访客汇总和首页事件序列，按截止时间更新生活站页脚。Actions 提供仅读验证入口。 [交接记录](../../rank-visit-handoff.md)

## Result

2026-12-03 对本站专用看板的只读验证成功，能读取访客汇总与首页事件序列。首页事件采集待发布，正式交接待确认。（后续：2026-12-04 完成交接，2026-12-15 核对事件持续入库，交接后 165 次、首页累计 1006，见 [交接记录](../../rank-visit-handoff.md#交接后入库核对2026-12-15)。）
