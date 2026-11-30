# Start Here in Claude

Open this local folder as the Claude project (it is linked to the empty `bwround1` GitHub repository), then paste this request into a new Claude chat:

> Read `CLAUDE.md`, `PROJECT_BRIEF.md`, and `PROJECT_STATUS.md` before changing anything. Start Stage 1 only: inspect this folder, choose and explain a minimal implementation structure, then build the first local playable version of the host and player flows using clearly labeled demo data. Keep data access behind a small service layer so Supabase can be connected later. Do not deploy, do not add real puzzle content, and do not put credentials in files. Follow the stage checkpoint rules in `CLAUDE.md` and update `PROJECT_STATUS.md` before you stop. If a missing decision blocks Stage 1, ask me using a short numbered multiple-choice questionnaire; otherwise record a reversible recommendation and continue.

After each completed stage, review `PROJECT_STATUS.md` before continuing. If Claude's context runs out, start a new chat in this same folder and ask it to read `CLAUDE.md`, `PROJECT_BRIEF.md`, and `PROJECT_STATUS.md` and resume from the exact next action recorded there.

