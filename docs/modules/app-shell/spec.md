# app-shell spec

Source: Khaled starter spec, mapped in `docs/plan.md`.

- P1-S4-T1 (#25): Protected tabs from one definition - five tabs with icons and an active tint, screens stay mounted across switches, and History/Workout/Measure explain an empty fresh install (Exercises now has the Slice 3 screen) instead of echoing the tab name

Principles: local DB source of truth, client UUIDs, updated_at/deleted_at on synced tables, entitlements not plan names, configurable content in platform admin.

Tabs: Profile/History/Workout/Exercises/Measure. Workout templates live inside Workout tab (Quick start + My/Example Templates), no separate tab. Routine programme tab decision pending until programme module is real; do not add sixth tab now (Khaled 12 Dec 2026).
