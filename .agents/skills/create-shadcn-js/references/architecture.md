# Architecture

## Data flow

```text
bin/cli.js
  └─ run() in src/index.js
       ├─ createProgram()                      Commander definition
       ├─ buildCliOptions(args, opts)          src/options.js
       ├─ runInteractivePrompts(cliOptions)    src/prompts.js
       ├─ scaffoldProject(...)                 src/scaffold.js
       │    ├─ assertSafeScaffoldTarget
       │    ├─ create-vite via selected PM
       │    ├─ install dependencies
       │    └─ write config/template files
       ├─ initShadcn(...)                      src/shadcn.js
       │    ├─ v4: run shadcn@4 init
       │    ├─ v3: skip init; scaffold owns config
       │    └─ finalizeShadcnConfig
       ├─ addComponents(...)                   src/shadcn.js (optional)
       ├─ initializeGit(...)                   src/index.js (optional)
       └─ next-steps note
```

All external commands are executed with `cross-spawn` through
`runCommandOutput` (captured) or `runCommandSync` (inherited stdio). Callers
pass argv arrays, never shell strings.

## Module responsibilities

### `src/index.js`

- Defines the Commander program in `createProgram()`. Exported so tests can
  assert that options without defaults stay `undefined`.
- Orchestrates the scaffold and prints the final next-steps message.
- `--version` reads `package.json` at runtime.

### `src/options.js`

`buildCliOptions()` validates the positional project name and normalizes
options with the sanitizers from `src/utils.js`. Missing values stay
`undefined` so the interactive prompts can ask. With `--yes`, it fills
defaults (`my-shadcn-app`, `npm`, `v4`, `quickstart`, sample on, git on).

### `src/prompts.js`

- Validates a supplied project name before any UI.
- Prompts for name, package manager, Tailwind version, shadcn init mode,
  sample components, and git.
- For Tailwind v3, init mode is forced to `quickstart` because the legacy CLI
  has no interactive library/preset choice.
- Refuses a non-empty target with `--yes` and no `--force`.

### `src/scaffold.js`

Exports the dependency pin constants and `assertSafeScaffoldTarget()`.

- Runs `create-vite@8` through the selected package manager.
- Installs base dependencies, then the Tailwind stack.
- v3 additionally installs React 18, `@types/react@18`, and the shadcn runtime
  deps, then writes `tailwind.config.js`, `postcss.config.js`,
  `components.json`, and `src/lib/utils.js`.
- Writes `jsconfig.json`, `vite.config.js`, `src/index.css`, cleans Vite
  boilerplate, and writes the starter `App.jsx`.
- Refuses to scaffold into the current working directory or a filesystem root
  before touching the filesystem.

### `src/shadcn.js`

- `initShadcn()` runs `shadcn@4 init` for v4 (interactive or quickstart) and
  skips init for v3.
- `finalizeShadcnConfig()` is the single source of truth for whether init
  produced a usable project:
  1. `components.json` exists and parses.
  2. Required shape: `style`, `tailwind.css`, and `@/` aliases for
     `components`, `utils`, and `ui`.
  3. The stylesheet and optional Tailwind config exist and are files.
  4. The stylesheet contains real `--background` and `--primary` values unless
     `tailwind.cssVariables === false`.
  5. `components.json` is rewritten with `tsx: false` and `rsc: false`.
  6. `utils.ts` is converted to `src/lib/utils.js` (preserving modern
     `export { cn } from "cn"` or generating the clsx/tailwind-merge helper).
  7. The `cn()` imports are declared in `package.json`.
- `addComponents()` runs the version-appropriate `shadcn add` and rewrites
  `src/App.jsx` with the starter showcase.

### `src/utils.js`

- Allowed-value sets and names:
  - package managers: `npm`, `pnpm`, `yarn`, `bun`
  - Tailwind: `v4`, `v3`
  - init mode: `interactive`, `quickstart`
  - base library: `base`, `radix`, `aria`
- CLI pins:
  - `SHADCN_CLI_V4 = "shadcn@4"`
  - `SHADCN_CLI_V3 = "shadcn@2.3.0"`
  - `CREATE_VITE_PACKAGE = "create-vite@8"`
- Package-manager command builders:
  - npm: `npx --yes`, `npm install`
  - pnpm: `pnpm dlx`, `pnpm add`
  - bun: `bunx --bun`, `bun add`
  - yarn: Berry uses `yarn dlx`; Yarn 1 falls back to `npx`
- Sanitizers reject flag injection, path traversal, and unsafe package
  identifiers.
- Project-name validation rejects `.`/`..`, separators, trailing dots, and
  Windows reserved names.

### `src/templates/`

Pure functions returning generated file contents:

- `configs.js`: `jsconfig.json`, Vite config, v3 Tailwind/PostCSS config,
  v3 `components.json`, v3 `utils.js`, `index.html`.
- `indexCss.js`: v4 import or v3 HSL theme.
- `app.js`: `App.jsx` variants, including placeholder stripping so the JSX
  stays parseable.

## Dependency contract

| Package | v4 | v3 |
| --- | --- | --- |
| `tailwindcss` | `4` | `3.4.17` |
| Vite integration | `@tailwindcss/vite@4` | `postcss@8`, `autoprefixer@10` |
| shadcn CLI | `shadcn@4` | `shadcn@2.3.0` |
| React | Vite default | `18.3.1` |
| `tailwind-merge` | shadcn-managed | `2.6.0` |
| Animation | shadcn-managed | `tailwindcss-animate@1.0.7` |

Changing a pin means updating the constants in `src/scaffold.js` /
`src/utils.js`, the assertions in `test/`, the README tables, and the skill
documentation where the pin is mentioned.

## Safety rules

- `assertSafeScaffoldTarget()` runs before any directory creation or emptying.
- `-y` and a non-empty target throw unless `--force`.
- `runCommandOutput` uses a 20 MB `maxBuffer` and surfaces stderr/stdout on
  failure.
- `finalizeShadcnConfig` never reports success for a partial init.
- Template and config paths are resolved inside the project; the utils alias
  may not escape `src/`.
