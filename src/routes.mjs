import {board,filterListings,validDay} from './launches.mjs';

export const directoryTool={
  name:'query_launch_directory',
  description:'Read a saved launch board by date, browse a category, or check submission availability.',
  inputSchema:{type:'object',additionalProperties:false,required:['route'],properties:{
    route:{type:'string',enum:['@today','#category','/launch']},day:{type:'string',format:'date'},category:{type:'string',maxLength:100}
  }}
};
export function bindRoutes(snapshot,createResolver,{revision,schemaDigest}) {
  const routes=['@today','#category','/launch'];
  const manifest={id:'msme-launch/directory',owner:'msme-launch',major:1,revision,schemaDigest,routes,
    features:['read-snapshot'],losses:[],operation:'discover-launches',input:'category or date',output:'snapshot records or typed refusal',
    fidelity:'snapshot',mode:'read-only',locality:'device'};
  const handlers={
    '@today':({day=snapshot.day}={})=>validDay(day)?board(snapshot.listings,day):{ok:false,reason:'invalid-date'},
    '#category':({category='' }={})=>filterListings(snapshot.listings,{category}),
    '/launch':()=>({ok:false,reason:'concierge-only'})
  };
  const bindings=Object.fromEntries(routes.map(route=>[route,{revision,schemaDigest,costUsd:0,offline:true,invoke:handlers[route]}]));
  const resolver=createResolver([{manifest,bindings}]);
  return {manifest,discover:()=>resolver.discover(), invoke:(route,input)=>resolver.invoke({...manifest,route,required:[],acceptedLosses:[]},input)};
}
