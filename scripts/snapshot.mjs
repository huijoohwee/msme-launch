import {approvedSocialHosts} from '../src/links.mjs';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {publicListings,singaporeDay} from '../src/launches.mjs';
import {recordInputs} from '../src/projections.mjs';
import {ownerImport,root} from './owners.mjs';
export async function snapshotFor(sample, day=sample?'2026-12-02':singaporeDay()) {
  const socialHosts = approvedSocialHosts(sample,process.env.MSME_APPROVED_SOCIAL_HOSTS);
  const rows=publicListings(JSON.parse(readFileSync(join(root,'data',sample?'sample.json':'launches.json'))),day,socialHosts);
  const {projectTable}=await ownerImport('agentic-base','src/projectors.mjs');
  const table=projectTable({...recordInputs(rows),view:{kind:'table',columns:['name','category','area','day']}});
  const byId=new Map(rows.map(r=>[r.id,r]));
  return {version:2,day,sample,listings:table.rows.map(r=>byId.get(r.id))};
}
