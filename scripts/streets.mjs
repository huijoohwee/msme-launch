import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {extractAsset, ownerImport, prepareOwners, root} from './owners.mjs';

const MAX_BYTES = 500_000;

/** The reviewed street network for an edition, or null when none has been admitted. */
export function streetNetwork(sample) {
  const path = join(root, 'data', sample ? 'sample-streets.json' : 'streets.json');
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

/** A curator's compiled network for the private venue review. Never read by the live edition. */
export async function venueStreets(path) {
  const bytes = readFileSync(path);
  if (bytes.length >= MAX_BYTES) throw Error('Street network exceeds 500,000 bytes. Use a smaller locality.');
  const network = JSON.parse(bytes);
  const {indexRouting} = await ownerImport('agentic-geo', 'src/routing.mjs');
  indexRouting(network);
  return network;
}

/** Compile an extract whose source and rights the curator has already reviewed. Makes no request. */
export async function compileStreets(source, {id, sourceDate, fictional = false}) {
  prepareOwners();
  extractAsset('agentic-gateway', 'connectors/osm-street-network.mjs');
  const {compileOsmStreets} = await ownerImport('agentic-gateway', 'connectors/osm-street-network.mjs');
  const {indexRouting} = await ownerImport('agentic-geo', 'src/routing.mjs');
  const {network: compiled, review} = compileOsmStreets(source, {id, sourceDate});
  // Invented streets must never carry a real map credit.
  const network = fictional
    ? {...compiled, attribution: 'Fictional sample streets', licence: 'Product fixture. Not map data.'} : compiled;
  indexRouting(network);
  const text = JSON.stringify(network) + '\n';
  if (Buffer.byteLength(text) >= MAX_BYTES) throw Error('Street network exceeds 500,000 bytes. Use a smaller locality.');
  return {network, review, text};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [input, output, id, sourceDate, flag] = process.argv.slice(2);
  if (!input || !output || !id || !sourceDate || (flag !== undefined && flag !== '--fictional')) {
    console.error('Usage: node scripts/streets.mjs extract.osm.json output.json network-id YYYY-MM-DD [--fictional]');
    process.exit(1);
  }
  const {text, review} = await compileStreets(JSON.parse(readFileSync(input, 'utf8')), {id, sourceDate, fictional: Boolean(flag)});
  writeFileSync(output, text);
  console.log(JSON.stringify({bytes: Buffer.byteLength(text), review}));
}
