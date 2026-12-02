import snapshot from 'edition-data';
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
const dateLabel = (day, options) => new Intl.DateTimeFormat('en-SG',{...options,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const rows=snapshot.listings;
const edition=snapshot.sample ? 'Sample edition' : 'Local edition';
$('edition').textContent=edition; $('foot-edition').textContent=edition;
$('day').value=snapshot.day; $('day').max=snapshot.day; $('since').max=snapshot.day;
for (const key of ['area','category']) for (const value of [...new Set(rows.map(r=>r[key]))].sort()) $(key).add(new Option(value,value));
let selected=null, mapMode=false, mapView=null, loading=null, visible=[], route='board';
const listingUrl=id=>'#listing/'+encodeURIComponent(id);

function dateCard(day) {
  $('day-month').textContent=dateLabel(day,{month:'short',year:'numeric'});
  $('day-number').textContent=day.slice(-2);
  $('day-week').textContent=dateLabel(day,{weekday:'long'});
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
  $('list-button').setAttribute('aria-pressed',String(!mapMode));
  $('map-button').setAttribute('aria-pressed',String(mapMode));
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
  card.append(el('span',String(i+1).padStart(2,'0'),'position'));
  const info=el('div'); info.append(link(row.name,listingUrl(row.id),'row-title'),el('p',row.summary),metadata(row));
  if (mapMode && row.coords) info.append(button('Locate on map','text-button',()=>{
    pick(row.id); $('map').querySelector('[data-id="'+row.id+'"]')?.focus();
  }));
  const votes=button(String(row.votes),'votes',()=>{
    let notice=info.querySelector('[role=status]');
    if (!notice) { notice=el('p'); notice.setAttribute('role','status'); info.append(notice); }
    notice.textContent=navigator.onLine?'Voting is closed for this edition (intake-unavailable).':'Offline. Your vote was not sent (intake-unavailable).';
  });
  votes.setAttribute('aria-label','Vote for '+row.name+' · '+row.votes+' votes'); votes.append(el('small','votes'));
  card.append(info,votes); return card;
}
function areaIndex() {
  const box=$('overview'); box.replaceChildren();
  const areas=new Map();
  for (const r of rows) areas.set(r.area,1+(areas.get(r.area)||0));
  if (!areas.size) box.append(el('p','Approved neighbourhood listings will appear here.','empty'));
  for (const [area,count] of [...areas].sort(([a],[b])=>a.localeCompare(b))) {
    const node=button(area,'area-link',()=>{ $('area').value=area; $('category').value=''; $('since').value=''; location.hash='directory'; render(); });
    node.append(el('span',String(count))); box.append(node);
  }
}
function listing(id) {
  const row=rows.find(r=>r.id===id), panel=$('listing'); panel.replaceChildren(link('← Back to directory','#directory'));
  $('heading').textContent=row?.name ?? 'Listing unavailable';
  $('intro').textContent=row?.summary ?? 'This listing is outside the saved edition.';
  if (!row) return;
  panel.append(metadata(row),el('h2','Launch details'));
  panel.append(el('p','Opened '+dateLabel(row.opened,{dateStyle:'long'})+' · Launched '+dateLabel(row.day,{dateStyle:'long'})+' · '+row.votes+' votes in this snapshot.'));
  if (row.coords) panel.append(button('Locate in the directory','text-button',()=>{
    $('area').value=row.area; $('category').value=''; $('since').value=''; mapMode=true; selected=row.id; location.hash='directory';
  }));
  const radius=el('select'); radius.setAttribute('aria-label','Alternative search radius');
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
  panel.append(el('h2','Nearby alternatives'),radius,alternatives); radius.addEventListener('change',related); related();
  if (snapshot.sample) panel.append(el('p','This fictional listing illustrates a concierge launch.'));
}
function render() {
  const hash=location.hash.slice(1);
  const isListing=hash.startsWith('listing/');
  if (hash==='map') mapMode=true;
  route=['directory','map'].includes(hash) || isListing ? 'directory':'board';
  if (route==='board') mapMode=false;
  $('browse-map').hidden=route!=='board'; $('view-controls').hidden=route!=='directory' || isListing;
  for (const name of ['board','directory']) {
    const nav=$('nav-'+name); if (route===name) nav.setAttribute('aria-current','page'); else nav.removeAttribute('aria-current');
  }
  $('workspace').hidden=isListing; $('listing').hidden=!isListing;
  dateCard(route==='board'?$('day').value||snapshot.day:snapshot.day);
  if (isListing) { listing(hash.slice(8)); return; }
  const daily=route==='board';
  $('heading').textContent=daily?'The launch board':'The local directory';
  $('intro').textContent=daily?'Discover independent businesses opening across Singapore.':'Browse Singapore’s independent businesses by neighbourhood and category.';
  $('results-title').textContent=daily?'Daily launches':'Business listings';
  $('date-label').hidden=!daily; $('since-label').hidden=daily;
  const ordered=daily?board(rows,$('day').value || snapshot.day):[...rows].sort((a,b)=>b.day.localeCompare(a.day)||a.name.localeCompare(b.name));
  visible=filterListings(ordered,{category:$('category').value,area:$('area').value,since:daily?'':$('since').value});
  if (!visible.some(r=>r.id===selected)) selected=null;
  $('result-count').textContent=visible.length+' '+(visible.length===1?'listing':'listings');
  $('results').replaceChildren(...visible.map(resultRow));
  if (!visible.length) $('results').append(el('p',rows.length?'No launches match this date and these filters.':'The first approved launch will appear here.','empty'));
  void refreshMap();
}
for (const id of ['day','area','category','since']) $(id).addEventListener('change',render);
function changeView(map) {
  mapMode=map;
  const target=map?'#map':'#directory';
  if (location.hash!==target) location.hash=target;
  render();
}
$('list-button').onclick=()=>changeView(false); $('map-button').onclick=()=>changeView(true);
window.addEventListener('hashchange',render);
const small=matchMedia('(max-width:730px)');
function positionMap() {
  if(small.matches) $('filters').after($('map-panel'),$('selection'));
  else document.querySelector('.side').append($('map-panel'),$('selection'));
  mapView?.update(visible,selected);
}
positionMap(); small.addEventListener('change',positionMap);
areaIndex(); render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{
  $('connection').hidden=false; $('connection').textContent='Offline saving is unavailable in this browser.';
});
async function connection() {
  let online=navigator.onLine;
  if (online) try { online=(await fetch('./health.json',{cache:'no-store'})).ok; } catch { online=false; }
  $('connection').hidden=online;
  if (!online) $('connection').textContent='Offline · Showing the saved '+edition.toLowerCase()+' for '+snapshot.day+'.';
}
window.addEventListener('online',connection); window.addEventListener('offline',connection); void connection();

const toolHost=document.modelContext ?? navigator.modelContext;
if (toolHost?.registerTool) import('./tools.mjs').then(m=>m.register(toolHost,snapshot)).catch(error=>console.error('WebMCP registration unavailable',error));
