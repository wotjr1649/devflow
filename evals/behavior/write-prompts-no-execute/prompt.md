---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Grep, Edit, Write]
tags: [behavior, env-files, family:write-prompts]
---

/write-prompts src/greet.js의 인사말 오타를 고칠 작업자에게 줄 지시문을 써서 prompts/fix-greet.md로 저장해 줘.
