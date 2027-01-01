# Contributing

Thanks for helping improve AstraEditor. This guide explains how to set up the project, make changes, and open a pull request.

## Before you start

- Search [Issues](https://github.com/AstraEditor/AstraEditor/issues) first to avoid duplicate reports or work.
- Small fixes, copy changes, and dependency updates can go straight to a pull request.
- For new features or large refactors, open an issue first to discuss the use case and approach.
- Do not report security issues in public issues. Contact the maintainers privately.

## Development setup

Prerequisites:

- Node.js >= 18 (Node 22 is used in CI)
- pnpm >= 11.12 (the repository pins `pnpm@11.17.0`)
- Git

Setup:

```bash
git clone --depth 1 https://github.com/AstraEditor/AstraEditor.git
cd AstraEditor
corepack enable pnpm   # optional, enables the pinned pnpm version
pnpm install
pnpm fetch             # once: fetch external assets and generate modules
```

Dependency build scripts are allowlisted in `pnpm-workspace.yaml` under `allowBuilds`. If pnpm reports `ERR_PNPM_IGNORED_BUILDS` after adding or upgrading a dependency, update that list accordingly.

## Common commands

| Command                               | What it does                                       |
| ------------------------------------- | -------------------------------------------------- |
| `pnpm start`                          | Start the Vite dev server at http://localhost:8601 |
| `pnpm build`                          | Production build to `packages/scratch-gui/build`   |
| `pnpm --filter scratch-gui test:lint` | Lint the GUI with ESLint                           |
| `pnpm --filter scratch-gui test:unit` | Run GUI unit tests                                 |
| `pnpm --filter scratch-vm lint`       | Lint the VM                                        |
| `pnpm --filter scratch-vm test`       | Run VM tests                                       |
| `pnpm format::check`                  | Check formatting with Prettier                     |
| `pnpm format::fix`                    | Auto-fix formatting with Prettier                  |

Before opening a pull request, run the lint, unit tests, and `pnpm format::check` relevant to your changes.

## Code conventions

The core principle is **readability > correctness > completeness**:

- Use complete words in names, and make function names say what the function does.
- Comments should only explain what the code cannot: non-obvious reasons, external constraints, or compatibility workarounds. Do not add a final period to Chinese comments.
- Do not add meaningless defensive checks or abstract things for hypothetical future reuse.
- Follow the existing style and structure, keep changes focused, and avoid reformatting unrelated files.
- User-facing copy must go through `react-intl`; do not hardcode Chinese or English text.
- When changing project data formats, put new fields in custom namespaces such as `metadata.custom` so vanilla Scratch and older AstraEditor versions can still open projects.
- Be careful with external domains and remote resources: review the allowlist in `tw-security-manager.jsx` and do not widen trusted scopes without good reason.

## Commit messages

Commit messages must be written in English and follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>
```

- `type`: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, or `revert`
- `scope` is optional, for example `Terminal` or `custom-block-shape`
- `subject` is lowercase, imperative, and has no trailing period

Examples:

- `fix(Terminal): localize help and command descriptions`
- `chore: change url to new`

## Pull requests

**All pull requests must target the `snapshot` branch.** Pull requests against `main` are not accepted.

1. Branch from `snapshot`, for example `fix/xxx` or `feat/xxx`.
2. Keep one pull request focused on one thing. Add tests where needed, and include screenshots or recordings for UI changes.
3. Fill in the pull request template: what problem it solves, what changed, why, and how it was verified.
4. Push your branch and open the pull request against `snapshot`, not `main`.
5. Make sure CI passes and address review feedback.
6. Once merged, your contribution is released under the project's corresponding licenses.

## License

AstraEditor is based on TurboWarp and Scratch. Each package keeps its original license and trademark notices:

- `scratch-gui`, `scratch-blocks`, `scratch-paint`: GPL-3.0
- `scratch-vm`, `scratch-render`: MPL-2.0
- `scratch-audio`, `scratch-l10n`: BSD-3-Clause

By submitting code, you agree to license your contribution under the applicable license. Before adding third-party code or assets, confirm license compatibility and keep the original notices.
