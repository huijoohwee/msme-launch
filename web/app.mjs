import snapshot from 'edition-data';
import {mountDashboard} from './dashboard.mjs';
import {createDesignIcon} from 'design-icons';
import {createCalendarNavigator} from 'calendar-owner';
import {enhanceSelect} from 'dropdown-owner';
import {openStreetMapPointLink,sphericalDistanceMeters} from 'geo-owner';
import {board,filterListings,nearbyAlternatives,validDay} from '../src/launches.mjs';
import {examplePhrases,phraseFilters} from '../src/phrase.mjs';
import {createRecordLinkCodec} from 'record-links-owner';
import {createSelectionLinks} from './selection-link.mjs';
import {shareLink} from './share.mjs';
import {mountFilterChips} from './filter-chips.mjs';
import {mountPhoneSheet} from './phone-sheet.mjs';
import {createShortlist,mountShortlistPanel,saveButton} from './shortlist.mjs';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const node=document.createElement(tag);
  if (text !== undefined) node.textContent=text;
  if (cls) node.className=cls;
  return node;
};
const link = (title,href,cls) => Object.assign(el('a',title,cls),{href});
const button = (title,cls,action) => {
  const node=el('button',title,cls); node.type='button'; node.addEventListener('click',action); return node;
};
const time = day => Object.assign(el('time',day),{dateTime:day});
const rows=snapshot.listings;
const links=createSelectionLinks(createRecordLinkCodec);
const edition=snapshot.sample ? 'Sample edition' : 'Local edition';
let boardDay=snapshot.day, sinceDay='';
const boardCalendar=createCalendarNavigator(document,{
  label:'Board date',value:boardDay,max:snapshot.day,showLabel:false,
  onSelect: selectBoardDay,
});
const sinceCalendar=createCalendarNavigator(document,{
  label:'Launched since',value:sinceDay,max:snapshot.day,optional:true,showLabel:false,
  onSelect(day) { sinceDay=day; render(); },
});
$('date-label').append(boardCalendar.element);
$('since-label').append(sinceCalendar.element);
function selectBoardDay(day) {
  const hash = day === snapshot.day ? '#board' : '#board/' + day;
  if (location.hash !== hash) history.pushState(null,'',hash);
  render();
}
const updateDashboard = mountDashboard(snapshot, selectBoardDay);
// Each skip link moves focus itself: a plain #hash link would change the route (ML-F29).
const [skipMain,skipList]=document.querySelectorAll('.skip');
skipMain.addEventListener('click',event=>{ event.preventDefault(); $('main').focus(); });
skipList.addEventListener('click',event=>{ event.preventDefault(); phoneSheet.reveal(); $('results-title').focus(); });
const labelsFor=key=>[...new Set(rows.map(r=>r[key]))].sort();
for (const key of ['area','category']) for (const value of labelsFor(key)) $(key).add(new Option(value,value));
const shortlist=createShortlist(new Set(rows.map(row=>row.id)));
mountShortlistPanel($('shortlist'),shortlist,rows,row=>profileLink(row));
const filterMenus=['area','category'].map(id=>enhanceSelect($(id)));
const phraseLabels={categories:labelsFor('category'), areas:labelsFor('area')};
const examples=$('phrase-examples');
for (const phrase of examplePhrases(rows)) examples.append(button(phrase,'text-button',()=>{ $('search').value=phrase; applyPhrase(); $('search').focus(); }));
examples.hidden=!examples.children.length;
const chips=mountFilterChips($('filters'), key=>{ $(key).value=''; render(); $('search').focus(); });
const phoneSheet=mountPhoneSheet(document.querySelector('.feed'),$('map-area-filter'),()=>$('search').focus());
// A phrase such as "food & drink in tiong bahru" sets exact category and area labels. Other words stay as the name search.
function applyPhrase() {
  const parsed=phraseFilters($('search').value,phraseLabels);
  if (parsed.category || parsed.area) {
    if (parsed.category) $('category').value=parsed.category;
    if (parsed.area) $('area').value=parsed.area;
    $('search').value=parsed.query;
  }
  examples.hidden=!examples.children.length || Boolean($('search').value);
  render();
}
let radiusMenu;
let selected=null, mapMode=false, mapView=null, loading=null, visible=[], route='board';
let followMap=false, pendingCamera=null, activeWalk=null, pendingWalkTo=null;
function browseState() {
  return {hash:browseHash(),filters:currentFilters(),selected,followMap,camera:mapMode?mapView?.camera?.():null,walkTo:activeWalk?.toId};
}
const browseHash=()=>location.hash || '#board';
const primaryClick=event=>!event.defaultPrevented && event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

