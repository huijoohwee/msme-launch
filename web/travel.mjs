import {sphericalDistanceMeters} from 'geo-owner';
import {estimateWalkingMinutes} from 'geo-routes';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks} from './selection-link.mjs';

const links=createSelectionLinks(createRecordLinkCodec);
const node=(tag,cls,text)=>{
  const value=document.createElement(tag);
  if (cls) value.className=cls;
  if (text) value.textContent=text;
  return value;
};
const radii=[1,5,10,20];

// Rail and estimated walking distance share the directory's filters, list and map.
export function mountTravel(host,rows,onChange,selectedVenue,rail) {
  const byId=new Map(rows.map(row=>[row.id,row]));
  let state=null, result=null, selectedMode=rail?'rail':'walk';
  const details=node('details','reach-settings');
  details.append(node('summary',null,'Travel time'));
  const enabledLabel=node('label','reach-enabled');
  const enabled=node('input'); enabled.type='checkbox'; enabled.id='travel-enabled'; enabled.name='travel-enabled';
  enabledLabel.append(enabled,' Show only reachable venues');
  const modeLabel=node('label','travel-mode','Mode');
  const mode=node('select'); mode.id='travel-mode'; mode.name='travel-mode'; mode.setAttribute('aria-label','Mode');
  if (rail) mode.add(new Option('Rail time','rail'));
  mode.add(new Option('Walking distance (estimated)','walk'));
  modeLabel.append(mode);
  const notice=node('p','reach-notice'); notice.setAttribute('role','status'); notice.hidden=true;
  const walking=node('div','reach-content');
  const origin=node('p','reach-status'); origin.setAttribute('role','status');
  const useSelected=node('button','agentic-toolbar-item touch-action','Use selected venue'); useSelected.type='button';
  const radiusLabel=node('label','travel-radius','Walking distance limit');
  const radius=node('select'); radius.id='travel-radius'; radius.name='travel-radius'; radius.setAttribute('aria-label','Walking distance limit');
  for (const km of radii) radius.add(new Option(km+' km',String(km)));
  radius.value='5';
  radiusLabel.append(radius);
  const explanation=node('p',null,'Estimated walking time uses straight-line distance. Roads, water and barriers can make the actual walk longer.');
  walking.append(origin,useSelected,radiusLabel,explanation);
  details.append(enabledLabel,modeLabel,notice,...(rail?[rail.element]:[]),walking); host.replaceChildren(details);
  const isWalk=value=>value?.mode==='walk';
  function valid(value) {
    if (!value) return true;
    if (isWalk(value)) return Boolean(byId.get(value.origin)?.coords && radii.includes(value.radius));
    return Boolean(rail && !value.mode && rail.valid(value));
  }
  function set(value,notify=false) {
    if (!valid(value)) return false;
    state=value ? {...value} : null;
    notice.hidden=true; enabled.checked=Boolean(state);
    if (state) { selectedMode=isWalk(state)?'walk':'rail'; details.open=true; }
    mode.value=selectedMode;
    if (rail) rail.set(state && !isWalk(state) ? state : null);
    walking.hidden=!state || !isWalk(state);
    if (state && isWalk(state)) {
      const from=byId.get(state.origin); radius.value=String(state.radius);
      const matches=rows.filter(row=>row.coords).map(row=>({id:row.id, name:row.name,
        meters:sphericalDistanceMeters(from.coords,row.coords,6371008.8)}))
        .filter(item=>item.meters<=state.radius*1000)
        .sort((a,b)=>a.meters-b.meters || a.name.localeCompare(b.name));
      result={results:matches};
      origin.textContent='From '+from.name+' · within '+state.radius+' km direct';
    } else result=state ? rail.result : null;
    if (notify) onChange();
    return true;
  }
  function chosen(modeName) {
    const venue=selectedVenue();
    if (modeName==='walk') {
      if (!venue?.coords) { notice.textContent='Select a venue on the map to estimate walking distance.'; notice.hidden=false; return null; }
      return {mode:'walk',origin:venue.id,radius:Number(radius.value)||5};
    }
    if (!rail) return null;
    if (venue && !rail.hasStop(venue.access?.id)) {
      notice.textContent='No stop is available within 1.5 km of '+venue.name+'. Select another venue or clear the selection to choose a stop.';
      notice.hidden=false; return null;
    }
    return venue ? {...rail.defaults,origin:venue.access.id} : rail.defaults;
  }
  enabled.addEventListener('change',()=>{
    if (!enabled.checked) return void set(null,true);
    const value=chosen(selectedMode);
    if (!value) { enabled.checked=false; return; }
    set(value,true);
  });
  mode.addEventListener('change',()=>{
    const next=mode.value;
    if (!state) { selectedMode=next; notice.hidden=true; return; }
    const value=chosen(next);
    if (!value) { mode.value=selectedMode; return; }
    set(value,true);
  });
  radius.addEventListener('change',()=>{ if (isWalk(state)) set({...state,radius:Number(radius.value)},true); });
  useSelected.addEventListener('click',()=>{
    const value=chosen('walk');
    if (value) set({...value,radius:state?.radius ?? value.radius},true);
  });
  set(null);
  return {
    set, valid, get state() {return state;}, get result() {return result;},
    get overlay() {return state && !isWalk(state) ? rail?.overlay : null;},
    detail(id) {
      if (!isWalk(state)) return rail?.detail(id) ?? '';
      const item=result?.results.find(entry=>entry.id===id);
      return item ? (item.meters/1000).toFixed(1)+' km direct · ~'+estimateWalkingMinutes(item.meters)+' min estimated walk' : '';
    },
    bindNavigation(filters) {
      for (const [id,view] of [['nav-directory','directory'],['browse-map','map']]) {
        document.getElementById(id)?.addEventListener('click',event=>{
          if (!state || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          const current=filters(), walk=isWalk(state);
          location.hash=links.href({view,area:current.area,category:current.category,q:current.query,
            from:walk?undefined:state.origin,minutes:walk?undefined:state.minutes,at:walk?undefined:state.time,
            walk:walk?state.origin:undefined,radius:walk?state.radius:undefined});
        });
      }
    },
    legacy:hash=>rail?.legacy(hash),
  };
}
