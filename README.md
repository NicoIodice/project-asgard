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
  utilities.css  chart.css  media.css  session.css  history.css  responsive.css
js/                        ES modules, entry point main.js
  main.js                  loads data, restores state, binds tabs/actions, first render
  config.js  data.js       constants, JSON loader (all data files fetched in parallel)
  state.js  ui-state.js    persistent state (localStorage) / transient UI state (tab, selected day)
  render.js  actions.js    render the header + active tab / click and change handlers (event delegation)
  util/                    dates.js, html.js (escape, placeholders, error banner)
  domain/                  pure plan logic, no DOM: plan, plates, progression, body (+ check-in), nutrition, session (practice timers), history
  ui/                      bodymap.js (SVG + muscle chips), how-links.js, media.js (start/end photos)
  views/                   one renderer per tab: plan, progress, food, goal, library, gear, settings, header,
                           plus session.js (practice timers, floating bar, 250 ms ticker), history.js (Exercises → History),
                           checkin.js (body check-in sheet)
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
- **Change the exercises of a day type without touching past days:** before editing its `exercises`, copy the old list into its `history` as `{ "until": "<last day it applies to>", "exercises": [...] }` (oldest first). Days up to that date keep the old list (and stay complete); later days get the new one. Core + Back got mountain climbers this way from 12 Dec 2026.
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

On a lift day (not football / recovery / rest, not future days) press **▶ Start practice**. A floating bar with the total time and the running countdown stays visible on every tab. The practice opens on exercise **0 · Warm-up**: the day type's `warmup` list with a countdown (Settings → Practice timers → Warm-up, default 10 min; the alarm rings at 0:00). **▶ Warmed up: start …** goes to the first exercise and starts its first set, whether or not the time is up. Then, per exercise: pick it (its card is highlighted), **Start set** → **End set**. **▶ Start this exercise** on an exercise not started yet starts its first set straight away (and finishes the one you were on). Ending a set starts the rest between sets by itself; ending the **last** planned set (**■ End set 3 · finish exercise**) finishes the exercise instead: it is marked **✅ Done** and the rest between exercises starts (none after the last exercise). The **＋ / −** next to the set dots changes the number of sets of that exercise in this practice at any time (before its first set, during a set or a rest; never below the sets already done); it does not touch the plan or the progression. **✔ Finish exercise** stops early, and **↩ One more set**, on a finished exercise, reopens it and starts another set (the time rested so far counts as rest between sets). Finishing and **Done** are the same thing: finishing an exercise marks it Done (unless it already has a result), and pressing Done (or Easy / Hard / Missed reps) on the exercise you are practising finishes it, ending a running set. Easy / Hard / Missed reps and Skipped stay manual. **▶ Next: …** ends that rest, highlights the next exercise, scrolls to it and starts its first set. Rests count down to the times in Settings → Practice timers (default 30 s between sets, 90 s for exercises marked `"heavy": true` in `data/exercises.json`, 2 min between exercises; `"restMin"` on an exercise that is not heavy sets a minimum, e.g. 60 s for the lateral raise, the bent-over row and both curls) and stop at 0:00. At 0:00 an alarm rings (and the phone vibrates), again 15 s and 30 s later if you press nothing; it can be switched off there. While a practice runs the page asks the browser to keep the screen on, so the timers and the alarm keep working with the phone lying down.

The sounds are scheduled ahead on the Web Audio clock as soon as a countdown starts, not played by the page's timer, so they ring on time with the page in a background tab or another app in front (background pages only get their timers run once a second, or once a minute after a while). During a practice the page also plays a 30 Hz tone at -60 dB, inaudible, so the browser counts it as playing audio and does not freeze it. Vibration still needs the page in front. iOS Safari suspends all page audio in the background, so there it only works with the page open.

Timed exercises (plank, side plank) count down instead: **Start set** gives 2 s to get into position (a beep says go), then the hold counts down from the target to 0:00 and the alarm rings. Per-side holds count each side, with 5 s to switch.

Every countdown (rests, holds, get ready, switch sides) beeps once a second over its last 5 s, so you know the end is coming without looking. Change the number (0 = no beeps) in Settings → Practice timers → **Beep the last … s**; the sounds switch can turn all of them off.

