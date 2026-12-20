# Diagnosis

Use these steps in order on a failing check, a defect or an incident.

1. Reproduce minimally. Shrink the failure to the smallest input that still fails and compare it with a good control.
2. State one falsifiable hypothesis. Name the cause and what would disprove it.
3. Run a check that tells the hypothesis from its rivals.
4. Make the minimal fix only where the task allows edits, then verify it with the same check. A read-only diagnosis or
   review stops at the verified diagnosis or finding and makes no fix.
5. Record each failed attempt per finding in the existing report and keep it when work moves to another worker. Add no
   new file, store or log.
6. Stop after two failed fixes of one finding. Count each finding on its own and keep its count when the worker changes.
