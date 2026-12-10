# 汤包的生活手记

菠萝汤包scho 的中文个人站点：主站记录活动相册、旅行手记、圣地巡礼与文体生活，`rank/` 是独立的逛店体验榜单（按城市归档，作者维护真实体验）。

- 站点首页：<https://boluo-tangbao.github.io/bltbSch_201.github.io/>
- 榜单：<https://boluo-tangbao.github.io/bltbSch_201.github.io/rank/>
- 地图与详细评价：<https://boluo-tangbao.github.io/bltbSch_201.github.io/rank/guide/>
- 仓库：<https://github.com/boluo-tangbao/bltbSch_201.github.io>

## 站点结构

- 主站：根目录公开 HTML（首页、活动、旅行、巡礼、手记、隐私等），共享样式与交互在 `assets/css/`、`assets/js/`，原始活动素材在 `content/activities/`。
- 榜单：`rank/` 独立 Vue 3 + TypeScript + Vite 项目；GitHub Actions 将主站网页素材与榜单构建产物一起组装到 `_site/` 发布。
- 目录明细、原件与生成副本的区分、本地清理方法见 [本地文件结构](本地文件结构.md)；清理用 `node scripts/clean-generated.mjs`（加 `--apply` 执行）。

## 功能与历史

按用户要求实施的功能、性能优化与规范变更按日期记录在 [CHANGELOG.md](docs/governance/CHANGELOG.md)（含量化数字与口径）；业务路线与规划见 [ROADMAP.md](docs/governance/ROADMAP.md)。更早的逐次改动不单独维护，查 `git log` 与 `docs/research/`。榜单交互细节（紧凑／舒适视图、Day/Night 主题、商圈对比、标签胶囊、导出海报版式等）以 [共享视觉规则](docs/visual-rules.md) 为准。

## 文档入口

分两层看：**机制层**（工程原则、路线、架构、数据规范、性能基准、指标口径、变更史与 ADR，统一放在 [docs/governance/](docs/governance/DEVELOPMENT_PRINCIPLES.md)）规定“做任何改动后要回写什么”；`docs/` 其余文档与 [AGENTS.md](AGENTS.md) 是**业务规则与操作指南**，规定“这类内容怎么维护”。

### 长期规则与原则

| 想了解什么 | 文档 |
| --- | --- |
| 机制层：工程原则与成果记录（区别于下列业务规则文档） | [长期开发原则](docs/governance/DEVELOPMENT_PRINCIPLES.md) · [发展路线](docs/governance/ROADMAP.md) · [系统架构](docs/governance/ARCHITECTURE.md) · [数据规范](docs/governance/DATA_SCHEMA.md) · [性能基准](docs/governance/BENCHMARK.md) · [指标口径与事件字典](docs/governance/METRICS.md) · [变更日志](docs/governance/CHANGELOG.md) · [技术决策 ADR](docs/governance/adr/README.md) |
| 业务维护规则的总索引（各栏长期要求） | [AGENTS.md](AGENTS.md) |
| 店铺营业分类与原始依据保留要求 | [店铺一览固定维护规则](docs/shop-directory-rules.md) · [账号检索流程](docs/shop-account-research.md) |
| 店铺定时／批量核对（判定表、禁止项与收尾） | [店铺核对清单](docs/shop-verification.md) |
| 新增城市的研究、谷店一览、现场图集与网图补充全流程 | [新增城市与商圈的完整工作方法](docs/city-expansion-workflow.md) · [研究工作单](docs/templates/city-research.md) |
| 查店铺、坐标与图集的原始来源 | [店铺与素材来源](docs/research-sources.md) |

### 栏目与内容写法

| 想了解什么 | 文档 |
| --- | --- |
| 填写店铺、图集、地图和更新记录 | [城市归档填写指南](docs/city-data.md) |
| 逛店清单、本机行程、加密保存与隐私 | [逛店行程（含本机保存与隐私）](docs/trip-planner.md) |
| 分享图文、公开路线与按城市逛入口 | [分享与城市入口说明](docs/sharing-and-discovery.md) |
| 添加活动和维护相册 | [活动记录维护](docs/activities.md) |
| 旅行照片手记（单日游／多日游） | [旅行照片手记模板](docs/templates/travel-photo-journal.md) |
| 日本旅行与圣地巡礼素材 | [日本旅行素材与发布](docs/pilgrimage.md) |
| 接入 B 站视频、章节定位与手动加载 | [B 站章节播放器实施说明](docs/bilibili-chapters.md) |
| 角色、封面图片的来源与处理规范 | [页面素材说明](docs/visual-assets.md) |
| 全站随身控制台与歌单 | [站点控制台说明](docs/site-console.md) |
| 地图配置与 AK 使用 | [百度地图接入](docs/baidu-map-security.md) |
| 访问统计、建议和留言管理 | [访问统计、QA 与留言](docs/community.md) |
| 兰州网页文稿与视频口播稿 | [兰州内容草稿](docs/drafts/lanzhou-drafts.md) |

