---
name: msme-launch
description: >-
  Query and verify the MSME Launch board, Singapore hawker centres, Malaysian map places, walking
  journeys, URA 2019 planning areas, and private concierge ledger workflows; not for live scraping, popularity
  rankings, or legal, tax, financial, or licensing advice.
---

# MSME Launch directory and concierge workflow

This skill governs read-only discovery and operator verification for independent Singapore MSME
openings (`authority: false`). Discovering or loading this skill never grants write, payment,
approval, network, or deployment authority.

## Inspect the active snapshot and planning areas

Start every discovery or neighbourhood request from the local edition and bundled boundaries:

1. Read `msme://edition/info` for the edition day and digest (`Asia/Singapore`), the sources and
   licences, what each verification status means, and the listed categories and areas.
2. There is one edition. Never pass `edition`, `--live`, `--sample`, `--venues` or `MSME_EDITION`;
   they are refused. If the server says Agentic Data is missing, report that. Never fill the gap with
   invented places. `fictionalSample: true` appears only in tests.
3. Call `list_planning_areas` (or read `msme://planning-areas`) when filtering by region,
   matching area names, or resolving `[longitude, latitude]` coordinates across the 55 URA
   Master Plan 2019 planning areas.
4. Preserve the Singapore Open Data Licence attribution and state that simplified planning-area
   rings are indicative boundaries, never cadastral or legal survey lines.

## Query the launch board and directory with browser parity

Use the deterministic read-only MCP, WebMCP, or CLI tools so agent answers match the browser:

- **Daily launch board (`@today`):** Call `query_launch_directory` with `route: "@today"` and an
  optional `day` (`YYYY-MM-DD`). Board results are strictly alphabetical by business name, then
  UTC submission timestamp, then permanent slug. Never pass `sort` on `@today`.
- **Directory browse (`#directory`):** Call `query_launch_directory` with `route: "#directory"`
  and optional `area`, `category`, `since`, `phrase`, `query`, or `sort` (`launch`, `opened`,
  or `name`). Exact published category and area labels in `phrase` or `query` resolve without
  model calls; remaining words match business name, area, category, or summary.
- **Listing and alternatives (`get_launch_listing`):** Pass a permanent `slug` and optional
  `radiusKm` (default `5`) to inspect consented founder notes, opening offers, review links,
  nearby same-category alternatives, and validated OSRM pedestrian walking distances.
- **Walking journeys (`list_listing_journeys`):** Pass a `slug` and optional `categories`,
  `maxMinutes`, `avoidStairs`, or `basis`. State the returned basis and coverage with every
  time, name omitted places, and keep the attribution. Never present an estimate as access.
- **Places (`search_pois`, `get_poi`, `compare_pois`, `inspect_coverage`):** Rank up to ten places
  from a `point`, read one place, line up two to four, or inspect coverage. State the distance
  basis, source, date and verification status. Never turn a comparison into a score, and say when a
  point is outside coverage. The Chat tab of `npm run dev` rehearses the same reads as a chat, offline.
- **Kinds of place:** A `launch` is approved by a curator. A `hawker-centre` is listed by NEA. A
  `stall-registration` is an address record, not proof of trading. A `map-place` is an unverified
  OpenStreetMap contribution in Malaysia. Only a launch may be called approved. Name a state such
  as Johor, or give a point, to search Malaysia, and state the `regionsRead`.
- **Prospects (`npm run --silent prospects -- --mcp`):** A separate read-only server with
  `find_prospects`, `audit_prospect` and `map_prospect_reach` over the live OpenStreetMap record. Call
  a missing item a question to check, never a fact. Reach is straight-line distance, not a search rank.
- **Closed public intake (`/launch`):** Public submission returns `concierge-only` until pilot
  gates pass. Never fabricate public intake endpoints.

## Preserve launch governance and privacy invariants

Enforce every product invariant when summarizing listings or assisting the operator:

- **Zero popularity signals:** Never output vote totals, result counts, leaderboards, or rank
  positions. Group markers in the browser indicate co-located coordinates only.
- **Zero unapproved outbound fetches:** Treat founder review and social destinations as consented
  text URLs opened only on explicit user action.
- **Private concierge isolation:** Keep founder contact details, rejection reasons, payment
  receipts, and seven-day observation recaps inside the operator's off-checkout SQLite ledger
  (`npm run concierge`). Never copy private fields or `consentRef` tokens into public files.
- **Planning-aid boundary:** Treat pre-opening readiness timelines, cash sheets, lease checklists,
  and offer assessments (`npm run offer:assess`) as operator-reviewed planning aids with explicit
  assumptions and source dates, never as legal, licensing, tax, or financial conclusions.
