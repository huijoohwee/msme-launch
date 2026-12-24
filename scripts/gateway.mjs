import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {ownerFile, ownerImport, root} from './owners.mjs';
import {snapshotFor} from './snapshot.mjs';
import {bindRoutes} from '../src/routes.mjs';
import {streetNetwork} from './streets.mjs';
import {editionWalks} from '../web/walks.mjs';

export function routeIdentity() {
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
  const schemaDigest = createHash('sha256').update(readFileSync(join(root, 'src/routes.mjs'))).digest('hex');
  return {revision, schemaDigest};
}

export async function bindDirectory(snapshot, {editionCache, shared} = {}) {
  const deps = shared ?? await (async () => {
    const {createResolver} = await ownerImport('agentic-gateway', 'resolver.mjs');
    const {openStreetMapPointLink, sphericalDistanceMeters} = await ownerImport('agentic-geo', 'src/core.mjs');
    const {decodePolyline6ToLngLatPairs} = await ownerImport('agentic-geo', 'src/routes.mjs');
    const {indexRouting} = await ownerImport('agentic-geo', 'src/routing.mjs');
    const {createSgPlanningAreaIndex} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
    const featureCollection = JSON.parse(readFileSync(ownerFile('agentic-geo', 'data/sg/planning-areas/planning-areas.geojson'), 'utf8'));
    const manifest = JSON.parse(readFileSync(ownerFile('agentic-geo', 'data/sg/planning-areas/manifest.json'), 'utf8'));
    const boundaryIndex = createSgPlanningAreaIndex(featureCollection);
    return {
      createResolver,
      indexRouting,
      openStreetMapPointLink,
      sphericalDistanceMeters,
      decodePolyline6ToLngLatPairs,
      identity: routeIdentity(),
      planningAreas: {boundaryIndex, featureCollection, manifest},
    };
  })();

  const rawWalks = JSON.parse(readFileSync(join(root, 'data', snapshot.sample ? 'sample-walks.json' : 'walks.json'), 'utf8')).walks;
  const walks = editionWalks(rawWalks, snapshot.listings, deps.decodePolyline6ToLngLatPairs, deps.sphericalDistanceMeters);
  // Local hosts can state how many records the curator holds back. Public builds do not carry this count.
  const submitted = JSON.parse(readFileSync(join(root, 'data', snapshot.sample ? 'sample.json' : 'launches.json'), 'utf8')).length;
  const cache = editionCache ?? new Map();
  const currentEdition = snapshot.sample ? 'sample' : 'live';

  const api = bindRoutes(snapshot, deps.createResolver, deps.identity, {
    walks,
    network: streetNetwork(Boolean(snapshot.sample)),
    indexRouting: deps.indexRouting,
    distanceMeters: (a, b) => deps.sphericalDistanceMeters(a, b, 6371008.8),
    openStreetMapPointLink: deps.openStreetMapPointLink,
    planningAreas: deps.planningAreas,
    withheld: Math.max(0, submitted - snapshot.listings.length),
    async resolveEdition(targetEdition) {
      if (targetEdition === currentEdition) return api;
      if (!cache.has(targetEdition)) {
        cache.set(targetEdition, (async () => {
          const otherSnapshot = await snapshotFor(targetEdition === 'sample');
          return bindDirectory(otherSnapshot, {editionCache: cache, shared: deps});
        })());
      }
      return cache.get(targetEdition);
    },
  });
  cache.set(currentEdition, Promise.resolve(api));
  return api;
}
