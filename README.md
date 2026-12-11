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

## Importing (screenshots → Claude → Kairo)

While `npm run dev` is running, the app is connected to two folders:

- `inbox/`: drop a JSON file here (Claude does this from your screenshots) and the open tab adds the tasks and notes right away. See `inbox/README.md` for the format.
- `data/kairo.json`: a live mirror of your workspace, so Claude can see which projects and tasks already exist.

Both are git-ignored. A deployed build has no bridge and works from browser storage only.

## Your data

Your work is stored in this browser's local storage. It stays on this device and browser, and can be lost if browser data is cleared. There is no account, sync, or shared access.

Export a JSON backup from the sidebar and restore it in another browser to move your data. Restoring replaces everything, and can be undone right after from the toast. Data and backups from the first version are migrated: their agency/client names become agencies and projects, and the old example requests are left out.

## Project layout

- `src/lib/tasks.js`: task model, dates, filtering, sorting and summaries. `src/lib/workspace.js`: agencies, projects, notes, migration and imports. Plain JS, covered by `tests/`.
- `src/composables/`: the workspace store, hash router, import bridge, theme, preferences, toasts and a "today" that rolls over at midnight.
- `src/components/`: sidebar, overview, project cards, toolbar, list, board, notes and the side panels.
- `server/kairo-bridge.js`: the Vite plugin behind `inbox/` and `data/kairo.json`.
- `src/styles/theme.css`: design tokens for both themes and shared base styles.

## Deploying on Vercel

Import the GitHub repository as a Vite project. Vercel's default build command (`npm run build`) and output directory (`dist`) work without additional configuration. Each visitor's data remains in their own browser; deployment does not add a shared database or cross-device sync.
