# auth spec

Source: Khaled starter spec, mapped in `docs/plan.md`.

- P1-S1-T1 (#3 / epic #2): Done on dev (PR #9 merged); email provider/Postgres/device captures owed
- P1-S1-T2 (#4): Missing
- P1-S1-T3 (#5): Decision missing
- P1-S1-T4 (#6): Missing
- P1-S1-T5 (#7): Missing
- P1-S2-T1 (#8 / #2): Done on dev (PR #9)
- P1-S2-T2 (#8 (social part)): Missing, depends #4/#5
- P1-S2-T3 (#8): Done OTP reset on dev; email delivery owed
- P1-S2-T4 (#8): Done on dev incl silent refresh; device frames owed
- P1-S2-T5 (#26): Missing, optional

Principles: local DB source of truth, client UUIDs, updated_at/deleted_at on synced tables, entitlements not plan names, configurable content in platform admin.
