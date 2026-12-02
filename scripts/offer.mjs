// Assess a merchant's local offer draft using the checkout owner's pure contract.
import {readFileSync} from 'node:fs';
import {ownerImport,prepareOwners} from './owners.mjs';
prepareOwners();
const {evaluateOfferSetup}=await ownerImport('agentic-commerce-os','public/local-first/launch.js');
const draft=JSON.parse(readFileSync(process.argv[2] ?? 0,'utf8'));
console.log(JSON.stringify(evaluateOfferSetup(draft),null,2));
