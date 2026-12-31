# MSME Launch

Discover independent Singapore openings on a dated board and on one local map with a searchable list beside it. Board order is alphabetical, with submission time and slug breaking ties. There is one edition. On your computer it holds approved launches, 123 reviewed Singapore hawker centres with their stall registrations, and Malaysian map places. The public site shows only approved, consented launches, and there are none yet.

| Use | Status |
|---|---|
| Public launch board, list and map | Approved Singapore launches with recorded consent. Nothing else is published. |
| Local map, chat and agent tools | Everything above plus reviewed Singapore hawker centres, stall registrations and unverified Malaysian map places. Stays on your computer. |
| Curator’s import | Checks a venue, stall or transit file and prepares it for Agentic Data. |
| Private deal review | Test the price of a small business, record evidence and see which conditions are still open. Runs on one computer. See [Review a deal](#review-a-deal-privately). |
| Local prospects | Find nearby businesses whose public map record has gaps, check them and prepare a call. Runs on one computer. See [Find local prospects](#find-local-prospects). |
| Singapore–Malaysia POI agent | Read-only tools find and compare places and show coverage gaps. Checking evidence for a purchase is still proposed. See the [product specification](prd-tad-adr-mvp-gtm-msme-launch.md). |

The [source ledger](docs/data-sources.md) records reviewed inputs, source licences and candidate datasets for both countries.

## Run locally

Use Node 22.22 or later and npm. Place the nine owner repositories named in `owners.json` alongside the primary product checkout, or set `MSME_OWNER_ROOT` to their parent. Each clone must contain its pinned Git object. The build extracts the selected bytes with `git show` and leaves owner checkouts untouched. The lifecycle harness and all third-party tools are pinned in the npm lock.

```sh
npm ci
npm run dev
```

Open the printed loopback URL on port 4179, then the printed `/#map` link. Dev serves the one local edition from the commits pinned in `data/shared-data.json` and `owners.json`. It needs the private Agentic Data repository beside this one ([setup](#shared-places)) and stops with the reason when that is missing. Each run builds the current checkout and prints its Git revision, edition day and digest. On port 4179 it then removes older previews that no running dev server serves. Settings are shared by this checkout and its worktrees under the primary checkout’s ignored `.cache/msme-dev.json`.

Add a private street network once, then run `npm run dev` without arguments. The map, chat and agent tools all read the same saved setting.

```sh
npm run dev -- --configure --streets=/private/streets.json
```

This is the only local setting. `npm run dev -- --configure --shared` clears it. A custom venue file is refused, because chat and the agent tools could not match that map. [Import it](#other-venue-sources-and-handoff) into Agentic Data instead. After canonical sync, END verifies the configured edition through `npm run dev` and requires its port to be free for the check. `npm run preview` serves the public output on port 4188.

`npm run build` generates the public static site under `dist/live`. It keeps approved launches and drops every other record before bundling, so it needs no access to Agentic Data. The fictional businesses load only in automated tests and the scripted chat demo. The date boundary is midnight in Asia/Singapore. Rebuild each day and following an approved source change. Offline devices retain the last successfully installed edition and its date. The map loads on first use. A cold offline map falls back to the list. Credits are included in each build.

## Review venues locally

See [Data sources and licences](docs/data-sources.md) for snapshot dates, attribution and coverage.

The site has one layout for every output: a toolbar, a map and a panel with the **Listings**, **Shortlist** and **Info** tabs. **Board** shows one day’s launches in the same panel. On a phone the map fills the screen and the panel opens over it. Older `#directory` links open the list on the map with the same filters.

The local edition reads its places from [Agentic Data](#shared-places). The curator’s import checks a new file before it goes there. It accepts any venue category within the supported Singapore planning areas. Use an independently licensed, field-reviewed GeoJSON file kept outside Git. The default profile matches one exact [NEA Hawker Centres download](https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view) under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). See [the reviewed digest and dates](data/venues/nea.json). A newer download fails the digest check until the curator checks its licence, schema, status values and dates and updates that manifest.

The import never writes to the launch records, board, deployment directories or agent tools.

### Link individual stall registrations to centres

In the local edition, search stalls by registered name or unit number. Open a match to see its registered address, follow the centre link to browse other registrations, or locate the centre on the map. The December 2026 review linked 580 registrations to 113 of 123 centres. All 123 centres remain browseable. Each linked stall has a `#listing/stall-<postal>-<level>-<unit>` address within the edition. The address identifies the site. A future edition may show a different name there. Only centres have coordinates.

```sh
npm run --silent import:venues -- /private/centres.geojson --stalls=/private/acra.json > /private/linked.geojson
npm run check:browser -- /private/centres.geojson --stalls=/private/acra.json
```

The import links the two files. The browser check then follows every link in a temporary local edition.

The [stall manifest](data/venues/acra.json) binds the row count, source date, access date and exact digest to a local JSON array under 500,000 bytes. Source the records independently from [ACRA Information on Corporate Entities](https://data.gov.sg/collections/2/view) under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). Check all 27 files. Select primary SSIC `56140` and statuses `Live`, `Live Company`, `Registered` or `LIVE` at retained centre postcodes. Keep only `entity_name`, `entity_status_description`, `level_no`, `unit_no`, `block`, `street_name`, `postal_code` and `primary_ssic_code` as strings. Preserve leading zeros. Review dates, licence, field selection, count and digest before updating the manifest. The browser and build make no requests for registry data.

The [join](src/venue-units.mjs) requires a six-digit postcode and matching block and street. It folds case and whitespace and expands AVE to AVENUE. It withholds incomplete units and every competing registration for a normalized floor and unit. The receipt accounts for all rejected rows. A registration is evidence of a registered address only. Actual trading, current occupancy, hours and roster completeness remain unverified.

### Other venue sources and handoff

For another source, pass a second argument naming a reviewed JSON manifest under 4,096 bytes. Supply `profile` set to `directory`, a named `source`, `licence`, ISO dates `asOf` and `accessedOn`, and `inputSha256` for the original file. Use UTF-8 GeoJSON under 500,000 bytes. Each Feature must have a unique lowercase hyphenated slug in `id`, a two-dimensional Singapore Point in longitude/latitude order, and text properties `name`, `category` and `summary`. Keep personal details out of these fields. Map areas come from the pinned Geo boundaries. Other properties, including any approval claim, are discarded.

To prepare an offline handoff, use a fresh private filename. The receipt goes to standard error and the exact reviewed bytes go to standard output. The same optional second argument selects a custom source.

```sh
npm run --silent import:venues -- /private/centres.geojson > /private/review.geojson
```

The optional `agentic-database` operator command `npm run import:directory -- /private/review.geojson <outputSha256> /private/new.sqlite` accepts this export. Verify the receipt before use. Publication still requires a separate curator decision and per-listing consent. The dataset licence cannot supply either.

### Reach a venue by transit

The local edition carries a reviewed Singapore rail model. The curator’s import links venues to that model or to one service day.
The local edition and the import read six exact content pins from the owner checkouts in [the importer](scripts/transit.mjs).
Set `MSME_TRANSIT_OWNERS` to the directory containing the matching Geo, Gateway, Sheets and Design System
checkouts if they are outside the usual sibling paths. A missing or changed module stops them.
No feed, transit service or private path is required to build the public board.

```sh
npm run --silent import:venues -- /private/centres.geojson --stalls=/private/acra.json --rail=/private/exits.geojson > /private/linked-transit.geojson
npm run --silent import:venues -- /private/centres.geojson --rail=/private/exits.geojson --stops > /private/stops.geojson
npm run --silent import:venues -- /private/venues.geojson /private/manifest.json --gtfs=/private/feed/manifest.json > /private/linked-day.geojson
npm run check:transit
```

From the list or the map, open **Travel time**, select **Show only reachable venues**, then search by station name or code, select a stop or move the origin on the map. Change the time limit from 15 to 90 minutes. For example, open `#map?from=EW1&minutes=30`.
The existing search and filters narrow the reachable venues and linked registrations. A stall uses its venue’s position. Back restores the filters. A link from a venue starts at its nearest stop and excludes the initial walk. Older `#transit` links open the same map.
The map and list work offline once the local service worker finishes installing.

- **Rail estimates.** Use the [LTA station exit file](https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view)
  accessed on 20 December 2026 under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence).
  Gateway checks the exact file and uses a reviewed station sequence. The model allows travel both ways.
  Allow four minutes to board, six per change and 35 seconds per stop. Ride speeds are 11 m/s on MRT and 7 m/s on LRT.
  Final walking uses 75 m/min in a straight line up to 1,500 m. Water, entrances and street barriers can invalidate an estimate.
- **GTFS Schedule subset.** In a separate folder place the unzipped UTF-8 tables `agency`, `routes`, `stops`, `trips`,
  `stop_times` and `calendar` or `calendar_dates` (or both) as `.txt` files totalling under 500,000 bytes.
  Supply a JSON manifest under 4,096 bytes with reviewed `source`, `licence`, ISO dates `asOf`, `accessedOn`,
  `serviceDate` as YYYYMMDD and `tables` mapping each basename without extension to its lowercase SHA-256.
  Select a departure in Singapore time on that day. Rides follow the supplied times and direction with three minutes
  to change at the same stop. Use one agency, flat stops, exact calls, simple pickup and drop-off rules and scheduled service.
  Live, frequency, flex, cross-stop transfer, fare and accessibility data are outside this importer.
- **Exports.** The default handoff adds the network and a nullable nearest-stop link per venue. Use the receipt digest
  to import it into a new private database. The separate `--stops` output carries stop points, source credit and
  ordered routes in `transit-stops/v1`, written by Agentic Geo. Graph resolves route segments. Commerce searches direct distances for up to
  250 stops in a 64 KiB file. Neither output includes the raw timetable. Keep all local data outside Git.
- **Replay.** With the linked rail review open, run `node test/transit-browser.mjs http://127.0.0.1:4179` using
  the actual loopback port. The default `check:transit` uses a fictional local service day and private test venues.

## Review a deal privately

```sh
npm run dev
npm run dev -- --dossier=/absolute/private/deal.json
```

Open **Listings** and choose the **Deal** tab. Your deal is kept in [the private folder](#where-private-records-are-kept) from the first save. **Open the fictional example** shows a kiosk beside it and never changes your deal. The second command opens another file, which must be outside this repository. `--configure` does not remember it. Nothing is sent anywhere. The public site has no Deal tab, and the chat and the agent tools at `/mcp` cannot read the deal.

- **Inputs.** Enter the price, sales channels, fixed costs, later rent increases, the term left and quotes for the alternatives. **Try without saving** shows the figures before and after. Saving adds a revision.
- **Footfall.** A channel’s sales can be entered directly, or estimated from people a day and the share who buy. The tab shows the footfall or conversion that break-even needs. An estimate never releases the supported ceiling.
- **Evidence.** Record who said or issued something, when, and whether you confirmed it with them. A record can replace an earlier one, which stays visible. An observation can hold a count of people and how many bought.
- **Decision.** Go, hold or no-go follows your own conditions. The supported ceiling is withheld until sales, premises and account rights are settled. It is not a valuation, or legal, financial or investment advice.
- **Brief.** The preview shows the whole file you download. Notes are left out unless you chose to share them.

To let an MCP host read the same deal, use `npm run --silent deal-review -- --mcp --dossier=/absolute/private/deal.json`. It offers `model_business_economics`, `review_business_evidence`, `compare_acquisition_options` and `assess_business_deal`, all read-only. The host's provider may receive what these reads return, including the deal's name and figures. Private notes are withheld. Money is in cents and rates are in basis points.

The file is readable only by your user account and is not encrypted. It keeps the last twenty revisions, so earlier inputs remain in it until then. `npm run check:deal-review` checks the form in a browser.

### Where private records are kept

`npm run dev` keeps chat records, your deal and your prospects in `~/.agentic/private/msme-launch/`, in `chat-log/`, `deals/deal.json` and `prospects/prospects.json`. Only your user account can read the folder. It is outside every repository and is not encrypted. `agentic-database` owns the folder and the file handling.

- A linked worktree previews unfinished code, so it keeps nothing and says so when it starts.
- `npm run dev -- --unsaved` keeps nothing for that run. `MSME_PRIVATE_ROOT=/absolute/folder` moves the whole folder.
- One process can use the chat records at a time. A second one starts without them and gives the reason in the Chat tab.
- A deal or prospects file that cannot be read is never replaced. Its tab gives the reason.

## See public posts about a place

Run `npm run dev`, open **Listings** and choose the **Social** tab. It opens on public food posts from Singapore or Malaysia over the last 30 days, as a grid of pictures with the most reactions first. Open a listing and choose **Social posts** to search for that place over the past year. Select a picture to read the post, then open it on its own site. Posts with a video play a silent preview in place while they are in view. **Pause previews** stops them all, and they start paused when your system asks for less motion.

- **Sources.** Bluesky's public post search and Mastodon's public hashtags. Neither needs an account, a key or a fee. TikTok, Instagram, YouTube and Reddit do, so the tab only links to a search there.
- **Numbers.** Each badge adds likes, reposts and replies. Neither network reports views. Posts that stand out are in colour. The line above the grid gives the number they reached.
- **What leaves this computer.** The local server sends the words and hashtags listed under the grid, and each network sees this computer's address. Opening the tab sends fixed words about food. A place's name is sent only when you choose that place. Stall registrations are never searched, because a registered name can be a person's name.
- **Previews.** A clip plays through the local server. A Bluesky clip shows its first 12 seconds at the smallest size. A Mastodon clip loops in full. Most food posts are photos or links, so a search may have no clip. A browser that cannot play a clip shows its picture.
- **What stays.** Results, pictures and clip addresses are held in memory until `npm run dev` stops. The browser contacts no outside host. The public site has no Social tab, and the agent tools cannot read these posts.
- **Limits.** A post can match a name and be about another place, and the tab says so when nothing in it names the area. Reactions are not footfall or sales, and few posts does not mean few customers. Do not use them as evidence in a deal review.

`npm run check:social` checks the tab in a browser with made-up posts. The grid, its tiles and the previews come from `agentic-design-system`, and `npm run check` refuses a stylesheet here that changes them. The search itself lives in `agentic-gateway` as `connectors/social-posts`. Set `MSME_GATEWAY_DIR=/absolute/checkout` to try a gateway change before its commit is pinned.

## Find local prospects

Run `npm run dev`, open **Listings** and choose the **Prospects** tab. Pick a kind of business and a place: the middle of the map, the place you have open, or a Singapore planning area. It works wherever OpenStreetMap has businesses, including Malaysia.

- **Search.** The list shows businesses whose public OpenStreetMap record lacks a website, phone number, opening hours, address, order link or social page. Records updated in the last three years come first, then the most gaps, then the nearest. Known chains are left out unless you include them. A small chain that is not marked as one can still appear.
- **Score.** Each item has fixed points in [`src/prospects.mjs`](src/prospects.mjs). The score is the share held among the items that could be answered. Photos, reviews and owner replies are not on the record, so they count only after you check them.
- **Gaps are questions.** A gap means the record lacks the item. The business may have it. It becomes a confirmed gap only when you answer it under **What you checked**.
- **Neighbours.** Each gap shows how many of the ten nearest businesses of the same kind list that item.
- **Who is closest.** A grid of 25 points across one kilometre shows how many businesses of the same kind are closer in a straight line. It is not a search ranking. No free source gives search positions, ratings or reviews, so the tab does not show them.
- **Follow up.** **Save** keeps a stage, a private note and your answers in [the private folder](#where-private-records-are-kept). **Download the brief** makes one page for the call, without your note or stage. Nothing here contacts a business. Check the rules on marketing calls and messages first.
- **What leaves this computer.** The local server sends the place, rounded to about 100 metres, the distance and the kind of business to the public Overpass search service. Opening a business sends its map ID and position. The service sees this computer's address. The browser contacts no outside host, and the public site has no Prospects tab.

To let an MCP host search, use `npm run --silent prospects -- --mcp`. It offers `find_prospects`, `audit_prospect` and `map_prospect_reach`, all read-only. They cannot read your list. The tools at `/mcp` do not include them.

`npm run check:prospects` checks the tab in a browser with made-up businesses. The search lives in `agentic-gateway` as `connectors/osm-businesses`. Results carry [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and the ODbL. Review its share-alike terms before publishing a list.

## Publish a concierge listing

1. A founder can open **Prepare a launch brief**, choose a free launch or an Opening Pack, and download the details for their curator. The brief is prepared on the device. The operator receives it through an agreed private channel.
2. Retain permission privately and place an opaque `consentRef` in the launch row. Choose a permanent slug, start with `status: "pending"`, and supply the opening and scheduled dates, UTC submission timestamp and longitude/latitude or `null`. The operator reviews eligibility and source material before setting `approved`. Older inputs may contain a vote value. Add missing permission references before publication.
3. Run `npm run curate` to inspect the Base Kanban queue, area × category table, calendar and withheld fields. An example schedule is `npm run curate -- 2026-12`. A rejected record stays private. Use the ledger to record the reason and obtain the founder's feedback text.
4. Optional `founderNote` and `openingOffer` each accept `{text, consentRef}`. The review destination accepts `review: {url, consentRef}`. Each entry in `social` takes the same URL shape. Set `withdrawn: true` on a field or listing to suppress it at the next build. See the fictional [sample records](test/fixtures/sample.json) used in tests.
5. Set `MSME_APPROVED_SOCIAL_HOSTS` to the operator-approved comma-separated exact hostnames when building or querying the live edition. Its default is empty. Review links require a valid HTTPS destination and permission. Only a visitor clicking a link opens the destination. The QR image is generated locally during the build. The sample uses reserved example domains.
6. Rebuild after each change and at Singapore midnight. Open `#board/YYYY-MM-DD` for a dated archive, `#listing/SLUG` for a permanent listing and `#map` for the map and its list. A saved edition updates when the device reconnects and installs a complete snapshot.

## Private concierge ledger

Use `npm run concierge -- COMMAND < event.json` from the product checkout. The CLI uses Node’s built-in SQLite and keeps the ledger in the operator’s private user directory, outside the static site. Use `MSME_LEDGER=/absolute/private/path/concierge.sqlite` for a dedicated ledger. Back it up privately, including all records of receipts and refunds. Keep contact details, founder conversations, evidence files and sensitive payment data in the operator's existing private records. Only enter opaque references in events.

Each write needs a unique `event` ID and a UTC `at` timestamp in the form `2026-12-03T09:00:00Z`. Replay the same event after an interrupted command. The ledger commits the event and state change in one transaction. A changed payload reusing an event ID is rejected.

| Command | Additional event fields | Result |
|---|---|---|
| `open` | `pack`, `business` (slug), `consentRef`, agreed `amountMinor` and three-letter `currency` | Record complete intake. The 48-hour due time starts at `at`. |
| `confirm-payment` | `pack`, `receipt`, `verifiedBy`, matching `amountMinor` and `currency` | Use only after a human independently checks the payment. Opens one fulfilment task. Each receipt belongs to one pack. |
| `deliver` | `pack`, `materialsRef` | Record delivery of the opening page, listing, review link/QR and roundup tip. The ledger reports whether delivery was late. |
| `refund` | `pack`, `refundRef`, matching `amountMinor` and `currency` | Record a verified full refund, retain payment and delivery history, and stop outstanding fulfilment. |
| `reject` | `business`, `reason` | Record a private explanation after marking the launch rejected in the moderation source. |
| `observe` | `business`, `kind` (`page-view` or `link-open`) | Record an observation from the approved private measurement process. No public telemetry runs. |

Inspect a pack with `npm run concierge -- status PACK`. Use `feedback SLUG` to prepare private rejection feedback. After the seven-day window from launch midnight in Singapore, `recap SLUG` returns that founder’s recorded events for private delivery. Missing observations mean missing measurement. They do not establish traffic or demand.

## Agent and owner interfaces

### Current MCP server, WebMCP, and CLI (`v0.3.0`)

These tools read the one local edition, the same records as the map on port 4179. Every answer names the edition day, its digest and the Agentic Data commit. The public site offers the same tools over approved launches only. The `places` profile offers `search_pois`, `get_poi`, `compare_pois`, `inspect_coverage` and `list_listing_journeys`. The [place chat rehearsal](#rehearse-the-place-chat) uses the same reads. See the [POI agent contract](prd-tad-adr-mvp-gtm-msme-launch.md#agent-and-mcp-contract-v1).

`msme-launch` exposes the same read-only snapshot projection and bundled Singapore planning-area index across four local interfaces, negotiating MCP `2026-07-28` (`_meta` / `server/discover` and `initialize`), `2025-11-25`, and `2024-11-05` locally without a paid service or API key.

- **MCP `stdio` (default):** `node scripts/mcp.mjs [--profile all|directory|spatial|places]` (or `npm run mcp`).
- **Loopback stateless Streamable HTTP:** `npm run dev` serves it at `http://127.0.0.1:4179/mcp`, beside the map. The panel's **Tools** tab shows the address and every tool, and can run each one. To run it alone or with one profile, choose a port: `node scripts/mcp.mjs --http --port NUMBER [--profile all|directory|spatial|places]`. Serves `POST /mcp` (JSON-RPC 2.0 requests and `1..16` batches, `202` on notifications, `<= 256 KiB` wire cap returning `413` above limit), `OPTIONS /mcp` (`204`), `405` (`Allow: POST, OPTIONS`) on `GET` and `DELETE /mcp`, and, when run alone, `GET /healthz` (`200` JSON metadata), guarded by loopback `Origin`/`Host` DNS-rebinding checks (`403`) and strict security headers (`Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`). Hosted Cloudflare Pages remains pure static files with zero server endpoints.
- **Browser WebMCP (`web/tools.mjs`):** Lazy-loaded only when `document.modelContext` or `navigator.modelContext` exposes `registerTool`, adding zero initial-load bytes to `dist/`.
- **CLI (`scripts/query.mjs`):** `npm run query` discovers routes; pass `@today`, `#directory`, `#category`, `#listing`, `#journeys`, `#planning-areas`, `#places`, `#place`, `#compare`, `#coverage`, or `/launch` with `--area`, `--category`, `--since`, `--query`, `--phrase`, `--sort`, `--slug`, `--radius`, `--minutes`, `--stairs=avoid`, `--basis`, `--region`, `--id`, `--ids=one,two`, `--limit`, or `--point=lng,lat`.

There is no edition to choose. `--live`, `--sample`, `--edition`, `MSME_EDITION` and the `edition` input were removed in 0.3.0 and are refused with the reason. `--venues` and `preview:venues` are gone too, and `--stalls`, `--rail` and `--gtfs` work only in `npm run import:venues`. Remove them from any saved host configuration. While `data/launches.json` is empty, launch answers are empty too and point to `search_pois`.

#### Read-only tools

Every tool declares `annotations: {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false}` and returns both serialized JSON `content` and `structuredContent` through `agentic-gateway` `createResolver`:

| Tool | Profiles | Inputs and invariants |
|---|---|---|
| `query_launch_directory` | `all`, `directory` | Launches only. Optional `route` (`@today`, `#directory`, `#category`, `/launch`), `day`, `area`, `category`, `since`, `query`, `phrase`, and `sort` (`launch`, `opened`, `name`). `@today` preserves strict alphabetical board order (`name`, `submitted`, `slug`) and rejects `sort`; `#directory` resolves exact published category/area phrases deterministically (`src/phrase.mjs`) with zero model calls and zero public counts or ranks. `/launch` returns `{ok: false, reason: "concierge-only"}`. |
| `get_launch_listing` | `all`, `directory` | Launches only. Required `slug` and optional `radiusKm` (`0 < radiusKm <= 50`, default `5`). Another kind of place returns `not-a-launch` and names `get_poi`. Returns approved public fields, consented `founderNote`/`openingOffer`/`reviewUrl`/`socialUrls`, `openStreetMapUrl`, up to five nearest same-category `alternatives` (`agentic-geo` `sphericalDistanceMeters`), and validated OSRM pedestrian `walks` with ODbL attribution. |
| `list_listing_journeys` | `all`, `directory`, `places` | Required `slug` and optional `categories`, `maxMinutes` (`0 < maxMinutes <= 60`, default `15`), `avoidStairs` and `basis` (`street-network` default, or `straight-line`). Returns walking seconds and metres with the basis, coverage, omitted places, network ID, source date and attribution. An edition without a street network returns labelled straight-line estimates. A private street file is marked private. Malaysian map places have no street network. |
| `list_planning_areas` | `all`, `spatial` | Optional `region`, `query`, `area`, `point` (`[lng, lat]` WGS84), and `nearestLimit` (`1..10`, default `3`). Queries the 55 URA Master Plan 2019 planning areas with active polygon containment and nearest-area lookup via `agentic-geo` `./boundaries` (`createSgPlanningAreaIndex`, e.g. `[103.832, 1.284] -> Bukit Merah`), preserving Singapore Open Data Licence attribution and the indicative-boundary caveat. |

The four place reads below live in `src/places.mjs`. Every place carries its kind, source, date, licence and verification status, and every answer names the regions it read.

| Tool | Profiles | Inputs and result |
|---|---|---|
| `search_pois` | `all`, `places` | Optional `category`, `area`, `phrase`, `point` (`[lng, lat]`) and `limit` (`1..10`). With a point, lists the nearest places by straight line and names the planning area. `area` accepts a published label or a planning area. States how many matching places have no location. `area` also accepts a Malaysian state. Malaysian map places are read by state or by a point there, so an answer without either says they were not searched. There, `category` also accepts a place group from Agentic Gateway by ID or name, such as `food-court`. A full tag, such as `shop:bakery`, stays exact. A centre matched by a stall name lists that stall. |
| `get_poi` | `all`, `places` | Required `id` of a launch, centre, stall registration or Malaysian map place. Returns each field with its source and date, and names the missing ones. |
| `compare_pois` | `all`, `places` | Required `ids`, two to four. Returns the same fields side by side with no score or ranking. |
| `inspect_coverage` | `all`, `places` | Optional `area` or Malaysian state. Returns each kind of record with its source, licence and counts, then categories, record dates and known gaps. A Malaysian state also lists its place groups with counts. `withheld` is a count on a local host and `null` in the browser or for one area. |

#### Rehearse the place chat

Run `npm run dev`, open **Listings** and choose the **Chat** tab. It shows a WhatsApp-style chat, with the curator queue, turns and outgoing requests under **Curator and records**. It reads the one local edition, and its map links open the place on the map beside it. The public site has no Chat tab. Replies are recorded on this computer and nothing is sent to WhatsApp or any other service. `npm run place-chat -- --script` plays the demo on fictional places in the terminal and checks each answer against the place reads.

The [Agentic Gateway](https://github.com/huijoohwee/agentic-gateway) message channel verifies each signed message, answers it once and enforces the reply window, opt-out, handoff and monthly allowance. `src/place-agent.mjs` supplies the wording and facts, without a model. Records last until the command stops, unless they are kept.

`npm run dev` keeps them in [the private folder](#where-private-records-are-kept). To use another folder outside any repository, add `--store=/absolute/private/folder`. After a restart, handoffs, stops, open questions, saved field notes and the monthly count carry on. The chat itself starts empty, because message text is deleted once answered. Questions for the curator are deleted after eight days; field notes stay. One process can use a folder at a time. `messages.sqlite` holds the records and `rehearsal.json` the key that matches them to senders, so keep both or delete both. To back up, stop the command first and copy the folder. A copy keeps messages that the original later deletes.

Connecting a real number needs separate approval.

#### Resources, prompt, skill, and manifests

- **Resources:** `msme://edition/info` (edition day, digest, sources and licences, what each verification status means, categories/areas, routes, and `publicCounts: false` governance invariants) and `msme://planning-areas` (all 55 URA planning areas, 5 regions, and licence metadata).
- **Prompt:** `discover_openings` (optional `area`, `category`, `day`) guiding read-only discovery with attribution and non-ranking guardrails.
- **Portable skill & host manifests (outside `dist/`):** [SKILL.md](skills/msme-launch/SKILL.md), [server.json](server.json) (loopback `streamable-http`; no package is published), [.mcp.json](.mcp.json) (`stdio` from this checkout), [plugins/msme-launch/plugin.json](plugins/msme-launch/plugin.json) ([mcp_config.json](plugins/msme-launch/mcp_config.json)), [.claude-plugin/plugin.json](.claude-plugin/plugin.json), and [.cursor-plugin/plugin.json](.cursor-plugin/plugin.json).

### Walking journeys along streets

Select a business on the map and open **Nearby on foot**. It lists walking times along mapped streets, draws the chosen route and shows streets within 5, 10 or 15 minutes. The routing module and street network load only when that section opens, then work offline. Times are planning estimates.

The tests use [fictional streets](data/sample-streets.json). No reviewed street network is published. After reviewing the source and rights of an OpenStreetMap JSON extract, a curator compiles one locality under 500,000 bytes:

```sh
node scripts/streets.mjs extract.osm.json data/streets.json network-id YYYY-MM-DD
```

The command makes no request and prints exclusion counts for review.

The local edition shows street journeys when it is given a compiled network. Keep that file outside Git. The Info panel and agent answers mark it as private to this computer. Without it, times are straight-line estimates:

```sh
npm run dev -- --streets=/private/streets.json
```

Add `--configure` to make it the local default.

Street journeys, reachable streets, saved walks and Travel reach draw on the offline, 2D Modern and 3D Modern maps. The modern maps load tiles from an outside host. `npm run dev` and the public site allow this when a reader selects one.

### Shared owner boundaries

- `npm run offer:assess -- path/to/private-draft.json` runs `agentic-commerce-os`'s read-only offer setup assessment on a local draft. Payment, checkout activation and featuring require separate evidence. Live external public-API connectors belong in `agentic-gateway`, never in the static `msme-launch` bundle.
- The map uses the exact FOSS MapLibre version from Graph's pinned manifest, Geo longitude bounds and local Natural Earth geometry distributed by world-atlas. Graph's source licence registry classifies its application code as private. The board, list, map and details share one toolbar, map panel and floating panel from the pinned design system. Map data, labels and styles ship locally. The map also includes simplified URA planning-area boundaries (55 areas, plan year 2019). These are indicative boundaries. [Dataset](https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view) · [Singapore Open Data Licence](https://data.gov.sg/open-data-licence).

## Verification and release

```sh
npm run check
npm run check:browser
npm run check:edition
```

`npm run check:edition` asks twelve questions of the map, list, chat, MCP and command line and expects the same places, order and digest. It needs Agentic Data. A computer without it, such as the hosted runner, prints “not checked”, which is not a pass. `npm run check` first runs the [variant guard](scripts/check-variants.mjs). It fails when a removed switch returns, fictional places load outside the tests and the scripted chat demo, a place dataset or a second dataset reader appears here, the page asks which edition it shows, or a pin is missing from its owner’s main branch. An owner whose main branch is not on the computer is printed as not checked. The command then runs domain, concierge, phrase, daily-rebuild, MCP route-parity, skill/manifest budget, Streamable HTTP, static build, and live MCP `stdio` SDK checks. The browser check needs locally installed Chrome or a Chromium executable selected with `CHROME_PATH`; it exercises fresh `360 px` and `1280 px` contexts, enforced CSP, service-worker offline updates, SVG WebGL fallback, and all four WebMCP tools. `npm run check:journeys` covers street journeys on phone, desktop, dark and SVG fallback views. The build enforces a 200,000-byte gzip initial-load ceiling and a 500,000-byte maximum for each map or application asset. On GitHub, `main` skips the browser check when its content is exactly what the merged pull request already tested.

[Daily rebuild and publish](docs/daily-rebuild.md) keeps the board day current. · [Implementation evidence and release gates](docs/handoff.md) · [Product brief](prd-tad-adr-mvp-gtm-msme-launch.md)

### Shared places

The private [Agentic Data](https://github.com/huijoohwee/agentic-data) repository owns the reviewed Singapore directory, the Malaysian map places and their attribution. Clone it beside this checkout, or set `MSME_DATA_ROOT` to its local path. The exact commit and manifest digests are pinned in `data/shared-data.json`.

`npm run dev` opens these places. The build reads the pinned local Git objects and makes no GitHub requests. The public board continues to use its separately curated launch records.
