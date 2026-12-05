import assert from "node:assert/strict"
import test from "node:test"
import {
  getComponentsJsonV3,
  getIndexHtml,
  getJsConfig,
  getPostcssConfigV3,
  getShadcnUtilsJs,
  getTailwindConfigV3,
  getViteConfig,
} from "../src/templates/configs.js"
import { getIndexCss } from "../src/templates/indexCss.js"
import { getAppJsx } from "../src/templates/app.js"

test("jsconfig exposes the @/* alias rooted at the project", () => {
  const config = JSON.parse(getJsConfig())
  assert.deepEqual(config, {
    compilerOptions: {
      baseUrl: ".",
      paths: { "@/*": ["./src/*"] },
    },
  })
})

test("vite config uses the Tailwind v4 plugin and @ alias", () => {
  const config = getViteConfig("v4")
  assert.match(config, /@tailwindcss\/vite/)
  assert.match(config, /plugins: \[react\(\), tailwindcss\(\)\]/)
  assert.match(config, /"@": path\.resolve\(__dirname, "\.\/src"\)/)
})

test("vite config for v3 uses PostCSS, not the v4 plugin", () => {
  const config = getViteConfig("v3")
  assert.match(config, /@vitejs\/plugin-react/)
  assert.doesNotMatch(config, /@tailwindcss\/vite/)
  assert.doesNotMatch(config, /tailwindcss\(\)/)
  assert.match(config, /"@": path\.resolve\(__dirname, "\.\/src"\)/)
})

test("v3 Tailwind config consumes HSL theme tokens and scans JSX", () => {
  const config = getTailwindConfigV3()
  assert.match(config, /darkMode: \["class"\]/)
  assert.match(config, /\.\/src\/\*\*\/\*\.\{js,jsx\}/)
  assert.match(config, /border: "hsl\(var\(--border\)\)"/)
  assert.match(config, /primary: \{/)
  assert.match(config, /tailwindcss-animate/)
  assert.doesNotMatch(config, /oklch/)
})

test("v3 PostCSS config wires Tailwind and Autoprefixer", () => {
  const config = getPostcssConfigV3()
  assert.match(config, /tailwindcss: \{\}/)
  assert.match(config, /autoprefixer: \{\}/)
})

test("v3 components.json is JavaScript-first and points at JS config files", () => {
  const config = JSON.parse(getComponentsJsonV3())
  assert.equal(config.tsx, false)
  assert.equal(config.rsc, false)
  assert.equal(config.style, "new-york")
  assert.equal(config.tailwind.config, "tailwind.config.js")
  assert.equal(config.tailwind.css, "src/index.css")
  assert.equal(config.aliases.utils, "@/lib/utils")
  assert.equal(config.aliases.ui, "@/components/ui")
})

test("v3 cn helper is plain JavaScript using clsx and tailwind-merge", () => {
  const utils = getShadcnUtilsJs()
  assert.match(utils, /import \{ clsx \} from "clsx"/)
  assert.match(utils, /import \{ twMerge \} from "tailwind-merge"/)
  assert.match(utils, /export function cn\(\.\.\.inputs\)/)
  assert.doesNotMatch(utils, /: ClassValue|as const|interface /)
})

test("v4 index.css imports Tailwind; v3 uses HSL layers and dark theme", () => {
  assert.equal(getIndexCss("v4"), '@import "tailwindcss";\n')

  const v3 = getIndexCss("v3")
  assert.match(v3, /@tailwind base;/)
  assert.match(v3, /@tailwind components;/)
  assert.match(v3, /@tailwind utilities;/)
  assert.match(v3, /--background: 0 0% 100%;/)
  assert.match(v3, /\.dark \{/)
  assert.match(v3, /--radius: 0\.5rem;/)
  assert.doesNotMatch(v3, /oklch/)
})

test("index.html sets a project title without escaping hazards", () => {
  const html = getIndexHtml("my-app")
  assert.match(html, /<title>my-app<\/title>/)
  assert.match(html, /src="\/src\/main\.jsx"/)
})

test("App.jsx fallback shows the exact add command", () => {
  const app = getAppJsx({
    hasButton: false,
    addCommand: "npx shadcn@4 add",
  })
  assert.match(app, /npx shadcn@4 add button/)
  assert.doesNotMatch(app, /shadow-xs/)
  assert.doesNotMatch(app, /@\/components\/ui\/button/)
})

test("App.jsx demo imports the added Button and shows multi-component adds", () => {
  const app = getAppJsx({
    hasButton: true,
    addCommand: "npx shadcn@4 add",
  })
  assert.match(app, /import \{ Button \} from "@\/components\/ui\/button"/)
  assert.match(app, /npx shadcn@4 add dialog dropdown-menu input table/)
  assert.doesNotMatch(app, /shadow-xs/)
})

test("App.jsx keeps the v3 command when one is supplied", () => {
  const app = getAppJsx({
    hasButton: false,
    addCommand: "npx shadcn@2.3.0 add",
  })
  assert.match(app, /npx shadcn@2\.3\.0 add button/)
})

test("App.jsx strips the <component> placeholder so JSX stays parseable", () => {
  const fallback = getAppJsx({
    hasButton: false,
    addCommand: "npx shadcn@4 add <component>",
  })
  assert.match(fallback, /npx shadcn@4 add button/)
  assert.doesNotMatch(fallback, /<component>/)

  const demo = getAppJsx({
    hasButton: true,
    addCommand: "npx shadcn@4 add <component>",
  })
  assert.match(demo, /npx shadcn@4 add dialog dropdown-menu input table/)
  assert.doesNotMatch(demo, /<component>/)
})
