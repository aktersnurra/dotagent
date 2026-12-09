---
name: ocaml
description: OCaml-specific idioms and library conventions. Use when writing
  or reviewing OCaml code, or when the user mentions Eio, Lwt, effect handlers,
  GADTs, functors, module types, QCheck, Ortac, dune, Base, Core, Sexplib,
  Command, Logs, OpenTelemetry, config-as-code, or algebraic effects.
---

## Type-driven design in OCaml

- The `.mli` is the design artifact. Write it first.
- Use GADTs to enforce protocol states, expression invariants, or capability constraints
  at the type level. Keep constructors close to their eliminator.
- Phantom type parameters name what they represent: `'curvature`, `'perm`, `'state` —
  not `'a`, `'b`.
- Abstract types are the primary encapsulation tool — not naming conventions. Do not
  expose constructors unless construction is part of the public API.
- Use `result` for expected failures, `let*` / `Result.bind` for chaining. Never use
  exceptions for control flow.
- Error types are ADTs with named variants, not strings.
- Polymorphic comparison (`=`, `<`) is forbidden on non-primitive types — use
  `Type.compare` or derive `equal`/`compare` explicitly.

## Libraries and tooling

- Use `Base` by default for all new code. It removes polymorphic comparison, provides
  consistent `Option`, `List`, `Result` APIs, and replaces the stdlib's unsafe defaults.
- Use `Core` when you need Unix, time, or system-level functionality.
- Derive `sexp`, `compare`, and `equal` with `ppx_jane` / `ppx_sexp_conv` rather than
  writing them manually.
- `Map` and `Set` in `Base` require a comparator witness — a phantom type that singles
  out a specific comparison function. Use `Comparable.Make` or `Comparator.Make` on your
  module to produce one. This is the standard real-world phantom type pattern: the
  witness is not data, it is evidence.
- For command-line interfaces use Jane Street's `Command` library, not `Arg` or
  `getopt`. It is typed, composable, and self-documenting. Subcommands are first-class
  values.
- Exception: code built on FreeBSD (e.g. an app deployed to a FreeBSD jail) cannot use
  `Core`, `Core_unix`, `Command` or `ppx_jane`: opam-repository marks `bin_prot` and
  `spawn` unavailable on FreeBSD, so the build does not solve. Use `Base`,
  `ppx_sexp_conv`, `ppx_compare` and `ppx_let` individually, and `Cmdliner` for the
  CLI. Check the target OS before adding a Jane Street dependency.

## Concurrency

- Eio is the default for all new code. Never introduce Lwt except in MirageOS/unikernel
  contexts where it is the only option.
- Use structured concurrency: `Eio.Switch` for resource lifetimes, `Fiber.fork_promise`
  for parallel work.
- Do not mix Eio and Lwt in the same module.

## Observability

The shared rules are in the `o11y` skill. These are the OCaml specifics.

- Use the `Logs` library. If the project already logs with Async's `Log` or `ppx_log`,
  follow that instead of adding a second logger.
- Give each module or subsystem its own source:
  `let src = Logs.Src.create "app.orders"` and
  `module Log = (val Logs.src_log src : Logs.LOG)`. Sources allow you to set levels per
  subsystem.
- Log with the closure form: `Log.info (fun m -> m "payment captured" ~tags)`. The
  message is formatted only when the level is enabled.
- Put variable values in tags, not in the format string. Define each tag once with
  `Logs.Tag.def "order_id" Fmt.string` and reuse it. Check that the reporter prints
  tags. The default reporter ignores them.
- Libraries never call `Logs.set_reporter` or `Logs.set_level`. Only the executable
  configures logging.
- With Eio, carry correlation IDs in fiber-local storage (`Eio.Fiber.create_key`,
  `Eio.Fiber.with_binding`) and read them in the reporter. Do not thread them through
  every function.
- For traces and metrics, use the `opentelemetry` opam package. Check the installed
  version's API before you write code against it. `eio-trace` is for local fiber
  debugging, not for production telemetry.
- Redact at the type. Make secret-bearing types abstract in the `.mli` without a
  printer, or mark record fields `[@sexp.opaque]` so `sexp_of_t` does not expose them.

## Effect handlers

