// Fictional businesses, walks and streets. Only automated tests and the scripted chat demo may import this file (E5).
import {readFileSync} from 'node:fs';
import {composeEdition, publicEdition} from '../../src/edition.mjs';
import {withHost} from '../../scripts/edition.mjs';
import {pins} from '../../scripts/owners.mjs';
import {launchRows} from '../../scripts/snapshot.mjs';
import {streetNetwork} from '../../scripts/streets.mjs';

export const FIXTURE_DAY = '2026-12-02';
const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
export const fixtureRecords = () => json('./sample.json');
export const fixtureWalks = () => json('./sample-walks.json');

/** The fixture passes through the same composer and publication filter as real records. */
export async function fixtureEdition({day = FIXTURE_DAY} = {}) {
  const records = fixtureRecords();
  const edition = publicEdition(composeEdition({day, fictional: true, launches: await launchRows(records, day, {fictional: true}), pins}));
  return withHost(edition, {walks: fixtureWalks().walks, network: streetNetwork(true), submitted: records.length});
}

/** An edition with no approved launch, as the public site is today. */
export async function emptyEdition(day = FIXTURE_DAY) {
  return withHost(publicEdition(composeEdition({day, launches: [], pins})), {walks: [], submitted: 0});
}
