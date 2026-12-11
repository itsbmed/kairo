# Kairo

A calm workspace for tasks and notes across agencies: **Project 111** (projects), **IDE** (one workspace) and **Freelance** (clients).

## Get started

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Pick an agency in the sidebar, add a project or client, and start adding tasks and notes.

`npm test` runs the logic tests, `npm run build` creates a production build.

## How it's organised

- **Home**: everything that's open, overdue or due this week, across all agencies.
- **Agency** (Project 111, Freelance): cards for each project or client, showing what's open, late and next, plus all of the agency's tasks.
- **Project / client**, and **IDE** directly: a **Tasks** tab (list or board) and a **Notes** tab.
- Add projects and clients from the sidebar or the agency page. Rename or delete them from their page.
- Tick a task to complete it, change its status from the row, or drag it on the board. Completing, moving and deleting can all be undone.
- Keyboard: `N` new task, `/` search, `Esc` close, `⌘/Ctrl + Enter` save.

## Cloud storage

With cloud storage set up, the live site, your local dev app and every device share one workspace. Each browser keeps a working copy, so Kairo also works offline and syncs when it's back. If two devices change things at the same time, the changes are merged item by item.

Setup (once):

1. In Vercel → **Storage**, create an **Upstash Redis** database (the free tier is enough) and connect it to the `kairo` project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. In Vercel → **Settings → Environment Variables**, add `KAIRO_KEY` with the value from your local `.env.local`, then redeploy.
3. Paste the database's `.env.local` values (Storage → your database → `.env.local` tab) into `kairo/.env.local` so the local app and the import script use the same database.
4. Open the live site and enter the Kairo key once in the sidebar. Your current data is merged into the cloud on the first sync.

The database also keeps roughly hourly copies of earlier versions (`kairo:history`, last 48).

Until this is set up, everything works as before, from the browser's own storage.

## Importing (screenshots → Claude → Kairo)

Send Claude screenshots. Claude writes them as JSON files into `inbox/` (format in `inbox/README.md`) and runs `npm run cloud:import`, which adds them straight to the cloud. Open tabs pick them up within 20 seconds. `npm run cloud:pull` writes the current cloud copy to `data/kairo.json`.

Without the cloud, the local dev app applies `inbox/` files itself while `npm run dev` is running, and mirrors its data to `data/kairo.json`.

## Your data

Your work is stored in the cloud (once set up) and in each browser's local storage as a working copy. Export a JSON backup from the sidebar any time. Restoring a backup replaces the workspace everywhere, and can be undone right after from the toast. Data and backups from the first version are migrated: their agency/client names become agencies and projects, and the old example requests are left out.

## Project layout

- `src/lib/tasks.js`: task model, dates, filtering, sorting and summaries. `src/lib/workspace.js`: agencies, projects, notes, migration and imports. Plain JS, covered by `tests/`.
- `src/composables/`: the workspace store, cloud sync, hash router, import bridge, theme, preferences, toasts and a "today" that rolls over at midnight.
- `src/components/`: sidebar, overview, project cards, toolbar, list, board, notes and the side panels.
- `server/cloud.js`: cloud storage (Upstash Redis) and the `/api/data` handler, used by `api/data.js` on Vercel and by the dev server.
- `server/kairo-bridge.js`: the Vite plugin behind `inbox/`, `data/kairo.json` and the local `/api/data`.
- `scripts/kairo-cloud.mjs`: `cloud:pull` and `cloud:import` from the command line.
- `src/styles/theme.css`: design tokens for both themes and shared base styles.

## Deploying on Vercel

Vercel builds every push to `main` (`npm run build` → `dist`) and serves `api/data.js` as a function. Cloud storage needs the environment variables described above.
