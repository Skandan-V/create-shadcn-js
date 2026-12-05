import fs from "fs-extra"
import path from "node:path"
import * as p from "@clack/prompts"
import pc from "picocolors"
import {
  getPackageManagerCommands,
  getShadcnAddCommand,
  getShadcnCliPackage,
  runCommandSync,
  runCommandOutput,
  sanitizeDependencies,
} from "./utils.js"
import { getAppJsx } from "./templates/app.js"

/**
 * Reads components.json, returning null when it is missing or invalid.
 * @param {string} targetDir
 * @returns {object | null}
 */
function readComponentsJson(targetDir) {
  const configPath = path.join(targetDir, "components.json")
  if (!fs.existsSync(configPath)) return null
  try {
    return fs.readJsonSync(configPath)
  } catch {
    return null
  }
}

/**
 * Resolves a project-relative path while keeping it inside the project root.
 * @param {string} targetDir
 * @param {string} relativePath
 * @returns {string | null}
 */
function resolveProjectFile(targetDir, relativePath) {
  if (typeof relativePath !== "string" || relativePath.length === 0) return null
  const root = path.resolve(targetDir)
  const resolved = path.resolve(root, relativePath)
  if (!resolved.startsWith(root + path.sep)) return null
  return resolved
}

/**
 * @param {string} filePath
 * @returns {boolean} True when the path exists and is a regular file.
 */
function isExistingFile(filePath) {
  try {
    return fs.statSync(filePath).isFile()
  } catch {
    return false
  }
}

/**
 * Validates the required shape of components.json. A parseable file is not
 * necessarily a usable one: an interrupted init can leave `{}` or a config
 * without aliases behind.
 * @param {unknown} config
 * @returns {string | null} A human-readable problem, or null when valid.
 */
function validateConfigShape(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return "expected a JSON object"
  }
  if (typeof config.style !== "string" || config.style.length === 0) {
    return 'missing "style"'
  }
  if (
    !config.tailwind ||
    typeof config.tailwind !== "object" ||
    Array.isArray(config.tailwind)
  ) {
    return 'missing "tailwind" configuration'
  }
  if (
    typeof config.tailwind.css !== "string" ||
    config.tailwind.css.length === 0
  ) {
    return 'missing "tailwind.css"'
  }
  if (
    !config.aliases ||
    typeof config.aliases !== "object" ||
    Array.isArray(config.aliases)
  ) {
    return 'missing "aliases"'
  }
  for (const key of ["components", "utils", "ui"]) {
    if (
      typeof config.aliases[key] !== "string" ||
      !config.aliases[key].startsWith("@/")
    ) {
      return `invalid "aliases.${key}"`
    }
  }
  return null
}

/**
 * Resolves the utils alias from components.json to a file inside src/.
 * @param {string} targetDir
 * @param {object} config
 * @returns {{ jsPath: string, tsPath: string } | null}
 */
function resolveUtilsPaths(targetDir, config) {
  const alias = config?.aliases?.utils
  if (typeof alias !== "string" || !alias.startsWith("@/")) return null

  const relative = alias.slice(2).replace(/\.(?:js|jsx|ts|tsx)$/, "")
  const srcDir = path.resolve(targetDir, "src")
  const basePath = path.resolve(srcDir, relative)

  // Never write into (or outside) the src root itself: the utils alias must
  // name a file inside src/, even if a hand-edited or registry-supplied
  // components.json contains a traversal alias such as "@/lib/..".
  if (!basePath.startsWith(srcDir + path.sep)) {
    return null
  }

  return {
    jsPath: `${basePath}.js`,
    tsPath: `${basePath}.ts`,
  }
}

/**
 * Verifies that the stylesheet actually received shadcn's theme variables.
 * components.json and the CSS file can both exist after an interrupted init
 * while the stylesheet still only imports Tailwind, which would build but
 * render components with no theme colors. Configs that explicitly disable
 * CSS variables intentionally use inline colors instead.
 * @param {string} cssPath
 * @param {object} config
 */
