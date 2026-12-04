// Same-document link for a map selection (ML-F20). It carries only a published listing ID and area (ML-N15).
// The caller passes the Base record-link codec factory, so this file holds no second link format.
export function createSelectionLinks(createRecordLinkCodec) {
  const codec=createRecordLinkCodec({fragment:'map',views:[{view:'map',record:'listing',group:'area'}]});
  return {
    // Throws on any other state (category, phrase, camera, shortlist): those stay out until ML-Q17 is answered.
    href(state={}) {
      if (Object.keys(state).some(key=>key!=='listing' && key!=='area')) throw new TypeError('A selection link carries only a listing and an area.');
      if (state.listing===undefined && state.area===undefined) return '#map';
      return codec.href({view:'map',record:state.listing,group:state.area});
    },
    // Status is one of none, invalid, withdrawn, unknown-area or ok. Anything but ok opens the plain map.
    resolve(hash,rows) {
      if (hash==='#map') return {status:'none'};
      const found=codec.parse(hash);
      if (!found) return {status:'invalid'};
      const row=found.record===undefined ? null : rows.find(item=>item.id===found.record);
      if (found.record!==undefined && !row) return {status:'withdrawn'};
      if (found.group!==undefined && !rows.some(item=>item.area===found.group)) return {status:'unknown-area'};
      return {status:'ok',row,area:row?.area ?? found.group};
    },
  };
}
