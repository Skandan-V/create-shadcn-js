import assert from "node:assert/strict"
import test from "node:test"
import {
  SHADCN_CLI_V3,
  SHADCN_CLI_V4,
  detectPackageManager,
  getCreateViteCommand,
  getPackageManagerCommands,
  getShadcnAddCommand,
  getShadcnCliPackage,
  runCommandOutput,
  sanitizeBaseLibrary,
  sanitizeDependencies,
  sanitizeIdentifier,
  sanitizeInitMode,
  sanitizePackageManager,
  sanitizePreset,
  sanitizeTailwindVersion,
  validateProjectName,
} from "../src/utils.js"

test("sanitizers fall back to safe defaults", () => {
  assert.equal(sanitizePackageManager(undefined), "npm")
  assert.equal(sanitizePackageManager("PNPM"), "pnpm")
  assert.equal(sanitizeTailwindVersion(undefined), "v4")
  assert.equal(sanitizeTailwindVersion("V3"), "v3")
  assert.equal(sanitizeInitMode(undefined), "interactive")
  assert.equal(sanitizeInitMode("Quickstart"), "quickstart")
  assert.equal(sanitizeBaseLibrary(undefined), undefined)
  assert.equal(sanitizeBaseLibrary("RADIX"), "radix")
  assert.equal(sanitizePreset(undefined), undefined)
  assert.equal(sanitizePreset("nova"), "nova")
})

test("sanitizers reject invalid options instead of silently guessing", () => {
  assert.throws(() => sanitizePackageManager("deno"), /Invalid package manager/)
  assert.throws(() => sanitizeTailwindVersion("v5"), /Invalid Tailwind/)
  assert.throws(() => sanitizeInitMode("manual"), /Invalid init mode/)
  assert.throws(() => sanitizeBaseLibrary("mui"), /Invalid base library/)
  assert.throws(() => sanitizePreset("--evil"), /Invalid preset/)
  assert.throws(() => sanitizePreset("bad preset"), /Invalid preset/)
})

test("project names reject path traversal, flags, and reserved names", () => {
  assert.equal(validateProjectName("my-app"), true)
  assert.equal(validateProjectName("my_app.v2"), true)
  assert.equal(validateProjectName(""), "Project name cannot be empty.")
  assert.match(validateProjectName("-rf"), /hyphen/)
  assert.match(validateProjectName("../evil"), /path separators/)
  assert.match(validateProjectName("a/b"), /path separators/)
  assert.match(validateProjectName("my app"), /can only contain/)
  assert.match(validateProjectName("CON"), /reserved/)
  assert.match(validateProjectName("con.txt"), /reserved/)
  assert.match(validateProjectName("."), /cannot be "\." or "\.\."/)
  assert.match(validateProjectName("my-app."), /end with a dot/)
})

test("dependency identifiers reject argument and path injection", () => {
  assert.deepEqual(sanitizeDependencies(["button", "tailwindcss@3.4.17"]), [
    "button",
    "tailwindcss@3.4.17",
  ])
  assert.deepEqual(sanitizeDependencies("not-an-array"), [])
  assert.throws(() => sanitizeDependencies(["-x"]), /Invalid package identifier/)
  assert.throws(() => sanitizeDependencies(["--registry=evil"]), /Invalid package identifier/)
  assert.throws(() => sanitizeDependencies(["../outside"]), /Invalid package identifier/)
  assert.throws(() => sanitizeDependencies(["/absolute"]), /Invalid package identifier/)
  assert.throws(() => sanitizeDependencies(["./local"]), /Invalid package identifier/)
  assert.throws(() => sanitizeDependencies(["."]), /Invalid package identifier/)
  assert.throws(() => sanitizeDependencies(["two words"]), /Invalid package identifier/)
  assert.throws(() => sanitizeDependencies([42]), /Invalid package identifier/)
})

test("generic identifiers reject flags", () => {
  assert.equal(sanitizeIdentifier("dev"), "dev")
  assert.equal(sanitizeIdentifier("build_app"), "build_app")
  assert.throws(() => sanitizeIdentifier("-rf"), /Invalid identifier/)
  assert.throws(() => sanitizeIdentifier("a b"), /Invalid identifier/)
  assert.throws(() => sanitizeIdentifier(42), /Invalid identifier/)
})

test("shadcn CLI pins match the Tailwind version", () => {
  assert.equal(SHADCN_CLI_V4, "shadcn@4")
  assert.equal(SHADCN_CLI_V3, "shadcn@2.3.0")
  assert.equal(getShadcnCliPackage("v4"), SHADCN_CLI_V4)
  assert.equal(getShadcnCliPackage("v3"), SHADCN_CLI_V3)
})

