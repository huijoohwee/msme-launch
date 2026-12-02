export function recordInputs(listings) {
  const names = ['name','category','area','day','status'];
  const fields = names.map(id => ({id, name:id, type:id === 'day' ? 'date' : 'text'}));
  return {table:{id:'launches',fields}, records:listings.map(r =>
    ({id:r.id,revision:1,values:Object.fromEntries(names.map(key => [key,r[key] ?? 'approved']))}))};
}
