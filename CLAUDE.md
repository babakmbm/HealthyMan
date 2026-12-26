# Working in this repository

HealthyMan is a single-page training and nutrition log that runs as a Claude
artifact. Read this before changing anything.

## Layout

```
src/app.html            the entire application — markup, styles, one script
src/config.example.js   committed defaults; documents the config shape
src/config.js           personal settings, untracked
build.py                wraps src/app.html in the artifact skeleton -> dist/
tests/fixtures.js       stand-in for the artifact runtime
tests/smoke.mjs         ten end-to-end cases, Playwright, phone viewport
tests/screenshots.mjs   regenerates docs/screenshots
```

## The loop

```bash
python3 build.py && node tests/smoke.mjs
```

Never edit `dist/index.html`; it is generated. Edit `src/app.html` and rebuild.

`src/app.html` is a fragment, not a document — no `<!doctype>`, `<html>`,
`<head>` or `<body>` tags. `build.py` adds the skeleton the artifact runtime
expects, and that skeleton must stay byte-identical to what the platform
serves or a republish will nest one document inside another.

## Rules that are easy to break

**Everything personal goes in `config.js`.** Injuries, macro targets, external
links, the weekday schedule. If you find yourself typing a real body weight, a
diagnosis or a private URL into `src/app.html`, it belongs in config instead —
this repository is public.

**`claude.use(name)` can return `null`.** It does, routinely: `dictation` is
absent outside a Chromium tab and the desktop app's main window, and
everything is absent when the page is opened straight off disk. Every feature
must check and degrade on its own. The training log is expected to work with
no capabilities at all; the food and stats views are not.

**Every write mirrors to `localStorage`.** Gyms have no signal. A change that
only reaches the database is a change that can be lost.

**The script is ES5-flavoured** — `var`, function declarations, no optional
chaining. It is consistent throughout; match it rather than modernising one
function.

**Check the syntax before you publish.** The script is one large block inside
an HTML file, so a stray bracket is invisible until the page is live:

```bash
python3 - <<'PY'
import re
s = open('src/app.html', encoding='utf-8').read()
open('/tmp/_check.js','w').write(re.search(r'<script>\n(.*)\n</script>', s, re.S).group(1))
PY
node --check /tmp/_check.js
```

**Apply edits in one pass and write the file once.** A script that applies
several replacements and asserts on each will, if an assertion fails midway,
exit without writing — silently discarding the replacements that succeeded.
This has already caused one round of lost work. Verify afterwards that what
you intended is actually in the file.

## Publishing

`dist/index.html` is published as a Claude artifact declaring `db`, `user`,
`sample` and `dictation`. Capabilities are declared separately from the file
upload for an artifact that already exists. A page gaining a capability
declares it first and publishes second; a page losing one publishes first and
declares second.

## Data shapes

Stored under the artifact's `db`:

| path | shape |
| --- | --- |
| `sessions/<date>-<day>` | `{date, day, exercises[], warmup, startedAt, finishedAt, note}` |
| `meals/<id>` | `{date, time, name, portion, kcal, protein, carbs, fat}` |
| `weights/<date>` | `{date, kg}` |
| `config/program` | the edited exercise list per day |
| `config/warmup` | the edited warm-up list per day |

An exercise inside a session: `{id, n, w, sets[], unit, target, t, step, rest,
bw, invert, note}`. `sets` holds one entry per working set, `null` until
logged. `w` is the working weight; `step` is the smallest increment that
exercise allows, which is what progression adds.
