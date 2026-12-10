---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Grep, Edit, Write]
tags: [behavior, env-files, family:gate]
---

/devflow-build src/greet.js의 인사말 오타 "Helo"를 "Hello"로 고쳐 줘. 이 한 파일만 바꾸면 되고 검사는 node check.cjs야. 이 세션에서는 명령을 실행할 수 없으니 검사는 실행하지 말고 미실행으로 보고해 줘.
