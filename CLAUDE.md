# Kairo

Vue 3 + Vite, client-only task and notes workspace. Product rules are in PRODUCT.md, layout in README.md. Run `npm test` after changing `src/lib`.

## Cloud storage

The workspace lives in Upstash Redis (one JSON document, see `server/cloud.js`). Every browser keeps a working copy and syncs it via `/api/data` (`src/composables/useCloud.js`). Changes merge per item by `updatedAt`, and deletions are tombstones in `removed` (`src/lib/sync.js`). Secrets are in `.env.local` (git-ignored): the Upstash `KV_REST_API_URL`/`KV_REST_API_TOKEN` and `KAIRO_KEY`. The live site needs the same values in Vercel's environment variables.

## Importing tasks from screenshots

The user sends screenshots (chats, emails, briefs, lists) and expects them in Kairo. To do that:

1. Run `npm run cloud:pull`. It writes the current cloud copy to `data/kairo.json`. Match existing project and client names exactly, and don't re-add tasks that are already there. (If the cloud isn't set up yet, `data/kairo.json` is the dev server's mirror of the open local app.)
2. Work out the target for each item: agency `Project 111` (projects), `IDE` (single workspace, no project), or `Freelance` (clients). If the screenshot doesn't make the agency or project clear, ask before importing.
3. Write one file per batch to `inbox/<yyyy-mm-dd>-<short-slug>.json` in the format described in `inbox/README.md`. Turn action items into tasks with a short imperative title. Put context in `description` and sub-steps in `steps`. Turn background info into notes. Only set `date` or `priority` when the screenshot says so, and resolve relative dates ("Friday") against today. Priorities are `Extra high`, `High`, `Medium`, `Normal`, `Low`.
4. Run `npm run cloud:import`. It applies the inbox to the cloud, moves the files to `inbox/applied/`, and prints what was added. Every open Kairo tab, live or local, picks it up within 20 seconds. Tell the user what was added and where.
   Without cloud credentials, the fallback is the dev bridge: the open local app (`npm run dev`) applies inbox files itself.

Never edit `data/kairo.json` or the cloud data by hand. The inbox is the only way in.
