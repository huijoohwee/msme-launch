import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {importVenues} from '../scripts/import-venues.mjs';
import {workspace} from '../scripts/owners.mjs';
import {transitCollection} from '../scripts/transit.mjs';
import {fixture} from './transit-browser.mjs';

test('service day joins a custom directory without exposing its private columns',async t=>{
  const {venues,dispose,dir}=fixture();
  t.after(dispose);
  const read=()=>importVenues(venues[0],venues[1],undefined,venues[2]);
  const {network,featureCollection,provenance}=await read();
  assert.equal(network.kind,'schedule');
  assert.equal(network.runs.length,1);
  assert.deepEqual(featureCollection.features.map(f=>f.properties.access.id),['001','002']);
  assert.equal(provenance.transit.linked,2);
  assert.equal(provenance.outputSha256,createHash('sha256').update(JSON.stringify(featureCollection)).digest('hex'));
  const packet=await transitCollection(network);
  assert.equal(packet.transit.schema,'transit-stops/v1');
  assert.equal(packet.transit.serviceDate,'20200102');
  assert.deepEqual(packet.features.map(f=>f.id),['001','002']);
  assert.equal(JSON.stringify(packet).includes('private-column'),false);
  await assert.rejects(transitCollection(),/Choose/);
  await assert.rejects(importVenues(venues[0],venues[2],undefined,venues[2]),/one transit/);
  await assert.rejects(importVenues(venues[0],venues[1],undefined,'--rail='+venues[0]),/digest/);
  writeFileSync(join(dir,'stops.txt'),'changed');
  await assert.rejects(read(),/digest mismatch/);
  writeFileSync(join(dir,'frequencies.txt'),'extra');
  await assert.rejects(read(),/Unexpected/);
});

test('the table reader comes from a commit on its owner’s main branch, whatever is checked out',()=>{
  const [,commit]=/SHEETS = '([a-f0-9]{40})'/.exec(readFileSync(new URL('../scripts/transit.mjs',import.meta.url),'utf8'));
  execFileSync('git',['-C',join(workspace,'agentic-sheets'),'merge-base','--is-ancestor',commit,'refs/remotes/origin/main']);
});
