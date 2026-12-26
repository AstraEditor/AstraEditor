<p align="center">
  <img src="assets/logo.svg" alt="AstraEditor" width="50%"/>
</p>

<p align="center">
  <a href="https://github.com/AstraEditor/AstraEditor/stargazers"><img src="https://img.shields.io/github/stars/AstraEditor/AstraEditor?style=flat-square" alt="GitHub stars"></a>
  <a href="https://github.com/AstraEditor/AstraEditor/forks"><img src="https://img.shields.io/github/forks/AstraEditor/AstraEditor?style=flat-square" alt="GitHub forks"></a>
  <a href="https://github.com/AstraEditor/AstraEditor/issues"><img src="https://img.shields.io/github/issues/AstraEditor/AstraEditor?color=0099ff&style=flat-square" alt="GitHub issues"></a>
  <a href="https://github.com/TurboWarp"><img src="https://img.shields.io/badge/%E4%BF%AE%E6%94%B9%E8%87%AA-TurboWarp-FF4C4C.svg?style=flat-square" alt="修改自 TurboWarp"></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · <a href="./README.zh-CN.md">简体中文</a>
</p>

# AstraEditor

**AstraEditor** 是一个基于 [TurboWarp](https://github.com/TurboWarp) 的开源 Scratch 3.0 编辑器，目标是让积木编程 _快如闪电_。它在编辑器中加入了一批 Astra 专属功能：AI 编程副驾驶、按角色划分的工作区标签页、项目内置 README、可停靠终端，以及多款专属效率插件。

## 主要特性

### Astra 专属功能

- **Astra Copilot（副驾驶）** — 内置的 Scratch Agent，可以查看、解释、调试和修改脚本，所有写入都经过审批卡片确认。Plan 模式只读，Build 模式才会修改积木。它兼容任意 OpenAI 格式接口，并通过 **Scrathon** 编辑积木：这是一种严格、Python 风格的积木 DSL，支持积木与代码双向无损转换，以及积木级原位修补。
- **工作区标签页** — 每个角色（含舞台）都可以拥有多个工作区页面，在积木画布下方通过标签切换。切页时脚本照常运行，页面可重命名、可删除，顶层脚本可在页面间移动或复制粘贴。数据保存在 `metadata.custom.workspaceSheets`，原版 Scratch 打开时所有脚本仍然都在。
- **项目 README** — 在编辑器内为项目添加 Markdown 说明（以 `#README` 开头的注释），支持标题、代码高亮、提示块，并可在打开项目时自动展示。

### Astra 专属插件

专为 AstraEditor 开发的插件，均在插件设置页管理：

- **Astra Copilot（副驾驶）** — AI Scratch Agent，支持 Plan / Build 模式、Scrathon 编辑、审批卡片与上下文管理。
- **终端** — 可停靠的命令终端，用于查看项目信息与调试。
- **SPA 简易作品分析器** — Dr. Scratch 评分、积木分布以及角色/脚本统计。
- **待办** — 项目任务清单。
- **书签** — 在画布上放置锚点，随时快速跳转。
- **多人协作编辑** — 实时协同编辑项目。

### 编辑器体验

- **VSCode 风格布局**（默认开启）、侧边栏与底部面板，以及可自定义的界面主题。
- 技术栈：React 18、Redux、Monaco、Vite。

## 开发

### 前置要求

- [Node.js](https://nodejs.org) >= 18（CI 使用 Node 22）
- [pnpm](https://pnpm.io) >= 11.12（`packageManager` 已锁定为 `pnpm@11.17.0`）
- Git

### 初始化

```bash
git clone --depth 1 https://github.com/AstraEditor/AstraEditor.git
cd AstraEditor
corepack enable pnpm   # 可选，启用锁定版本的 pnpm
pnpm install
pnpm fetch             # 首次使用：下载外部资源并生成对应模块
```

> 依赖的构建脚本在 `pnpm-workspace.yaml` 的 `allowBuilds` 中显式放行。新增或升级依赖后，如果 pnpm 报 `ERR_PNPM_IGNORED_BUILDS`，请同步更新该列表。

### 常用命令

| 命令                                  | 说明                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| `pnpm start`                          | 启动 Vite 开发服务器：[http://localhost:8601](http://localhost:8601)                      |
| `pnpm build`                          | 生产构建，输出到 `packages/scratch-gui/build`（等价于 `pnpm --filter scratch-gui build`） |
| `pnpm --filter scratch-gui build:lib` | 可选的库构建，输出到 `packages/scratch-gui/dist`                                          |
| `pnpm fetch`                          | 执行 `scratch-gui` 的 `prepublish` 脚本：下载外部资源并生成模块                           |
| `pnpm format::check`                  | 使用 Prettier 检查格式                                                                    |
| `pnpm format::fix`                    | 使用 Prettier 自动修复格式                                                                |
| `pnpm clean`                          | 清理各包的 `dist`、`build` 与 `node_modules`（之后需重新安装依赖）                        |

GUI 构建/开发服务器常用环境变量：

- `PORT` — 开发服务器端口（默认 `8601`）
- `ROOT` — 部署子路径，必须以 `/` 结尾（生产构建默认使用相对路径）

### 检查与测试

```bash
# GUI 代码检查与单元测试
pnpm --filter scratch-gui test:lint
pnpm --filter scratch-gui test:unit

# GUI 完整测试：lint + 单元测试 + 构建 + 集成测试
pnpm --filter scratch-gui test

# 单包检查 / 测试
pnpm --filter scratch-vm lint
pnpm --filter scratch-vm test
pnpm --filter scratch-audio lint
```

### 部署

- `.github/workflows/deploy.yml` 是手动触发的工作流。选择部署目标 `snapshot` 或 `release` 后，会安装依赖、构建 GUI，并把 `packages/scratch-gui/build` 推送到 `AstraEditor/astraeditor.github.io` 仓库。
- `scripts/edgeone-build.sh` 用于准备 EdgeOne 构建环境（JDK 17 + `pnpm fetch && pnpm build`）。

### 项目结构

```
AstraEditor/
├── packages/
│   ├── scratch-gui/         # 编辑器主程序（React 18 + Vite）
│   │   ├── src/addons/      # 插件系统、内置插件与翻译
│   │   ├── src/components/  # 界面组件（工作区标签页、README、主题等）
│   │   ├── docs/            # 设计文档，例如 workspace-tabs.md
│   │   └── scripts/         # Vite 插件、资源预取、构建辅助脚本
│   ├── scratch-vm/          # 虚拟机
│   ├── scratch-blocks/      # 基于 Blockly 的积木编辑器
│   ├── scratch-render/      # WebGL 渲染引擎
│   ├── scratch-paint/       # 造型编辑器
│   ├── scratch-audio/       # 音频引擎
│   └── scratch-l10n/        # 本地化
├── scripts/                 # 部署 / CI 辅助脚本
├── .github/workflows/       # 构建与部署工作流
├── pnpm-workspace.yaml      # pnpm 工作区与构建脚本白名单
└── package.json             # 根脚本与开发工具
```

## 参与贡献

欢迎提交 Issue 和 Pull Request。提交 PR 前请：

- 遵循 [`AGENTS.md`](./AGENTS.md) 中的代码风格。
- 保持改动聚焦，并运行相关的 lint、单元测试和 `pnpm format::check`。

## 捐赠

AstraEditor 为免费开源软件。如果你喜欢，可以前往 [爱发电](https://afdian.com/a/cyberneko) 支持开发。

你也可以向 [Scratch 基金会](https://www.scratchfoundation.org/donate) 捐款，他们比我更需要这些捐赠。

## 许可证

AstraEditor 对 TurboWarp 的修改基于 GNU General Public License v3.0 授权。各包的具体许可证如下：

- `scratch-gui`、`scratch-blocks`、`scratch-paint`：GPL-3.0
- `scratch-vm`、`scratch-render`：MPL-2.0
- `scratch-audio`、`scratch-l10n`：BSD-3-Clause

AstraEditor 基于 [TurboWarp](https://github.com/TurboWarp) 与 [Scratch](https://github.com/scratchfoundation/scratch-gui)，各包保留其原始许可证与商标声明。
