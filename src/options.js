import {
  sanitizeBaseLibrary,
  sanitizeInitMode,
  sanitizePackageManager,
  sanitizePreset,
  sanitizeTailwindVersion,
  validateProjectName,
} from "./utils.js"

/**
 * Validates CLI arguments and normalizes them into the option object used by
 * the prompt layer. Undefined values are intentional: they mean "ask the
 * user" (or, with --yes, "use the non-interactive default").
 *
 * @param {string[]} args
 * @param {Record<string, unknown>} opts
 * @returns {object}
 */
export function buildCliOptions(args, opts = {}) {
  if (args[0]) {
    const valid = validateProjectName(args[0])
    if (typeof valid === "string") {
      throw new Error(`Invalid project name: ${valid}`)
    }
  }

  const cliOptions = {
    name: args[0],
    pm: opts.pm ? sanitizePackageManager(opts.pm) : undefined,
    tailwind: opts.tailwind
      ? sanitizeTailwindVersion(opts.tailwind)
      : undefined,
    mode: opts.mode ? sanitizeInitMode(opts.mode) : undefined,
    base: opts.base ? sanitizeBaseLibrary(opts.base) : undefined,
    preset: opts.preset ? sanitizePreset(opts.preset) : undefined,
    sampleComponents: opts.sample === false ? false : undefined,
    git: opts.git === false ? false : undefined,
    force: opts.force || false,
    yes: opts.yes || false,
  }

  // If -y / --yes is passed, supply defaults for any missing arguments.
  if (cliOptions.yes) {
    cliOptions.name = cliOptions.name || "my-shadcn-app"
    cliOptions.pm = cliOptions.pm || "npm"
    cliOptions.tailwind = cliOptions.tailwind || "v4"
    cliOptions.mode = cliOptions.mode || "quickstart"
    cliOptions.sampleComponents = cliOptions.sampleComponents ?? true
    cliOptions.git = cliOptions.git ?? true
  }

  return cliOptions
}
