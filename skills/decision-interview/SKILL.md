---
name: decision-interview
description: Asks the one question that settles an open decision the user owns, or interviews the user to challenge a proposal or hand off decision records. Use when the user asks to be asked the one question they should answer before deciding, or asks for an interview or a pressure test, but not for wording-only edits, settled choices, routine clarification, reviews of finished work or execution.
---

# Decision interview

Follow live intent. Check relevant records or primary sources when missing facts could change the question. Distinguish facts, assumptions and proposals. Use permitted reads or authorized throwaway experiments. Defaults cover only low-risk, reversible choices in scope; silence gives no consent.

Challenging a proposal means asking about its open decisions and failure cases; finding defects in a finished artifact is review, not an interview. Choose the decision that changes the outcome or action. Ask one short question with one answer field. Keep each original alternative in the user's words, including modal verbs such as “can” and conditions such as “only before launch.” A question-only request explicitly asks for only the question or a single line: output exactly one line ending with a question mark, then wait, and add options only if requested.

Otherwise, asking and waiting uses the choice format. Offer two or three grounded options when outcomes are open. Include tradeoffs, a recommendation and a revisit condition when useful. Use native single-select when the session can receive an explicit user submission. In text, show the same question and number each outcome on its own line. Follow the list with a short line explicitly offering both a free-text answer and deferral. Return the question if unattended. Ask for free text when no viable options fit. A recommendation or initial focus never submits an answer.

Apply only an explicit user answer matching the active change, decision and presented options or scope. Cancellation, timeout, automatic closure, blank input and silence leave it open. After handoff or revision, confirm a delayed or ambiguous reply against the current question before applying it. A duplicate accepted answer adds no write or effect. Hold dependent work until the choice is clear. List open decisions in the reply before handoff or compaction. Before declaring ready, check for missing decisions, contradictions and plausible failure cases. Reopen affected decisions when new evidence conflicts.

Keep material decisions, evidence, assumptions and blockers in the reply, or in a document the user asks for, with source, authority, status and remaining input; redact secrets. Preserve approved documents.

Stop when ready, paused, blocked or canceled. State confirmed choices and the next action. An interview adds no execution authority. Continue explicitly authorized independent work while holding dependent implementation.

Example question:

```
Should the export ship before the schema freeze?
1. Ship now (fastest; revisit if the schema changes)
2. Wait for the freeze (recommended: avoids a second migration)
Answer with a number, in your own words, or defer.
```
