/** Publish saved, directed pedestrian tracks only while both approved pins match their source records. */
export function editionWalks(records,listings,decode,distance) {
  const byId=new Map(listings.map(row=>[row.id,row]));
  const matches=(a,b)=>a && b && a[0]===b[0] && a[1]===b[1];
  const result=[];
  for (const {fromId,toId,fromPoint,toPoint,waypoints,meters,polyline6} of records) {
    if (!matches(byId.get(fromId)?.coords,fromPoint) || !matches(byId.get(toId)?.coords,toPoint)) continue;
    const coordinates=decode(polyline6,{strict:true});
    if (coordinates.length<2 || !(meters>0 && Number.isFinite(meters)) || fromId===toId ||
      !matches(coordinates[0],waypoints[0]) || !matches(coordinates.at(-1),waypoints[1]) ||
      distance(fromPoint,waypoints[0],6371008.8)>100 || distance(toPoint,waypoints[1],6371008.8)>100) {
      throw Error('Invalid saved walking route: '+fromId+' to '+toId);
    }
    result.push({fromId,toId,meters,coordinates});
  }
  return result;
}
