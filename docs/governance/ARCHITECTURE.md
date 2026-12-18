# 系统架构

2026-12-01 首次建档。描述当前已上线结构；“规划中”小节单列，不混入现状。模块细节文档在括号中给出，本文件只维护职责与依赖方向。

## 总览

### 一图看懂

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart TD
    D["📦 数据层<br/>Git 跟踪的 JSON 与素材<br/>（唯一事实源）"] -- "脚本读取、校验、生成" --> G["🔧 生成层<br/>Node 脚本（可重跑）<br/>预览 · manifest · 组装 · 验收"]
    G -- "产出页面消费的索引与副本" --> V["🖥️ 展示层<br/>主站 HTML + rank Vue 应用"]
    V -- "合并为单一发布包" --> S[["_site/（不提交）"]]
    S -- "GitHub Actions 上传" --> P(["🌐 GitHub Pages"])

    classDef data fill:#e3f0fb,stroke:#5b8fc9,color:#1a3550
    classDef gen fill:#fdf3d7,stroke:#c9a227,color:#5a4500
    classDef view fill:#fbe4ec,stroke:#c96a8e,color:#59203a
    classDef ship fill:#e2f4e4,stroke:#5aa15f,color:#1d4423
    class D data
    class G gen
    class V view
    class S,P ship
```

依赖只允许自上而下，禁止反向：展示层组件不得直接读 `content/` 原件，生成层不含交互逻辑，派生物（预览索引、manifest、`_site/`）不回写业务数据。

### 各层内部与数据流

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart TD
    subgraph L1["📦 数据层 · 唯一事实源（全部被 Git 跟踪）"]
        direction LR
        PJ["<b>rank/src/data/</b><br/>places · shop-directories<br/>site · updates · bilibili-videos"]
        CA["<b>content/activities/</b><br/>每场活动 event.json＋素材<br/>（不进部署目录）"]
        CS["<b>content/ 其余栏目</b><br/>personal-snapshots · photo-journals<br/>short-trips · pilgrimage"]
    end

    subgraph L2["🔧 生成层 · Node 脚本（可重跑，产物不回流事实）"]
        direction LR
        RS["<b>rank/scripts/</b><br/>prepare-media · validate-data<br/>route-catalog · prepare-trip-nearby"]
        SS["<b>scripts/*.mjs</b><br/>prepare-activities · prepare-*<br/>assemble-site · verify-*"]
    end

    subgraph L3["🖥️ 展示层 · 只读数据与生成索引"]
        direction LR
        RANK["<b>rank/</b> Vue3+Vite 多页<br/>榜单 · 地图 · QA · 更新 · 行程<br/>Deferred* 按需加载"]
        MAIN["<b>根目录 HTML + assets/</b><br/>活动 · 旅行 · 文体 · 首页<br/>共享 CSS / JS / 统计入口"]
    end

    subgraph L4["🚀 发布 · 唯一发布物"]
        direction LR
        SITE[["_site/ 组装产物<br/>（不提交 Git）"]]
        GH(["🌐 GitHub Pages"])
    end

    L1 ~~~ L2 ~~~ L3 ~~~ L4

    PJ -- "校验后 import＋虚拟模块注入" --> RANK
    RS -- "预览索引 · 周边数据" --> RANK
    CA -- "manifest + 网页媒体" --> SS
    CS -- "预览与轮播数据" --> SS
    SS -- "generated 清单" --> MAIN
    RANK -- "rank/dist" --> SITE
    MAIN -- "页面与素材副本" --> SITE
    SS -- "介绍页 · sitemap" --> SITE
    SITE -- "Actions 上传" --> GH

    classDef data fill:#e3f0fb,stroke:#5b8fc9,color:#1a3550
    classDef gen fill:#fdf3d7,stroke:#c9a227,color:#5a4500
    classDef view fill:#fbe4ec,stroke:#c96a8e,color:#59203a
    classDef ship fill:#e2f4e4,stroke:#5aa15f,color:#1d4423
    class PJ,CA,CS data
    class RS,SS gen
    class RANK,MAIN view
    class SITE,GH ship
    style L1 fill:#f4f9fe,stroke:#bcd6ee
    style L2 fill:#fffaf0,stroke:#eadfb8
    style L3 fill:#fdf5f8,stroke:#eccdd8
    style L4 fill:#f3faf4,stroke:#c4e0c7
```

