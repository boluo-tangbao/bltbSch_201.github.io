# 0007 Lighthouse CI 中位数基线 + 历史分支回退警告

- 状态：已采纳（2026-11-28 全网站制建立）
- 相关：`docs/lighthouse-ci.md`、BENCHMARK.md、`scripts/lighthouse/`、`.github/workflows/lighthouse*.yml`

## Problem

性能优化必须有可复现、可比较、防回退的口径。单次跑分噪声大；不同 Chrome/系统结果不可比；优化“感觉变快”不等于真变快；历史无处沉淀，换人换机就断档。

## Analysis

- Lighthouse 单次快照：噪声高、无历史对照。否。
- CI 硬性 assert 失败即阻断发布：性能抖动会误伤内容发布，且线上受 CDN/第三方波动，不适合当发布门禁。否。
- 三次取中位数 + 持久历史 + 回退只告警不阻断：既量化又不阻塞内容上线，把“是否发布”和“是否回退”解耦。选。

## Decision

每页移动默认与桌面节流各冷加载三次，逐项（含每类资源、LCP 元素、诊断）独立取中位数；候选须同时超过历史中位数与多数历史快照、且至少两条可比历史才判回退。回退阈值：LCP 同增 >20% 且 >500ms、Performance 降 >5 分、总传输增 >20%、CLS 增 >0.05、TBT 同增 >25% 且 >75ms。传输预算以实测中位数留约 25% 余量取整。比较前强制核对可比性：模式、站点基址、运行器/架构、Chrome 主版本、Lighthouse/LHCI 版本、设备与节流、地图构建选项。

## Implementation

四个触发：PR 合并候选、部署成功后对实际发布包（核对构建 SHA）、手动 local/online、每周一线上定时。主分支本地审计与默认线上线审计写入 `lighthouse-history` 分支 `history.json`，每模式保留最新 12 次，Git 提交保留更早；运行 Artifacts 存三次 HTML/JSON/诊断/快照 30 天。Windows 本机基线与 Ubuntu Actions 历史分开保存。升级 `@lhci/cli` 锁版本须复测自定义 LCP 审计。

## Result

已建立 60 次审计的初始基线（2026-11-28，`e38550b`）与优化前对照（2026-11-27，`407b8ac`）。指标/预算超限只发警告，构建错误、路由失效、报告不完整才使审计作业失败，Pages 部署仍由原构建与验收作业把关。线上基线尚未跑通：2026-11-28 本机试跑移动端 3 样本超时，`transferBudgets.online` 待同环境数据积累（ROADMAP P1）。（后续：2026-12-08 线上基线已跑通并启用 `transferBudgets.online`，见 BENCHMARK.md；截至 2026-12-15 第 2 个定时 `online` 快照待产出。）
