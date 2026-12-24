<div align="center">

# schedule

**A portable launcher for a personal work calendar, and the live schedule of [@krwg](https://github.com/krwg).**

[**Open the author's calendar → krwg.github.io/schedule**](https://krwg.github.io/schedule/)

[![Live](https://img.shields.io/badge/GitHub%20Pages-live-0A7F6C?style=flat-square)](https://krwg.github.io/schedule/)
[![Release](https://img.shields.io/github/v/release/krwg/schedule?style=flat-square)](https://github.com/krwg/schedule/releases)
[![TypeScript](https://img.shields.io/badge/TypeScript-Vite-3178C6?style=flat-square)](./package.json)
[![Launcher](https://img.shields.io/badge/launcher-%5B1.3.0%5D-111111?style=flat-square)](https://github.com/krwg/schedule/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey?style=flat-square)](./LICENSE)

<img src="./docs/screenshot-dark.png" alt="When I work — month view, dark theme" width="820">

<img src="./docs/screenshot-launcher.png" alt="schedule launcher with the live calendar preview" width="820">

[Русская версия](./README.ru.md)

</div>

---

## What this is

**schedule** is a launcher. You download it, fill in your own roster, and get a personal calendar like the author's:

**[https://krwg.github.io/schedule/](https://krwg.github.io/schedule/)**

That page is still the personal 2/2 night calendar of [@krwg](https://github.com/krwg). Guests see the same UI as before. The launcher does not turn that site into a shared demo.

With the launcher you can:

1. Create a folder for your schedule files.
2. Walk through name, timezone, roster, holidays, languages, and site title.
3. Preview the same calendar that GitHub Pages will serve.
4. Publish the site and open the link to your own schedule.

Step-by-step: **[docs/GUIDE.md](./docs/GUIDE.md)** · [Русский гайд](./docs/GUIDE.ru.md).

## Create your own schedule

The ordinary path does not require editing TypeScript.

1. Open [Releases](https://github.com/krwg/schedule/releases) and download the portable launcher **[1.3.0]**.
2. Run it on Windows 10/11 (32-bit or 64-bit), Linux, or macOS 12+.
3. Click **Create your schedule** and fill the wizard. The launcher itself is available in Russian and English.
4. On the home screen, open a config, add duties, events, sick leave, or vacation, then publish to GitHub Pages.
5. Open the link the launcher returns.

`basePath`, `siteUrl`, `storagePrefix`, and `repoUrl` stay out of the form. The launcher fills them from the repository link.

If you prefer the repository instead of the binary:

1. Fork [krwg/schedule](https://github.com/krwg/schedule).
2. Copy `calendar.config.example.json` to `calendar.config.json` and fill the fields, or run `npm run setup`.
3. Push `main` and enable GitHub Pages with GitHub Actions.

Field-by-field notes: [docs/CONFIG.md](./docs/CONFIG.md).  
Module map: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

## What the site answers

One question: **am I on shift right now, and when does that change?**

Friends, family, and colleagues open a link instead of asking in chat.

- **Live status** — Working / On duty / Off duty with a countdown to the next change, down to the millisecond. While on shift or duty, remaining time fills the status card.
- **Three views** — month, week, day. Month marks work days with a teal pill under the date.
- **Duties** — yellow marks, independent of the cycle.
- **Events** — colored marks with a title.
- **Sick leave and vacation** — translucent fills on the day, so an absence is visible without changing the roster.
- **Languages** — the launcher chooses the set; the visitor picks one in Settings. The site includes English, Russian, and the other packs in the config.
- **Themes** — light, dark, or follow the system.
- **Winter** — Auto (Nov–Feb in `profile.timezone`), Winter, or Off.
- **Holidays** — custom dates, Russian, European, or American packs.
- **Shareable links** — `?lang=ru&date=2026-12-01`
- **Embed** — `?embed=1`
- **ICS subscription** — `/shifts.ics`, plus a one-shot download
- **PWA** — Add to Home Screen; offline uses the last cached shell
- **Timezone-explicit** — always labelled from `profile.timezoneLabel`

In site Settings, the line “The schedule was created with schedule” links to this repository.

<p align="center">
  <img src="./docs/screenshot-day.png" alt="Day view with live timeline" width="820">
</p>

## The author's schedule rule

The shipped instance is a **2/2** rotation, overnight **21:00 → 09:00**. Those values are data, not constants in the engine. Change `pattern.start`, `pattern.end`, `pattern.anchorDate`, and `timeOverrides` in the config.

Overnight shifts make “which day am I working?” ambiguous, so the rule stays explicit:
**a calendar day belongs to the shift that starts on it.** The morning after a shift is still on duty until `end`, even though that calendar day is marked as a day off.

The published window auto-extends to at least **12 months ahead** of today, so `until` does not need yearly hand edits.

`npm run validate:schedule` checks the schema rules and override coherence. Adding an override: [CONTRIBUTING](./.github/CONTRIBUTING.md#editing-the-calendar).

The launcher also offers other rosters: 5/2 weekdays, 6/1, cycles such as 1/3 and 3/3, 7/7 rotations, and an irregular date list. In the launcher, 5/2 means Monday–Friday.

## Modules

```
calendar.config.json     the author's live calendar; a fork replaces this file
calendar.config.example.json
src/config/              load, types, validation, storage keys, Pages paths
src/engine/              roster patterns, timezone math, status, ICS, seasons, holidays
src/i18n/                site copy
src/site/                React calendar
src/setup/               web form for calendar.config.json
src/publish/             status.json, ICS, manifest, service worker, HTML meta
launcher/                Tauri + React portable launcher, Russian and English
scripts/                 thin CLIs: validate, prepare, inject OG, launcher site bundle
docs/                    guides, config reference, architecture
```

Generators no longer reimplement the shift engine. `scripts/prepare.ts` imports `src/engine` and `src/publish`.

## Tech

| Layer | Choice |
| --- | --- |
| Calendar UI | React 19 + TypeScript, Vite static output |
| Launcher | Tauri 2 + React, portable binaries |
| Source of truth | [`calendar.config.json`](./calendar.config.json) |
| Deploy | GitHub Pages via GitHub Actions |
| Lint / unit | oxlint, Vitest (`npm test`) |
| Visual | Playwright snapshots on `krwg/schedule` |
| Offline / PWA | generated `manifest.webmanifest` + `sw.js` |
| Social / status API | versioned [`status.json`](https://krwg.github.io/schedule/status.json) ([docs](./docs/status-api.md)) |
| Calendar feed | `public/shifts.ics` regenerated on deploy / 6h cron |

### Status API

```bash
curl -sS https://krwg.github.io/schedule/status.json
```

Stable `version` field (currently `1`). Regenerated on deploy / ~6h cron — not a live clock.

## Development

```bash
npm install
npm run validate:schedule
npm test
npm run dev
npm run launcher:ui
npm run build
npm run test:e2e
```

`npm run dev` and `npm run build` first run `prepare:site`, which writes status, ICS, the manifest, and the service worker from the config.

Vite `base` comes from `site.basePath`. A local production build served from `/` will look broken if that path is `/schedule/`. Use `npm run dev` or `vite preview`.

Launcher UI without the desktop shell: `npm run launcher:ui`, then open `http://localhost:1420/`.

<details>
<summary>Windows: bundler blocked?</summary>

WDAC can block Vite/Rollup native binaries on some Windows setups. The production build runs in CI (GitHub Actions), so you can rely on that, or use `npm run dev`.

</details>

## Limits of this template

- One profile and one published window. This is not a multi-user roster.
- Playwright snapshots in this repo freeze the personal dates and overrides. A fork that changes those dates should regenerate snapshots.
- The live calendar keeps `storagePrefix` `kogda` and ICS identity `when-i-work` so existing visitors and subscribers stay on the same calendar.

## Releases

Versioned in [CHANGELOG.md](./CHANGELOG.md). The next published launcher and project version is **[1.3.0]**. Commit messages use the bracket form `[1.3.0]`; the git tag itself is `1.3.0`.

## License

MIT, see [LICENSE](./LICENSE). The live site remains a personal calendar because the config still contains personal schedule data.

Reporting a bug or a vulnerability: [CONTRIBUTING](.github/CONTRIBUTING.md) and [SECURITY](.github/SECURITY.md).
