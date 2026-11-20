import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const viewer = join(dirname(fileURLToPath(import.meta.url)), "..")

// Starts the server and resolves with the address it prints, or rejects if it exits first.
const start = (t, args = [], env = process.env) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["server.mjs", ...args], { cwd: viewer, env, stdio: ["ignore", "pipe", "pipe"] })
    t.after(() => child.kill())
    let out = ""
    child.stdout.on("data", (d) => {
      out += d
      const m = /storyline viewer: (http:\/\/127\.0\.0\.1:\d+)/.exec(out)
      if (m) resolve(m[1])
    })
    child.on("exit", (code) => reject(new Error(`server exited with ${code} before printing an address`)))
  })

test("two servers started without --port both come up, each on its own address", async (t) => {
  const [a, b] = await Promise.all([start(t), start(t)])
  assert.notEqual(a, b)
  for (const address of [a, b]) {
    const res = await fetch(address + "/")
    assert.equal(res.status, 200)
  }
})

test("--port is honoured", async (t) => {
  const probe = await start(t)
  const free = Number(new URL(probe).port) + 1000
  assert.equal(await start(t, ["--port", String(free)]), `http://127.0.0.1:${free}`)
})

test("comments are written next to the story and served back after a restart", async (t) => {
  const { mkdtempSync, copyFileSync, readFileSync, rmSync } = await import("node:fs")
  const { tmpdir } = await import("node:os")
  const dir = mkdtempSync(join(tmpdir(), "storyline-"))
  t.after(() => rmSync(dir, { recursive: true }))
  const story = join(dir, "story.json")
  copyFileSync(join(viewer, "fixtures", "pr-a1b35ba.story.json"), story)
  const saved = [{ id: "c1", blockId: "b", quote: "", text: "why?", answer: "because" }]

  const first = await start(t, ["--story", story])
  assert.deepEqual(await (await fetch(first + "/comments.json")).json(), [])
  const put = await fetch(first + "/comments.json", { method: "PUT", body: JSON.stringify(saved) })
  assert.equal(put.status, 204)
  assert.deepEqual(JSON.parse(readFileSync(join(dir, "story.comments.json"), "utf8")), saved)

  const second = await start(t, ["--story", story])
  assert.deepEqual(await (await fetch(second + "/comments.json")).json(), saved)

  const bad = await fetch(first + "/comments.json", { method: "PUT", body: "{\"not\":\"a list\"}" })
  assert.equal(bad.status, 400)
})

// A stand-in for the claude CLI: records how it was started, then prints a scripted stream.
const fakeClaude = async (t) => {
  const { mkdtempSync, writeFileSync, chmodSync, rmSync, mkdirSync, readFileSync, realpathSync } = await import("node:fs")
  const { tmpdir } = await import("node:os")
  const dir = mkdtempSync(join(tmpdir(), "storyline-fake-"))
  t.after(() => rmSync(dir, { recursive: true }))
  const bin = join(dir, "bin")
  mkdirSync(bin)
  const log = join(dir, "started.json")
  writeFileSync(join(bin, "claude"), `#!${process.execPath}
const { writeFileSync, realpathSync } = require("node:fs")
const cwd = realpathSync(process.cwd())
let prompt = ""
process.stdin.on("data", (d) => { prompt += d })
process.stdin.on("end", () => {
  writeFileSync(${JSON.stringify(log)}, JSON.stringify({ argv: process.argv.slice(2), cwd, prompt }))
  const say = (o) => process.stdout.write(JSON.stringify(o) + "\\n")
  const delta = (text) => say({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text } } })
  delta("Let me look.")
  say({ type: "assistant", message: { content: [{ type: "text", text: "Let me look." }, { type: "tool_use", name: "Read", input: { file_path: cwd + "/src/a.ts" } }] } })
  say({ type: "assistant", message: { content: [{ type: "tool_use", name: "Grep", input: { pattern: "loadStory" } }] } })
  say({ type: "assistant", message: { content: [{ type: "tool_use", name: "Glob", input: { pattern: "**/*.ts" } }] } })
  delta("It loads ")
  delta("the story.")
})
`)
  chmodSync(join(bin, "claude"), 0o755)
  const repo = join(dir, "repo")
  mkdirSync(repo)
  return {
    repo: realpathSync(repo),
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    started: () => JSON.parse(readFileSync(log, "utf8")),
  }
}

const askEvents = async (address, prompt) => {
  const res = await fetch(address + "/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt }) })
  return (await res.text()).split("\n").filter((l) => l !== "").map((l) => JSON.parse(l))
}

const fixture = join(viewer, "fixtures", "dotagent-install.story.json")

test("with --repo, questions are answered inside the repo with read-only tools and Sonnet", async (t) => {
  const fake = await fakeClaude(t)
  const address = await start(t, ["--story", fixture, "--repo", fake.repo], fake.env)
  await askEvents(address, "What does it do?")
  const { argv, cwd, prompt } = fake.started()
  assert.equal(cwd, fake.repo)
  assert.equal(prompt, "What does it do?")
  assert.equal(argv[argv.indexOf("--tools") + 1], "Read,Grep,Glob")
  assert.equal(argv[argv.indexOf("--model") + 1], "sonnet")
  assert.ok(argv.includes("--strict-mcp-config"))
  // The answerer is told which commit the story describes, since the files may have moved on.
  assert.match(argv[argv.indexOf("--append-system-prompt") + 1], /ba11c48/)
})

test("without --repo, questions are answered from the prompt alone, with no tools", async (t) => {
  const fake = await fakeClaude(t)
  const address = await start(t, ["--story", fixture], fake.env)
  await askEvents(address, "What does it do?")
  const { argv } = fake.started()
  assert.equal(argv[argv.indexOf("--tools") + 1], "")
  assert.ok(!argv.includes("--append-system-prompt"))
})

test("tool use reaches the page as status lines between the text", async (t) => {
  const fake = await fakeClaude(t)
  const address = await start(t, ["--story", fixture, "--repo", fake.repo], fake.env)
  assert.deepEqual(await askEvents(address, "What does it do?"), [
    { type: "delta", text: "Let me look." },
    { type: "status", text: "Reading src/a.ts" },
    { type: "status", text: "Searching for loadStory" },
    { type: "status", text: "Finding **/*.ts" },
    { type: "delta", text: "It loads " },
    { type: "delta", text: "the story." },
    { type: "done" },
  ])
})

test("--repo must be a directory", async (t) => {
  await assert.rejects(start(t, ["--story", fixture, "--repo", join(viewer, "no-such-dir")]), /exited/)
})
