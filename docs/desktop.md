# 桌面端（Tauri v2 + Bun sidecar + 本地工作区）

叙事工坊 · YeMu AI Novel 的本地优先桌面版。**不需要网站/服务器**：无账号登录、无 PostgreSQL、无 Redis、无技能市场、无联网抓网页，**磁盘文件夹就是作品的唯一真相**。

## 架构概览

```
┌──────────────────────────────────────────────┐
│ Tauri v2 壳 (Rust, 系统 WebView)             │
│   ├─ 原生菜单栏、快捷键、文件拖入窗口        │
│   ├─ 窗口尺寸 / 位置 / 最大化状态记忆        │
│   ├─ 原生文件夹选择器、保存对话框、定位目录  │
│   └─ 拉起随包 Bun sidecar（退出时自动回收）  │
└──────────────┬───────────────────────────────┘
               │ localhost（同源，无 CORS）
┌──────────────▼───────────────────────────────┐
│ 精简运行时 .server-runtime/ (~40 MB)          │
│   - 隐式本地用户（无登录态）                 │
│   - 作品文件：正文/ 大纲/ 设定/ 追踪/ 参考资料│
│   - 结构化数据：<工作区>/.yemu/*.json        │
│   - 运行时状态：<应用数据目录>/db.json       │
│   - 内嵌 YeMu Agent Runtime + 14 Story Skills│
└──────────────────────────────────────────────┘
```

## 工作区目录约定（文件夹即作品）

打开一个文件夹即打开一本书，用户可随时用任意 Markdown 编辑器同时修改：

```
我的小说/
├── yemu.json              # 作品元信息（书名、篇幅、题材、流派、状态、进度、简介）
├── 正文/
│   ├── 第001章_起雾.md     # 章节文件（以章节号为身份）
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
    ├── history/           # 章节覆盖前自动留存的历史快照
    ├── foreshadows.json   # 伏笔
    ├── memories.json      # 作品长期记忆
    ├── relationships.json # 人物关系图
    ├── stats.json         # 写作统计日志
    └── threads/           # 工作区会话目录
```

- **备份与迁移**：复制整个作品文件夹即完整备份作品与设定。
- **API Key 隔离**：模型 API Key 使用持久化在系统应用数据目录的 `auth-secret` 加密保存在应用数据目录，不会写入作品工作区，方便安全分享作品文件夹。
- **外部修改同步**：切回应用窗口时自动与磁盘章节和当前章正文对账；编辑器无未保存改动时自动同步外部修改，存在未保存改动时保留本地内容并提示。

## 桌面壳原生能力

| 能力 | 说明 |
|------|------|
| 原生菜单栏 | 文件 / 编辑 / 视图 / 窗口菜单（macOS 自动附带应用菜单） |
| 快捷键 | `Ctrl/⌘+O` 打开工作区、`Ctrl/⌘+Shift+N` 新建工作区、`Ctrl/⌘+S` 保存、`Ctrl/⌘+B` 切换侧栏、`Ctrl/⌘+K` 搜索、`Ctrl/⌘+R` 刷新 |
| 拖入即打开 | 将作品文件夹（或其中的 Markdown 文件）直接拖入窗口即可打开对应工作区 |
| 窗口状态记忆 | 自动持久化窗口尺寸、位置与最大化状态到 `<应用数据目录>/window-state.json` |
| 原生对话框 | 系统文件夹选择、原生 TXT 导出保存框、在资源管理器 / Finder 中定位工作区 |
| 进程与日志 | 启动前自动清理过期 `port.txt`，异步消费 sidecar 输出写入 `server.log` 避免管道阻塞，启动失败弹出原生错误对话框 |

## 精简运行时与打包

`scripts/prepare-runtime.mjs` 仅打包服务端和 `src/agent-runtime.ts` 实际依赖的 7 个 `@yemu/*` 工作区包与运行时第三方包（约 40 MB，排除 800MB+ 的 ML / TUI / devDependencies 与测试文件）：

```bash
# 构建前端并准备最小运行时（含脱离仓库目录的独立启动自检）
bun run build
bun run desktop:runtime:verify
```

## 开发与构建

### 仅运行本地服务（无需 Rust 工具链）

```bash
bun run desktop:start                       # 随机端口启动
bun run desktop:open                        # 启动并打开浏览器
bun run desktop:api                         # 固定 127.0.0.1:8787（tauri dev 前置）
bun run desktop:start --workspace /path/to  # 直接打开指定作品目录
bun run import:legacy <db.json> <输出目录>  # 从旧版 db.json 导入作品到工作区
```

### 运行 / 打包 Tauri 桌面壳（需要 Rust + 系统构建工具链）

```bash
# 下载对应平台的 Bun sidecar 到 src-tauri/binaries/
bun scripts/fetch-bun-runtime.mjs x86_64-pc-windows-msvc
# 或 macOS：
# bun scripts/fetch-bun-runtime.mjs aarch64-apple-darwin

# 开发调试
bun run desktop:tauri:dev

# 打包安装包（Windows NSIS/MSI，macOS .app/.dmg）
bun run desktop:tauri:build
```

## CI

- `.github/workflows/yemu-ci.yml`：运行类型检查、单元测试、前端构建以及 `prepare-runtime.mjs --verify`（含体积上限 80 MB 与独立启动校验）。
- `.github/workflows/desktop-build.yml`：手动派发默认仅构建 Windows（勾选 `macos` 时构建 macOS）；推送 `v*` tag 时构建 Windows + macOS 全平台安装包。
