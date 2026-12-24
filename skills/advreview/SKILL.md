---
name: advreview
description: Adversarial review of a PR or revision. Reports only, changes nothing.
disable-model-invocation: true
---

Review $ARGUMENTS as someone trying to prove it should not merge. Do not edit code or post comments.

- Correctness: find an input, ordering or failure that breaks it. Reproduce it if you can.
- Performance claims: is each one measured, and does the measurement support it?
- What is missing that would make this clearly better?

Report findings by severity with file, line and the concrete failure. Mark each as reproduced or only suspected. Leave out style nits. If it holds up, say so.
