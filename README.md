# ⚽ Golazo — North America '26 Bet Tracker

A local-first, single-user web app to track your football bets for the summer
2026 North America men's tournament, pull public market data, and get betting
recommendations from **Claude Fable**.

> Unofficial personal project. **Not affiliated with, endorsed by, or sponsored
> by FIFA.** National flags are public domain (FlagCDN). Bet responsibly.

## What it does

- **Track every bet** — stake, odds, settlement, and net P&L. Handles **boosted**
  bet365 offers (stores both the boosted and original odds) and multi-leg parlays.
- **Enter bets two ways** — a manual form, or **upload a bet-slip screenshot** and
  let Claude parse it into a structured bet you can review and save.
- **Market data via BetsAPI** — fixtures, odds, and results. Finished results
  **auto-settle** your pending bets. Works fully offline with the real 2026
  schedule + illustrative odds until you add a token.
- **Recommendation engine (Claude Fable)** —
  - **Value picks**: analyzes live odds + your bankroll + history and flags +EV
    spots with a suggested stake (capped to your daily budget).
  - **Post-mortem**: reviews your settled history for patterns and leaks.
  - Both accept **screenshot context** you upload.
- **Stats & graphs** — bankroll curve, ROI, win rate, profit/stake by market,
  boosted-vs-regular, singles-vs-parlays, and an editable daily budget.

## The honest caveat about "placed bets"

**No API — bet365's or any third party's — can return your own placed bets.**
BetsAPI resells bet365 *market* data only (fixtures, odds, results); it has no
account/slip endpoint. That's why your bets are entered manually or via
screenshot parsing, and results-matching settles them. This is by design.

## Setup

```bash
npm install
cp .env.example .env     # then fill in your keys (optional to start)
npm run dev              # http://localhost:3000
```

The app works immediately with **no keys** — it seeds the real 2026 group draw
and serves illustrative odds. Add keys to unlock the live features:

| Variable | What it unlocks |
|---|---|
| `BETSAPI_TOKEN` | Live bet365 fixtures/odds/results (get one at betsapi.com) |
| `ANTHROPIC_API_KEY` | The Claude Fable rec engine + screenshot parsing |
| `STARTING_BANKROLL_USD` | Your opening bankroll (default 500), seeded on first run |
| `DAILY_BUDGET_USD` | Your daily budget (default 25), editable in-app |

> The bankroll/budget env vars seed the DB **once**. To re-seed, delete
> `data/tracker.db` and restart.

## Adding your already-placed Day 1 bets

Open **Bets → + Add bet**. Either upload the slip screenshot (Claude fills the
form) or type it in. For a boosted bet, tick **Boosted** and enter the original
pre-boost odds so the stats can show the edge the boost gave you. Link a leg to
a real fixture by using the same `event_id` shown on the Fixtures page, and the
result will auto-settle it on the next sync.

## Architecture

```
src/
  data/        real verified WC2026 teams + groups + opening fixtures
  lib/
    db/        SQLite schema + bets/bankroll/fixtures/settlement repos
    betsapi/   pluggable MarketDataProvider (live BetsAPI + offline seed)
    claude/    Claude Fable client + rec engine + screenshot vision
    odds.ts    decimal<->american/fractional, EV, Kelly
  app/         App Router pages + /api routes
  components/  Nav, Logo, Flag, charts, forms, UI primitives
```

The BetsAPI adapter sits behind a `MarketDataProvider` interface — to use a
different data reseller (e.g. a RapidAPI bet365 listing), implement that one
interface and swap it in `src/lib/betsapi/index.ts`.

The full design spec is in [docs/](docs/2026-06-11-golazo-bet-tracker-design.md).

## Scripts

- `npm run dev` — dev server
- `npm run build` / `npm run start` — production build + serve
- `npm run typecheck` — `tsc --noEmit`
