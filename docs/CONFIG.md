# calendar.config.json

This is the only file a fork needs to edit. The live site of this repository keeps the personal values below so [krwg.github.io/schedule](https://krwg.github.io/schedule/) stays the same calendar. The ordinary way to write this file is the portable launcher [1.3.0] from [krwg/schedule releases](https://github.com/krwg/schedule/releases).

Copy-and-fill walkthrough: [GUIDE.md](./GUIDE.md) · [GUIDE.ru.md](./GUIDE.ru.md).

A blank-ish starting point is [`calendar.config.example.json`](../calendar.config.example.json). Copy it over `calendar.config.json`, then fill every personal field.

A form is also available: `npm run setup`, then open `setup.html` under the Vite base path. Checkboxes toggle GitHub, seasons, holidays, PWA, and ICS. Duties and overrides can be added as rows. Local `npm run dev` can write `calendar.config.json`; otherwise download the file.

Validate with:

```bash
npm run validate:schedule
```

Schema: [`schemas/calendar.schema.json`](../schemas/calendar.schema.json).

## meta

| Field | Meaning |
| --- | --- |
| `version` | Config schema version. Current: `8`. |
| `demo` | `true` in the example file, `false` on a real published calendar. |

## site

These fields used to be hardcoded in Vite, `index.html`, the manifest, the service worker, ICS, and Playwright.

| Field | Meaning |
| --- | --- |
| `title` | Document title, PWA name, ICS calendar name, default OG title. |
| `shortName` | PWA `short_name`. |
| `description` | Base description. Timezone label is appended for HTML/OG. |
| `basePath` | Vite `base` and PWA scope. Must be `/` or `/repo-name/`. |
| `siteUrl` | Absolute site root, with trailing slash. Used by status.json and OG image URLs. |
| `repoUrl` | Optional source repository URL. |
| `storagePrefix` | Prefix for `localStorage` / `sessionStorage` keys (`theme`, `lang`, `hours`, `season`, avatar cache). Keep the personal prefix if existing visitors should keep their prefs. |
| `icsFileName` | Download name for the one-shot ICS export. |
| `prodId` | ICS `PRODID`. |
| `uidHost` | Host part of ICS UIDs (`YYYY-MM-DD@uidHost`) and the PWA cache name. Changing it after people subscribed creates a new calendar identity. |
| `themeColor` | Manifest theme color. |
| `ogImage` | File name under the site root, usually `og-card.jpg`. |

## profile

| Field | Meaning |
| --- | --- |
| `name` | Display name. |
| `github` | Optional login for the profile link and avatar fetch. Omit it or leave it empty to hide GitHub. |
| `avatarUrl` | Optional CDN URL. Used even without GitHub. If omitted and `github` is set, the site asks the GitHub API. |
| `headline` | String or `{ "en", "ru" }`. |
| `timezone` | IANA zone for all shift math. |
| `timezoneLabel` | Human label shown in the sidebar and status API. |

## pattern

| Field | Meaning |
| --- | --- |
| `type` | Roster kind: cycle labels such as `"2/2"` or `"1/3"`, weekdays `"5/2"` / `"6/1"` / `"weekdays"`, or `"dates"` for an irregular list. The live personal calendar stays `"2/2"`. |
| `anchorDate` | A known work-start day. The cycle is counted from this date, including backward. |
| `workDays` / `offDays` | Cycle lengths. The shipped instance uses `2` and `2`. |
| `start` / `end` | Default times, `HH:mm`. If `end` is after `start`, the shift ends the same day. If `end` is earlier or equal, the shift is overnight. |
| `from` | First published start date, inclusive. |
| `until` | Exclusive end of the hand-authored window. The engine extends the horizon to at least 12 months ahead. |
| `note` | Optional comment for humans. Ignored by the engine. |

A calendar day belongs to the shift that **starts** on it. An overnight shift that starts on day D and ends at `end` on D+1 is still active on the morning of D+1. That morning is a stripe when D+1 is not itself a start. A daytime shift does not paint the next morning.

## duties

Array of `{ date, start, end }`. Duties are independent of the 2/2 cycle and render in yellow. The same start / morning-tail rule applies: the start day is yellow fill, the morning after an overnight duty is a yellow stripe.

```json
"duties": [
  { "date": "2026-12-24", "start": "09:00", "end": "18:00" }
]
```

Use `[]` when there are no duties.

## absences

Array of `{ date, kind }`. `kind` is `sick` or `vacation`. They do not change the shift cycle. The day is filled with a translucent sick or vacation color so the absence is visible on the date. In the winter theme they also use snowflakes in the sick or vacation color.

```json
"absences": [
  { "date": "2026-12-24", "kind": "sick" }
]
```

## marks and events

`marks` is an array of `{ id, color, label }`. `color` is `#RGB` or `#RRGGBB`.

`events` is an array of `{ date, mark, title?, start?, end? }`. The month grid shows colored dots. Events do not change the working / duty status.

## timeOverrides

Map of work-start dates to `{ start, end }`.

Rules enforced by validation:

- the key is a real `YYYY-MM-DD`
- the date is a work-start under the pattern
- the date lies in `[from, until)`
- times are `HH:mm`
- the override is not equal to the default pattern times

```json
"2027-11-30": { "start": "19:30", "end": "07:30" }
```

## settings

| Field | Meaning |
| --- | --- |
| `weekStartsOn` | `1` Monday, `0` Sunday. |
| `languages` | Languages the site Settings menu may offer. The launcher picks the set; the visitor picks one. |
| `themes` | Theme modes the site may offer: `auto`, `light`, `dark`. |
| `holidayPack` | `custom`, `none`, `us`, `eu`, or `ru`. |

## features

| Field | If `false` |
| --- | --- |
| `seasons` | No winter marks, ambient snow, or season menu. |
| `holidays` | Holiday marks are not drawn, even if `holidays` is non-empty. |
| `pwa` | Service worker is not registered. `prepare:site` skips writing the manifest and SW. The personal instance keeps this `true`. |
| `ics` | Settings hides ICS copy/download. |

## holidays

Array of `{ id, month, day, mark, title: { en, ru } }`.

`mark` is `"tree"` or `"spark"`. The shipped instance marks 1 January and 31 December.

## What you do not edit for a fork

- `src/**` — engine, UI, publish
- `vite.config.ts` — reads `basePath`
- `index.html` — placeholders filled at build
- `public/manifest.webmanifest`, `public/sw.js`, `public/status.json`, `public/shifts.ics` — generated by `npm run prepare:site`
- Playwright `baseURL` — reads `site.basePath`

If Playwright snapshots fail after you change dates or overrides, regenerate them. The snapshots in this repo belong to the personal calendar.
