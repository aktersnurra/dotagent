import { test } from "node:test"
import assert from "node:assert/strict"
import { fold, nothingYet } from "../src/asker.ts"

const run = (events) => events.reduce(fold, nothingYet)

test("answer text builds up from deltas", () => {
  assert.deepEqual(run([{ type: "delta", text: "It " }, { type: "delta", text: "loads." }]), { text: "It loads.", activity: "" })
})

test("a tool use shows what is being read and drops the words said before it", () => {
  assert.deepEqual(run([{ type: "delta", text: "Let me look." }, { type: "status", text: "Reading src/a.ts" }]), { text: "", activity: "Reading src/a.ts" })
})

test("the answer after the last tool use is what is kept", () => {
  const p = run([
    { type: "delta", text: "Let me look." },
    { type: "status", text: "Reading src/a.ts" },
    { type: "status", text: "Searching for x" },
    { type: "delta", text: "It loads." },
  ])
  assert.equal(p.text, "It loads.")
})
