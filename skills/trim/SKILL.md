---
name: trim
description: Look for ways to make the current diff smaller.
disable-model-invocation: true
---

Read the diff (`jj diff`, or the revision given here: $ARGUMENTS) and look for simplifications that result in net less code:

- Validation of something already guaranteed by a type, an earlier check, or an acceptable error downstream
- Functions more general than their callers need, and helpers used once
- Tests that repeat other tests or would not catch a real bug

Keep behaviour the same. Apply what you find, rerun the tests, and report the line count before and after. There may be nothing to cut. If so, say so and change nothing.
