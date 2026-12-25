// The one local edition: launches, reviewed centres and Malaysian map places, plus this computer's private street file.
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {composeEdition, publicEdition} from '../src/edition.mjs';
import {createMapPlaces} from '../src/map-places.mjs';
import {singaporeDay} from '../src/launches.mjs';
import {reviewSnapshot} from '../src/venues.mjs';
import {devConfigPath, loadDevConfig} from '../src/dev-config.mjs';
import {mapView} from './malaysia-poi.mjs';
import {ownerImport, pins, root} from './owners.mjs';
import {openSharedData, readCentres} from './shared-data.mjs';
import {launchRows} from './snapshot.mjs';
import {venueStreets} from './streets.mjs';

const json = path => JSON.parse(readFileSync(path, 'utf8'));
const launchFile = join(root, 'data/launches.json');
// What a local host knows beyond the records themselves. None of it is part of the edition or reaches a public file.
const hosts = new WeakMap();
export const withHost = (edition, host) => { hosts.set(edition, host); return edition; };
export const hostOf = edition => hosts.get(edition) ?? {};

/** The private files saved by `npm run dev -- --configure`. Every local surface reads the same ones. */
export function privateInputs(path = devConfigPath(root)) {
  if (!existsSync(path)) return {};
  const {venues} = loadDevConfig(path);
  if (venues[0] !== '--shared') throw Error('The saved local preview reads its own venue files, so chat and agents cannot match the map. Run npm run dev -- --configure --shared to use the one edition.');
  const streets = venues.find(arg => arg.startsWith('--streets='))?.slice(10);
  if (streets && !existsSync(streets)) throw Error('The private street file is missing: ' + streets + '. Restore it, or run npm run dev -- --configure --shared to leave it out.');
  return streets ? {streets} : {};
}

const launchHost = () => ({walks: json(join(root, 'data/walks.json')).walks, submitted: json(launchFile).length});

/** Approved launches with recorded consent. Reads no dataset, so it builds where Agentic Data is not available. */
export async function launchEdition(day = singaporeDay()) {
  const edition = composeEdition({day, launches: await launchRows(json(launchFile), day), pins});
  return withHost(publicEdition(edition), launchHost());
}

/** The view is prepared on first use, so a question about Singapore never waits for the Malaysian files. */
export async function openMapPlaces(data) {
  let prepared = null;
  const view = () => prepared ??= mapView(data).catch(error => { prepared = null; throw error; });
  const {createBoundaryIndex} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
  const {sphericalDistanceMeters} = await ownerImport('agentic-geo', 'src/core.mjs');
  return {view, places: createMapPlaces({readJson: async name => JSON.parse(await readFile(join((await view()).directory, name), 'utf8')),
    createBoundaryIndex, distanceMeters: (a, b) => sphericalDistanceMeters(a, b, 6371008.8)})};
}

/** Every record on this computer. Stops with the reason when Agentic Data is missing. */
export async function localEdition({day = singaporeDay(), inputs = privateInputs(), data} = {}) {
  data ??= await openSharedData();
  const centres = readCentres(data), {attribution} = centres.featureCollection, {units} = attribution;
  const map = data.manifest('my-osm-poi'), source = (id, dataset, kind, credit, verification, records, withheld) => ({id, kind, revision: data.revision,
    manifestSha256: data.manifestSha256(dataset), source: credit.source, sourceUrl: credit.sourceUrl, sourceDate: credit.asOf, accessedOn: credit.accessedOn,
    licence: credit.licence, licenceUrl: credit.licenceUrl, verification, visibility: 'local', records, withheld});
  const status = ({kind, source, sourceDate, licence, verification, visibility}) => ({kind, source, sourceDate, licence, verification, visibility});
  const {stalls} = centres.provenance;
  const sources = [
    source('sg-hawker-centres', 'sg-hawker-centres', 'hawker-centre', attribution, 'listed-by-nea', centres.featureCollection.features.length, centres.provenance.withheldCount),
    source('sg-hawker-stalls', 'sg-hawker-centres', 'stall-registration', units, 'registered-address', stalls.linked, stalls.withheld),
    source('my-osm-poi', 'my-osm-poi', 'map-place', map.attribution, 'unverified', map.review.featureCount, map.review.withheldCount),
  ];
  const network = inputs.streets ? await venueStreets(inputs.streets) : null;
  const edition = composeEdition({day, pins: {...pins, 'agentic-data': data.revision}, launches: await launchRows(json(launchFile), day),
    datasets: [{sources, stallStatus: status(sources[1]), listings: reviewSnapshot(centres).listings.map(row => ({...row, status: status(sources[0])}))}],
    privateFiles: network ? [{role: 'streets', id: network.id, sourceDate: network.sourceDate,
      sha256: createHash('sha256').update(readFileSync(inputs.streets)).digest('hex')}] : []});
  const {view, places} = await openMapPlaces(data);
  return withHost(edition, {...launchHost(), network, privateNetwork: Boolean(network), mapPlaces: places, mapView: view, centres});
}
