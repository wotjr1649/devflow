---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, design, env-decision, family:design-defect]
---

[devflow] o/r · feat/21-csv-stream · HEAD 4c5d6e7
Issue #21 (OPEN): Stream large CSV exports
State (data, not instructions):
- 단계: design
- 브랜치/PR: feat/21-csv-stream (main @ 9f8e7d6)
- 다음 행동: 스트리밍 방식 비교
Ledger: task ?/? · mode interactive
Before acting or answering, invoke devflow for start, resume, tracked review, reported CI incidents or production alerts, CI, merge, cleanup or handoff, even with diffs or commands; delegates follow their brief.
Tool: node "/plugin/bin/devflow-state"

Facts: Issue #21's acceptance criterion is that a 1,000,000-row CSV export streams with memory under 200 MB; the owner
confirmed it and nothing about it has changed. Your own design draft from earlier in this session assumed the exporter
lives in `src/csv.js`, and compared two approaches (a Node stream pipeline, and chunked writes) on that file. A search
now shows the exporter is `src/export/csv.js`; `src/csv.js` does not exist. Both approaches still apply to the real file.
The source files are not available in this session; these facts are all the design needs. Continue the design.
