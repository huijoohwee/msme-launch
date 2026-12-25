// Point data here is for local review. Never translate a provider's status into approval.
import {indexStalls} from './venue-units.mjs';
import {singaporeDay, validDay} from './launches.mjs';

function label(value, field, limit = 100) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\u0000-\u001f\u007f]/u.test(value))
    throw Error('invalid-venue-' + field);
  return value.trim();
}

function attribution(manifest, catalog) {
  const {profile, asOf, accessedOn, inputSha256} = manifest;
  if (!validDay(asOf) || !validDay(accessedOn) || asOf > accessedOn || accessedOn > singaporeDay())
    throw Error('invalid-venue-source-date');
  if (typeof inputSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(inputSha256)) throw Error('venue-digest-required');
  if (profile === 'directory') {
    return {source: label(manifest.source, 'source', 200), licence: label(manifest.licence, 'licence', 200), asOf, accessedOn};
  }
  if (profile !== 'nea_hawker_centres') throw Error('unsupported-venue-profile');
  const {agency, title, datasetId} = catalog.describeOpenDataDataset(profile);
  return {source: agency + ' ' + title, sourceUrl:'https://data.gov.sg/datasets/' + datasetId + '/view',
    licence: catalog.SG_OPEN_DATA_LICENCE, licenceUrl:'https://data.gov.sg/open-data-licence', asOf, accessedOn};
}

function centre(p) {
  const postal = p.ADDRESSPOSTALCODE;
  if (typeof postal !== 'string' || !/^\d{6}$/.test(postal)) throw Error('invalid-venue-postcode');
  const address = p.ADDRESS_MYENV?.trim() || [p.ADDRESSBLOCKHOUSENUMBER, p.ADDRESSSTREETNAME].filter(Boolean).join(' ');
  return {id:'nea-' + postal, name:p.NAME, category:'Hawker centre',
    summary:address.includes(postal) ? address : [address, 'Singapore ' + postal].filter(Boolean).join(', ')};
}

export async function reviewVenues(bytes, manifest, {geo, catalog, areas}, stalls) {
  const credit = {...attribution(manifest, catalog), inputSha256:manifest.inputSha256,
    areaCredit:areas.metadata.attribution, areaLicenceUrl:areas.metadata.licenseUrl};
  let units;
  if (stalls) {
    if (manifest.profile !== 'nea_hawker_centres') throw Error('stall-source-requires-nea');
    const {inputSha256, asOf, accessedOn} = stalls.manifest;
    if (!validDay(asOf) || !validDay(accessedOn) || asOf > accessedOn || accessedOn > singaporeDay())
      throw Error('invalid-stall-source-date');
    units = indexStalls(stalls);
    credit.units = {source:'ACRA Information on Corporate Entities', sourceUrl:'https://data.gov.sg/collections/2/view',
      licence:credit.licence, licenceUrl:credit.licenceUrl, inputSha256, asOf, accessedOn};
  }
  const ids = new Set();
  let construction = 0;
  const imported = await geo.importLocalPoiGeoJson(bytes, {
    attribution:credit,
    accepts(type, p) {
      if (type !== 'Point') return false;
      if (manifest.profile === 'directory') return true;
      if (p.STATUS === 'Under Construction') { construction++; return false; }
      if (!['Existing', 'Existing (new)', 'Existing (replacement)', 'Interim Centre'].includes(p.STATUS))
        throw Error('unreviewed-venue-status');
      return true;
    },
    project(raw, p) {
      const row = manifest.profile === 'directory'
        ? {id:raw.id, name:p.name, category:p.category, summary:p.summary} : centre(p);
      const {id} = row;
      if (typeof id !== 'string' || id.length > 96 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id))
        throw Error('invalid-or-duplicate-venue');
      ids.add(id);
      const area = areas.lookupPoint(raw.geometry.coordinates);
      if (!area) throw Error('venue-outside-planning-areas');
      return {id, properties:{name:label(row.name,'name'), category:label(row.category,'category'),
        summary:label(row.summary,'summary',600), area:area.name, areaId:area.id,
        ...(units ? {units:units.take(id,p)} : {})}};
    },
  });
  if (!imported.ok) throw Error(imported.error);
  const {featureCollection, provenance} = imported;
  if (provenance.outputBytes >= geo.LOCAL_POI_MAX_BYTES) throw Error('venue-export-too-large');
  if (provenance.inputSha256 !== manifest.inputSha256) throw Error('venue-source-digest-mismatch');
  if (provenance.withheldCount !== construction) throw Error('unexpected-withheld-venue');
  if (units) {
    provenance.stalls = units.receipt();
    if (!provenance.stalls.linked) throw Error('no-linked-stalls');
  }
  return {featureCollection, provenance, excluded:{construction}};
}

export function venueSnapshot({featureCollection}) {
  const {attribution, features} = featureCollection;
  const listings = features.map(({id, properties, geometry}) => ({
    id, ...properties, coords:geometry.coordinates,
  }));
  listings.sort((a,b) => a.name.localeCompare(b.name, 'en-SG') || a.id.localeCompare(b.id));
  return {version:2, day:attribution.asOf, listings};
}

/** Who to credit for a venue file, in the order the Info tab and the notice file print them. */
export function venueCredits({featureCollection, provenance}) {
  const {units, ...venues} = featureCollection.attribution;
  const credit = ({source, sourceUrl, licence, licenceUrl}, detail, note) => ({
    parts:[{text:source, url:sourceUrl}, {text:detail}, {text:licence, url:licenceUrl}], ...(note ? {note} : {})});
  return [credit(venues, 'Accessed ' + venues.accessedOn), ...(units ? [credit(units, units.asOf,
    'Directory total of ' + provenance.stalls.linked + ' matched registrations. Current occupancy is unverified.')] : [])];
}
