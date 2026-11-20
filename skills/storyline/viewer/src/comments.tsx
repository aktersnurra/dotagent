import { useEffect, useRef } from "preact/hooks"
import { Match } from "effect"
import { reasonFor } from "./body.tsx"
import { citedIds, splitCitations } from "./cite.ts"
import { Comment } from "./comment.ts"
import { Icon, type IconName } from "./icons.tsx"

const Act = (p: { icon: IconName; label: string; onClick?: () => void }) => (
  <button type="button" class="act" aria-label={p.label} title={p.label} onClick={p.onClick}><Icon name={p.icon} /></button>
)

/** Where the next question is typed: one box, with the send button inside it. */
const Composer = (p: { c: Extract<Comment, { _tag: "Draft" }>; first: boolean; onChange: (t: string) => void; onAsk: () => void; onClose: () => void }) => {
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [p.c.id])
  // The box grows with the question.
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }, [p.c.text])
  const ready = p.c.text.trim() !== ""
  return (
    <form class="composer" onSubmit={(ev) => { ev.preventDefault(); if (ready) p.onAsk() }}>
      <textarea ref={box} rows={1} aria-label={p.first ? "Question" : "Reply"} placeholder={p.first ? "Ask about this" : "Reply"} value={p.c.text}
        onInput={(ev) => p.onChange(ev.currentTarget.value)}
        onKeyDown={(ev) => {
          if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); if (ready) p.onAsk() }
          else if (ev.key === "Escape") { ev.stopPropagation(); p.onClose() }
        }} />
      <button type="submit" class="send" aria-label="Send" title="Send (Enter)" disabled={!ready}><Icon name="arrowUpward" /></button>
    </form>
  )
}

/** What an answer's citations need: a section's label, a way to go there, and (with a map) to show them on it. */
export interface Cites {
  readonly label: (id: string) => string | undefined
  readonly go: (id: string) => void
  readonly showOnMap: ((ids: ReadonlyArray<string>) => void) | undefined
}

/** An answer, with each `[[id]]` it cites shown as a link to that section. */
const Answer = (p: { text: string; streaming: boolean; cites: Cites }) => {
  const known = (id: string) => p.cites.label(id) !== undefined
  return (
    <p class={p.streaming ? "a streaming" : "a"} aria-busy={p.streaming}>
      {splitCitations(p.text, known).map((piece, i) =>
        piece._tag === "Text" ? piece.text
        : <button key={i} type="button" class="cite" title="Go to this section" onClick={() => p.cites.go(piece.id)}>{p.cites.label(piece.id)}</button>,
      )}
    </p>
  )
}

const ShowOnMap = (p: { text: string; cites: Cites }) => {
  const show = p.cites.showOnMap
  const ids = citedIds(p.text, (id) => p.cites.label(id) !== undefined)
  if (show === undefined || ids.length === 0) return null
  return (
    <button type="button" class="show-map" onClick={() => show(ids)}>
      <Icon name="accountTree" />Show on the map
    </button>
  )
}

export interface ThreadProps {
  readonly quote: string
  /** The questions about one passage, oldest first. At most the last one is still a draft. */
  readonly turns: ReadonlyArray<Comment>
  readonly cites: Cites
  readonly onChange: (c: Comment, text: string) => void
  readonly onAsk: (c: Comment) => void
  readonly onClose: () => void
  readonly onRemove: () => void
}

/** One conversation about one passage: the passage, each question with its answer, and a box for the next one. */
export const Thread = (p: ThreadProps) => {
  const asked = p.turns.filter((c) => c._tag !== "Draft")
  const draft = p.turns.find((c) => c._tag === "Draft")
  const list = useRef<HTMLDivElement>(null)
  const last = asked.at(-1)
  const tail = last?._tag === "Pending" ? last.partial + last.activity : last?._tag === "Answered" ? last.answer : ""
  // Keep the newest words in view inside the thread only. The page itself must stay where the reader put it.
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight }, [asked.length, tail])
  return (
    <div class="thread" role="dialog" aria-label="Questions about this passage">
      <div class="thread-head">
        {p.quote === "" ? <span /> : <blockquote class="quote">{p.quote}</blockquote>}
        {asked.length > 0 && <Act icon="delete" label="Delete this thread" onClick={p.onRemove} />}
        <Act icon="close" label="Close (Esc)" onClick={p.onClose} />
      </div>
      {asked.length > 0 && (
        <div class="turns" ref={list}>
          {asked.map((c) => (
            <div key={c.id} class="turn">
              <p class="q">{c.text}</p>
              {Match.value(c).pipe(
                Match.tagsExhaustive({
                  Pending: (d) => d.partial === "" && d.activity !== ""
                    ? <p class="a activity" aria-busy="true" aria-live="polite">{d.activity}</p>
                    : <Answer text={d.partial} streaming cites={p.cites} />,
                  Answered: (d) => <><Answer text={d.answer} streaming={false} cites={p.cites} /><ShowOnMap text={d.answer} cites={p.cites} /></>,
                  Failed: (d) => (
                    <p class="a error">{reasonFor(d.error)}<Act icon="refresh" label="Try again" onClick={() => p.onAsk(d)} /></p>
                  ),
                }),
              )}
            </div>
          ))}
        </div>
      )}
      {draft?._tag === "Draft" && (
        <Composer c={draft} first={asked.length === 0} onChange={(t) => p.onChange(draft, t)} onAsk={() => p.onAsk(draft)} onClose={p.onClose} />
      )}
    </div>
  )
}
