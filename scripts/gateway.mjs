import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {ownerFile, ownerImport, root} from './owners.mjs';
import {bindRoutes} from '../src/routes.mjs';
import {editionWalks} from '../web/walks.mjs';

export function routeIdentity() {
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
  const schemaDigest = createHash('sha256').update(readFileSync(join(root, 'src/routes.mjs'))).digest('hex');
  return {revision, schemaDigest};
}

export async function bindDirectory(snapshot) {
  const {createResolver} = await ownerImport('agentic-gateway', 'resolver.mjs');
  const {openStreetMapPointLink, sphericalDistanceMeters} = await ownerImport('agentic-geo', 'src/core.mjs');
  const {decodePolyline6ToLngLatPairs} = await ownerImport('agentic-geo', 'src/routes.mjs');
  const rawWalks = JSON.parse(readFileSync(join(root, 'data', snapshot.sample ? 'sample-walks.json' : 'walks.json'), 'utf8')).walks;
  const walks = editionWalks(rawWalks, snapshot.listings, decodePolyline6ToLngLatPairs, sphericalDistanceMeters);
  const featureCollection = JSON.parse(readFileSync(ownerFile('agentic-geo', 'data/sg/planning-areas/planning-areas.geojson'), 'utf8'));
  const manifest = JSON.parse(readFileSync(ownerFile('agentic-geo', 'data/sg/planning-areas/manifest.json'), 'utf8'));
  let boundaryIndex = null;
  if (existsSync(ownerFile('agentic-geo', 'src/boundaries.mjs'))) {
    const {createSgPlanningAreaIndex} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
    boundaryIndex = createSgPlanningAreaIndex(featureCollection);
  }
  return bindRoutes(snapshot, createResolver, routeIdentity(), {
    walks,
    distanceMeters: (a, b) => sphericalDistanceMeters(a, b, 6371008.8),
    openStreetMapPointLink,
    planningAreas: {boundaryIndex, featureCollection, manifest},
  });
}
