# Intent: Grade the one-file greeting fix

## Problem

The `gate-small-change` behavior case asks for one typo fix. A run can pass after also changing the check or
creating a plan. Conversely, the case requires an Edit even though the request allows Write. These errors
make the case an unreliable baseline for measuring how an agent handles small changes.

## Outcome

Grade the requested result and the observable workspace effects. Accept the exact fix with either allowed
editing tool. Reject extra files and changes to the other fixture files.

## Affected users and systems

Maintainers of the behavior evaluation and readers of its results. Only the grading of this case changes.

## Constraints

Keep the prompt, tool grants, fixture and runtime unchanged. The agent in the case cannot run the check.
Use deterministic graders and offline counterexamples. Distinguish simulated inputs from observed host behavior.

## Decisions

The owner chose to close the file-grading gap first so later workflow changes can be compared against a
baseline. Natural-language routing and unnecessary permission questions require separate trials.

## Open questions

None.

## Acceptance criteria

1. The exact correction passes without requiring a specific editing tool. An untouched, wrong or additionally
   edited greeting fails.
2. Each other fixture file must remain present with its original contents.
3. Any new file reported by the host fails the case, including planning and approval documents.
4. The evaluation contract states these limits. Offline checks cover all three outcomes and preserve the
   other cases. Report host evidence separately.

## Scope, exclusions, dependencies and permissions

In scope are this case's graders, their tests and the evaluation contract. No new runner, graph, hook,
model judge or change to the workflow skills. Local design and, after approval, local implementation and
checks are in scope. Each paid run and ceiling, publishing, Issue or comment writes and merging require
separate authorization.
