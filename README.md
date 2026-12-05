# create-shadcn-js

> Scaffold a fully configured **Vite + React (JavaScript) + Tailwind CSS + shadcn/ui** project in seconds — zero manual setup, zero config headaches.

[![npm version](https://img.shields.io/npm/v/create-shadcn-js.svg?style=flat-square)](https://www.npmjs.com/package/create-shadcn-js)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](https://opensource.org/licenses/MIT)

---

## Why create-shadcn-js?

The official `shadcn` CLI focuses on TypeScript projects. Building with **JavaScript / JSX** normally means doing the same manual setup every time:

1. **Creating `jsconfig.json`** with `baseUrl` and `@/*` paths so your editor and the shadcn CLI can resolve imports.
2. **Updating `vite.config.js`** with `path.resolve` and the `@` path alias.
3. **Installing and configuring Tailwind CSS** — v4 with `@tailwindcss/vite` and `@import "tailwindcss";`, or v3 with `tailwind.config.js` and `postcss.config.js`.
4. **Purging default Vite boilerplate** (conflicting `App.css` styles and assets).
5. **Configuring `components.json`** with `"tsx": false` so shadcn generates `.jsx` components and `utils.js` instead of TypeScript.

`create-shadcn-js` handles all of this automatically with an interactive CLI powered by [`@clack/prompts`](https://github.com/natemoo-re/clack).

---

## Prerequisites

- **Node.js `^20.19.0` or `>=22.12.0`** (required by the Vite 8 scaffold).
- `npm`, `pnpm`, `yarn`, or `bun` on your `PATH`.
- Network access for `create-vite`, the selected package manager, and the shadcn CLI.

---

## Quick Start

Run any of the following in your terminal:

### With `npx`:
```bash
npx create-shadcn-js@latest
```

### With `npm`:
```bash
npm create shadcn-js@latest
```

### With `pnpm`:
```bash
pnpm create shadcn-js
```

### With `bun`:
```bash
bun create shadcn-js
```

---

## Features

- **Vite + React (JavaScript)**: Fast HMR and production builds from standard `.jsx` files.
- **Tailwind CSS v4 by default**: Uses `@tailwindcss/vite` and the CSS-first `@import "tailwindcss";` setup.
- **Tailwind CSS v3 legacy path**: Installs Tailwind 3.4 and the matching shadcn CLI for projects that still need `tailwind.config.js`.
- **Seamless shadcn/ui integration (v4)**: Hands off to the official `shadcn@4` init flow so you can choose your primitive library (**Base UI**, **Radix UI**, or **React Aria**), style preset (**Nova**, **Vega**, etc.), and colors.
- **Auto-configured path aliases**: Generates `jsconfig.json` and updates `vite.config.js` with the `@/*` mapping.
- **JavaScript-first output**: Forces `components.json` to `"tsx": false` and verifies that `src/lib/utils.js` exists.
- **Clean slate**: Removes conflicting Vite boilerplate and writes a responsive `index.html` with the Geist font.
- **Optional starter demo**: Installs a `Button` component and an interactive dark/light mode showcase in `src/App.jsx`.
- **Non-zero exit on real failures**: If shadcn init does not produce a usable `components.json`, the CLI fails instead of printing a false “Project ready”.

---

## CLI Usage & Options

You can specify the project name directly or pass command-line options:

```bash
npx create-shadcn-js [project-name] [options]
```

### Options:

| Flag | Description | Default |
| --- | --- | --- |
| `[project-name]` | Name of the project directory to create | Prompted (`my-shadcn-app`) |
| `--pm <manager>` | Package manager to use (`npm`, `pnpm`, `yarn`, `bun`) | Auto-detected |
| `-t, --tailwind <v>` | Tailwind version (`v4` or `v3`) | `v4` |
| `-m, --mode <mode>` | shadcn init mode (`interactive` or `quickstart`). v4 only | `interactive` |
| `-b, --base <base>` | Component library (`base`, `radix`, `aria`). v4 only | User selection |
| `-p, --preset <preset>` | Style preset (`nova`, `vega`, `maia`, etc.). v4 only | User selection |
| `-y, --yes` | Skip interactive prompts and use recommended defaults. Fails on a non-empty target unless `--force` is also set | `false` |
| `-f, --force` | Overwrite an existing directory without confirmation | `false` |
| `--no-sample` | Skip the starter Button component and demo | `false` |
| `--no-git` | Skip initializing a Git repository | `false` |
| `-v, --version` | Output the CLI version | — |
| `-h, --help` | Display the help screen | — |

Invalid option values are rejected with a clear error instead of silently falling back to a different setup.

### Examples:

#### 1. Interactive Wizard (Recommended)
```bash
npx create-shadcn-js
```

#### 2. Create in a Specific Directory
```bash
npx create-shadcn-js my-dashboard
```

#### 3. Quick Non-Interactive Setup (Fast CI / Demo)
```bash
npx create-shadcn-js my-app -y
```

#### 4. Custom Preset with pnpm and Tailwind v4
```bash
npx create-shadcn-js my-app --pm pnpm --base radix --preset nova -y
```

#### 5. Tailwind CSS v3 (Legacy)
```bash
npx create-shadcn-js my-app --tailwind v3 -y
```

---

## Tailwind CSS v3 (Legacy)

Tailwind v3 needs the legacy `shadcn@2.3.0` CLI, which predates the v4 preset system. The v3 path is intentionally fixed so it stays reproducible:

- **Tailwind CSS `3.4.17`** with `postcss` and `autoprefixer`.
- **React `18.3.1`** (the legacy shadcn CLI installs non-interactively on React 18).
- **shadcn `2.3.0`** with the **`new-york`** style and **zinc** base color.
- A scaffold-owned `tailwind.config.js`, `postcss.config.js`, `components.json`, HSL theme variables, and `src/lib/utils.js`.

`--mode`, `--base`, and `--preset` do not apply to Tailwind v3 and are ignored (`--base` and `--preset` also emit a warning). Use Tailwind v4 if you want the interactive library/preset picker.

---

## What the Generated Project Looks Like

### Tailwind v4 (default)

```
my-shadcn-app/
├── index.html           # Viewport, Geist font, clean body classes
├── jsconfig.json        # {"paths": {"@/*": ["./src/*"]}}
├── vite.config.js       # React + @tailwindcss/vite + @ alias
├── components.json      # Written by shadcn, normalized to "tsx": false
├── package.json
├── src/
│   ├── components/
│   │   └── ui/
│   │       └── button.jsx # (Optional starter component)
│   ├── lib/
│   │   └── utils.js       # cn() helper
│   ├── App.jsx            # Interactive demo with dark/light toggle
│   ├── index.css          # shadcn theme tokens
│   └── main.jsx
```

### Tailwind v3 (legacy)

```
my-shadcn-app/
├── index.html
├── jsconfig.json
├── vite.config.js         # React + @ alias (PostCSS handles Tailwind)
├── tailwind.config.js
├── postcss.config.js
├── components.json        # "tsx": false, "style": "new-york"
├── package.json
├── src/
│   ├── components/
│   │   └── ui/
│   │       └── button.jsx # (Optional starter component)
│   ├── lib/
│   │   └── utils.js       # clsx + tailwind-merge cn() helper
│   ├── App.jsx
│   ├── index.css            # HSL theme variables (@tailwind layers)
│   └── main.jsx
```

---

## Adding More Components

`cd` into your project and use the shadcn CLI version that matches your Tailwind setup.

### Tailwind v4

```bash
cd my-shadcn-app
npx shadcn@4 add dialog dropdown-menu input card avatar table
```

With other package managers:

```bash
pnpm dlx shadcn@4 add dialog
bunx --bun shadcn@4 add dialog
yarn dlx shadcn@4 add dialog
```

### Tailwind v3 (legacy)

```bash
cd my-shadcn-app
npx shadcn@2.3.0 add dialog dropdown-menu input card avatar table
```

Components are generated as `.jsx` files inside `src/components/ui/` because `components.json` sets `"tsx": false`.

---

## Troubleshooting

- **“components.json is missing or invalid”** — the shadcn init step did not finish (usually a network or registry error). Re-run the CLI, or for a v4 project run `npx shadcn@4 init` inside the project.
- **“index.css is missing theme variables”** — the shadcn init stopped before writing the theme. Re-run the CLI, or add the missing `--background`/`--primary` tokens with `npx shadcn@4 init` inside the project.
- **A starter component could not be added** — the scaffold still completes, and `src/App.jsx` remains valid. Add the component later with the command printed in the warning.
- **“Target directory … is not empty” with `-y`** — non-interactive mode never deletes existing files. Re-run with `--force`, or choose a new project name.
- **`yarn dlx` is unavailable** — Yarn 1 does not support `dlx`; the CLI automatically falls back to `npx`. Newer Berry releases use `yarn dlx`.

---

## Agent Skills

This repository ships a project-scoped [Agent Skill](https://agentskills.io/specification) so AI coding agents can use and maintain the CLI correctly:

```text
.agents/skills/create-shadcn-js/
├── SKILL.md
└── references/
    ├── architecture.md
    └── verification.md
```

The skill covers scaffold commands, the JavaScript-first output contract, Tailwind v4/v3 differences, verification, and publishing. Agents that support the open Agent Skills standard (Claude Code, Cursor, Codex, GitHub Copilot, and others) discover it from `.agents/skills/` automatically.

Because the skill is authored in this repository, it has no external source entry in `skills-lock.json`; `npx skills list` reports it as `untracked`, which is expected for a locally authored skill.

---

## Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Run the unit tests with:

```bash
npm test
```

---

## License

[MIT](LICENSE) © 2026 create-shadcn-js
