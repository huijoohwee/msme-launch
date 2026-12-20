import {projectGeographicPoints} from 'svg-view';
import {directorySvgLayers} from 'directory-style';
import region from 'singapore-directory';

function draw(parent,tag,attrs,text) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  if (text) node.textContent=text;
  parent.append(node);
  return node;
}

export function reachMap(host,network,graph,rows,choose) {
  const {stops}=network;
  const svg=draw(host,'svg',{viewBox:'0 0 1000 640',role:'img','aria-label':'Transit network with reachable stops and venues'});
  const layers=directorySvgLayers(region,{land:'land',area:'area'});
  const rings=layers.flatMap(layer=>layer.polygons.flat());
  const backdrop=rings.flat();
  const points=[...backdrop,...stops.map(s=>s.coords),...rows.map(r=>r.coords)];
  const ref=stops[0].coords;
  // Two probes give a local scale for straight-line walking radii in Singapore.
  const xy=projectGeographicPoints([...points,ref,[ref[0],ref[1]+1/111195]],1000/640)
    .map(({x,y})=>[x*10,y*6.4]);
  const scale=Math.abs(xy.at(-1)[1]-xy.at(-2)[1]);
  let pos=0;
  const terrain=draw(svg,'g',{class:'reach-terrain'});
  for (const ring of rings) {
    const d=ring.map(()=>xy[pos++].map(n=>n.toFixed(2)).join(',')).join(' ');
    draw(terrain,'polygon',{points:d});
  }
  const coords=new Map(stops.map(stop=>[stop.id,xy[pos++]]));
  const venues=new Map(rows.map(r=>[r.id,xy[pos++]]));
  const area=draw(svg,'g',{class:'reach-area'});
  const rail=draw(svg,'g',{class:'reach-lines'});
  const tracks=graph.edges.map(({from,to,route})=>{
    const [x1,y1]=coords.get(from),[x2,y2]=coords.get(to);
    const line=draw(rail,'line',{x1,y1,x2,y2,'data-route':route});
    return {line,from,to};
  });
  const stations=draw(svg,'g',{class:'reach-stations'});
  const dots=stops.map(stop=>{
    const [cx,cy]=coords.get(stop.id);
    const dot=draw(stations,'circle',{cx,cy,r:3.4,'data-stop':stop.id});
    draw(dot,'title',{},stop.name);
    return dot;
  });
  const places=draw(svg,'g',{class:'reach-venues'});
  const labels=draw(svg,'g',{class:'reach-labels','pointer-events':'none'});
  const priority=[...stops].sort((a,b)=>b.codes.length-a.codes.length);
  function labelStops(w,h,x,y) {
    labels.replaceChildren();
    const boxes=[];
    const widthPx=Math.max(270,Math.min(host.clientWidth,svg.clientHeight*1000/640));
    const font=Math.max(14,11200/widthPx)/zoom;
    for (const stop of [stops.find(s=>s.id===origin),...priority]) {
      const [a,b]=coords.get(stop.id);
      const width=font*(.58*stop.name.length+1);
      const cy=b-font*1.25;
      const cx=Math.min(x+w-width/2,Math.max(x+width/2,a));
      const [ox,oy]=coords.get(origin);
      if (stop.id!==origin && Math.abs(cx-ox)<width/2+15/zoom && Math.abs(cy-oy)<font+15/zoom) continue;
      if (a<x || a>x+w || cy<y+font || b>y+h || boxes.some(r=>Math.abs(r.cx-cx)<(width+r.width)/2 && Math.abs(r.cy-cy)<font*1.9)) continue;
      boxes.push({cx,cy,width});
      draw(labels,'text',{x:cx,y:cy,'font-size':font,'stroke-width':font*.29,'text-anchor':'middle'},stop.name);
      if (boxes.length>=Math.min(30,Math.floor(widthPx/70*zoom))) break;
    }
  }
  const start=draw(svg,'g',{class:'reach-origin'});
  draw(start,'circle',{r:23,opacity:'.2'});
  draw(start,'circle',{r:11,stroke:'var(--kg-surface-bg)','stroke-width':4});
  const bar=document.createElement('div');
  bar.className='reach-zoom';
  host.append(bar);
  let origin,zoom=1,center=[500,320],drag;
  function view() {
    const w=1000/zoom, h=640/zoom;
    const x=Math.max(0,Math.min(1000-w,center[0]-w/2));
    const y=Math.max(0,Math.min(640-h,center[1]-h/2));
    center=[x+w/2,y+h/2];
    svg.setAttribute('viewBox',[x,y,w,h].join(' '));
    start.setAttribute('transform','translate('+coords.get(origin).join(' ')+') scale('+(1/zoom)+')');
    svg.classList.toggle('zoomed',zoom>1);
    // Keep the symbols readable without obscuring adjacent stops at high zoom.
    svg.setAttribute('data-scale',String(zoom));
    labelStops(w,h,x,y);
  }
  new ResizeObserver(()=>{if (origin && host.clientWidth) view();}).observe(host);
  for (const [text,name,step] of [['+','Zoom in',2],['−','Zoom out',.5],['Fit','Fit network',0]]) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent=text;
    button.setAttribute('aria-label',name);
    button.addEventListener('click',()=>{
      if (zoom===1) center=coords.get(origin);
      zoom=Math.min(8,Math.max(1,zoom*step));
      view();
    });
    bar.append(button);
  }
  function nearest(x,y) {
    let found, min=Infinity;
    for (const [id,[a,b]] of coords) {
      const d=(x-a)**2+(y-b)**2;
      if (d<min) { min=d; found=id; }
    }
    return found;
  }
  function local(e) { return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()); }
  svg.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    const move=start.contains(e.target);
    drag={x:e.clientX,y:e.clientY,move,center,id:e.pointerId};
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (Math.hypot(dx,dy)<5 && !drag.moved) return;
    drag.moved=true;
    if (drag.move) {
      const pt=local(e);
      start.setAttribute('transform','translate('+pt.x+' '+pt.y+') scale('+(1/zoom)+')');
    } else if (zoom>1) {
      const units=svg.getScreenCTM().a;
      center=[drag.center[0]-dx/units,drag.center[1]-dy/units];
      view();
    }
  });
  svg.addEventListener('pointerup',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const pt=local(e),select=drag.move || !drag.moved;
    drag=null;
    if (select) choose(nearest(pt.x,pt.y));
    view();
  });
  svg.addEventListener('lostpointercapture',()=>{if (drag) { drag=null; view(); }});
  return ({origin:id,catchments},visible)=>{
    if (origin!==id && zoom>1) center=coords.get(id);
    origin=id;
    const reached=new Set(catchments.map(c=>c.id));
    area.replaceChildren();
    for (const c of catchments) {
      const [cx,cy]=coords.get(c.id);
      draw(area,'circle',{cx,cy,r:c.radius*scale});
    }
    for (const {line,from,to} of tracks)
      line.classList.toggle('in-range',reached.has(from)&&reached.has(to));
    for (const dot of dots) dot.classList.toggle('in-range',reached.has(dot.dataset.stop));
    places.replaceChildren();
    for (const r of visible) {
      const [cx,cy]=venues.get(r.id);
      const venue=draw(places,'circle',{cx,cy,r:5.5});
      draw(venue,'title',{},r.name);
    }
    view();
  };
}
