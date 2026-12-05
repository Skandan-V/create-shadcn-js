import assert from "node:assert/strict"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import fs from "fs-extra"
import { runInteractivePrompts } from "../src/prompts.js"

test("invalid supplied project names are rejected before prompting", async () => {
  await assert.rejects(
    runInteractivePrompts({ name: "../evil" }),
    /Invalid project name/
  )
})

test("--yes refuses a non-empty target directory and preserves its files", async () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "csj-prompts-test-"))
  const target = path.join(workDir, "occupied")
  const originalCwd = process.cwd()

  try {
    fs.ensureDirSync(target)
    fs.writeFileSync(path.join(target, "sentinel.txt"), "keep me", "utf-8")
    process.chdir(workDir)

    await assert.rejects(
      runInteractivePrompts({ name: "occupied", yes: true }),
      /Target directory "occupied" is not empty/
    )

    assert.equal(
      fs.readFileSync(path.join(target, "sentinel.txt"), "utf-8"),
      "keep me"
    )
  } finally {
    process.chdir(originalCwd)
    fs.removeSync(workDir)
  }
})