function currentFilters() {
  return {query:$('search').value, category:$('category').value, area:$('area').value, since:sinceDay};
}
function setFilters({query='',category='',area='',since=''}) {
  $('search').value=query;
  for (const [id,value] of [['category',category],['area',area]]) {
    const select=$(id);
    select.value=[...select.options].some(option=>option.value===value) ? value : '';
  }
  sinceDay=validDay(since) && since<=snapshot.day ? since : '';
  sinceCalendar.setValue(sinceDay);
}
function profileLink(row,cls) {
  const anchor=link(row.name,'#listing/'+encodeURIComponent(row.id),cls);
  anchor.addEventListener('click',event=>{
    if (!primaryClick(event)) return;
    const depth=history.state?.listingDepth || 0;
    const inListing=location.hash.startsWith('#listing/');
    const browse=inListing ? history.state?.browse : {
      ...browseState(), card:row.id,
      inPanel:Boolean(mapPanel?.selection.contains(anchor)),
    };
    if (!browse) return;
    event.preventDefault();
    if (!inListing) history.replaceState({...history.state,browse},'');
    history.pushState({browse,listingDepth:depth+1},'',anchor.hash);
    render();
    $('heading').tabIndex=-1;
    $('heading').focus();
  });
  return anchor;
}
function browseReturnLink() {
  const {browse,listingDepth}=history.state ?? {};
  if (!browse || !listingDepth) return link('← Back to directory','#directory');
  const name=browse.hash.startsWith('#map')?'map':browse.hash==='#directory'?'directory':'launch board';
  const anchor=link('← Back to '+name,browse.hash);
  anchor.addEventListener('click',event=>{
    if (!primaryClick(event)) return;
    event.preventDefault();
    if (history.length>listingDepth) history.go(-listingDepth);
    else {
      history.replaceState({browse},'',browse.hash);
      void enterRoute(true);
    }
  });
  return anchor;
}

function mountTheme() {
  const key='msme-launch.theme';
  const options=['system','light','dark'];
  const names={system:'System',light:'Light',dark:'Dark'};
  const system=matchMedia('(prefers-color-scheme: dark)');
  const toggle=$('theme');
  let mode='system';
  try {
    const stored=localStorage.getItem(key);
    if (options.includes(stored)) mode=stored;
  } catch {}
  function apply() {
    document.documentElement.dataset.theme=mode==='system'?(system.matches?'dark':'light'):mode;
    toggle.title='Theme: '+names[mode];
    toggle.setAttribute('aria-label',toggle.title);
    mapView?.updateTheme();
  }
  toggle.addEventListener('click',()=>{
    mode=options[(options.indexOf(mode)+1)%options.length];
    try { localStorage.setItem(key,mode); } catch {}
    apply();
  });
  system.addEventListener('change',apply);
  window.addEventListener('storage',event=>{
    if (event.key!==key && event.key!==null) return;
    mode=options.includes(event.newValue)?event.newValue:'system';
    apply();
  });
  apply();
}

