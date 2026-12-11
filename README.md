# Kairo

A calm workspace for keeping client requests, feedback, and fixes moving across agencies.

## Get started

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Add, edit, search, filter, and complete requests from the dashboard. The initial requests are examples and can be edited or deleted.

Data is stored in this browser's local storage. It stays on this device and browser, and can be lost if browser data is cleared. This first version has no account, sync, or shared access.

Run `npm run build` to create a production build.

## Working with requests

Use the checklist to break a request into steps, or set it to Waiting while you need a reply. The overview highlights upcoming deadlines and overdue work. Export a JSON backup from the sidebar and restore it in another browser to move your data. Restoring replaces the current browser's data; export first if you need to keep it.

## Deploying on Vercel

Import the GitHub repository as a Vite project. Vercel's default build command (`npm run build`) and output directory (`dist`) work without additional configuration. Each visitor's requests remain in their own browser; deployment does not add a shared database or cross-device sync.
