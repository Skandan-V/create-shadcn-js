import assert from "node:assert/strict"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import fs from "fs-extra"
import { finalizeShadcnConfig } from "../src/shadcn.js"

function makeTempProject() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "create-shadcn-js-test-"))
}

const VALID_CONFIG = {
  style: "new-york",
  rsc: false,
  tsx: true,
  tailwind: {
    config: "",
    css: "src/index.css",
    baseColor: "zinc",
    cssVariables: true,
    prefix: "",
  },
  aliases: {
    components: "@/components",
    utils: "@/lib/utils",
    ui: "@/components/ui",
    lib: "@/lib",
    hooks: "@/hooks",
  },
  iconLibrary: "lucide",
}

function writeProject(
  dir,
  {
    config = VALID_CONFIG,
    indexCss = `@import "tailwindcss";

:root {
  --background: oklch(1 0 0);
  --primary: oklch(0.205 0 0);
}
`,
    packageJson = { dependencies: { cn: "^0.5.2" } },
  } = {}
) {
  fs.ensureDirSync(path.join(dir, "src"))
  if (indexCss !== null) {
    fs.writeFileSync(path.join(dir, "src", "index.css"), indexCss, "utf-8")
  }
  if (packageJson !== null) {
    fs.writeJsonSync(path.join(dir, "package.json"), packageJson)
  }
  if (config !== null) {
    fs.writeJsonSync(path.join(dir, "components.json"), config)
  }
}

