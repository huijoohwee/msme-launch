import {board, filterListings, nearbyAlternatives, sortListings, validDay} from './launches.mjs';
import {createJourneys} from './journeys.mjs';
import {phraseFilters} from './phrase.mjs';
import {PLACE_ROUTES, createPlaces, placeTools as placeReads} from './places.mjs';
import {planningAreasResourcePayload, queryPlanningAreas} from './planning-areas.mjs';

export const SERVER_VERSION = '0.2.0';
export const READ_ONLY_ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});

const SORTS = new Set(['launch', 'opened', 'name']);
const EDITIONS = new Set(['live', 'sample']);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const EMPTY_LIVE_HINT =
  'The live edition currently has no approved public listings. Pass edition: "sample" or set MSME_EDITION=sample (or --sample) to query the fictional Singapore sample edition.';

export function normalizeEdition(value, fallback = 'live') {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (!EDITIONS.has(normalized)) {
    throw new RangeError(`Unsupported MSME edition: ${value} (expected "live" or "sample")`);
  }
  return normalized;
}

export function decorateEditionEnvelope(envelope, snapshot) {
  if (!envelope || typeof envelope !== 'object') return envelope;
  if (snapshot.sample) return {...envelope, edition: 'sample', fictionalSample: true};
  if (snapshot.listings.length === 0) {
    return {...envelope, edition: 'live', emptyLiveEdition: true, hint: EMPTY_LIVE_HINT};
  }
  return {...envelope, edition: 'live'};
}

export const directoryTool = {
  name: 'query_launch_directory',
  title: 'Query MSME Launch Directory',
  description: 'Read a saved Singapore launch board by date (alphabetical order), filter or sort the business directory by area, category, launch date or exact phrase, or check submission availability.',
  annotations: READ_ONLY_ANNOTATIONS,
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      edition: {type: 'string', enum: ['live', 'sample']},
      route: {type: 'string', enum: ['@today', '#directory', '#category', '/launch']},
      day: {type: 'string', format: 'date'},
      area: {type: 'string', maxLength: 100},
      category: {type: 'string', maxLength: 100},
      since: {type: 'string', format: 'date'},
      query: {type: 'string', maxLength: 200},
      phrase: {type: 'string', maxLength: 200},
      sort: {type: 'string', enum: ['launch', 'opened', 'name']},
    },
  },
};

export const listingTool = {
  name: 'get_launch_listing',
  title: 'Get MSME Launch Listing',
  description: 'Read one approved Singapore MSME listing by permanent slug, including nearby same-category alternatives and validated walking paths.',
  annotations: READ_ONLY_ANNOTATIONS,
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    required: ['slug'],
    properties: {
      edition: {type: 'string', enum: ['live', 'sample']},
      slug: {type: 'string', minLength: 1, maxLength: 96},
      radiusKm: {type: 'number', exclusiveMinimum: 0, maximum: 50},
    },
  },
};

export const journeysTool = {
  name: 'list_listing_journeys',
  title: 'List Walking Journeys From a Listing',
  description: 'List walking times and distances from one listing to other places, along mapped streets where a street network covers them. Every result states its basis, coverage and omitted places. Times are planning estimates and do not establish access.',
  annotations: READ_ONLY_ANNOTATIONS,
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    required: ['slug'],
    properties: {
      edition: {type: 'string', enum: ['live', 'sample']},
      slug: {type: 'string', minLength: 1, maxLength: 96},
      categories: {type: 'array', items: {type: 'string', maxLength: 100}, maxItems: 20},
      maxMinutes: {type: 'number', exclusiveMinimum: 0, maximum: 60},
      avoidStairs: {type: 'boolean'},
      basis: {type: 'string', enum: ['street-network', 'straight-line']},
    },
  },
};

export const planningAreasTool = {
  name: 'list_planning_areas',
  title: 'List Singapore Planning Areas',
  description: 'Query the bundled 55 indicative Singapore URA Master Plan 2019 planning areas by region, search text, area name, or [longitude, latitude] coordinates.',
  annotations: READ_ONLY_ANNOTATIONS,
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      region: {type: 'string', maxLength: 100},
      query: {type: 'string', maxLength: 100},
      area: {type: 'string', maxLength: 100},
      point: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2},
      nearestLimit: {type: 'integer', minimum: 1, maximum: 10},
    },
  },
};

export const placeTools = Object.freeze(placeReads.map(tool => ({...tool, annotations: READ_ONLY_ANNOTATIONS})));

export function mcpTools(profile = 'all') {
  if (profile === 'directory') return [directoryTool, listingTool, journeysTool];
  if (profile === 'spatial') return [planningAreasTool];
  if (profile === 'places') return [...placeTools, journeysTool];
  if (profile === 'all') return [directoryTool, listingTool, journeysTool, planningAreasTool, ...placeTools];
  throw new RangeError(`Unsupported MCP tool profile: ${profile}`);
}

