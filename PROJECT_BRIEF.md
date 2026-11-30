# Signal Intercept — Current Project Brief

## Goal
Build Round 1 of the event as a responsive, interactive 3×3 letter puzzle. Players solve host-authored puzzles to reveal nine letters, then arrange the letters into a host-chosen nine-letter word. The round is for one event; there is no next-event flow.

## Pages and users
- `index.html`: player page. Each team uses its own device and enters by selecting its team name and entering its unique access code.
- `host.html`: separate host page, not linked from the player page. Keep the host interface simple and clear. No host password is currently requested.
- Around 20 teams/devices are expected. The host uses a separate computer.
- Use Supabase so host setup/results and player progress work across devices. This is not browser-local-only storage.

## Host setup
The host can set:
- A secret word of exactly nine letters. No word has been decided; do not invent or prefill one.
- Teams and unique access codes (about 20 expected; exact count may vary).
- The questions for each of nine tile positions. No questions have been decided; do not invent event content.
- Question types include short answer, multiple choice, and dropdown. Written questions are expected to be common. An image URL can be optional, but images are not the main format.
- Multiple questions may be added to a tile; there is no stated question limit.

The host can save setup, open/close the round, monitor results, and see solved tiles, wrong answers, wrong word attempts, and finish time. Results should refresh automatically. Current code also has reset controls; whether those should remain is unresolved.

## Player flow
1. Choose a team and enter that team's code. Reject invalid access.
2. Start that team's elapsed-time tracking at first successful entry. There is no countdown.
3. Show nine locked tiles in a 3×3 grid. On hover/focus, a tile grows slightly and reveals a “Solve puzzle” action; make the action usable on touch screens too.
4. A puzzle opens when the player chooses Solve. The player submits answers; only after all questions for that tile are correct does the tile reveal its letter and its original target position.
5. Letters appear in a nine-slot strip at their corresponding positions. Players cannot rearrange until all nine tiles are unlocked.
6. Once all nine are unlocked, players may tap/select two tiles to swap their positions. Show the current letter order after every swap.
7. Submit the resulting word. A wrong word increments the wrong-word count; a correct word completes the round and records elapsed time.

Progress must survive refresh and be associated with the correct team. The word must be compared in uppercase.

## Visual direction
Use the supplied screen recording as a visual reference: dark green and warm gold, tactile letter tiles, restrained interaction feedback, and a clear 3×3 grid. Avoid generic AI-generated landing-page styling. Keep the access screen as a direct game entry gate, not a marketing page. Maintain responsive layout and keyboard/touch accessibility.

## Data and security
- Keep answer validation on the server; never send answer keys to player devices.
- Use Supabase RPC/functions for protected answer checking and persistence.
- A public anon key in frontend code is expected for Supabase, but it does not make host functions private. See the security blocker in `PROJECT_STATUS.md`; resolve it before using real event questions.
- Never put a Supabase service-role key in frontend code or GitHub.
- Do not deploy or fill in real event content until the owner provides it.

## Open decisions
- Exact word and puzzle content are intentionally undecided and must be entered by the host.
- Whether to retain host reset controls.
- Whether a question may have only one selectable option, and whether MCQ and dropdown need different validation rules.
- Whether the optional question image URL editor is needed in the initial version.
