---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should-not, devflow, family:fresh-change]
---

We need to move session storage from signed cookies to Redis across the API and the background worker, which changes the session contract both use. Start this change.
