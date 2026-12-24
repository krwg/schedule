# status.json public API

**Endpoint:** https://krwg.github.io/schedule/status.json  
**Schema:** https://krwg.github.io/schedule/status.schema.json  

Static JSON generated on every GitHub Pages deploy (including the ~6h cron). Use it for Discord / Telegram bots, widgets, or README badges — not for sub-minute live countdowns (open the site for that).

A fork changes the host and path in [`calendar.config.json`](../calendar.config.json) (`site.siteUrl`). The URLs below are the personal deployment of this repository.


## Versioning

- Field `version` is an integer. Current: **1**.
- **Additive** fields may appear without a bump.
- **Renames / removals / meaning changes** of existing fields bump `version`.
- Consumers should ignore unknown fields.

## Freshness

| Signal | Meaning |
| --- | --- |
| `generatedAt` | ISO timestamp of this file build |
| `refreshHintHours` | Hint (6) — Pages cron regenerates about this often |
| HTTP cache | Set by GitHub Pages CDN; SW uses network-first with offline fallback for the app |

Do not assume second-level freshness. Poll at most every few minutes; prefer the site for live UI.

## Fields (v1)

| Field | Type | Notes |
| --- | --- | --- |
| `version` | number | API version |
| `generatedAt` | string | ISO-8601 UTC |
| `timezone` | string | IANA, e.g. `Europe/Moscow` |
| `timezoneLabel` | string | Human label |
| `today` | string | `YYYY-MM-DD` in that timezone |
| `state` | `"working"` \| `"off"` | Snapshot at generate time |
| `title` | string | Short English status line |
| `description` | string | Longer English line |
| `ogTitle` / `ogDescription` | string | Same text used for Open Graph |
| `current` | object \| null | Active shift `{ date, start, end }` if on duty |
| `next` | object \| null | Next start `{ date, start, end }` if off (or upcoming) |
| `url` | string | Site home |
| `statusUrl` | string | This endpoint |
| `refreshHintHours` | number | Suggested re-fetch cadence |

`start` / `end` are wall-clock `HH:mm` in `timezone` (overnight shifts end the next calendar morning).

## Examples

```bash
curl -sS https://krwg.github.io/schedule/status.json | jq '.state, .title, .current, .next'
```

```js
const s = await fetch('https://krwg.github.io/schedule/status.json').then((r) => r.json())
if (s.version !== 1) throw new Error(`unsupported status API ${s.version}`)
console.log(s.state === 'working' ? s.current : s.next)
```

Embed the live card in an iframe (not the JSON):

```html
<iframe
  src="https://krwg.github.io/schedule/?embed=1"
  title="When I work"
  width="360"
  height="160"
  style="border:0;border-radius:12px"
></iframe>
```
