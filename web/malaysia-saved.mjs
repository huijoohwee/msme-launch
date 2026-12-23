const key = 'msme-launch.malaysia-selected-pois';
export function validMalaysiaPoi(row) {
  return row && /^osm-(node|way|relation)-\d+$/.test(row.id) && row.area === 'Malaysia' &&
    typeof row.name === 'string' && row.name.length > 0 && row.name.length <= 600 &&
    typeof row.category === 'string' && row.category.length > 0 && row.category.length <= 200 &&
    Array.isArray(row.coords) && row.coords.length === 2 && row.coords.every(Number.isFinite) &&
    Math.abs(row.coords[0]) <= 180 && Math.abs(row.coords[1]) <= 90;
}
export function readMalaysiaSelections(storage = globalThis.localStorage) {
  try {
    const rows = JSON.parse(storage.getItem(key));
    return Array.isArray(rows) ? rows.filter(validMalaysiaPoi) : [];
  } catch { return []; }
}
export function writeMalaysiaSelections(rows, storage = globalThis.localStorage) {
  try {
    const selected = rows.filter(validMalaysiaPoi);
    if (selected.length) storage.setItem(key, JSON.stringify(selected));
    else storage.removeItem(key);
  } catch {}
}