### 一次发布的完整流水线（push `main` 后自动执行）

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart LR
    subgraph BUILD["构建（deploy.yml）"]
        direction LR
        A["npm ci · 单元测试<br/>validate:data · vue-tsc"] --> B["vite build<br/>（prepare:media 先行）"]
        B --> C["assemble-site<br/>→ _site/"]
    end
    subgraph GATE["发布验收（任一失败即停止，线上保留旧版）"]
        direction LR
        D["verify-published-site<br/>引用 · 媒体 · 900 MiB"] --> E["verify-activities<br/>verify-analytics"]
        E --> F["Playwright 验收<br/>1440 / 390 / 320px"]
    end
    subgraph SHIP["部署与观测"]
        direction LR
        G["prepare-pages-upload<br/>（仅 Actions 机器）"] --> H["上传 Pages · 部署"]
        H --> I["部署后 Lighthouse 审计<br/>lighthouse-pages.yml"]
        I --> J[("lighthouse-history<br/>分支 history.json")]
    end
    C --> D
    F --> G

    classDef gate fill:#fdeeee,stroke:#c96a6a,color:#5a1f1f
    class D,E,F gate
```

发布链路的每一步都可本地复现：`rank` 构建 → 根目录组装 → 三条 verify → `npm run test:acceptance`（详见 README「开发与验证」与 [BENCHMARK.md](BENCHMARK.md)）。

店单引用的本站商圈原图也参与固定版本链接生成，包括未加入图集的依据照片。构建核对照片与已提交文件一致后，前台和发布验收共用 GitHub 固定版本入口，店单保留原始来源 URL，发布包无需重复收录原图。

## 模块职责

### 主站（原生 HTML/JS，无框架）

| 模块 | 职责 | 详细文档 |
| --- | --- | --- |
| 根目录 HTML（index、activities、anime、culture、travel、pilgrimage、各旅行页、privacy 等） | 栏目入口与内容页，公开文件即页面清单 | README「活动相册与主站文件结构」 |
| `assets/css/`、`assets/js/` | 主站共享样式与交互（`script.js` 首页轮播、`analytics.js` 统计入口） | `docs/sharing-and-discovery.md` |
| `content/activities/` | 每场活动的原件、素材与唯一元数据 `event.json`；只参与生成，不进入部署目录 | `docs/activities.md` |
| `content/personal-snapshots/`、`content/photo-journals/`、`content/short-trips/`、`content/pilgrimage/` | 此刻的我、旅行手记、巡礼数据源 | `docs/templates/` |
| `images/`、`assets/`（非 generated） | 主站封面与站点素材的网页副本 | `docs/visual-assets.md` |

### 榜单应用 `rank/`（Vue 3 + TypeScript + Vite 多页）

| 模块 | 职责 | 详细文档 |
| --- | --- | --- |
| `rank/src/data/` | 全部业务数据 JSON（唯一事实源） | [DATA_SCHEMA.md](DATA_SCHEMA.md) |
| `rank/src/`（views/components/utils） | 榜单、商圈地图、QA、更新、行程页面；`Deferred*.vue` 按需加载外壳（行程条留在首屏，清单弹窗／本机行程／路线规划按需加载）；`design-system.css`／`themes.css` 视觉变量 | README「按需加载」「Day/Night 风格」 |
| `rank/scripts/` | 榜单构建前置：媒体预览生成、数据校验、周边数据、路线目录、排名更新记录、店单 digest 投影 | `docs/city-data.md` |
| `rank/vite.config.ts` | 虚拟模块注入（店单 digest、路线目录、封面预览）、Pages 子路径 base、多页面入口 | 文件内注释 |
| `rank/tests/`、`rank/qa/`、Playwright 双配置 | 单元测试（`node --test`）、浏览器回归、`_site/` 发布验收 | README「开发与验证」 |
| `rank/public/images/places/` | 商圈照片与站内视频网页副本 | `docs/visual-assets.md` |

### 站点组装与验收 `scripts/`

| 脚本 | 职责 |
| --- | --- |
| `assemble-site.mjs` | 合并主站页面、assets、公开 images 与 `rank/dist` 到 `_site/`；生成城市／地点介绍页与 `sitemap.xml`；按白名单筛素材 |
| `prepare-activities.mjs` / `activity-metadata.mjs` / `verify-activities.mjs` | 活动 `event.json` → `assets/generated/activities/` 清单与媒体、发布前活动验收 |
| `prepare-japan-travel.mjs` / `prepare-short-trips.mjs` / `prepare-home-images.mjs` / `prepare-personal-snapshots.mjs` | 各栏目素材生成 |
| `verify-published-site.mjs` | 检查全部发布页、引用、媒体清单、出处与 900 MiB 体积预算 |
| `verify-analytics.mjs` | 统计配置与入口逐页核查 |
| `refresh-rank-visits.mjs` | 通过专用看板分享或授权 API 读取汇总，支持手动补录，结合交接配置生成页脚静态汇总 |
| Rank 历史访问弹窗 | 页脚按需加载，Vite 从历史档案投影同域累计、首页累计、总访客和截止时间作为下限，打开时再现读同域名实时浏览与访客（只升不降）并读取公开汇总的近 7 天访客；读者端只看到四项统一读数，原始档案只在构建时读取 |
| `prepare-pages-upload.mjs` | 仅在 Actions 运行机器内清理已用完的临时副本，为上传腾空间 |
| `generate-shop-review.mjs` | 作者待复核清单（不进网站） |
| `clean-generated.mjs` | 本地生成物清理预览／执行 |
| `lighthouse/`（独立 package） | 全站 Lighthouse CI：审计配置、断言、历史比较 |

### CI/CD（`.github/workflows/`）

| 工作流 | 触发 | 职责 |
| --- | --- | --- |
| `deploy.yml` | push main / 手动 / 定时 | 排名更新与访问汇总 → npm ci → 测试 → 校验 → 构建 → 组装 → 验收（verify + Playwright）→ 空间维护 → 上传 Pages。定时未生成新汇总时跳过构建；仅部署作业持 `pages: write` |
| `lighthouse.yml` | PR / 手动 local+online / 每周一定时 online | 合并候选、选定分支或线上站点的全站审计 |
| `lighthouse-pages.yml` | 部署成功后 | 对实际发布包审计，核对构建 SHA |
| `lighthouse-history.yml` | 由 `lighthouse.yml` 与 `lighthouse-pages.yml` 调用 | 把快照追加写入 `lighthouse-history` 分支 `history.json` |

强制推送替换历史时，`deploy.yml` 的排名比较基准使用当前 `github.sha`，避免新检出引用不存在的旧 `before` 提交；普通推送仍比较 `github.event.before`，定时任务的行为保持原定义。历史重建方式及版本对照见 [ADR 0010](adr/0010-selected-history-rebuild.md)。

## 关键约定

- 稳定 ID：地点 `城市-shop-NNN`、活动 `event.json.id`、更新记录 `updates.json.id` 一经发布不改；链接、店单、图集全部经 ID 关联。
- 子路径部署：Vite base 默认 `/bltbSch_201.github.io/rank/`，CI 从 `configure-pages` 真实 `base_path` 推导；所有资源与 hash 路由（`#/place/ID`）支持子路径、无服务端路由。
- 不提交目录：`_site/`、`rank/dist`、`assets/generated/`、预览缓存（`images/previews/`、`media-previews.json` 等生成物）由构建产生。
- 无后端：留言跳转 B 站私信，建议走 GitHub Issues，行程仅本机存储（`docs/trip-planner.md#本机保存与隐私`），统计走第三方 SDK。

## 规划中（未实现，勿当作现状引用）

- 素材外置重构：原件本地归档并另行备份，云端仅靠仓库内网页素材构建；须同步改生成脚本、引用、提交范围、`.gitignore` 与工作流（`docs/visual-assets.md` 2026-11-09 目标，当前部分构建仍依赖仓库原图）。
- Umami 业务事件扩展：白名单目前仅含已上线的 `rank_home_open`（榜单首页完整打开／刷新）；其余业务事件尚未登记，属架构预留，须先在 METRICS.md 登记后实现。
