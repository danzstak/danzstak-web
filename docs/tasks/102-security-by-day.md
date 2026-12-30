# 102. Security by day (Admin)

Owner, 30 Dec 2026: "yes" to building it. It shows the saved morning checks a day at a time.

## What it does
- **Admin → Watch → Security by day**, under the security check. Nothing loads before the tap.
- One line per morning: all green, the number of yellow and red lines, missing, unreadable, or not in yet.
- An opened day shows when it ran, what changed since the check before, and every line in plain words.
- **Green mornings in a row.** Only a morning with every check green counts. A missing or unreadable morning ends the row.
- **The owner's note** on a red or yellow line, up to 300 characters. The color stays. Notes are kept apart from the report, with their date, and the admin log keeps where one was written, not its words.
- **What we check**: each check in one line.
- **Download as PDF** for up to 62 days: red and missing days stay in. It says it is DanzStak's own record, not an outside audit, and leaves out the names of things.

## Rules
- Owners only, checked on the server. Read only: the reports are never written or changed here.
- The Auth API may list and read that one folder, nothing more.
- No check gets softer for a cleaner page.

## Files
`infrastructure/auth-api/security-days.mjs`, `assets/ops-security-days.js`, `test-security-days.cjs`, `browser-checks/ops-security-days.cjs`.

## Later, each with its own yes
- Both firewalls as lines in the morning check (the night finder's stack).
