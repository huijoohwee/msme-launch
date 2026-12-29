import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {hostOf} from './edition.mjs';
import {ownerFile, ownerImport, root} from './owners.mjs';
import {bindRoutes} from '../src/agent-tools.mjs';
import {editionWalks} from '../web/walks.mjs';

export function routeIdentity() {
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
  const schemaDigest = createHash('sha256').update(readFileSync(join(root, 'src/agent-tools.mjs'))).digest('hex');
  return {revision, schemaDigest};
}

/** Bind the shared reads to one edition. The host's street file, walks and withheld count come with the edition it was composed for. */
export async function bindDirectory(edition) {
  const {createResolver} = await ownerImport('agentic-gateway', 'resolver.mjs');
  const {openStreetMapPointLink, sphericalDistanceMeters} = await ownerImport('agentic-geo', 'src/core.mjs');
  const {decodePolyline6ToLngLatPairs} = await ownerImport('agentic-geo', 'src/routes.mjs');
  const {indexRouting} = await ownerImport('agentic-geo', 'src/routing.mjs');
  const {createSgPlanningAreaIndex} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
  const featureCollection = JSON.parse(readFileSync(ownerFile('agentic-geo', 'data/sg/planning-areas/planning-areas.geojson'), 'utf8'));
  const manifest = JSON.parse(readFileSync(ownerFile('agentic-geo', 'data/sg/planning-areas/manifest.json'), 'utf8'));
  const {walks = [], network = null, privateNetwork = false, submitted = null, mapPlaces = null} = hostOf(edition);
  const launches = edition.listings.filter(row => row.status.kind === 'launch').length;
  return bindRoutes(edition, createResolver, routeIdentity(), {
    walks: editionWalks(walks, edition.listings, decodePolyline6ToLngLatPairs, sphericalDistanceMeters),
    network, privateNetwork, indexRouting, mapPlaces, openStreetMapPointLink,
    distanceMeters: (a, b) => sphericalDistanceMeters(a, b, 6371008.8),
    planningAreas: {boundaryIndex: createSgPlanningAreaIndex(featureCollection), featureCollection, manifest},
    // Local hosts can state how many launch records the curator holds back. Public builds do not carry this count.
    withheld: submitted === null ? null : Math.max(0, submitted - launches),
  });
}
