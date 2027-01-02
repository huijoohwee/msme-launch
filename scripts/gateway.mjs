import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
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

/** Resolve the lark-cli user openId so the connector's principal check passes. Returns null when unavailable. */
function resolveLarkPrincipalId(binary) {
  try {
    const out = execFileSync(binary, ['whoami', '--json', '--as', 'user'], {encoding: 'utf8', maxBuffer: 64_000});
    return JSON.parse(out).onBehalfOf?.openId ?? null;
  } catch { return null; }
}

/**
 * Read a Lark Doc through the gateway's lark-doc connector. When MSME_GATEWAY_DIR is set,
 * imports from the local checkout (so unreleased connector fixes are exercised); otherwise
 * the pinned connector is used. Returns a short summary object, or an error object.
 */
export async function readLarkOverview({gatewayDir = process.env.MSME_GATEWAY_DIR, binary} = {}) {
  if (!gatewayDir) return null;
  const cliBinary = binary ?? process.env.LARK_CLI_BINARY;
  if (!cliBinary) return {error: 'LARK_CLI_BINARY not set'};
  const principalId = resolveLarkPrincipalId(cliBinary);
  if (!principalId) return {error: 'lark-cli user identity unavailable'};
  try {
    const {createLarkDocCliClient} = await import(pathToFileURL(join(resolve(gatewayDir), 'connectors/lark-doc.mjs')));
    const client = createLarkDocCliClient(
      {sourceId: 'pmfdb-overview', documentId: 'ETEFdVOn7ovCqBxnMLElijG1gOg', principalId},
      {binary: cliBinary},
    );
    const snap = await client.read();
    const content = snap.content ?? '';
    const lines = content.split('\n').filter(Boolean);
    const head = lines.slice(0, 8).join('\n');
    return {documentId: snap.source.documentId, chars: content.length, lines: lines.length, head};
  } catch (error) {
    return {error: error.message || String(error)};
  }
}

/** Bind the shared reads to one edition. The host's street file, walks and withheld count come with the edition it was composed for. */
export async function bindDirectory(edition) {
  const {createResolver} = await ownerImport('agentic-gateway', 'resolver.mjs');
  const {openStreetMapPointLink, sphericalDistanceMeters} = await ownerImport('agentic-geo', 'src/core.mjs');
  const {decodePolyline6ToLngLatPairs} = await ownerImport('agentic-geo', 'src/routes.mjs');
  const {indexRouting} = await ownerImport('agentic-geo', 'src/routing.mjs');
  const {createSgPlanningAreaIndex} = await ownerImport('agentic-geo', 'src/boundaries.mjs');
  const featureCollection = JSON.parse(readFileSync(ownerFile('agentic-geo', 'data/sg/planning-areas/planning-areas.geojson'), 'utf8'));
  const {walks = [], network = null, privateNetwork = false, submitted = null, mapPlaces = null} = hostOf(edition);
  const launches = edition.listings.filter(row => row.status.kind === 'launch').length;
  return bindRoutes(edition, createResolver, routeIdentity(), {
    walks: editionWalks(walks, edition.listings, decodePolyline6ToLngLatPairs, sphericalDistanceMeters),
    network, privateNetwork, indexRouting, mapPlaces, openStreetMapPointLink,
    distanceMeters: (a, b) => sphericalDistanceMeters(a, b, 6371008.8),
    planningAreas: {boundaryIndex: createSgPlanningAreaIndex(featureCollection), featureCollection},
    // Local hosts can state how many launch records the curator holds back. Public builds do not carry this count.
    withheld: submitted === null ? null : Math.max(0, submitted - launches),
    larkOverview: readLarkOverview,
  });
}
