# project-asgard

Personal fitness and nutrition tracker to plan workouts, manage meals, monitor progress, and achieve muscle-building goals. ⚡

"Thor Plan 2027": a 36-week home-training plan (Rebuild → Build → Cut → Peak) with automatic weight/rep progression from your logs, body-weight trend, calorie and protein targets, an exercise library with muscle maps, and an equipment/plates calculator. Progress is stored in your browser (`localStorage`) and can be exported/imported as JSON.

## Run it locally

The app reads JSON files, so it must be served over HTTP (opening `index.html` directly from disk only shows an explanatory message):

```bash
python -m http.server 8000
# then open http://localhost:8000
```

On Windows you can double-click `start-server.bat` instead (default port 8600). No build step, no dependencies. To check the data after editing it:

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
  domain/                  pure plan logic, no DOM: plan, plates, progression, body, nutrition
  ui/                      bodymap.js (SVG + muscle chips), how-links.js
  views/                   one renderer per tab: plan, progress, food, goal, library, gear, settings, header
data/
  exercises.json           every exercise: sets/reps range, start weight, cues, muscles, how-to search term
  day-types.json           Upper A/B, Lower A/B, football, recovery, rest (with bar/bench swaps)
  phases.json              phases, deload weeks, calorie offsets and target weight-change rates
  defaults.json            default settings for a fresh install
  muscles.json  body-map.json  weekdays.json
  content.json             long static text blocks (nutrition, goal, equipment, mobility) with {{placeholders}}
scripts/validate.mjs       data sanity checks
archive/original/          the original single-file workout-plan.html, kept for reference
```

## Changing things

- **Add or edit an exercise:** `data/exercises.json`, then put its id in a day type in `data/day-types.json`.
- **Change the plan length, phases or deload weeks:** `data/phases.json` (phases must be contiguous and end at `totalWeeks`).
- **Change the static texts:** `data/content.json`. `{{prot}}`, `{{height}}`, `{{maxDb}}`, `{{maxBar}}` are filled in by the views.
- **Run `node scripts/validate.mjs`** after any data edit.

## Saved data

Stored under the `thorPlan2027.v1` localStorage key, the same key the original single-file version used, so existing progress carries over as long as the page is opened from the same origin. Browsers keep `file://` and `http://localhost` data separate, so use Settings → Export backup in the old page and Import backup in the new one if you are moving over.
