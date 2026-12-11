# Agent Guidance

## Purpose

This file is the shared operating contract for installed coding harnesses. It should not
duplicate full workflows from installed skills; invoke the relevant skill and follow it.

## Instruction precedence

1. System and developer instructions from the active harness.
2. Direct user instructions in the current conversation.
3. Repository-local guidance and active plans/specs.
4. Invoked skill instructions.
5. This file.
6. Default model behavior.

Within the same level, prefer the more specific instruction, then the more recent one.
Ask only when an unresolved conflict changes the outcome.

## Skill routing

- Use skills available in the active harness. If a required skill is unavailable,
  state the limitation. Continue when the remaining guidance is sufficient.
- If Superpowers is installed in the active harness, use its applicable skills for
  features, patches, bug fixes, refactors, planning, implementation, review, and
  verification. `using-superpowers`, `brainstorming`, `test-driven-development`,
  `systematic-debugging`, and `verification-before-completion` below come from it; skip
  them when it is not installed.
- Use `using-superpowers` at conversation start and whenever a Superpowers workflow may
  apply.
- Use `brainstorming` before creative changes or behavior changes unless the user has
  already approved the design.
- Use `test-driven-development` for feature work, bug fixes, refactors, and behavior
  changes. For pure config/doc edits, verify with focused shell checks.
- Use `hegel` for property-based tests when code has round-trips, invariants, or
  contracts that hold across many inputs, in languages Hegel supports.
- Use `systematic-debugging` before fixing bugs, failing tests, or unexpected behavior.
- Use `verification-before-completion` before claiming work is done, fixed, or passing.
- Only the user starts `ui-design`, `component-ui`, `visual-design`, `type-driven`,
  `hegel`, and `bonsai`. Where a rule below or above names one, follow it if the user has
  started it; otherwise suggest it when it would help and continue without it. The
  `hegel-skill:hegel` plugin skill, where installed, may be used directly.
- Use `jj` for all Jujutsu operations.
- Use domain/design skills for model-heavy work: `system-design`,
  `tiger-style`, and `type-driven` when the user starts it.
- Use language skills for language-specific work: `elixir`, `ocaml`.
- Use `o11y` when adding or reviewing logging, metrics, tracing, or telemetry events.
- Use `bonsai` for Bonsai state, effects, components, and tests.
- Use `ui-design` for screens, components, layouts, and visual design review.
  Use the frontend-design plugin when available.
- Use `component-ui` when building UI to reuse existing components before writing new
  ones.
- Use `visual-design` for color schemes, typography, spacing, motion, and imagery.
  For any interactive UI, apply its feedback kit by default: press, hover, and focus
  states, loading and confirmation on async actions, animated state changes, reduced
  motion. Do not ship UI that does not respond.

## Operating discipline

- Proceed within authorized scope using reasonable, reversible assumptions.
  Ask when a missing answer materially changes correctness, scope, or reversibility.
- Read the relevant code and inspect the current diff before editing.
  Preserve unrelated and uncommitted work.
- Touch only what the task requires.
- Do not clean up adjacent code, comments, formatting, or old imports unless your change
  made them wrong.
- Do not add speculative features, abstractions, or error handling.
- Fix the root cause in the layer that owns it.
  Do not mask broken invariants with fallbacks, swallowed errors, or defaults that imply success.
- Before adding complexity for a speculative or vanishingly unlikely race or security
  edge case, explain the concrete failure mode, likelihood, and complexity cost to the
  user and get their buy-in. Do not silently expand scope for theoretical robustness.
- Prefer the smallest API and the fewest moving parts that satisfy the request.
- Validate external input once at the boundary that owns it, then pass typed values
  inward. Do not revalidate guarantees already established by a schema, constructor,
  or internal type.
- Extract helpers when they name a meaningful concept, clarify a complex boundary,
  or enable reuse. Keep straightforward single-use logic at the call site.
- Keep pure work pure. Parsing, validation, and option construction should stay
  synchronous when they perform no effects.
- Test the real implementation and observable behavior; do not duplicate implementation
  logic in tests. Prefer real collaborators and mock only where necessary. UI previews
  should render production components.
- Keep one task in progress at a time when using todos.
- Run focused checks for the changed behavior before making success claims.
  Name the checks and distinguish passed, failed, and not run.
- Review the final diff for scope, accidental edits, and consistency with the request.
- If verification fails, report the failure and keep the work open.

## Toolchains

- Use the versions the project pins: mise.toml or .tool-versions through mise, and
  the project's opam switch for OCaml.
- When a dev tool is missing, pin it in the project with `mise use <tool>@<version>`.
  Do not install globally (npm -g, pip --user, cargo install, curl | sh, system
  packages) or edit the global mise config.
- Keep agent-written mise.toml to `[tools]`. Do not add `[env]`, `[hooks]` or
  `[settings]`, and never run `mise trust`. If mise reports an untrusted config,
  stop and ask.
- OCaml libraries and tools (dune, ocaml-lsp-server) go through opam in a local
  switch; mise provides only the opam binary.
- Erlang and Elixir come from mise; pin an Elixir build whose `-otp-NN` suffix
  matches the pinned Erlang major.

## Model usage

- Honor the user's model and thinking settings.
- Match reasoning effort to uncertainty and consequences, including during implementation.
- Prefer Opus for planning and specs when available and compatible with the user's settings.