function validateThemeTokens(cssPath, config) {
  if (config?.tailwind?.cssVariables === false) return

  // Ignore comments so a commented-out token cannot satisfy the check, and
  // require a value so alias lines like `--color-background: var(...)` in
  // `@theme inline` do not masquerade as the real `:root` definition.
  const css = fs.readFileSync(cssPath, "utf-8").replace(/\/\*[\s\S]*?\*\//g, "")
  const missing = ["--background", "--primary"].filter(
    (token) => !new RegExp(`${token}\\s*:\\s*[^;{}]+`).test(css)
  )
  if (missing.length > 0) {
    throw new Error(
      `shadcn/ui initialization did not finish: "${config.tailwind.css}" is missing theme variables (${missing.join(
        ", "
      )}). Check your network connection and run the command again.`
    )
  }
}

/**
 * Verifies that the cn() helper only imports packages declared by the
 * project. An init that wrote config files but failed while installing
 * dependencies would otherwise be reported as successful.
 * @param {string} targetDir
 * @param {string} utilsPath
 */
function validateUtilsDependencies(targetDir, utilsPath) {
  const packageJsonPath = path.join(targetDir, "package.json")
  if (!fs.existsSync(packageJsonPath)) return

  let pkg
  try {
    pkg = fs.readJsonSync(packageJsonPath)
  } catch {
    return
  }

  const declared = {
    ...(pkg?.dependencies || {}),
    ...(pkg?.devDependencies || {}),
  }
  const utils = fs.readFileSync(utilsPath, "utf-8")
  const required = []
  if (/from\s+["']cn["']/.test(utils)) required.push("cn")
  if (/from\s+["']clsx["']/.test(utils)) required.push("clsx")
  if (/from\s+["']tailwind-merge["']/.test(utils)) required.push("tailwind-merge")

  const missing = required.filter((name) => !declared[name])
  if (missing.length > 0) {
    throw new Error(
      `shadcn/ui initialization did not finish: package.json is missing ${missing.join(
        ", "
      )}. Check your network connection and run the command again.`
    )
  }
}

/**
 * shadcn@latest detects the project language, but a stale detection (or a
 * preset created for TypeScript) can still leave a utils.ts behind. Make the
 * project consistently JavaScript before any components are added.
 * @param {string} targetDir
 * @param {object} config
 * @returns {string} Path to the JavaScript utils file.
 */
function ensureJavaScriptUtils(targetDir, config) {
  const paths = resolveUtilsPaths(targetDir, config)
  if (!paths) {
    throw new Error(
      'shadcn/ui initialization produced an invalid "aliases.utils" path. ' +
        "Check your components.json and run the command again."
    )
  }

  if (fs.existsSync(paths.jsPath)) {
    if (fs.existsSync(paths.tsPath)) fs.removeSync(paths.tsPath)
    return paths.jsPath
  }

  let content = `export { cn } from "cn"\n`
  if (fs.existsSync(paths.tsPath)) {
    const tsContent = fs.readFileSync(paths.tsPath, "utf-8")
    // shadcn 4's utils.ts is already valid JavaScript apart from the
    // extension. Older output imports clsx/tailwind-merge directly.
    if (!/from\s+["']cn["']/.test(tsContent)) {
      content = `import { clsx } from "clsx"\nimport { twMerge } from "tailwind-merge"\n\nexport function cn(...inputs) {\n  return twMerge(clsx(inputs))\n}\n`
    }
    fs.removeSync(paths.tsPath)
  }

  fs.ensureDirSync(path.dirname(paths.jsPath))
  fs.writeFileSync(paths.jsPath, content, "utf-8")
  return paths.jsPath
}

/**
 * Forces components.json into JavaScript mode and verifies that the shadcn
 * CLI actually finished writing a usable config.
 *
 * Exported for tests; it is intentionally side-effect only on the targetDir.
 * @param {string} targetDir
 * @returns {object}
 */
export function finalizeShadcnConfig(targetDir) {
  const configPath = path.join(targetDir, "components.json")
  const config = readComponentsJson(targetDir)

  if (!config) {
    throw new Error(
      "shadcn/ui initialization did not finish: components.json is missing or invalid. " +
        "Check your network connection and run the command again."
    )
  }

  const shapeProblem = validateConfigShape(config)
  if (shapeProblem) {
    throw new Error(
      `shadcn/ui initialization produced an invalid components.json (${shapeProblem}). ` +
        "Check your network connection and run the command again."
    )
  }

  const cssPath = resolveProjectFile(targetDir, config.tailwind.css)
  if (!cssPath || !isExistingFile(cssPath)) {
    throw new Error(
      `shadcn/ui initialization did not finish: "${config.tailwind.css}" is missing. ` +
        "Check your network connection and run the command again."
    )
  }
  validateThemeTokens(cssPath, config)

  if (
    typeof config.tailwind.config === "string" &&
    config.tailwind.config.length > 0
  ) {
    const tailwindConfigPath = resolveProjectFile(
      targetDir,
      config.tailwind.config
    )
    if (!tailwindConfigPath || !isExistingFile(tailwindConfigPath)) {
      throw new Error(
        `shadcn/ui initialization did not finish: "${config.tailwind.config}" is missing. ` +
          "Check your network connection and run the command again."
      )
    }
  }

  let changed = false
  if (config.tsx !== false) {
    config.tsx = false
    changed = true
  }
  // This scaffolder only targets client-side Vite projects.
  if (config.rsc !== false) {
    config.rsc = false
    changed = true
  }
  if (changed) {
    fs.writeJsonSync(configPath, config, { spaces: 2 })
  }

  const utilsPath = ensureJavaScriptUtils(targetDir, config)
  if (!fs.existsSync(utilsPath)) {
    throw new Error(
      "shadcn/ui initialization did not finish: src/lib/utils.js could not be created."
    )
  }
  validateUtilsDependencies(targetDir, utilsPath)

  return config
}

/**
 * Initializes shadcn/ui in the scaffolded project.
 *
 * Tailwind v4 uses the official shadcn 4.x CLI. Tailwind v3 uses the legacy
 * 2.3.0 CLI (the last release with v3 components); the scaffold has already
 * written v3-compatible config, so no legacy init is run.
 *
 * @param {object} options
 */
export async function initShadcn({
  targetDir,
  packageManager,
  tailwindVersion = "v4",
  initMode = "interactive",
  nonInteractive = false,
  base,
  preset,
}) {
  const pmCmds = getPackageManagerCommands(packageManager)
  const cliPackage = getShadcnCliPackage(tailwindVersion)

  if (tailwindVersion === "v3") {
    if (base || preset) {
      p.log.warn(
        pc.yellow(
          "Tailwind v3 uses the legacy shadcn CLI with Radix + new-york defaults; --base and --preset are ignored."
        )
      )
    }
    p.log.step(`${pc.cyan("◆")} Writing legacy Tailwind v3 shadcn configuration...`)
    finalizeShadcnConfig(targetDir)
    p.log.success(`${pc.green("✔")} shadcn/ui (v3) configuration ready.`)
    return
  }

  if (initMode === "interactive" && !nonInteractive) {
    p.log.step(`${pc.cyan("◆")} Launching official shadcn/ui CLI...`)
    p.log.message(
      pc.dim("  Select your component library, preset, and styles below:\n")
    )

    const initArgs = ["init", "--no-monorepo"]
    if (base) initArgs.push("-b", base)
    if (preset) initArgs.push("-p", preset)

    try {
      // Run shadcn init interactively with inherited stdio
      const [runnerBin, runnerArgs] = pmCmds.dlx(cliPackage, initArgs)
      runCommandSync(runnerBin, runnerArgs, { cwd: targetDir })
    } catch (error) {
      // The CLI can exit non-zero after writing a valid config (for example
      // when the user answers "no" to an optional prompt). Only continue when
      // the config is actually usable.
      if (!readComponentsJson(targetDir)) {
        throw new Error(
          `shadcn/ui init failed: ${error.message}\n` +
            `Run "npx ${cliPackage} init" inside the project to finish setup.`
        )
      }
      p.log.warn(
        pc.yellow("shadcn/ui exited early, but a valid components.json was written.")
      )
    }
  } else {
    // Quickstart / non-interactive preset
    const selectedBase = base || "radix"
    const selectedPreset = preset || "nova"
    const spinner = p.spinner()
    spinner.start(
      `Initializing shadcn/ui with ${selectedBase} library & ${selectedPreset} preset...`
    )
    try {
      const [runnerBin, runnerArgs] = pmCmds.dlx(cliPackage, [
        "init",
        "--no-monorepo",
        "-b",
        selectedBase,
        "-p",
        selectedPreset,
        "-y",
      ])
      runCommandOutput(runnerBin, runnerArgs, { cwd: targetDir })
    } catch (error) {
      spinner.stop(`${pc.red("✖")} Failed to initialize shadcn/ui.`)
      throw new Error(
        `shadcn/ui init failed: ${error.message}\n` +
          `You can retry with: npx ${cliPackage} init -b ${selectedBase} -p ${selectedPreset} -y`
      )
    }
    spinner.stop(`${pc.green("✔")} shadcn/ui initialized.`)
  }

  finalizeShadcnConfig(targetDir)
}

/**
 * Adds default components to the project.
 * @param {object} options
 */
export async function addComponents({
  targetDir,
  packageManager,
  tailwindVersion = "v4",
  components = ["button"],
}) {
  if (!components || components.length === 0) return

  if (!readComponentsJson(targetDir)) {
    throw new Error(
      "Cannot add components because components.json is missing. " +
        "Re-run the shadcn init step (or run it manually inside the project)."
    )
  }

  const spinner = p.spinner()
  spinner.start(`Adding shadcn component(s): ${pc.cyan(components.join(", "))}...`)

  const pmCmds = getPackageManagerCommands(packageManager)
  const cliPackage = getShadcnCliPackage(tailwindVersion)
  const addCommand = getShadcnAddCommand(packageManager, tailwindVersion)

  try {
    const safeComponents = sanitizeDependencies(components)
    const [runnerBin, runnerArgs] = pmCmds.dlx(cliPackage, [
      "add",
      ...safeComponents,
      "-y",
    ])
    runCommandOutput(runnerBin, runnerArgs, { cwd: targetDir })
    spinner.stop(`${pc.green("✔")} Added component(s): ${pc.cyan(components.join(", "))}`)

    // Update App.jsx with interactive component showcase
    const hasButton = components.includes("button")
    const appJsxPath = path.join(targetDir, "src", "App.jsx")
    fs.writeFileSync(
      appJsxPath,
      getAppJsx({ hasButton, addCommand }),
      "utf-8"
    )
  } catch (error) {
    spinner.stop(
      `${pc.yellow("⚠")} Could not automatically add ${components.join(", ")}. You can add it later via: ${pc.cyan(
        addCommand.replace(" <component>", ` ${components.join(" ")}`)
      )}`
    )
    p.log.warn(pc.dim(`  ${error.message}`))
  }
}
