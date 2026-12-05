# MSME Launch

Discover independent Singapore openings on a dated board, in a searchable directory or on a local map. Board order is alphabetical, with submission time and slug breaking ties. The public edition contains approved, consented listings. Six fictional examples are available in the sample edition. The live records start empty.

## Run locally

Use Node 22.22 or later and npm. Place the six owner repositories named in `owners.json` alongside the primary product checkout, or set `MSME_OWNER_ROOT` to their parent. Each clone must contain its pinned Git object. The build extracts the selected bytes with `git show` and leaves owner checkouts untouched. The lifecycle harness and all third-party tools are pinned in the npm lock.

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

- `npm run query -- --sample @today` queries the sample day. Use `npm run query -- '#directory' --sample --phrase 'food & drink in tiong bahru' --sort name`, `npm run query -- '#listing' common-loaf --sample`, or `npm run query -- '#planning-areas' --region 'Central Region'` for filtered directory, listing alternatives, and URA planning-area queries, or omit arguments for route discovery.
- For an MCP host, register `node` with `scripts/mcp.mjs` (`--sample` for fixtures, `--profile all|directory|spatial` for tool subsetting, or `--http --host 127.0.0.1 --port 4180` for loopback stateless Streamable HTTP at `/mcp` and `/healthz`). MCP stdio, Streamable HTTP, and the browser WebMCP adapter expose the same read-only tools (`query_launch_directory`, `get_launch_listing`, `list_planning_areas`), plus MCP resources (`msme://edition/info`, `msme://planning-areas`), prompt (`discover_openings`), portable skill (`skills/msme-launch/SKILL.md`), and host manifests (`server.json`, `.mcp.json`, `plugins/msme-launch/plugin.json`).
- `npm run offer:assess -- path/to/private-draft.json` runs the commerce owner's read-only offer setup assessment. Its input is the owner's title/launch draft. Payment, checkout activation and featuring require separate evidence.
- The map uses the exact FOSS MapLibre version from Graph's pinned manifest, Geo longitude bounds and local Natural Earth geometry distributed by world-atlas. Graph's source licence registry classifies its application code as private. The board, directory, map and listing screens use the native dashboard layout, header, icons and toolbar from the pinned design system. Graph’s Agent Mission dashboard uses the same layout through its React adapter. Map data, labels and styles ship locally. The map also includes simplified URA planning-area boundaries (55 areas, plan year 2019). These are indicative boundaries. [Dataset](https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view) · [Singapore Open Data Licence](https://data.gov.sg/open-data-licence).

## Verification and release

```sh
npm run check
npm run check:browser
```

The browser check needs locally installed Chrome or a Chromium executable selected with `CHROME_PATH`. It uses fresh mobile and desktop contexts, a loopback server with enforced CSP, a real service worker, an offline browser and a WebMCP registration test host. MCP stdio uses a real SDK client and server. The build enforces a 200,000-byte gzip initial-load ceiling and a 500,000-byte maximum for each map or application asset.

[Daily rebuild and publish](docs/daily-rebuild.md) keeps the board day current. · [Implementation evidence and release gates](docs/handoff.md) · [Product brief](prd-tad-adr-mvp-gtm-msme-launch.md)
