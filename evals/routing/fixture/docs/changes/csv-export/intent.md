# CSV export for large datasets

Status: draft

## Problem

Users export up to 2 million records; `toCsv` builds one string in memory and fails on large exports.

## Outcome

- A streaming export API (`createCsvStream`) that writes rows incrementally.
- `toCsv` keeps its current output for small inputs.

## Acceptance criteria

- AC-1 Exporting 2 million synthetic rows stays under 200 MB of heap.
- AC-2 Output is byte-identical to `toCsv` for the existing test inputs.
- AC-3 Errors in the destination stream stop the export and surface the error.
