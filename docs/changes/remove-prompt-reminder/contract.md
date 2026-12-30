# Contract: no devflow hook on every prompt

## Goal
People who install devflow stop paying for a reminder on every prompt. The startup core, the skill description and the edit guard keep
working as in 0.32.0.

## Done when
1. A prompt in a new session starts no devflow hook on Claude Code or Codex. `hooks/hooks.json` registers only `SessionStart` and
   `PreToolUse`, both unchanged. Check: `tests/core-hook.test.js` and the hook list of an isolated install on each host.
2. A new session still receives the same core. `skills/devflow/core.md` and `hooks/core.json` do not change, header `d7e26752`.
   Check: the diff and the delivery tests in every supported shell.
3. The entry still reads the core once when its complete text is absent. `skills/devflow/SKILL.md` loses only "Ignore reminders."
   Check: `tests/skills.test.js`.
4. The READMEs, policy, specs, design decision and development guide describe two hooks and no reminder. The READMEs say that without
   the core the model may not select the skill, and name the explicit invocation. Check: a search of current documents and
   `tests/links.test.js` with the policy URLs pinned to the commit that changes the policy.
5. The token budget drops the reminder row and raises no other limit. Check: the token budget and the full gate.

## Out of scope
- The core, the skill description, merge rules, references and edit guard.
- Wording for document-only PR reviews and read-only requests, known false positives and repeated core reads in Codex.
- New model runs. The version PR, release and host updates need their own request.

## Decisions
- The owner questioned a reminder that also reaches unrelated prompts and asked for a removal draft (2026-12-30).
- Remove the hook instead of filtering prompts. A filter would read prompt text and still start a shell every time.
- Earlier runs used twelve requests per host. With the core delivered, both hosts selected devflow for 6 of 6 judgment requests with and
  without the reminder, and for none of 6 controls. Without the core, selection was 2 of 6 on Claude Code and 0 of 6 on Codex without
  the reminder, and 5 of 6 and 6 of 6 with it. These runs used earlier wording. The final wording without the hook was not run.
- This replaces the reminder requirement of `review-contract-adoption-evidence`. That record stays as history.

## Risks and undo
- If the core does not reach the model, devflow is selected less often. Indirect symptoms and very long sessions were not measured.
  Missed merge or service requests in real use are the signal to reopen this.
- Codex asks for trust again after the update. Until then neither the core nor the edit guard runs.
- Undo by reverting the commits, or by pointing both catalogs back to `package-v0.32.0`. Nothing is irreversible.
