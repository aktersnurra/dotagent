import { Context, Data, Effect, Layer } from "effect"

export class AskFailed extends Data.TaggedError("AskFailed")<{
  readonly code: string
  readonly message: string
  readonly partial: string | undefined
}> {}

const toAskFailed = (e: unknown) => {
  const err = e as { code?: string; message?: string; text?: string }
  return new AskFailed({ code: err.code ?? "unknown", message: err.message ?? String(e), partial: err.text })
}

/** How far an answer has got: its words so far, or else what the answerer is looking at. */
export interface Progress { readonly text: string; readonly activity: string }
export const nothingYet: Progress = { text: "", activity: "" }

/** One event of the answer stream, as the local server sends it. */
export type AskEvent =
  | { readonly type: "delta"; readonly text: string }
  | { readonly type: "status"; readonly text: string }
  | { readonly type: "done" }
  | { readonly type: "error"; readonly code: string; readonly message: string }

/** Words said before a tool use are the answerer thinking aloud, so a tool use starts the answer over. */
export const fold = (p: Progress, ev: AskEvent): Progress =>
  ev.type === "delta" ? { ...p, text: p.text + ev.text }
  : ev.type === "status" ? { text: "", activity: ev.text }
  : p

export class Asker extends Context.Service<Asker, {
  ask(prompt: string, onProgress: (p: Progress) => void): Effect.Effect<string, AskFailed>
}>()("storyline/Asker") {
  static readonly artifact = Layer.succeed(
    Asker,
    Asker.of({
      ask: (prompt, onProgress) =>
        Effect.tryPromise({
          try: async (signal) => {
            const sample = await window.claude?.use("sample")
            if (!sample) throw { code: "unavailable", message: "Claude is not available in this view." }
            const { text } = await sample(prompt, {
              signal,
              cache: false,
              modelTier: "quick",
              onText: ({ text }) => onProgress({ text, activity: "" }),
            })
            return text
          },
          catch: toAskFailed,
        }),
    }),
  )

  static readonly local = Layer.succeed(
    Asker,
    Asker.of({
      ask: (prompt, onProgress) =>
        Effect.tryPromise({
          try: async (signal) => {
            const res = await fetch("/ask", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ prompt }),
              signal,
            })
            if (!res.ok || !res.body) throw { code: "upstream_error", message: `Server answered ${res.status}.` }
            const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
            let pending = ""
            let progress = nothingYet
            for (;;) {
              const { done, value } = await reader.read()
              if (done) break
              pending += value
              const lines = pending.split("\n")
              pending = lines.pop() ?? ""
              for (const line of lines) {
                if (line === "") continue
                const ev = JSON.parse(line) as AskEvent
                if (ev.type === "error") throw { code: ev.code, message: ev.message, text: progress.text }
                progress = fold(progress, ev)
                onProgress(progress)
              }
            }
            if (progress.text === "") throw { code: "empty_completion", message: "No answer came back." }
            return progress.text
          },
          catch: toAskFailed,
        }),
    }),
  )
}
