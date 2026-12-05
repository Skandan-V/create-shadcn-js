# Verification

## Fast local checks

```bash
npm test
node ./bin/cli.js --version
node ./bin/cli.js --help
npm pack --dry-run
```

Expected:

- `node --test` passes with no failures.
- `--version` prints the version in `package.json`.
- `--help` lists `--pm`, `-t/--tailwind`, `-m/--mode`, `-b/--base`,
  `-p/--preset`, `--no-sample`, `--no-git`, `-y`, and `-f`.
- `npm pack --dry-run` includes `bin/`, `src/`, `README.md`, `LICENSE`,
  `SECURITY.md`, and `package.json` only.

## End-to-end scaffold check

Run outside the repository, in an empty parent directory. The tool refuses to
empty a non-empty target with `-y`.

```bash
# v4: default Tailwind, quickstart, no sample, no git
npx create-shadcn-js@latest e2e-v4 --pm npm -t v4 -m quickstart -y --no-sample --no-git
(cd e2e-v4 && npm run build)

# v3: legacy Tailwind, fixed React 18 + shadcn 2.x path
npx create-shadcn-js@latest e2e-v3 --pm npm -t v3 -y --no-git
(cd e2e-v3 && npm run build)
```

PowerShell equivalent:

```powershell
npx create-shadcn-js@latest e2e-v4 --pm npm -t v4 -m quickstart -y --no-sample --no-git
Set-Location e2e-v4; npm run build; Set-Location ..
```

Both builds must finish with `✓ built in ...` and exit code 0.

### Inspect the generated project

For v4 (`e2e-v4`):

- `components.json`: `"tsx": false`, `"rsc": false`, `tailwind.css` points to
  an existing CSS file, aliases start with `@/`.
- `src/index.css`: real `--background` and `--primary` values, plus shadcn
  theme imports/tokens.
- `src/lib/utils.js`: exists; no `utils.ts`.
- `package.json`: declares whatever `utils.js` imports.
- `jsconfig.json` and `vite.config.js`: `@/*` alias present.

For v3 (`e2e-v3`):

- `tailwind.config.js`, `postcss.config.js`, `components.json`, and
  `src/lib/utils.js` exist.
- `src/index.css` uses `@tailwind base/components/utilities` and HSL tokens.
- `package.json` pins React 18.3.1, Tailwind 3.4.17, and
  `tailwind-merge@2.6.0`.
- No `oklch` theme variables and no `@tailwindcss/vite` dependency.

## Negative checks

Run these only in throwaway directories.

### Non-empty target with `-y`

```bash
mkdir occupied
printf 'keep me' > occupied/sentinel.txt
npx create-shadcn-js@latest occupied -y
```

Expected: exit code 1, message contains `Target directory "occupied" is not
empty`, and `sentinel.txt` is unchanged.

### Invalid inputs

```bash
npx create-shadcn-js@latest ../evil
npx create-shadcn-js@latest my-app --pm deno
npx create-shadcn-js@latest my-app -t v5
```

Expected: exit code 1 with a validation message; no directory is emptied.

### Broken shadcn init

Simulate a missing shadcn CLI by running with a `PATH` that cannot resolve
`npx`/`pnpm`/`yarn`/`bun`. The CLI must stop with a real error instead of
printing `Project ready!`.

## Publishing checklist

1. `npm test`
2. `npm pack --dry-run`
3. Fresh v4 and v3 E2E builds
4. Bump `version` in `package.json` and `package-lock.json`
5. `npm publish` (2FA may require an OTP)
6. `npm view create-shadcn-js version`
7. From a clean temp directory:

   ```bash
   npx --yes create-shadcn-js@<version> --version
   ```

   Expected: the new version. Do not run this inside the package's own source
   directory; npx may try to use an unlinked local bin and fail.

## Troubleshooting

- **Registry propagation** — a successful publish may return
  `Your package is being processed and may take a few minutes to become
  available.` Wait and re-query the registry directly.
- **`npx` inside the repo** — running `npx create-shadcn-js` from this checkout
  can fail with a Windows "not recognized" error because npx prefers the local
  package bin, which is not linked. Test from a clean directory instead.
- **2FA** — `npm publish` can fail with `EOTP`. The interactive terminal can
  open the browser flow; non-interactive sessions cannot complete it.
- **CRLF warnings** — expected on Windows when Git normalizes line endings;
  they are not test or build failures.
