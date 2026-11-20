import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { Effect } from "effect"
import { promptFor } from "../src/prompt.ts"
import { loadStory } from "../src/story.ts"

const story = await Effect.runPromise(loadStory(JSON.parse(readFileSync(new URL("../fixtures/dotagent-install.story.json", import.meta.url), "utf8"))))
const entry = story.blocks.find((b) => b.id === "entry")

test("the prompt lists every section of the story by id, so the answer can cite them", () => {
  const p = promptFor(story, entry, "Why?", "")
  for (const b of story.blocks) assert.ok(p.includes(`[[${b.id}]]`), b.id)
  assert.match(p, /\[\[id\]\]/)
})

test("the prompt carries the question, the passage and the earlier turns", () => {
  const p = promptFor(story, entry, "Why?", "the install script", [{ q: "What?", a: "It installs." }])
  assert.match(p, /Question: Why\?$/)
  assert.match(p, /"the install script"/)
  assert.match(p, /Reader: What\?\nYou: It installs\./)
})
