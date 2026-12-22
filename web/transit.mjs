import network from 'transit-network';
import {indexTransit,transitAssumptions as model} from 'reach-engine';
import {mountTransitControl} from 'transit-controls';
import {createPanelSectionSummary,installPanelSections} from 'panel-section-owner';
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

// The travel controller owns the single filter; this adapter supplies the rail calculation and controls.
export function createRailReach(rows,onChange) {
  const {stops,credit}=network, scheduled=network.kind==='schedule';
  const graph=indexTransit(network), stations=new Map(stops.map(stop=>[stop.id,stop]));
  const routes=new Map(network.routes.map(route=>[route.id,route]));
  const defaults={origin:stations.has('EW1')?'EW1':stops[0].id,minutes:30,time:scheduled?'08:00':undefined};
  let state=null, result=null, overlay=null;
  const content=make('div','reach-content');
  const mode=make('p','reach-mode',scheduled?'Scheduled service':'Estimated rail times');
  const controls=make('div');
  const status=make('p','reach-status'); status.setAttribute('role','status');
  const info=make('details','reach-info');
  info.dataset.agenticSection='';
  const infoBody=make('div','agentic-panel-section-body');
  info.append(createPanelSectionSummary(document,'How times are calculated'),infoBody);
  infoBody.append(make('div','agentic-panel-section-description',scheduled
    ? 'Scheduled departures in Singapore time with a '+model.scheduledChangeSeconds/60+' min change at the same stop. No live updates.'
    : 'Planning estimates include '+model.waitSeconds/60+' min to board, '+model.transferSeconds/60+' min per change and '+model.stopSeconds+' seconds per stop. Assumed speeds are '+model.railMetersPerSecond+' m/s on MRT and '+model.lightRailMetersPerSecond+' m/s on LRT. No timetable or disruptions.'));
  infoBody.append(make('div','agentic-panel-section-description','Journeys start at the chosen stop; the walk to that stop is not included.'));
  infoBody.append(make('div','agentic-panel-section-description','Shading shows remaining walking time at '+model.walkMetersPerMinute+' m/min up to '+model.maxWalkMeters/1000+' km from each stop, measured in a straight line. Roads, water and barriers can change actual access.'));
  installPanelSections(info);
  const source=make('div','reach-source agentic-panel-section-description');
  const originLink=make(credit.sourceUrl?'a':'span',null,credit.source);
  if (credit.sourceUrl) { originLink.href=credit.sourceUrl; originLink.rel='noopener noreferrer'; originLink.target='_blank'; }
  const licence=make(credit.licenceUrl?'a':'span',null,credit.licence);
  if (credit.licenceUrl) { licence.href=credit.licenceUrl; licence.rel='noopener noreferrer'; licence.target='_blank'; }
  source.append(originLink,' · Accessed '+credit.accessedOn+' · ',licence,' · '+stops.length+' stops · ',
    scheduled?'Service day '+network.serviceDate:'Network as of '+credit.asOf);
  content.append(mode,controls,status);
  const update=mountTransitControl(controls,{stops,scheduled,onChange:patch=>state && onChange({...state,...patch})});
  function valid(value) {
    return Boolean(value && stations.has(value.origin) && [15,30,45,60,75,90].includes(value.minutes)
      && (scheduled ? /^([01]\d|2[0-3]):[0-5]\d$/.test(value.time ?? '') : !value.time));
  }
  function set(value) {
    if (value && !valid(value)) return false;
    state=value ? {...value} : null;
    content.hidden=!state;
    if (state) {
      update(state);
      const departure=state.time ? Number(state.time.slice(0,2))*3600+Number(state.time.slice(3))*60 : 0;
      result=graph.reach({origin:state.origin,minutes:state.minutes,departure},rows);
      overlay=buildReachOverlay(network,graph,result,id=>onChange({...state,origin:id}));
      status.textContent=stations.get(state.origin).name+' · '+state.minutes+' min · '+result.catchments.length+' of '+stops.length+' stops. Tap the map or drag the origin to choose a stop.';
    } else { result=null; overlay=null; status.textContent=''; }
    return true;
  }
  set(null);
  return {
    element:content, information:[info,source], defaults, valid, set, hasStop:id=>stations.has(id),
    get state() {return state;}, get result() {return result;}, get overlay() {return overlay;},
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
