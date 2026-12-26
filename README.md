# project-asgard

Personal fitness and nutrition tracker to plan workouts, manage meals, monitor progress, and achieve muscle-building goals. ⚡

"Thor Plan 2027": a 36-week home-training plan (Rebuild → Build → Cut → Peak) with automatic weight/rep progression from your logs, body-weight trend, calorie and protein targets, an exercise library with muscle maps, and an equipment/plates calculator. Progress is stored in your browser (`localStorage`) and can be exported/imported as JSON.

## Run it locally

The app reads JSON files, so it must be served over HTTP (opening `index.html` directly from disk only shows an explanatory message):

```bash
python scripts/serve.py 8000
# then open http://localhost:8000
```

On Windows you can double-click `start-server.bat` instead (default port 8600). `scripts/serve.py` is `python -m http.server` plus a `Cache-Control: no-cache` header, so replaced images and edited JSON show up on a normal reload (plain `http.server` lets the browser keep stale copies), plus the endpoint that keeps your progress in `local/progress.json` (see [Saved data](#saved-data)). No build step, no runtime dependencies. To check the data after editing it, and to run the tests (Node 20+, nothing to install):

```bash
node scripts/validate.mjs     # or: npm run validate
npm test                      # unit + integration tests, see Testing
```

### Practice reminder (Windows)

A scheduled task can start the server for you on practice evenings: when you turn the laptop on (log on) or bring it back from sleep (unlock) at 18:00 or later, it runs `start-server.bat`, which opens the app. It does nothing before 18:00, nothing when the server already runs on port 8600, and only once a day, so a server you close after practice stays closed. Register it once from this checkout (no admin needed):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install-reminder.ps1             # -Port 8600 -FromHour 18 are the defaults
powershell -ExecutionPolicy Bypass -File scripts\install-reminder.ps1 -Uninstall  # remove it
```

The task ("Thor Plan practice reminder" in Task Scheduler) runs `node scripts/practice-reminder.mjs`, which finds the repo from its own location, so run the install script again if you move the repo. The day it last fired is kept in `local/.last-reminder`; delete it to have it fire again today. `node scripts/practice-reminder.mjs --dry-run` says what it would do now (`too-early`, `already-running`, `already-today` or `remind`).

## Project layout

```
index.html                 page shell: header, tab bar, one empty <section> per tab
css/                       loaded in this order (cascade order matters)
  tokens.css               colour tokens (dark default, light via prefers-color-scheme)
  base.css  layout.css  components.css   reset/typography, header + tabs + cards, buttons/forms/tables
  plan.css  workout.css  bodymap.css     timeline + week strip, exercise cards, SVG body map
  utilities.css  chart.css  media.css  session.css  history.css  dialog.css  scrollbars.css  responsive.css
js/                        ES modules, entry point main.js
  main.js                  loads data, restores state, binds tabs/actions, first render
  config.js  data.js       constants, JSON loader (all data files fetched in parallel)
  state.js  ui-state.js    persistent state (localStorage) / transient UI state (tab, selected day)
  render.js  actions.js    render the header + active tab / click and change handlers (event delegation)
  util/                    dates.js, html.js (escape, placeholders, error banner)
  domain/                  pure plan logic, no DOM: plan, plates, progression, body (+ check-in), nutrition, session (practice timers), history
  ui/                      bodymap.js (SVG + muscle chips), how-links.js, media.js (start/end photos), ex-tip.js (photo tooltip), dialog.js (popups), calendar.js (date fields)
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
  progress.schema.json     the format of saved progress (local/progress.json, backups): every key explained
  progress.template.json   a small example of that format (checked by validate.mjs and the tests)
local/                     git-ignored: progress.json (your saved progress) and backups/, written by serve.py; .last-reminder
tests/                     unit/ + integration/ (node:test), browser/ (Playwright: component/, e2e/, fixtures.js)
.githooks/pre-push         runs every test before a push
.github/workflows/ci.yml   the pipeline: all tests on every pull request
assets/exercises/<id>/     start.jpg + end.jpg for every exercise (self-hosted)
assets/mobility/<id>/      start.jpg + end.jpg for the mobility moves that have a photo
scripts/validate.mjs       data sanity checks (every image exists; the progress template and local/progress.json are well-formed)
scripts/serve.py           local server: no-cache static files + GET/PUT /__progress
scripts/practice-reminder.mjs  from 18:00, starts start-server.bat on log on / unlock (once a day)
scripts/install-reminder.ps1   registers that as a Windows scheduled task (-Uninstall removes it)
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

Stored under the `thorPlan2027.v1` localStorage key, the same key the original single-file version used, so existing progress carries over as long as the page is opened from the same origin. Browsers keep `file://`, `http://localhost:<port>` and GitHub Pages data separate (and the phone separate from the computer), so use Settings → Export backup in one and Import backup in the other if you are moving over.

### Progress data file (`local/progress.json`)

When the app is served by `scripts/serve.py` (or `start-server.bat`), everything is also kept in **`local/progress.json`**, which git ignores:

- every save writes the file (through `PUT /__progress`, 0.4 s after the last change);
- at startup the app reads it and keeps whichever copy is newer, the browser's or the file's, by their `savedAt` (epoch ms). So the file can be edited by hand (or by an AI) and the browser picks it up on the next load, as long as `savedAt` is raised to the current time;
- before the first write of each day the previous file is copied to `local/backups/progress-YYYY-MM-DD.json`.

Served anywhere else (GitHub Pages, plain `http.server`) there is no `/__progress` and only localStorage is used. Backups from Settings → Export backup have the same format, so one can be copied to `local/progress.json` (or imported, which also writes the file).

The format is defined in `data/progress.schema.json`, with an example in `data/progress.template.json`. The app writes it deterministically (`serialize()` in `js/state.js`): keys in the order `v, savedAt, settings, overrides, weightChanges, logs, body, session`, logs and body entries by date, 1-space indent. Run `node scripts/validate.mjs` after editing it: it checks dates, day types, exercise ids, results and numbers.

## Swapping a leg day (knee rest)

On a planned Lower A / Lower B day the Plan tab shows **Knee not ready for legs today? → Swap to Core + Back — knee rest**. It changes only that day, is saved with your other day changes (and in the backup), and **Back to Lower A/B** undoes it. Nothing is ever swapped automatically.

Progression only replays logged results, so on a swapped day the leg exercises get no log and stay at the weight and reps of your last leg session, however many weeks the swap lasts. The abs exercises the core day shares with the leg days (crunch, leg raise, Russian twist, side plank) are really trained, so they keep progressing. The Progress tab lists every swapped day so far.

A stand-in day is any day type with `"replaces": [...]` in `data/day-types.json` (plus `swapPrompt`, `swapNote`; `minPerSet` tunes the time estimate). Every lift day has its own `warmup` list there.

## Practice mode

On a lift day (not football / recovery / rest, not future days) press **▶ Start practice**. A floating bar with the total time and the running countdown stays visible on every tab. The practice opens on exercise **0 · Warm-up**: the day type's `warmup` list with a countdown (Settings → Practice timers → Warm-up, default 10 min; the alarm rings at 0:00). **▶ Warmed up: start …** goes to the first exercise and starts its first set, whether or not the time is up. Then, per exercise: pick it (its card is highlighted), **Start set** → **End set**. **▶ Start this exercise** on an exercise not started yet starts its first set straight away (and finishes the one you were on). Ending a set starts the rest between sets by itself; ending the **last** planned set (**■ End set 3 · finish exercise**) finishes the exercise instead: it is marked **✅ Done** and the rest between exercises starts (none after the last exercise). The **＋ / −** next to the set dots changes the number of sets of that exercise in this practice at any time (before its first set, during a set or a rest; never below the sets already done); it does not touch the plan or the progression. **✔ Finish exercise** stops early, and **↩ One more set**, on a finished exercise, reopens it and starts another set (the time rested so far counts as rest between sets). Finishing and **Done** are the same thing: finishing an exercise marks it Done (unless it already has a result), and pressing Done on the exercise you are practising finishes it, ending a running set. **Easy / Hard / Missed reps** only log how it went: the running set, the rest and the exercise carry on (the last set or ✔ Finish exercise still finishes it, keeping that result), and a second tap undoes the press (no result while the exercise is still going, plain Done once it is finished). Skipped stays manual. **▶ Next: …** ends that rest, highlights the next exercise, scrolls to it and starts its first set. Rests count down to the times in Settings → Practice timers (default 30 s between sets, 90 s for exercises marked `"heavy": true` in `data/exercises.json` (not the floor press, which rests 30 s for now), 2 min between exercises; `"restMin"` on an exercise that is not heavy sets a minimum, e.g. 60 s for the lateral raise, the bent-over row and both curls) and stop at 0:00. At 0:00 an alarm rings (and the phone vibrates), again 15 s and 30 s later if you press nothing; it can be switched off there. While a practice runs the page asks the browser to keep the screen on, so the timers and the alarm keep working with the phone lying down.

The sounds are scheduled ahead on the Web Audio clock as soon as a countdown starts, not played by the page's timer, so they ring on time with the page in a background tab or another app in front (background pages only get their timers run once a second, or once a minute after a while). During a practice the page also plays a 30 Hz tone at -60 dB, inaudible, so the browser counts it as playing audio and does not freeze it. Vibration still needs the page in front. iOS Safari suspends all page audio in the background, so there it only works with the page open.

Timed exercises (plank, side plank) count down instead: **Start set** gives 5 s to get into position (a beep says go), then the hold counts down from the target to 0:00 and the alarm rings. Per-side holds count each side, with 5 s to switch. Change both in Settings → Practice timers → **Get ready for a plank** / **Switch sides** (`holdPrep` / `holdSwitch`, 0 = no wait).

Every countdown (rests, holds, get ready, switch sides) beeps once a second over its last 5 s, so you know the end is coming without looking. Change the number (0 = no beeps) in Settings → Practice timers → **Beep the last … s**; the sounds switch can turn all of them off.

Every set and rest is logged with its duration. **🏁 Finish** (bar) / **🏁 End practice** (last exercise) only works once every exercise of the day has a result (Done or Skipped); until then it scrolls to the first one left. It stores the summary (total / work / rest time, sets, time per exercise) and the log on the day, shown as **⏱ Practice log** in the day view. The session survives a reload.

## Time per exercise

A finished practice keeps the time spent on each exercise (first set's start → last set's end, so the sets and the rests between them). Each exercise card shows your average, fastest and last time; while you practise a bar shows the running time against your average (green under 85 %, amber up to 100 %, red over). The day's minute estimate switches to your own times once every exercise has one. Exercises → **📜 History** → **⏱ Time per exercise** lists them all, with the average rest between exercises; tick exercises there to estimate a custom practice. Hovering a row (or tapping it on a phone) shows the exercise's start / end photos in a tooltip; every tooltip has the same size (two 3:2 frames, portrait photos shown whole).

## Training history

Exercises tab → **📜 History** (or tap **Sessions done ›** in the header, or **📜 Open history** at the bottom of Progress; both open it at the top of the page) shows the training days as a **📅 Calendar** (default) or a **☰ List**. The calendar is one month, Monday first: a logged day is tinted (green done, red missed) with its icon and practice length (`55′`, `1h05`) or its result; a day not logged shows its planned type faded; ◀ ▶ change month. The list has every logged day up to today, newest first: date, day type, practice length, sets and how many exercises were done / skipped (football and recovery show Done / Missed). Tap a day (in either view) for its breakdown (warm-up / work / rest, each exercise with weight × reps and its time, the set-by-set log, the note) and **Open this day in the Plan →**. Cards at the top give the usual length of each kind of day (average and range).

Next to each practice length a small marker compares it with the average of that day type: green dot = within ±10 %, amber = longer, blue = shorter (`BAND` in `js/domain/history.js`). The thin bar runs from half to 1.5× the average, with a line at the average. A day type needs 2 timed practices before anything is compared. Days logged before practice mode existed are listed too, without a length.

## Body check-in

Weight drives the calorie advice on the Nutrition tab (it needs 3+ weigh-ins over 10+ days), so it is asked every week; waist every 2 weeks; arm, chest and thigh every 4 weeks (they move slowly, more often only shows noise). Change the intervals in Settings → Body check-in (0 = never ask); the fields are `BODY_FIELDS` in `js/domain/body.js`. The first value of each is its baseline, and the check-in shows the change since then.

The check-in is optional: it is best taken in the morning before eating or drinking, and practices are in the evening. The practice bar shows a **📏 Check-in** button only when something is due (with how many). When something is due, **🏁 Finish** lists it and reminds you to put a note on your phone for the next morning: **Finish, measure tomorrow** ends the practice, **📏 Log it now** opens the check-in and carries on finishing once saved. It stays due until logged, in Progress → Body weight & measurements.

## Popups and scrollbars

Questions and messages use the app's own popup, `js/ui/dialog.js` (`confirmDialog`, `alertDialog`, `openDialog`; styles in `css/dialog.css`), never the browser's `confirm()` / `alert()`. It returns a promise and does not stop the page, so the practice timers keep running behind it. Scrollbars are styled in `css/scrollbars.css`. Drop-down lists get the same look in browsers that allow it (Chromium); Date fields are `dateField()` in `js/ui/calendar.js`: a button that opens the app's calendar (Monday first; arrows, Page Up / Down, Home / End, Enter and Escape work) and a hidden input with the `YYYY-MM-DD` value.

## Logging reps and changing a weight

Every exercise card has **Used** (kg) and **Reps** (seconds for timed exercises), pre-filled with the plan's target: change them only if you did something different. Then **✅ Done** or **⏭ Skipped** (one or the other), and optionally how it went: **💪 Easy** (target +2), **🥵 Hard** (same target next time), **⚠️ Missed reps** (stall; two in a row lower the weight). Plain Done is target +1. The note above the photos (**↗ Done on 8 Dec with 11 reps → target 12 reps (+1).**) says what you did last time (the reps logged, or the target if none were) and what comes next. Reps below the target count as missed reps even if you press Done; reps above it move the next target up to them. A weight you log is the weight the next session starts from.

The plate inventory (Settings → Plates) feeds every load check, together with **Fixed dumbbell pairs** (Settings → Equipment, `settings.dbPairs`, default a 5 kg pair): a dumbbell weight that is one of those pairs counts as loadable. When the next step up (weight + `inc`) can't be loaded, the progression moves to the closest weight in between that can (5 kg pair → 6 kg on plates). A corrected inventory in `data/defaults.json` reaches browsers that already have data when `settings.platesRev` is raised: it replaces the saved plates once.

To change an exercise's weight from a given day on without touching earlier days, add it to `weightChanges` in `data/defaults.json` (`"YYYY-MM-DD": { "exercise_id": { "w": kg } }`, optional `"t"` for the rep target, else the bottom of the range). Like the default day swaps in `overrides`, these are merged into the saved state on load, so they reach browsers that already have data.

## Exercise photos

Start/end photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense, public domain) and are stored in `assets/exercises/` and `assets/mobility/`. To change one, edit its `imgSrc` in `data/exercises.json` or `data/mobility.json`, delete the old files and run `node scripts/fetch-images.mjs`. Portrait photos get `"imgTall": true` in `data/exercises.json` so the card shows them in a tall frame instead of cropping them. 90/90 hip switches, open book and the doorway chest stretch have no match in that dataset; their photos were added by hand (no `imgSrc`, so the fetch script skips them).

## Testing

```bash
npm install                 # once: Playwright (dev only) + sets up the pre-push hook
npx playwright install chromium   # once: the test browser (~130 MB)
npm run test:all            # everything: data checks, unit + integration, component + e2e
```

| Kind | Where | Runs with | What |
|---|---|---|---|
| Data | `scripts/validate.mjs` | `npm run validate` | every data file, image, the progress template and `local/progress.json` |
| Unit | `tests/unit/` | `npm test` (node:test) | one pure module each: dates, plan, progression, plates, history, body, state serializer, practice reminder |
| Integration | `tests/integration/` | `npm test` | a whole practice through the session domain, the data and template through the app logic, `serve.py`'s `/__progress` (temp folder, never `local/`), the practice reminder's port check and once-a-day file |
| Component | `tests/browser/component/` | `npm run test:component` (Playwright) | one view rendered on its own from fixed state: history calendar / list, exercise card in a practice, check-in sheet, photo tooltip, popups, calendar |
| End-to-end | `tests/browser/e2e/` | `npm run test:e2e` (Playwright) | real flows through the UI: a full practice with sets, rests, Done ↔ finish, check-in and finish; history navigation; reloads and the progress-file sync |

The browser tests start `scripts/serve.py` on port 8790 themselves, freeze the clock at 16 Dec 2026 18:00 (Lisbon), seed each test's own saved data and stub `/__progress`, so they are deterministic and independent (`tests/browser/fixtures.js`). No pixel screenshots: they differ between Windows and the Linux pipeline; the tests check the DOM and roles instead.

## Development workflow

`main` only receives tested changes:

1. Every change is made on a branch from `main` (`feat/…`, `fix/…`).
2. **Before each push** the `pre-push` hook (`.githooks/`, enabled by `npm install`) runs all the tests; `ASGARD_PUSH_FAST=1 git push` skips the browser ones, `--no-verify` skips everything.
3. A **pull request** to `main` runs the **CI** pipeline (`.github/workflows/ci.yml`, GitHub Actions): data checks, unit + integration, component + e2e in Chromium. A failing run uploads the Playwright report.
4. **Branch protection** on `main` requires a pull request and a green **All tests** check, also for admins, and blocks force pushes: a broken change cannot be merged, and nothing can be pushed to `main` directly.
5. When the check is green the pull request is squash-merged; GitHub Pages then publishes `main`.

## Publishing on GitHub Pages

Repository → **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch `main`, folder `/ (root)` → Save.** The site appears at `https://<user>.github.io/project-asgard/` after about a minute. All paths in the app are relative, so it works under that sub-path.
