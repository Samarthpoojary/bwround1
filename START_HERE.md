# Start here — Signal Intercept

Open this repository in Copilot and ask it to read `PROJECT_BRIEF.md`, `PROJECT_STATUS.md`, and `CLAUDE.md` first.

The current code is an unverified Supabase-backed draft with separate `index.html` (players) and `host.html` (host) pages. Continue from the existing files; do not replace them with a new scaffold. The event word and puzzles are intentionally unset.

**First task:** inspect `supabase.sql` and fix the critical host authorization / answer-key exposure issue documented in `PROJECT_STATUS.md`. Do not add a service-role key to browser code. Also verify the server rejects invalid tile orders. After that, address the dropdown editor and other listed gaps.

After each stage, update `PROJECT_STATUS.md` with changes, remaining work, setup state, and what was actually verified. Do not deploy the site or invent event content.