### 工程与验收

| 想了解什么 | 文档 |
| --- | --- |
| 项目目录、原件、生成副本与清理方法 | [本地文件结构](本地文件结构.md) |
| Lighthouse 性能预算、本地复测和基线 | [Lighthouse CI 性能检测](docs/lighthouse-ci.md) |
| 作者日常复核 | [待复核清单](docs/maintenance/review-queue.md)（`rank/` 内 `npm run review:shops` 按当天重新生成；已确认门店不重复列为营业待核，清单不进入网站） |

## 下次更新，只需改这些文件

| 想做什么 | 文件 |
| --- | --- |
| 新增店铺、改评价、档位与顺序 | `rank/src/data/places.json`（按城市分组，填写规则与模板见 [城市归档填写指南](docs/city-data.md)，保存为 UTF-8） |
| 商圈店铺一览、营业与主营依据 | `rank/src/data/shop-directories.json`；遵循 [固定维护规则](docs/shop-directory-rules.md) |
| 记录新增、排名、内容、图集和地图更新及原因 | `rank/src/data/updates.json` |
| 改标题、署名、评价标准、城市颜色 | `rank/src/data/site.json` |
| 上传店铺封面和详情照片 | `rank/public/images/places/对应城市/` |
| 新增活动、改分类 | `content/activities/日期：活动名称/event.json`（双击 `补齐活动配置.cmd`，流程见 [活动记录维护](docs/activities.md)） |
| 旅行手记、巡礼、短途、随手拍记录 | `content/pilgrimage/`、`content/photo-journals/`、`content/short-trips/`、`content/personal-snapshots/`（细则见 [日本旅行素材与发布](docs/pilgrimage.md) 等对应文档） |
| 改主站栏目文字与入口 | 根目录对应 HTML |
| 改主站样式、交互 | `assets/css/`、`assets/js/`（rank 继续在自己项目内修改） |

最简流程：上传图片 → 修改 JSON → 推送到 `main` → Actions 自动记录榜内顺序调整、验收并部署 → 打开站点确认。无需手动生成排名记录或改组件代码；也可以把条目、评价与图片直接交给 Agent 更新。

## 首页卡片与个人快照

首页依次是「最近活动」卡片（组装时取活动清单首条）、「按城市逛」轻量入口、旅行封面（接近视口时加载）、角色相册（默认 6 位，可展开）和「此刻的我」轮播。样式在 `assets/css/home.css`，交互在 `assets/js/script.js`。

「此刻的我」只维护 `content/personal-snapshots/records.json`（唯一 ID、标题、贴纸、说明、标签、收录日期、图片路径），不手改首页卡片数量。原图放已忽略的 `.local-media/personal-snapshots/` 并记录 SHA-256，运行 `node scripts/prepare-personal-snapshots.mjs` 生成 480px 预览、1600px 高清 WebP 与展示清单 `assets/data/personal-snapshots.json`；核对文字清晰度后将网页图片与清单一并提交，更换素材用新文件名避免旧缓存。轮播默认 6.5 秒自动播放，悬停／聚焦／后台时暂停，系统减少动态效果时不自动播放；清单加载失败或无 JavaScript 时保留首份卡片与高清图链接。收录日期不表示测试完成日期，不代写用户感想。

## 榜单数据链要点

- 图片与视频：`npm run dev`／`build` 自动运行 `prepare:media`，用 Sharp 与随依赖安装的 FFmpeg 生成预览与索引（`rank/public/images/previews/`、`rank/src/data/media-previews.json`，均忽略提交）；列表懒加载 320/640px 预览，点击后加载 1280px 查看图，视频先封面后播放。图片原件保留，“打开原图”在正式构建中指向 GitHub 固定版本文件页；新增站内视频先运行 `node scripts/compress-local-videos.mjs` 再构建提交，原件按原路径归档于本地 `.local-media/video-originals/`。
- 导出：榜单与清单导出按需加载；Canvas 海报为 Day 粉白／Night 绿黑版式，宽 1200px、单页不超 3000px，按卡片行分页，默认导出当前筛选。单条名称最长 160 字、城市 80 字、短评 600 字，长篇内容放 `details`。英文标题字体 Barlow Condensed ExtraBold（SIL OFL）已本地打包，导出不依赖在线字体。
- 快闪档期按中国时区当前日期自动判断开始／结束，到期退出当前可用路线但不改写原始证据；商场、商圈与独立店统称“逛店地点”，按“处”统计，常规门店按“家”、快闪按“项”。更多口径见 [店铺一览固定维护规则](docs/shop-directory-rules.md) 与 [共享视觉规则](docs/visual-rules.md)。

