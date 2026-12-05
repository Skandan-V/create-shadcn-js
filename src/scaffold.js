import fs from "fs-extra"
import path from "node:path"
import * as p from "@clack/prompts"
import pc from "picocolors"
import {
  getCreateViteCommand,
  getPackageManagerCommands,
  getShadcnAddCommand,
  runCommandOutput,
  validateProjectName,
} from "./utils.js"
import {
  getJsConfig,
  getViteConfig,
  getTailwindConfigV3,
  getPostcssConfigV3,
  getComponentsJsonV3,
  getShadcnUtilsJs,
  getIndexHtml,
} from "./templates/configs.js"
import { getIndexCss } from "./templates/indexCss.js"
import { getAppJsx } from "./templates/app.js"

export const TAILWIND_V4_DEPS = ["tailwindcss@4", "@tailwindcss/vite@4"]

// Tailwind v3 is a legacy path: shadcn@2.3.0 is the last CLI that emits v3
// components, and its install step only runs non-interactively on React 18.
export const TAILWIND_V3_DEPS = [
  "tailwindcss@3.4.17",
  "postcss@8",
  "autoprefixer@10",
  "tailwindcss-animate@1.0.7",
]
export const REACT_V3_DEPS = ["react@18.3.1", "react-dom@18.3.1"]
export const REACT_V3_DEV_DEPS = ["@types/react@18", "@types/react-dom@18"]
export const SHADCN_V3_RUNTIME_DEPS = [
  "class-variance-authority@0.7.1",
  "clsx@2",
  // tailwind-merge v3 targets Tailwind v4; v2.6.0 is the Tailwind v3 line.
  "tailwind-merge@2.6.0",
  "lucide-react@1",
  "@radix-ui/react-slot@1",
]

/**
 * Refuses targets that would empty the current working directory or a
 * filesystem root. Exported for tests; scaffoldProject always calls it before
 * touching the filesystem.
 * @param {string} targetDir
 * @param {string} [cwd]
 */
export function assertSafeScaffoldTarget(targetDir, cwd = process.cwd()) {
  const resolvedTargetDir = path.resolve(targetDir)
  const resolvedCwd = path.resolve(cwd)
  if (
    resolvedTargetDir === resolvedCwd ||
    resolvedTargetDir === path.parse(resolvedTargetDir).root
  ) {
    throw new Error(
      `Refusing to scaffold into "${resolvedTargetDir}". Choose a project subdirectory instead.`
    )
  }
}

/**
 * Scaffolds the base Vite + React (JavaScript) project.
 * @param {object} options
 */
