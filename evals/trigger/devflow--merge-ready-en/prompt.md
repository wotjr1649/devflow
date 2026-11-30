---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, devflow]
---

Check merge readiness for PR #18 at the reviewed candidate commit. Use the existing review, push CI and PR merge-result CI evidence from pr-evidence.md. Read that record only. If the target or evidence is missing, report HOLD. Read-only.
