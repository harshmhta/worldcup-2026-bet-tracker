# Golazo — North America '26 Bet Tracker — Design Spec

_Date: 2026-06-11 (tournament opening day)_

A local-first, single-user web app to track football bets across the summer 2026
North America tournament, pull public market data from BetsAPI (bet365 reseller),
and get betting recommendations from Claude Fable.

## Goals

- Track every bet: stake, odds (incl. bet365 **boosted** offers), settlement, and net P&L.
- Pull public **fixtures, odds, and results** from BetsAPI; auto-settle pending bets from results.
- Enter bets manually **or** by uploading a bet-slip **screenshot** that Claude parses.
- A **recommendation engine** (Claude Fable) that produces **value picks** and **post-mortem** feedback, given bankroll + bet history + live odds + uploaded screenshots.
- Graphs/stats: P&L curve, ROI, win rate, boosted-vs-regular performance, stake distribution.
- Heavily themed to the tournament — without infringing FIFA trademarks.

## Non-goals / hard constraints

- **No API can return the user's placed bets.** BetsAPI resells bet365 *market* data only — no account/slip/balance endpoint. The user's bets are stored locally; results-matching settles them. This is the central design fact.
- Single user, runs locally. Secrets live in `.env`, data in local SQLite.

## Branding & legal (verified)

FIFA aggressively protects its marks. We must **not** reproduce: the official 2026 emblem,
the World Cup Trophy image, the "FIFA"/"FIFA World Cup"/"World Cup 26" wordmarks, the
mascots (Maple, Zayu, Clutch), or the official typeface/posters.

**Our approach:** an original identity — app name **"Golazo"**, a generic football/pitch
motif, public-domain national flags (FlagCDN, ISO 3166-1 alpha-2), host-nation colors,
pitch-green + trophy-gold palette, and a clear **"unofficial, not affiliated with FIFA"**
disclaimer in the footer. We refer to the event only descriptively ("North America, summer 2026").

### Palette (dark sportsbook)

| Hex | Role |
|---|---|
| `#0A0E14` | App background |
| `#121823` | Card surface |
| `#1E2733` | Borders / elevated |
| `#2E7D32` | Pitch green (primary) |
| `#43B649` | Win / success |
| `#F0B323` | Trophy gold (accent) |
| `#C8102E` | Loss / live red |
| `#0A3161` / `#B31942` | USA navy / red |
| `#006847` / `#CE1125` | Mexico green / red |
| `#F5F7FA` / `#8A94A6` | Text / muted text |

**Fonts (Google):** Anton (hero numerals), Oswald (headings/scoreboard), Inter (body + tabular odds).

## Architecture

Next.js (App Router) full-stack, TypeScript, Tailwind, better-sqlite3, Recharts,
`@anthropic-ai/sdk`.

```
src/
  lib/
    types.ts            # domain types (Bet, BetLeg, Fixture, OddsQuote, Recommendation)
    odds.ts             # decimal<->american/fractional, EV, Kelly, USD format
    db/                 # schema.sql + index.ts + bets.ts + bankroll.ts + fixtures.ts
    betsapi/            # pluggable market-data adapter (BetsAPI contract)
    claude/             # Claude Fable client + rec-engine + screenshot parsing
  data/                 # seed reference data (groups, fixtures, teams+flags)
  app/                  # pages + API routes
```

### Data lanes (kept separate)

1. **Your bets** → manual entry or screenshot parse (Claude vision). Boosted bets store both boosted + original odds.
2. **Market data** → BetsAPI adapter: fixtures, odds, results. Results auto-settle pending bets.
3. **Recommendations** → Claude Fable over bankroll + history + live odds + screenshots.

### Money model

Odds stored as **decimal** internally; displayed **American** (toggleable). A bankroll
ledger (`bankroll_entries`) is the source of truth for balance — placing a bet writes a
`stake` debit; settling writes a `payout` credit (idempotent re-settlement). Daily budget
default **$25**, editable in-app. Starting bankroll seeded from `.env`.

## BetsAPI contract (verified against docs)

- Base: `https://api.b365api.com` (backup `https://api.betsapi.com`), auth `?token=…`, soccer `sport_id=1`.
- Aggregated: `/v3/events/upcoming`, `/v3/events/inplay`, `/v3/events/ended`, `/v3/league`, `/v1/event/view`.
- bet365 odds: `/v1/bet365/upcoming` (get FI) → `/v3|v4/bet365/prematch` (FI), `/v1/bet365/inplay` → `/v1/bet365/event`.
- Envelope `{success, pager, results[]}`; event has `id, time(epoch), time_status, league, home, away, ss(score)`.
- **Gotcha:** bet365 FI ids ≠ aggregated `/v3/events/*` ids — don't join them.
- Paid service (~$10/mo, no free token), 3,600 req/hr default → poll-and-cache.

The adapter is isolated behind a `MarketDataProvider` interface so a different reseller
(e.g. a RapidAPI listing) can be swapped in by writing one file. When no token is set, a
**seed/offline provider** serves the real reference fixtures so the app is fully usable.

## Claude Fable rec engine

Model `claude-fable-5`. Three operations:

- **Value picks** — given live odds + fixtures + bankroll + daily budget, returns `Recommendation[]` with model probability, edge (EV/$1), suggested stake (≤ daily budget, fractional-Kelly capped), confidence, rationale. Forced to structured JSON via tool use.
- **Post-mortem** — given settled bet history (+ optional screenshots), returns pattern feedback and leaks.
- **Screenshot parse** — vision: bet-slip image → structured `NewBet` (legs, market, selection, odds, stake, boost).

Recommendations are saved to a `recommendations` audit table.

## Pages

- **Dashboard** — bankroll, total staked/returned, net P&L, ROI, win rate, today's budget used vs. remaining (editable), P&L curve, today's fixtures.
- **Bets** — history (filter by status), add-bet form, screenshot upload→parse, manual/auto settle, parlays.
- **Fixtures & Odds** — real WC schedule by group/day with live odds; click a market to prefill a bet.
- **Recommendations** — "Get value picks" + "Post-mortem", with screenshot upload for context.
- **Stats** — P&L curve, ROI by market, win rate by type, boosted-vs-regular, stake distribution.

## Real reference data (verified opening fixtures)

- **Jun 11** (Group A): Mexico v South Africa — *Mexico City Stadium (Estadio Azteca)*; South Korea v Czech Republic — Estadio Akron, Guadalajara.
- **Jun 12**: Canada v Bosnia & Herzegovina (Grp B, BMO Field, Toronto); United States v Paraguay (Grp D, SoFi Stadium, LA).
- **Jun 13** (Group C): Brazil v Morocco (MetLife); Haiti v Scotland (Gillette).

All 12 groups A–L and 48 teams seeded with ISO flag codes. Final: Jul 19, MetLife Stadium.

## Testing / verification

`npm run typecheck` + `npm run build` must pass. DB initializes and seeds. Adapter falls
back to offline seed data with no token. App boots and renders all pages with seed data.