export function mcpResources() {
  return [
    {
      uri: 'msme://edition/info',
      name: 'MSME Launch Edition Metadata',
      description: 'Active snapshot day, edition mode, published categories and neighbourhoods, and read-only governance invariants.',
      mimeType: 'application/json',
    },
    {
      uri: 'msme://planning-areas',
      name: 'Singapore URA 2019 Planning Areas',
      description: 'Bundled 55 indicative Singapore planning areas and regions with Singapore Open Data Licence attribution.',
      mimeType: 'application/json',
    },
  ];
}

export function mcpPrompts() {
  return [
    {
      name: 'discover_openings',
      description: 'Guided read-only workflow for discovering independent Singapore MSME openings by date, neighbourhood, category, or walking proximity.',
      arguments: [
        {name: 'area', description: 'Optional neighbourhood or URA planning area (e.g. Tiong Bahru, Joo Chiat)', required: false},
        {name: 'category', description: 'Optional business category (e.g. Food & drink, Retail, Services)', required: false},
        {name: 'day', description: 'Optional YYYY-MM-DD launch board date', required: false},
      ],
    },
  ];
}

function resolveSearchFilters(rows, {area = '', category = '', query = '', phrase = ''} = {}) {
  const labels = {
    categories: [...new Set(rows.map(r => r.category))].sort(),
    areas: [...new Set(rows.map(r => r.area))].sort(),
  };
  const fromPhrase = phrase ? phraseFilters(phrase, labels) : {category: '', area: '', query: ''};
  const fromQuery = !phrase && query ? phraseFilters(query, labels) : {category: '', area: '', query};
  const remaining = [fromPhrase.query, phrase ? query.trim() : fromQuery.query].filter(Boolean).join(' ');
  return {
    category: category || fromPhrase.category || fromQuery.category,
    area: area || fromPhrase.area || fromQuery.area,
    query: remaining,
  };
}

