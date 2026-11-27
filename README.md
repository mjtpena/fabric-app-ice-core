# Ice Core

Compete against your own baseline: points reflect effort relative to your normal, with robust statistical checks for implausible days, and teams scored by per-member mean so team size never helps or hurts.

![Screenshot](apps/ice-core/docs/screenshot.png)


## This repository

```text
apps/ice-core/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

Workplace step challenges routinely fail in three ways: the marathon runner wins every year, a single 71,000-step watch-in-the-dryer reading skews the leaderboard, and colleagues returning from injury during the baseline weeks opt out because they cannot catch up. Ice Core applies robust statistics (14-day personal median clamped to `[3,000, 14,000]`, provisional `0.8 × cohort median` when fewer than 7 baseline days exist, a `20`-point daily cap at `2×` baseline, `> 60,000` steps or `> 200` steps/min implausibility gates, and a `median + 5 × MAD` robust spike cap) so every participant competes on effort relative to their own normal.

## What it looks like

The home screen is **The Core Rack** — a cold-room brushed-steel rack of translucent cylindrical ice cores arranged across four team shelves. Each logged day forms a disc of ice whose thickness equals that day's points: clear ice at baseline, luminous blue-white above baseline, cloudy grey below it, a dark dust band for a flagged day, and a thin air gap for a missed day, with a brushed-steel collar ring marking your normal.

- **Lenses (`1`–`5`):** Points, Ratio to baseline, Flags, Team, Streak.
- **View as (`V`):** Referee or Participant.
- **Tools:** **Field Log** (log yesterday or today with live plausibility check), **Core Lab** (personal core strata and 14-day baseline chart), **Referee Desk** (flagged dust-band queue with evidence and immutable rulings), **Team Rack** (size-independent team standings), **Baseline Sheet** (interactive worked-example calculator), and **About**.
- **Fallbacks:** Three.js WebGL is lazy-loaded; `?nowebgl` and WebGL-unavailable environments render a full SVG stacked-column core rack with the same strata, baseline ring, and click-to-inspect tube, plus an accessible List view (`L`) and reduced-motion support.

## Prerequisites

- Microsoft Fabric Apps workload enabled in a Fabric workspace on a capacity with Edit permission.
- Node.js 20+ (Node 24 recommended).
- At least one Referee (admin) account to issue rulings on flagged days.

## Run locally

```bash
# From the repository root
npm install

# Run Ice Core in offline demo mode (port 5297, seeded data + persona switcher)
cd apps/ice-core
npm run dev

# Run against local Fabric dev backend
npm run dev:fabric
```

## Deploy to Microsoft Fabric

```bash
cd apps/ice-core
npx rayfin login
npx rayfin up --workspace-id <your-workspace-id>
npx rayfin up status
```

## Seed & making a Referee (admin)

```bash
cd apps/ice-core
npm run seed:fabric -- --admin-email you@org.com
```

The first persona (`Dr. Hannah Lindqvist`) is seeded as the Referee (`isAdmin: true`). In Fabric, assign `isAdmin: true` on the `Person` record for your challenge organiser.

## How it works

### Entities

| Entity | Key fields | Row-level security |
| --- | --- | --- |
| `Challenge` | `id`, `name` (3–60), `kind`, `startsOn`, `endsOn`, `baselineDays`, `organiserSub` | Authenticated read; create/update/delete where `claims.sub.eq(item.organiserSub)` |
| `Participant` | `id`, `challengeId`, `personSub`, `personName` (max 100), `team` (max 40) | Authenticated read; create/update/delete where `claims.sub.eq(item.personSub)` |
| `DayLog` | `id`, `challengeId`, `participantSub`, `day`, `value`, `activeMinutes?`, `source` | Authenticated read; create/update/delete where `claims.sub.eq(item.participantSub)` (`update` excludes `participantSub`, `challengeId`, `day`) |
| `Ruling` | `id`, `dayLogId`, `challengeId`, `organiserSub`, `outcome`, `note?` (max 200), `at` | Authenticated read; create where `claims.sub.eq(item.organiserSub)`; no update/delete |

### Rules & enforcement

All five rules live as pure functions in `src/domain/rules.ts` backed by `src/domain/config.ts`:
1. **Baseline:** 14-day pre-challenge median clamped to `[3,000, 14,000]`; `< 7` days uses `0.8 × cohort median`.
2. **Daily points:** `10 × clamp(value / baseline, 0, 2)` (10 at normal, capped at 20).
3. **Plausibility:** `> 60,000` steps or `> 200` steps/active min scores `0` until cleared; `value > median + 5 × MAD` caps at `1.5 × baseline` (15 pts) until cleared.
4. **Team score:** Mean over members of `totalPoints / daysElapsed` (missing days = 0); members with `< 3` logged days are flagged.
5. **Logging window:** New logs allowed for yesterday or today only; edits lock after 48 hours.

Owner isolation is enforced at the database layer via Rayfin `@role` policies; admin-only Referee gating, logging-window checks, and 48-hour edit locks are enforced in `src/domain/core.ts`.

## Known limits

- The 48-hour edit lock and yesterday/today logging window are enforced in `src/domain/core.ts` rather than in Rayfin row-level policies because the policy DSL does not compare against server clock arithmetic.
- Admin-only Referee checks (`me.isAdmin`) are enforced in `submitRuling` in `src/domain/core.ts`; in production Fabric deployments, pair with a trusted organiser `organiserSub` check.
- Automatic wearable syncing (Apple Health, Garmin, Fitbit) is represented by the `source: 'device'` flag; direct OAuth device connectors are out of scope for this app.

## Later

- Optional wearable webhook ingestion via Rayfin User Data Functions.
- Multi-challenge archive comparing winter and summer core racks side by side.
- CSV export of Referee rulings and final team standings.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 7.5 – Ice Core

**Blurb:**
Workplace step challenges usually crown the marathon runner, stumble over a 71,000-step watch-in-the-dryer day, and leave colleagues returning from injury behind. Ice Core turns every participant into a translucent ice core on a shared cold-room rack, scored strictly against their own 14-day median baseline with a 20-point daily cap, robust spike and plausibility checks for a Referee, and size-independent team averages. Built on Microsoft Fabric Apps with React and Three.js for AI at Work.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