test("finalizeShadcnConfig fails loudly when init produced no config", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, { config: null })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /components\.json is missing or invalid/
    )
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig rejects parseable but unusable configs", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, { config: [] })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /invalid components\.json \(expected a JSON object\)/
    )

    writeProject(dir, { config: {} })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /invalid components\.json \(missing "style"\)/
    )

    writeProject(dir, {
      config: {
        ...VALID_CONFIG,
        aliases: { components: "@/components", ui: "@/components/ui" },
      },
    })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /invalid components\.json \(invalid "aliases\.utils"\)/
    )
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig rejects a config whose stylesheet is missing", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, { indexCss: null })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /"src\/index\.css" is missing/
    )
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig rejects a stylesheet without theme variables", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, { indexCss: '@import "tailwindcss";\n' })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /"src\/index\.css" is missing theme variables \(--background, --primary\)/
    )
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig does not accept theme aliases or comments as tokens", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, {
      indexCss: `@import "tailwindcss";

@theme inline {
  --color-background: var(--background);
  --color-primary: var(--primary);
}

/* --background: oklch(1 0 0); */
/* --primary: oklch(0.205 0 0); */
`,
    })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /"src\/index\.css" is missing theme variables \(--background, --primary\)/
    )
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig allows a bare stylesheet when CSS variables are off", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, {
      config: {
        ...VALID_CONFIG,
        tailwind: { ...VALID_CONFIG.tailwind, cssVariables: false },
      },
      indexCss: '@import "tailwindcss";\n',
    })

    const config = finalizeShadcnConfig(dir)
    assert.equal(config.tailwind.cssVariables, false)
    assert.ok(fs.existsSync(path.join(dir, "src", "lib", "utils.js")))
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig rejects a missing Tailwind config file", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, {
      config: {
        ...VALID_CONFIG,
        tailwind: {
          ...VALID_CONFIG.tailwind,
          config: "tailwind.config.js",
        },
      },
    })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /"tailwind\.config\.js" is missing/
    )
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig forces JavaScript + client mode and converts clsx utils.ts", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, {
      config: { ...VALID_CONFIG, tsx: true, rsc: true },
      packageJson: {
        dependencies: { clsx: "^2.1.1", "tailwind-merge": "^2.6.0" },
      },
    })
    fs.ensureDirSync(path.join(dir, "src", "lib"))
    fs.writeFileSync(
      path.join(dir, "src", "lib", "utils.ts"),
      `import { clsx, type ClassValue } from "clsx"\nimport { twMerge } from "tailwind-merge"\n\nexport function cn(...inputs: ClassValue[]) {\n  return twMerge(clsx(inputs))\n}\n`,
      "utf-8"
    )

    const config = finalizeShadcnConfig(dir)
    assert.equal(config.tsx, false)
    assert.equal(config.rsc, false)
    const saved = fs.readJsonSync(path.join(dir, "components.json"))
    assert.equal(saved.tsx, false)
    assert.equal(saved.rsc, false)

    const utilsPath = path.join(dir, "src", "lib", "utils.js")
    assert.ok(fs.existsSync(utilsPath))
    assert.ok(!fs.existsSync(path.join(dir, "src", "lib", "utils.ts")))

    const utils = fs.readFileSync(utilsPath, "utf-8")
    assert.match(utils, /import \{ clsx \} from "clsx"/)
    assert.match(utils, /export function cn\(\.\.\.inputs\)/)
    assert.doesNotMatch(utils, /ClassValue/)
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig preserves the modern cn re-export from utils.ts", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir)
    fs.ensureDirSync(path.join(dir, "src", "lib"))
    fs.writeFileSync(
      path.join(dir, "src", "lib", "utils.ts"),
      `export { cn } from "cn"\n`,
      "utf-8"
    )

    finalizeShadcnConfig(dir)

    const utils = fs.readFileSync(path.join(dir, "src", "lib", "utils.js"), "utf-8")
    assert.equal(utils, `export { cn } from "cn"\n`)
    assert.ok(!fs.existsSync(path.join(dir, "src", "lib", "utils.ts")))
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig rejects traversal aliases outside src", () => {
  const parent = makeTempProject()
  const dir = path.join(parent, "app")
  try {
    fs.ensureDirSync(dir)
    writeProject(dir, {
      config: {
        ...VALID_CONFIG,
        aliases: { ...VALID_CONFIG.aliases, utils: "@/../../evil" },
      },
    })

    assert.throws(
      () => finalizeShadcnConfig(dir),
      /invalid "aliases\.utils" path/
    )
    assert.ok(!fs.existsSync(path.join(parent, "evil.js")))
    assert.ok(!fs.existsSync(path.join(dir, "src", "lib", "utils.js")))

    writeProject(dir, {
      config: {
        ...VALID_CONFIG,
        aliases: { ...VALID_CONFIG.aliases, utils: "@/lib/.." },
      },
    })
    assert.throws(
      () => finalizeShadcnConfig(dir),
      /invalid "aliases\.utils" path/
    )
    assert.ok(!fs.existsSync(path.join(dir, "src.js")))
  } finally {
    fs.removeSync(parent)
  }
})

test("finalizeShadcnConfig rejects a utils file whose package is not declared", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, { packageJson: { dependencies: {} } })
    fs.ensureDirSync(path.join(dir, "src", "lib"))
    fs.writeFileSync(
      path.join(dir, "src", "lib", "utils.js"),
      `export { cn } from "cn"\n`,
      "utf-8"
    )

    assert.throws(
      () => finalizeShadcnConfig(dir),
      /package\.json is missing cn/
    )
  } finally {
    fs.removeSync(dir)
  }
})

test("finalizeShadcnConfig leaves an existing JavaScript utils file intact", () => {
  const dir = makeTempProject()
  try {
    writeProject(dir, { packageJson: { dependencies: {} } })
    fs.ensureDirSync(path.join(dir, "src", "lib"))
    fs.writeFileSync(
      path.join(dir, "src", "lib", "utils.js"),
      `export const custom = true\n`,
      "utf-8"
    )

    finalizeShadcnConfig(dir)

    assert.equal(
      fs.readFileSync(path.join(dir, "src", "lib", "utils.js"), "utf-8"),
      `export const custom = true\n`
    )
  } finally {
    fs.removeSync(dir)
  }
})
