/** The name every surface shows for an edition: its day, its digest and the dataset commit it was read from. */
export const editionName = ({day, digest, sources = []}) => ({day, digest,
  ...(sources[0]?.revision ? {dataRevision: sources[0].revision} : {})});
/** What people see this edition called. The build writes it into the page, so the browser code prints it and never works it out. */
export const editionLabel = ({digest, sample, scope}) => !digest ? 'Local venue file'
  : sample ? 'Sample edition' : scope === 'public' ? 'Public edition' : 'Local edition';
/** The short digest people compare between the map, chat links and agent answers. */
export const shortDigest = digest => digest.slice(0, 12);
