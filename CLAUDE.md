# project-asgard (Thor Plan 2027)

Static site, no build step: ES modules in `js/`, data in `data/*.json`, styles in `css/`. README.md explains every feature and where it lives; read the relevant section before changing something.

## Workflow for every change (main is protected)
Nothing reaches `main` without a green pipeline. For every feature or fix the user asks for:
1. `git switch main && git pull`, then `git switch -c <type>/<short-name>` (`feat/…`, `fix/…`, `docs/…`, `ci/…`). Never commit to `main` directly (the branch protection refuses it anyway).
2. Implement it **with tests**: a unit test for new logic, a component test for a new or changed view, an e2e test for a new flow.
3. Commit on the branch and `git push -u origin <branch>`. The pre-push hook runs every test (browser tests skipped with `ASGARD_PUSH_FAST=1`); if it fails, fix it before pushing.
4. Open a pull request to `main` with `gh pr create` (summary of the change + how it was tested).
5. Wait for the **All tests** check (`gh pr checks --watch`). If it fails, read the log / the `playwright-report` artifact, fix on the same branch, push again.
6. When every check is green, tell the user and squash-merge (`gh pr merge --squash --delete-branch`) once they confirm. GitHub refuses the merge while a check is red.

## Checks
- `npm run test:all` runs everything below (the pipeline runs the same).
- `node scripts/validate.mjs` after any change to `data/` or `local/progress.json`.
- `npm test`: unit + integration (node:test) in `tests/unit/`, `tests/integration/`.
- `npm run test:component` / `npm run test:e2e`: Playwright, in `tests/browser/`. Shared setup in `tests/browser/fixtures.js`: frozen clock (16 Dec 2026, Lisbon), seeded state per test (`seed()`), `/__progress` stubbed so no test touches a file. Prefer role/text locators; the clock only moves with `page.clock.fastForward`.
- Run the app with `python scripts/serve.py <port>`. To try things with fake data use another port than 8600 (that is the user's own origin) and set `ASGARD_LOCAL_DIR` to a temp folder, so `local/progress.json` is never overwritten.

## The user's progress data
- `local/progress.json` (git-ignored) holds the user's real progress: never commit it, never overwrite it with test data. `local/backups/` has a copy per day.
- Its format is `data/progress.schema.json` (every key described) with an example in `data/progress.template.json`. Write it the way `serialize()` in `js/state.js` does: keys `v, savedAt, settings, overrides, weightChanges, logs, body, session` in that order, `logs` / `overrides` / `weightChanges` keys sorted by date, `body` sorted by `d`, 1-space indent, trailing newline.
- When editing it by hand, set `savedAt` to the current time in ms, or the browser keeps its own copy and writes it back over yours. Use only exercise ids from `data/exercises.json` and day types from `data/day-types.json`; results are `done | easy | hard | partial | skip`; then run the validator.