## 开发与验证

使用 **Node.js 24 LTS** 和 npm（CI 同主版本，`rank/.nvmrc` 约定）；Vue 3 + TypeScript + Vite，无后端、数据库或账号系统。

```sh
cd rank
npm ci
npm run dev            # http://127.0.0.1:5173/bltbSch_201.github.io/rank/
npm run validate:data  # JSON/内容校验
npm test               # 单元测试
npm run build          # 校验 + 类型检查 + Vite 构建
npm run preview        # http://127.0.0.1:4173/bltbSch_201.github.io/rank/
npm run test:browser   # 浏览器检查（默认使用已安装的 Microsoft Edge）
```

浏览器检查覆盖空榜单、详情直达／刷新／返回、筛选恢复、375/768/1440px 无溢出、PNG 导出与错误重试；虚构测试数据只写入忽略的 `.fixture-app/`。浏览器检查会按需组装并直接服务 `_site/`（与发布验收一致），因为单独预览 `rank/dist` 缺少主站共享控制台资源；4174／4175 的虚构数据仍由独立 fixture 服务提供。整站验收：本地先构建并在根目录 `node scripts/assemble-site.mjs`，再运行 `node scripts/verify-published-site.mjs`（页面引用、媒体清单、900 MiB 预算）与 `rank/` 内 `npm run test:acceptance`（1440/390/320px 全部公开地点）。报告在忽略提交的 `test-results/acceptance/`。

手机控制台验收在最近更新区块就绪后打开页头控制台，再将页尾清单或选店底栏移入视口并检查交叠位置实际绘制在上层的元素。导出重试验收拦截首次模块请求，验证失败提示，并在用户触发的刷新完成导航、榜单工具挂载后重新打开导出。

## 首次 Pages 部署与自动发布

1. 仓库默认分支 `main`；在 **Settings → Pages → Source** 选择 **GitHub Actions**。
2. 推送代码与锁文件到 `main`（也可手动运行 **Deploy personal site and ranking to Pages**）。
3. 工作流安装 Node 24，执行 `npm ci`、测试、校验、构建、`assemble-site.mjs` 组装 `_site/`，再执行发布验收；任一失败则停止发布，线上版本保留。
4. `content/activities/` 原素材与设计稿不进入发布目录；验收附件 `site-acceptance-report` 保留 7 天。
5. 仅部署作业拥有 `pages: write` 与 `id-token: write`；部署绿色成功后再访问站点确认。

托管机器上传 Pages 前由 `scripts/prepare-pages-upload.mjs --apply` 清理已用完的构建临时副本为 tar 预留空间（仅 GitHub 运行机器内，本地 `--apply` 会被拒绝）；发布目录超过 Pages 文档的 1 GB 时另行提示，不自动移除公开素材。Vite 默认 base 为 `/bltbSch_201.github.io/rank/`，CI 从 `configure-pages` 返回的真实 `base_path` 推导；详情用 `#/place/稳定ID`，刷新不需要服务端路由。当前使用默认域名；绑定自定义域名会影响整个站点，操作前确定域名范围，参见 [GitHub 自定义域名文档](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site)。

## 建议、留言与统计

`/rank/qa/` 收集建议（经 GitHub Issues 跟进），`/rank/#guestbook` 跳转作者 B 站主页私信；页脚接入不蒜子访问次数，另有 Umami 事件统计，均支持退出。配置、口径与退出方法见 [访问统计、QA 与留言](docs/community.md)。

## 排错与回退

- **Actions 数据校验失败**：日志显示 JSON 文件、条目 ID 和原因；检查重复 ID、档位与同档 `order`、真实日期、缺图路径和更新记录引用，修复后正常提交。
- **构建报错**：先确认 Node 24，再 `npm ci` 和 `npm run build`；不要跳过数据或类型校验。
- **空白页／素材 404**：核对 Pages Source 为 GitHub Actions、部署成功，网址包含 `/rank/`；切域名或改仓库名后重新构建。
- **导出失败**：检查图片是否已提交、路径是否正确；只支持仓库内同源素材。
- **旧内容仍显示**：查看 Actions 是否失败或等待审批；工作流文件存在不代表已上线。
- **回退内容**：GitHub 编辑器改回或本地 `git revert <提交>` 后推送；不要强推或重写历史，下一次成功部署即发布回退版本。
- **新增其他文件类型**：`scripts/assemble-site.mjs` 保留已跟踪静态文件，特殊扩展名需在白名单补充。

实现时核对的官方资料：[Vue 快速开始](https://vuejs.org/guide/quick-start.html)、[Vite Pages 部署](https://vite.dev/guide/static-deploy.html#github-pages)、[GitHub 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。
