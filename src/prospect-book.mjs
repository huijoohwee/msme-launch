// The private list of businesses someone is following up: a stage, a note and what they confirmed. One file on this computer.
import {readConfirmed} from './prospects.mjs';

export const BOOK = 'msme-launch/prospects/v1', MAX_SAVED = 500, MAX_NOTE = 2000;
export const STAGES = Object.freeze({'to-check': 'To check', ready: 'Ready to contact', contacted: 'Contacted', meeting: 'Meeting set', won: 'Won', 'not-now': 'Not now'});
const ID = /^osm-(?:node|way|relation)-[1-9]\d{0,15}$/, DAY = /^\d{4}-\d{2}-\d{2}$/;
const fail = (code, message) => { throw Object.assign(Error(message), {code}); };
const text = (value, max, name) => typeof value === 'string' && value.length <= max ? value : fail('invalid-prospect', name + ' must be text up to ' + max + ' characters.');
const day = value => DAY.test(value ?? '') && Number.isFinite(Date.parse(value)) ? value : fail('invalid-prospect', 'A saved date could not be read.');

function readEntry(row) {
  if (!ID.test(row?.id ?? '') || !Object.hasOwn(STAGES, row.stage) || !Array.isArray(row.coords) || row.coords.length !== 2 || !row.coords.every(Number.isFinite)) fail('invalid-prospect', 'A saved business could not be read.');
  if (!text(row.name, 120, 'The name').trim()) fail('invalid-prospect', 'A saved business has no name.');
  return {id: row.id, name: row.name, category: text(row.category, 40, 'The category'), address: row.address === null ? null : text(row.address, 1300, 'The address'), coords: [...row.coords],
    stage: row.stage, note: text(row.note, MAX_NOTE, 'The note'), confirmed: readConfirmed(row.confirmed), addedOn: day(row.addedOn), updatedOn: day(row.updatedOn)};
}
export const emptyBook = () => ({schema: BOOK, revision: 1, saved: []});
/** Checks every field of a stored list, so a damaged file is refused and never half read. */
export function readBook(value) {
  if (value?.schema !== BOOK || !Number.isSafeInteger(value.revision) || value.revision < 1 || !Array.isArray(value.saved) || value.saved.length > MAX_SAVED) fail('invalid-prospect', 'This is not a list of prospects.');
  const saved = value.saved.map(readEntry);
  if (new Set(saved.map(row => row.id)).size !== saved.length) fail('invalid-prospect', 'A business is saved twice.');
  return {schema: BOOK, revision: value.revision, saved};
}
/** Adds a business or changes its stage, note or confirmed checks. The business facts come from the lookup, never from the page. */
export function saveProspect(book, business, {stage, note, confirmed} = {}, today) {
  const old = book.saved.find(row => row.id === business.id);
  if (!old && book.saved.length >= MAX_SAVED) fail('too-many-prospects', 'The list holds ' + MAX_SAVED + ' businesses. Remove one first.');
  const {id, name, category, address, coords} = business;
  const row = {id, name, category, address, coords, stage: stage ?? old?.stage ?? 'to-check', note: note ?? old?.note ?? '', confirmed: confirmed ?? old?.confirmed ?? {}, addedOn: old?.addedOn ?? today, updatedOn: today};
  return readBook({...book, revision: book.revision + 1, saved: old ? book.saved.map(item => item.id === id ? row : item) : [...book.saved, row]});
}
export function removeProspect(book, id) {
  if (!book.saved.some(row => row.id === id)) fail('prospect-not-saved', 'That business is not in your list.');
  return readBook({...book, revision: book.revision + 1, saved: book.saved.filter(row => row.id !== id)});
}
