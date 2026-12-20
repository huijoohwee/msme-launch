import network from 'transit-network';
import {indexTransit,transitAssumptions as model} from 'reach-engine';
import {mountTransitControl} from 'transit-controls';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks} from './selection-link.mjs';
import {unitRoster} from './venue-units.mjs';
import {filterListings} from '../src/launches.mjs';
import {reachMap} from './transit-map.mjs';

const links=createSelectionLinks(createRecordLinkCodec);
function node(tag,cls,text) {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  if (text) el.textContent=text;
  return el;
}
export function mountReach(panel,rows,profileLink) {
  const {stops,credit}=network;
  const scheduled=network.kind==='schedule';
  const graph=indexTransit(network);
  const station=new Map(stops.map(s=>[s.id,s]));
  const route=new Map(network.routes.map(r=>[r.id,r]));
  const byId=new Map(rows.map(row=>[row.id,row]));
  const defaults={origin:station.has('EW1')?'EW1':stops[0].id,minutes:30,time:scheduled?'08:00':undefined,q:''};
  let state=defaults;
  const settings=node('section','reach-panel reach-settings');
  const mode=node('div','reach-mode',scheduled?'Scheduled service':'Estimated rail times');
  const controls=node('div');
  const info=node('details','reach-info');
  info.append(node('summary',null,'How times are calculated'));
  info.append(node('p',null,scheduled
    ? 'Scheduled departures in Singapore time with a '+model.scheduledChangeSeconds/60+' min change at the same stop. No live updates.'
    : 'Planning estimates include '+model.waitSeconds/60+' min to board, '+model.transferSeconds/60+' min per change and '+model.stopSeconds+' seconds per stop. Assumed speeds are '+model.railMetersPerSecond+' m/s on MRT and '+model.lightRailMetersPerSecond+' m/s on LRT. No timetable or disruptions.'));
  info.append(node('p',null,'Shading shows remaining walking time at '+model.walkMetersPerMinute+' m/min up to '+model.maxWalkMeters/1000+' km from each stop, measured in a straight line. Roads, water and barriers can change actual access.'));
  const summary=node('div','reach-summary');
  const jump=node('button','reach-jump');
  jump.type='button';
  jump.addEventListener('click',()=>query.focus());
  settings.append(mode,controls,jump,summary,info);
  const map=node('section','reach-panel reach-map');
  const title=node('h2');
  const status=node('span');
  const head=node('div','reach-map-head');
  head.append(title,status);
  const canvas=node('div','reach-canvas');
  const legend=node('div','reach-legend');
  for (const item of ['Origin','Walking reach','Venue']) legend.append(node('span',null,item));
  map.append(head,canvas,legend,node('p','reach-help','Tap the map or drag the origin to choose the nearest stop.'));
  const matches=node('section','reach-panel reach-matches');
  const total=node('h2');
  total.setAttribute('role','status');
  const query=node('input');
  Object.assign(query,{type:'search',placeholder:'Venue, stall or postcode',maxLength:100});
  query.setAttribute('aria-label','Search reachable venues');
  const filter=node('div','reach-map-head');
  filter.append(total,query);
  const list=node('div','reach-list');
  matches.append(filter,list);
  const source=node('div','reach-source');
  const originLink=node(credit.sourceUrl?'a':'span',null,credit.source);
  if (credit.sourceUrl) originLink.href=credit.sourceUrl;
  const licence=node(credit.licenceUrl?'a':'span',null,credit.licence);
  if (credit.licenceUrl) licence.href=credit.licenceUrl;
  source.append(originLink,' · Accessed '+credit.accessedOn+' · ',licence,' · '+stops.length+' stops · ',
    scheduled?'Service day '+network.serviceDate:'Network as of '+credit.asOf);
  panel.replaceChildren(settings,map,matches,source);
  function change(patch) {
    state={...state,...patch};
    const hash=links.transit(state.origin,state.minutes,state.time,state.q.trim());
    if (hash!==location.hash) history.replaceState(null,'',hash);
    render();
  }
  const update=mountTransitControl(controls,{stops,scheduled,onChange:change});
  const paint=reachMap(canvas,network,graph,rows,id=>change({origin:id}));
  let previous, reach;
  function render() {
    const {origin,minutes,time,q}=state;
    const departure=time ? Number(time.slice(0,2))*3600+Number(time.slice(3))*60 : 0;
    const key=JSON.stringify([origin,minutes,time]);
    if (key!==previous) { reach=graph.reach({origin,minutes,departure},rows); previous=key; }
    update(state);
    const durations=new Map(reach.results.map(r=>[r.id,r]));
    const shown=filterListings(reach.results.map(r=>byId.get(r.id)),{query:q});
    title.textContent=station.get(origin).name+' · '+minutes+' min';
    status.textContent=reach.catchments.length+' of '+stops.length+' stops';
    total.textContent=shown.length+' reachable '+(shown.length===1?'venue':'venues');
    jump.textContent=total.textContent+' ↓';
    summary.replaceChildren();
    for (const row of shown.slice(0,2)) {
      const link=profileLink(row,'reach-near');
      link.prepend(node('strong',null,Math.ceil(durations.get(row.id).seconds/60)+' min'));
      summary.append(link);
    }
    paint(reach,shown);
    list.replaceChildren();
    if (!shown.length) list.append(node('p','reach-empty',q?'No match within this time limit.':'Try a longer time or a different stop.'));
    for (const row of shown) {
      const result=durations.get(row.id);
      const article=node('article');
      article.dataset.id=row.id;
      const duration=node('strong','reach-time',Math.ceil(result.seconds/60)+' min');
      const link=profileLink(row,'row-title');
      const legs=result.legs.map(l=>route.get(l.route).id+' to '+station.get(l.to).name);
      const walk=result.walkMeters+' m direct walk';
      article.append(duration,link,node('p',null,[...legs,walk].join(' · ')));
      if (row.units) article.append(unitRoster(row,profileLink,{query:q}));
      list.append(article);
    }
  }
  query.addEventListener('input',()=>change({q:query.value}));
  return {
    show(hash) {
      const parsed=links.readTransit(hash);
      const {minutes,at,q=''}=parsed?.filters ?? {};
      const valid=station.has(parsed?.record) && /^(15|30|45|60|75|90)$/.test(minutes)
        && (scheduled ? /^([01]\d|2[0-3]):[0-5]\d$/.test(at) : !at) && q.length<=100;
      if (hash!=='#transit' && !valid) {
        history.replaceState(null,'','#transit');
        document.getElementById('intro').textContent='Unknown transit link. Showing the default starting stop.';
      }
      state=valid ? {origin:parsed.record,minutes:Number(minutes),time:at,q} : defaults;
      query.value=state.q;
      render();
    },
    focus(id) { (Array.from(list.children).find(n=>n.dataset.id===id)?.querySelector('.row-title') ?? query).focus(); },
  };
}
