# MSME Launch

Discover independent Singapore openings on a dated board, in a searchable directory or on a local map. Board order is alphabetical, with submission time and slug breaking ties. The public edition contains approved, consented listings. Six fictional examples are available in the sample edition. The live records start empty.

## Run locally

Use Node 22.22 or later and npm. Place the seven owner repositories named in `owners.json` alongside the primary product checkout, or set `MSME_OWNER_ROOT` to their parent. Each clone must contain its pinned Git object. The build extracts the selected bytes with `git show` and leaves owner checkouts untouched. The lifecycle harness and all third-party tools are pinned in the npm lock.

```sh
npm ci
npm run dev
```

Open the printed loopback URL. Dev serves the sample edition with report-only CSP. To inspect the real source and enforced CSP, stop Dev and run `npm run preview`. Both default to port 4179. For a second simultaneous server, set a different `PORT`.

`npm run build` generates the real static site under `dist/live`. `npm run build -- --sample` writes separately to `dist/sample`. The date boundary is midnight in Asia/Singapore. Rebuild each day and following an approved source change. Offline devices retain the last successfully installed edition and its date. The map loads on first use. A cold offline map falls back to the list. Credits are included in each build.

## Publish a concierge listing

1. A founder can open **Prepare a launch brief**, choose a free launch or an Opening Pack, and download the details for their curator. The brief is prepared on the device. The operator receives it through an agreed private channel.
2. Retain permission privately and place an opaque `consentRef` in the launch row. Choose a permanent slug, start with `status: "pending"`, and supply the opening and scheduled dates, UTC submission timestamp and longitude/latitude or `null`. The operator reviews eligibility and source material before setting `approved`. Older inputs may contain a vote value. Add missing permission references before publication.
3. Run `npm run curate` to inspect the Base Kanban queue, area × category table, calendar and withheld fields. An example schedule is `npm run curate -- 2026-12`. A rejected record stays private. Use the ledger to record the reason and obtain the founder's feedback text.
4. Optional `founderNote` and `openingOffer` each accept `{text, consentRef}`. The review destination accepts `review: {url, consentRef}`. Each entry in `social` takes the same URL shape. Set `withdrawn: true` on a field or listing to suppress it at the next build. See [sample records](data/sample.json).
5. Set `MSME_APPROVED_SOCIAL_HOSTS` to the operator-approved comma-separated exact hostnames when building or querying the live edition. Its default is empty. Review links require a valid HTTPS destination and permission. Only a visitor clicking a link opens the destination. The QR image is generated locally during the build. The sample uses reserved example domains.
6. Rebuild after each change and at Singapore midnight. Open `#board/YYYY-MM-DD` for a dated archive, `#listing/SLUG` for a permanent listing and `#map` for the synchronized directory map. A saved edition updates when the device reconnects and installs a complete snapshot.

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

### MCP server, WebMCP, and CLI (`v0.2.0`)

`msme-launch` exposes the same read-only snapshot projection and bundled Singapore planning-area index across four local interfaces, negotiating MCP `2026-07-28` (`_meta` / `server/discover` and `initialize`), `2025-11-25`, and `2024-11-05` at `$0` cost with zero runtime npm dependencies:

- **MCP `stdio` (default):** `node scripts/mcp.mjs [--live|--sample|--edition=live|sample] [--profile all|directory|spatial]` (or `npm run mcp`), honouring `MSME_EDITION=live|sample` when CLI edition flags are omitted.
- **Loopback stateless Streamable HTTP:** `node scripts/mcp.mjs --http --host 127.0.0.1 --port 4180 [--live|--sample|--edition=live|sample] [--profile all|directory|spatial]`. Serves `POST /mcp` (JSON-RPC 2.0 requests and `1..16` batches, `202` on notifications, `<= 256 KiB` wire cap returning `413` above limit), `OPTIONS /mcp` (`204`), `405` (`Allow: POST, OPTIONS`) on `GET` and `DELETE /mcp`, and `GET /healthz` (`200` JSON metadata), guarded by loopback `Origin`/`Host` DNS-rebinding checks (`403`) and strict security headers (`Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`). Hosted Cloudflare Pages remains pure static files with zero server endpoints.
- **Browser WebMCP (`web/tools.mjs`):** Lazy-loaded only when `document.modelContext` or `navigator.modelContext` exposes `registerTool`, adding zero initial-load bytes to `dist/`.
- **CLI (`scripts/query.mjs`):** `npm run query` discovers routes; pass `@today`, `#directory`, `#category`, `#listing`, `#planning-areas`, or `/launch` with `--live`, `--sample`, `--edition=live|sample`, `--area`, `--category`, `--since`, `--query`, `--phrase`, `--sort`, `--slug`, `--radius`, `--region`, or `--point=lng,lat`.

