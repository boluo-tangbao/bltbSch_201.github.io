# 性能基准（BENCHMARK）

2026-12-01 首次建档。本文件是性能治理的入口与对照台账；测量方法、配置和历史归档机制的完整说明在 [Lighthouse CI 性能检测](../lighthouse-ci.md)，此处不重复，只固化口径、登记结果索引。

## 标准测试环境

| 项 | 口径 |
| --- | --- |
| 工具 | Lighthouse CI 0.16.0 + Lighthouse 13.6.0，无头 Chrome 139（更新 `@lhci/cli` 锁版本须复测自定义 LCP 审计） |
| 对象 | 实际 `_site/` 产物（先 `rank` 构建 → `assemble-site.mjs`），Pages 子路径回环预览；本地模式隔离外部域名，线上模式含 CDN／压缩／第三方（Umami SDK 加载、收集端点拦截） |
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
| 2026-11-27 | `407b8ac` | 优化前历史基线：20 组合，8 个组合存在未达标指标（移动端榜单 LCP 9.70s、商圈地图 6.31s 为最大瓶颈；桌面手记／活动页 CLS 0.44–0.61） | `docs/lighthouse-ci.md`「历史基线（修改前）」 |
| 2026-11-27—28 | `e8d38f5`→`e38550b` | webp 预览懒加载 + Vite 分屏三项优化后，`rank/dist` 首屏 JS/CSS 原始体积对照：公开路线 917.9→257.6 KiB、QA 672.5→216.5 KiB；榜单／地图本轮主要减 CSS。本轮未重测 Lighthouse 秒数 | `docs/lighthouse-ci.md`「rank 多页面资源拆分」 |
| 2026-11-28 | `e38550b` | 当前初始基线：60 次审计全表（移动榜单 Performance 62 / LCP 6.93s，较 407b8ac 提升） | `docs/lighthouse-ci.md`「当前初始基线」 |
| 2026-11-28 | — | Umami 接入前后对照：4 页移动冷加载六次中位数，每页新增 4 请求约 6.9 KiB；复测后榜单 TBT 差值低于阈值 | `docs/community.md`「性能对比」 |
| 2026-11-02 | 历史 | 按需加载两轮：首页静态依赖 JS 原始体积 1086→1010→947 KiB（非压缩传输量）；发布目录 1774 MiB→约 262 MiB（原件分离） | README「文档入口」 |

## 待办（进行中／待实现）

- 线上基线补全：2026-11-28 本机试跑移动端 3 样本均超时，尚未验证 Actions `online` 模式 20 组合完整采集与历史归档。
- `transferBudgets.online` 设置：依赖上一条。
- 分屏优化后的 Lighthouse 复测：2026-11-28 基线已部分覆盖（`e38550b`），移动端榜单 LCP 6.93s 距 ≤2.5s 目标仍远，首屏封面可发现性与剩余浏览模块拆分是下一优化项。

## 更新触发条件

- 任何影响首屏、传输量或第三方脚本的改动合入 `main` → 本文件「基线与对照索引」追加一行（前后数字、提交、出处链接）。
- 重新建立基线（换浏览器主版本、Pages 基址、预算或阈值调整） → 更新「标准测试环境／目标与回归标准」并在 `docs/lighthouse-ci.md` 同步。
- 线上审计首次完整成功 → 勾销「待办」并记录归档位置。
- 禁止登记未实测数字；估算必须标注“估算”及来源。
