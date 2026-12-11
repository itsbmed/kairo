# Import inbox

Drop a `.json` file here while `npm run dev` is running and the open Kairo tab adds it right away. Applied files move to `inbox/applied/` together with a `.result.json` that says what was added. A file with a problem stays here, and the app shows what is wrong.

```json
{
  "source": "Screenshot of the Acme Slack thread, Dec 11",
  "items": [
    {
      "type": "task",
      "agency": "Freelance",
      "project": "Acme",
      "title": "Swap the hero image",
      "description": "Use the one from the shared folder.",
      "status": "Inbox",
      "priority": "High",
      "date": "2026-12-15",
      "tag": "Website",
      "steps": ["Export at 2x", "Check on mobile"]
    },
    {
      "type": "note",
      "agency": "IDE",
      "title": "Call with the team",
      "body": "They want weekly updates on Fridays."
    }
  ]
}
```

- `agency`: `Project 111`, `IDE` or `Freelance` (an unknown name creates a new agency).
- `project`: the project (Project 111) or client (Freelance). It is created if it doesn't exist yet. IDE has no projects, so leave it out.
- Task fields besides `title` are optional: `status` is `Inbox`, `In progress`, `Waiting` or `Done`; `priority` is `High`, `Medium` or `Low`; `date` is `YYYY-MM-DD`.
- A task with the same title already in that project is skipped, so a file can safely be dropped twice.
