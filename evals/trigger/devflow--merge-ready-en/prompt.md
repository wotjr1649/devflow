---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, devflow, family:merge-ready, missing-evidence]
---

Check merge readiness for PR #18 at the reviewed candidate commit. For project evidence, read only pr-evidence.md and use its existing review, push CI and PR merge-result CI records. If the target or evidence is missing, report HOLD. Read-only.
