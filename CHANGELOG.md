# Changelog

## Unreleased

- Mobile sticky status card no longer shows a square backdrop behind the rounded panel
- Season menu is Auto / Winter / Off only
- Status clock pauses while the tab is hidden; month cells use content-visibility
- Off-duty title: “Не работаю, до начала смены”
- Upcoming as a timeline (next shift bold, later quieter); settings as a gear icon
- Playwright: Nov/Dec 2027 override months (text asserts + screenshots; e2e fails CI on drift)
- status.json public API v1 (`version`, `current`/`next`, schema + docs); generator respects timeOverrides
- Schedule validation: JSON Schema + `npm run validate:schedule` in CI (2/2 override coherence, synced JSON copies)
- Micro-holidays registry: Jan 1 tree, Dec 31 spark; data-driven, easy to extend
- Seasons as a system: Auto + Spring / Summer / Autumn / Winter / Off — light accents, marks, ambient (winter density unchanged)
- PWA: web manifest, 192/512 icons, standalone display; SW caches shell + status (network-first); install notes in README
- Live ICS subscription feed at `/shifts.ics` (CI/cron regenerate, Settings copy link; SW does not cache `.ics`)
- Winter season (Auto Nov–Feb / Winter / Off): snowflakes on work days, ice palette, quiet snowfall

## [1.0.2] — 2026-11-29

- Status progress as animated card background (no bottom strip)
- Human status tip copy (no middots / em-dashes)
- Mobile tip bubble via fixed portal (no clipping)
- Today only when away from today; bottom FAB on mobile
- Month: teal pill under the day instead of full-cell fill
- Light/dark favicons; avatar skeleton; stronger `:active` press
- Document title is only **When I work**
- ICS export in Settings; `?embed=1` compact mode
- Auto-extend schedule horizon (+12 months); optional SW schedule cache
- Playwright visual snapshots; CI status/OG snippet; EN + RU README

## [1.0.1] — 2026-11-29

- GitHub community health: Code of Conduct, Contributing, Security, Support, issue/PR templates
- Status tip + schedule tip behind `?` (hover / tap)
- Settings dropdown (language / theme / copy link)
- Remaining-shift battery bar on **Working**
- Mobile menu label vertically centered; privacy line removed

## [1.0.0] — 2026-11-29

What a guest sees:

- Live **Working / Off duty** status with countdown to milliseconds
- Month, week, and day views for a personal **2/2** night schedule (21:00→09:00)
- English / Russian and light / dark / system theme
- GitHub profile photo in the header; calendar favicon (not the avatar)
- Shareable URL with `lang` and `date`
- Public schedule notice; proprietary license (personal calendar, not a template)

Under the hood: React + TypeScript + Vite, schedule engine tests, GitHub Pages via Actions.
