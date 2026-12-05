import {Server} from '@modelcontextprotocol/sdk/server/index.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {InitializeRequestSchema,ListToolsRequestSchema,CallToolRequestSchema} from '@modelcontextprotocol/sdk/types.js';
import {prepareOwners} from './owners.mjs';
import {snapshotFor} from './snapshot.mjs';
import {bindDirectory} from './gateway.mjs';
import {directoryTool} from '../src/routes.mjs';

export const MODERN_PROTOCOL_VERSION='2026-07-28';
prepareOwners();
const api=await bindDirectory(await snapshotFor(process.argv.includes('--sample')));
const server=new Server({name:'msme-launch',version:'0.1.0'},{capabilities:{tools:{}}});
server.setRequestHandler(InitializeRequestSchema,async request=>{
  const init=await server._oninitialize(request);
  return request.params.protocolVersion===MODERN_PROTOCOL_VERSION?{...init,protocolVersion:MODERN_PROTOCOL_VERSION}:init;
});
server.setRequestHandler(ListToolsRequestSchema,async()=>({tools:[{...directoryTool,annotations:{readOnlyHint:true}}]}));
server.setRequestHandler(CallToolRequestSchema,async({params})=>{
  const {route,...input}=params.arguments ?? {};
  const result=params.name===directoryTool.name?await api.invoke(route,input):{ok:false,reason:'unknown-tool'};
  return {content:[{type:'text',text:JSON.stringify(result)}],isError:!result.ok || result.native?.ok===false};
});
await server.connect(new StdioServerTransport());
