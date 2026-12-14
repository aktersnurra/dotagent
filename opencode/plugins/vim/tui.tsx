import { Plugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"

type VimMode = "insert" | "normal"
type PendingOp = null | "d" | "c"

export default Plugin.define({
  id: "dotagent.vim",
  setup(context) {
    const [enabled, setEnabled] = createSignal(true)
    const [mode, setMode] = createSignal<VimMode>("insert")
    const [pendingOp, setPendingOp] = createSignal<PendingOp>(null)

    let popMode: (() => void) | null = null

    const enterNormal = () => {
      if (!enabled() || mode() === "normal") return
      setPendingOp(null)
      setMode("normal")
      popMode = context.keymap.mode.push("vim-normal")
    }

    const enterInsert = () => {
      setPendingOp(null)
      if (mode() === "insert") return
      setMode("insert")
      if (popMode) {
        const release = popMode
        popMode = null
        release()
      }
    }

    const isSessionBusy = (): boolean => {
      const route = context.ui.router.current()
      if (route?.type !== "session" || !route.sessionID) return false
      const status = context.data.session.status(route.sessionID)
      if (!status) return false
      const s = typeof status === "string" ? status : (status as { type?: string }).type
      return s !== undefined && s !== "idle"
    }

    const moveToFirstNonWhitespace = () => {
      context.keymap.dispatch("input.line.home")
      try {
        const renderer = context.renderer as unknown as {
          currentFocusedRenderable?: {
            plainText?: string
            logicalCursor?: { row?: number; col?: number }
          }
        }
        const focused = renderer?.currentFocusedRenderable
        if (typeof focused?.plainText === "string") {
          const row = focused.logicalCursor?.row ?? 0
          const line = focused.plainText.split("\n")[row] ?? ""
          const indent = line.match(/^[ \t]*/)?.[0].length ?? 0
          for (let i = 0; i < indent; i++) {
            context.keymap.dispatch("input.move.right")
          }
        }
      } catch {
        // Fallback: stay at column 0
      }
    }

    const runPendingOr = (op: PendingOp, normalAction: () => void, onD: () => void, onC: () => void) => {
      const current = pendingOp()
      if (current === "d") {
        setPendingOp(null)
        onD()
        return
      }
      if (current === "c") {
        setPendingOp(null)
        onC()
        enterInsert()
        return
      }
      if (op) {
        setPendingOp(op)
        return
      }
      normalAction()
    }

    // Status badge in prompt footer
    const unregisterSlot = context.ui.slot({
      append: "prompt.footer.status",
      render: () => {
        if (!enabled()) return null
        const current = mode()
        const op = pendingOp()
        const label = current === "normal" ? (op ? `NORMAL (${op})` : "NORMAL") : "INSERT"
        const color = current === "normal" ? context.theme.text.base : (context.theme.text.muted ?? context.theme.text.base)
        return (
          <text fg={color}>{` ${label} `}</text>
        )
      },
    })

    // Global layer: Escape enters NORMAL mode when idle; /vim toggles plugin
    context.keymap.layer(() => ({
      mode: "global",
      priority: 50,
      commands: [
        {
          id: "dotagent.vim.toggle",
          title: "Toggle Vim prompt mode",
          group: "Vim",
          palette: true,
          slash: { name: "vim" },
          run: () => {
            const next = !enabled()
            setEnabled(next)
            if (!next) enterInsert()
            context.ui.toast.show({
              message: next ? "Vim prompt mode enabled" : "Vim prompt mode disabled",
              duration: 2000,
            })
          },
        },
        {
          id: "dotagent.vim.enter_normal",
          bind: "escape",
          enabled: () => enabled() && mode() === "insert",
          run: (_input, event) => {
            if (!event) return
            if (isSessionBusy()) return false
            const currentMode = context.keymap.mode.current()
            if (currentMode && currentMode.includes("dialog")) return false
            enterNormal()
          },
        },
      ],
    }))

    // Normal mode layer: motions, operators, edits, and returning to insert mode
    context.keymap.layer(() => ({
      mode: "vim-normal",
      priority: 100,
      commands: [
        {
          id: "dotagent.vim.cancel_op",
          bind: "escape",
          run: () => setPendingOp(null),
        },
        // Return to insert mode
        { id: "dotagent.vim.insert", bind: "i", run: () => enterInsert() },
        {
          id: "dotagent.vim.append",
          bind: "a",
          run: () => {
            context.keymap.dispatch("input.move.right")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.insert_line_start",
          bind: "shift+i",
          run: () => {
            context.keymap.dispatch("input.line.home")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.append_line_end",
          bind: "shift+a",
          run: () => {
            context.keymap.dispatch("input.line.end")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.open_below",
          bind: "o",
          run: () => {
            context.keymap.dispatch("input.line.end")
            context.keymap.dispatch("input.newline")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.open_above",
          bind: "shift+o",
          run: () => {
            context.keymap.dispatch("input.line.home")
            context.keymap.dispatch("input.newline")
            context.keymap.dispatch("input.move.up")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.submit",
          bind: "return",
          run: () => {
            enterInsert()
            context.keymap.dispatch("input.submit")
          },
        },

        // Motions
        {
          id: "dotagent.vim.left",
          bind: "h",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.move.left")
          },
        },
        {
          id: "dotagent.vim.down",
          bind: "j",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.move.down")
          },
        },
        {
          id: "dotagent.vim.up",
          bind: "k",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.move.up")
          },
        },
        {
          id: "dotagent.vim.right",
          bind: "l",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.move.right")
          },
        },
        {
          id: "dotagent.vim.word_forward",
          bind: "w",
          run: () =>
            runPendingOr(
              null,
              () => context.keymap.dispatch("input.word.forward"),
              () => context.keymap.dispatch("input.delete.word.forward"),
              () => context.keymap.dispatch("input.delete.word.forward"),
            ),
        },
        {
          id: "dotagent.vim.word_end",
          bind: "e",
          run: () =>
            runPendingOr(
              null,
              () => context.keymap.dispatch("input.word.forward"),
              () => context.keymap.dispatch("input.delete.word.forward"),
              () => context.keymap.dispatch("input.delete.word.forward"),
            ),
        },
        {
          id: "dotagent.vim.word_backward",
          bind: "b",
          run: () =>
            runPendingOr(
              null,
              () => context.keymap.dispatch("input.word.backward"),
              () => context.keymap.dispatch("input.delete.word.backward"),
              () => context.keymap.dispatch("input.delete.word.backward"),
            ),
        },
        {
          id: "dotagent.vim.line_home",
          bind: "0",
          run: () =>
            runPendingOr(
              null,
              () => context.keymap.dispatch("input.line.home"),
              () => context.keymap.dispatch("input.delete.to.line.start"),
              () => context.keymap.dispatch("input.delete.to.line.start"),
            ),
        },
        {
          id: "dotagent.vim.line_home_caret",
          bind: "^",
          run: () =>
            runPendingOr(
              null,
              () => moveToFirstNonWhitespace(),
              () => context.keymap.dispatch("input.delete.to.line.start"),
              () => context.keymap.dispatch("input.delete.to.line.start"),
            ),
        },
        {
          id: "dotagent.vim.line_home_shift_caret",
          bind: "shift+^",
          run: () =>
            runPendingOr(
              null,
              () => moveToFirstNonWhitespace(),
              () => context.keymap.dispatch("input.delete.to.line.start"),
              () => context.keymap.dispatch("input.delete.to.line.start"),
            ),
        },
        {
          id: "dotagent.vim.line_home_shift_6",
          bind: "shift+6",
          run: () =>
            runPendingOr(
              null,
              () => moveToFirstNonWhitespace(),
              () => context.keymap.dispatch("input.delete.to.line.start"),
              () => context.keymap.dispatch("input.delete.to.line.start"),
            ),
        },
        {
          id: "dotagent.vim.line_end",
          bind: "$",
          run: () =>
            runPendingOr(
              null,
              () => context.keymap.dispatch("input.line.end"),
              () => context.keymap.dispatch("input.delete.to.line.end"),
              () => context.keymap.dispatch("input.delete.to.line.end"),
            ),
        },
        {
          id: "dotagent.vim.line_end_shift_dollar",
          bind: "shift+$",
          run: () =>
            runPendingOr(
              null,
              () => context.keymap.dispatch("input.line.end"),
              () => context.keymap.dispatch("input.delete.to.line.end"),
              () => context.keymap.dispatch("input.delete.to.line.end"),
            ),
        },
        {
          id: "dotagent.vim.line_end_shift_4",
          bind: "shift+4",
          run: () =>
            runPendingOr(
              null,
              () => context.keymap.dispatch("input.line.end"),
              () => context.keymap.dispatch("input.delete.to.line.end"),
              () => context.keymap.dispatch("input.delete.to.line.end"),
            ),
        },

        // Operators & edits
        {
          id: "dotagent.vim.op_delete",
          bind: "d",
          run: () =>
            runPendingOr(
              "d",
              () => {},
              () => context.keymap.dispatch("input.delete.line"),
              () => {},
            ),
        },
        {
          id: "dotagent.vim.op_change",
          bind: "c",
          run: () =>
            runPendingOr(
              "c",
              () => {},
              () => {},
              () => context.keymap.dispatch("input.delete.line"),
            ),
        },
        {
          id: "dotagent.vim.delete_char",
          bind: "x",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.delete")
          },
        },
        {
          id: "dotagent.vim.backspace_char",
          bind: "shift+x",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.backspace")
          },
        },
        {
          id: "dotagent.vim.delete_to_end",
          bind: "shift+d",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.delete.to.line.end")
          },
        },
        {
          id: "dotagent.vim.change_to_end",
          bind: "shift+c",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.delete.to.line.end")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.substitute_char",
          bind: "s",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.delete")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.substitute_line",
          bind: "shift+s",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.delete.line")
            enterInsert()
          },
        },
        {
          id: "dotagent.vim.undo",
          bind: "u",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.undo")
          },
        },
        {
          id: "dotagent.vim.redo",
          bind: "ctrl+r",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("input.redo")
          },
        },
        {
          id: "dotagent.vim.paste",
          bind: "p",
          run: () => {
            setPendingOp(null)
            context.keymap.dispatch("prompt.paste")
          },
        },
      ],
    }))

    context.ui.toast.show({ message: "Vim prompt mode loaded", duration: 2000 })

    return () => {
      enterInsert()
      unregisterSlot()
    }
  },
})
