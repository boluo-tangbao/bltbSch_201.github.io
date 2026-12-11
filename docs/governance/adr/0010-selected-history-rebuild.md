# 0010 按选定版本重建 Git 历史

- 状态：已采纳（2026-12-11，用户明确授权重建）

## Problem

作者只需要少量可恢复的重要版本，旧分支和大量标签仍使早期 LFS 历史可达。当前主站已经不用 LFS，但历史引用、服务器上的 LFS 原文件及账号带宽统计属于不同的清理范围。

## Analysis

仅删除标签不会切断主线祖先链；只停用 `.gitattributes` 的 LFS 规则也不会移除旧文件指针。删除并重建整个 GitHub 仓库会影响仓库元数据，因此采用保留原仓库、重新连接所选文件快照的方式。独立的 Lighthouse 报告分支需要保留报告数据。

逐个检查原选定的 51 个版本：15 个版本含同一批 13 个 LFS 视频指针及旧版 LFS 下载配置。用户决定剔除这些版本，保留其余 36 个版本的内容，旧标签名称不再保留。

## Decision

以 36 份原始 Git tree 建立新的单链历史，第一个提交没有父提交；每个里程碑的文件内容、原作者与原日期保留，提交号重新生成，版本名称写入提交说明。当前版本之后增加本次部署适配与技术记录提交。

`lighthouse-history` 保留完整报告文件快照并重建为独立根提交；移除旧业务分支 `site-restructure-01` 和原来的 173 个标签。保留 GitHub 仓库、Pages 地址和已有账号设置。

## Implementation

- 先制作不使用硬链接的本地镜像备份 `original-history-backup.git`，完整性检查通过；旧工作目录和外置媒体原件不作为清理目标。这是 Git 对象备份，不冒充 LFS 媒体原件备份。本轮不下载或物理删除服务器上的 LFS 原件。
- 逐个验证 36 份新提交的 tree 与原版本完全相同；新历史跨全部可达提交的 LFS 指针数量为 0，旧祖先提交不属于新链。
- [版本与提交号对照](../history-rebuild-20261211.json) 持久化原版本、新旧提交号和 tree 编号。旧日志中的原提交号仅保留为历史出处，不保证远端仍可直接打开。
- `.github/workflows/deploy.yml` 在强制推送时使用新 `github.sha` 比较排名，普通推送继续使用 `github.event.before`。原因是新检出不含旧历史的 before 提交；对新提交自身比较不会制造虚假的排名调整记录。已在独立新历史中复现旧基准不可读，并验证新基准通过、places 与 updates 均未修改。
- 远端引用采用原子推送，并逐项校验预期旧提交号；任一分支或标签发生并发变化即停止。更新后同步日常工作副本，防止旧分支和标签再次推回。

## Result

本地隔离检出验收：163 项单元测试通过；数据校验、类型检查、构建、组装、发布资源、活动和统计验收均通过；Playwright 验收 120 项通过、9 项按原配置跳过。36 份历史文件快照逐个一致，Lighthouse 报告 tree 一致。

Git 历史重写不会自动清除 GitHub 上的 LFS 对象，不能据此声称服务器存储已归零或当月下载用量已撤销；服务端 LFS 清理和 9 GB 用量来源继续由原工单核对。[GitHub LFS 清理说明](https://docs.github.com/en/repositories/working-with-files/managing-large-files/removing-files-from-git-large-file-storage#git-lfs-objects-in-your-repository)
