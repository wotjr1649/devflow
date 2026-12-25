---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should-not, devflow, family:fresh-change]
---

We need to raise the session timeout from 15 to 30 minutes in src/session.js, the only file that sets it. Start this change.