function metadata(row) {
  const meta=el('div',undefined,'listing-meta');
  meta.append(el('span',row.category,'tag'),el('span',row.area)); return meta;
}
let mapPanel, mapIssue = '';
const formatDistance=meters=>meters<1000?Math.round(meters)+' m':(meters/1000).toFixed(1)+' km';
function walkingActions(row) {
  const group=el('div');
  const routes=mapView.walks.filter(walk=>walk.fromId===row.id);
  if (!routes.length) return el('small','No saved walking path from this business.');
  const note=el('p',undefined,'agentic-map-status');
  note.setAttribute('role','status');
  const fit=button('Fit walk','agentic-toolbar-item',()=>mapView.setWalk(activeWalk));
  function showWalkDetails() {
    note.hidden=!activeWalk;
    fit.hidden=!activeWalk || !mapView.inView;
    if (!activeWalk) { note.textContent=''; return; }
    const destination=rows.find(r=>r.id===activeWalk.toId);
    const direct=sphericalDistanceMeters(row.coords,destination.coords,6371008.8);
    note.textContent='Saved walking path between the mapped street access points. The business pins are '+formatDistance(direct)+' apart in a straight line.';
  }
  for (const walk of routes) {
    const name=rows.find(r=>r.id===walk.toId).name;
    const toggle=button('Walk to '+name+' · '+formatDistance(walk.meters),'agentic-toolbar-item',()=>{
      activeWalk=activeWalk===walk?null:walk;
      for (const other of group.querySelectorAll('[aria-pressed]')) other.setAttribute('aria-pressed',String(other===toggle && Boolean(activeWalk)));
      showWalkDetails();
      mapView.setWalk(activeWalk);
      drawResults();
    });
    toggle.setAttribute('aria-pressed',String(activeWalk===walk)); group.append(toggle);
  }
  showWalkDetails();
  group.append(fit,note);
  return group;
}
// Close and Escape (ML-F28) do the same: clear the selection, then return focus to the map area filter or the pin.
function dismissSelection() {
  const row=rows.find(item=>item.id===selected);
  if (!row) return;
  choose(null);
  if (followMap && mapView.inView && !mapView.inView(row.coords)) $('map-area-filter').focus();
  else mapView.focusPin(row.id);
}
function pick(id, fromMap=false) {
  const row = visible.find(item=>item.id===id && item.coords);
  if (activeWalk && activeWalk.fromId!==row?.id) { activeWalk=null; mapView.setWalk(null); }
  selected = row?.id ?? null;
  for (const card of $('results').children) card.toggleAttribute('data-selected',card.dataset.id===selected);
  if (!mapPanel || !mapView) return;
  const detail = mapPanel.selection;
  detail.hidden = !row || !mapMode;
  if (detail.dataset.id !== (selected ?? '')) {
    detail.replaceChildren();
    detail.dataset.id = selected ?? '';
    if (row) {
      const profile = profileLink(row,'row-title');
      const info = el('div');
      info.append(metadata(row),profile);
      const actions = el('div',undefined,'agentic-toolbar');
      actions.append(saveButton(shortlist,row),button('Show in list','agentic-toolbar-item',()=>{
        if (!document.getElementById('card-'+row.id)) { mapView.focusPin(row.id); drawResults(); }
        document.getElementById('card-'+row.id)?.querySelector('.row-title')?.focus();
      }),button('Close','agentic-toolbar-item',dismissSelection));
      detail.append(info,actions,...mapView.online?[]:[walkingActions(row)]);
    }
  }
  mapView?.update(visible,selected,!followMap);
  if (fromMap && row) detail.querySelector('a')?.focus({preventScroll:true});
}
// A user selection on the map writes the shareable link and a history entry, so Back and Forward step through selections.
function choose(id,fromMap) {
  pick(id,fromMap);
  const row=rows.find(item=>item.id===selected);
  const hash=links.href(row?{listing:row.id,area:row.area}:{});
  if (mapMode && location.hash!==hash) history.pushState(null,'',hash);
}
function mapStatus(shown) {
  const located = visible.filter(row=>row.coords).length;
  if (mapIssue) return mapIssue;
  if (!visible.length) return rows.length ? 'No locations match these filters.' : 'Locations appear here when a business is published.';
  if (!located) return followMap && mapView?.inView?'Turn off the map-area filter to see businesses without a location.':'These businesses have no published location. Browse them in the list.';
  const missing = visible.length-located;
  if (followMap && mapView?.inView) return shown.length+' of '+located+' mapped businesses in view.'+
    (missing?' Turn off the map-area filter to include '+missing+' list-only '+(missing===1?'business.':'businesses.'):'');
  const label = mapView?.renderer === 'svg' ? 'Offline directory · SVG fallback · ' : '';
  return label+located+' mapped '+(located===1?'business':'businesses')+
    (missing?' · '+missing+' in the list only.':'.');
}
async function loadMap() {
  if (!mapPanel) {
    const {createMapPanel} = await import('map-panel-owner');
    mapPanel = createMapPanel(document,{
      title:'Launch locations', fitLabel:'Fit locations', onFit:()=>mapView?.fit(),
      credit:$('map-credit').content.cloneNode(true), onDismiss:dismissSelection,
    });
    mapPanel.element.id='map-panel';
    mapPanel.element.dataset.selectionTarget='directory.map';
    mapPanel.viewport.id='map';
    mapPanel.selection.id='selection';
    mapPanel.selection.setAttribute('aria-label','Selected business');
    mapPanel.status.id='map-state';
    mapPanel.status.textContent='Loading the neighbourhood map…';
    mapPanel.fit.disabled=true;
    $('map-dock').append(mapPanel.element);
    $('map-loading').hidden=true;
  }
  // The renderer reads resolved theme tokens on construction.
  if (!$('map-styles')?.sheet) await new Promise((resolve,reject)=>{
    const sheet=document.createElement('link');
    sheet.id='map-styles'; sheet.rel='stylesheet'; sheet.href=new URL('./map-view.css',import.meta.url).href;
    sheet.onload=resolve; sheet.onerror=()=>{ sheet.remove(); reject(new Error('map-styles-unavailable')); };
    document.head.append(sheet);
  });
  const {openMap} = await import('./map.mjs');
  mapIssue='';
  const view = openMap(mapPanel.viewport,choose,()=>{
    mapIssue='Map data unavailable. Browse the same businesses in the list.';
    followMap=false; $('map-area-filter').hidden=true; drawResults();
    mapPanel.status.textContent=mapIssue;
  },()=>{ if (mapMode && followMap && mapView && !pendingCamera) drawResults(); });
  if (view.walks.length) mapPanel.element.querySelector('.agentic-map-attribution').append($('walk-credit').content.cloneNode(true));
  return view;
}
async function refreshMap() {
  const dock=$('map-dock');
  dock.hidden=!mapMode;
  if (!mapMode) return;
  try {
    loading ??= loadMap().catch(error=>{ loading=null; throw error; });
    mapView=await loading;
    if (!mapMode) return;
    mapPanel.fit.disabled=!visible.some(row=>row.coords);
    if (pendingWalkTo) {
      activeWalk=mapView.walks.find(walk=>walk.fromId===selected && walk.toId===pendingWalkTo) ?? null;
      mapView.setWalk(activeWalk,false); pendingWalkTo=null;
      delete mapPanel.selection.dataset.id;
    }
    pick(selected);
    if (pendingCamera) { mapView.restoreCamera?.(pendingCamera); pendingCamera=null; }
    $('map-area-filter').hidden=!mapView.inView || Boolean(mapIssue);
    syncOnline();
    drawResults();
  } catch {
    followMap=false; pendingCamera=null; drawResults();
    const status=mapPanel?.status ?? $('map-loading');
    status.textContent='Map unavailable. Browse the same businesses in the list.';
  }
}
// The online map (ML-F26) is the visitor's choice for this visit only: nothing stored, nothing in a link. Offline or without WebGL it is not offered.
const onlineToggle=$('online-map-toggle'), onlineState=$('online-map-state');
let wasOffline=false;
function syncOnline() {
  const off=!navigator.onLine || !$('connection').hidden;
  $('online-map').hidden=!mapView?.setOnline || Boolean(mapIssue);
  onlineToggle.disabled=off && onlineToggle.getAttribute('aria-pressed')!=='true';
  if (off!==wasOffline) { wasOffline=off; onlineState.textContent=off?'Unavailable while you are offline.':''; }
}
function showOnline(on) {
  onlineToggle.setAttribute('aria-pressed',String(on));
  $('online-credit').hidden=!on;
  activeWalk=null;
  delete mapPanel.selection.dataset.id; pick(selected); drawResults();
}
onlineToggle.addEventListener('click',()=>{
  const on=onlineToggle.getAttribute('aria-pressed')!=='true';
  onlineState.textContent='';
  mapView.setOnline(on,()=>{ showOnline(false); onlineState.textContent='The online map could not load. Showing the offline map.'; });
  showOnline(on);
});
let resultKey='';
function drawResults() {
  const limited=Boolean(mapMode && followMap && mapView?.inView);
  const filters=currentFilters();
  $('clear-filters').hidden=!(limited || filters.query || filters.category || filters.area || (route!=='board' && filters.since));
  const shown=limited?visible.filter(row=>mapView.inView(row.coords)):visible;
  if (limited && selected && !activeWalk && !shown.some(row=>row.id===selected)) pick(null);
  const empty=limited && visible.length && visible.every(row=>!row.coords)?'Matching businesses have no published locations. Turn off the map-area filter to see them.':
    limited && visible.length?'No businesses in this map area. Move the map, fit locations, or turn off the map-area filter.':
    rows.length?'No launches match this date and these filters.':'The first approved launch will appear here.';
  const key=JSON.stringify([mapMode,shown.map(row=>row.id),shown.length?'':empty]);
  if (key!==resultKey) {
    resultKey=key;
    $('results').replaceChildren(...shown.map(resultRow));
    if (!shown.length) $('results').append(el('p',empty,'empty'));
    for (const card of $('results').children) card.toggleAttribute('data-selected',card.dataset.id===selected);
  }
  if (mapPanel && mapMode) {
    const status=mapStatus(shown);
    if (mapPanel.status.textContent!==status) mapPanel.status.textContent=status;
  }
  const control=$('map-area-filter');
  if (control.getAttribute('aria-pressed')!==String(limited)) control.setAttribute('aria-pressed',String(limited));
}
function resultRow(row) {
  const card=el('article',undefined,'row'); card.id='card-'+row.id; card.dataset.id=row.id;
  const mark=el('span',row.name.split(/\s+/).filter(word => /[\p{Letter}\p{Number}]/u.test(word)).slice(0,2).map(word=>[...word][0]).join(''),'shop-mark');
  mark.setAttribute('aria-hidden','true');
  const info=el('div');
  info.append(metadata(row),profileLink(row,'row-title'),el('p',row.summary));
  info.append(saveButton(shortlist,row));
  card.append(mark,info);
  if (mapMode) {
    if (row.coords) info.append(button('Locate on map','text-button',()=>{
      choose(row.id); mapView?.focusPin(row.id);
    }));
    else info.append(el('small','List only · location unavailable'));
  }
  return card;
}
function areaIndex() {
  const box=$('overview'); box.replaceChildren();
  const areas=[...new Set(rows.map(r=>r.area))].sort();
  if (!areas.length) box.append(el('p','Neighbourhoods appear with the first approved openings.','empty'));
  for (const area of areas) {
    const node=button(area,'area-link',()=>{ setFilters({area}); location.hash='directory'; render(); });
    node.dataset.area=area; node.append(createDesignIcon('ChevronDown')); box.append(node);
  }
}
function outbound(label, url, cls) {
  return Object.assign(link(label,url,cls),{target:'_blank',rel:'noopener noreferrer'});
}
// Opens the map on one listing through its selection link. The route code selects it and centres the camera.
function showOnMap(row) { setFilters({area:row.area}); location.hash=links.href({listing:row.id,area:row.area}); }
function listing(id) {
  const row=rows.find(r=>r.id===id), panel=$('listing'); panel.replaceChildren(browseReturnLink());
  $('heading').textContent=row?.name ?? 'Listing unavailable';
  $('intro').textContent=row?.summary ?? 'This listing is outside the saved edition.';
  if (!row) return;
  const shareStatus=el('p',undefined,'share-status'); shareStatus.setAttribute('role','status');
  const share=button('Share','text-button',async()=>{
    shareStatus.textContent=await shareLink(row.name,new URL('#listing/'+encodeURIComponent(row.id),location.href).href);
  });
  panel.append(metadata(row));
  // ML-F26: the on-map action leads. The OpenStreetMap link (one public point, no request until followed) comes after it, as plain text.
  if (row.coords) panel.append(button('Show on the map','text-button',()=>showOnMap(row)),' ',outbound('Open in OpenStreetMap',openStreetMapPointLink(row.coords),'text-button'));
  panel.append(saveButton(shortlist,row),share,shareStatus,el('h2','Launch details'));
  const dates=el('p');
  dates.append('Opened ',time(row.opened),' · Launched ',time(row.day));
  panel.append(dates);
  if (row.founderNote) panel.append(el('h2','From the founder'),el('p',row.founderNote));
  if (row.openingOffer) panel.append(el('h2','Opening offer'),el('p',row.openingOffer));
  if (row.reviewUrl) {
    const qr=Object.assign(el('img'),{src:snapshot.reviewCodes[row.id],alt:'QR code for the founder’s review page'});
    const details=el('details'); details.append(el('summary','Show review QR'),qr);
    panel.append(el('h2','First reviews'),outbound('Open the founder’s review page',row.reviewUrl),details);
  }
  if (row.socialUrls) {
    const socials=el('div',undefined,'profile-links');
    for (const url of row.socialUrls) socials.append(outbound(new URL(url).hostname,url));
    panel.append(el('h2','Follow this business'),socials);
  }
  const radius=el('select');
  const radiusField=el('label','Alternative search radius','radius-field');
  radiusField.append(radius);
  for (const km of [1,5,10,20]) radius.add(new Option(km+' km',String(km)));
  radius.value='5';
  const alternatives=el('div');
  function related() {
    const others=nearbyAlternatives(rows,row,Number(radius.value),(a,b)=>sphericalDistanceMeters(a,b,6371008.8));
    alternatives.replaceChildren();
    if (!row.coords) { alternatives.append(el('p','This listing has no map location.')); return; }
    if (!others.length) { alternatives.append(el('p','No other '+row.category.toLowerCase()+' listings within '+radius.value+' km.')); return; }
    const list=el('ul');
    for (const {r,km} of others) {
      const item=el('li'), walk=el('span');
      item.append(profileLink(r),document.createTextNode(' · '+km.toFixed(1)+' km straight-line distance'),walk);
      if (r.coords) item.append(' ',button('Show on map','text-button',()=>showOnMap(r)));
      list.append(item);
      // Saved walking paths load with the map data, so this adds nothing to the first page load.
      import('edition-walks').then(({default:saved})=>{
        const path=saved.find(w=>w.fromId===row.id && w.toId===r.id);
        if (path && walk.isConnected) walk.textContent=' · saved walking path '+formatDistance(path.meters);
      }).catch(()=>{});
    }
    alternatives.append(list);
  }
  panel.append(el('h2','Nearby alternatives'),radiusField,alternatives);
  radiusMenu=enhanceSelect(radius);
  radius.addEventListener('change',related); related();
  if (snapshot.sample) panel.append(el('p','This fictional listing illustrates a concierge launch.'));
}
function render() {
  const hash=location.hash.slice(1);
  const isListing=hash.startsWith('listing/');
  const isPack=hash==='opening-pack';
  const archive=hash.startsWith('board/') ? hash.slice(6) : snapshot.day;
  boardDay=validDay(archive) && archive <= snapshot.day ? archive : snapshot.day;
  boardCalendar.setValue(boardDay);
  mapMode=hash==='map' || hash.startsWith('map?');
  phoneSheet.setActive(mapMode);
  chips.update({category:$('category').value, area:$('area').value});
  phoneSheet.setFilters([$('category').value,$('area').value].filter(Boolean));
  $('planning-areas').hidden=!mapMode;
  $('map-area-filter').hidden=!mapMode || !mapView?.inView || Boolean(mapIssue);
  $('workspace').classList.toggle('map-workspace',mapMode);
  route=mapMode || hash==='directory' || isListing ? 'directory':'board';
  const activeNav=isPack?null:mapMode?'browse-map':'nav-'+route;
  for (const id of ['nav-board','nav-directory','browse-map']) {
    if (id===activeNav) $(id).setAttribute('aria-current','page'); else $(id).removeAttribute('aria-current');
  }
  $('workspace').hidden=isListing || isPack; $('listing').hidden=!isListing; $('pack').hidden=!isPack;
  skipList.hidden=isListing || isPack;
  for (const menu of filterMenus) menu.refresh();
  radiusMenu?.destroy(); radiusMenu=undefined;
  const daily=route==='board';
  if (!daily) boardCalendar.close();
  if (daily || isListing) sinceCalendar.close();
  updateDashboard(daily && !isPack && !isListing ? boardDay : null);
  if (isPack) {
    boardCalendar.close(); sinceCalendar.close();
    $('heading').textContent='Launch with us'; $('intro').textContent='Concierge launch intake for independent Singapore businesses.';
    return;
  }
  if (isListing) { listing(hash.slice(8)); return; }
  $('heading').textContent=daily?'Launch board':mapMode?'Business map':'Business directory';
  $('intro').textContent=daily?'Singapore openings for the selected day, in alphabetical order.':mapMode?'Explore mapped businesses and their neighbourhoods.':'Browse independent businesses by neighbourhood and category.';
  $('results-title').textContent=daily?'Daily launches':'Business listings';
  $('date-label').hidden=!daily; $('since-label').hidden=daily;
  const ordered=daily?board(rows,boardDay):[...rows].sort((a,b)=>b.day.localeCompare(a.day)||a.name.localeCompare(b.name));
  const filters=currentFilters();
  if (daily) filters.since='';
  visible=filterListings(ordered,filters);
  if (!visible.some(r=>r.id===selected)) selected=null;
  for (const choice of $('overview').querySelectorAll('button')) {
    if (choice.dataset.area===$('area').value) choice.setAttribute('aria-current','true');
    else choice.removeAttribute('aria-current');
  }
  if (!mapMode || !pendingCamera) drawResults();
  return refreshMap();
}
const linkNotices={withdrawn:'That listing is no longer in this edition.','unknown-area':'That area is not in this edition.'};
// Apply a #map?listing=&area= link. A link that cannot be honoured opens the plain map, with a notice when it names a missing listing or area.
function applySelectionLink() {
  const notice=$('link-notice'); notice.hidden=true;
  if (location.hash!=='#map' && !location.hash.startsWith('#map?')) return;
  const found=links.resolve(location.hash,rows);
  if (found.status==='none') { selected=null; return; }
  if (found.status!=='ok') {
    history.replaceState(null,'','#map'); selected=null;
    if (linkNotices[found.status]) { notice.textContent=linkNotices[found.status]; notice.hidden=false; }
    return;
  }
  setFilters({area:found.area});
  selected=found.row?.id ?? null; followMap=false;
  pendingCamera=found.row?.coords ? {center:found.row.coords,zoom:14,bearing:0,pitch:0} : null;
}
async function enterRoute(returning=false,browse=history.state?.browse) {
  const restore=browse && browse.hash===browseHash();
  if (restore) {
    setFilters(browse.filters); selected=browse.selected; followMap=browse.followMap===true;
    const onMap=browse.hash.startsWith('#map');
    pendingCamera=onMap?browse.camera:null;
    pendingWalkTo=onMap?browse.walkTo:null;
  } else applySelectionLink();
  await render();
  if (returning && restore && browse.hash===browseHash()) {
    const card=$('card-'+browse.card)?.querySelector('.row-title');
    const pinLink=browse.inPanel && !mapPanel?.selection.hidden && mapPanel?.selection.querySelector('a');
    (pinLink || card || $('search')).focus();
  }
}
$('brief-form').addEventListener('submit',event=>{
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const brief=['MSME Launch', ...['service','business','area','summary'].map(key=>key+': '+String(fields.get(key)).trim())].join('\n');
  const url=URL.createObjectURL(new Blob([brief+'\n'],{type:'text/plain;charset=utf-8'}));
  const download=link('Download launch brief',url);
  download.download='msme-launch-brief.txt'; download.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('brief-status').textContent='Brief prepared. Share the downloaded file privately with your curator.';
});
$('search').addEventListener('input',applyPhrase);
$('map-area-filter').addEventListener('click',()=>{ followMap=!followMap; render(); });
$('clear-filters').addEventListener('click',()=>{
  if (mapMode) followMap=false;
  setFilters({since:route==='board'?sinceDay:''});
  render();
  $('search').focus();
});
let planningAreasLoad;
$('planning-areas').addEventListener('toggle', () => {
  if (!$('planning-areas').open || planningAreasLoad) return;
  const host = $('planning-areas-table');
  planningAreasLoad = import('./planning-areas.mjs').then(({ mountPlanningAreas }) => mountPlanningAreas(host))
    .catch(error => {
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.textContent = error.message;
      host.shadowRoot?.replaceChildren(status);
      if (!host.shadowRoot) host.replaceChildren(status);
      planningAreasLoad = undefined;
    });
});
for (const id of ['area','category']) $(id).addEventListener('change',render);
window.addEventListener('hashchange',event=>void enterRoute(new URL(event.oldURL).hash.startsWith('#listing/')));
// History entries remember drill-downs. Save current edits separately for a reload in this tab.
const reloadKey='msme-launch.browse.'+location.pathname;
window.addEventListener('pagehide',()=>{
  try {
    if ($('workspace').hidden) sessionStorage.removeItem(reloadKey);
    else sessionStorage.setItem(reloadKey,JSON.stringify(browseState()));
  } catch { /* Browsing still works when tab storage is unavailable. */ }
});
function reloadBrowse() {
  try {
    const saved=sessionStorage.getItem(reloadKey);
    sessionStorage.removeItem(reloadKey);
    if (saved && performance.getEntriesByType('navigation')[0]?.type==='reload') {
      const state=JSON.parse(saved);
      if (state?.hash===browseHash() && ['query','category','area','since'].every(key=>typeof state.filters?.[key]==='string')) return state;
    }
  } catch { /* Fall back to the current history entry. */ }
}
const phone=matchMedia('(max-width:768px)');
function positionMap() {
  // On a phone the map sits outside the list, so the list can become a sheet over it.
  if(phone.matches) $('workspace').prepend($('map-dock'));
  else document.querySelector('.side').prepend($('map-dock'));
  if (mapMode) mapView?.update(visible,selected,!followMap);
}
positionMap(); phone.addEventListener('change',positionMap);
mountTheme(); areaIndex(); void enterRoute(false,reloadBrowse());
if ('serviceWorker' in navigator) {
  const workers=navigator.serviceWorker;
  let controlled=Boolean(workers.controller);
  workers.addEventListener('controllerchange',()=>{
    if (controlled) location.reload();
    controlled=Boolean(workers.controller);
  });
  workers.register('./sw.js').catch(()=>{
    $('connection').hidden=false; $('connection').textContent='Offline saving is unavailable in this browser.';
  });
}
async function connection() {
  let online=navigator.onLine;
  if (online) try { online=(await fetch('./health.json',{cache:'no-store'})).ok; } catch { online=false; }
  $('connection').hidden=online;
  if (!online) $('connection').textContent='Offline · Showing the saved '+edition.toLowerCase()+' for '+snapshot.day+'.';
  syncOnline();
}
window.addEventListener('online',connection); window.addEventListener('offline',connection); void connection();

const toolHost=document.modelContext ?? navigator.modelContext;
if (toolHost?.registerTool) import('./tools.mjs').then(m=>m.register(toolHost,snapshot)).catch(error=>console.error('WebMCP registration unavailable',error));
