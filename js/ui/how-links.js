/* "Watch how" / "Pictures" links; a precise search term (ex.q) finds better form videos than the display name. */
import { D } from '../data.js';

export function howLinks(id) {
  const ex = D.exercises[id];
  const q = encodeURIComponent((ex.q || ex.n) + ' proper form');
  return `<span class="how"><a href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">▶ Watch how</a>` +
    `<a href="https://www.google.com/search?tbm=isch&q=${q}" target="_blank" rel="noopener">🖼 Pictures</a></span>`;
}
