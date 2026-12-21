<p align="center">
  <img src="assets/logo.svg" alt="AstraEditor" width="50%"/>
</p>

[![](https://img.shields.io/badge/Modified%20from-TurboWarp-FF4C4C.svg)](https://github.com/TurboWarp)
![Stars](https://img.shields.io/github/stars/AstraEditor/AstraEditor?style=social)
![Forks](https://img.shields.io/github/forks/AstraEditor/AstraEditor?style=social)
![Issues](https://img.shields.io/github/issues/AstraEditor/AstraEditor?color=0099ff)

# Welcome to AstraEditor !

### What is

**AstraEditor** is a mod of [TurboWarp](https://github.com/TurboWarp), it added more feature to make your coding speed _lightning fast_.

### How to Use

You can access [Website](https://editors.astras.top) to use **AstraEditor**, you can also download Desktop in there

## Features

### README

You can add a README to your project by right-clicking and selecting **Add README**.

```markdown
# Welcome to AstraEditor!

Thank you for using AstraEditor!
Give my a Star if you like it! :)
```

### Addons

- **Todo** - Keep track of tasks in your project
- **Bookmarks** - Bookmark blocks for quick navigation
- **Simple Project Analyzer** - Analyze your project's performance and complexity

## Develop

### Prerequisites

- [Node.js](https://nodejs.org) >= 18
- [pnpm](https://pnpm.io) >= 11.12.0

### Setup

```bash
git clone --depth 1 https://github.com/AstraEditor/AstraEditor.git
cd AstraEditor
pnpm install
```

### Build

The GUI is bundled with Vite. It consumes the workspace packages' browser source entries directly, so the old webpack dependency build order is no longer required.

```bash
pnpm install
pnpm run fetch         # once: fetch the micro:bit firmware and generate its URL module
pnpm build             # alias for pnpm --filter scratch-gui build
```

The deployable site is written to `packages/scratch-gui/build`. The optional library build (`pnpm --filter scratch-gui build:lib`) is written to `packages/scratch-gui/dist`.

### Development

```bash
# Start the GUI dev server (with hot reload)
pnpm start
```

Visit `http://localhost:8601` in your browser.

### Format

```bash
# Check formatting
pnpm format::check

# Auto-fix formatting
pnpm format::fix
```

### Fetch external assets

```bash
pnpm fetch
```

### Clean

```bash
pnpm clean
```

### Project Structure

```
AstraEditor/
├── packages/
│   ├── scratch-gui/       # The main editor application (React)
│   ├── scratch-vm/        # Virtual Machine - runs Scratch projects
│   ├── scratch-blocks/    # Block-based code editor (fork of Blockly)
│   ├── scratch-render/    # WebGL rendering engine
│   ├── scratch-paint/     # Paint/costume editor
│   ├── scratch-audio/     # Audio engine
│   └── scratch-l10n/      # Localization / translations
├── pnpm-workspace.yaml    # Workspace config
├── .eslintrc.js           # ESLint config (extends eslint-config-scratch)
└── .prettierrc            # Prettier config
```

All packages within `packages/` are linked via `workspace:*` — changes in one package are immediately available to dependents after rebuild.

### Lint

```bash
# Check all packages
pnpm -r run lint

# Or check a specific package
pnpm --filter scratch-vm run lint
pnpm --filter scratch-gui run test:lint

# Auto-fix
pnpm -r run lint -- --fix
```

## License

This project is a mod of [TurboWarp](https://github.com/TurboWarp). See individual package licenses for details.
