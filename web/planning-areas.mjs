import { mountDataView } from 'base-browser-view';
import directory from 'singapore-directory';

export async function mountPlanningAreas(host) {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./planning-area-table.css', import.meta.url).href;
  const ready = new Promise((resolve, reject) => {
    stylesheet.onload = resolve;
    stylesheet.onerror = () => reject(new Error('Planning area table styles could not load'));
  });
  const table = document.createElement('div');
  root.replaceChildren(stylesheet, table);
  await ready;
  mountDataView(table, {
    ariaLabel: 'Singapore planning areas',
    columns: [{ id: 'area', name: 'Area' }, { id: 'region', name: 'Region' }],
    rows: directory.areas.features.map(({ id, properties }) => ({
      id: String(id),
      cells: [properties.name, properties.region],
    })).sort((left, right) => left.cells[0].localeCompare(right.cells[0])),
  });
}
