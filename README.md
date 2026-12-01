# Signal Intercept

Static site (plain HTML/JS) backed by Supabase. No build step.

## Setup
1. Create a Supabase project. In **SQL Editor**, run all of `supabase.sql` once.
2. Put the project URL and anon key into `config.js` (Project Settings > API).
3. Host the folder anywhere static (GitHub Pages works).

## Host account setup
1. In Supabase **Authentication > Users**, create the host account with email and password.
2. Copy that user's UUID.
3. In the SQL Editor, run:
   ```sql
   insert into host_users (user_id)
   values ('<the-host-auth-user-uuid>'::uuid)
   on conflict (user_id) do nothing;
   ```
4. Open `host.html`, sign in with the host email and password, and use the host page.

Only UUIDs added to `host_users` can execute `host_*` RPCs. Anonymous and authenticated non-host callers receive `host authorization required`. Do not add team accounts or player credentials to `host_users`.

## Pages
- `index.html` - player page. ~20 teams open it on their own machines, pick a team, enter the code.
- `host.html` - host page. Not linked from anywhere; share the URL only with the host.

## Host flow
1. Open `host.html`, set the 9-letter word, add teams (codes are auto-generated), write up to four questions for each of the 9 tiles (written or multiple choice), tick **Game open**, then **Save**.
2. Give each team its code. The **Results** tab shows tiles solved, wrong answers, wrong word tries and finish time (auto-refreshes).

## Player flow
Pick team + code -> hover a tile -> **Solve puzzle** -> answer all questions on it to reveal its letter and its **PRESS** position -> after all 9 are found, select the tiles in PRESS order to spell the word -> submit. Each team gets a randomized letter layout. Short answers can be submitted by pressing Enter; progress survives a refresh. The player page does not display a timer, but elapsed time remains available in the host's Results tab.

On the player board, **Exit / Change Team** returns to team selection after confirmation. It clears the saved browser selection only; server-side team progress remains saved.

Players can use **Need technical help?** to prepare a report to show the event admin. The host's **Debug guide** tab contains first-response steps. Reports do not include team access codes.

If the host saves changes after teams have already entered, players should refresh their player page to load the updated questions.
Short answers use one underlined character field per non-space character, grouped by word. Typing spaces does not use a field; the configured word spacing is included automatically when checking the answer.
For existing deployments to show word gaps and PRESS positions, rerun the current `supabase.sql` in Supabase's SQL Editor and have players refresh. The player response includes answer group lengths and positions only for solved tiles; it does not expose unsolved answers.

## Notes
- Answers are checked on the server and never sent to players.
- Host RPCs require a Supabase authenticated JWT for a UUID listed in `host_users`. Insert the real host user's UUID manually after account creation.
- The host page obtains an authenticated session through email/password sign-in before calling `host_*`.
- `host.html` has no password. Keep its URL private and keep host identity restricted to the `host_users` allowlist.
- Never put the service-role key in `config.js` or any browser code. The `anon` key is public and only supports the player RPC grant.
- Changing the secret word reshuffles letters and resets all progress.
