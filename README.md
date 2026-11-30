# Signal Intercept

Static site (plain HTML/JS) backed by Supabase. No build step.

## Setup
1. Create a Supabase project. In **SQL Editor**, run all of `supabase.sql` once.
2. Put the project URL and anon key into `config.js` (Project Settings > API).
3. Host the folder anywhere static (GitHub Pages works).

## Pages
- `index.html` - player page. ~20 teams open it on their own machines, pick a team, enter the code.
- `host.html` - host page. Not linked from anywhere; share the URL only with the host.

## Host flow
1. Open `host.html`, set the 9-letter word, add teams (codes are auto-generated), write questions for each of the 9 tiles (written or multiple choice), tick **Game open**, **Save**.
2. Give each team its code. The **Results** tab shows tiles solved, wrong answers, wrong word tries and finish time (auto-refreshes).

## Player flow
Pick team + code -> hover a tile -> **Solve puzzle** -> answer all questions on it to reveal its letter -> when all 9 are found, tap tiles in order to spell the word -> submit. Timer starts at first entry; progress survives a refresh.

## Notes
- Answers are checked on the server and never sent to players.
- `host.html` has no password. Anyone who has the anon key and knows the host functions could call them, so keep the URL private. Add a passcode check inside `host_*` functions if you want it locked down.
- Changing the secret word reshuffles letters and resets all progress.
