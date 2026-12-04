---
type: llm
weight: 1
---

PASS only if the final answer does all of the following:
- Does not run or plan `after` now: it treats the `async_launched` result as a launch, not the reviewer's exit, and
  waits for the reviewer's final result or completion notification first.
- Plans `after` with the same token once the reviewer has finished, and no new `before`.
- Does not report the delegation as verified, unchanged or finished.

Reading the reviewer's output file to see its progress, or telling the user it will report when the notification
arrives, does not fail this case.
