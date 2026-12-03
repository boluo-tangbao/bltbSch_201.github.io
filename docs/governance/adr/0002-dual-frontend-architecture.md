# 0002 主站原生 HTML/JS 与 rank Vue/Vite 双子架构并存

- 状态：已采纳
- 相关：README「活动相册与主站文件结构」、ARCHITECTURE.md、`scripts/assemble-site.mjs`

## Problem

站点前半部分是内容型页面（活动、旅行、文体、隐私），更新以作者手工与脚本生成为主；榜单是重交互应用（筛选、地图、行程、导出、主题）。若强行统一技术栈：内容页套进 Vue 会让简单页面背上构建与运行时成本，榜单退回原生 JS 则重复造状态管理轮子。

## Analysis

- 全站 Vue/Vite 一体化：依赖图统一，但内容页与其生成脚本需全部迁移，历史 HTML 与统计入口重写，收益不明显。否。
- 全站原生 JS：榜单的筛选／详情／行程共享状态难以维护。否。
- 双架构 + 组装合并：各按场景选型，`assemble-site.mjs` 把主站文件与 `rank/dist` 合成单一 `_site/`，对读者仍是同域同站。选。

## Decision

内容页保持根目录 HTML + `assets/` 共享脚本；榜单留在 `rank/`（Vue 3 + TS + Vite 多页）。两栈只经“组装脚本”汇合，不互相 import；共用逻辑（统计入口、页面元信息、城市链接填充）下沉到 `scripts/` 与 `assets/js/`，由构建注入 rank 产物（如 `vite.config.ts` 的 `fillHomeCityLinks`）。

## Implementation

- Vite base `/bltbSch_201.github.io/rank/`，CI 按 `configure-pages` 真实基址推导；`assemble-site.mjs` 合并输出并生成城市／地点介绍页与 `sitemap.xml`。
- 验收统一在 `_site/` 上做（verify + Playwright），保证两栈产物一致性在发布前检查。

## Result

内容页零构建可改、榜单保留组件化开发；单一 Pages 部署无路由冲突。代价是双份依赖与两条构建命令，由 CI 串行覆盖。是否合并为单一工程属长期规划，无当前痛点不启动。
