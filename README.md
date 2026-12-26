# MINI CRM

A small, local app for job opportunities, recruiters and follow-ups. No login, no cloud.

## Start

Double-click `start-minicrm.bat`. The first run installs and builds; after that it opens straight away at
http://localhost:4822. Keep its window open while you use the app. Needs Node.js 24 or newer.

Or from a terminal: `npm install`, `npm run build`, `npm start`.

## Your data

Everything is in one SQLite file, `data/minicrm.db`. Copy it, or use Settings > Download backup, to keep a safe copy.
Restoring a backup replaces everything, and first saves the current database to `data/backups`.
CSV import only adds rows. A row whose Record ID already exists is skipped, never overwritten.

## Follow-ups

Ticking Applied turns the row gray and sets the follow-up date to 2 days (48 hours) later, unless a later date is already set.
When that date arrives the row is highlighted. Clear Follow-up, or pick a new date, once you have followed up.

## Shortcuts on Add entry

- Ctrl+S: save and open the table
- Ctrl+Enter: save and start another

## Development

- `npm run dev`: app with live reload at http://localhost:5173
- `npm test`: tests for the server, text extraction and CSV
- `npm run build`: type-check and build. Run it after changing the code, since `npm start` serves the build.

| Folder | Contents |
| --- | --- |
| `server/` | Express API and SQLite storage |
| `shared/types.ts` | Fields shared by the server and the app |
| `src/pages/` | The four pages |
| `src/lib/extract.ts` | Rules that fill fields from pasted text |

Settings can be overridden with the `PORT` and `MINICRM_DB` environment variables.
