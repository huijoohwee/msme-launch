import {approvedSocialHosts} from '../src/links.mjs';
import {publicListings} from '../src/launches.mjs';
import {recordInputs} from '../src/projections.mjs';
import {ownerImport} from './owners.mjs';

/** Approved launch records with consent, in the order of the shared Base table. */
export async function launchRows(records, day, {fictional = false} = {}) {
  const rows = publicListings(records, day, approvedSocialHosts(fictional, process.env.MSME_APPROVED_SOCIAL_HOSTS));
  const {projectTable} = await ownerImport('agentic-base', 'src/projectors.mjs');
  const table = projectTable({...recordInputs(rows), view: {kind: 'table', columns: ['name', 'category', 'area', 'day']}});
  const byId = new Map(rows.map(row => [row.id, row]));
  return table.rows.map(row => byId.get(row.id));
}

/** Kept for test/journeys.test.mjs, which the parked street lane also changes. No command calls it. Remove it when that lane closes. */
export async function snapshotFor(sample) {
  if (sample !== true) throw Error('There is one edition. Use localEdition or launchEdition.');
  return (await import('../test/fixtures/edition.mjs')).fixtureEdition();
}
