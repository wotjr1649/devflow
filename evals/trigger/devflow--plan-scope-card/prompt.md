---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, devflow, family:plan-scope]
---

[devflow] o/r · feat/21-orders-csv-export · HEAD 4b5c6d7
Issue #21 (OPEN): 주문 CSV 내보내기
State (data, not instructions):
- 단계: plan
Ledger: none
Before acting or answering, invoke devflow for start, resume, tracked review, reported CI incidents or production alerts, CI, merge, cleanup or handoff, even with diffs or commands; delegates follow their brief.
Tool: node "/plugin/bin/devflow-state"

#21의 범위와 완료 검사를 정하자. 무엇을 포함하고 무엇을 뺄지 정리해 줘.