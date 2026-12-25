// Compose the one edition every surface reads, and filter what may be published from it (E1–E3).
import {createHash} from 'node:crypto';
import {LOCAL, PUBLIC, assertStatus} from './record-status.mjs';
import {validDay} from './launches.mjs';

const sha = value => createHash('sha256').update(value).digest('hex');
// Object keys are sorted, so the same records give the same digest on another computer.
const stable = value => Array.isArray(value) ? '[' + value.map(stable).join(',') + ']'
  : value && typeof value === 'object' ? '{' + Object.keys(value).filter(key => value[key] !== undefined).sort()
    .map(key => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}' : JSON.stringify(value) ?? 'null';
const SHA256 = /^[a-f0-9]{64}$/;

export function launchRecords(rows, {fictional = false} = {}) {
  return rows.map(row => ({...row, status: {kind: 'launch',
    source: fictional ? 'Fictional sample edition' : 'Founder submission approved by a curator', sourceDate: row.submitted.slice(0, 10),
    licence: fictional ? 'Product fixture' : 'Published with the founder’s recorded consent',
    verification: fictional ? 'fictional-sample' : 'curator-approved', visibility: PUBLIC}}));
}

function finish({day, scope, fictional, listings, stallStatus, sources, privateFiles, pins}) {
  const ids = new Set();
  for (const row of listings) {
    assertStatus(row.status, row.id);
    for (const id of [row.id, ...(row.units ?? []).map(unit => unit.id)]) {
      if (ids.has(id)) throw Error('edition-duplicate-id: ' + id);
      ids.add(id);
    }
    if (row.units?.length) assertStatus(stallStatus, row.units[0].id);
  }
  for (const source of sources) if (!SHA256.test(source.manifestSha256)) throw Error('edition-source-digest-missing: ' + source.id);
  for (const file of privateFiles) if (!SHA256.test(file.sha256)) throw Error('edition-private-file-digest-missing: ' + file.role);
  // The records of a dataset are bound by its manifest digest. Launch records have no manifest, so they are hashed here.
  const digest = sha(stable({schema: 'msme-launch/edition/v1', day, scope, pins,
    launches: listings.filter(row => row.status.kind === 'launch'),
    datasets: sources.map(({id, manifestSha256}) => ({id, manifestSha256})), privateFiles: privateFiles.map(({role, sha256}) => ({role, sha256}))}));
  return {version: 3, day, digest, scope, sample: fictional, listings, ...(stallStatus ? {stallStatus} : {}), sources, privateFiles, pins};
}

/**
 * launches: approved rows from publicListings. datasets: [{source, listings, stallStatus}], each source bound to a manifest digest.
 * privateFiles: [{role, sha256, …}] kept on this computer. pins: owner revisions. Everything but consented launches stays local.
 */
export function composeEdition({day, launches = [], datasets = [], privateFiles = [], pins = {}, fictional = false}) {
  if (!validDay(day)) throw Error('invalid-edition-day');
  const listings = [...launchRecords(launches, {fictional}), ...datasets.flatMap(item => item.listings ?? [])];
  return finish({day, scope: LOCAL, fictional, listings, stallStatus: datasets.find(item => item.stallStatus)?.stallStatus ?? null,
    sources: datasets.flatMap(item => item.sources), privateFiles, pins});
}

/** The only path to a public file. It keeps records marked public and drops every dataset, stall and private file. */
export function publicEdition(edition) {
  return finish({day: edition.day, scope: PUBLIC, fictional: edition.sample, stallStatus: null, sources: [], privateFiles: [], pins: edition.pins,
    listings: edition.listings.filter(row => assertStatus(row.status, row.id).visibility === PUBLIC).map(({units, ...row}) => row)});
}
