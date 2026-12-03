# 0001 坚持 GitHub Pages 静态部署，不引入自建后端

- 状态：已采纳（2026-09 起持续有效）
- 相关：README「首次 Pages 部署和以后自动发布」、`docs/trip-planner.md#本机保存与隐私`、DEVELOPMENT_PRINCIPLES 第 7 条

## Problem

个人站点承载榜单、活动相册、旅行手记与行程工具，需要免费或近零成本、免运维、可持续发布，同时读者数据（行程、地址）不能上传到作者无力承担保管责任的服务器。

## Analysis

- 自建服务器／云函数＋数据库：能做云端同步和账号，但要付服务器与数据库费用、承担安全与可用性责任，个人项目无对应收益。否。
- BaaS（Firebase／Supabase 等）：免运维但引入供应商锁定、免费额度政策风险与跨境访问不稳定；且站点内容本身完全不需要写能力。否。
- GitHub Pages + Actions 纯静态：发布链路已在仓库内（deploy.yml），成本为零，数据用 Git 版本化，天然满足“可追溯”；限制是无服务端路由、单包体积与 Actions 额度。选。

## Decision

所有功能必须在“静态产物 + Git 跟踪数据 + 只读第三方服务”内实现；需要状态的地方交给浏览器本机（localStorage／内存）或既有第三方（B 站、Umami、不蒜子）。新增服务端能力前必须先证明静态方案不可行并经作者确认。

## Implementation

- 路由用 hash（`#/place/ID`）适配子路径与无服务端重写；行程口令加密仅存本机；留言跳转 B 站私信、建议走 GitHub Issues。
- 发布体积监控：`verify-published-site.mjs` 内置 900 MiB 预算，超限走 `prepare-pages-upload.mjs` 清理 Actions 机器临时副本，而不是升级基础设施。

## Result

零服务器成本运行至今；全部业务数据在 Git 历史中可回滚（`git revert` 即回退发布）；行程隐私边界经文档与测试固定（`docs/trip-planner.md#本机保存与隐私`）。
