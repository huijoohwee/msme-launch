import {Map as CityMap, Marker, NavigationControl, setWorkerUrl} from 'map-engine';
import {deriveRegionalPoiLongitudeSpan} from 'longitude-owner';
import land from 'singapore-land';
import 'map-style';

export function openMap(container, onPick, onError) {
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet'; sheet.href = new URL('./map-view.css', import.meta.url).href;
  document.head.append(sheet);
  setWorkerUrl(new URL('./maplibre-gl-worker.js', import.meta.url).href);
  const style = getComputedStyle(container);
  const token = name => style.getPropertyValue(name).trim();
  const map = new CityMap({container,center:[103.846,1.33],zoom:10, maxZoom:16, minZoom:8,
    attributionControl:false,dragRotate:false, pitchWithRotate:false, canvasContextAttributes:{antialias:true},
    style:{version:8,sources:{island:{type:'geojson',data:land}},layers:[
      {id:'sea',type:'background',paint:{'background-color':token('--kg-accent-soft-bg')}},
      {id:'land',type:'fill',source:'island',paint:{'fill-color':token('--island-bg')}},
      {id:'coast',type:'line',source:'island',paint:{'line-color':token('--kg-text-tertiary'),'line-width':1.5}}
    ]}});
  const markers = new Map();
  map.addControl(new NavigationControl({showCompass:false}), 'top-right');
  map.on('error', e => onError(e.error?.message || 'map-data-unavailable'));
  let loaded = false;
  function updateTheme() {
    if (!loaded) return;
    map.setPaintProperty('sea','background-color',token('--kg-accent-soft-bg'));
    map.setPaintProperty('land','fill-color',token('--island-bg'));
    map.setPaintProperty('coast','line-color',token('--kg-text-tertiary'));
  }
  map.once('style.load',()=>{
    loaded=true;
    updateTheme();
  });
  let ids = null;
  return {
    updateTheme,
    update(rows, selected) {
      map.resize();
      const located = rows.filter(r => r.coords);
      const positions=new Map(rows.map((r,i)=>[r.id,i+1]));
      const nextIds = JSON.stringify(located.map(r => [r.id,positions.get(r.id)]));
      if (ids !== nextIds) {
        for (const marker of markers.values()) marker.remove();
        markers.clear();
        const namedAreas=new Set();
        located.forEach(row => {
          const pin = document.createElement('button');
          pin.className='map-pin'; pin.textContent=String(positions.get(row.id)); pin.type='button';
          if (!namedAreas.has(row.area)) { pin.dataset.area=row.area; namedAreas.add(row.area); }
          pin.dataset.id=row.id; pin.setAttribute('aria-label','Select ' + row.name); pin.title=row.name;
          pin.addEventListener('click',() => onPick(row.id,true));
          markers.set(row.id, new Marker({element:pin}).setLngLat(row.coords).addTo(map));
        });
        if (located.length === 1) map.jumpTo({center:located[0].coords,zoom:12});
        if (located.length > 1) {
          const span=deriveRegionalPoiLongitudeSpan(located.map(r=>r.coords[0]));
          const latitudes=located.map(r=>r.coords[1]);
          map.fitBounds([[span.west,Math.min(...latitudes)],[span.east,Math.max(...latitudes)]],{padding:42,maxZoom:13,duration:0});
        }
        ids=nextIds;
      }
      for (const [id,marker] of markers) marker.getElement().setAttribute('aria-pressed',String(id === selected));
      const picked=markers.get(selected);
      if (picked && !map.getBounds().contains(picked.getLngLat())) map.panTo(picked.getLngLat(),{duration:0});
    }
  };
}
