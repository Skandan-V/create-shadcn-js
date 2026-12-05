import assert from "node:assert/strict"
import test from "node:test"
import {
  REACT_V3_DEPS,
  SHADCN_V3_RUNTIME_DEPS,
  TAILWIND_V3_DEPS,
  TAILWIND_V4_DEPS,
} from "../src/scaffold.js"

test("Tailwind v4 uses the v4 plugin stack", () => {
  assert.ok(TAILWIND_V4_DEPS.includes("tailwindcss@4"))
  assert.ok(TAILWIND_V4_DEPS.includes("@tailwindcss/vite@4"))
})

test("Tailwind v3 pins stay on the v3-compatible toolchain", () => {
  assert.ok(TAILWIND_V3_DEPS.includes("tailwindcss@3.4.17"))
  assert.ok(!TAILWIND_V3_DEPS.includes("tailwindcss@4"))

  // tailwind-merge v3 targets Tailwind v4; the v3 line is v2.6.0.
  assert.ok(SHADCN_V3_RUNTIME_DEPS.includes("tailwind-merge@2.6.0"))
  assert.ok(!SHADCN_V3_RUNTIME_DEPS.includes("tailwind-merge@3"))

  assert.ok(REACT_V3_DEPS.includes("react@18.3.1"))
  assert.ok(REACT_V3_DEPS.includes("react-dom@18.3.1"))
})
