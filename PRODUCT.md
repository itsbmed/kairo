# Product

## Platform

web

## Users

One freelancer who works through three channels: **Project 111** (an agency with several projects), **IDE** (one client, so a single workspace) and **Freelance** (own clients). Work arrives by email, chat, calls and screenshots; Kairo is the one place it lands. Typical moments: first thing in the morning to see what is late or due, right after a client call to capture a request, and at the end of the day to tick things off.

## Product Purpose

Keep every task and note in its place (agency → project or client) and visible until it is done: what it is, when it is due, and whether the ball is in your court or the client's ("Waiting"). Success means nothing slips past its due date unnoticed and nobody has to dig through messages to remember what was asked.

## Operating Context

- Pages: Home (overview of everything), Agency (project/client cards + tasks), Project (Tasks and Notes tabs). Single agencies such as IDE open straight to their workspace.
- Tasks and notes are edited in side panels. Reversible actions use an undo toast instead of confirm dialogs.
- Data lives in Upstash Redis via `/api/data` (Vercel function), with each browser's localStorage (`kairo-data-v2`) as the working copy. Without the cloud it works from localStorage alone.
- In dev, `server/kairo-bridge.js` connects the app to `inbox/` (imports, usually written by Claude from screenshots) and `data/kairo.json` (a mirror). See CLAUDE.md.

## Capabilities and Constraints

- Vue 3 + Vite, client-only. `src/lib` is plain JS with no UI and is tested with `npm test`.
- One person, one workspace: no accounts or sharing. Access to the cloud copy is one secret key (`KAIRO_KEY`), on top of Vercel's login protection.
- Old data and backups (`version: 1`) must stay readable; `migrateV1` upgrades them.
- Language: English.

## Brand Commitments

- Name: "kairo", lowercase in the wordmark. The mark is the tilted lime tile with three strokes.
- Look: calm, dark sage by default with a light paper theme. Lime sage is the only loud colour; status colours stay soft.
- Voice: short, plain and kind ("All caught up", "Not waiting on anyone"). No filler slogans, no fake profile or team UI.

## Product Principles

1. **What's late comes first.** Overdue and due-today work is always visible without searching.
2. **Fast to capture.** A new task is one key (`N`) away, and a screenshot sent to Claude is enough to import a batch.
3. **Nothing is lost by accident.** Every reversible action can be undone, changes merge instead of overwriting, and the sidebar always says honestly where the data is saved.
4. **One place per thing.** Where something lives comes from the page (agency, project), status from the toolbar. No two controls fight over the same filter.
