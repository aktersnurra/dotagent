/** A piece of an answer: plain text, or a citation of a section of the story. */
export type Piece = { readonly _tag: "Text"; readonly text: string } | { readonly _tag: "Cite"; readonly id: string }

const CITE = /\[\[([^\[\]\s]+)\]\]/g

/** An answer cut into text and `[[id]]` citations. A citation of an id the story lacks stays as text. */
export const splitCitations = (answer: string, known: (id: string) => boolean): ReadonlyArray<Piece> => {
  const pieces: Piece[] = []
  let text = ""
  let from = 0
  for (const m of answer.matchAll(CITE)) {
    const id = m[1]!
    if (!known(id)) continue
    text += answer.slice(from, m.index)
    if (text !== "") pieces.push({ _tag: "Text", text })
    pieces.push({ _tag: "Cite", id })
    text = ""
    from = m.index + m[0].length
  }
  text += answer.slice(from)
  if (text !== "") pieces.push({ _tag: "Text", text })
  return pieces
}

/** The sections an answer cites, once each, in the order first cited. */
export const citedIds = (answer: string, known: (id: string) => boolean): ReadonlyArray<string> => [
  ...new Set(splitCitations(answer, known).flatMap((p) => (p._tag === "Cite" ? [p.id] : []))),
]
