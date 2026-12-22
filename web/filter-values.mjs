import {filterListings} from '../src/launches.mjs';

export function readFilter(select) {
  if (!select.multiple) return select.value;
  const values = [...select.selectedOptions].map(option => option.value).filter(Boolean);
  return values.length > 1 ? values : values[0] ?? '';
}
export function setFilter(select, value) {
  const values = new Set(Array.isArray(value) ? value : value ? [value] : []);
  if (!select.multiple) { select.value = [...values][0] ?? ''; return; }
  const valid = [...select.options].filter(option => option.value && values.has(option.value));
  for (const option of select.options) option.selected = valid.length ? valid.includes(option) : option.value === '';
}
export function removeFilter(select, value) {
  const current = readFilter(select), values = Array.isArray(current) ? current : current ? [current] : [];
  setFilter(select, values.filter(item => item !== value));
}
export function filterWithSelections(rows, filters) {
  const {area, category} = filters;
  const base = filterListings(rows, {...filters, area:Array.isArray(area) ? '' : area, category:Array.isArray(category) ? '' : category});
  return base.filter(row => (!Array.isArray(area) || area.includes(row.area)) && (!Array.isArray(category) || category.includes(row.category)));
}