export function bindRoutes(snapshot, createResolver, {revision, schemaDigest}, helpers = {}) {
  const {walks = [], distanceMeters = null, openStreetMapPointLink = null, planningAreas = null, resolveEdition = null, network = null, indexRouting = null, withheld = null} = helpers;
  const currentEdition = snapshot.sample ? 'sample' : 'live';
  const routes = ['@today', '#directory', '#category', '#listing', '#journeys', '#planning-areas', '/launch', ...Object.values(PLACE_ROUTES)];
  const manifest = {
    id: 'msme-launch/directory', owner: 'msme-launch', major: 1, revision, schemaDigest, routes,
    features: ['read-snapshot', 'planning-areas', 'listing-alternatives', 'walking-journeys', 'place-reads'], losses: [],
    operation: 'discover-launches', input: 'board date, directory filter, slug, or planning-area query',
    output: 'snapshot records, planning areas, or typed refusal', fidelity: 'snapshot', mode: 'read-only', locality: 'device',
  };
  const byId = new Map(snapshot.listings.map(r => [r.id, r]));

  const journeys = createJourneys({network, indexRouting, listings: snapshot.listings, distanceMeters});
  const places = createPlaces({listings: snapshot.listings, sample: Boolean(snapshot.sample), day: snapshot.day,
    distanceMeters, planningAreas, openStreetMapPointLink, network, withheld});

  const browseDirectory = (input = {}) => {
    const {since = '', sort = 'launch'} = input;
    if (!SORTS.has(sort)) return {ok: false, reason: 'invalid-sort'};
    if (since && (!validDay(since) || since > snapshot.day)) return {ok: false, reason: 'invalid-date'};
    const resolved = resolveSearchFilters(snapshot.listings, input);
    return filterListings(sortListings(snapshot.listings, sort), {...resolved, since});
  };

  const handlers = {
    '@today': (input = {}) => {
      const {day = snapshot.day, sort, since = ''} = input;
      if (!validDay(day)) return {ok: false, reason: 'invalid-date'};
      if (sort !== undefined) return {ok: false, reason: 'board-order-fixed'};
      if (since) return {ok: false, reason: 'board-date-fixed'};
      const ordered = board(snapshot.listings, day);
      const hasFilter = Boolean(input.area || input.category || input.query || input.phrase);
      return hasFilter ? filterListings(ordered, resolveSearchFilters(snapshot.listings, input)) : ordered;
    },
    '#directory': browseDirectory,
    '#category': browseDirectory,
    '#listing': ({slug = '', radiusKm = 5} = {}) => {
      if (typeof slug !== 'string' || !SLUG_RE.test(slug) || slug.length > 96) return {ok: false, reason: 'invalid-slug'};
      if (typeof radiusKm !== 'number' || !Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 50) {
        return {ok: false, reason: 'invalid-radius'};
      }
      const listing = byId.get(slug);
      if (!listing) return {ok: false, reason: 'listing-not-found'};
      const outboundWalks = walks.filter(w => w.fromId === listing.id);
      const walkMetersByTarget = new Map(outboundWalks.map(w => [w.toId, w.meters]));
      const alternatives = listing.coords && distanceMeters
        ? nearbyAlternatives(snapshot.listings, listing, radiusKm, distanceMeters).map(({r, km}) => ({
            listing: r,
            distanceKm: Number(km.toFixed(3)),
            walkMeters: walkMetersByTarget.get(r.id) ?? null,
          }))
        : [];
      return {
        ok: true,
        listing,
        radiusKm,
        openStreetMapUrl: listing.coords && openStreetMapPointLink ? openStreetMapPointLink(listing.coords) : null,
        alternatives,
        walks: outboundWalks.map(w => ({toSlug: w.toId, toName: byId.get(w.toId)?.name ?? w.toId, meters: w.meters})),
        walkAttribution: outboundWalks.length ? 'Walking paths © OpenStreetMap contributors, ODbL 1.0' : null,
      };
    },
    '#journeys': ({slug = '', categories, maxMinutes, avoidStairs, basis} = {}) =>
      typeof slug !== 'string' || !SLUG_RE.test(slug) || slug.length > 96 ? {ok: false, reason: 'invalid-slug'}
        : journeys.list({slug, categories, maxMinutes, avoidStairs, basis}),
    '#planning-areas': (input = {}) => queryPlanningAreas(planningAreas ?? {}, input),
    '/launch': () => ({ok: false, reason: 'concierge-only'}),
    ...Object.fromEntries(Object.entries(PLACE_ROUTES).map(([name, route]) => [route, (input = {}) => places[name](input)])),
  };
  const editionRoutes = {[listingTool.name]: '#listing', [journeysTool.name]: '#journeys', ...PLACE_ROUTES};

  const bindings = Object.fromEntries(routes.map(route => [route, {revision, schemaDigest, costUsd: 0, offline: true, invoke: handlers[route]}]));
  const resolver = createResolver([{manifest, bindings}]);
  const invoke = (route, input) => resolver.invoke({...manifest, route, required: [], acceptedLosses: []}, input);

  return {
    manifest,
    discover: () => resolver.discover(),
    invoke,
    async callTool(name, args = {}) {
      if (!args || typeof args !== 'object' || Array.isArray(args)) return {ok: false, reason: 'invalid-arguments'};
      if (name === directoryTool.name || Object.hasOwn(editionRoutes, name)) {
        const {edition: rawEdition, ...toolArgs} = args;
        if (rawEdition !== undefined && !EDITIONS.has(rawEdition)) {
          return {ok: false, reason: 'invalid-edition', allowed: ['live', 'sample']};
        }
        const targetEdition = rawEdition ?? currentEdition;
        if (targetEdition !== currentEdition) {
          if (typeof resolveEdition !== 'function') {
            return {ok: false, edition: currentEdition, requestedEdition: targetEdition, reason: 'edition-not-bundled'};
          }
          const delegate = await resolveEdition(targetEdition);
          return delegate.callTool(name, {...toolArgs, edition: targetEdition});
        }
        if (name === directoryTool.name) {
          const {route = toolArgs.day ? '@today' : '#directory', ...rest} = toolArgs;
          return decorateEditionEnvelope(await invoke(route, rest), snapshot);
        }
        return decorateEditionEnvelope(await invoke(editionRoutes[name], toolArgs), snapshot);
      }
      if (name === planningAreasTool.name) return invoke('#planning-areas', args);
      return {ok: false, reason: 'unknown-tool'};
    },
    readResource(uri) {
      if (uri === 'msme://edition/info') {
        return decorateEditionEnvelope({
          name: 'msme-launch',
          version: SERVER_VERSION,
          edition: currentEdition,
          day: snapshot.day,
          timezone: 'Asia/Singapore',
          categories: [...new Set(snapshot.listings.map(r => r.category))].sort(),
          areas: [...new Set(snapshot.listings.map(r => r.area))].sort(),
          routes: [...routes],
          intake: 'concierge-only',
          invariants: {boardOrder: 'name-asc, submitted-asc, slug-asc', publicCounts: false, offlineFirst: true},
        }, snapshot);
      }
      if (uri === 'msme://planning-areas') return planningAreasResourcePayload(planningAreas ?? {});
      return null;
    },
    getPrompt(name, args = {}) {
      if (name !== 'discover_openings') return null;
      const scope = [
        args?.day ? `board date ${args.day}` : 'the current edition',
        args?.category ? `category "${args.category}"` : null,
        args?.area ? `neighbourhood "${args.area}"` : null,
      ].filter(Boolean).join(', ');
      return {
        description: 'Discover approved Singapore MSME openings using read-only snapshot and planning-area tools.',
        messages: [{
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Explore Singapore MSME openings for ${scope}:`,
              '1. Read msme://edition/info or call list_planning_areas to check published labels and URA 2019 planning-area regions.',
              '2. Call query_launch_directory (@today for alphabetical daily board launches, or #directory with area, category, since, phrase, and sort).',
              '3. Call get_launch_listing on matching slugs to inspect founder notes, opening offers, review links, nearby alternatives, and saved walking paths.',
              '4. Call list_listing_journeys for walking times from a listing. State the basis and coverage with every time, and name omitted places.',
              '5. Report only approved snapshot fields with zero popularity rankings or fabricated counts, and include Singapore Open Data Licence attribution when citing planning areas.',
            ].join('\n'),
          },
        }],
      };
    },
  };
}