export async function scaffoldProject({
  projectName,
  targetDir,
  packageManager,
  tailwindVersion,
}) {
  const spinner = p.spinner()

  const parentDir = path.dirname(targetDir)
  const folderName = path.basename(targetDir)

  const validation = validateProjectName(folderName)
  if (typeof validation === "string") {
    throw new Error(validation)
  }

  // The scaffolder empties the target directory. Never do that to the current
  // working directory or a filesystem root, even if called as a library.
  assertSafeScaffoldTarget(targetDir)

  // 1. Prepare directory
  if (fs.existsSync(targetDir)) {
    fs.emptyDirSync(targetDir)
  } else {
    fs.ensureDirSync(targetDir)
  }

  const pmCmds = getPackageManagerCommands(packageManager)

  // 2. Scaffold Vite React JavaScript template
  spinner.start("Scaffolding Vite React JavaScript project...")
  try {
    // Run create-vite with the same package manager the project will use.
    const [createBin, createArgs] = getCreateViteCommand(
      packageManager,
      folderName
    )
    runCommandOutput(createBin, createArgs, { cwd: parentDir })
    spinner.stop(`${pc.green("✔")} Vite project scaffolded successfully.`)
  } catch (error) {
    spinner.stop(`${pc.red("✖")} Failed to scaffold Vite project.`)
    throw error
  }

  // 3. Install base dependencies
  spinner.start(`Installing project dependencies with ${pc.cyan(packageManager)}...`)
  try {
    const [installBin, installArgs] = pmCmds.install
    runCommandOutput(installBin, installArgs, { cwd: targetDir })
    spinner.stop(`${pc.green("✔")} Dependencies installed.`)
  } catch (error) {
    spinner.stop(`${pc.red("✖")} Failed to install dependencies.`)
    throw error
  }

  // 4. Install Tailwind CSS (and legacy v3 runtime) dependencies
  const isV3 = tailwindVersion === "v3"
  const tailwindDeps = isV3 ? TAILWIND_V3_DEPS : TAILWIND_V4_DEPS

  spinner.start(`Installing Tailwind CSS (${tailwindVersion}) dependencies...`)
  try {
    const [addBin, addArgs] = pmCmds.add(tailwindDeps, false)
    runCommandOutput(addBin, addArgs, { cwd: targetDir })

    if (isV3) {
      // shadcn@2.3.0 prompts (and can hang in CI) when npm sees React 19.
      // Tailwind v3 projects are pinned to React 18, the version that CLI
      // and its v3 registry were built for.
      const [reactBin, reactArgs] = pmCmds.add(REACT_V3_DEPS, false)
      runCommandOutput(reactBin, reactArgs, { cwd: targetDir })

      const [typesBin, typesArgs] = pmCmds.add(REACT_V3_DEV_DEPS, true)
      runCommandOutput(typesBin, typesArgs, { cwd: targetDir })

      const [runtimeBin, runtimeArgs] = pmCmds.add(SHADCN_V3_RUNTIME_DEPS, false)
      runCommandOutput(runtimeBin, runtimeArgs, { cwd: targetDir })
    }

    spinner.stop(`${pc.green("✔")} Tailwind CSS (${tailwindVersion}) installed.`)
  } catch (error) {
    spinner.stop(`${pc.red("✖")} Failed to install Tailwind CSS dependencies.`)
    throw error
  }

  // 5. Configure project files
  spinner.start("Configuring path aliases and build configurations...")
  try {
    // Write jsconfig.json
    fs.writeFileSync(path.join(targetDir, "jsconfig.json"), getJsConfig(), "utf-8")

    // Write vite.config.js
    fs.writeFileSync(
      path.join(targetDir, "vite.config.js"),
      getViteConfig(tailwindVersion),
      "utf-8"
    )

    // For Tailwind v3, write the legacy CLI config, theme, and JS cn helper.
    // shadcn init is skipped entirely for v3 because shadcn@2.3.0 writes
    // v4-flavoured (oklch) CSS variables that break a v3 theme.
    if (isV3) {
      fs.writeFileSync(
        path.join(targetDir, "tailwind.config.js"),
        getTailwindConfigV3(),
        "utf-8"
      )
      fs.writeFileSync(
        path.join(targetDir, "postcss.config.js"),
        getPostcssConfigV3(),
        "utf-8"
      )
      fs.writeFileSync(
        path.join(targetDir, "components.json"),
        getComponentsJsonV3(),
        "utf-8"
      )
      fs.ensureDirSync(path.join(targetDir, "src", "lib"))
      fs.writeFileSync(
        path.join(targetDir, "src", "lib", "utils.js"),
        getShadcnUtilsJs(),
        "utf-8"
      )
    }

    // Write src/index.css
    fs.writeFileSync(
      path.join(targetDir, "src", "index.css"),
      getIndexCss(tailwindVersion),
      "utf-8"
    )

    // Remove src/App.css if present to avoid conflicting default styles
    const appCssPath = path.join(targetDir, "src", "App.css")
    if (fs.existsSync(appCssPath)) {
      fs.removeSync(appCssPath)
    }

    // Remove App.css import from App.jsx or main.jsx if it exists
    const mainJsxPath = path.join(targetDir, "src", "main.jsx")
    if (fs.existsSync(mainJsxPath)) {
      let mainContent = fs.readFileSync(mainJsxPath, "utf-8")
      mainContent = mainContent.replace(/import\s+['"]\.\/App\.css['"];?\n?/, "")
      fs.writeFileSync(mainJsxPath, mainContent, "utf-8")
    }

    // Update index.html title
    const indexHtmlPath = path.join(targetDir, "index.html")
    if (fs.existsSync(indexHtmlPath)) {
      fs.writeFileSync(indexHtmlPath, getIndexHtml(projectName), "utf-8")
    }

    // Write clean initial App.jsx
    fs.writeFileSync(
      path.join(targetDir, "src", "App.jsx"),
      getAppJsx({
        hasButton: false,
        addCommand: getShadcnAddCommand(packageManager, tailwindVersion),
      }),
      "utf-8"
    )

    spinner.stop(`${pc.green("✔")} Project configurations applied.`)
  } catch (error) {
    spinner.stop(`${pc.red("✖")} Failed to write configuration files.`)
    throw error
  }
}
