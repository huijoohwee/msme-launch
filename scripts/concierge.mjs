import {mkdirSync,readFileSync,realpathSync,lstatSync} from 'node:fs';
import {dirname,join,resolve,sep} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {openLedger,recordEvent,packStatus,rejectionFeedback,founderRecap} from '../src/concierge.mjs';

const [command,key]=process.argv.slice(2);
try {
  if (!['open','confirm-payment','deliver','refund','status','reject','feedback','observe','recap'].includes(command)) {
    throw Error('Use open, confirm-payment, deliver, refund, reject or observe with a JSON event on stdin. Read with status PACK, feedback BUSINESS or recap BUSINESS.');
  }
  const repo=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
  const privatePath=resolve(process.env.MSME_LEDGER || join(homedir(),'.local','share','msme-launch','concierge.sqlite'));
  process.umask(0o077);
  if (privatePath.startsWith(repo+sep)) throw Error('ledger-must-stay-outside-the-product-checkout');
  mkdirSync(dirname(privatePath),{recursive:true,mode:0o700});
  const location=join(realpathSync(dirname(privatePath)),privatePath.split(sep).at(-1));
  if (location.startsWith(repo+sep)) throw Error('ledger-must-stay-outside-the-product-checkout');
  try {
    const entry=lstatSync(location);
    if (!entry.isFile() || (entry.mode & 0o077)) throw Error('ledger-requires-a-private-regular-file');
  } catch (err) {
    if (err.code!=='ENOENT') throw err;
  }
  const db=openLedger(location);
  try {
    const launches=()=>JSON.parse(readFileSync(join(repo,'data','launches.json'),'utf8'));
    let result;
    if (command==='status') result=packStatus(db,key);
    else if (command==='feedback') result=rejectionFeedback(db,key);
    else if (command==='recap') {
      const row=launches().find(item=>item.id===key && item.status==='approved' && !item.withdrawn && item.consentRef);
      if (!row) throw Error('approved-consenting-launch-required');
      result=founderRecap(db,key,row.day);
    } else {
      const event=JSON.parse(readFileSync(0,'utf8'));
      if (command==='reject' && !launches().some(row=>row.id===event.business && row.status==='rejected')) throw Error('mark-listing-rejected-first');
      result=recordEvent(db,command,event);
    }
    console.log(JSON.stringify(result,null,2));
  } finally { db.close(); }
} catch (error) {
  console.error(error.message); process.exitCode=1;
}
