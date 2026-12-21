import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {ownerFile} from '../scripts/owners.mjs';

// Exercise the actual transit click binding even when CI has no private transit feed.
export async function checkReachInteraction() {
  const {outputFiles} = await build({entryPoints: ['web/transit-map.mjs'], bundle: true, format: 'esm',
    write: false, alias: {'geo-owner': ownerFile('agentic-geo', 'src/core.mjs')}});
  const {createReachLayer} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const canvas = {}, handlers = {}, source = {setData: () => Promise.resolve()};
  const map = {on: (type, fn) => { handlers[type] = fn; }, getCanvas: () => canvas,
    getSource: () => source, getLayer: () => true};
  let drag;
  class Marker {
    setLngLat() { return this; }
    addTo() { return this; }
    remove() {}
    on(type, fn) { if (type === 'dragend') drag = fn; }
    getLngLat() { return {toArray: () => [3, 4]}; }
  }
  const container = {ownerDocument: {createElement: () => ({setAttribute() {}})},
    classList: {remove() {}, toggle() {}}};
  const choices = [], layer = createReachLayer(map, Marker, container, error => { throw error; });
  layer.set({origin: {name: 'Origin', coords: [0, 0]}, nearest: coords => choices.push(coords)});
  const click = target => handlers.click({originalEvent: {target}, lngLat: {toArray: () => [1, 2]}});
  click({}); // Venue or group control, including a detached node after selection.
  assert.deepEqual(choices, []);
  click(canvas);
  drag();
  assert.deepEqual(choices, [[1, 2], [3, 4]]);
  layer.set(null);
  click(canvas);
  assert.equal(choices.length, 2);
}
