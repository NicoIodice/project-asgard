# project-asgard (Thor Plan 2027)

Static site, no build step: ES modules in `js/`, data in `data/*.json`, styles in `css/`. README.md explains every feature and where it lives; read the relevant section before changing something.

## Checks
- `node scripts/validate.mjs` after any change to `data/` or `local/progress.json`.
- `npm test` (node:test, no install) after any change to `js/`. Add or update a test in `tests/unit/` or `tests/integration/` with the change.
- Run the app with `python scripts/serve.py <port>`. To try things with fake data use another port than 8600 (that is the user's own origin) and set `ASGARD_LOCAL_DIR` to a temp folder, so `local/progress.json` is never overwritten.

## The user's progress data
- `local/progress.json` (git-ignored) holds the user's real progress: never commit it, never overwrite it with test data. `local/backups/` has a copy per day.
- Its format is `data/progress.schema.json` (every key described) with an example in `data/progress.template.json`. Write it the way `serialize()` in `js/state.js` does: keys `v, savedAt, settings, overrides, weightChanges, logs, body, session` in that order, `logs` / `overrides` / `weightChanges` keys sorted by date, `body` sorted by `d`, 1-space indent, trailing newline.
- When editing it by hand, set `savedAt` to the current time in ms, or the browser keeps its own copy and writes it back over yours. Use only exercise ids from `data/exercises.json` and day types from `data/day-types.json`; results are `done | easy | hard | partial | skip`; then run the validator.
