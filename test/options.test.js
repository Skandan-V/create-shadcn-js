import assert from "node:assert/strict"
import test from "node:test"
import { buildCliOptions } from "../src/options.js"

test("missing options stay undefined so the interactive prompts run", () => {
  const options = buildCliOptions([], {})
  assert.equal(options.name, undefined)
  assert.equal(options.pm, undefined)
  // In particular, Tailwind must not default to v4 before the prompt, or the
  // user can never choose the legacy v3 path interactively.
  assert.equal(options.tailwind, undefined)
  assert.equal(options.mode, undefined)
  assert.equal(options.base, undefined)
  assert.equal(options.preset, undefined)
  assert.equal(options.sampleComponents, undefined)
  assert.equal(options.git, undefined)
  assert.equal(options.yes, false)
})

test("explicit options are validated and normalized", () => {
  const options = buildCliOptions(["my-app"], {
    pm: "PNPM",
    tailwind: "V3",
    mode: "Quickstart",
    base: "RADIX",
    preset: "nova",
    sample: false,
    git: false,
    force: true,
    yes: true,
  })
  assert.deepEqual(options, {
    name: "my-app",
    pm: "pnpm",
    tailwind: "v3",
    mode: "quickstart",
    base: "radix",
    preset: "nova",
    sampleComponents: false,
    git: false,
    force: true,
    yes: true,
  })
})

test("--yes fills non-interactive defaults only for missing values", () => {
  const options = buildCliOptions([], { yes: true })
  assert.deepEqual(options, {
    name: "my-shadcn-app",
    pm: "npm",
    tailwind: "v4",
    mode: "quickstart",
    base: undefined,
    preset: undefined,
    sampleComponents: true,
    git: true,
    force: false,
    yes: true,
  })

  const custom = buildCliOptions([], {
    yes: true,
    tailwind: "v3",
    sample: false,
    git: false,
  })
  assert.equal(custom.tailwind, "v3")
  assert.equal(custom.sampleComponents, false)
  assert.equal(custom.git, false)
})

test("invalid options throw", () => {
  assert.throws(() => buildCliOptions([], { pm: "deno" }), /Invalid package manager/)
  assert.throws(() => buildCliOptions([], { tailwind: "v5" }), /Invalid Tailwind/)
  assert.throws(() => buildCliOptions([], { mode: "manual" }), /Invalid init mode/)
  assert.throws(() => buildCliOptions([], { base: "mui" }), /Invalid base library/)
  assert.throws(() => buildCliOptions([], { preset: "--evil" }), /Invalid preset/)
  assert.throws(() => buildCliOptions(["../evil"], {}), /Invalid project name/)
})
