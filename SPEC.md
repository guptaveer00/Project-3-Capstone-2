# Next Set scope

Build a web strength log for one lifter per browser workspace. The demo starts with example histories for five barbell lifts. The lifter selects an exercise, logs or edits sets with weights and reps, and sees charts and a recommendation based on the latest session. Each exercise supports configurable minimum and maximum reps, planned working sets, and a load increment.

The backend validates session inputs and persists them in SQLite. Warm-ups are visible in history and excluded from metrics and progression. Sample writes are scoped separately from personal writes. Display the reason for each progression decision. Include a public deployment configuration, core automated tests, and a CI workflow.
