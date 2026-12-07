# project-asgard

Personal fitness and nutrition tracker to plan workouts, manage meals, monitor progress, and achieve muscle-building goals. ⚡

"Thor Plan 2027": a 36-week home-training plan (Rebuild → Build → Cut → Peak) with automatic weight/rep progression from your logs, body-weight trend, calorie and protein targets, an exercise library with muscle maps, and an equipment/plates calculator. Progress is stored in your browser (`localStorage`) and can be exported/imported as JSON.

## Run it locally

The app reads JSON files, so it must be served over HTTP (opening `index.html` directly from disk only shows an explanatory message):

```bash
python scripts/serve.py 8000
# then open http://localhost:8000
```

On Windows you can double-click `start-server.bat` instead (default port 8600). `scripts/serve.py` is `python -m http.server` plus a `Cache-Control: no-cache` header, so replaced images and edited JSON show up on a normal reload (plain `http.server` lets the browser keep stale copies). No build step, no dependencies. To check the data after editing it:

```bash
node scripts/validate.mjs
```

## Project layout

```
index.html                 page shell: header, tab bar, one empty <section> per tab
css/                       loaded in this order (cascade order matters)
  tokens.css               colour tokens (dark default, light via prefers-color-scheme)
  base.css  layout.css  components.css   reset/typography, header + tabs + cards, buttons/forms/tables
  plan.css  workout.css  bodymap.css     timeline + week strip, exercise cards, SVG body map
  utilities.css  chart.css  responsive.css
js/                        ES modules, entry point main.js
  main.js                  loads data, restores state, binds tabs/actions, first render
  config.js  data.js       constants, JSON loader (all data files fetched in parallel)
  state.js  ui-state.js    persistent state (localStorage) / transient UI state (tab, selected day)
  render.js  actions.js    render the header + active tab / click and change handlers (event delegation)
  util/                    dates.js, html.js (escape, placeholders, error banner)
  domain/                  pure plan logic, no DOM: plan, plates, progression, body, nutrition, session (practice timers)
  ui/                      bodymap.js (SVG + muscle chips), how-links.js, media.js (start/end photos)
  views/                   one renderer per tab: plan, progress, food, goal, library, gear, settings, header,
                           plus session.js (practice timers, floating bar, 250 ms ticker)
data/
  exercises.json           every exercise: sets/reps range, start weight, cues, muscles, how-to search term
  day-types.json           Upper A/B, Lower A/B, football, recovery, rest (with bar/bench swaps)
  phases.json              phases, deload weeks, calorie offsets and target weight-change rates
  defaults.json            default settings for a fresh install
  muscles.json  body-map.json  weekdays.json
  mobility.json            the 10-min mobility routine (shown on recovery and rest days), with optional photos
  content.json             long static text blocks (nutrition, goal, equipment) with {{placeholders}}
assets/exercises/<id>/     start.jpg + end.jpg for every exercise (self-hosted)
assets/mobility/<id>/      start.jpg + end.jpg for the mobility moves that have a photo
scripts/validate.mjs       data sanity checks (also checks that every image exists)
scripts/fetch-images.mjs   re-downloads the exercise photos listed in data/exercises.json
archive/original/          the original single-file workout-plan.html, kept for reference
```

## Changing things

- **Add or edit an exercise:** `data/exercises.json`, then put its id in a day type in `data/day-types.json`.
- **Change the plan length, phases or deload weeks:** `data/phases.json` (phases must be contiguous and end at `totalWeeks`).
- **Change the mobility routine:** `data/mobility.json` (`n` name, `d` description; `images` for photos, plus `imgSrc` when they come from free-exercise-db).
- **Change the static texts:** `data/content.json`. `{{prot}}`, `{{height}}`, `{{maxDb}}`, `{{maxBar}}` are filled in by the views.
- **Run `node scripts/validate.mjs`** after any data edit.

## Saved data

Stored under the `thorPlan2027.v1` localStorage key, the same key the original single-file version used, so existing progress carries over as long as the page is opened from the same origin. Browsers keep `file://` and `http://localhost` data separate, so use Settings → Export backup in the old page and Import backup in the new one if you are moving over.

## Swapping a leg day (knee rest)

On a planned Lower A / Lower B day the Plan tab shows **Knee not ready for legs today? → Swap to Core + Back — knee rest**. It changes only that day, is saved with your other day changes (and in the backup), and **Back to Lower A/B** undoes it. Nothing is ever swapped automatically.

Progression only replays logged results, so on a swapped day the leg exercises get no log and stay at the weight and reps of your last leg session, however many weeks the swap lasts. The abs exercises the core day shares with the leg days (crunch, leg raise, Russian twist, side plank) are really trained, so they keep progressing. The Progress tab lists every swapped day so far.

A stand-in day is any day type with `"replaces": [...]` in `data/day-types.json` (plus `swapPrompt`, `swapNote`; `minPerSet` tunes the time estimate). Every lift day has its own `warmup` list there.

## Practice mode

On a lift day (not football / recovery / rest, not future days) press **▶ Start practice**. A floating bar with the total time and the running countdown stays visible on every tab. Then, per exercise: pick it (its card is highlighted), **Start set** → **End set**. Ending a set starts the rest between sets by itself; **Finish exercise** starts the rest between exercises, which keeps running when you press **Next exercise** and stops when that exercise's first set starts. Rests count down to the times in Settings → Practice timers (default 30 s between sets, 90 s for exercises marked `"heavy": true` in `data/exercises.json`, 2 min between exercises). At 0:00 an alarm rings (and the phone vibrates), again 15 s and 30 s later if you press nothing; it can be switched off there. Sets and exercises never start on their own. While a practice runs the page asks the browser to keep the screen on, so the timers and the alarm keep working with the phone lying down.

Every set and rest is logged with its duration. **Finish** stores the summary (total / work / rest time, sets) and that log on the day, shown as **⏱ Practice log** in the day view. The session survives a reload.

## Logging reps and changing a weight

Every exercise card has **Used** (kg) and **Reps** (seconds for timed exercises), pre-filled with the plan's target: change them only if you did something different. Reps below the target count as missed reps even if you press Done; reps above it move the next target up to them. A weight you log is the weight the next session starts from.

To change an exercise's weight from a given day on without touching earlier days, add it to `weightChanges` in `data/defaults.json` (`"YYYY-MM-DD": { "exercise_id": { "w": kg } }`, optional `"t"` for the rep target, else the bottom of the range). Like the default day swaps in `overrides`, these are merged into the saved state on load, so they reach browsers that already have data.

## Exercise photos

Start/end photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense, public domain) and are stored in `assets/exercises/` and `assets/mobility/`. To change one, edit its `imgSrc` in `data/exercises.json` or `data/mobility.json`, delete the old files and run `node scripts/fetch-images.mjs`. Portrait photos get `"imgTall": true` in `data/exercises.json` so the card shows them in a tall frame instead of cropping them. 90/90 hip switches, open book and the doorway chest stretch have no match in that dataset; their photos were added by hand (no `imgSrc`, so the fetch script skips them).

## Publishing on GitHub Pages

Repository → **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch `main`, folder `/ (root)` → Save.** The site appears at `https://<user>.github.io/project-asgard/` after about a minute. All paths in the app are relative, so it works under that sub-path.
