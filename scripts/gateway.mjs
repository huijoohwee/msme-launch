import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {ownerImport,root} from './owners.mjs';
import {bindRoutes} from '../src/routes.mjs';

export function routeIdentity() {
  const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const schemaDigest=createHash('sha256').update(readFileSync(join(root,'src/routes.mjs'))).digest('hex');
  return {revision,schemaDigest};
}
export async function bindDirectory(snapshot) {
  const {createResolver}=await ownerImport('agentic-gateway','resolver.mjs');
  return bindRoutes(snapshot,createResolver,routeIdentity());
}
