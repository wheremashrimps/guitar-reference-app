# 🎸 Guitar Reference App

A personal guitar scales and chords reference app with full-text search and practice list builder. Deployable to Railway in minutes.

## What's inside

- **84 scales** — Major, Natural Minor, Harmonic Minor, Melodic Minor, Major Pentatonic, Minor Pentatonic, Blues in all 12 keys — with fret positions and interval formulas
- **40+ jazz chords** — ii-V-I and minor ii-V-i voicings (Dm7, G7, Cmaj7, A7b9, Dm7b5, G7alt, Cm7, Cm6) with multiple positions each
- **Full-text search** — instant SQLite FTS5 search across names, categories, descriptions, intervals, and tags
- **Practice lists** — create named lists, add/remove items, mark items as mastered, track progress
- **Filter by key and type** — quickly narrow to "all D minor scales" or "all dominant chords"

## Local development

```bash
npm install
npm start
# open http://localhost:3000
```

The database is created automatically on first run from the seed data.

## Deploy to Railway

1. Push this folder to a GitHub repository
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub repo
3. Select your repo — Railway auto-detects Node.js
4. Add a **Volume** (so the database persists between deploys):
   - In your service settings → **Volumes** → Add Volume
   - Mount path: `/app/data`
5. Set the environment variable: `DB_PATH=/app/data/guitar.db`
6. Deploy — Railway builds and starts automatically

That's it. The app seeds its own database on the first boot.

## Adding more content

Edit `db/seed.js` and re-run it, or add items directly via the SQLite database. The FTS index updates automatically via triggers.

## Tech stack

- **Node.js** + **Express** — lightweight server
- **better-sqlite3** — fast embedded database with FTS5 full-text search
- **Vanilla JS** — zero-dependency frontend, no build step needed

## Customizing

- Add more chord voicings or scale types in `db/seed.js`
- The `items` table accepts any `type`, `category`, `key_note`, `description`, `intervals`, and `tags`
- Practice list features are fully wired up — create as many lists as you want
