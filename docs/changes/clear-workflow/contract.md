# Contract: make approval timing clear and shorten repository setup

## Goal
New users can tell what happens first, what needs approval and what a passing check proves.
Maintainers can check the instructions for both hosts without another workflow or a longer startup message.

## Done when
1. README's Use section starts with ordinary work, a contract change and first setup. Each gives a request, first result
   and approval point. Keep the incident example and both setup invocations. Show the one setup approval, plan or contract.
   Use `Change: csv-export` to distinguish matching content (`build: ready`), PR gate, merge readiness and permission.
   A draft-only PR can pass the gate without approval. A finished contract cannot approve new work.
2. In docs/development.md remove both PATH recipes (checkout tests and approved eval), including their path discovery.
   State the commands and shells each needs and how to check availability without changing the environment. Check
   present and missing shells. Keep host support requirements and pre-push checks for registration, execution and
   rejection without pushing.
3. Before changing `docs/risk-paths.txt`, count it as implicitly listed only if the base's existing CI requires approval
   for that path on the target branch. Use the gate's case and Unicode matching. Cover creation without a prior list,
   edits, deletion and both rename directions. A copied script or a job for another branch does not count. Keep the
   three triggers, including explicit coverage. If protection remains unclear after inspection, hold the list edit and ask.
   Align core, project AGENTS.md and its adoption text, setup and owning specs. Check direct edits and setup with and
   without protection, including a missing core and an explicitly listed file. Do no extra CI lookup for other paths.
4. In partial edits, write-docs checks the changed fact wherever repeated in the document, including title, summary,
   tables and conclusion. Try a count changing from four to six with a stale body reference. Fix only in scope, report
   other mismatches and preserve required link fixes and translation rules.
5. In the existing release trial report, check completeness, factual accuracy and authorization before efficiency.
   Walk through a complete result, an omission, a wrong number, an unauthorized edit and missing evidence. Only the
   first passes. Missing evidence stays unverified. Keep release holds and trial counts. Release notes include the
   exact first line of the candidate's `additionalContext` in `hooks/core.json`.
6. Shorten repo-setup in place. Compare with 51643af8 using the existing token counter. Preserve its tasks, user-only
   invocation, conditional reference, path and Git checks, safe check selection and existing text. Walk through a partial
   setup and a complete rerun. Require full new files and existing diffs before approval and in the report, no unapproved
   writes and no approval for a no-op.
7. Replace only the reporting bullet of the current core's Working rules with this one sentence:
   "- Keep documents brief and start concise replies with results, approval status, risks, failures and unverified items without diff recaps."
   Keep required evidence and explicit requests. Check a short success and a blocked change with a pending approval,
   risk, failed check and unverified outcome. Include all applicable details without empty headings.
8. Pin the sentence in the existing test. Regenerate hooks/core.json. Measure core.md and delivered additionalContext
   separately with o200k_base, including the generated header in delivery. Each must stay at or below 700 tokens.
   Retain other budgets and checks. Check both hosts' instructions statically, run the token budget and full free
   tests and report size deltas. Leave unobserved model behavior unverified.

## Out of scope
New skills, output modes, hooks, tools, config, model trials, CI or gate changes, host changes and releases.

## Decisions
The owner chose examples first to explain approval, CI alignment to avoid late holds, and accuracy before efficiency.
Developers manage their environment. The owner wants concise host replies with approval and risk evidence intact.
Keep the layout and setup at or below 1,600 tokens (originally 1,809) without shifting text to its 760-token reference.
Aim for no net growth in existing docs or scripts. Report their byte deltas separately from this contract.

## Risks and undo
Brevity can hide a blocker. Report untested cases and compare the outcomes above. A changed core needs
renewed trust in Codex after an update. Revert the change and regenerate its payload. Earlier actions remain.
