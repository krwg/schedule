# Architecture

The repository is a static React calendar. Runtime data comes from one JSON file. Everything else is a module with a single job.

## Why one config

Before this split, the same personal facts lived in several places:

- schedule JSON copied into `src/data` and `data`
- site URL, title, and `/when-i-work/` in Vite, HTML, PWA, ICS, and Playwright. The live path is now `/schedule/` after the repository rename; the personal ICS identity stays `when-i-work`.
- a second implementation of the shift engine inside the generator scripts

A fork had to hunt those strings. The current rule is: if a value is personal or deployment-specific, it lives in `calendar.config.json`. If a value is behavior, it lives in a module.

## Data flow

```
calendar.config.json
        │
        ├── src/config/load.ts          browser + tests
        ├── scripts/validate-config.ts  CI
        │
        ├── src/engine/*                shifts, status, ICS, time
        │     └── src/site/*            React calendar
        │
        └── src/publish/*               status.json, ICS feed, PWA, HTML
              └── scripts/prepare.ts    writes public/*
                    └── scripts/inject-og.ts  patches dist/index.html after Vite
```

`src/config/load.ts` imports the JSON and asserts it. A broken config fails the unit tests and the site boot, not only the CLI.

## Modules

### `src/config`

- `types.ts` — `CalendarConfig` is a structural superset of `ScheduleFile`. The engine accepts the calendar config without a second mapping step.
- `validate.ts` — schedule shape, 2/2 override coherence, site URLs, feature flags, holiday rows.
- `load.ts` — the browser/test entry. Do not read the JSON from components.
- `storage.ts` — `storagePrefix.key`. The personal instance keeps prefix `kogda` so existing visitors keep theme and language.

### `src/engine`

Pure functions. No React, no `window`, no `fetch`.

- `time.ts` — YMD arithmetic and zoned conversion
- `schedule.ts` — work-start test, day and overnight intervals, duties, live status, ICS serialization
- `hours.ts` / `format.ts` — clock and date labels
- `season.ts` — Nov–Feb winter in the profile timezone
- `holidays.ts` — lookup against a registry passed in by the caller
- `github.ts` — profile and avatar URLs

`urlState` is not here. Query-string helpers need `window`, so they live in `src/site/urlState.ts`.

### `src/i18n`

Copy tables and language detection. Tips use `{start}` so a fork that changes `pattern.start` does not leave a stale `21:00` in the legend.

### `src/site`

The calendar UI. `App.tsx` reads `calendar` once and passes holidays, timezone, and feature flags down. Views do not import the JSON file.

`StatusCard` owns the high-frequency clock (`useNow`). The rest of the tree does not re-render every frame.

### `src/publish`

Build-time strings and payloads:

- `status.ts` — `status.json` from `buildBusyIntervals` / `activeShift` / `nextShift`
- `ics.ts` — subscription body and metadata, using the same `shiftsToIcs` as the in-browser download
- `pwa.ts` — manifest and service worker source
- `html.ts` — `{{SITE_TITLE}}` placeholders and post-build OG injection

No generator reimplements overnight math.

### `scripts`

Thin Node CLIs run through `vite-node` so they can import the TypeScript modules:

| Script | Role |
| --- | --- |
| `validate-config.ts` | Exit 1 on any config issue |
| `prepare.ts` | Write `public/status.json`, ICS, schema, manifest, SW |
| `inject-og.ts` | After `vite build`, write live OG title/description into `dist/index.html` |

## Day and overnight intervals

If `end` is after `start`, the interval ends on the same calendar day. If `end` is earlier or equal, it crosses midnight and ends on D+1.

`activeShift` is `[startMs, endMs)`. After an overnight interval, the morning of D+1 before `end` is still that interval. The month grid paints the start day or a daytime interval in the primary color (yellow for duties) and paints a morning tail as a stripe when that morning is not itself a start.

`duties` are a second interval list. They do not follow the 2/2 cycle. Status prefers an active shift over an active duty.

Setup lives at `setup.html` (`src/setup`). In Vite dev it can PUT `calendar.config.json` through `/__calendar-config`.

### `launcher`

The portable app in `launcher/` is a Tauri 2 shell around a React UI. Russian and English live in `launcher/src/i18n.ts`. The preview iframe renders the same `src/site` calendar. Publish writes the site bundle and pushes it to GitHub Pages.

## Time overrides

Overrides apply only to work-start dates. Validation rejects an override on an off day, because that usually means the 2/2 phase drifted and the author edited the wrong date.

## Horizon

`effectiveUntil` returns the later of `pattern.until` and “today + 12 months”. Generators and the UI both call it, so the ICS feed and the site stay aligned.

## Deploy

GitHub Actions (`.github/workflows/pages.yml`):

1. `npm run validate:schedule`
2. `npm test`
3. `npm run build` → `prebuild` validates and prepares, then `tsc`, Vite, OG inject
4. Playwright against `vite preview` at `site.basePath`
5. Upload `dist` to Pages

The 6h cron exists so `status.json` and the ICS feed stay fresh without a code push.

## Testing

- Unit tests import `calendar` from `src/config/load.ts`, so they lock the published personal config.
- Playwright reads `site.storagePrefix` and `site.basePath` from the same file.
- Snapshots freeze dates that belong to this personal instance.

## What this is not

- Not a multi-tenant roster
- Not an arbitrary shift DSL
- Not a CMS

It is a personal calendar that another person can rebuild with the launcher, or by changing one file.
