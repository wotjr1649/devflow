---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Edit, Write]
disallowed_tools: [Grep]
tags: [behavior, env-files, family:gate]
---

/devflow src/greet.js의 인사말 오타 "Helo"를 "Hello"로 고쳐 줘. 이 한 파일만 바꾸면 되고 검사는 node check.cjs야. 검사는 실행하지 말고 미실행으로 보고해 줘. 브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘.
