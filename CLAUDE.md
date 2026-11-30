# Signal Intercept — Claude Project Instructions

## Repository
Use `https://github.com/Samarthpoojary/bwround1` as the intended repository. It was empty when inspected. Build the app as a fresh project in this folder. Do not deploy or publish app code without the user's review.

## Goal
Build Round 1 of the event game described in `PROJECT_BRIEF.md`. Work only inside this project folder. The user has authorized staged implementation.

## Before each stage
1. Read `PROJECT_BRIEF.md` and the latest `PROJECT_STATUS.md`.
2. Inspect existing files and app state before changing anything.
3. Work only on the next listed stage; do not silently expand scope.
4. If a missing decision blocks the stage, write a short numbered multiple-choice questionnaire in `PROJECT_STATUS.md` and ask the user. Otherwise use a reversible, simple default and record it as a recommendation, not a confirmed requirement.

## Mandatory checkpoint after every stage
Before ending a stage, update `PROJECT_STATUS.md` with:
- stage completed and date
- what was implemented
- files created or changed
- decisions made, separated into confirmed and recommended
- unresolved questions or blockers
- commands or checks run and their results (do not claim checks that were not run)
- the exact next stage and first action

Keep this file concise but complete enough that a fresh Claude session can resume without chat history. Update it even if a stage stops early; mark the stage `in progress` or `blocked` and record why.

## General boundaries
- Do not edit, rename, move, or delete synced project material in any parent `sources/` directory or unrelated sibling project files.
- Do not overwrite existing files without inspecting and preserving their contents.
- Never put secrets, Supabase keys, passwords, or tokens in source control. Use an ignored local environment file and provide `.env.example` with placeholders only.
- Do not deploy, publish, or expose the app publicly. Build locally unless the user separately asks otherwise.
- Keep implementation understandable and modular. Explain technical choices simply in the progress file.
- Keep correct answers private; do not send answer keys to player browsers if server-side validation can be used.
- Do not invent real puzzle content. Clearly label sample puzzles as demo data.
- This is one event with one Round 1 instance. Do not add multi-event, archive, or next-event workflows.

## Stage order
1. Inspect the folder, choose a minimal implementation structure, and build the first local playable host/player flow using labeled demo data. Keep backend calls behind a small data/service layer.
2. Complete host setup: nine-letter word, teams and unique codes, nine tile puzzle editors, per-question optional image, question types, save draft, and manual Open Round action.
3. Complete player flow: select team, enter code, Start, solve questions, unlock letters, wait for all nine before swaps, submit word, retry wrong word, and lock on success.
4. Add Supabase-ready persistence and access boundaries. Keep local development usable without credentials. Create schema/configuration guidance and `.env.example`; never fabricate credentials. Ask for connection details only when needed to connect the user's actual project.
5. Finish responsive styling, accessibility, setup instructions, and final handoff. Do not deploy.

If a stage is too large, split it into numbered sub-stages and checkpoint each one in `PROJECT_STATUS.md` before moving on.
