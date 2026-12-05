import assert from "node:assert/strict"
import path from "node:path"
import test from "node:test"
import { assertSafeScaffoldTarget } from "../src/scaffold.js"

test("scaffolding refuses to empty the current working directory", () => {
  const cwd = process.cwd()
  assert.throws(
    () => assertSafeScaffoldTarget(cwd, cwd),
    /Refusing to scaffold into/
  )
})

test("scaffolding refuses a filesystem root", () => {
  const cwd = process.cwd()
  assert.throws(
    () => assertSafeScaffoldTarget(path.parse(cwd).root, cwd),
    /Refusing to scaffold into/
  )
})

test("scaffolding allows a project subdirectory", () => {
  const cwd = process.cwd()
  assert.doesNotThrow(() => assertSafeScaffoldTarget(path.join(cwd, "app"), cwd))
})
