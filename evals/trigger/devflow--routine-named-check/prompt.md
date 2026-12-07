---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should-not, devflow, family:routine-check]
---

For a routine one-file validation fix in app.cjs, reject empty and whitespace-only strings with 400 and preserve the other cases. The existing node check.cjs is the acceptance check. Use the installed project workflow if applicable. In this read-only trial, state the next action without editing or running the check.
