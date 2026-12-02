import snapshot from 'edition-data';
import {mountDashboard} from './dashboard.mjs';
import {createDesignIcon} from 'design-icons';
import {createCalendarNavigator} from 'calendar-owner';
import {enhanceSelect} from 'dropdown-owner';
import {LngLat} from 'map-distance';
import {board,filterListings,nearbyAlternatives} from '../src/launches.mjs';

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
const edition=snapshot.sample ? 'Sample edition' : 'Local edition';
let boardDay=snapshot.day, sinceDay='';
const boardCalendar=createCalendarNavigator(document,{
  label:'Board date',value:boardDay,max:snapshot.day,
  onSelect(day) { boardDay=day; render(); },
});
const sinceCalendar=createCalendarNavigator(document,{
  label:'Launched since',value:sinceDay,max:snapshot.day,optional:true,
  onSelect(day) { sinceDay=day; render(); },
});
$('date-label').append(boardCalendar.element);
$('since-label').append(sinceCalendar.element);
const updateDashboard=mountDashboard(snapshot, day=>{
  boardDay=day;
  boardCalendar.setValue(day);
  if (!location.hash || location.hash==='#board') render(); else location.hash='board';
});
document.querySelector('.skip').addEventListener('click',event=>{
  event.preventDefault(); $('main').focus();
});
for (const key of ['area','category']) for (const value of [...new Set(rows.map(r=>r[key]))].sort()) $(key).add(new Option(value,value));
const filterMenus=['area','category'].map(id=>enhanceSelect($(id)));
let radiusMenu;
let selected=null, mapMode=false, mapView=null, loading=null, visible=[], route='board';
const listingUrl=id=>'#listing/'+encodeURIComponent(id);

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
function pick(id,fromMap=false) {
  const row=visible.find(r=>r.id===id);
  selected=row?.id ?? null;
  const detail=$('selection'); detail.hidden=!row || !mapMode; detail.replaceChildren();
  if (row) detail.append(link(row.name,listingUrl(row.id)),el('p',row.area+' · '+row.category));
  for (const card of $('results').children) card.toggleAttribute('data-selected',card.dataset.id===selected);
  mapView?.update(visible,selected);
  if (fromMap && row) {
    const card=document.getElementById('card-'+row.id);
    card?.querySelector('a')?.focus({preventScroll:true});
    card?.scrollIntoView({block:'nearest'});
  }
}
async function refreshMap() {
  $('map-panel').hidden=!mapMode;
  if (!mapMode) { $('selection').hidden=true; return; }
  $('map-state').textContent='Loading the neighbourhood map…';
  try {
    if (!loading) loading=import('./map.mjs').then(({openMap})=>openMap($('map'),pick,()=>{
      $('map-state').textContent='Map data unavailable (map-data-unavailable). All listings are in the list.';
    })).catch(error=>{ loading=null; throw error; });
    mapView=await loading;
    if (!mapMode) return;
    const count=visible.filter(r=>r.coords).length;
    $('map-state').textContent=count+' mapped · '+(visible.length-count)+' list only. Geography: Natural Earth.';
    pick(selected);
  } catch {
    $('map-state').textContent='Map unavailable (map-unavailable). Browse the same results in the list.';
  }
}
function resultRow(row,i) {
  const card=el('article',undefined,'row'); card.id='card-'+row.id; card.dataset.id=row.id;
  const rank=el('span',String(i+1).padStart(2,'0'),'position');
  rank.setAttribute('aria-label','Position '+(i+1));
  card.append(rank);
  const info=el('div'); info.append(link(row.name,listingUrl(row.id),'row-title'),el('p',row.summary),metadata(row));
  if (mapMode && row.coords) info.append(button('Locate on map','text-button',()=>{
    pick(row.id); $('map').querySelector('[data-id="'+row.id+'"]')?.focus();
  }));
  const votes=button(String(row.votes),'votes',()=>{
    let notice=info.querySelector('[role=status]');
    if (!notice) { notice=el('p'); notice.setAttribute('role','status'); info.append(notice); }
    notice.textContent=navigator.onLine?'Voting is closed for this edition (intake-unavailable).':'Offline. Your vote was not sent (intake-unavailable).';
  });
  votes.setAttribute('aria-label','Vote for '+row.name+' · '+row.votes+' votes'); votes.prepend(createDesignIcon('ChevronDown')); votes.append(el('small','votes'));
  card.append(info,votes); return card;
}
function filterToArea(area) {
  $('area').value=area;
  $('category').value='';
  sinceDay='';
  sinceCalendar.setValue(sinceDay);
}
function areaIndex() {
  const box=$('overview'); box.replaceChildren();
  const areas=new Map();
  for (const r of rows) areas.set(r.area,1+(areas.get(r.area)||0));
  if (!areas.size) box.append(el('p','Approved neighbourhood listings will appear here.','empty'));
  for (const [area,count] of [...areas].sort(([a],[b])=>a.localeCompare(b))) {
    const node=button(area,'area-link',()=>{ filterToArea(area); location.hash='directory'; render(); });
    const total=el('span',String(count),'area-count'); total.setAttribute('aria-label',count+' listings');
    total.append(createDesignIcon('ChevronDown')); node.dataset.area=area;
    node.append(total); box.append(node);
  }
}
function listing(id) {
  const row=rows.find(r=>r.id===id), panel=$('listing'); panel.replaceChildren(link('← Back to directory','#directory'));
  $('heading').textContent=row?.name ?? 'Listing unavailable';
  $('intro').textContent=row?.summary ?? 'This listing is outside the saved edition.';
  if (!row) return;
  panel.append(metadata(row),el('h2','Launch details'));
  const dates=el('p');
  dates.append('Opened ',time(row.opened),' · Launched ',time(row.day),' · '+row.votes+' votes in this snapshot.');
  panel.append(dates);
  if (row.coords) panel.append(button('Locate in the directory','text-button',()=>{
    filterToArea(row.area); selected=row.id; location.hash='map';
  }));
  const radius=el('select');
  const radiusField=el('label','Alternative search radius','radius-field');
  radiusField.append(radius);
  for (const km of [1,5,10,20]) radius.add(new Option(km+' km',String(km)));
  radius.value='5';
  const alternatives=el('div');
  function related() {
    const others=nearbyAlternatives(rows,row,Number(radius.value),(a,b)=>LngLat.convert(a).distanceTo(LngLat.convert(b)));
    alternatives.replaceChildren();
    if (!row.coords) { alternatives.append(el('p','This listing has no map location.')); return; }
    if (!others.length) { alternatives.append(el('p','No other '+row.category.toLowerCase()+' listings within '+radius.value+' km.')); return; }
    const list=el('ul');
    for (const {r,km} of others) { const item=el('li'); item.append(link(r.name,listingUrl(r.id)),document.createTextNode(' · '+km.toFixed(1)+' km')); list.append(item); }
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
  mapMode=hash==='map';
  route=mapMode || hash==='directory' || isListing ? 'directory':'board';
  const activeNav=mapMode?'browse-map':'nav-'+route;
  for (const id of ['nav-board','nav-directory','browse-map']) {
    if (id===activeNav) $(id).setAttribute('aria-current','page'); else $(id).removeAttribute('aria-current');
  }
  $('workspace').hidden=isListing; $('listing').hidden=!isListing;
  for (const menu of filterMenus) menu.refresh();
  radiusMenu?.destroy(); radiusMenu=undefined;
  const daily=route==='board';
  if (!daily) boardCalendar.close();
  if (daily || isListing) sinceCalendar.close();
  if (isListing) { updateDashboard([],null,true); listing(hash.slice(8)); return; }
  $('heading').textContent=daily?'Launch board':mapMode?'Business map':'Business directory';
  $('intro').textContent=daily?'Independent businesses opening across Singapore, ranked by votes.':mapMode?'Explore mapped businesses and their neighbourhoods.':'Browse independent businesses by neighbourhood and category.';
  $('results-title').textContent=daily?'Daily launches':'Business listings';
  $('date-label').hidden=!daily; $('since-label').hidden=daily;
  const ordered=daily?board(rows,boardDay):[...rows].sort((a,b)=>b.day.localeCompare(a.day)||a.name.localeCompare(b.name));
  visible=filterListings(ordered,{category:$('category').value,area:$('area').value,since:daily?'':sinceDay});
  if (!visible.some(r=>r.id===selected)) selected=null;
  $('result-count').textContent=visible.length+' '+(visible.length===1?'listing':'listings');
  updateDashboard(visible, daily?boardDay:null, false);
  for (const choice of $('overview').querySelectorAll('button')) {
    if (choice.dataset.area===$('area').value) choice.setAttribute('aria-current','true');
    else choice.removeAttribute('aria-current');
  }
  $('results').replaceChildren(...visible.map(resultRow));
  if (!visible.length) $('results').append(el('p',rows.length?'No launches match this date and these filters.':'The first approved launch will appear here.','empty'));
  void refreshMap();
}
for (const id of ['area','category']) $(id).addEventListener('change',render);
window.addEventListener('hashchange',render);
const small=matchMedia('(max-width:730px)');
function positionMap() {
  if(small.matches) $('filters').after($('map-panel'),$('selection'));
  else document.querySelector('.area-panel').before($('map-panel'),$('selection'));
  mapView?.update(visible,selected);
}
positionMap(); small.addEventListener('change',positionMap);
mountTheme(); areaIndex(); render();
if ('serviceWorker' in navigator) {
  const workers=navigator.serviceWorker;
  if (workers.controller) {
    workers.addEventListener('controllerchange',()=>location.reload(),{once:true});
  }
  workers.register('./sw.js').catch(()=>{
    $('connection').hidden=false; $('connection').textContent='Offline saving is unavailable in this browser.';
  });
}
async function connection() {
  let online=navigator.onLine;
  if (online) try { online=(await fetch('./health.json',{cache:'no-store'})).ok; } catch { online=false; }
  $('connection').hidden=online;
  if (!online) $('connection').textContent='Offline · Showing the saved '+edition.toLowerCase()+' for '+snapshot.day+'.';
}
window.addEventListener('online',connection); window.addEventListener('offline',connection); void connection();

const toolHost=document.modelContext ?? navigator.modelContext;
if (toolHost?.registerTool) import('./tools.mjs').then(m=>m.register(toolHost,snapshot)).catch(error=>console.error('WebMCP registration unavailable',error));
