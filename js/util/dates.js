/* Date helpers. Dates are 'YYYY-MM-DD' strings in local time; comparing them as strings is chronological. */
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const TODAY = iso(new Date());
export const fmt = (s, o) => parse(s).toLocaleDateString('en-GB', o || { weekday: 'short', day: 'numeric', month: 'short' });
/** 0 = Monday … 6 = Sunday */
export const weekdayIndex = s => (parse(s).getDay() + 6) % 7;
export const mondayOf = s => addDays(s, -weekdayIndex(s));
