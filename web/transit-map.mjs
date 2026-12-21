import {sphericalDistanceMeters} from 'geo-owner';

const collection=features=>({type:'FeatureCollection',features});
const feature=(type,coordinates,properties={})=>({type:'Feature',geometry:{type,coordinates},properties});
function circle([lng,lat],radius) {
  const points=[];
  for (let i=0;i<=32;i++) {
    const angle=i*Math.PI/16, north=Math.cos(angle)*radius/111195;
    points.push([lng+Math.sin(angle)*radius/(111195*Math.cos(lat*Math.PI/180)),lat+north]);
  }
  return [points];
}

// Geographic reach data is rendered by the directory's existing map, never a second map.
export function buildReachOverlay(network,graph,reach,choose) {
  const stops=new Map(network.stops.map(stop=>[stop.id,stop]));
  const reached=new Set(reach.catchments.map(item=>item.id));
  const areas=reach.catchments.filter(item=>item.radius>0).map(item=>circle(stops.get(item.id).coords,item.radius));
  const tracks=graph.edges.map(edge=>({coordinates:[stops.get(edge.from).coords,stops.get(edge.to).coords],
    reached:reached.has(edge.from)&&reached.has(edge.to)}));
  return {
    origin:stops.get(reach.origin), stops:network.stops, areas, tracks, reached,
    polygons:collection(areas.map(polygon=>feature('Polygon',polygon))),
    lines:collection(tracks.map(track=>feature('LineString',track.coordinates,{reached:track.reached}))),
    points:collection(network.stops.map(stop=>feature('Point',stop.coords,{reached:reached.has(stop.id)}))),
    choose,
    nearest(point) {
      let best=Infinity, id;
      for (const stop of network.stops) {
        const distance=sphericalDistanceMeters(point,stop.coords,6371000);
        if (distance<best) { best=distance; id=stop.id; }
      }
      if (id) choose(id);
    },
  };
}

export function createReachLayer(map,Marker,container,onError) {
  let current=null, marker=null;
  const ids=['reach-areas','reach-lines','reach-stops'];
  const layerIds=['reach-area-fill','reach-track','reach-stop'];
  const empty=collection([]);
  function render() {
    if (!current && !map.getSource(ids[0])) { container.classList.remove('reach-active'); return; }
    if (!map.getSource(ids[0]) && !map.getLayer('district-label')) return;
    for (const id of ids) if (!map.getSource(id)) map.addSource(id,{type:'geojson',data:empty});
    if (!map.getLayer(layerIds[0])) map.addLayer({id:layerIds[0],type:'fill',source:ids[0],paint:{'fill-color':'#42b5d8','fill-opacity':0.27}},'district-label');
    if (!map.getLayer(layerIds[1])) map.addLayer({id:layerIds[1],type:'line',source:ids[1],paint:{'line-color':['case',['get','reached'],'#2451aa','#9badb9'],'line-width':['case',['get','reached'],3,1.5]}},'district-label');
    if (!map.getLayer(layerIds[2])) map.addLayer({id:layerIds[2],type:'circle',source:ids[2],paint:{'circle-radius':3,'circle-color':'#fff','circle-stroke-color':['case',['get','reached'],'#2451aa','#9badb9'],'circle-stroke-width':1.5}},'district-label');
    for (const [id,data] of [[ids[0],current?.polygons],[ids[1],current?.lines],[ids[2],current?.points]])
      map.getSource(id).setData(data ?? empty).catch(onError);
    marker?.remove(); marker=null;
    if (current) {
      const button=container.ownerDocument.createElement('button');
      button.type='button'; button.className='reach-origin'; button.setAttribute('aria-label','Travel origin: '+current.origin.name+'. Drag to choose another stop.');
      marker=new Marker({element:button,draggable:true,anchor:'center',offset:[0,-26]}).setLngLat(current.origin.coords).addTo(map);
      button.setAttribute('role','button');
      marker.on('dragend',()=>current?.nearest(marker.getLngLat().toArray()));
    }
    container.classList.toggle('reach-active',Boolean(current));
  }
  // Marker and control clicks bubble through MapLibre too; only the map itself chooses an origin.
  map.on('click',event=>{
    if (event.originalEvent?.target===map.getCanvas()) current?.nearest(event.lngLat.toArray());
  });
  return {set(value) {current=value; render();}, render};
}
