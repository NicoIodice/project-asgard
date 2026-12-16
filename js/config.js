/* App-wide constants. Changing STORAGE_KEY would orphan existing saved progress. */
export const STORAGE_KEY = 'thorPlan2027.v1';

/** Endpoint of scripts/serve.py that reads / writes local/progress.json (relative, so it works under a sub-path). */
export const PROGRESS_URL = '__progress';

export const TABS = ['plan', 'progress', 'food', 'goal', 'lib', 'gear', 'settings'];

/** Data files, loaded in parallel at startup. key -> path relative to index.html. */
export const DATA_FILES = {
  defaults: 'data/defaults.json',
  weekdays: 'data/weekdays.json',
  muscles: 'data/muscles.json',
  bodyMap: 'data/body-map.json',
  exercises: 'data/exercises.json',
  dayTypes: 'data/day-types.json',
  phases: 'data/phases.json',
  mobility: 'data/mobility.json',
  content: 'data/content.json'
};

/** The "Road to July" countdown target. */
export const TARGET_DATE = '2027-07-01';