By default (`MSME_EDITION=live`), `scripts/mcp.mjs` serves the live snapshot (`data/launches.json`, kept `[]` until approved founder launches publish) and stamps `edition: "live", emptyLiveEdition: true` plus an actionable `hint` when empty. Callers can pass `edition: "sample"` on any `query_launch_directory` or `get_launch_listing` call (or start with `MSME_EDITION=sample` / `--sample`) to lazily query the fictional Singapore sample edition (`data/sample.json` and `data/sample-walks.json`, stamped `edition: "sample", fictionalSample: true`) without modifying live data.

#### Read-only tools

Every tool declares `annotations: {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false}` and returns both serialized JSON `content` and `structuredContent` through `agentic-gateway` `createResolver`:

| Tool | Profiles | Inputs and invariants |
|---|---|---|
| `query_launch_directory` | `all`, `directory` | Optional `edition` (`live` or `sample`), `route` (`@today`, `#directory`, `#category`, `/launch`), `day`, `area`, `category`, `since`, `query`, `phrase`, and `sort` (`launch`, `opened`, `name`). `@today` preserves strict alphabetical board order (`name`, `submitted`, `slug`) and rejects `sort`; `#directory` resolves exact published category/area phrases deterministically (`src/phrase.mjs`) with zero model calls and zero public counts or ranks. `/launch` returns `{ok: false, reason: "concierge-only"}`. |
| `get_launch_listing` | `all`, `directory` | Required `slug` and optional `edition` (`live` or `sample`) and `radiusKm` (`0 < radiusKm <= 50`, default `5`). Returns approved public fields, consented `founderNote`/`openingOffer`/`reviewUrl`/`socialUrls`, `openStreetMapUrl`, up to five nearest same-category `alternatives` (`agentic-geo` `sphericalDistanceMeters`), and validated OSRM pedestrian `walks` with ODbL attribution. |
| `list_planning_areas` | `all`, `spatial` | Optional `region`, `query`, `area`, `point` (`[lng, lat]` WGS84), and `nearestLimit` (`1..10`, default `3`). Queries the 55 URA Master Plan 2019 planning areas with active polygon containment and nearest-area lookup via `agentic-geo` `./boundaries` (`createSgPlanningAreaIndex`, e.g. `[103.832, 1.284] -> Bukit Merah`), preserving Singapore Open Data Licence attribution and the indicative-boundary caveat. |

#### Resources, prompt, skill, and manifests

- **Resources:** `msme://edition/info` (edition mode, Singapore date, published categories/areas, routes, and `publicCounts: false` governance invariants) and `msme://planning-areas` (all 55 URA planning areas, 5 regions, and licence metadata).
- **Prompt:** `discover_openings` (optional `area`, `category`, `day`) guiding read-only discovery with attribution and non-ranking guardrails.
- **Portable skill & host manifests (outside `dist/`):** [SKILL.md](skills/msme-launch/SKILL.md), [server.json](server.json) (`stdio` + loopback `streamable-http`), [.mcp.json](.mcp.json), [plugins/msme-launch/plugin.json](plugins/msme-launch/plugin.json) ([mcp_config.json](plugins/msme-launch/mcp_config.json)), [.claude-plugin/plugin.json](.claude-plugin/plugin.json), and [.cursor-plugin/plugin.json](.cursor-plugin/plugin.json).

### Shared owner boundaries

- `npm run offer:assess -- path/to/private-draft.json` runs `agentic-commerce-os`'s read-only offer setup assessment on a local draft. Payment, checkout activation and featuring require separate evidence. Live external public-API connectors belong in `agentic-gateway`, never in the static `msme-launch` bundle.
- The map uses the exact FOSS MapLibre version from Graph's pinned manifest, Geo longitude bounds and local Natural Earth geometry distributed by world-atlas. Graph's source licence registry classifies its application code as private. The board, directory, map and listing screens use the native dashboard layout, header, icons and toolbar from the pinned design system. Graph’s Agent Mission dashboard uses the same layout through its React adapter. Map data, labels and styles ship locally. The map also includes simplified URA planning-area boundaries (55 areas, plan year 2019). These are indicative boundaries. [Dataset](https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view) · [Singapore Open Data Licence](https://data.gov.sg/open-data-licence).

## Verification and release

```sh
npm run check
npm run check:browser
```

`npm run check` runs domain, concierge, phrase, daily-rebuild, MCP route-parity, skill/manifest budget, Streamable HTTP, static build, and live MCP `stdio` SDK checks. The browser check needs locally installed Chrome or a Chromium executable selected with `CHROME_PATH`; it exercises fresh `360 px` and `1280 px` contexts, enforced CSP, service-worker offline updates, SVG WebGL fallback, and all three WebMCP tools. The build enforces a 200,000-byte gzip initial-load ceiling and a 500,000-byte maximum for each map or application asset.

[Daily rebuild and publish](docs/daily-rebuild.md) keeps the board day current. · [Implementation evidence and release gates](docs/handoff.md) · [Product brief](prd-tad-adr-mvp-gtm-msme-launch.md)
