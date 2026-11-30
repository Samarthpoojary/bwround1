# Project Brief — Signal Intercept (Round 1)

## Repository
- Intended GitHub repository: https://github.com/Samarthpoojary/bwround1
- The repository was empty when inspected. Build this as a fresh app.
- The repository is public. Do not deploy or publish app code without the user's review.

## Purpose
Create a two-page web game for one live event. Teams unlock letters by solving host-created puzzles, then rearrange the letters to discover a nine-letter target word.

## Confirmed experience

### Host page
- Use a separate host URL from the player URL.
- Host enters the nine-letter target word.
- Host creates team names. The system generates a unique code for each team.
- Host configures nine puzzle tiles. Each tile may contain multiple questions.
- Each question may have its own optional image.
- Question types: short answer, multiple choice, dropdown. Do not include long answer or checkbox questions.
- Short-answer expected length is shown to the player as underscores (example: `_ _ _ _ _`). Player input displays uppercase. The system checks against the host's correct answer, ignoring case.
- Host saves the round and manually opens it when ready.
- Host page does not display team completion progress.
- Host page has no password prompt by confirmed preference. Keep access boundaries in mind; do not expose correct answers to player pages.

### Player page
- One shared player URL, separate from the host URL.
- Team selects its name from a list, enters its team code, and clicks Start.
- One device per team. Team progress must survive refresh/reopening.
- No timer and no hint system.
- Show nine tiles in a 3×3 grid and a nine-position word row.
- Team can open one tile at a time; all questions for that tile are shown together.
- Each question has its own submit action and immediate correct/incorrect feedback.
- A tile unlocks only after every question in it is answered correctly. It reveals its assigned letter in the tile's current position.
- Letter assignments are shuffled separately for each team when that team starts. Preserve the team's assignment in saved progress.
- No swapping until all nine tiles are unlocked.
- Swap interaction: select two grid tiles to exchange their positions.
- The word row mirrors the grid in left-to-right row-major order and updates after each swap.
- Team submits the arranged word. Incorrect submissions show a retry message and preserve the arrangement. Correct submission shows success and locks that team board.

### Persistence and scope
- Supabase is the planned online database for round content and team progress. The user will connect their Supabase project.
- Keep a local development/demo path usable before Supabase credentials are supplied.
- This is a single event with one Round 1 instance. Do not implement next-event or archive workflows.
- Do not invent real puzzle content. Any sample content must be labeled as demo data.

## Confirmed vs recommended

### Confirmed
Everything explicitly listed under the host, player, and scope sections above.

### Technical recommendations (not product requirements)
- Validate correct answers on a trusted server-side Supabase function or equivalent, rather than shipping answer keys to player browsers.
- Use a simple, versioned database schema and row-level access rules to keep teams isolated.
- Treat the host link as a sensitive organizer link even though it has no password prompt; anyone with the link may be able to access host controls unless another simple protection is added.
- Prefer a compact web stack that is easy for the user to run and maintain. Explain the selection in plain language.

### Still unresolved
- Exact option counts and whether multiple-choice/dropdown answers allow exactly one correct choice. Use one correct choice as a clearly recorded temporary default if implementation requires it.
- Whether the same code may be reused on a second device. Current confirmed operation is one device per team.
- How the user will connect Supabase and whether a server-side function can be deployed in their project.
- Event data deletion/retention after the single event.

Do not silently convert recommendations or unresolved items into confirmed requirements. Ask only when an unresolved item blocks safe progress; otherwise use a reversible default and record it in `PROJECT_STATUS.md`.
