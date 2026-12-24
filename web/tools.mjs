import {createResolver} from 'gateway-owner';
import {openStreetMapPointLink, sphericalDistanceMeters} from 'geo-owner';
import {createSgPlanningAreaIndex} from 'boundaries-owner';
import directory from 'singapore-directory';
import walks from 'edition-walks';
import identity from 'route-identity';
import network from 'edition-streets';
import {indexRouting} from 'street-routing';
import {READ_ONLY_ANNOTATIONS, bindRoutes, directoryTool, journeysTool, listingTool, placeTools, planningAreasTool} from '../src/routes.mjs';

export function register(host, snapshot) {
  const boundaryIndex = typeof createSgPlanningAreaIndex === 'function' ? createSgPlanningAreaIndex(directory.areas) : null;
  const api = bindRoutes(snapshot, createResolver, identity, {
    walks,
    network,
    indexRouting,
    distanceMeters: (a, b) => sphericalDistanceMeters(a, b, 6371008.8),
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
