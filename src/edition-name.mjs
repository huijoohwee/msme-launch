/** The name every surface shows for an edition: its day, its digest and the dataset commit it was read from. */
export const editionName = ({day, digest, sources = []}) => ({day, digest,
  ...(sources[0]?.revision ? {dataRevision: sources[0].revision} : {})});
/** The short digest people compare between the map, chat links and agent answers. */
export const shortDigest = digest => digest.slice(0, 12);
