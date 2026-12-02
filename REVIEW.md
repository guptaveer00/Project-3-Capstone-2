# Review

- Tests exercise load increases and holds, warm-up exclusion, analytics, invalid dates, edit authorization, and data recovery after an API restart.
- Loaded history is bounded to the latest 250 persisted sessions per exercise. The chart spaces sessions evenly by order.
- Browser workspace tokens isolate visits, but clearing browser storage loses access to that workspace. There are no user accounts or cross-device sync.
- The free hosted demo uses ephemeral SQLite storage. Local SQLite persists and the server supports a persistent disk path.
- The first planned working sets govern progression. Extra sets still count toward training volume.
