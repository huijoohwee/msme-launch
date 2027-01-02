import {EDITION_REMOVED} from './removed-switches.mjs';
import {board, filterListings, nearbyAlternatives, sortListings, validDay} from './launches.mjs';
import {createJourneys} from './journeys.mjs';
import {phraseFilters} from './phrase.mjs';
import {editionName} from './edition-name.mjs';
import {PLACE_ROUTES, createPlaces, placeTools as placeReads} from './places.mjs';
import {KINDS, VERIFICATION} from './record-status.mjs';
import {planningAreasResourcePayload, queryPlanningAreas} from './planning-areas.mjs';

export const SERVER_VERSION = '0.3.0';
export const READ_ONLY_ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});

const SORTS = new Set(['launch', 'opened', 'name']);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const NO_LAUNCHES_HINT = 'No launch is approved yet. Use search_pois for the other places in this edition.';
const isLaunch = row => row.status.kind === 'launch';

/** Every answer names the edition it came from by date, digest and source revision. */
export function decorateEditionEnvelope(envelope, snapshot) {
  if (!envelope || typeof envelope !== 'object') return envelope;
  return {...envelope, edition: editionName(snapshot), ...(snapshot.sample ? {fictionalSample: true} : {})};
}

export const directoryTool = {
  name: 'query_launch_directory',
  title: 'Query MSME Launch Directory',
  description: 'Read the saved Singapore launch board by date (alphabetical order), filter or sort approved launches by area, category, launch date or exact phrase, or check submission availability. Other places are in search_pois.',
  annotations: READ_ONLY_ANNOTATIONS,
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    properties: {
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

export const larkOverviewTool = {
  name: 'query_lark_overview',
  title: 'Query Lark PMFdb Overview',
  description: 'Read the PMFdb overview document from Lark (Feishu) Docs through the agentic-gateway lark-doc connector. Returns the document id, character and line counts, and the first lines. Available only in local dev with MSME_GATEWAY_DIR set.',
  annotations: READ_ONLY_ANNOTATIONS,
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    properties: {},
  },
};

export const placeTools = Object.freeze(placeReads.map(tool => ({...tool, annotations: READ_ONLY_ANNOTATIONS})));

export function mcpTools(profile = 'all') {
  if (profile === 'directory') return [directoryTool, listingTool, journeysTool];
  if (profile === 'spatial') return [planningAreasTool];
  if (profile === 'places') return [...placeTools, journeysTool];
  if (profile === 'all') return [directoryTool, listingTool, journeysTool, planningAreasTool, larkOverviewTool, ...placeTools];
  throw new RangeError(`Unsupported MCP tool profile: ${profile}`);
}

export function mcpResources() {
  return [
    {
      uri: 'msme://edition/info',
      name: 'MSME Launch Edition Metadata',
      description: 'Edition day, digest, sources and licences, what each verification status means, listed categories and neighbourhoods, and read-only governance invariants.',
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
      description: 'Guided read-only workflow for discovering independent Singapore MSME openings and nearby places by date, neighbourhood, category, or walking proximity.',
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
  const {walks = [], distanceMeters = null, openStreetMapPointLink = null, planningAreas = null, network = null, privateNetwork = false, indexRouting = null, withheld = null, mapPlaces = null, larkOverview = null} = helpers;
  const launches = snapshot.listings.filter(isLaunch);
  const routes = ['@today', '#directory', '#category', '#listing', '#journeys', '#planning-areas', '#lark-overview', '/launch', ...Object.values(PLACE_ROUTES)];
  const manifest = {
    id: 'msme-launch/directory', owner: 'msme-launch', major: 1, revision, schemaDigest, routes,
    features: ['read-snapshot', 'planning-areas', 'listing-alternatives', 'walking-journeys', 'place-reads'], losses: [],
    operation: 'discover-launches', input: 'board date, directory filter, slug, or planning-area query',
    output: 'snapshot records, planning areas, or typed refusal', fidelity: 'snapshot', mode: 'read-only', locality: 'device',
  };
  const byId = new Map(snapshot.listings.map(r => [r.id, r]));

  const journeys = createJourneys({network, privateNetwork, indexRouting, listings: snapshot.listings, distanceMeters});
  const places = createPlaces({listings: snapshot.listings, stallStatus: snapshot.stallStatus, sources: snapshot.sources, day: snapshot.day,
    distanceMeters, planningAreas, openStreetMapPointLink, network, privateNetwork, withheld, mapPlaces});
  // A place of another kind is not a launch. Name the tool that reads it instead of calling it missing.
  const otherKind = async id => { const found = await places.find(id); return found ? {ok: false, reason: 'not-a-launch', kind: found.status.kind, use: 'get_poi'} : {ok: false, reason: 'listing-not-found'}; };

  const browseDirectory = (input = {}) => {
    const {since = '', sort = 'launch'} = input;
    if (!SORTS.has(sort)) return {ok: false, reason: 'invalid-sort'};
    if (since && (!validDay(since) || since > snapshot.day)) return {ok: false, reason: 'invalid-date'};
    const resolved = resolveSearchFilters(launches, input);
    return filterListings(sortListings(launches, sort), {...resolved, since});
  };

  const handlers = {
    '@today': (input = {}) => {
      const {day = snapshot.day, sort, since = ''} = input;
      if (!validDay(day)) return {ok: false, reason: 'invalid-date'};
      if (sort !== undefined) return {ok: false, reason: 'board-order-fixed'};
      if (since) return {ok: false, reason: 'board-date-fixed'};
      const ordered = board(launches, day);
      const hasFilter = Boolean(input.area || input.category || input.query || input.phrase);
      return hasFilter ? filterListings(ordered, resolveSearchFilters(launches, input)) : ordered;
    },
    '#directory': browseDirectory,
    '#category': browseDirectory,
    '#listing': async ({slug = '', radiusKm = 5} = {}) => {
      if (typeof slug !== 'string' || !SLUG_RE.test(slug) || slug.length > 96) return {ok: false, reason: 'invalid-slug'};
      if (typeof radiusKm !== 'number' || !Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 50) {
        return {ok: false, reason: 'invalid-radius'};
      }
      const listing = byId.get(slug);
      if (!listing || !isLaunch(listing)) return otherKind(slug);
      const outboundWalks = walks.filter(w => w.fromId === listing.id);
      const walkMetersByTarget = new Map(outboundWalks.map(w => [w.toId, w.meters]));
      const alternatives = listing.coords && distanceMeters
        ? nearbyAlternatives(launches, listing, radiusKm, distanceMeters).map(({r, km}) => ({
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
    '#journeys': async ({slug = '', categories, maxMinutes, avoidStairs, basis} = {}) => {
      if (typeof slug !== 'string' || !SLUG_RE.test(slug) || slug.length > 96) return {ok: false, reason: 'invalid-slug'};
      if (byId.has(slug)) return journeys.list({slug, categories, maxMinutes, avoidStairs, basis});
      const found = await places.find(slug);
      return !found ? {ok: false, reason: 'listing-not-found'} : found.status.kind === 'stall-registration'
        ? {ok: false, reason: 'use-the-centre', centreId: found.row.id} : {ok: false, reason: 'no-street-network'};
    },
    '#planning-areas': (input = {}) => queryPlanningAreas(planningAreas ?? {}, input),
    '#lark-overview': async () => {
      if (!larkOverview) return {ok: false, reason: 'lark-unavailable'};
      const result = await larkOverview();
      if (!result) return {ok: false, reason: 'lark-unavailable'};
      if (result.error) return {ok: false, reason: 'lark-error', message: result.error};
      return {ok: true, ...result};
    },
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
    /** Category and area names people can type, with the Malaysian states kept apart. */
    labels: async () => ({...places.labels(), states: await places.states()}),
    async callTool(name, args = {}) {
      if (!args || typeof args !== 'object' || Array.isArray(args)) return {ok: false, reason: 'invalid-arguments'};
      if (name === directoryTool.name || Object.hasOwn(editionRoutes, name)) {
        if (Object.hasOwn(args, 'edition')) return {ok: false, reason: 'edition-removed', message: EDITION_REMOVED};
        if (name === directoryTool.name) {
          const {route = args.day ? '@today' : '#directory', ...rest} = args;
          return {...decorateEditionEnvelope(await invoke(route, rest), snapshot), ...(launches.length ? {} : {hint: NO_LAUNCHES_HINT})};
        }
        return decorateEditionEnvelope(await invoke(editionRoutes[name], args), snapshot);
      }
      if (name === planningAreasTool.name) return invoke('#planning-areas', args);
      if (name === larkOverviewTool.name) return invoke('#lark-overview', args);
      return {ok: false, reason: 'unknown-tool'};
    },
    readResource(uri) {
      if (uri === 'msme://edition/info') {
        return decorateEditionEnvelope({
          name: 'msme-launch',
          version: SERVER_VERSION,
          day: snapshot.day,
          sources: snapshot.sources.map(({records, withheld, ...source}) => source),
          privateFiles: snapshot.privateFiles.map(({role, id, sourceDate}) => ({role, id, sourceDate, visibility: 'local'})),
          kinds: KINDS,
          verification: Object.fromEntries(Object.entries(VERIFICATION).map(([key, {note}]) => [key, note])),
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
        description: 'Discover approved Singapore MSME openings and nearby places using read-only snapshot and planning-area tools.',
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
              '5. Call search_pois for hawker centres and Malaysian map places. State each place\'s verification status, and never call one of them approved.',
              '6. Report only snapshot fields with zero popularity rankings or fabricated counts, and keep the licence and attribution of every source.',
            ].join('\n'),
          },
        }],
      };
    },
  };
}
