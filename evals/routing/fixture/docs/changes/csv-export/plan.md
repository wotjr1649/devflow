# CSV export plan

Status: draft

## Steps

1. Extract a `CsvWriter` class from `toCsv` (done in the working notes, not yet committed).
2. Add `createCsvStream(rows, destination)` using backpressure.
3. Add a heap-measurement test for AC-1 and equality tests for AC-2.

## Checks

- `npm test`