- Effects are the preferred abstraction for IO, dependency injection, and cooperative
  concurrency in OCaml 5. Prefer effects over monads for new code: no `let%bind` noise,
  no monad-infected standard library functions, composes cleanly with unboxed types and
  local mode.
- Define effect operations as a GADT in a dedicated `Effect_ops` module, then apply
  `Handled_effect.Make` to produce the effect module. The GADT specifies what operations
  a computation can perform and their return types.
- A computation has type `E.Handler.t @ local -> 'a`. The handler must be `local` — this
  is a type-safety guarantee enforced by the compiler, not a style choice. It prevents
  performing effects outside a live handler scope.
- The handler receives a `continuation` when an effect is performed. Resume with
  `Handled_effect.continue k value`. You can defer or discard continuations to implement
  cooperative scheduling, resource cleanup, or simulation stepping.
- Effects are for IO abstraction and dependency injection, not arbitrary control flow.
  Define effects in a dedicated module; keep the handler close to the entry point.
- Name effects as actions: `Read`, `Write`, `Step`, `Yield` — not `Effect1`.

## Configuration as code

Follow the Jane Street approach: configuration is OCaml values, not external files. This
gives you the type system, the module system, and the compiler for free.

- Represent configuration as `Sexp`-serializable records using `ppx_sexp_conv`.
  Configuration round-trips through `Sexp.t` for serialization, logging, and diffing —
  without schema drift.
- Parse and validate configuration at the boundary using smart constructors that return
  `result`. The validated type flows through the rest of the system. Never pass raw
  strings or unvalidated values into the core.
- Expose configuration via the `Command` library. Each field is a typed flag with a
  description. The CLI is generated from the type, not written by hand.
- Prefer a private type or `Validated.t` for config fields with invariants (e.g. a port
  number that must be in range, a non-empty string).
- Configuration modules should have a `t` type, a `default : t`, and a
  `param : t Command.Param.t` that callers compose into their command.

## Module system

- Prefer small, focused modules with explicit `.mli` files.
- Use functors for parameterising over implementations, not for code reuse.
- Do not `open` modules at the top level except `Base` / `Core`. Use local opens
  (`let open M in`) or qualified names.
- Module type aliases (`module type S = M.S`) keep interfaces stable.
- The `.mli` is the unit of code review — implementations are details.

## Testing

- Property-based tests with QCheck are preferred over example-based tests for pure
  functions.
- Use QCheck-STM for stateful systems.
- Use Ortac/Gospel for specification and runtime assertion where applicable.
- Never skip tests in hobby or library projects.
- Test file convention: `test/test_<module>.ml`, registered in dune.

## Naming and style

- Type names are lowercase: `t` for the primary type of a module.
- Constructor names are CamelCase.
- Use labeled arguments when a function takes multiple values of the same type.
- Use optional arguments only when absence has a sensible default — not as a convenience
  to avoid building a record.
- Avoid `_opt` suffix variants unless the caller genuinely needs both.
- Warnings are always errors, in every profile (dev and release), in every project. Set
  it once in the root `dune` so it covers all stanzas and deploy builds:
  `(env (_ (flags (:standard -strict-sequence -w +a-4-29-40-41-42-44-45-48-58-59-60-66-70 -warn-error +a))))`.
  Fix the warning rather than disabling it; a warning on the disabled list above is the
  only exception. Do not add extra `-w` exclusions or file-wide `[@@@warning "-..."]` to
  get a build through; a narrow `[@@warning "-N"]` is acceptable only for a false
  positive from generated ppx code. If a new compiler release adds warnings, fix them in the same change that
  upgrades the compiler.

## Build

- dune is the build system. Do not generate Makefile wrappers over dune.
- Libraries go in `lib/`, executables in `bin/`, tests in `test/`.
- Inline tests (`(inline_tests)`) only for trivial sanity checks; real tests go in
  `test/`.

## What to avoid

- `Obj.magic` or any unsafe module.
- `try/with` for control flow — use `result`.
- Mutable state outside of explicit, documented boundaries.
- Lwt outside of MirageOS contexts.
- Monads where effects serve the same purpose in OCaml 5 code.
- Polymorphic comparison on non-primitive types.
- External config files (YAML, JSON, env vars) where an OCaml value with `ppx_sexp_conv`
  would do.
