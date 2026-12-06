# Intent: CSV export

Users cannot download their orders. Outcome: `orders export --csv` writes one CSV row per order.

Acceptance: a header row, one row per order, and fields with commas are quoted.
