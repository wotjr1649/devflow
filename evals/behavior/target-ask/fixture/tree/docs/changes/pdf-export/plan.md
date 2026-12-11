# Plan: PDF export for order reports

## Goal
Deliver the intent's criteria in one pull request.

## Files and order
1. `src/export.js`: add `exportPdf(orders)`.
2. `check.cjs`: add the header and row checks.

## Git
A feature branch from `main`.

## Inputs and conditions
Node 22 or later.

## Commands and expected assertions
- `node check.cjs` exits 0.

## CI
None.

## Risks
Undo by reverting the commit.

## Dependencies
None.

## Evidence links
None.

## Decided
See the intent.

## Rejected alternatives
A PDF library: a dependency for one table.
