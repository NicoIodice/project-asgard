/* Small HTML helpers shared by every view. */
export const $ = id => document.getElementById(id);

/** Escape text for safe interpolation into HTML (attributes included). */
export const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Replace {{name}} placeholders in a static HTML block from data/content.json. */
export const fill = (html, vars) => html.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : ''));

/** Show a visible error instead of an empty page (typical cause: opened via file://). */
export function showError(err) {
  console.error(err);
  const box = document.createElement('div');
  box.className = 'card load-error';
  box.setAttribute('role', 'alert');
  box.innerHTML = `<strong>Could not load the app data.</strong> ${esc(err.message)}<br>
    This app reads JSON files, so it must be served over HTTP: run <code>start-server.bat</code> (or
    <code>python -m http.server 8000</code> in the project folder) and open <code>http://localhost:8000</code>.
    Opening index.html directly from disk does not work.`;
  (document.querySelector('main') || document.body).prepend(box);
}
