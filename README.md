# HealthyMan

A phone-first strength and nutrition log. One HTML file, no build pipeline, no
app store, no account to create — it runs as a [Claude
artifact](https://claude.ai), which gives it a private URL, a database and
speech-to-text without a server of its own.

It was built for one person who wanted to stop losing track of what he lifted
last Tuesday. Everything in it exists because something about logging training
on a phone, mid-set, with cold hands, turned out to be annoying.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/training.png" width="230"><br><sub><b>Training</b> — tap a set, it logs at target reps</sub></td>
    <td align="center"><img src="docs/screenshots/stats.png" width="230"><br><sub><b>Stats</b> — weight, volume, what you've worked</sub></td>
    <td align="center"><img src="docs/screenshots/food.png" width="230"><br><sub><b>Food</b> — say what you ate, it does the macros</sub></td>
    <td align="center"><img src="docs/screenshots/edit-day.png" width="230"><br><sub><b>Edit</b> — rebuild any day's exercise list</sub></td>
  </tr>
</table>

<sub>Screenshots use invented data.</sub>

## What it does

**Logs training.** Three gym days and three home days, each a list of
exercises with a weight, a rep range and a set of buttons. Tapping a set logs
it at the target reps and starts the rest timer; the `−` and `+` buttons
adjust it afterwards if the set went better or worse than planned. Warm-up
sets are tracked separately and don't count toward volume. Weights carry over
from the last time you did that day, so the number is already right when you
walk up to the bar.

**Tells you when to go up.** It runs double progression: work in a rep range,
and when every working set reaches the top of it, add the smallest increment
that exercise allows. The app watches for that and says so.

**Tells you when you've stalled.** Three sessions at the same weight with no
gain in total reps, and the exercise card says so — and names the decision,
because stalling is the normal state and the useful part is knowing what to do
about it. Reps slipping gets you a deload, mid-range gets you "chase one more
rep", top-of-range gets you "this is recovery or food, not effort".

**Logs food by talking to it.** Tap the mic, say "six medjool dates, a flat
white and a glass of water", and it comes back as three separate entries with
calories and macros, each one editable. Photos work the same way. Estimates
are rough and the app says so; every number is a tap away from being
corrected.

**Budgets by the week, not the day.** A skipped lunch on Tuesday isn't a
failure if the week lands where you wanted it, so the food view tracks a
weekly calorie total alongside the daily one.

**Shows you what you've actually worked.** The stats view maps logged sets
onto a body diagram over 7 or 28 days, counts hard sets per muscle, charts
working weight per exercise with a marker on every session you went up, and
lists every weight increase you've ever made.

**Backfills.** Forgot to log Thursday? Open it by date and fill it in. The
session clock and rest timer stay off, because you aren't training now.

## How it's put together

**One file.** `src/app.html` is the whole application — markup, styles and a
single script. There's no framework and no bundler. The artifact runtime
serves one document, and a tracker this size is read far more often than it's
refactored; keeping it in one file means whoever opens it next reads all of
it.

**Offline first.** Every write goes to `localStorage` as well as the database.
Gym basements have no signal, and a log that loses a set because the wifi
dropped is worse than a notebook. Open `dist/index.html` straight off disk
with no network at all and the training log still works.

**The runtime does the hard parts.** Claude's artifact platform supplies four
things this app would otherwise need a backend for: a document database
(`db`), the signed-in viewer's identity (`user`), a model call for estimating
food (`sample`), and speech-to-text (`dictation`). Each is requested with
`claude.use(name)` and each can return `null`, so every feature degrades on
its own rather than taking the page down with it. That's why the training log
runs with nothing available and the food log doesn't.

**Nothing personal is committed.** Injuries, macro targets, the training
schedule and any external links live in `src/config.js`, which is
untracked. `src/config.example.js` documents the shape and ships the generic
defaults. The build inlines whichever is present.

## Running it

```bash
git clone https://github.com/babakmbm/healthyman
cd healthyman
python3 build.py          # writes dist/index.html
open dist/index.html      # training log works offline, as-is
```

For the food log, stats and sync you need the artifact runtime: publish
`dist/index.html` as a Claude artifact with the `db`, `user`, `sample` and
`dictation` capabilities declared.

### Configuration

```bash
cp src/config.example.js src/config.js
```

Then edit it — macro targets, which weekday opens which training day, a
per-day coaching note, and a link to anywhere you sync the log. Every field is
optional. `config.js` is gitignored, so your own numbers stay yours.

The programme itself lives in `src/app.html`, but you rarely need to touch it:
every day's exercise list is editable in the app, with an exercise library of
about 85 movements grouped by pattern, and the changes persist.

### Tests

```bash
npm install
npx playwright install chromium
npm test
```

Ten end-to-end cases drive the real page in a real browser at phone width,
because what breaks in an app like this is layout and interaction, not pure
functions. They cover logging a set with no backend at all, swapping gym and
home programmes, editing a day's exercise list, the stats dashboard, food
totals, repeating a meal, backfilling a past day, plateau detection, and
turning one spoken sentence into three meals.

`tests/fixtures.js` is a stand-in for the artifact runtime — a small document
store with real `where`/`orderBy`/`limit` behaviour, a scripted model reply,
and a dictation stub. Each case declares which capabilities exist, so the
offline path is tested by the same harness as the online one.

```bash
npm run screenshots   # regenerates docs/screenshots from invented data
```

## Things that turned out to matter

- **Logging a set has to be one tap.** Anything that asks you to type a number
  mid-session gets abandoned by week three. The number is pre-filled with the
  target; you only touch it when the set didn't go to plan.
- **Rest timers need a setup allowance.** The gap between finishing a set and
  starting the next isn't rest, it's rest plus finding a bench and changing the
  plates. The app measures the real gap rather than assuming the timer is the
  truth.
- **A prescriptive warm-up gets ignored.** Warm-ups are editable per day and
  saved, because nobody does the same one twice.
- **Clearing a day has to actually clear it.** Including the clock.

## Licence

MIT — see [LICENSE](LICENSE).
