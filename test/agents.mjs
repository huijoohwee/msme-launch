import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {prepareOwners} from '../scripts/owners.mjs';
import {snapshotFor} from '../scripts/snapshot.mjs';
import {board} from '../src/launches.mjs';

prepareOwners();
const snapshot=await snapshotFor(true);
for (const requested of ['2026-07-28','2025-11-25','2024-11-05']) {
  const init=spawnSync(process.execPath,['scripts/mcp.mjs','--sample'],{
    encoding:'utf8',
    input:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:requested,capabilities:{},clientInfo:{name:'launch-check',version:'1.0'}}})+'\n',
  });
  assert.equal(init.status,0);
  assert.equal(JSON.parse(init.stdout.trim()).result.protocolVersion,requested);
}
const client=new Client({name:'launch-check',version:'1.0'});
try {
  await client.connect(new StdioClientTransport({command:process.execPath,args:['scripts/mcp.mjs','--sample']}));
  const {tools}=await client.listTools();
  assert.equal(tools.length,1);
  const response=await client.callTool({name:tools[0].name,arguments:{route:'@today'}});
  assert.deepEqual(JSON.parse(response.content[0].text).native,board(snapshot.listings,snapshot.day));
  const refused=await client.callTool({name:tools[0].name,arguments:{route:'/launch'}});
  assert.equal(JSON.parse(refused.content[0].text).native.reason,'concierge-only');
  console.log('MCP stdio discovery, board parity and intake refusal passed');
} finally {await client.close();}
