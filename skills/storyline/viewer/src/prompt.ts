import type { Block, Story } from "./story.ts"

export const anchorText = (b: Block) => b.anchors.map((a) => `${a.path}:${a.startLine}-${a.endLine}`).join(", ")

/** Every section of the story by id, so an answer can point the reader to the ones it involves. */
const sections = (story: Story) =>
  story.blocks.map((b) => `${"  ".repeat(b.level)}- [[${b.id}]] ${b.label}: ${b.title}`).join("\n")

export const promptFor = (story: Story, b: Block, question: string, quote: string, earlier: ReadonlyArray<{ readonly q: string; readonly a: string }> = []) =>
  `You are helping a reader understand code. Answer in at most 4 sentences. ` +
  `When the answer involves a section of the story, cite it as [[id]] with an id from the list below; cite no other ids.\n\n` +
  `Sections of the story "${story.title}":\n${sections(story)}\n\n` +
  `Block: ${b.title}\nAnchors (at the pinned revision): ${anchorText(b) || "none"}\n` +
  `Story note: ${b.summary}\n` +
  (b._tag === "CodeRef" ? `\nCode:\n${b.code}\n` : "") +
  (b._tag === "Diff" ? `\nWhy it is read here: ${b.reason}\nChange:\n${b.hunks.map((h) => `${h.path}\n${h.patch}`).join("\n\n")}\n` : "") +
  (quote === "" ? "" : `\nThe reader pointed at this passage: "${quote}"\n`) +
  (earlier.length === 0 ? "" : `\nEarlier in this conversation:\n${earlier.map((t) => `Reader: ${t.q}\nYou: ${t.a}`).join("\n")}\n`) +
  `\nQuestion: ${question}`
