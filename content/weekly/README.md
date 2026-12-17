# Weekly projects

Add an entry to `entries` in `log.json` for each weekly project, hackathon or piece of news. The site lists them newest first on `/weekly`, shows the three newest on the home page, and NEXUS can answer questions about them ("what's new?", "what did Ratul build this week?").

```json
{
  "id": "rl-poker-bot",
  "date": "2026-12-20",
  "kind": "weekly",
  "title": "A poker bot trained with self-play",
  "summary": "One or two sentences on what you built and what happened.",
  "links": [{ "label": "Code", "href": "https://github.com/RatChakraborty/...", "kind": "repository" }],
  "projectSlug": "optional-existing-project-slug"
}
```

- `id`: lowercase words joined by hyphens, unique.
- `date`: `YYYY-MM-DD` (or `YYYY-MM` if the day doesn't matter).
- `kind`: `weekly`, `hackathon` or `news`.
- `links`: optional. Each needs `label`, `href` (https, or a `/path` on this site) and `kind` (`repository`, `demo`, `paper`, `docs`, `deck`, `github`, `linkedin`, `x`, `email` or `other`).
- `projectSlug`: optional, links the entry to a full project page under `content/projects`.

To leave one of those experience events off the Weekly page (NEXUS still knows about it), add its `id` to `exclude`.

Hackathons and papers already listed under `events` in `content/experience/experience.json` appear on the Weekly page automatically, so don't add them twice. If the build fails after an edit, the error names the field that's wrong.