Every set and rest is logged with its duration. **🏁 Finish** (bar) / **🏁 End practice** (last exercise) only works once every exercise of the day has a result (Done or Skipped); until then it scrolls to the first one left. It stores the summary (total / work / rest time, sets, time per exercise) and the log on the day, shown as **⏱ Practice log** in the day view. The session survives a reload.

## Time per exercise

A finished practice keeps the time spent on each exercise (first set's start → last set's end, so the sets and the rests between them). Each exercise card shows your average, fastest and last time; while you practise a bar shows the running time against your average (green under 85 %, amber up to 100 %, red over). The day's minute estimate switches to your own times once every exercise has one. Exercises → **📜 History** → **⏱ Time per exercise** lists them all, with the average rest between exercises; tick exercises there to estimate a custom practice.

## Training history

Exercises tab → **📜 History** (or tap **Sessions done ›** in the header) lists every logged day up to today, newest first: date, day type, practice length, sets and how many exercises were done / skipped (football and recovery show Done / Missed). Tap a day for its breakdown (warm-up / work / rest, each exercise with weight × reps and its time, the set-by-set log, the note) and **Open this day in the Plan →**. Cards at the top give the usual length of each kind of day (average and range).

Next to each practice length a small marker compares it with the average of that day type: green dot = within ±10 %, amber = longer, blue = shorter (`BAND` in `js/domain/history.js`). The thin bar runs from half to 1.5× the average, with a line at the average. A day type needs 2 timed practices before anything is compared. Days logged before practice mode existed are listed too, without a length.

## Body check-in

Weight drives the calorie advice on the Nutrition tab (it needs 3+ weigh-ins over 10+ days), so it is asked every week; waist every 2 weeks; arm, chest and thigh every 4 weeks (they move slowly, more often only shows noise). Change the intervals in Settings → Body check-in (0 = never ask); the fields are `BODY_FIELDS` in `js/domain/body.js`. The first value of each is its baseline, and the check-in shows the change since then.

The practice bar shows a **📏 Check-in** button only when something is due (with how many); on other days it is not there. When something is due, **🏁 Finish** is also locked like it is for unmarked exercises: it opens the check-in, and saving it carries on to finishing. Fill in only what you measured; whatever is still due keeps Finish locked. Outside a practice, log the same values in Progress → Body weight & measurements.

## Logging reps and changing a weight

Every exercise card has **Used** (kg) and **Reps** (seconds for timed exercises), pre-filled with the plan's target: change them only if you did something different. Then **✅ Done** or **⏭ Skipped** (one or the other), and optionally how it went: **💪 Easy** (target +2), **🥵 Hard** (same target next time), **⚠️ Missed reps** (stall; two in a row lower the weight). Plain Done is target +1. Reps below the target count as missed reps even if you press Done; reps above it move the next target up to them. A weight you log is the weight the next session starts from.

The plate inventory (Settings → Plates) feeds every load check, together with **Fixed dumbbell pairs** (Settings → Equipment, `settings.dbPairs`, default a 5 kg pair): a dumbbell weight that is one of those pairs counts as loadable. When the next step up (weight + `inc`) can't be loaded, the progression moves to the closest weight in between that can (5 kg pair → 6 kg on plates). A corrected inventory in `data/defaults.json` reaches browsers that already have data when `settings.platesRev` is raised: it replaces the saved plates once.

To change an exercise's weight from a given day on without touching earlier days, add it to `weightChanges` in `data/defaults.json` (`"YYYY-MM-DD": { "exercise_id": { "w": kg } }`, optional `"t"` for the rep target, else the bottom of the range). Like the default day swaps in `overrides`, these are merged into the saved state on load, so they reach browsers that already have data.

## Exercise photos

Start/end photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense, public domain) and are stored in `assets/exercises/` and `assets/mobility/`. To change one, edit its `imgSrc` in `data/exercises.json` or `data/mobility.json`, delete the old files and run `node scripts/fetch-images.mjs`. Portrait photos get `"imgTall": true` in `data/exercises.json` so the card shows them in a tall frame instead of cropping them. 90/90 hip switches, open book and the doorway chest stretch have no match in that dataset; their photos were added by hand (no `imgSrc`, so the fetch script skips them).

## Publishing on GitHub Pages

Repository → **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch `main`, folder `/ (root)` → Save.** The site appears at `https://<user>.github.io/project-asgard/` after about a minute. All paths in the app are relative, so it works under that sub-path.
