import {createResolver} from 'gateway-owner';
import {openStreetMapPointLink, sphericalDistanceMeters} from 'geo-owner';
import {createBoundaryIndex, createSgPlanningAreaIndex} from 'boundaries-owner';
import {malaysiaState} from 'malaysia-areas-owner';
import directory from 'singapore-directory';
import walks from 'edition-walks';
import identity from 'route-identity';
import network from 'edition-streets';
import {indexRouting} from 'street-routing';
import {createMapPlaces} from '../src/map-places.mjs';
import {READ_ONLY_ANNOTATIONS, bindRoutes, directoryTool, journeysTool, listingTool, placeTools, planningAreasTool} from '../src/agent-tools.mjs';

export function register(host, snapshot) {
  const boundaryIndex = typeof createSgPlanningAreaIndex === 'function' ? createSgPlanningAreaIndex(directory.areas) : null;
  const distanceMeters = (a, b) => sphericalDistanceMeters(a, b, 6371008.8);
  // The same files and the same reader as the local agents, fetched from this site when a question needs them.
  const mapPlaces = snapshot.mapPlaces ? createMapPlaces({createBoundaryIndex, malaysiaState, distanceMeters,
    readJson: async name => (await import('./malaysia-poi.mjs')).readView(name)}) : null;
  const api = bindRoutes(snapshot, createResolver, identity, {
    walks,
    network,
    indexRouting,
    distanceMeters,
    mapPlaces,
    privateNetwork: Boolean(network && snapshot.privateFiles?.some(({role}) => role === 'streets')),
    openStreetMapPointLink,
    planningAreas: {boundaryIndex, featureCollection: directory.areas},
  });
  let last;
  for (const tool of [listingTool, journeysTool, planningAreasTool, ...placeTools, directoryTool]) {
    last = host.registerTool({
      ...tool,
      annotations: {...READ_ONLY_ANNOTATIONS},
      execute: args => api.callTool(tool.name, args ?? {}),
    });
  }
  return last;
}
