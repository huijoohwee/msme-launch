import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ownerImport, prepareOwners, root} from './owners.mjs';
import {approvedSocialHosts,hasConsent,listingExtras} from '../src/links.mjs';
import {recordInputs} from '../src/projections.mjs';
import {singaporeDay,validateRecords} from '../src/launches.mjs';

prepareOwners();
const views = await ownerImport('agentic-base','src/projectors.mjs');
const rows = validateRecords(JSON.parse(readFileSync(join(root,'data/launches.json'))));
const input = recordInputs(rows);
const month = process.argv[2] || singaporeDay().slice(0,7);
const kanban = views.projectKanban({...input,view:{kind:'kanban',groupFieldId:'status',
  lanes:['pending','approved','rejected'].map(value => ({value,label:value}))}});
const matrix = views.projectMatrix({...input,view:{kind:'matrix',rowFieldId:'area',columnFieldId:'category'}});
const calendar = views.projectCalendar({...input,view:{kind:'calendar',dateFieldId:'day',month}});
const approvedHosts=approvedSocialHosts(false,process.env.MSME_APPROVED_SOCIAL_HOSTS);
const withheld=[];
for (const row of rows) {
  if (row.status==='approved' && !hasConsent(row)) withheld.push({id:row.id,field:'listing'});
  const extras=listingExtras(row,approvedHosts);
  if (row.review && !extras.reviewUrl) withheld.push({id:row.id,field:'review'});
  if (Array.isArray(row.social) && row.social.some(item=>!listingExtras({social:[item]},approvedHosts).socialUrls)) {
    withheld.push({id:row.id,field:'social'});
  }
  for (const field of ['founderNote','openingOffer']) if (row[field] && !extras[field]) withheld.push({id:row.id,field});
}
console.log(JSON.stringify({kanban,matrix,calendar,withheld},null,2));
