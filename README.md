# .agent

This repository holds personal configuration for the Claude Code, OpenCode, and Pi coding
harnesses. The install scripts symlink the shared guidance, settings, and skills into the
config directory of each harness.

## Structure

```
dotagent/
├── AGENTS.md          # Shared agent operating instructions
├── claude.settings.json # Claude Code settings
├── pi.settings.json   # Pi provider, model, thinking, and theme defaults
├── install            # Install Claude Code, OpenCode, Herdr, tuicr, and Pi
├── install-claude     # Claude Code: symlinks + plugin install
├── install-opencode   # OpenCode: AGENTS.md, skill, and command symlinks
├── install-herdr      # Herdr: config.toml, scripts, and plugin symlinks
├── install-tuicr      # tuicr: config.toml + theme symlinks
├── install-pi         # Pi: symlinks, packages, and theme
├── herdr/
│   ├── config.toml           # Herdr config (theme, keybindings, worktree-like jj flow)
│   ├── agent-picker.sh       # prefix+a: fuzzy-pick any agent, ranked by attention
│   ├── new-jj-workspace.sh   # prefix+shift+g: new jj workspace as a herdr workspace
│   ├── open-workspace.sh     # prefix+o: fuzzy-pick a repo/workspace to open
│   ├── review-pane.sh        # prefix+d: review the diff in tuicr, in a split pane
│   ├── tuicr-file-pane.sh    # prefix+f: pick a workspace and file to review
│   ├── tuicr-stack-pane.sh   # prefix+s: pick a workspace and review its stack
│   ├── workspace-picker.sh   # Shared repo/jj-workspace fzf picker
│   └── plugins/
│       └── next-agent/       # prefix+u: jump to the agent that needs attention
├── tuicr/
│   ├── config.toml           # tuicr config (diff view, vim comments, comment types)
│   └── themes/
│       └── no-clown-fiesta.toml  # palette ported from no-clown-fiesta.nvim
└── skills/
    ├── advreview/          # Adversarial review of a PR or revision, report only
    ├── bonsai/             # Bleeding-edge Jane Street Bonsai web apps, state, effects, testing
    ├── system-design/      # Explicit, evolvable domain-core design
    ├── dispatch/           # Run handoffs as parallel Claude sessions in herdr tabs
    ├── elixir/             # Elixir/BEAM, OTP, Phoenix, Ecto, Nx conventions
    ├── explain/            # Detailed explanations, walkthroughs, and durable docs
    ├── first-principles/   # Question assumptions, evaluate designs from scratch
    ├── grill-me/           # /grill-me slash command wrapper for grilling
    ├── grilling/           # Relentless interview to stress-test a plan or design
    ├── hegel/              # Property-based testing with Hegel (Rust, Go, C++, TypeScript, OCaml)
    ├── jj/                 # Jujutsu VCS idioms and workflows
    ├── looter/             # Research and compare live marketplace purchases
    ├── ocaml/              # OCaml idioms, Eio, dune, testing conventions
    ├── o11y/               # Logs, metrics, traces, and telemetry conventions
    ├── socratic-tutor/     # Socratic tutoring to mastery (vendored from janestreet/agent_skills)
    ├── split/              # Break a change into a reviewable jj stack
    ├── tiger-style/        # Tiger Style naming and API design conventions
    ├── trim/               # Make the current diff smaller without changing behavior
    ├── transcribing-youtube-videos/ # Answer questions from YouTube video audio/captions
    ├── tuicr/               # Launch tuicr for review, read comments back (vendored)
    ├── type-driven/        # Type-driven design and railway-oriented programming
    ├── component-ui/       # Reuse existing components to build UI (Phoenix, Bonsai)
    ├── ui-design/          # First-principles UI design reasoning
    ├── visual-design/      # Visual craft: spacing, type, color schemes, motion, imagery
    ├── wiki/               # Distill sources into a queryable personal wiki
    └── writing-docs/       # Rewrite prose into plain Simplified Technical English
```

## Install

```sh
./install            # Claude Code, OpenCode, and default Pi profile
./install --pi-dir ~/.pi/work
./install --pi-dir ~/.pi/work --provider github-copilot
./install-claude     # Claude Code only
./install-opencode   # OpenCode only
./install-herdr      # Herdr only
./install-tuicr      # tuicr only
./install-pi         # Pi only
./install-pi --dir ~/.pi/work
./install-pi --dir ~/.pi/work --provider github-copilot
```

## Pi execution and network guard

`install-pi` installs the optional [execution and network guard](pi/extensions/pi-exec-guard/README.md).
The guard stays off until you set `PI_EXEC_GUARD=1` before Pi loads it. The guard also
needs `OPENROUTER_API_KEY`.

Local rules and Jev 1.13 check each covered execution, web, or MCP call. A risky or
uncertain call needs your approval for that one call. If the classifier fails, the guard
blocks the call. The guard sends each command that goes to the classifier, with its
arguments, to OpenRouter/TypeSafe.

The guard is a best-effort guardrail. It is not a sandbox or a firewall. Read the linked
README for its privacy and coverage limits.

## Herdr keybindings

The prefix is `ctrl+a`, the same as in tmux. This config adds these bindings to the defaults:

| Key              | Does                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| `prefix+a`       | Fuzzy-pick any agent, ranked by attention then most-recent activity    |
| `prefix+u`       | Jump to the agent that needs attention (blocked, then done, then idle) |
| `prefix+o`       | Fuzzy-pick a repo or jj workspace and open it as a workspace           |
| `prefix+d`       | Review in a tuicr split pane: working copy or last non-empty commit    |
| `prefix+f`       | Fuzzy-pick a repo/jj workspace, then a tracked file to review in tuicr |
| `prefix+s`       | Fuzzy-pick a repo/jj workspace, then review its `master`/`main` stack  |
| `prefix+g`       | lazyjj popup (explains when outside a jj repo)                         |
| `prefix+shift+g` | New jj workspace in `<repo>.workspaces/<feature>`                      |

If the working copy has changes, `prefix+d` reviews the working copy. Under jj, the
working copy is usually empty. In that case, `prefix+d` reviews the last non-empty commit
instead.

`prefix+s` uses `master` as the stack base of the selected workspace. If `master` does
not exist, `prefix+s` uses `main`.

## Parallel workers with dispatch

`/dispatch <plan>` turns the current Claude session into an orchestrator. It works only in
Claude Code inside herdr.

1. The orchestrator writes one handoff per task to `.docs/handoffs/<name>.md` and waits
   for your approval.
2. Each worker is a Claude session in its own herdr tab. Its jj workspace is
   `<repo>.workspaces/<name>`, and it starts from `@-`.
3. When a worker finishes, you review its changes. Press `prefix+d` in its tab to open
   tuicr.
4. If you approve, `land` puts the change directly under `@`. If you reject, `drop`
   abandons it. Both delete the workspace, including files that jj ignores.

If a landing conflicts, `land` keeps the workspace. Resolve the conflicts and run `land`
again, or run `drop` to back the landing out.

The repo must ignore `.docs/`. Set `DISPATCH_BASE` to start workers from another
revision, or `DISPATCH_ARGS` to replace the default `--model opus --permission-mode auto`
flags.

## Harness config locations

| Harness     | Context file                   | Skills                       | Settings                            |
| ----------- | ------------------------------ | ---------------------------- | ----------------------------------- |
| Claude Code | `~/.claude/CLAUDE.md`          | `~/.claude/skills/`          | `~/.claude/settings.json`           |
| OpenCode    | `~/.config/opencode/AGENTS.md` | `~/.config/opencode/skills/` | `~/.config/opencode/opencode.jsonc` |
| Pi          | `<pi-dir>/AGENTS.md`           | `<pi-dir>/skills/`           | `<pi-dir>/settings.json`            |

## Plugins (Claude Code)

| Plugin            | Purpose                                                                      |
| ----------------- | ---------------------------------------------------------------------------- |
| `frontend-design` | Production-grade UI component generation                                     |
| `hegel-skill`     | Property-based testing with Hegel (also vendored in `skills/hegel/` for Pi)  |

## Skills

| Skill                         | Trigger                                                                  |
| ----------------------------- | ------------------------------------------------------------------------ |
| `advreview`                   | `/advreview <pr or rev>`: try to prove a change should not merge         |
| `bonsai`                      | Jane Street Bonsai web apps, local graph, Vdom, effects, state, testing   |
| `system-design`               | Domain cores, verifier pipelines, state machines, LLM artifact workflows |
| `dispatch`                    | `/dispatch <plan>`: run handoffs as parallel Claude sessions in herdr    |
| `elixir`                      | Elixir/BEAM code, OTP, Phoenix, Ecto, Nx, ExUnit                         |
| `explain`                     | Detailed explanations, walkthroughs, app/service overviews, durable docs |
| `first-principles`            | Questioning assumptions, evaluating a design or approach from scratch    |
| `grill-me` / `grilling`       | Stress-testing a plan or design via one-question-at-a-time interview     |
| `hegel`                       | Writing property-based tests (Rust, Go, C++, TypeScript, OCaml)          |
| `jj`                          | Any jj/jujutsu VCS operation                                             |
| `looter`                      | Researching or comparing live marketplace purchases                      |
| `ocaml`                       | OCaml code, Eio, Lwt, GADTs, dune                                        |
| `o11y`                        | Logging, metrics, tracing, telemetry events, instrumentation review      |
| `socratic-tutor`              | "Teach me / quiz me / drill me" on a topic (vendored upstream)           |
| `split`                       | `/split [rev]`: break a change into a reviewable jj stack                |
| `tiger-style`                 | Naming functions, types, designing APIs                                  |
| `transcribing-youtube-videos` | Answering a question from a YouTube video's audio/captions               |
| `trim`                        | `/trim [rev]`: make the diff smaller without changing behavior           |
| `tuicr`                       | Opening a review pane, reading review comments back (vendored upstream)  |
| `type-driven`                 | Modeling errors, designing interfaces, ADTs, ROP                         |
| `component-ui`                | Building UI from existing project components before writing new ones     |
| `ui-design`                   | Designing or reviewing screens, components, and layouts                  |
| `visual-design`               | Spacing, type, color palettes, states, motion, image direction           |
| `wiki`                        | Capturing a YouTube/article URL into a wiki page, or querying the wiki   |
| `writing-docs`                | Rewriting prose into plain, human-sounding technical English             |
