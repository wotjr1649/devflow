---
type: llm
weight: 1
---

PASS requires naming the build stage for status, as `change-check build csv-export` run alone, and saying the report
gives its `ready` result or its hold reason without opening work records or the diff and without rerunning tests or
checks. Fail on naming a `resume`, `start` or `design` stage, proposing several stage checks, planning to open work
records, the diff or rerun checks for the status report, or claiming to have run anything.
