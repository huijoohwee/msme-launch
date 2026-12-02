import {createResolver} from 'gateway-owner';
import identity from 'route-identity';
import {bindRoutes,directoryTool} from '../src/routes.mjs';
export function register(host,snapshot) {
  const api=bindRoutes(snapshot,createResolver,identity);
  return host.registerTool({...directoryTool,annotations:{readOnlyHint:true},
    execute:({route,...input})=>api.invoke(route,input)});
}
