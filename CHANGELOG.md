# Changelog

## [1.3.0]

- Portable launcher [1.3.0]: Russian and English UI, setup wizard with required fields, schedule library, live Pages preview, GitHub push and Pages setup, automatic updates, and release notes in Markdown
- Windows 10/11 builds for 32-bit and 64-bit, plus Linux and macOS 12+
- Roster templates: 5/2 weekdays, 6/1, cycles such as 2/2, 1/3 and 3/3, weekday picker, and irregular dates
- Duties, colored events, sick leave, and vacation; sick leave and vacation fill the day translucently
- Winter snowflakes follow duty yellow and event colors
- Site languages beyond RU/EN; US/EU/RU holiday packs; optional profile links
- Project home is [krwg/schedule](https://github.com/krwg/schedule); the live calendar is [krwg.github.io/schedule](https://krwg.github.io/schedule/)
- Site settings credit the schedule launcher
- Template split: one `calendar.config.json`, modules for config / engine / i18n / site / publish
- Setup form at `setup.html` writes or downloads `calendar.config.json`
- Copy-and-fill guides in `docs/GUIDE.md` and `docs/GUIDE.ru.md`
- Generators import the TypeScript engine instead of copying overnight math
- MIT license so the repo can be forked as a starter
- The author's published schedule stays the same calendar: name, 2/2 overnight pattern, time overrides, holidays, `storagePrefix` `kogda`, and ICS identity `when-i-work`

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
