<div align="center">

<img src="docs/app-icon.png" width="128" height="128" alt="叙事工坊图标" />

# 叙事工坊 · YeMu AI Novel 🌙

![Version](https://img.shields.io/badge/version-0.1.1-blue.svg)
![Bun](https://img.shields.io/badge/Bun-1.3.14+-f9f1e1.svg)
![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB.svg)
![React](https://img.shields.io/badge/React-19-61dafb.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

**本地工作区优先的 AI 小说创作桌面应用 · 让「夜雨」陪你把想法持续写成作品**

[界面预览](#-界面预览) • [特性](#-特性) • [工作区约定](#-本地工作区约定) • [快速开始](#-快速开始) • [桌面壳打包](#-桌面端打包) • [项目结构](#-项目结构) • [致谢](#-致谢)

</div>

---

## 🖼️ 界面预览

<div align="center">

<img src="docs/screenshots/workspace.png" width="880" alt="写作工作台：章节目录、正文编辑器与夜雨 AI 助手三栏布局" />

<sub>写作工作台 · 无边框一体化标题栏 + 章节目录 / 正文编辑器 / 夜雨 AI 助手三栏布局（Windows 桌面端实拍）</sub>

<br /><br />

<table>
  <tr>
    <td><img src="docs/screenshots/settings-context-light.png" alt="生成与上下文设置（浅色纸墨）" /></td>
    <td><img src="docs/screenshots/settings-context-dark.png" alt="生成与上下文设置（深色夜灯）" /></td>
  </tr>
  <tr>
    <td align="center"><sub>生成与上下文 · 浅色纸墨</sub></td>
    <td align="center"><sub>1M 上下文档位与压缩策略预设 · 深色夜灯</sub></td>
  </tr>
</table>

</div>

## ✨ 特性

- 📂 **文件夹即作品** — 打开任意本地文件夹即打开一本书，`正文/`、`大纲/`、`设定/`、`追踪/`、`参考资料/` 下的 Markdown 就是唯一真相，可随时用 VS Code、Obsidian、Typora 等任意编辑器同时修改
- 🖥️ **纯本地桌面应用（Tauri v2 + Bun sidecar）** — 免登录、无 PostgreSQL、无 Redis、无 Docker、无社区技能市场；无边框一体化标题栏、命令面板（`Ctrl+K`）、文件夹拖入即打开、窗口尺寸/位置记忆、原生文件夹/保存对话框与文件管理器定位
- 🎨 **Apple HIG × 纸墨设计语言** — 浅色纸墨 / 深色夜灯双主题（WCAG AA 对比度），三栏可拖拽与独立折叠、专注模式、暖纸护眼与段首缩进等写作辅助
- 🔄 **外部修改自动同步** — 切回应用窗口时自动与磁盘章节和当前章正文对账；编辑器无未保存改动时自动同步外部改动，存在未保存编辑时保留本地内容并提示
- 🤖 **小说专用 Agent「夜雨」** — 以 `Thread → Turn → Item` 流式渲染回复、思考摘要、工具卡片与结构化追问；提供 `glob`、`grep`、`read/write/edit_story_file`、`run_local_shell` 等 10 个工作区工具与 15 个内置 Story Skills
- 📏 **为 1M 上下文时代调校** — 自动识别模型窗口（未知代理兜底 200K，最高 2M）；默认在 200K 甜点区触发滚动摘要并保留最近 48K 原文，兼顾长篇连贯、响应速度与成本，也可一键切换「百万长记忆 / 全窗满载 / 轻量省费」预设
- 🧠 **随书持久化结构化状态** — 伏笔、六类作品长期记忆、人物关系图、写作统计与章节历史快照全部落盘在 `<工作区>/.yemu/`，复制文件夹即完整备份
- 🔐 **本地密钥隔离** — 支持 OpenAI 兼容与 Anthropic（Claude）双格式自定义代理，API Key 使用应用数据目录的持久化 `AUTH_SECRET`（AES-256-GCM）加密存储，绝不写入可分享的作品文件夹
- 📦 **精简运行时（~40 MB）** — 打包脚本只提取服务端与小说 Agent 实际依赖的包并自动执行脱离仓库的独立启动自检

## 📂 本地工作区约定

```
我的小说/
├── yemu.json              # 作品元信息（书名、篇幅、题材、流派、状态、进度、简介）
├── 正文/
│   ├── 第001章_起雾.md     # 章节文件（按章节号识别，改标题不丢身份）
│   └── 第002章_暗礁.md
├── 大纲/
│   ├── 大纲.md
│   └── 细纲_第001章.md
├── 设定/
│   ├── 角色/
│   └── 世界观/
├── 追踪/
├── 参考资料/
└── .yemu/                 # 随书备份的结构化数据
    ├── history/           # 覆盖正文前自动保留的历史快照
    ├── foreshadows.json   # 伏笔生命周期
    ├── memories.json      # 六类长期作品记忆
    ├── relationships.json # 人物关系蛛网图
    ├── stats.json         # 每日写作统计
    └── threads/           # 工作区会话目录
```

详细架构与桌面壳说明见 [桌面端文档](docs/desktop.md)。

## 🚀 快速开始

### 前置要求

- **Bun 1.3.14+**
- 使用 AI 功能时，在应用内「设置」配置 OpenAI 兼容或 Anthropic API Key
- 仅在需要本地编译/打包 Tauri 安装包时才需要 **Rust 工具链**

### 本地开发与运行

```bash
# 1. 安装依赖
bun install --frozen-lockfile

# 2. 仅运行本地桌面服务（无需 Rust）
bun run build
bun run desktop:open                  # 随机端口启动并打开浏览器
# 或直接指定作品文件夹：
bun run desktop:start --workspace /path/to/我的小说

# 3. 前后端分离热更新开发
bun run dev:api                       # 本地 API + Agent Runtime (http://127.0.0.1:8787)
bun run dev                           # React + Vite 热更新    (http://127.0.0.1:5173)
```

从旧版 `db.json` 迁移历史作品到本地工作区：

```bash
bun run import:legacy server/data/db.json /path/to/输出目录
```

## 🖥️ 桌面端打包

```bash
# 1. 构建前端并生成最小运行时（含脱离仓库目录的独立启动自检）
bun run build
bun run desktop:runtime:verify

# 2. 下载目标平台 Bun sidecar 到 src-tauri/binaries/
bun scripts/fetch-bun-runtime.mjs x86_64-pc-windows-msvc
# macOS:
# bun scripts/fetch-bun-runtime.mjs aarch64-apple-darwin

# 3. 调试或打包桌面应用
bun run desktop:tauri:dev
bun run desktop:tauri:build
```

CI 工作流 `.github/workflows/desktop-build.yml` 支持手动派发（默认仅构建 Windows，勾选 `macos` 时构建 macOS，产物保存在 Actions artifact）。正式版本使用不带后缀的 tag（如 `v0.1.0`），自动构建 Windows + macOS 并创建 GitHub Release；测试版本使用语义化预发布 tag（如 `v0.1.0-test.1`、`v0.1.0-rc.1`），仅构建 Windows 并发布为 Pre-release。Release 会自动挂载 `.exe` / `.msi` / `.dmg` 安装包。

## 🛠️ 内置 Story Skills（15 个）

| 能力 | 内置 Skill |
|------|------------|
| 路由与准备 | `story`、`story-setup`、`story-publish` |
| 长篇创作与分析 | `story-long-write`、`story-long-analyze`、`story-long-scan` |
| 短篇创作与分析 | `story-short-write`、`story-short-analyze`、`story-short-scan` |
| 审稿与润色 | `story-review`、`story-deslop` |
| 导入、关系图与扩展 | `story-import`、`story-relationship`、`story-cover`、`browser-cdp` |

## ✅ 验证

```bash
bun run check
bun run test
bun run build
bun run desktop:runtime:verify
```

## 📁 项目结构

```
YeMuAINoval/
├── src/                         # React + Vite 创作工作台前端与 Agent 边界
│   ├── App.jsx                  # 应用外壳：路由、主题、桌面事件接入
│   ├── ui/                      # 模块化界面（标题栏、编辑器、AI 助手、设置、命令面板…）
│   ├── styles/                  # tokens.css 设计令牌 + studio.css 组件样式
│   ├── agent-editor.jsx         # Thread / Turn / Item 流式渲染
│   ├── agent-runtime.ts         # 小说 Agent 运行时（10 个纯 JS 工作区工具）
│   ├── platform.mjs             # 桌面壳 / 浏览器平台桥接与偏好持久化
│   └── prompts/                 # 静态模型提示词
├── server/                      # 本地 Bun + Express 服务端
│   ├── index.mjs                # HTTP 路由与 SSE 流
│   ├── workspace-store.mjs      # 文件夹即真相存储层（原子写/快照/沙箱/对账）
│   ├── workspace-adapter.mjs    # 工作区 API 适配层（章节/.yemu 状态/产物落盘）
│   ├── workspace-routes.mjs     # 工作区管理 HTTP 接口
│   ├── workspace-runtime.mjs    # 当前工作区与最近打开列表
│   ├── writing-context.mjs      # 工作区上下文与引用附件解析
│   ├── secrets.mjs              # 本地模型 Key AES-256-GCM 加密
│   └── store.mjs                # 应用数据目录运行时状态（会话/任务/模型配置）
├── src-tauri/                   # Tauri v2 桌面壳（Rust）
│   ├── src/main.rs              # sidecar 托管、无边框窗口、拖拽打开、窗口状态记忆
│   ├── icons/                   # 应用图标（PNG / ICO / ICNS）
│   ├── capabilities/default.json# 本地服务白名单与系统能力权限
│   └── tauri.conf.json          # 精简运行时资源与打包配置
├── skills/                      # 内置 Story Skills
├── packages/                    # 内嵌 Agent 与模型运行时包
└── scripts/
    ├── prepare-runtime.mjs      # 生成精简运行时并执行独立启动自检
    ├── desktop-start.mjs        # 本地桌面服务启动器
    ├── fetch-bun-runtime.mjs    # 下载平台对应 Bun sidecar
    └── import-legacy.mjs        # 旧 db.json → 工作区导入器
```

## 📄 许可证

本项目源代码采用 [MIT License](LICENSE)。Story Skills 与内嵌运行时的上游声明见 [`skills/LICENSE`](skills/LICENSE) 和 [`NOTICE.md`](NOTICE.md)。

## 🙏 致谢

- [oh-story](https://github.com/zenstory-ai/oh-story)（原 `oh-story-claudecode`）— 感谢其提供完整的网文创作 Skills 与工作流。
- [Codex](https://github.com/openai/codex) — 感谢其 Agent 工作流与协作体验参考。
- [oh-my-pi](https://github.com/can1357/oh-my-pi) — 感谢其开源的 Agent 核心代码。
