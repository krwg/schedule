# Contributing

This repository is **schedule**: a portable launcher plus the personal calendar of [@krwg](https://github.com/krwg). The live site remains the author's own schedule. See [LICENSE](../LICENSE).

## Before you open anything

1. Check [open issues](https://github.com/krwg/schedule/issues)
2. Use the issue templates (bug / feature)
3. Keep the live site's published schedule intact unless the author asked for a data change

## Bug reports

Use **Bug report**. Include:

- URL and device / browser
- Steps to reproduce
- Expected vs actual
- Screenshots if the calendar UI is wrong

## Feature ideas

Use **Feature request**. Explain the guest-facing value in one short paragraph.

## Pull requests

PRs are optional and reviewed case-by-case. Prefer discussing in an issue first.

```bash
npm install
npm run validate:schedule
npm test
npm run build
```

Do not commit secrets. Do not put extra personal contact data into the config.

## Editing the calendar

Source of truth: [`calendar.config.json`](../calendar.config.json).

JSON Schema: [`schemas/calendar.schema.json`](../schemas/calendar.schema.json).  
Field notes: [`docs/CONFIG.md`](../docs/CONFIG.md).

There is no second schedule copy to keep in sync.

### Add a time override

Night shifts default to `pattern.start` / `pattern.end`. When a start day differs:

1. Confirm the date is a **work-start** day under the pattern (`anchorDate`, `workDays`, `offDays`). Overrides on off days fail validation.
2. Add one entry under `timeOverrides`:

```json
"2027-11-30": { "start": "19:30", "end": "07:30" }
```

3. Do **not** add overrides that merely repeat the default times.
4. Run `npm run validate:schedule`.

### Fork

Copy [`calendar.config.example.json`](../calendar.config.example.json) to `calendar.config.json` and edit that file only. Architecture: [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md).

## Code of conduct

See [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
