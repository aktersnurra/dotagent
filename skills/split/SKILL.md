---
name: split
description: Break the current change into a reviewable stack of jj changes.
disable-model-invocation: true
---

Break this work ($ARGUMENTS, default `@`) into a stack of changes.

Each one should be a step a reviewer can read on its own, and should build and pass tests. Avoid tiny changes and avoid one huge one. Put refactors before the behaviour that needs them, and tests with the code they test.

Propose the stack first, one line per change, and wait for my go. Follow the commit message rules in the `jj` skill. Then build it without an interactive editor: `jj split -m "<message>" <filesets>` when files divide cleanly, otherwise `jj new` from the base and rebuild each step. Note the commit id before you start. At the end, `jj diff --from <that id> --to <top of the stack>` must be empty.
