// Invented venues, stalls and timetables, read through the curator's import and composed as a local edition. Tests only (E5).
import {createHash} from 'node:crypto';
import {composeEdition} from '../../src/edition.mjs';
import {venueSnapshot} from '../../src/venues.mjs';
import {withHost} from '../../scripts/edition.mjs';
import {importVenues} from '../../scripts/import-venues.mjs';
import {pins, prepareOwners} from '../../scripts/owners.mjs';
import {venueStreets} from '../../scripts/streets.mjs';

/** The same arguments as npm run import:venues, plus an optional street file. */
export async function venueEdition(args, {streets} = {}) {
  prepareOwners();
  const [file, manifest, transit] = args, project = await importVenues(file, manifest, undefined, transit);
  const {attribution} = project.featureCollection, network = streets ? await venueStreets(streets) : null;
  const status = {kind: 'hawker-centre', source: attribution.source, sourceDate: attribution.asOf, licence: attribution.licence,
    verification: 'fictional-sample', visibility: 'local'};
  const edition = composeEdition({day: attribution.asOf, pins, datasets: [{listings: venueSnapshot(project).listings.map(row => ({...row, status})),
    stallStatus: {...status, kind: 'stall-registration'},
    sources: [{...status, id: 'fixture-venues', records: project.featureCollection.features.length,
      manifestSha256: createHash('sha256').update(project.provenance.outputSha256 + (streets ?? '')).digest('hex')}]}]});
  return withHost(edition, {walks: [], network, privateNetwork: Boolean(network), submitted: 0, centres: project,
    transit: async () => project.network ? project : null});
}
