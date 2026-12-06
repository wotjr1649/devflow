# Spec: CSV export

`orders export --csv` prints `id,total` and one row per order to standard output. A field with a comma or a quote is wrapped in quotes and inner quotes are doubled.
