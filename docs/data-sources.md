# POI data sources and licences

Catalogue review date **20 December 2026**. The current reviewed inputs cover Singapore. Malaysia and the additional sources below are candidates for the two-country POI agent. See the [product requirements](../prd-tad-adr-mvp-gtm-msme-launch.md).

MSME Launch builds the public board from [curated launch records](../data/launches.json). The public snapshot applies the listing eligibility rules to those records. The [sample edition](../data/sample.json) uses fictional listings. Imported places, business registrations and transit data are for the [local venue review](../README.md#review-venues-locally). An open-data licence governs data reuse. Public listings require a separate curator decision and recorded consent.

## Current inputs

The four Singapore government datasets below use the [Singapore Open Data Licence v1.0](https://data.gov.sg/open-data-licence). Preserve the dataset name, publisher, access date and licence attribution when reusing a snapshot. Keep the source date distinct from the date the file was obtained.

| Source | Reviewed snapshot | Use and limits |
|---|---|---|
| [NEA Hawker Centres (GEOJSON)](https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view) | Data as of 16 December 2026, accessed 20 December. The [venue manifest](../data/venues/nea.json) pins the input SHA-256. | The importer retained 123 centres and excluded six under construction. This is hawker-centre coverage from NEA. The custom importer accepts other venue categories with a separately reviewed source. |
| [ACRA Information on Corporate Entities](https://data.gov.sg/collections/2/view) | Operator-prepared extract as of 15 December 2026, accessed 20 December. The [stall manifest](../data/venues/acra.json) pins the 621-row extract and its SHA-256. | The [address join](../src/venue-units.mjs) linked 580 registrations, withholding 18 incomplete or unsupported units and 23 competing registrations. A matched unit has its own directory record and links to its containing centre. Registration data establishes a registered address. Trading status, occupancy and roster completeness require separate verification. |
| [URA Master Plan 2019 Planning Area Boundary (No Sea)](https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view) | The pinned Geo pack labels its source December 2019 and records access on 3 December 2026. See the planning-area manifest at the [Geo revision pinned by MSME Launch](../owners.json). | The simplified pack supplies 55 indicative planning areas for map boundaries and venue area assignment. It serves both the public map and review edition. |
| [LTA MRT Station Exit](https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view) | Exit snapshot of 29 December 2026, accessed 31 December, through the [shared edition](../data/shared-data.json). Gateway's adapter checks the input SHA-256 and uses a reviewed service order from the LTA MRT/LRT map. The [transit importer](../scripts/transit.mjs) for local files still pins the adapter for the 20 December snapshot. | 624 exit records, with 4 withheld, produced 187 station groups and 217 segments across 12 service patterns. Of 123 centres, 122 have a stop within 1.5 km. Changi Village remains in the directory, with its three stall registrations linked to the centre. |

A custom venue source needs its own reviewed licence, manifest and SHA-256. The local GTFS Schedule importer accepts one Singapore agency and one service day from separately licensed files. Keep the feed publisher, licence, dates and a digest for each file in the operator manifest. GTFS defines the feed format. The feed publisher defines the reuse terms. The verified run used a fictional service day to exercise import, directed trips and missed departures.

The rail model averages matched exit coordinates and estimates rides, boarding and changes. Reach includes a final straight-line walk at 75 m/min, capped at 1,500 m. The venue's nearest-stop link reports that separate direct distance. Street crossings, station access and barriers can change real walking time. See [transit modes and assumptions](../README.md#reach-a-venue-by-transit).

## Map geometry and optional services

- Offline land geometry is from Natural Earth, in the public domain, distributed in [world-atlas 2.0.2](https://registry.npmjs.org/world-atlas/2.0.2). URA planning-area credit appears with the map and in the build's `NOTICE.txt`.
- The regular map offers optional [OpenFreeMap](https://openfreemap.org/) tiles. Attribute the tile service and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) in the online view. OpenStreetMap data uses the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/).
- When an edition includes saved OpenStreetMap-derived walking paths, it carries their attribution separately. The public branch's [walking-path input](../data/walks.json) is empty in this checkout. Local venue and transit review uses bundled geometry and direct-distance estimates.

- The local edition's **Social** tab reads public posts from [Bluesky](../README.md#see-public-posts-about-a-place) and Mastodon while a reader looks at them. Authors keep the rights to their posts. The posts are never saved, published, exported or added to a dataset, and each one links to its original.
- The local edition's [**Prospects** tab](../README.md#find-local-prospects) reads named businesses from the live OpenStreetMap record through the public Overpass service, under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/). Results stay in memory for an hour. Only a business someone saves is kept, as its ID, name, kind, address and position in a private file. Nothing joins the edition or a dataset. A missing item is a gap in the record, not a finding about the business.

## Street networks

The [sample street network](../data/sample-streets.json) is a fictional product fixture compiled from [invented streets](../test/fixtures/sample-streets.osm.json). It carries no map credit. No real street network is admitted for the live edition. The private venue review accepts a curator's compiled file through `--streets`, and its credit appears with the journeys. A real extract needs a reviewed source, source date, ODbL attribution and exclusion counts before use.

One real network is kept for review: [Chinatown, Singapore](../data/streets/sg-chinatown-walk.json), compiled from an OpenStreetMap extract dated 1 December 2026. It is a derived database under the [Open Database Licence](../data/streets/LICENCE.md), separate from the application code. The [manifest](../data/streets/sg-chinatown-walk.manifest.json) records its source, clip area, digests and exclusion counts. The routes have not been checked on foot. Show it in the local review with:

```sh
npm run dev -- --shared --streets=data/streets/sg-chinatown-walk.json
```

The live edition reads only `data/streets.json`, which does not exist. Keep the regional download, the clipped extract and any unreviewed network outside Git.

## Shared ownership and coverage

The reviewed Singapore hawker, stall and rail-model export is pinned from the private
`agentic-data` repository in [shared-data.json](../data/shared-data.json). The
local source manifests in `data/venues` remain inputs to the curator's import.
The public launch records remain product-owned and require consent. Sample listings
and their attributed walking paths remain fictional product fixtures. The live
walking-path input is empty in this checkout.

Singapore planning areas and Malaysian geography are owned by `agentic-geo` at
the revision in [owners.json](../owners.json). Malaysia includes 16 states and
territories, 160 districts and 600 DUN constituencies, with separate display
linework and navigation points. See the pinned owner's
[Malaysia geography notes](https://github.com/huijoohwee/agentic-geo/blob/86fcf02919d040f64efb741d40272cd161174d4d/docs/malaysia-administrative.md)
for DOSM attribution and limitations. These layers support boundary navigation.
They do not establish a Malaysian business or transit directory.

No reviewed Malaysian POI, price or transit extract is present in the product
checkout. The candidates below require a dated source, licence review and
reconciled import before admission to the shared dataset catalog.

## Candidate open datasets

Use publisher names and catalogue IDs below to locate source files. Catalogue descriptions establish what is available. Admission requires review of a dated local extract. None of these candidates has an approved POI edition.

| Scope and source | Licence and access | Potential use and limits |
|---|---|---|
| Singapore · LTA Bus Stop | Singapore Open Data Licence. GeoJSON from the [LTA dataset page](https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view). | Add stop identifiers and locations. Stop points alone yield neither route connectivity nor scheduled travel times. |
| Malaysia · KPDN and DOSM PriceCatcher **Premise Lookup** (`lookup_premise`) | CC BY 4.0. CSV or Parquet from Malaysia's Open Data Catalogue. | Start with a bounded Johor Bahru address list. Keep premise code, type, district and source date. The lookup lacks coordinates. Keep unmatched records in the list and place pins only after a reviewed location match. Coverage is limited to premises in the price-surveillance programme. |
| Malaysia · KPDN and DOSM PriceCatcher **Transactional Records** (`pricecatcher`) | CC BY 4.0. Dated bulk files from Malaysia's Open Data Catalogue. | Join a small dated extract to premise and item lookups. Retain observation date, MYR and the item unit. A sampled price gives no assurance of current stock or price. Unobserved shops and products remain unknown. |
| Malaysia · BAS.MY Johor Bahru (`mybas-johor`), plus KTMB and Prasarana for later areas | CC BY 4.0. ZIP files listed under **GTFS Static** in Malaysia's Official Open API documentation. | Evaluate Johor Bahru first. Pin the ZIP and verify the operator, service dates, stops, trips and calendar exceptions before enabling scheduled reach. The current importer and sample verification cover a Singapore service-day shape. Malaysian feeds require separate compatibility tests. Cross-border routing and live arrivals require additional evidence. |
| Singapore and Malaysia · OpenStreetMap regional extract | ODbL. Geofabrik's public **Malaysia, Singapore and Brunei** download offers OSM PBF. See [OSM attribution and licensing](https://www.openstreetmap.org/copyright). | Evaluate local walking links, entrances and tag-based POI leads. Clip to approved areas before processing for mobile use. Track OSM-derived data separately and review attribution and share-alike obligations before publishing a combined extract. Missing tags yield unknown accessibility. |
| Singapore and Malaysia · Overture Maps **Places** | Release-specific notices. The December 2026 Places guide lists CDLA Permissive 2.0, Apache 2.0 and CC0 inputs. | Evaluate a small country-and-area slice for categories beyond hawker centres, including repair services. Retain origin and notice per release. Verify coordinates, duplicates, closures and parent relationships locally. Review separate terms before using another theme. |
| Malaysia · DOSM **Population Table: Administrative Districts** (`population_district`) | CC BY 4.0. CSV or Parquet from Malaysia's Open Data Catalogue. | Use district-level totals as dated context where boundaries align. Population alone cannot establish neighbourhood demand, service shortages or investment prospects. |

## Public references and community evidence

- **Selling opportunities.** NEA **Tender Notices** in Singapore and Johor Bahru City Council **Sewaan Premis MBJB** in Malaysia offer leads for trading or rental. Verify the original dated notice, site, allowed activity, terms, expiry and application route. Treat these pages as references pending a field-level reuse decision. A general rental page establishes a process and may omit current vacancies.
- **Services, barriers and gaps.** Request dated operator confirmation for hours, available services and trading terms. For repair-service coverage or step-free access, record the survey boundaries, time window, checked sites, specific entrance or service, limitations and next check. Curators can use permissioned community submissions to correct these claims. Keep raw reports, personal details and unapproved material private.
- **Starting point for Malaysia.** Review the premise lookup for address coverage and MBJB notices for market opportunities in the chosen locality. Validate the transit feed separately. Keep areas and fields with insufficient evidence explicitly unknown. A public webpage, downloadable file or FOSS import tool does not by itself grant redistribution rights.

## Refresh and verify a snapshot

Retain the original public download or reviewed extract outside Git. Record the publisher and catalogue link, version, source and access dates, licence and attribution, geography, exact input digest and expiry or next check. Keep original IDs and country scope. Record joins, rejected rows, licence decisions and allowed fields in the review receipt. For a replacement, check coverage, retirements and field changes before updating the manifest or adapter pin. Re-import and reconcile the receipt with the output. Record exclusions and ambiguous matches along with successful links.

The [import command](../README.md#other-venue-sources-and-handoff) emits reviewed GeoJSON on stdout and the receipt on stderr. Use the receipt's output SHA-256 for a database import or other handoff. The venue export retains source credit and checked links. The separate stop export carries transit attribution and ordered service patterns. Keep local exports and review receipts outside Git. Publish only reviewed fields with their source, date, permission and coverage in the edition. Map, offline list and MCP queries read the same approved local edition. Download and refresh inputs separately from user queries.
