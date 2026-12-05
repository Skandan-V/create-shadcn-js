---
name: create-shadcn-js
description: Use when working with the create-shadcn-js CLI or the Vite + React (JavaScript) + shadcn/ui projects it generates. Covers scaffold commands, Tailwind v4 versus v3 setup, the JavaScript-first shadcn contract, verification, and safe changes to this repository.
license: MIT
compatibility: Requires Node.js ^20.19.0 or >=22.12.0, a package manager (npm, pnpm, yarn, or bun), and network access to npm and the shadcn registry.
metadata:
  version: "1.2.0"
  repository: "https://github.com/Skandan-V/create-shadcn-js"
---

# create-shadcn-js

## What this project is

`create-shadcn-js` is a Node.js ESM CLI published on npm. It scaffolds a Vite +
React **JavaScript** project and configures Tailwind CSS plus shadcn/ui without
requiring the user to hand-write aliases, `components.json`, or the `cn()` helper.

It has two supported toolchains:

| Path | shadcn CLI | Tailwind | React | Extra |
| --- | --- | --- | --- | --- |
| v4 (default) | `shadcn@4` | `tailwindcss@4` + `@tailwindcss/vite@4` | Vite default | CSS-first `@import "tailwindcss";` |
| v3 (legacy) | `shadcn@2.3.0` | `tailwindcss@3.4.17` + PostCSS | `18.3.1` | `tailwind.config.js`, HSL tokens, `tailwind-merge@2.6.0` |

## When to use this skill

Use it when the user wants to:

- scaffold a JavaScript + Vite + shadcn/ui app, especially with `--tailwind v3`;
- debug a scaffold where shadcn init, aliases, `utils.js`, or the CSS theme failed;
- change the CLI's options, dependency pins, templates, prompts, or validation;
- verify or publish a new version of the package.

For adding components to an already-generated project, prefer the shadcn CLI
command printed by this tool rather than editing generated UI files by hand.

## Scaffold a project

```bash
npx create-shadcn-js@latest my-app
```

Useful non-interactive invocations:

```bash
# v4 quickstart, no sample component, no git repo
npx create-shadcn-js@latest my-app --pm npm -t v4 -m quickstart --no-sample --no-git -y

# legacy Tailwind v3 path (React 18 + shadcn 2.x)
npx create-shadcn-js@latest my-app --pm npm -t v3 -y
```

Options: `--pm <npm|pnpm|yarn|bun>`, `-t/--tailwind <v4|v3>`,
`-m/--mode <interactive|quickstart>`, `-b/--base <base|radix|aria>`,
`-p/--preset <name>`, `--no-sample`, `--no-git`, `-y/--yes`, `-f/--force`.

`-y` is intentionally safe: it refuses a non-empty target directory unless
`--force` is also passed. Never "fix" that guard by deleting the directory.

## Generated project contract

A correct JavaScript scaffold has all of the following:

- `jsconfig.json` with `baseUrl: "."` and `paths: { "@/*": ["./src/*"] }`.
- `vite.config.js` with the `@` alias pointing at `./src`.
- `components.json` with `"tsx": false`, `"rsc": false`, and aliases rooted at `@/`.
- `src/lib/utils.js` exporting `cn`; no leftover `utils.ts`.
- A stylesheet referenced by `components.json` that contains real
  `--background` and `--primary` theme tokens (unless CSS variables are off).
- Runtime dependencies declared in `package.json` for whatever `utils.js`
  imports (`cn`, or `clsx` + `tailwind-merge`).

For v4, shadcn's init writes the theme into `src/index.css`. For v3, the
scaffold owns the v3 theme and config because `shadcn@2.3.0` writes
v4-flavored variables that do not work with an HSL v3 theme.

## Repository map

| Path | Responsibility |
| --- | --- |
| `bin/cli.js` | Shebang entry. Imports and runs `src/index.js`. |
| `src/index.js` | Commander program (`createProgram`) and orchestration. |
| `src/options.js` | Validates and normalizes CLI options into prompt input. |
| `src/prompts.js` | Clack prompts, interactive defaults, non-empty target guard. |
| `src/scaffold.js` | create-vite, dependency installs, config files, safety guard. |
| `src/shadcn.js` | shadcn init, `finalizeShadcnConfig`, component installs. |
| `src/utils.js` | Sanitizers, package-manager argv builders, pinned packages. |
| `src/templates/` | Strings written into generated projects. |
| `test/` | Node test runner coverage (`node --test`). |

See [references/architecture.md](references/architecture.md) for the data flow
and exact validation rules.

## Changing the code

1. Read the relevant module and its tests before editing.
2. Keep the CLI's argv-array style: never build shell command strings.
3. Update every place a dependency pin or option is duplicated:
   `src/utils.js`, `src/scaffold.js`, templates, tests, and `README.md`.
4. Add or update a focused test under `test/`.
5. Run verification before claiming success.

### Invariants

- Generated projects stay **JavaScript**, never TypeScript.
- Tailwind v3 must keep React 18 and the legacy shadcn CLI; do not let a
  "latest" shadcn version leak into that path.
- shadcn init must fail loudly if `components.json`, the stylesheet, theme
  tokens, or declared dependencies are missing. Never print a false success.
- `-y` must not empty a non-empty directory without `--force`.
- Never scaffold into the current working directory or a filesystem root.
- Preserve the Node engine range in `package.json` unless the scaffold's Vite
  requirement genuinely changes.

## Verification

Run the test suite:

```bash
npm test
```

Then check the packaged CLI:

```bash
node ./bin/cli.js --version
node ./bin/cli.js --help
npm pack --dry-run
```

For behavioral changes, run an end-to-end scaffold **outside this repository**
in an empty temporary directory, then build it:

```bash
# v4
npx create-shadcn-js@latest e2e-v4 --pm npm -t v4 -m quickstart -y --no-git
cd e2e-v4 && npm run build

# v3
npx create-shadcn-js@latest e2e-v3 --pm npm -t v3 -y --no-git
cd e2e-v3 && npm run build
```

Network access is required. See [references/verification.md](references/verification.md)
for expected output, failure checks, and the publish checklist.

## Common failure modes

- **`components.json is missing or invalid`** — shadcn init did not finish;
  check network/registry output and rerun. Do not swallow this error.
- **`index.css is missing theme variables`** — shadcn wrote config but not the
  theme; inspect `tailwind.css` and the CSS file.
- **`package.json is missing cn`** — `utils.js` imports a package the init
  failed to install; verify `package.json` dependencies.
- **v3 prompt hang** — shadcn 2.x can prompt on React 19; the v3 path pins
  React 18 intentionally.
- **`yarn dlx` not found** — Yarn 1 falls back to `npx`; Yarn Berry uses
  `yarn dlx`. Keep this branch in `getPackageManagerCommands`.
- **`Target directory ... is not empty` with `-y`** — expected safety behavior;
  use `--force` only when overwriting is truly intended.

## Publishing

1. Bump `version` in `package.json` and `package-lock.json`.
2. Run `npm test`, `npm pack --dry-run`, and an E2E build.
3. Publish with `npm publish` (2FA may require a one-time password).
4. Confirm with `npm view create-shadcn-js version` and a clean-directory
   `npx create-shadcn-js@<version> --version` smoke test.

Never commit npm tokens, `.npmrc` auth values, or generated tarballs.

## Resources

- [references/architecture.md](references/architecture.md) — module data flow,
  dependency pins, and validation details.
- [references/verification.md](references/verification.md) — commands, expected
  outputs, and troubleshooting.
