import assert from "node:assert/strict"
import test from "node:test"
import { createProgram } from "../src/index.js"

function parseArgs(argv) {
  const program = createProgram()
  program.exitOverride()
  program.parse(argv, { from: "user" })
  return program.opts()
}

test("Commander leaves Tailwind undefined so the interactive prompt can ask", () => {
  const opts = parseArgs(["my-app"])
  assert.equal(opts.tailwind, undefined)
})

test("Commander parses an explicit Tailwind version", () => {
  const opts = parseArgs(["my-app", "-t", "v3"])
  assert.equal(opts.tailwind, "v3")
})
