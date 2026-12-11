# Kairo

Vue 3 + Vite, client-only task and notes workspace. Product rules are in PRODUCT.md, layout in README.md. Run `npm test` after changing `src/lib`.

## Importing tasks from screenshots

The user sends screenshots (chats, emails, briefs, lists) and expects them in Kairo. To do that:

1. Read `data/kairo.json`. It mirrors the open app (agencies, projects, tasks, notes), so match existing project and client names exactly and don't re-add tasks that are already there. If it doesn't exist, the dev server hasn't been opened yet. Ask the user to run `npm run dev` and open the app.
2. Work out the target for each item: agency `Project 111` (projects), `IDE` (single workspace, no project), or `Freelance` (clients). If the screenshot doesn't make the agency or project clear, ask before importing.
3. Write one file per batch to `inbox/<yyyy-mm-dd>-<short-slug>.json` in the format described in `inbox/README.md`. Turn action items into tasks with a short imperative title. Put context in `description` and sub-steps in `steps`. Turn background info into notes. Only set `date` or `priority` when the screenshot says so, and resolve relative dates ("Friday") against today.
4. The open app applies the file within a second and moves it to `inbox/applied/` with a `.result.json`. Check that result and tell the user what was added. If the file is still in `inbox/`, it was rejected; the app shows why.

Never edit `data/kairo.json` directly; the app overwrites it. The inbox is the only way in.
