// E4: one layout serves every output. The page may ask what an edition holds, never which edition it is in.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import test from 'node:test';

const folder = new URL('../web/', import.meta.url);
const files = readdirSync(folder).filter(name => /\.(?:mjs|js|css|html)$/.test(name))
  .map(name => ({name, text: readFileSync(new URL(name, folder), 'utf8')}));
const found = pattern => files.flatMap(({name, text}) => [...text.matchAll(pattern)].map(match => name + ': ' + match[0]));

// Data, or a plain statement of what the edition holds. A new field needs a reason to be here.
const held = new Set(['listings', 'day', 'digest', 'label', 'credits', 'landing', 'mapPlaces', 'planningAreas',
  'privateFiles', 'reviewCodes', 'transit']);

test('the page reads only what an edition holds', () => {
  const reads = found(/\b(?:snapshot|toolEdition)\??\.[a-zA-Z]+/g);
  assert.ok(reads.length > 10, 'the scan found the reads it checks');
  assert.deepEqual(reads.filter(read => !held.has(read.split('.').at(-1))), []);
});

test('no page code asks which edition it is in', () => {
  assert.deepEqual(found(/\b(?:scope|fictional|sample|review|venues|edition|isLocal|isPublic|isReview|isSample)\s*(?:===|!==)/g), []);
  assert.deepEqual(found(/\blabel\s*(?:===|!==)\s*['"](?:Local|Public|Sample)/g), []);
  assert.deepEqual(found(/(['"`])(?:Local|Public|Sample) (?:edition|venue (?:file|review))\1/gi), []);
  assert.deepEqual(found(/\b(?:venue-workspace|map-workspace|phone-bar|phone-sheet|board-discovery|browse-discovery|full-map)\b/g), []);
});

test('the page has one toolbar, one map and one listings panel', () => {
  const page = files.find(({name}) => name === 'index.html').text;
  for (const part of [/<nav\b/g, /id="map-dock"/g, /class="feed"/g, /id="results"/g, /id="brief-form"/g, /id="board-dates"/g, /id="planning-areas"/g]) {
    assert.equal(page.match(part)?.length, 1, String(part));
  }
});
