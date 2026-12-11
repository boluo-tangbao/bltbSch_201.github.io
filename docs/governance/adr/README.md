# 技术决策记录（ADR）

记录有备选方案取舍的重要技术决策，作为后续复盘、修改决策依据及对外展示（简历／面试）的原始材料。

## 格式约定

每篇 ADR 按 **Problem → Analysis → Decision → Implementation → Result** 五段书写：

1. **Problem**：当时面对的真实问题与约束（成本、静态托管、手机阅读等）。
2. **Analysis**：考察过的备选方案及各自代价，写明被否掉的原因。
3. **Decision**：最终选择与适用边界。
4. **Implementation**：落到了哪些文件／脚本／工作流，如何验收。
5. **Result**：已验证的量化效果或状态；未复测的写明“未复测”，不写推测数字。

状态：`已采纳`／`已废弃（被某号取代）`。决策被推翻时不删除旧 ADR，改状态并链接新 ADR。

## 索引

| 编号 | 决策 | 状态 |
| --- | --- | --- |
| [0001](0001-github-pages-static-only.md) | 坚持 GitHub Pages 静态部署，不引入自建后端 | 已采纳 |
| [0002](0002-dual-frontend-architecture.md) | 主站原生 HTML/JS 与 rank Vue/Vite 双子架构并存 | 已采纳 |
| [0003](0003-deferred-feature-loading.md) | 重量级功能包按需加载（Deferred 外壳 + 验收断言） | 已采纳 |
| [0004](0004-local-only-trip-storage.md) | 行程数据仅本机保存并口令加密 | 已采纳 |
| [0005](0005-umami-whitelist-analytics.md) | Umami Cloud + 手动事件白名单，不蒜子仅作展示 | 已采纳 |
| [0006](0006-media-derivative-strategy.md) | 原件本地归档，Pages 只放网页衍生副本 | 已采纳（迁移进行中） |
| [0007](0007-lighthouse-regression-governance.md) | Lighthouse CI 中位数基线 + 历史分支回退警告 | 已采纳 |
| [0008](0008-shop-directory-evidence-model.md) | 店单状态分档 + 证据链强制保留 | 已采纳 |
| [0009](0009-rank-visit-summary.md) | 免费版以仪表盘实测更新 Rank 公开访问汇总 | 已采纳（待发布） |
| [0010](0010-selected-history-rebuild.md) | 保留 36 个版本快照重建历史，切断旧 LFS 祖先引用 | 已采纳 |

## 何时新增

做出满足以下任一条件的技术选型时：影响部署架构或成本；改变数据模型或隐私边界；引入第三方服务；对性能／体验有量化取舍；预计未来可能被重新审视。纯样式调整、内容规则细化写入既有文档即可，不另立 ADR。
