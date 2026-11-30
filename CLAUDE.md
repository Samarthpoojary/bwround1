# Coding-agent handoff

Read `PROJECT_BRIEF.md` and `PROJECT_STATUS.md` before changing code.

## Working rules
- This is Signal Intercept Round 1, a static HTML/CSS/vanilla-JS site backed by Supabase; no build step.
- Keep player and host on separate pages. Do not link the host page from the player page.
- Treat the nine-letter word and puzzle content as undecided. Do not invent defaults or sample answers.
- Keep Supabase answer checking server-side. Never return answer keys to player clients.
- Never add a Supabase service-role key to browser code or commit one.
- Use `PROJECT_STATUS.md` as the checkpoint. Update it after each completed work stage with changes, remaining work, setup state, and verification performed.
- Do not claim browser verification unless the pages were actually exercised in a browser.
- Keep the host flow understandable and the player experience tactile, responsive, and usable by mouse, keyboard, and touch.
- Do not deploy or publish a live event instance without the owner's request.

## Immediate priority
Before polishing features, inspect and close the security blocker recorded in `PROJECT_STATUS.md`: the current SQL grants anonymous access to host RPCs, and the current host read response appears to include secret answers. Design a real host authorization mechanism compatible with Supabase without exposing privileged credentials. Also validate submitted tile order as an exact permutation of positions 0–8 on the server.

## Feature gaps to reconcile
The current draft appears to lack a host-side dropdown question editor and optional image-URL editor. Implement only if consistent with the brief. Clarify the one-option selection rule in the UI and server validation. Preserve the existing short-answer and multiple-choice workflows.

## GitHub workflow
Commit finished changes in small, descriptive commits. Update `PROJECT_STATUS.md` after each stage so work can resume if an AI session ends.
