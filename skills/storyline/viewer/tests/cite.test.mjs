import { test } from "node:test"
import assert from "node:assert/strict"
import { citedIds, splitCitations } from "../src/cite.ts"

const known = (id) => ["entry", "pi", "skills"].includes(id)

test("a citation of a section in the story becomes a link to it", () => {
  assert.deepEqual(splitCitations("Install starts in [[entry]], then [[pi]].", known), [
    { _tag: "Text", text: "Install starts in " },
    { _tag: "Cite", id: "entry" },
    { _tag: "Text", text: ", then " },
    { _tag: "Cite", id: "pi" },
    { _tag: "Text", text: "." },
  ])
})

test("a citation of an id the story does not have stays as text", () => {
  assert.deepEqual(splitCitations("See [[nope]].", known), [{ _tag: "Text", text: "See [[nope]]." }])
})

test("a citation still being streamed stays as text until it closes", () => {
  assert.deepEqual(splitCitations("See [[ent", known), [{ _tag: "Text", text: "See [[ent" }])
})

test("text without citations is one piece, and empty text is none", () => {
  assert.deepEqual(splitCitations("plain", known), [{ _tag: "Text", text: "plain" }])
  assert.deepEqual(splitCitations("", known), [])
})

test("the cited sections are listed once each, in the order first cited", () => {
  assert.deepEqual(citedIds("[[pi]] and [[entry]], [[pi]] again, [[nope]]", known), ["pi", "entry"])
})