test("add commands are package-manager aware and pinned", () => {
  assert.equal(getShadcnAddCommand("npm", "v4"), "npx shadcn@4 add <component>")
  assert.equal(getShadcnAddCommand("pnpm", "v4"), "pnpm dlx shadcn@4 add <component>")
  assert.equal(getShadcnAddCommand("bun", "v4"), "bunx --bun shadcn@4 add <component>")
  assert.equal(
    getShadcnAddCommand("npm", "v3"),
    "npx shadcn@2.3.0 add <component>"
  )

  // Yarn 1 falls back to npx; Berry uses `yarn dlx`.
  assert.ok(
    ["yarn dlx", "npx"].some(
      (runner) =>
        getShadcnAddCommand("yarn", "v4") === `${runner} shadcn@4 add <component>`
    )
  )
  assert.throws(() => getShadcnAddCommand("deno", "v4"), /Invalid package manager/)
})

test("create-vite runs through the selected package manager", () => {
  assert.deepEqual(getCreateViteCommand("npm", "my-app"), [
    "npx",
    ["--yes", "create-vite@8", "my-app", "--template", "react", "-y"],
  ])
  assert.deepEqual(getCreateViteCommand("pnpm", "my-app"), [
    "pnpm",
    ["dlx", "create-vite@8", "my-app", "--template", "react", "-y"],
  ])
  assert.deepEqual(getCreateViteCommand("bun", "my-app"), [
    "bunx",
    ["--bun", "create-vite@8", "my-app", "--template", "react", "-y"],
  ])
  assert.throws(
    () => getCreateViteCommand("npm", "../evil"),
    /path separators/
  )
  assert.throws(
    () => getCreateViteCommand("deno", "my-app"),
    /Invalid package manager/
  )
})

test("package manager commands build argv arrays, not shell strings", () => {
  const npm = getPackageManagerCommands("npm")
  assert.deepEqual(npm.install, ["npm", ["install"]])
  assert.deepEqual(npm.add(["button"]), ["npm", ["install", "button"]])
  assert.deepEqual(npm.add(["@types/react@18"], true), [
    "npm",
    ["install", "-D", "@types/react@18"],
  ])
  assert.deepEqual(npm.run("dev"), ["npm", ["run", "dev"]])
  assert.deepEqual(npm.dlx("shadcn@4", ["init"]), [
    "npx",
    ["--yes", "shadcn@4", "init"],
  ])

  const pnpm = getPackageManagerCommands("pnpm")
  assert.deepEqual(pnpm.add(["react@18"], true), ["pnpm", ["add", "-D", "react@18"]])

  const bun = getPackageManagerCommands("bun")
  assert.deepEqual(bun.add(["react@18"], true), ["bun", ["add", "-d", "react@18"]])

  // Yarn's runner depends on whether Yarn 1 or Berry is installed.
  const yarn = getPackageManagerCommands("yarn")
  assert.ok(["npx", "yarn"].includes(yarn.dlx("shadcn@4", ["init"])[0]))
})

test("detectPackageManager reads npm_config_user_agent", () => {
  const original = process.env.npm_config_user_agent
  try {
    process.env.npm_config_user_agent = "pnpm/9.0.0 npm/? node/v22.0.0 win32 x64"
    assert.equal(detectPackageManager(), "pnpm")
    process.env.npm_config_user_agent = "yarn/4.0.0 npm/? node/v22.0.0 win32 x64"
    assert.equal(detectPackageManager(), "yarn")
    process.env.npm_config_user_agent = "bun/1.1.0 npm/? node/v22.0.0 win32 x64"
    assert.equal(detectPackageManager(), "bun")
    process.env.npm_config_user_agent = "npm/10.0.0 node/v22.0.0 win32 x64"
    assert.equal(detectPackageManager(), "npm")
  } finally {
    if (original === undefined) {
      delete process.env.npm_config_user_agent
    } else {
      process.env.npm_config_user_agent = original
    }
  }
})

test("runCommandOutput returns stdout and surfaces failure output", () => {
  assert.equal(
    runCommandOutput(process.execPath, ["-e", "process.stdout.write('  ok  ')"]),
    "ok"
  )
  assert.throws(
    () =>
      runCommandOutput(process.execPath, [
        "-e",
        "console.error('boom-detail'); process.exit(3)",
      ]),
    /boom-detail/
  )
})
