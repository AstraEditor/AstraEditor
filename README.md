<p align="center">
  <img src="assets/logo.svg" alt="AstraEditor" width="50%"/>
</p>

<p align="center">
  <a href="https://github.com/AstraEditor/AstraEditor/stargazers"><img src="https://img.shields.io/github/stars/AstraEditor/AstraEditor?style=flat-square" alt="GitHub stars"></a>
  <a href="https://github.com/AstraEditor/AstraEditor/forks"><img src="https://img.shields.io/github/forks/AstraEditor/AstraEditor?style=flat-square" alt="GitHub forks"></a>
  <a href="https://github.com/AstraEditor/AstraEditor/issues"><img src="https://img.shields.io/github/issues/AstraEditor/AstraEditor?color=0099ff&style=flat-square" alt="GitHub issues"></a>
  <a href="https://github.com/TurboWarp"><img src="https://img.shields.io/badge/Modified%20from-TurboWarp-FF4C4C.svg?style=flat-square" alt="Modified from TurboWarp"></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · <a href="./README.zh-CN.md">简体中文</a>
</p>

# AstraEditor

**AstraEditor** is an open-source, [TurboWarp](https://github.com/TurboWarp)-based Scratch 3.0 editor, built to make block coding _lightning fast_. It adds Astra-exclusive features to the editor: an AI coding copilot, per-target workspace tabs, in-editor project READMEs, a dockable terminal, and dedicated productivity addons.

## Highlights

### Astra-exclusive features

- **Astra Copilot** — A Scratch agent built into the editor. It can inspect, explain, debug, and edit scripts through approval cards. Plan mode is read-only; Build mode can apply changes. It talks to any OpenAI-compatible endpoint and edits blocks through **Scrathon**, a strict, Python-like block DSL with lossless bidirectional conversion (blocks ⇄ code) and block-level in-place patching.
- **Workspace tabs** — Every sprite and the stage can have multiple workspace pages, switched through tabs under the block canvas. Scripts keep running when you switch pages, pages can be renamed or deleted, and top-level scripts can be moved or pasted across pages. Metadata is stored in `metadata.custom.workspaceSheets`, so vanilla Scratch still opens every script.
- **Project README** — Add a Markdown README to your project right in the editor (comments starting with `#README`). It supports headings, code highlighting, alert blocks, and can be shown automatically when the project opens.

### Astra Addons

Addons built specifically for AstraEditor, managed on the Addons settings page:

- **Astra Copilot** — AI Scratch agent with Plan/Build modes, Scrathon editing, approval cards, and context management.
- **Terminal** — dockable command terminal for project inspection and debugging.
- **Simple Project Analyzer (SPA)** — Dr. Scratch scoring, block distribution, and sprite/script statistics.
- **To-Do** — project task list.
- **Bookmarks** — anchor points on the workspace for instant navigation.
- **Collaborative editing** — real-time collaborative project editing.

### Editor experience

- **VSCode-style layout** option (enabled by default), sidebar and bottom panels, and customizable interface themes.
- **Modern stack**: React 18, Redux, Monaco, and Vite.

## Development

### Prerequisites

- [Node.js](https://nodejs.org) >= 18 (Node 22 is used in CI)
- [pnpm](https://pnpm.io) >= 11.12 (`packageManager` is pinned to `pnpm@11.17.0`)
- Git

### Setup

```bash
git clone --depth 1 https://github.com/AstraEditor/AstraEditor.git
cd AstraEditor
corepack enable pnpm   # optional, enables the pinned pnpm version
pnpm install
pnpm fetch             # once: fetch external assets and generate their modules
```

> Dependency build scripts are allowlisted explicitly in `pnpm-workspace.yaml` (`allowBuilds`). If pnpm reports `ERR_PNPM_IGNORED_BUILDS` after adding or upgrading a dependency, update that list accordingly.

### Common Commands

| Command                               | What it does                                                                                  |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm start`                          | Start the Vite dev server at [http://localhost:8601](http://localhost:8601)                   |
| `pnpm build`                          | Production build to `packages/scratch-gui/build` (alias of `pnpm --filter scratch-gui build`) |
| `pnpm --filter scratch-gui build:lib` | Optional library build to `packages/scratch-gui/dist`                                         |
| `pnpm fetch`                          | Run `scratch-gui`'s `prepublish` script: download external assets and generate modules        |
| `pnpm format::check`                  | Check formatting with Prettier                                                                |
| `pnpm format::fix`                    | Auto-fix formatting with Prettier                                                             |
| `pnpm clean`                          | Remove `dist`, `build`, and `node_modules` in every package (reinstall afterwards)            |

Useful environment variables for the GUI build/dev server:

- `PORT` — dev server port (default `8601`)
- `ROOT` — deploy sub-path, must end with `/` (defaults to a relative base in production builds)

### Lint and Tests

```bash
# GUI lint and unit tests
pnpm --filter scratch-gui test:lint
pnpm --filter scratch-gui test:unit

# Full GUI test suite: lint + unit tests + build + integration tests
pnpm --filter scratch-gui test

# Per-package lint / tests
pnpm --filter scratch-vm lint
pnpm --filter scratch-vm test
pnpm --filter scratch-audio lint
```

### Deployment

- `.github/workflows/deploy.yml` is a manually triggered workflow. Choose `snapshot` or `release` as the target; it installs dependencies, builds the GUI, and pushes `packages/scratch-gui/build` to the `AstraEditor/astraeditor.github.io` repository.
- `scripts/edgeone-build.sh` prepares an EdgeOne build environment (JDK 17 + `pnpm fetch && pnpm build`).

### Project Structure

```
AstraEditor/
├── packages/
│   ├── scratch-gui/         # Editor app (React 18 + Vite)
│   │   ├── src/addons/      # Addon system, bundled addons and translations
│   │   ├── src/components/  # UI components (workspace tabs, README, themes, ...)
│   │   ├── docs/            # Design docs, e.g. workspace-tabs.md
│   │   └── scripts/         # Vite plugins, asset prefetch, build helpers
│   ├── scratch-vm/          # Virtual machine
│   ├── scratch-blocks/      # Blockly-based block editor
│   ├── scratch-render/      # WebGL renderer
│   ├── scratch-paint/       # Costume editor
│   ├── scratch-audio/       # Audio engine
│   └── scratch-l10n/        # Localization
├── scripts/                 # Deployment / CI helper scripts
├── .github/workflows/       # Build and deploy workflows
├── pnpm-workspace.yaml      # pnpm workspace and build-script allowlist
└── package.json             # Root scripts and dev tooling
```

## Contributing

Issues and pull requests are welcome. Before submitting a PR:

- Follow the code style in [`AGENTS.md`](./AGENTS.md).
- Keep changes focused and run the relevant lint, unit tests, and `pnpm format::check`.

## Donate

AstraEditor is free and open-source software. If you like it, you can support development via [Afdian](https://afdian.com/a/cyberneko).

You can also donate to the [Scratch Foundation](https://www.scratchfoundation.org/donate) — they need these donations more than I do.

## License

AstraEditor's modifications to TurboWarp are licensed under the GNU General Public License v3.0. See individual package licenses for details:

- `scratch-gui`, `scratch-blocks`, `scratch-paint`: GPL-3.0
- `scratch-vm`, `scratch-render`: MPL-2.0
- `scratch-audio`, `scratch-l10n`: BSD-3-Clause

AstraEditor is based on [TurboWarp](https://github.com/TurboWarp) and [Scratch](https://github.com/scratchfoundation/scratch-gui), and retains their original licenses and trademarks in each package.
