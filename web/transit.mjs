import network from 'transit-network';
import {indexTransit,transitAssumptions as model} from 'reach-engine';
import {mountTransitControl} from 'transit-controls';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks} from './selection-link.mjs';
import {buildReachOverlay} from './transit-map.mjs';

const links=createSelectionLinks(createRecordLinkCodec);
const make=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if (cls) node.className=cls;
  if (text) node.textContent=text;
  return node;
};

// The directory owns the only result list, search and map; this controller supplies one optional filter.
export function mountReach(host,rows,onChange,selectedVenue = () => null) {
  const {stops,credit}=network, scheduled=network.kind==='schedule';
  const graph=indexTransit(network), stations=new Map(stops.map(stop=>[stop.id,stop]));
  const routes=new Map(network.routes.map(route=>[route.id,route]));
  const defaults={origin:stations.has('EW1')?'EW1':stops[0].id,minutes:30,time:scheduled?'08:00':undefined};
  let state=null, result=null, overlay=null;
  const details=make('details','reach-settings');
  details.append(make('summary',null,'Travel time'));
  const label=make('label','reach-enabled');
  const enabled=make('input'); enabled.type='checkbox';
  label.append(enabled,' Show only reachable venues');
  const notice=make('p','reach-notice'); notice.setAttribute('role','status'); notice.hidden=true;
  const content=make('div','reach-content');
  const mode=make('p','reach-mode',scheduled?'Scheduled service':'Estimated rail times');
  const controls=make('div');
  const status=make('p','reach-status'); status.setAttribute('role','status');
  const info=make('details','reach-info');
  info.append(make('summary',null,'How times are calculated'));
  info.append(make('p',null,scheduled
    ? 'Scheduled departures in Singapore time with a '+model.scheduledChangeSeconds/60+' min change at the same stop. No live updates.'
    : 'Planning estimates include '+model.waitSeconds/60+' min to board, '+model.transferSeconds/60+' min per change and '+model.stopSeconds+' seconds per stop. Assumed speeds are '+model.railMetersPerSecond+' m/s on MRT and '+model.lightRailMetersPerSecond+' m/s on LRT. No timetable or disruptions.'));
  info.append(make('p',null,'Journeys start at the chosen stop; the walk to that stop is not included.'));
  info.append(make('p',null,'Shading shows remaining walking time at '+model.walkMetersPerMinute+' m/min up to '+model.maxWalkMeters/1000+' km from each stop, measured in a straight line. Roads, water and barriers can change actual access.'));
  const source=make('p','reach-source');
  const originLink=make(credit.sourceUrl?'a':'span',null,credit.source);
  if (credit.sourceUrl) { originLink.href=credit.sourceUrl; originLink.rel='noopener noreferrer'; originLink.target='_blank'; }
  const licence=make(credit.licenceUrl?'a':'span',null,credit.licence);
  if (credit.licenceUrl) { licence.href=credit.licenceUrl; licence.rel='noopener noreferrer'; licence.target='_blank'; }
  source.append(originLink,' · Accessed '+credit.accessedOn+' · ',licence,' · '+stops.length+' stops · ',
    scheduled?'Service day '+network.serviceDate:'Network as of '+credit.asOf);
  content.append(mode,controls,status,info,source); details.append(label,notice,content); host.replaceChildren(details);
  const update=mountTransitControl(controls,{stops,scheduled,onChange:patch=>set({...state,...patch},true)});
  function valid(value) {
    return Boolean(value && stations.has(value.origin) && [15,30,45,60,75,90].includes(value.minutes)
      && (scheduled ? /^([01]\d|2[0-3]):[0-5]\d$/.test(value.time ?? '') : !value.time));
  }
  function set(value,notify=false) {
    if (value && !valid(value)) return false;
    state=value ? {...value} : null;
    notice.hidden=true;
    enabled.checked=Boolean(state); content.hidden=!state;
    if (state) {
      details.open=true; update(state);
      const departure=state.time ? Number(state.time.slice(0,2))*3600+Number(state.time.slice(3))*60 : 0;
      result=graph.reach({origin:state.origin,minutes:state.minutes,departure},rows);
      overlay=buildReachOverlay(network,graph,result,id=>set({...state,origin:id},true));
      status.textContent=stations.get(state.origin).name+' · '+state.minutes+' min · '+result.catchments.length+' of '+stops.length+' stops. Tap the map or drag the origin to choose a stop.';
    } else { result=null; overlay=null; status.textContent=''; }
    if (notify) onChange();
    return true;
  }
  enabled.addEventListener('change',()=>{
    if (!enabled.checked) return void set(null,true);
    const venue=selectedVenue();
    if (venue && !stations.has(venue.access?.id)) {
      enabled.checked=false;
      notice.textContent='No stop is available within 1.5 km of '+venue.name+'. Select another venue or clear the selection to choose a stop.';
      notice.hidden=false;
      return;
    }
    set(venue ? {...defaults,origin:venue.access.id} : defaults,true);
  });
  set(null);
  return {
    set, valid, get state() {return state;}, get result() {return result;}, get overlay() {return overlay;},
    bindNavigation(filters) {
      for (const [id,view] of [['nav-directory','directory'],['browse-map','map']]) {
        document.getElementById(id).addEventListener('click',event=>{
          if (!state || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          const current=filters();
          location.hash=links.href({view,area:current.area,category:current.category,q:current.query,
            from:state.origin,minutes:state.minutes,at:state.time});
        });
      }
    },
    detail(id) {
      const entry=result?.results.find(item=>item.id===id);
      if (!entry) return '';
      const legs=entry.legs.map(leg=>routes.get(leg.route).id+' to '+stations.get(leg.to).name);
      return [Math.ceil(entry.seconds/60)+' min',...legs,entry.walkMeters+' m direct walk'].join(' · ');
    },
    legacy(hash) {
      if (hash==='#transit') return {state:defaults,query:''};
      const parsed=links.readTransit(hash), filters=parsed?.filters ?? {};
      const candidate={origin:parsed?.record,minutes:Number(filters.minutes),time:filters.at};
      return valid(candidate) && (filters.q ?? '').length<=100 ? {state:candidate,query:filters.q ?? ''} : null;
    },
  };
}
