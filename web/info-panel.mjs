import {shortDigest} from '../src/edition-name.mjs';
import {$, el, link} from './dom.mjs';

// What the reader is looking at, who supplied it and which files stay on this computer. All of it is build data.
export function mountInfoPanel({label, day, digest, credits = [], privateFiles = []}) {
  $('edition').textContent = label;
  $('edition-date').append('Edition date ', Object.assign(el('time', day), {dateTime: day}), ...(digest ? [' · ' + shortDigest(digest)] : []));
  const cls = 'agentic-panel-section-description';
  const notes = credits.map(({parts, note}) => {
    const line = el('div', undefined, cls);
    for (const [index, {text, url}] of parts.entries())
      line.append(...(index ? [' · '] : []), url ? Object.assign(link(text, url), {target: '_blank', rel: 'noopener noreferrer'}) : text);
    if (note) line.append(' · ' + note);
    return line;
  });
  const files = privateFiles.map(({role, id, sourceDate}) => el('div', (role === 'streets' ? 'Street network ' : 'File ') + id + ' · ' + sourceDate + ' · Private to this computer', cls + ' private-file'));
  $('online-map-note').before(...notes, ...files);

  let loading;
  $('planning-areas').addEventListener('toggle', () => {
    if (!$('planning-areas').open || loading) return;
    const host = $('planning-areas-table');
    loading = import('./planning-areas.mjs').then(({mountPlanningAreas}) => mountPlanningAreas(host)).catch(error => {
      const status = el('p', error.message);
      status.setAttribute('role', 'status');
      (host.shadowRoot ?? host).replaceChildren(status);
      loading = undefined;
    });
  });
}
