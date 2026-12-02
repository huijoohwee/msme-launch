# MSME Launch

A Singapore daily launch board and neighbourhood directory. The first edition supports concierge moderation, dated boards, permanent listings, category and area filters, nearby alternatives and a synchronised list and map. The browser saves the edition for offline reading. The live input starts empty. Six fictional records illustrate the experience in a separately labelled sample edition.

## Run locally

Use Node 22.22 or later and npm. Place the six owner repositories named in `owners.json` alongside the primary product checkout, or set `MSME_OWNER_ROOT` to their parent. Each clone must contain its pinned Git object. The build extracts the selected bytes with `git show` and leaves owner checkouts untouched. The lifecycle harness and all third-party tools are pinned in the npm lock.

```sh
npm ci
npm run dev
```

Open the printed loopback URL. Dev serves the sample edition with report-only CSP. To inspect the real source and enforced CSP, stop Dev and run `npm run preview`. Both default to port 4179. For a second simultaneous server, set a different `PORT`.

`npm run build` generates the real static site under `dist/live`. `npm run build -- --sample` writes separately to `dist/sample`. The date boundary is midnight in Asia/Singapore. Rebuild each day and following an approved source change. Offline devices retain the last successfully installed edition and its date. The map loads on first use. A cold offline map falls back to the list. Credits are included in each build.

## Publish a concierge listing

1. Obtain the founder's permission. Keep contact information and conversation notes in the operator's private records.
2. Add one row to `data/launches.json`. Use `data/sample.json` for the field shape. Choose a permanent, unique slug. Set `status` to `pending`, `votes` to zero, and `coords` to longitude/latitude or `null`. Use a real launch date and a UTC submission timestamp.
3. Run `npm run curate` to inspect the Base Kanban queue, area/category matrix and monthly calendar. A month argument such as `npm run curate -- 2026-12` selects a schedule.
4. After human review, change the status to `approved` or `rejected`. Rebuild and inspect the live preview. Approval and the scheduled date must both allow publication. Reuse the slug for corrections so shared links remain valid.
5. Use the product lane and release workflow for integration. Ship the verified static artifact only after the separate environment gate opens.

Votes in the current edition are snapshot counts. Pressing a vote control reports `intake-unavailable` and preserves the count. Public submission resolves to `concierge-only`. Featured records fail validation while commerce settlement verification is unavailable. Founder demand, visitor retention and payments require real observations.

## Agent and owner interfaces

- `npm run query -- --sample @today` queries the sample day. Use `npm run query -- '#category' Retail` for the live directory or omit arguments for discovery.
- For an MCP host, register the executable `node` with the absolute path to `scripts/mcp.mjs` as its argument. Append `--sample` for fixtures. Stdio discovery exposes `query_launch_directory`. The WebMCP adapter registers the same read-only tool when a browser host exposes tool registration.
- `npm run offer:assess -- path/to/private-draft.json` runs the commerce owner's read-only offer setup assessment. Its input is the owner's title/launch draft. Payment, checkout activation and featuring require separate evidence.
- The map uses the exact FOSS MapLibre version from Graph's pinned manifest, Geo longitude bounds and local Natural Earth geometry distributed by world-atlas. Graph's source licence registry classifies its application code as private. The board, directory, map and listing screens use the native dashboard layout, header, cards, icons and toolbar from the pinned design system. Graph’s Agent Mission dashboard uses the same layout through its React adapter. Map data and styles ship locally.

## Verification and release

```sh
npm run check
npm run check:browser
```

The browser check needs locally installed Chrome or a Chromium executable selected with `CHROME_PATH`. It uses fresh mobile and desktop contexts, a loopback server with enforced CSP, a real service worker, an offline browser and a WebMCP registration test host. MCP stdio uses a real SDK client and server. The build enforces a 200,000-byte gzip initial-load ceiling and a 500,000-byte maximum for each map or application asset.

[Implementation evidence and release gates](docs/handoff.md) · [Product brief](prd-tad-adr-mvp-gtm-msme-launch.md)
