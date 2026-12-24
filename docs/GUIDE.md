# Your own schedule from one config

This is the path to your own personal schedule. The author's live calendar at [krwg.github.io/schedule](https://krwg.github.io/schedule/) stays a personal instance and an example, not a template to copy unchanged.

The ordinary path: open [Releases](https://github.com/krwg/schedule/releases), download portable launcher **[1.3.1]**, and run it on Windows 10/11 (32-bit or 64-bit), Linux, or macOS 12+. The launcher UI is Russian or English. It creates its data folder, asks where the GitHub push files should live, and walks through name, roster, a timezone labeled with GMT, Russian, European, or American holidays, languages, and site title. The home screen lets you pick a config, edit it, or create a second one. Preview shows the same calendar that Pages will serve. Then the same window signs in to GitHub, publishes an empty site folder, shows a step log, turns on Pages, and later updates the config on GitHub. `basePath`, `siteUrl`, `storagePrefix`, and `repoUrl` stay out of the form.

The author's live site stays personal. It keeps reading the config in the original repository.

Русская версия: [GUIDE.ru.md](./GUIDE.ru.md).

## What you get

A public page that shows:

- whether a shift is active, and how long until the next change
- month, week, and day views
- English and Russian
- a share link, ICS, and a PWA

The roster is chosen from templates: 5/2 weekdays, 6/1, cycles such as 2/2, 1/3, 3/3 and 1/2, 7/7 rotations, or an irregular date list. In the launcher, 5/2 means Monday–Friday, not a rotating five-on cycle.

## Before you start

- [Node.js 22+](https://nodejs.org/) and npm
- Git, if you copy the repository
- your own roster: a shift-start date, start and end times, and a timezone
- GitHub is optional: for the header badge and for GitHub Pages hosting

```bash
node -v
npm -v
git --version
```

## 1. Copy the repository

Open https://github.com/krwg/schedule

1. Click **Fork**, or **Use this template** if GitHub shows it.
2. Create the repository on your account. Keep `schedule` or pick a name such as `my-shifts`.
3. Clone **your** copy:

```bash
git clone https://github.com/YOUR_GITHUB/YOUR_REPO.git
cd YOUR_REPO
```

## 2. Create your config

The committed `calendar.config.json` is the author's personal roster. Replace it.

Windows PowerShell:

```powershell
Copy-Item calendar.config.example.json calendar.config.json
```

macOS / Linux / Git Bash:

```bash
cp calendar.config.example.json calendar.config.json
```

Edit only `calendar.config.json`.

## 3. Fill in the values

Worked example: Anna, GitHub `anna`, repository `my-shifts`, timezone `Europe/Moscow`, two work days and two off days, shift `21:00` → `09:00`, known start date `2026-12-01`, publish from `2026-11-01`.

### `meta`

```json
"meta": {
  "version": 8,
  "demo": false
}
```

Leave `version` unchanged. Set `demo` to `false` once the roster is yours.

### `site`

```json
"site": {
  "title": "When I work",
  "shortName": "Shifts",
  "description": "Personal work calendar with a live shift status.",
  "basePath": "/my-shifts/",
  "siteUrl": "https://anna.github.io/my-shifts/",
  "repoUrl": "https://github.com/anna/my-shifts",
  "storagePrefix": "anna-shifts",
  "icsFileName": "my-shifts.ics",
  "prodId": "-//my-shifts//EN",
  "uidHost": "my-shifts",
  "themeColor": "#0A7F6C",
  "ogImage": "og-card.jpg"
}
```

| Deploy target | `basePath` | `siteUrl` |
| --- | --- | --- |
| Project site, repo `my-shifts` | `/my-shifts/` | `https://anna.github.io/my-shifts/` |
| User site, repo `anna.github.io` | `/` | `https://anna.github.io/` |

- `basePath` needs a leading and trailing slash, or exactly `/`
- `siteUrl` ends with `/`
- `storagePrefix` is a short ASCII token
- do not change `uidHost` after people subscribe to the ICS feed

`public/og-card.jpg` already exists. Replace it with your own 1200×630 image if you want.

### `profile`

```json
"profile": {
  "name": "Anna",
  "github": "anna",
  "headline": {
    "ru": "Когда я работаю",
    "en": "When I work"
  },
  "timezone": "Europe/Moscow",
  "timezoneLabel": "GMT+3 (Europe/Moscow)"
}
```

`github` is optional. Use the login without `@`. If it is omitted, the header hides GitHub and does not fetch an avatar. Optional `avatarUrl` still works.

`timezone` is an [IANA name](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), not `MSK`.  
`timezoneLabel` is the string guests see in the sidebar.

### `pattern`

```json
"pattern": {
  "type": "2/2",
  "anchorDate": "2026-12-01",
  "workDays": 2,
  "offDays": 2,
  "start": "21:00",
  "end": "09:00",
  "from": "2026-11-01",
  "until": "2028-02-01",
  "note": "Calendar day = shift START."
}
```

1. `anchorDate` is any day the shift **starts**, not the morning after.
2. The cycle counts both ways from that date.
3. `from` is the first published day.
4. `until` is exclusive. The engine extends the horizon to at least 12 months ahead.
5. If `end` is after `start`, the shift is daytime and ends the same day. If `end` is earlier or equal, the shift is overnight and ends the next morning.

A calendar day belongs to the shift that starts on it. The start day or a daytime shift uses the primary color. A morning that only ends an overnight shift is a stripe.

Duties live in `duties` and render in yellow with the same start / morning-tail rule:

```json
"duties": [
  { "date": "2026-12-24", "start": "09:00", "end": "18:00" }
]
```

The author's live calendar keeps `type` as `"2/2"`. A new schedule can use another template from the launcher: `"5/2"`, `"1/3"`, `"dates"`, and the rest of the roster list.

### `timeOverrides`

Same hours every shift:

```json
"timeOverrides": {}
```

A different start day:

```json
"timeOverrides": {
  "2026-12-05": { "start": "20:30", "end": "08:30" }
}
```

Validation rejects an override on an off day, outside the window, with a bad time, or when it merely repeats the default hours.

### The rest

```json
"settings": { "weekStartsOn": 1 },
"features": {
  "seasons": true,
  "holidays": true,
  "pwa": true,
  "ics": true
},
"holidays": [
  {
    "id": "new-year",
    "month": 1,
    "day": 1,
    "mark": "tree",
    "title": { "en": "New Year", "ru": "Новый год" }
  }
]
```

Field reference: [CONFIG.md](./CONFIG.md).

A form is available instead of editing JSON by hand: `npm run setup`, then open `setup.html` under the Vite path. Checkboxes toggle GitHub, seasons, holidays, PWA, and ICS. Duties are rows. Locally the form can write `calendar.config.json`; otherwise download the file into the repo root.

## 4. Check it locally

```bash
npm install
npm run validate:schedule
npm test
npm run dev
```

Open the URL Vite prints. For `basePath: "/my-shifts/"` that is usually:

```text
http://localhost:5173/my-shifts/
```

Confirm your name, GitHub only if you set it, and that `anchorDate` is a shift start.

A blank page is almost always a path mismatch: you opened `/` while the config says `/my-shifts/`.

## 5. Publish on GitHub Pages

```bash
git add calendar.config.json
git commit -m "Add my calendar config"
git push origin main
```

Then: repository **Settings** → **Pages** → Source: **GitHub Actions**. Wait for **Deploy GitHub Pages** and open `siteUrl`.

Forks skip the author's visual snapshots. Unit tests read your config.

## 6. Checklist

- [ ] your repository, not `krwg/schedule`
- [ ] `calendar.config.json` copied from the example and filled in
- [ ] `demo` is `false`
- [ ] `basePath` and `siteUrl` are yours; `github` and `repoUrl` only if you use them
- [ ] `anchorDate` is a shift-start day
- [ ] `npm run validate:schedule` prints OK
- [ ] local page shows your name and days
- [ ] Pages uses GitHub Actions
- [ ] your `siteUrl` opens

## If it failed

| Symptom | Check |
| --- | --- |
| `anchorDate` rejected | date outside `[from, until)` |
| override `non-work-start` | that date is an off day in the cycle |
| unstyled or empty page | URL path does not match `basePath` |
| fallback avatar | `profile.github` |
| red test job | run `npm test` locally and fix the config |
| Pages 404 | enable GitHub Actions as the Pages source, then push again |
| someone else's name | you edited the wrong file or did not push |

## Leave these alone

- `src/**`
- `vite.config.ts`
- `index.html`
- generated files under `public/`

Name, timezone, roster, and site URL live only in `calendar.config.json`.
