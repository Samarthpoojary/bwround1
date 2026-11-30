# Signal Intercept — Project Status

Updated: 2026-11-30

## Current checkpoint
A first Supabase-backed implementation has been copied into the repository from the user's PELS project folder. The source includes separate player and host pages, shared styles/logic, and Supabase SQL. This is a starting draft for Copilot to continue, not a verified release.

## Files
- `index.html`, `player.js`: player access gate, tile puzzle flow, progress/order/word submission.
- `host.html`, `host.js`: host setup and results view.
- `shared.js`: Supabase RPC helper.
- `styles.css`: shared visual styling.
- `config.js`: public project URL/anon-key placeholders; not configured.
- `supabase.sql`: schema, policies, and RPC functions.
- `README.md`: setup notes.

## Decisions reflected in current brief
Separate host/player devices; roughly 20 teams; Supabase persistence; host chooses the nine-letter word and all questions; elapsed time starts at first successful entry; no countdown; puzzles reveal letters at fixed positions; tile rearrangement unlocks only after all nine puzzles are solved; wrong word attempts and completion time appear to host.

No actual word or puzzle content has been chosen. Do not add sample answers.

## Critical blocker — host security
The current SQL appears to grant the public `anon` role execution on host functions. The current `host_get` response includes the target word and puzzle answer keys. Because the anon key is used by the browser and is public by design, keeping `host.html` unlinked or its URL private does not protect those functions. Do not use real event answers or run a live event until host authorization is fixed and player-facing RPC responses are confirmed not to expose secrets. Never solve this by embedding a service-role key in the site.

## Known gaps / review items
1. Enforce submitted tile order as a unique permutation of all nine positions in the database functions; current checks may accept repeated or missing indices.
2. Host editor currently appears to support short-answer and multiple-choice only; add dropdown if the brief still requires it.
3. Optional image URL editing is not present in the host UI, though written questions are the priority.
4. Clarify whether MCQ/dropdown can have one option; align editor and server validation.
5. Confirm whether host reset controls should remain.
6. Review Supabase SQL grants, RLS, function search paths, authorization, and response payloads before event use.

## Setup state
- Supabase URL and anon key are blank placeholders in `config.js`.
- SQL has not been run in the user's Supabase project.
- No real word, questions, team roster, or codes have been configured.
- No site deployment has been done.

## Verification
No browser walkthrough or Supabase integration check has been performed in this handoff. Do not treat the app as tested or event-ready.

## Next Copilot stage
1. Review the SQL and address the host authorization/answer-key exposure blocker.
2. Inspect and correct server-side ordering and answer-checking rules.
3. Fill the host editor feature gaps and clarify the single-option rule with the owner if needed.
4. Update this file with exactly what changed and what remains; then proceed to setup instructions and a browser walkthrough when requested.
