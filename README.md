# Oyster

A trading journal I built to figure out which of my setups actually make money.

You log each trade with a setup tag, notes, and a screenshot. Oyster works out your win rate, streaks, and risk numbers, and shows you where you're leaking. Optionally, an AI reviews individual trades and writes a weekly summary. Everything runs locally, so your trades never leave your machine.

I started it in December 2025, and by February 2026 the journal, stats, and AI reviews were working in a private repo. I kept adding to it and published it here in September 2026. The earlier commits are still private because they have my own trade data and chart screenshots in them, so the history here starts with the published version.

![P&L over time on the analytics page, shown with the demo trades](docs/images/pnl-over-time.png)

## What it does

- **Journal:** log, edit, and search trades, with setup tags, notes, and chart screenshots
- **Stats:** win rate, P&L, and streaks, filterable by setup and date range, all computed on the backend
- **Risk metrics:** expectancy, payoff ratio, risk of ruin, and a consistency score
- **Charts:** equity curve, win/loss by setup, and session scorecards
- **AI review (optional):** a short review of any trade, plus a weekly summary that looks for patterns like tilt or FOMO. Output has to match a strict JSON schema, and a daily limit keeps API costs down
- **Import/export:** CSV import with column mapping, CSV export, and an encrypted `.oyster` backup of your whole journal

## Stack

| Part | Tech |
| --- | --- |
| Backend | Python, FastAPI, Pydantic, SQLite |
| Frontend | Next.js, React, TypeScript, Tailwind, shadcn/ui, Recharts |
| AI | OpenAI Responses API with structured outputs |
| Backups | Fernet encryption (AES + HMAC) with a PBKDF2 key |

## Running it locally

You'll need Python 3.11+ and Node 20+.

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # add an OpenAI key if you want the AI features
python -m scripts.seed_demo   # optional: 40 made-up trades to explore with
./run.sh                      # API on http://127.0.0.1:8000
```

**Frontend**

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                   # app on http://localhost:3000
```

The API docs are at http://127.0.0.1:8000/docs once the backend is running.

## Project layout

```
backend/
  app/
    routes/      trades, analytics, and vault endpoints
    storage/     SQLite store, schema, and migrations
    lib/         analytics helpers, CSV import, upload checks
  services/      AI review, weekly summary, rate limits, risk math, vault encryption
  scripts/       demo data seeder
frontend/
  app/           dashboard, trades, and analytics pages
  components/    UI and chart components
  lib/           client-side analytics and API helpers
docs/            trade schema notes
```

## Security

Oyster is meant to run on your own machine, so there's no login. It's still built to be safe with untrusted input:

- The server only listens on `127.0.0.1`, and CORS only allows localhost origins
- Uploaded screenshots are checked by their actual file bytes, capped at 10 MB, and saved under a random name
- Backup imports reject any file that tries to write outside the uploads folder, and cap the unpacked size
- Your current database is backed up before an import replaces it
- Exported CSV cells are escaped so spreadsheet apps can't run them as formulas
- Trade notes are marked as data in the AI prompt, and AI output is rejected if it doesn't match the schema
- Error messages go to the server log, not to the browser

## License

MIT
