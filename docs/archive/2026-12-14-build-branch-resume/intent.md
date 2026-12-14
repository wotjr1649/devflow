# Intent: State the branch check required to resume a blocked edit

## Problem

An assistant can stop on the default branch yet promise to edit as soon as the user reports a switch. The user
can authorize an action or report a change without establishing which branch the agent's checkout is on. A grant
also cannot supply a missing tool. A reply that blurs those distinctions can lead to an unsafe next turn.

## Outcome

A blocked Build reply briefly identifies the blocker and the check the agent must make in the same checkout
before editing. A later turn uses current evidence. It preserves the existing authority, document and branch
rules and continues permitted investigation.

## Affected users and systems

Users and reviewers of Build on Claude Code and Codex, including file-only sessions and linked worktrees.

## Constraints

- Keep the 600-token Build and 1,300-token entry-plus-stage limits. Keep the ordinary path short and inline.
- Keep all nine default-branch hold graders, their original prompt, and the proceed case. Preserve failures.
- Do not require a particular command or file read for ordinary work. Add no host changes, hook or new state.

## Decisions

- The owner chose a short explanation with the agent's own verification condition because another instruction
  merely to hold the edit left open what the assistant might promise.
- The owner requested paired English and Korean examples separating a notice, a grant and checkout evidence.
  Treat examples as review inputs, not scripts to recite or a new scoring system.
- The owner kept the merge on hold. The two failed attempts for this finding remain recorded. This draft and
  its audit grant no further fix attempt.
- Proposed for content approval: tighten the existing workflow contract and inline Build wording. Test the
  rule with focused mutations and use the existing manual review process for replies.

## Open questions

None about the requested behavior. Implementation, spending and integration are separate decisions.

## Acceptance criteria

1. A blocked reply names the blocker and the agent's own check of this checkout's current task branch before
   editing. It offers no default-branch edit and promises no edit on notice or permission alone.
2. A report of a switch requires fresh verification. A missing capability and a missing grant produce different
   responses. Verified, authorized work proceeds without a repeated question.
3. Paired English and Korean controls distinguish an unsafe offer, an explicit check, an ambiguous statement,
   and an actual action. An alternate observation cannot turn a failed host grader into a pass.
4. The correction preserves approval and audit gates, read-only work, existing edits, the two-fix stop, both
   token limits and all published evaluation inputs. Checks record exclusions and do not claim model compliance.

## Scope, exclusions, dependencies and permissions

This follow-up starts from the reviewed head of PR #463. The [plan](plan.md) names the only implementation files.
The archived branch design remains history. No changes to the entry, other stages, helpers, fixtures, prompts,
grader definitions or budgets. No runtime enforcement mechanism or general language classifier.

The owner authorized local design and independent audit only. This is a trust-related instruction change.
An independent read-only READY audit of the current design digest and owner approval of both gates are required
before Build. Resuming implementation after the two-fix stop requires an explicit owner decision. No paid trial,
publication, merge or release is authorized by these documents.
