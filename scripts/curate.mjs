import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ownerImport, prepareOwners, root} from './owners.mjs';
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
console.log(JSON.stringify({kanban,matrix,calendar},null,2));
