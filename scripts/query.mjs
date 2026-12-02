import {prepareOwners} from './owners.mjs';
import {snapshotFor} from './snapshot.mjs';
import {bindDirectory} from './gateway.mjs';
prepareOwners();
const args=process.argv.slice(2).filter(a=>a!=='--sample');
const api=await bindDirectory(await snapshotFor(process.argv.includes('--sample')));
const [route,value]=args;
const result=route?await api.invoke(route,route==='#category'?{category:value}:{day:value}):api.discover();
console.log(JSON.stringify(result,null,2)); if (result.ok===false) process.exitCode=1;
