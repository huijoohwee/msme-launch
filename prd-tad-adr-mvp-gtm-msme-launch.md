---
title: "MSME Launch: pre-opening readiness, a daily launch board and a local directory for new micro, small and medium enterprises"
doc_type: "PRD-TAD-ADR-MVP-GTM"
version: "0.13.0"
revision: "0.13.0"
date: "2026-12-19"
lang: "en-US"
frontmatter_contract: "required"
owner: "MSME Launch product owner"
continuity_id: "PRD-TAD-ADR-MSME-LAUNCH-001"
prd_revision: "0.13.0"
tad_revision: "0.13.0"
adr_revision: "0.13.0"
mvp_revision: "0.13.0"
gtm_revision: "0.13.0"
grounding_revision: "0.13.0"
prior_revision: "0.12.0"
local_rung: "dev-proven"
delivered_rung: "spec-complete"
lifecycle_status: "proposed"
demand_status: "unvalidated"
runtime_readiness_policy: "fail-closed"
lane: "authoring"
universal_scope: false
worktree_id: "agent/device-0232231d4a19/prd-poi-scope-chip-pins"
agent_id: "prd-spec"
guideline_revision: "3.5.2"
load_policy: "on-demand"
source_docs:
  - "huijoohwee.github.io@f2f031b300bf7e45b04d19974113b645d183c345:guidelines/prd-tad-adr-mvp-gtm-guidelines.md"
  - "huijoohwee.github.io@f2f031b300bf7e45b04d19974113b645d183c345:guidelines/prd-tad-adr-mvp-gtm-verification.md"
  - "agentic-os@8d8763bc5d870abdb4f5a4e9c3766a35e1bca788:guides/prd-tad-adr-mvp-gtm-adlc-assets.md"
  - "agentic-os@8d8763bc5d870abdb4f5a4e9c3766a35e1bca788:docs/adlc-runtime-rules.md"
  - "agentic-os@8d8763bc5d870abdb4f5a4e9c3766a35e1bca788:skills/software-forensics/SKILL.md"
  - "agentic-os@8d8763bc5d870abdb4f5a4e9c3766a35e1bca788:skills/software-forensics/references/runtime-and-capture-verification.md"
  - "agentic-os@8d8763bc5d870abdb4f5a4e9c3766a35e1bca788:skills/software-forensics/references/evidence-ledgers-and-artifacts.md"
  - "agentic-design-system@4d5e4b832e6de518e19e83e1e12b40d9a63b9d6a:site/bottom-sheet.js"
  - "agentic-design-system@4d5e4b832e6de518e19e83e1e12b40d9a63b9d6a:site/floating-panel.css"
  - "agentic-design-system@4d5e4b832e6de518e19e83e1e12b40d9a63b9d6a:site/map-panel.js"
  - "agentic-design-system@4d5e4b832e6de518e19e83e1e12b40d9a63b9d6a:site/map-panel.css"
  - "agentic-design-system@4d5e4b832e6de518e19e83e1e12b40d9a63b9d6a:site/collection-layout.js"
  - "agentic-design-system@4d5e4b832e6de518e19e83e1e12b40d9a63b9d6a:site/collection-layout.css"
  - "agentic-base@dadc550ea021417c21c99691139d801031f62251:src/query.mjs"
  - "agentic-base@dadc550ea021417c21c99691139d801031f62251:src/record-links.mjs"
  - "agentic-geo@0c4dd24cff59ad2dc27833896d0a7b58868ad4f8:src/core.mjs"
  - "agentic-geo@0c4dd24cff59ad2dc27833896d0a7b58868ad4f8:src/views.mjs"
  - "agentic-geo@0c4dd24cff59ad2dc27833896d0a7b58868ad4f8:src/routes.mjs"
  - "agentic-geo@0c4dd24cff59ad2dc27833896d0a7b58868ad4f8:src/boundaries.mjs"
  - "agentic-gateway@b7f09173f7d6178327ed4797a86166ede7559ad1:resolver.mjs"
  - "agentic-gateway@b7f09173f7d6178327ed4797a86166ede7559ad1:mcp/http.mjs"
  - "agentic-commerce-os@97e30aab98975a2fa777ecd4f25f9a3f3e52109c:packages/agentic-msme-mcp/server.mjs"
  - "agentic-graph@ebe317d845a0601089b742466b29cbe1af714210:docs/agent-mission-workspace-stream.md"
  - "msme-launch@28f495fea9395d86a0da79f93cc4426344f72ae7:docs/handoff.md"
  - "msme-launch@28f495fea9395d86a0da79f93cc4426344f72ae7:src/launches.mjs"
  - "msme-launch@28f495fea9395d86a0da79f93cc4426344f72ae7:src/routes.mjs"
  - "msme-launch@28f495fea9395d86a0da79f93cc4426344f72ae7:scripts/mcp-http.mjs"
  - "msme-launch@28f495fea9395d86a0da79f93cc4426344f72ae7:skills/msme-launch/SKILL.md"
  - "msme-launch@28f495fea9395d86a0da79f93cc4426344f72ae7:web/selection-link.mjs"
  - "msme-launch@28f495fea9395d86a0da79f93cc4426344f72ae7:web/shortlist.mjs"
  - "msme-launch@ae794350069b1377fbfba48165e19d355e5f8b22:owners.json"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:package.json"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:package-lock.json"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:scripts/owners.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:scripts/build.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:scripts/check-budgets.mjs"
  - "msme-launch@ae794350069b1377fbfba48165e19d355e5f8b22:web/app.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/browse-brief.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/dashboard.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/compare.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/detail-drawer.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/listing-view.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/map-session.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/map.mjs"
  - "msme-launch@ae794350069b1377fbfba48165e19d355e5f8b22:web/directory.css"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/index.html"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:web/style.css"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:test/round8.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:test/round9.mjs"
  - "msme-launch@a4881867f85aac36fe940107b38a1e58bfe937b1:test/url-allowlist.test.mjs"
---

# MSME Launch

The pilot gives an independent food or beverage business opening in Singapore one day on a neighbourhood launch board and a permanent listing that customers can find by list or map. A founder who wants help can opt for a paid **Opening Pack**. The operator verifies payment, prepares the listing and delivers the launch materials. Free and paid launches follow the same moderation and ordering rules. The directory lists approved venues of any category (ML-Q22).

**Product decision for v0.2.0.** Show approved openings in a declared order and remove public votes, counters and ranks. Test whether founders will pay for launch help before building public intake or checkout. The live board orders openings alphabetically and has zero approved records. A separate sample edition contains six fictional businesses. [Live board](https://msme-launch.pages.dev/#board) · [Sample map](https://demo.msme-launch.pages.dev/#map)

**Browse increment for v0.3.0 to v0.13.0.** Make list-and-map browsing faster on phones and desktops without adding accounts, telemetry, model calls or public popularity signals. Group co-located map pins, keep the list in step with the visible map, offer map-first layouts, keep and filter an on-device shortlist, sort directory and map views while preserving alphabetical board order, preview pins and inline details without losing map context, compare up to three businesses locally, show walking and straight-line nearby connectors and route callouts, offer category pin badges, and apply plain-language briefs directly on `#board`, `#directory` and `#map`. Every new behaviour extends a shared owner or is recorded as consumer-only with a reason. All v0.2.0 decisions stand, including ML-A5.

**Revisions 0.4.0 to 0.11.0.** 0.4.0–0.6.0 re-ranked ML-F10–ML-F14 from the first REF-A study, dropped R3-2 and shipped round 3 (`msme-launch` #21/#23, `agentic-geo` #24, `agentic-design-system` #143). 0.7.0 (#28 `50c960f`) added the pre-opening Readiness Check wedge ("Know your opening date, cash and lease risk for your unit before you sign or renovate" — person-delivered planning aid under ML-N12, private area snapshot ML-F18, Opening soon ML-F17, foot-traffic/demographics excluded under ML-F19) and shipped round 4 (#144, #29, #30 at `14a9bd0`). 0.8.0–0.9.0 shipped round 5 (#25 `187253a`, #145 `e30a5b3`, #31 `c073626`, 40,566 B on 36,045 B baseline `6054361`), ruled ML-Q18 (ML-A19) and shipped round 6 (#32 `c540794`, 41,028 B). 0.10.0 (#36 `0be54d4`) shipped round 7 (`agentic-os` #811 `57d2133`, `agentic-design-system` #146 `ca3a2ac`, `agentic-base` #144 `66524a4`, `msme-launch` #35 `c2af3ed`, 42,987 B sample / 41,096 B live: sheet pointer drag, ML-V11 group zoom, ML-F30 full-map toggle, ML-Q17 multi-filter links, ML-F31 `Saved`, ML-F32 `#sort`, ML-F33 card ↔ pin preview). 0.11.0 (#41 `44165e3`, #43 `28f495f`) shipped round 8 (`agentic-os` #821 `6ffb6a3`, `agentic-geo` #29 `b0e9def`, `agentic-design-system` #150 `ac00a39`, `msme-launch` #40 `0d2a562`, 48,962 B sample / 47,035 B live: ML-F34 micro-actions, ML-F35 `#board-discovery`, ML-F36 `#detail-drawer`, ML-F37 3-item `#comparison-tray`, ML-F38 `80 m/min` walk callouts) alongside MCP `v0.2.0` & 7-owner convergence (#37–#39 `0ee5d71`, #42 `709afb5`, Geo #28 `257a182`, Gateway #89 `481d1c9`, Commerce #360 `f2acab8`, OS #820 `cbf17d5`; ML-A26).

**Revisions 0.12.0 and 0.13.0 (this revision).** 0.12.0 (`msme-launch` #44 `a488186`, ML-A27) converged the seven `owners.json` pins, adopted upstream `createMapRouteCallout`, `setMapMarkerBadge` (zero counts, ML-N3), `createComparisonTray` and `.agentic-inspector-drawer`, added `#browse-discovery` (ML-F39), `Nearby distances` and `Walk on map` (ML-F40), and drawer/tray coexistence, short-viewport ergonomics, form hygiene and the structural URL allowlist (ML-F41), at 52,458 B initial gzip sample / 50,599 B live. 0.13.0 records #46 (`c02ba23`, ADS and Geo pins) and #47 (`ae794350`): the directory category chip row (ML-F42) and the Geo pin move from the pre-squash `e6c9f811` to `0c4dd24` on Geo `main` (tree-identical). It rules the directory scope (ML-Q22), corrects pins to `owners.json` (ADS `4d5e4b83`, Geo `0c4dd24`) and drops the unconsumed `agentic-database` pin. Delivered readiness stays `spec-complete` until ML-H4. Future identifiers start at ML-P43, ML-F43, ML-V40, ML-H6, ML-N17, ML-C11, ML-D7, ML-A28 and ML-Q23.

## Scope and join

The PRD, TAD, ADR, MVP and GTM share `PRD-TAD-ADR-MSME-LAUNCH-001@0.13.0`. The product owner is accountable for all five. The planning guideline and lifecycle sources are pinned in frontmatter. The local and delivered rungs describe the whole v0.2.0 Must slice. Individual criteria have their own evidence below.

- **Starting point.** The founder and customer pains are hypotheses. There are no recorded founder interviews, paid packs or retention measurements.
- **First outcome.** Within 30 days, ten real businesses publish with consent and at least one pays for the pack with a receipt. Publishing, payment and delivery each require their own evidence.
- **Pre-opening outcome.** Within 30 days of the first offer, ten founders found before a lease or fit-out are offered the Readiness Check and at least one pays with a confirmed receipt (ML-H5). Payment, delivery and the founder's report of a changed decision each need their own evidence.
- **Ownership.** This product owns launch eligibility, scheduling, moderation, public field selection and pack fulfilment rules. Consume shared capabilities at the owner's pinned contract. Request a missing shared export from its owner.
- **Scope.** Mobile and desktop browsers, an offline snapshot and deterministic, read-only agent access. Native apps, advertising networks, hosted social content, public review collection, automated payments and model calls are outside this increment. Legal, tax, financial and licensing advice stated as fact, and licensed foot-traffic or demographic data, are also outside it.

## Decision record (ranked next outcome)

| Rank | Uncertainty | Smallest test | Evidence and decision |
|---|---|---|---|
| 1 | Will a pre-opening founder pay for a Readiness Check? | Offer a fixed-price Readiness Check to ten founders found before a lease or fit-out and deliver it by hand from templates. Budget 8 active hours and $0. It needs no approved listing. | ML-H5. One human-confirmed payment within 30 days earns the first dollar. At zero paid, test one lower price, then rely on the Opening Pack (ML-H3). Free workshops and advisers may meet the need, so the output must be specific to the founder's unit. |
| 2 | Will a founder entrust an opening to a community board? | A curator asks 30 eligible businesses and enters consenting launches by hand. Budget 8 active hours and $0. | ML-H1. Ten submissions in 14 days opens the public-form decision. Fewer than five triggers a segment review. Five to nine leaves the form deferred. |
| 3 | Will a customer return to browse local openings? | Share the dated board for 14 days and measure visits privately under an approved measurement policy. | ML-H2. Target 50 weekly visitors and 20% seven-day return. Below 20 visitors, change the distribution channel. |
| 4 | Will a founder pay for hands-on launch help? | During the same concierge pilot, offer a fixed-price pack to ten eligible founders and deliver it manually. | ML-H3. One human-confirmed payment within 30 days earns the first dollar. At zero paid, test the lower price once, then stop the paid path if it also fails. |
| 5 | Does quicker phone browsing help a customer reach a listing? | Five moderated sessions on the sample edition at 360 px. Each visitor finds a named business type in a named area. Budget 3 active hours and $0. | ML-H4. Four of five reach a listing within 30 seconds. Below three, keep the current layout and turn off the phone sheet (ML-F12). Runs only after ML-H2 produces real visitors, so it does not outrank ranks 1–4. |

## PRD

### Problem, people and journey

Before opening, a founder, often a first-time operator, commits cash to a lease and fit-out with little help to sequence licences, add up upfront cash, read lease terms, compare contractor quotes or see who has recently opened or closed nearby. The opening date then slips and cash runs short before the first sale. After opening, a founder can post an opening to existing followers, but the post is short-lived and its reach beyond those followers is unknown. Customers looking for a new place must compare separate pages. The proposed exchange gives the founder a link worth sharing and the customer a dated, filterable directory.

| Role | Job | Observable outcome |
|---|---|---|
| Founder, buyer and payer | Announce an opening, direct visitors to an owned review page, optionally delegate setup | Receives an approved link and, if purchased, the pack and delivery record |
| Pre-opening founder, including a first-time operator | Decide whether, where and when to open, and avoid costly mistakes before signing or renovating | Receives a dated timeline, cash and break-even sheet, lease checklist, quote comparison and area snapshot for the unit |
| Local customer | Find and compare nearby openings | Finds a listing by day, area or category and opens a chosen destination |
| Community curator | Check eligibility and consent, reject spam and schedule launches | Only approved records reach a public snapshot. A rejection reason goes privately to the founder. |
| Solo operator | Run the pilot at $0 platform spend and test willingness to pay | Records invitations, receipts, fulfilment time and pilot outcomes separately |
| Agent client | Discover and read the same edition on a user's behalf | Gets the same approved IDs and board order as the browser |

### Pain, feature and acceptance criteria

Verification criteria (ML-V) define the target. The [MVP evidence table](#mvp) gives their current status. Identifiers carry forward across revisions. Historic checks for ML-V1, ML-V3, ML-V5, ML-V6 and ML-V7 exercised different or narrower behaviour.

| Pain | Feature and priority | Acceptance criterion |
|---|---|---|
| ML-P1 Opening announcements expire in a founder's feed | **ML-F1 · Must** — dated launch board | **ML-V1 · board-day.** An approved launch appears once on its scheduled local date with a stable link. Browser, offline snapshot and agent results use the declared order. Public output exposes no vote, counter or rank. |
| ML-P2 Nearby openings are hard to find | **ML-F2 · Must** — directory list and map | **ML-V2 · list-map-sync.** Area, category and launch date share one filter state. At 360 and 1280 px every filtered listing appears in the list, and each located listing has one selectable marker. Card and marker selection agree. A listing without coordinates and an empty result both remain usable. |
| ML-P3 Early reviews are scattered | **ML-F3 · Should** — first-review link and QR | **ML-V3 · review-link.** A founder supplies the review destination. The HTTPS link opens safely in a new tab and the QR decodes to that same URL. Omit both when the URL or consent is missing. |
| ML-P4 Comparing alternatives takes repeated searches | **ML-F4 · Should** — nearby alternatives | **ML-V4 · alternatives.** Show up to five distinct alternatives of the same category within the selected radius, nearest first. A business with unknown coordinates has no distance-based suggestions. |
| ML-P5 Spam or premature listings erode trust | **ML-F5 · Must** — human approval queue | **ML-V5 · moderation.** Pending, rejected and future launches cannot appear on the public board. The curator can communicate a private rejection reason. Verify that the public surface has no vote endpoint. |
| ML-P6 Founders lack time to set up a launch | **ML-F6 · Must** — Opening Pack | **ML-V6 · pack-receipt.** A human matches a receipt to the pack before marking it paid or starting delivery. A duplicate receipt opens no second task. Record complete intake, delivery time and any refund. The launch materials are due within 48 hours of complete intake, with payment confirmed before work starts. |
| ML-P7 Founders cannot see what the launch achieved | **ML-F7 · Could** — private seven-day recap | **ML-V7 · recap-count.** The founder sees only their own launch's seven-day page views and link opens. Reconcile counts to private records. Public pages expose none of them. The pilot can deliver the recap by hand. |
| Agent clients need the same approved records | **ML-F8 · Could** — read-only MCP, WebMCP & CLI routes (`v0.2.0`) | **ML-V8 · route-parity.** `CLI` (`npm run query`), `MCP stdio` (`scripts/mcp.mjs`), loopback stateless `Streamable HTTP` (`POST /mcp`, `405` on `GET`/`DELETE /mcp`, `GET /healthz`, `<=256 KiB` cap, `Origin`/`Host` DNS-rebinding guard across `2026-07-28` and `2025-11-25`) and lazy `WebMCP` (`web/tools.mjs`) return browser-equivalent IDs, deterministic `phraseFilters` (`ML-V14`), `sort` (`launch|opened|name` keeping `@today` alphabetical per `ML-N3` and zero public counts per `ML-A5`), `get_launch_listing` (`nearbyAlternatives` + OSRM `walks`), `list_planning_areas` (55 URA 2019 areas + `point` via `agentic-geo` `./boundaries` with Singapore Open Data Licence attribution & caveat), `--profile all|directory|spatial`, 4-boolean `ToolAnnotations` (`readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false`), `{content, structuredContent}`, resources (`msme://edition/info`, `msme://planning-areas`), prompt (`discover_openings`), portable skill and host/registry manifests outside `dist/`, while `/launch` returns `{ok: false, reason: "concierge-only"}`. |
| ML-P8 A business's own social pages are hard to find | **ML-F9 · Should** — founder-supplied social links | **ML-V9 · social-links.** Store consent and an allow-listed HTTPS destination. Open with `rel="noopener noreferrer"` only on visitor action. Verify that viewing a listing sends no request for remote posts, images, counters, embeds or scripts. |
| ML-P15 The opening date slips · ML-P16 Cash runs out before the first sale · ML-P17 Lease terms hide cost · ML-P18 Fit-out quotes are hard to compare | **ML-F16 · Must** — Readiness Check | **ML-V15 · readiness-output.** For each of three fixture intakes the output has four parts: a dated licence and fit-out timeline, a cash and break-even sheet, a lease checklist and a quote comparison. Every rule row carries an official-source reference and a last-checked date. Every part states its assumptions and a planning-aid notice. A fixture with a rule older than the declared limit is refused with `rule-stale`. A person reviews the output before delivery. It is due within 48 hours of complete intake, with payment confirmed first (ML-N4). |
| ML-P19 A founder choosing a unit cannot see who opened or closed nearby | **ML-F18 · Should** — private area snapshot | **ML-V17 · area-snapshot.** For a fixture unit with coordinates, list up to ten same-category businesses within the chosen radius, nearest first, and the businesses recorded as opened or closed within the chosen window (default six months, ML-Q15). Give each a source note and as-of date. State the coverage (how many businesses are recorded in the area). Label a unit without coordinates as unavailable. Include no foot-traffic, demographic, rent or revenue figure, fetch nothing from a platform, and keep the snapshot private to the founder and operator. |
| ML-P20 A coming opening cannot be announced before the day | **ML-F17 · Should** — Opening soon listing | **ML-V16 · opening-soon.** An approved listing with a target date and no opening date appears in the Opening soon view ordered by target date, then name, then slug, with no count. On its launch date it moves to that day's board with the same permanent slug. Browser, offline snapshot and agent results agree. Public output exposes no vote, counter or rank. |
| ML-P21 A founder wants foot-traffic and demographic figures for a unit | **ML-F19 · Won't (this increment)** — foot-traffic and demographic layers | No criterion. These need a licensed dataset, a privacy review and a page-weight review. Revisit after ML-H5. |

Browse rounds 3 to 9 come from read-only, anonymised live UI studies and comparative parity passes against REF-A at 1280, 640×425 and 360 px using the neutral `software-forensics` workflow (kept outside this repository). Rank order sets build order; MoSCoW sets the acceptance bar.

| Rank | Pain | Feature and priority | Acceptance criterion |
|---|---|---|---|
| 1 | ML-P9 The list and the map disagree after the visitor pans | **ML-F10 · Must** — map-area browsing | **ML-V10 · map-area.** With the map-area control on, the list shows exactly the filtered listings whose markers are inside the visible map, and updates after each pan or zoom (fixture: eight located listings, three pans). Turning it off restores every filtered listing, including unlocated ones. Pressed-state button with visible icon and label. |
| 2 | ML-P11 A phone shows the map or the list, rarely both | **ML-F12 · Should** — map-first phone layout, gated by ML-H4 | **ML-V12 · phone-sheet.** At 360 px the map fills the viewport and the list sits in a sheet with `collapsed`, `half` and `full` positions operable by vertical pointer drag, handle tap (`<6 px` movement) and keyboard (`ArrowUp`, `ArrowDown`, `Home`, `End`, `Escape`), respecting `prefers-reduced-motion`, never trapping focus, returning focus when closed, keeping ≥48 px sheet targets and leaving desktop unchanged. |
| 3 | ML-P13 Filters take several taps on a phone | **ML-F14 · Should** — typed-phrase filtering by exact match (ML-C8) · **ML-F42 · Should** — category chip row | **ML-V14 · phrase-filter.** A typed phrase sets category and area when a whole published label appears case-insensitively after whitespace normalisation; unmatched words remain the name search. Applied filters show as removable chips; no match changes no filter and says so; synonyms match nothing unless published; zero model calls; CLI, MCP and WebMCP agree with the browser. **ML-V39 · chip-select parity.** `#category-chips` (`.agentic-toggle-group`, `aria-pressed`) lists "All" plus the categories in the loaded data, shows no counts (ML-N3), and shares state with `#category` and `#directory?category=` (`msme-launch` #47 `ae794350`, `test/category-chips.mjs` at 360 and 1280 px). |
| 4 | ML-P10 Nearby pins overlap and hide each other | **ML-F11 · Should** — co-located pin grouping | **ML-V11 · pin-group.** At any zoom, markers within 32 px form one group marker. Activating it zooms (`fitBounds`) to separate distinct-coordinate members when below maximum zoom (`16`), or opens the accessible member list when co-located or at maximum zoom. Every listing stays reachable by keyboard and list; captions never overlap; group states member count per ML-Q9. |
| 5 | ML-P12 A visitor loses the places they meant to visit | **ML-F13 · Could** — on-device shortlist | **ML-V13 · shortlist.** Save and remove listings on the device (cap 50 slugs), working offline, surviving rebuilds, dropping withdrawn slugs at the next edition and sending nothing to any server. |
| 6 | ML-P14 Visitors want to judge a neighbourhood's amenities | **ML-F15 · Won't (this increment)** — amenity layers | No criterion. Transit, school, healthcare and park layers need a licensed Geo dataset and page-weight review after ML-H4. (Per-listing deep link closed in ML-Q11; facility counts remain out of scope.) |
| 7 | ML-P22 A visitor cannot send someone a filtered or selected map view | **ML-F20 · Should** — shareable browse and selection link (extended by ML-Q17 in rev 0.10.0) | **ML-V18 · selection-link.** Selecting a listing or setting public filters in `#map` or `#directory` writes one same-document link via Base `createRecordLinkCodec`: `view`, optional `area`, `category`, `since`, `q` and `listing` (`#map?area=...&listing=...` compatible). Opening it restores those filters and selection (or plain view with notice if withdrawn/unknown); Back/Forward step through history; shortlist, comparison, preview-drawer, sort, list-collapse, camera, online-map and device state never enter the link (ML-N15). |
| 8 | ML-P23 On a phone, the list, filters and map-area control are hard to reach together | **ML-F21 · Should** — phone browse bar, sheet keys and drag, gated by ML-H4 | **ML-V19 · phone-bar.** At 360 px with the sheet collapsed, one bar shows list toggle, Filters and map-area controls (each ≥48 px). Pointer drag (`touch-action: none`), handle tap and keys step between `collapsed`, `half` and `full`; Escape steps down and returns focus; chips name active filters with zero result counts (ML-A5). |
| 9 | ML-P24 A visitor does not know what the phrase box understands | **ML-F22 · Could** — example phrases | **ML-V20 · phrase-examples.** Up to three deterministic example phrases built from published category and area labels appear under the empty search box and apply through ML-F14; zero model calls; none shown when labels are absent. |
| 10 | ML-P25 Nearby alternatives cannot be seen on the map | **ML-F23 · Could** — alternatives on the map | **ML-V21 · alternative-locate.** Each located nearby alternative offers "Show on map" via the existing locate action and names any saved walking path beside straight-line distance, with no consumer distance maths. |
| 11 | ML-P26 A visitor cannot tell how current the directory is | **ML-F24 · Could** — edition date always shown | **ML-V22 · edition-date.** Directory and map views always state the snapshot's edition date online and offline, keeping the offline connection message (ML-N5). |
| 12 | ML-P27 A visitor or founder wants to pass a listing on | **ML-F25 · Could** — share a listing | **ML-V23 · share-listing.** A listing page offers Share via the native share sheet or permanent-link copy fallback with notice, adding no third-party script, counter or request. |
| 13 | ML-P29 Small controls on the phone map are hard to hit | **ML-F27 · Should** — phone touch targets | **ML-V25 · touch-targets.** At 360 px across map, directory and listing views every standalone control outside running text is ≥44 × 44 px (sheet handle and group marker ≥48 px), enforced by an automated bounding-box scan. |
| 14 | ML-P28 A visitor who found a new place cannot see it in its surroundings or take it into navigation | **ML-F26 · Should** — open on the map: offline default, online secondary (ML-Q18, shipped #32) | **ML-V24 · map-open.** (a) Default "Show on the map" on `#listing/<id>` selects and centres the business on the offline directory via ML-F20 with zero external requests and without WebGL. (b) Where WebGL and connectivity exist, an off-by-default "Online map" control discloses `tiles.openfreemap.org` and ~1–2 MB, sends zero host requests before tap, opens Geo `2d-modern` on that sole host with OpenFreeMap/OpenMapTiles/OpenStreetMap credit, and falls back to offline on failure without persisting state. (c) One text OpenStreetMap link stays on `#listing/<id>` only when located (ML-N16). |
| 15 | ML-P30 A keyboard user cannot clear a selected business with Escape | **ML-F28 · Could** — Escape on a selection | **ML-V26 · selection-escape.** Inside the map panel with a business selected (outside IME composition), Escape clears selection, updates the link and returns focus to that business's pin. |
| 16 | ML-P31 A keyboard user needs 22 to 34 Tab presses to reach the list | **ML-F29 · Could** — skip links | **ML-V27 · skip-links.** A skip link to the list is reached within three Tab presses at 360 and 1280 px and moves focus to the list heading (revealing the list first if collapsed on desktop). |
| 17 | ML-P32 On a desktop the map fills only about half the window | **ML-F30 · Could** — desktop map-first collapsible list toggle (promoted in rev 0.10.0) | **ML-V28 · desktop-map-toggle.** On desktop (`>768 px`) in `#map`, a `createMapPanel` header toggle (`Full map` / `Show list`) collapses and restores `.feed`, expands and resizes the map across the full workspace width without unmounting it, and keeps ML-V27 skip-to-list revealing `.feed`. |
| 18 | ML-P33 Visitors cannot filter list and map to saved places, and the shortlist sits behind the phone map | **ML-F31 · Could** — on-device Saved filter toggle | **ML-V29 · saved-filter.** An accessible `Saved` toggle (`aria-pressed`, zero count per ML-A5) in `#filters` plus a removable chip filters both list cards and map pins to the on-device shortlist at 360 and 1280 px, online and offline, resets on Clear filters and sends nothing off-device (ML-A8, ML-N10). |
| 19 | ML-P34 Visitors browsing the directory or map cannot switch sort order | **ML-F32 · Could** — directory and map sort selector | **ML-V30 · directory-sort.** `#sort` on `#directory` and `#map` orders filtered listings by `Newest launch`, `Opening date` or `Name (A–Z)` deterministically, while staying hidden on `#board` so `#board` preserves strict ML-N3 alphabetical order. |
| 20 | ML-P35 Scanning between list cards and map pins loses which pin matches a card | **ML-F33 · Could** — bidirectional card-and-pin preview | **ML-V31 · card-pin-preview.** Hovering or focusing a `.row` card on `#map` sets `data-agentic-preview="true"` on its pin or containing group marker without changing URL or selection; selecting a pin on desktop scrolls its visible `.row` card into view (`block: 'nearest'`). |
| 21 | ML-P36 Visitors landing on `#board` must change views and rebuild filters manually | **ML-F35 · Could** — landing discovery brief & direct `#map?...` / `#directory?...` handoff | **ML-V32 · discovery-brief.** `#board-discovery` on `#board` (hidden off `#board`) offers `input[type="text"]#board-brief-input`, `examplePhrases` prompt chips, a live `phraseFilters` status preview with zero digits/counts (ML-A5), and ≥44 px `Explore on map` / `Browse directory` actions that navigate via `createSelectionLinks` to `#map?...` or `#directory?...` with zero model calls or horizontal overflow (`test/round8.mjs`). |
| 22 | ML-P37 Opening `#listing/<id>` loses scroll, filter and map-selection context while scanning | **ML-F34 · Could** — card & `#selection` micro-actions · **ML-F36 · Could** — in-context `#detail-drawer` listing preview | **ML-V33 · preview-drawer.** `registerCardActions` adds ≥44 px `Compare` and `Preview details` controls beside `Save` on cards and `#selection`. Opening `#detail-drawer` alongside `#board`, `#directory` or `#map` preserves `location.hash`, shows summary, dates, founder note/offer, `Share`, `View on map` and `Nearby in this category` (`1/5/10/20 km` direct distance + walk summary), closes on `Escape` restoring opener focus while keeping map `#selection` active, and hands off via `Full listing` with `← Back to map` (`test/round8.mjs`). |
| 23 | ML-P38 Comparing shortlisted openings takes repeated back-and-forth page switches | **ML-F37 · Could** — bounded 3-business device-local comparison tray & table | **ML-V34 · local-comparison.** `Compare` toggles up to three businesses into `#comparison-tray` (`Comparison stays on this device only.`), announcing a status notice on a fourth without mutating selection, expanding `table.comparison-table` without horizontal overflow, persisting offline in `msme-launch.compare` with zero `localStorage` writes before opt-in, calling `removeItem` on `Clear comparison`, and leaking nothing to URLs or servers (`test/round8.mjs`). |
| 24 | ML-P39 Saved walking paths show metres without walking duration or an on-map route badge | **ML-F38 · Could** — active walking-route duration + distance callout | **ML-V35 · walk-callout.** At `80 m/min` (`max(1, round(meters / 80))`), walk buttons, `#selection` status, `#listing` / `#detail-drawer` nearby paths and a pointer-events-safe on-map `createMapRouteCallout` (`.agentic-map-route-callout`, `role="status"`, `~X min walk · Y m` anchored at `polylineMidpoint` on WebGL with clamped fallback) display estimated walk duration and distance across MapLibre WebGL and no-WebGL SVG fallback (`test/round8.mjs`, `test/round9.mjs`). |
| 25 | ML-P40 Visitors already on `#map` or `#directory` must return to `#board` to apply a plain-language brief | **ML-F39 · Could** — on-map and directory plain-language discovery brief | **ML-V36 · map-directory-brief.** `#browse-discovery` in `.feed` on `#map` and `#directory` (hidden on `#board`) mounts `input[type="text"]#browse-brief-input` (keeping `#search` as sole `searchbox`), `examplePhrases` prompt chips, a zero-digit `phraseFilters` status preview (ML-A5), `Apply brief` / `Enter` submit and `Clear filters` reset with zero model calls (`test/round9.mjs`). |
| 26 | ML-P41 Selected businesses without pre-saved street routes show no on-map distance or walk connectors to nearby peers | **ML-F40 · Could** — walking-path vs straight-line nearby connectors & drawer walk handoff | **ML-V37 · nearby-connectors.** `#selection` on the offline map offers `Nearby distances` plus `Walking path` / `Straight-line` modes drawing up to three peer connectors with midpoint `createMapRouteCallout` (`~X min walk · Y km` est./saved or `Z km direct`) while preserving saved street polylines; `#detail-drawer` labels `direct` + `~X min est. walk` vs `saved walk` and offers 1-click `Walk on map` (`test/round9.mjs`). |
| 27 | ML-P42 Open `#detail-drawer` overlaps `#comparison-tray` on desktop, short viewports hide cards in half-sheet, and unallowlisted URLs or form warnings can slip in | **ML-F41 · Should** — converged owner primitives, multi-viewport ergonomics, form/canvas hygiene & URL allowlist | **ML-V38 · polish-ergonomics-hygiene.** Adopts Design System `createMapRouteCallout`, `setMapMarkerBadge` (zero counts, ML-N3), `createComparisonTray` and `.agentic-inspector-drawer` with no restyling of owner selectors (ML-N11); insets `#comparison-tray` beside an open `#detail-drawer` at `>=769 px`; reveals result cards in `half` sheet at `<=768×<=560 px`; sets `id`/`name` on every form control; enforces a tracked-file URL/GitHub-owner allowlist (`test/round9.mjs`, `test/url-allowlist.test.mjs`). |
| — | Guided tour, canvas-only pins, whole-card nested buttons, public result counts, account-gated saves (REF-A patterns) | **Won't** | No criterion. Preserves 44/48 px DOM targets, non-nested card controls, ML-A5, ML-A8, ML-A15 and ML-A18. |

Fixed-form mapping for `Must` features (ML-F10, ML-F16), unshipped pre-opening features and ML-F26 (shipped `Should`/`Could` browse features are in the reuse records):

| Feature | Hook | Break | Fix | Close | Min-time / max-value note |
|---|---|---|---|---|---|
| ML-F10 | Visitor pans to a street | List still shows whole island | List follows visible map on request | Every list card is a marker in view | Consumer wiring on Geo `isPointInMapViewport`; positive browser check passes. |
| ML-F16 | Founder about to sign a lease or fit-out | Licences, cash, lease and quotes checked late | Reviewed readiness output for the unit | Founder sees realistic opening date, cash, lease items and quote gaps | Person-delivered templates and committed rule tables under ML-N12; no code before ML-H5. |
| ML-F17 | Founder knows target date weeks ahead | Nothing public until launch day | Opening soon listing | Visitors and editors see coming opening; moves to board on launch date | Consumer-owned status reusing board ordering and permanent slugs. |
| ML-F18 | Founder choosing between units | Nearby openings, closures and peers unknown | Private area snapshot from recorded businesses | Founder sees nearby peers and recent openings/closures with source and date | Reuses ML-F4 and Geo distance; adds private history records gated by ML-Q15. |
| ML-F26 | Visitor picks a new place | Bundled directory lacks street detail | Offline directory default plus opt-in online view | Visitor sees context; zero external bytes before tap | Geo `offline-directory` and `2d-modern` via `openMapLibreView`; shipped in #32 (`c540794`). |

### Success metrics

| Measure | Baseline | Pilot target |
|---|---|---|
| Eligible launches | 0 real records | 10 submissions of 30 invitations by day 14, ten published by day 30 |
| Founder time to value | Unmeasured | At most five steps to scheduling and 24 hours from submission to publication for a launch due that day |
| Customer time to value | Unmeasured | From landing to a filtered map within 30 seconds on a mobile browser |
| Weekly visitors and seven-day return | Unmeasured | 50 visitors and 20% return during the 14-day pilot |
| Opening Pack | 0 verified payments or deliveries | One paid among ten offers by day 30. Time the first three packs against 90 operator minutes each and the 48-hour delivery target. |
| Operating budget | Local edition, no model call | $0 platform spend, zero inference tokens and a verified hard-zero or deny-at-quota policy for each hosted effect |
| Whole Must slice, local / delivered | dev-proven / spec-complete | dev-proven / dev-proven only with corresponding evidence |
| Phone browse time to value (ML-F10–ML-F14) | Unmeasured | Four of five moderated visitors reach a named listing within 30 seconds at 360 px (ML-H4) |
| Browse page weight | 36,045 initial gzip B pre-R3 (`6054361`), 40,186 B R4 (`14a9bd0`), 40,566 B R5 (`c073626`), 41,028 B R6 (#32 `c540794`), 42,987 B sample / 41,096 B live R7 (#35 `c2af3ed`), 48,962 B sample / 47,035 B live R8 (#40 `0d2a562`), and **52,458 B sample / 50,599 B live** R9 (PR #44 `a488186`, 7-owner converged `main`; largest chunk **366,072 B**) | Each feature ≤8,000 B; initial transfer ≤200,000 gzip B and served chunks <500,000 B unchanged. |
| Readiness Check | 0 verified payments or deliveries | One paid among ten offers by day 30 (ML-H5). Deliver within 48 hours of complete intake, time the first three against 90 operator minutes each, and record whether five of ten delivered founders report that it changed a lease, fit-out or budget decision. |
| Area snapshot | No history records | Each delivered snapshot states its coverage and as-of date. Record whether the founder reports that it changed a unit decision. |

A labelled sponsored slot in a fixed position and an optional hand-off to the small-business care agent are Could items after the pilot. Buying a pack does not determine board position. Public voting, leaderboards and awards are excluded. Foot-traffic and demographic layers are excluded from this increment (ML-F19).

### Open decisions

| ID | Decision or disposition | Owner and trigger |
|---|---|---|
| ML-Q1 | The local list/map works. Does the renderer owner offer a reusable, licensed shared surface? | Renderer owner before adopting such an export. Keep the present FOSS renderer and accessible list in the meantime. |
| ML-Q2 | Define a new opening (draft: 90-day window or first listing, plus about-to-open) and pre-opening stage (lease unsigned, fit-out unstarted, or ≤6 months before opening). | Product owner before screening the first cohort |
| ML-Q3 | Local Singapore land geometry ships with the edition. An external tile service is unnecessary for the offline default. | Product owner reopens only if coverage changes |
| ML-Q4 | Test S$149 for the pack, with S$79 as the single fallback. Both are price hypotheses. | Product owner confirms before the first offer |
| ML-Q5 | Proof of visit is unnecessary for a founder-owned review link. | Curator reopens if the product collects reviews |
| ML-Q6 | Approve the handling of private contact data, outreach and pilot measurement. | Product owner with legal review before the corresponding collection or contact |
| ML-Q7 | Default to business name ascending on `#board` (ML-N3). `#directory` and `#map` offer visitor sort (ML-F32). A daily shuffle on `#board` stays an open alternative. | Product owner before changing `#board` ordering |
| ML-Q8 | Decide the social-host allow-list, consent wording and withdrawal procedure. | Product owner with legal review before enabling links |
| ML-Q9 | **Answered, shipped.** A group marker shows its member count ("2 businesses here") as a location aggregate, not popularity, so ML-A5 does not apply. The list keeps no public result count. | Closed by `msme-launch` #21 |
| ML-Q10 | **Shipped with a default.** Shortlist and comparison store slugs on-device only and show device-only notices. | Product owner under ML-Q6 may change wording |
| ML-Q11 | **Answered (rev 0.7.0).** `#listing/<id>` already exists (`c1d7d7c`), and map/directory selections use ML-F20 on the same permanent ID (ML-N2 unchanged). | Closed in rev 0.7.0; built in #29 |
| ML-Q12 | **Closed.** Pre-round-3 baseline is 36,045 initial gzip B (`6054361`); every round through round 9 stayed inside its byte cap. | Closed at R3-0, R3-4 and rounds 7–9 |
| ML-Q13 | Which licence, lease and cost rules does the Readiness Check encode, from which official sources, how old may a rule be at delivery, and who reviews rules before delivery? | Product owner with legal review before the first offer |
| ML-Q14 | Which non-F&B service categories come first (beauty, fitness, tuition), and which licence and fit-out rules differ from F&B? | Product owner before screening a non-F&B cohort |
| ML-Q15 | What source, licence, as-of cadence and minimum coverage apply to the opened and closed history behind the area snapshot? | Product owner under ML-Q6 before ML-F18 ships |
| ML-Q16 | Price the Readiness Check separately from the pack (ML-Q4). Test one price and one lower fallback, both as hypotheses. | Product owner before the first offer |
| ML-Q17 | **Answered, shipped (rev 0.10.0).** Optional `category`, `q` and `since` filter parameters travel alongside `view`, `area` and `listing` in `#map?...` and `#directory?...` via `agentic-base` `createRecordLinkCodec` (`src/record-links.mjs` @ `66524a4`). | Closed in rev 0.10.0; built in #35 |
| ML-Q18 | **Answered, shipped (rev 0.9.0 / #32).** Reuse the `agentic-geo` map with offline directory default, `2d-modern` MapLibre secondary, and OpenStreetMap link demoted to `#listing/<id>` (ML-A19). | Closed in rev 0.9.0; shipped in #32 (`c540794`) |
| ML-Q19 | Should the map-area control start on at phone width? Default stays off while REF-A starts on. Pan, then ask a participant what the list should do. | Product owner after ML-H4 |
| ML-Q20 | Where does a visitor send feedback or a contact request? Needs a channel and consent wording under ML-Q6. No build. | Product owner under ML-Q6 |
| ML-Q21 | **Default shipped (#32).** Secondary uses Geo `2d-modern` (`tiles.openfreemap.org` Liberty style, free, no key, no warranty). GrabMaps needs credentials (ML-N7). | Revisit on host failure, terms change or after ML-H4 |
| ML-Q22 | **Ruling recorded for product-owner confirmation (rev 0.13.0).** The directory admits venues of any category, not only new openings. Every listed row still needs `consentRef` and curator approval (enforced: ML-V5, `scripts/curate.mjs`). A named source and licence per row are required by this ruling before any real import and are not yet checked in code. No venue dataset is imported; real data stays parked until a licensed source is chosen. The board and Opening Pack stay F&B-first (ML-Q14); ML-F15 amenity layers stay Won't. | Product owner before any real-data import |

## TAD

### Launch contract and invariants

The product builds a public snapshot from approved records. Each day turns over at midnight in Asia/Singapore. One edition serves the dated board, list, lazy-loaded map and agent queries. Human moderation and payment confirmation can operate through private records during the pilot.

| Record | Fields and visibility |
|---|---|
| Launch | Stable listing ID, scheduled local date, submission time and moderation status. Keep rejection reasons, contact details and consent evidence private. |
| Listing | Permanent slug, name, category, area, description, opening date and optional longitude/latitude. An Opening soon listing also carries a target opening date. Project only approved public fields. A founder's note, opening offer, review URL and social links require consent. |
| Opening Pack | Business, agreed price and currency, state, receipt reference, intake-complete and delivery times. Keep this ledger and refund history private. |
| Readiness request | Business, concept, category, unit details, target dates, founder-supplied figures, lease terms and quotes, state, receipt reference, delivery time. Private; never published; deleted on request. |
| Rule | Step, category, official-source reference and last-checked date. Committed text used to prepare readiness outputs. |
| Area history | Business name, category, location, opened and closed dates, source note and as-of date. A private working record for snapshots; never published as a directory. |

| ID | Invariant |
|---|---|
| ML-N1 | Consume shared code, styles and contracts at exact owner pins. The product owns only launch rules, projections and integration. |
| ML-N2 | Publish approved launches only on or after their scheduled date. Preserve slugs across corrections and rebuilds. |
| ML-N3 | Order a day's board (`#board`) by name ascending, then submission time, then stable slug for an exact tie. Exclude votes, public counts and ranks from the edition and its agent projection. |
| ML-N4 | A human-confirmed receipt precedes paid status and fulfilment. Preserve refunds and prevent duplicate fulfilment on retry. |
| ML-N5 | A saved edition opens offline and shows its edition date and connection state. A failed update preserves the last complete edition. |
| ML-N6 | Author the directory's copy, data, code and assets locally or consume licensed shared-owner inputs at their pins. The list and map run from product-owned records and bundled geometry; the opt-in online view of ML-N16 is the one exception. |
| ML-N7 | Unknown cost, entitlement or headroom blocks the affected provider action. Exhaustion must refuse service at $0. |
| ML-N8 | A social link is a text URL supplied by the founder. Opening the listing never fetches platform content. |
| ML-N9 | Record consent for each business-supplied photo, text or link. On withdrawal, suppress the item in the next published snapshot. An offline device receives removal when it next updates. |
| ML-N10 | Browse state (filters, map area, sort, list-collapse, preview drawer, comparison tray, nearby-distance mode, category-badge toggle, camera, shortlist) stays on the device; unopted visits write zero comparison storage keys and clearing calls `removeItem`. No browse feature sends an event, identifier or query to a server, except the tile requests of the opt-in online view (ML-N16). |
| ML-N11 | Each browse and agent capability has one owner: viewport, bounds, grouping, route-walk and URA boundary-containment/nearest maths (`./boundaries`) in Geo, markers, badges, route callouts, previews, panels, sheets and comparison/inspector layouts in the Design System, filter trees and record-link codecs in Base, live external public/open-data APIs in Gateway, offer/readiness math in Commerce, and launch phrase, shortlist, comparison, sort and snapshot MCP/WebMCP route projections in the consumer. Forbid a conflicting, duplicate or overriding variant of any owner capability. |
| ML-N12 | Readiness outputs are planning aids. Each rule row carries an official-source reference and a last-checked date, each output states its assumptions and a planning-aid notice, an out-of-date rule blocks delivery, and a person reviews every output. No output states a legal, licensing, tax or financial conclusion as fact. |
| ML-N13 | Pre-opening data (unit address, lease terms, quotes, cash figures) and area history records are private to the founder and operator. Exclude them from the public snapshot and agent results. Delete on request. |
| ML-N14 | An area snapshot uses product-owned records or licensed inputs only, states its coverage and as-of date, and contains no foot-traffic, demographic, rent or revenue figure. It fetches nothing from a platform (ML-N8). |
| ML-N15 | A shareable browse link (ML-F20, ML-Q17, ML-F35, ML-F39) carries only public view state: `view`, published `listing` ID, `area`, `category`, `since` and `q`. It never carries shortlist, comparison, preview-drawer, nearby-distance/badge toggles, sort, list-collapse, camera, online-map, device or private data, and opening it sends nothing to a server (ML-N10). |
| ML-N16 | Opening a business on the map keeps the offline directory as the default. One online view (`2d-modern`, ML-Q21) loads only on the visitor's tap after disclosing host (`tiles.openfreemap.org`) and ~1–2 MB size, sending tile requests only to that policy-pinned host with no event, identifier or shortlist data, storing nothing, falling back to offline on failure, and naming OpenFreeMap, OpenMapTiles and OpenStreetMap contributors. Any outbound OpenStreetMap link stays a text link on `#listing/<id>` followed only on visitor action. |

**Migration from v0.1.0.** Continue reading committed records with legacy `votes` values while omitting them from all public projections, controls, totals, ranks and ordering across browser and agent routes, preserving dated archive links, permanent slugs and offline edition upgrades. Existing featured flags or draft assessments cannot serve as Opening Pack receipts.

### Components and shared owners — reference implementation

[Owner pins](owners.json) bind assets read by the [build adapter](scripts/owners.mjs). The lifecycle executable is pinned separately in [package.json](package.json) and [package-lock.json](package-lock.json). The source references in frontmatter identify the exact revisions. Shared-owner changes require their own admission.

| Component | Owner and current reuse | Responsibility or gap |
|---|---|---|
| ML-C1 · Launch domain | `msme-launch` validates committed records, ordering and directory sort options. [Domain rules](src/launches.mjs) | Board ordering (ML-N3), directory/map sort (ML-F32), consent-aware listing links and private pack tracking. ML-V1, ML-V3, ML-V5, ML-V6, ML-V9, ML-V30. |
| ML-C2 · Records and views | `agentic-base` (`dadc550e`) Table/Matrix/Kanban/Calendar views and `createRecordLinkCodec` (`filters` support). [Snapshot](scripts/snapshot.mjs) · [Curator views](scripts/curate.mjs) · [Selection links](web/selection-link.mjs) | One record identity across views, alternatives, landing/browse-brief handoffs and multi-filter shareable browse links. ML-V2, ML-V4, ML-V5, ML-V18, ML-V32, ML-V36. |
| ML-C3 · Browser interface | `agentic-design-system` (`4d5e4b83` incl. #150: `mountBottomSheet`, `createMapPanel`, `setMapMarkerPreview`, `setMapMarkerBadge`, `createMapRouteCallout`, `createComparisonTray`, `.agentic-inspector-drawer`); `agentic-graph` (`ebe317d8`) Toolbar/Mission references. [App](web/app.mjs) · [Dashboard](web/dashboard.mjs) · [Build](scripts/build.mjs) | Board & map/directory briefs (`ML-F35`, `ML-F39`), list, `Saved` filter, sort, micro-actions (`ML-F34`), `.agentic-inspector-drawer` `#detail-drawer` (`ML-F36`), `.agentic-comparison-tray` `#comparison-tray` (`ML-F37`), multi-viewport ergonomics, form `id`/`name` hygiene, `<600`-line modules (`ML-F41`) and the category chip row (`ML-F42`). ML-V1, ML-V2, ML-V7, ML-V12, ML-V19, ML-V25–ML-V39. |
| ML-C4 · Maps | `agentic-geo` (`0c4dd24` incl. #28 & #29: `geographicBounds`, `isPointInMapViewport`, `groupScreenPoints`, `openStreetMapPointLink`, `polylineLengthMeters`, `polylineMidpoint`, `estimateWalkingMinutes`, `offline-directory`/`2d-modern`); `agentic-graph` (`ebe317d8`) pins MapLibre. [Map](web/map.mjs) | Offline-default map, opt-in `2d-modern` secondary (#32), distinct-point `fitBounds` zoom-to-separate (ML-V11) with clamped padding, midpoint `.agentic-map-route-callout` (ML-V35), `Nearby distances` (`Walking path`/`Straight-line`, ML-V37), `setMapMarkerBadge` category badges (ML-V38) and SVG fallback. ML-V2, ML-V4, ML-V10, ML-V11, ML-V24, ML-V31, ML-V35, ML-V37, ML-V38. |
| ML-C5 · Intake | `msme-launch` supports operator entry and read-only public routes; `agentic-commerce-os` (`97e30aab`) owns future edge intake contracts. | Public submission and pack requests wait for ML-H1, ML-Q6, $0 limits and replay-safe writes. ML-V5. |
| ML-C6 · Opening Pack | `agentic-commerce-os` (`97e30aab`) offer/checkout contracts; consumer private receipt/refund ledger. [Offer assessment](scripts/offer.mjs) | Manual payment confirmation first; PayNow is a proposed Singapore option; checkout waits for ML-V6 evidence. |
| ML-C7 · Founder recap | `agentic-design-system` (`4d5e4b83`) cards and `agentic-graph` (`ebe317d8`) Agent Mission Dashboard reference. | Manual private recap precedes any founder dashboard; collection and auth remain open. ML-V7. |
| ML-C8 · Agent routes & MCP `v0.2.0` | `msme-launch` (#39 `0ee5d71`, #42 `709afb5`) binds `@today`, `#directory`, `#category`, `#listing`, `#planning-areas` and `/launch` (`concierge-only`) in [src/routes.mjs](src/routes.mjs), [src/planning-areas.mjs](src/planning-areas.mjs), [src/mcp-protocol.mjs](src/mcp-protocol.mjs), [scripts/mcp-http.mjs](scripts/mcp-http.mjs) and [web/tools.mjs](web/tools.mjs); `agentic-gateway` (`b7f09173` incl. #89) owns `createResolver` and live open-data MCP connectors; `agentic-geo` (`257a182a` #28) owns `createSgPlanningAreaIndex` (`./boundaries`). | Full parity across `stdio`, loopback `Streamable HTTP` (`/mcp`, `/healthz`), lazy `WebMCP` and `CLI` (`2026-07-28` + `2025-11-25`, `--profile all|directory|spatial`, `MSME_EDITION=live|sample` + `edition?: "live" | "sample"`, 3 read-only tools + 4-boolean `ToolAnnotations` + `{content, structuredContent}`, 2 resources, 1 prompt, [SKILL.md](skills/msme-launch/SKILL.md), [server.json](server.json) and plugin manifests outside `dist/`); SME care hand-off deferred. ML-V8, ML-V14. |
| ML-C9 · Readiness templates | `msme-launch` rule tables and templates; `agentic-base` Calendar view optional. Proposed; none exists. | Author rule tables, templates and `rule-stale` check before ML-H5. ML-V15. |
| ML-C10 · Area snapshot | `agentic-geo` distance plus ML-C2 alternatives logic and private history records. Proposed; none exists. | Add private opened/closed history records and snapshot check under ML-Q15. ML-V17. |

**Shipped reuse summary (rounds 3 to 8, rev 0.4.0 to 0.11.0).** Rounds 3–6 reused Geo `isPointInMapViewport`, `groupScreenPoints` (#24), `openStreetMapPointLink` (#25), `tryOpenOfflineDirectory`, `openMapLibreView` and `2d-modern` (#32 `c540794`), Design System `createMapGroupMarker` (#143), `mountBottomSheet` (#144) and `createMapPanel` `onDismiss`/touch rules (#145), and Base `selectRecords`/`createRecordLinkCodec` (`3fbde9c`) across `msme-launch` #21, #23, #29–#32. Round 7 (`agentic-os` #811 `57d2133`, `agentic-design-system` #146 `ca3a2ac`, `agentic-base` #144 `66524a4`, `msme-launch` #35 `c2af3ed` + #34 `916116a`) added sheet pointer drag, `createMapPanel` list-collapse toggle, `createMapGroupMarker` `onActivate` zoom-to-separate, `setMapMarkerPreview`, Base multi-filter `createRecordLinkCodec`, consumer `Saved` filter, `#sort` and `web/listing-view.mjs`. Round 8 (`agentic-os` #821 `6ffb6a3` + #820 `cbf17d5`, `agentic-geo` #28 `257a182` + #29 `b0e9def`, `agentic-design-system` #150 `ac00a39a`, `agentic-gateway` #89 `481d1c9`, `agentic-commerce-os` #360 `f2acab8`, `msme-launch` #37–#43 `0ee5d71`/`709afb5`/`0d2a562`/`28f495f`) shipped progressive-disclosure `software-forensics`, `polylineLengthMeters`/`polylineMidpoint`/`estimateWalkingMinutes`, `setMapMarkerBadge`/`createMapRouteCallout`/`createComparisonTray`/`.agentic-inspector-drawer`, `#board-discovery`, `registerCardActions`, `#detail-drawer`, 3-business `#comparison-tray`, `80 m/min` walk callouts, and MCP `v0.2.0` + 7-owner convergence.

**Round 9 reuse & convergence record (rev 0.12.0).** Converges all seven `owners.json` pins (`8d8763bc`, `ac00a39a`, `dadc550e`, `257a182a`, `ebe317d8`, `b7f09173`, `97e30aab`) and replaces transitional Round 8 helpers in `msme-launch` PR #44 (`a488186`):

| Capability | Centralized owner, export and pin | Disposition and smallest delta | Check |
|---|---|---|---|
| Converged owner pins & upstream UI/Geo primitives (ML-F36–ML-F38, ML-F41) | `agentic-design-system` `site/map-panel.js`, `site/collection-layout.{js,css}` (`4d5e4b83`); `agentic-geo` `src/routes.mjs` (`0c4dd24`); `agentic-os` (`8d8763bc`); `agentic-base` (`dadc550e`); `agentic-graph` (`ebe317d8`); `agentic-gateway` (`b7f09173`); `agentic-commerce-os` (`97e30aab`) | **`reuse` at converged pins + consumer wiring.** Extract `site/collection-layout.js` (`collection-layout-owner`) and `src/routes.mjs` (`geo-routes`) in `scripts/owners.mjs`/`scripts/build.mjs`; replace consumer walk/tray/drawer wrappers with `createMapRouteCallout` (`polylineMidpoint`), `setMapMarkerBadge` (`#map-badges-toggle`), `createComparisonTray` and `.agentic-inspector-drawer` (`0` `.agentic-*` CSS overrides). | ML-V33–ML-V35, ML-V38 (`test/round8.mjs`, `test/round9.mjs`) |
| On-map & directory plain-language discovery brief (ML-F39) | `agentic-base` `createRecordLinkCodec` (`dadc550e`) + `msme-launch` `web/browse-brief.mjs`, `src/phrase.mjs` (`a488186` PR #44) | **`reuse` + consumer wiring.** Mounts `#browse-discovery` (`input[type="text"]#browse-brief-input`, `examplePhrases`, zero-digit `phraseFilters` preview, `Apply brief`) in `.feed` on `#map`/`#directory`, keeping `#search` as sole `searchbox`. | ML-V36 (`test/round9.mjs`) |
| Walking-path vs straight-line nearby connectors & drawer handoff (ML-F40) | `agentic-geo` `sphericalDistanceMeters`, `polylineMidpoint`, `estimateWalkingMinutes` (`0c4dd24`) + `agentic-design-system` `createMapRouteCallout` (`4d5e4b83`) + `msme-launch` `web/listing-view.mjs`, `web/map-session.mjs`, `web/map.mjs`, `web/detail-drawer.mjs` | **`reuse` + consumer wiring.** Adds `Nearby distances` + `Walking path`/`Straight-line` peer connectors and midpoint callouts on `#map` (preserving saved street polylines) plus `direct` vs `saved walk` labels and `Walk on map` in `#detail-drawer`. | ML-V37 (`test/round9.mjs`) |
| Multi-viewport coexistence, form/canvas hygiene & structural URL allowlist (ML-F41) | `msme-launch` `web/style.css`, `web/directory.css`, `web/index.html`, `web/app.mjs`, `web/map.mjs`, `scripts/check-budgets.mjs`, `test/url-allowlist.test.mjs` (`a488186` PR #44) | **`consumer-only` layout/budget rules.** Insets `#comparison-tray` beside `#detail-drawer` at `>=769 px`, reveals `half`-sheet cards at `<=768×<=560 px`, sets `id`/`name` on all form controls (incl. calendar popovers), clamps `fitBounds` padding, and enforces a tracked-file URL/GitHub-owner allowlist without hardcoded forbidden tokens. | ML-V38 (`npm run check`, `test/url-allowlist.test.mjs`, `test/round9.mjs`) |

**Duplicate and conflict guard (ML-N11).** Consumer stylesheets never redefine or override `.agentic-toolbar*`, `.agentic-floating-panel*`, `.agentic-panel-*`, `.agentic-menu*`, `.agentic-calendar*`, `.agentic-map-route-callout*`, `.agentic-comparison-tray*` or `.agentic-inspector-drawer*` owner selectors; `scripts/check-budgets.mjs` enforces only `<600` lines/file, `<500,000` B/chunk and the structural URL/GitHub-owner allowlist across tracked files. No check scans stylesheets for owner selectors, so this rule is held by review; `web/style.css` and `web/directory.css` set layout only on a few owner classes.

### Flows

**ML-D1 · Journey stage map · flowchart LR · v3, 2026-12-03.** A founder can use a free launch or buy help, and the curator controls publication in both cases.

```mermaid
flowchart LR
  F[Founder supplies opening and consent] --> Q[Curator reviews and schedules]
  F --> P[Optional Opening Pack]
  P --> Q
  Q --> B[Dated board]
  B --> L[Permanent listing]
  L --> V[List and map directory]
```

**ML-D2 · User workflow · sequenceDiagram · v3, 2026-12-03.** A human-confirmed receipt starts manual pack fulfilment, while launch approval stays with the curator.

```mermaid
sequenceDiagram
  participant F as Founder
  participant O as Operator
  participant C as Commerce record
  F->>O: Request pack and supply intake
  O->>C: Verify payment and bind receipt to pack
  C-->>O: Confirm paid state once
  O->>F: Deliver launch materials within 48 hours of complete intake
  O->>F: Send private recap after seven days
```

**ML-D3 · Data flow · flowchart LR · v3, 2026-12-03.** The current build reads committed records, and any future intake must pass deduplication and moderation before entering the snapshot.

```mermaid
flowchart LR
  E[Optional edge log] -.-> Q[Curator]
  Q --> R[Committed launch records]
  R --> S[Public field projection and snapshot]
  S --> W[Board, list and map]
  S --> A[Read-only agent routes]
  W --> O[Last complete device edition]
```

**ML-D4 · Topology · flowchart LR · v3, 2026-12-05.** The browser reads the static edition and its map locally. The optional edge writer would keep requests private, and the opt-in online map (dotted) is the only path to a third-party host, taken on the visitor's tap.

```mermaid
flowchart LR
  B[Browser] --> H[Static edition]
  B --> D[Device cache]
  H --> G[Bundled map assets]
  B -.-> E[Optional edge intake]
  E -.-> S[Private request log]
  B -.->|visitor taps Online map| T[Tile host]
```

**ML-D5 · Browse journey · flowchart LR · v5, 2026-12-06.** A visitor enters from `#board-discovery`, `#browse-discovery` or filters, scans list and map with optional category badges and route/nearby callouts, previews inline or compares up to three businesses locally without drawer overlap, and reaches a listing or shortlist.

```mermaid
flowchart LR
  P[Board or browse brief, phrase, filters or Saved] --> F[Shared filter and sort state]
  F --> M[Map with pins, badges and walk or nearby callout]
  M -->|map-area on| L[List of listings in view]
  F -->|map-area off| L
  M --> G[Group zooms or lists]
  G --> D[Inline preview or full listing]
  L -->|hover preview| M
  L --> D
  D --> C[Device shortlist or 3-item compare]
```

**ML-D6 · Pre-opening journey · flowchart LR · v1, 2026-12-04.** A founder before a lease buys a person-delivered readiness output, may list as Opening soon, and the listing becomes a launch on its date.

```mermaid
flowchart LR
  U[Founder before lease or fit-out] --> I[Private intake]
  I --> Y[Human-confirmed payment]
  Y --> R[Operator prepares from rule tables]
  A[Recorded area history] --> R
  R --> K[Reviewed delivery]
  K --> S[Opening soon listing]
  S --> B[Dated board on launch date]
```

Flow classification: ML-F10–ML-F14, ML-F20–ML-F25 and ML-F26–ML-F42 use user journey ML-D5; data stays device-local or in same-document public links under ML-N10/ML-N15 (no ML-D3 change); topology is ML-D4 (one dotted opt-in tile-host edge under ML-N16); workflow and orchestration/harness flows are inapplicable (zero human hand-offs or model calls). ML-F16–ML-F18 use journey ML-D6 and ML-D2's manual hand-off pattern, keeping private data off ML-D3 under ML-N13, with ML-D4 unchanged and zero model calls.

| Diagram | Node inventory | Implementation boundary | Criteria |
|---|---|---|---|
| ML-D1 | F founder, Q curator, P pack, B board, L listing, V directory | Hosted edition serves board and directory; paid service and founder handoff await pilot evidence. | ML-V1, ML-V2, ML-V5, ML-V6 |
| ML-D2 | F founder, O operator, C commerce record | Private ledger supports manual confirmation and delivery; awaits first real pilot transaction. | ML-V6, ML-V7 |
| ML-D3 | E edge log, Q curator, R records, S snapshot, W web views, A agent routes, O offline edition | Local flows use committed records; dotted edge is proposed. | ML-V1, ML-V2, ML-V5, ML-V8 |
| ML-D4 | B browser, H static edition, D device cache, G map assets, E edge intake, S private log, T tile host | Static path and opt-in tile host (#32 `c540794`) run locally; edge intake remains proposed. | ML-N5, ML-N7, ML-N16 |
| ML-D5 | P brief/phrase/filters/Saved, F filter/sort state, M map/badges/callout, L list, G group, D preview/listing, C shortlist/compare | Shipped through round 8 (#40 `0d2a562`, #43 `28f495f`) and built in round 9 (PR #44 `a488186`), verified at 360, 640×425 and 1280 px online, offline and without WebGL. | ML-V10–ML-V14, ML-V18–ML-V38 |
| ML-D6 | U founder, I intake, Y payment, A area history, R preparation, K delivery, S Opening soon, B board | Proposed; templates and records planned (ML-C9, ML-C10). | ML-V15–ML-V17 |

### Build plans

**Rounds 3 to 8 (shipped on `main`).** Disjoint single-owner lanes at $0 spend from the 36,045 initial gzip B baseline (`6054361`, #14): Round 3 (#143, #24, #21, #23; +4,110 B); Round 4 (#144 `b10ddf2`, #29 `85c9d55` +1,601 B, #30 `14a9bd0` +507 B to 40,186 B); Round 5 (#25 `187253a`, #145 `e30a5b3`, #31 `c073626` +380 B to 40,566 B); Round 6 (#32 `c540794`, +462 B to 41,028 B; R6-3 joins ML-H4); Round 7 (`agentic-os` #811 `57d2133`, `agentic-design-system` #146 `ca3a2ac`, `agentic-base` #144 `66524a4`, `msme-launch` #34 `916116a`, #35 `c2af3ed`, #36 `0be54d4`, +1,959 B to 42,987 B sample / 41,096 B live); Round 8 (`agentic-os` #821 `6ffb6a3` + #820 `cbf17d5`, `agentic-geo` #28 `257a182` + #29 `b0e9def`, `agentic-design-system` #150 `ac00a39a`, `agentic-gateway` #89 `481d1c9`, `agentic-commerce-os` #360 `f2acab8`, `msme-launch` #37 `6cf5238`, #38 `a4a9170`, #39 `0ee5d71`, #41 `44165e3`, #42 `709afb5`, #40 `0d2a562` and #43 `28f495f`, 48,962 B sample / 47,035 B live, largest chunk 366,072 B).

**Round 9 (rev 0.12.0).** Two disjoint lanes at $0 platform spend from `28f495f` (48,962 B sample / 47,035 B live baseline):

| Step | Lane and scope | Caps | Measured outcome and exit gate |
|---|---|---|---|
| R9-1 | `msme-launch` PR #44 (`a488186`, 20 disjoint `CLASS_BEHAVIORAL` paths): converge 7 `owners.json` pins (`8d8763bc`, `ac00a39a`, `dadc550e`, `257a182a`, `ebe317d8`, `b7f09173`, `97e30aab`), adopt `createMapRouteCallout` + `setMapMarkerBadge` + `createComparisonTray` + `.agentic-inspector-drawer`, add `web/browse-brief.mjs` (`ML-F39`), `Nearby distances` (`ML-F40`), `1280 px` / `640×425` ergonomics, form `id`/`name`, clamped `fitBounds`, `scripts/check-budgets.mjs` URL allowlist, `test/url-allowlist.test.mjs` & `test/round9.mjs` | ≤200,000 B initial gzip, <500,000 B/chunk, <600L/file (`web/app.mjs` <500L) | **52,458 B sample / 50,599 B live** initial gzip, largest chunk **366,072 B**; `npm run check` (`test/url-allowlist.test.mjs` + MCP parity) and `npm run check:browser` (`360×850` coarse & fine, `640×425`, `1280×850`, offline and SVG fallback) green. |
| R9-2 | `msme-launch` PRD `0.12.0` (`prd-tad-adr-mvp-gtm-msme-launch.md` single-file lane): record merged Round 8 (`0d2a562`, `28f495f`, `ac00a39a`), converged 10-repo `source_docs` (`guideline_revision: "3.5.2"`), and Round 9 (`ML-P40`–`ML-P42`, `ML-F39`–`ML-F41`, `ML-V36`–`ML-V38`, `ML-A27`) | <600L (`<=592L`), ≤128,000 B | `42+` 40-hex `source_docs` resolved via `git cat-file -e`, `readiness-proof.mjs` `0` claims/issues, `planning-artifact-conformance.mjs` `0` findings. |

**Gates and stops.** ML-F12 and ML-F21 remain gated by ML-H4 (revert #35/`owners.json` sheet wiring if <3/5 pass; revert PR #44 or #40 to roll back Round 9 or Round 8). Stop any lane exceeding its time/byte/line cap or failing to reduce `blocker` findings across two consecutive cycles (max 3 alignment cycles).

### Failure, accessibility and operating budgets

| Condition | Required behaviour |
|---|---|
| Edge intake is closed, offline or at quota | Keep read access to the saved edition. Return `concierge-only` for `/launch`. A future writer reports `intake-unavailable` or `quota-exhausted` and acknowledges only a durable write. |
| A submission is retried or two operators act on one pack | Reuse request identity and apply a conditional state transition. Preserve receipt, open fulfilment once and log any refund. |
| Map assets, online tiles or coordinates are unavailable | Preserve keyboard-accessible list, `#detail-drawer` and `#comparison-tray`; blocked or offline `Online map` falls back to `offline-directory` with a notice; distinguish unlocated, failed-map and empty-filter states. |
| A link fails validation or the founder withdraws consent | Hide the link, notify the operator and rebuild. Exclude internal consent records from public and agent results. |
| WebGL is unavailable for grouping, online map or phone sheet | Hide `#online-map`; the SVG fallback (including `.agentic-map-route-callout`) and list keep every listing reachable. Group markers and the sheet are progressive enhancements. |
| Shortlisted or compared listing withdrawn, or storage cleared | Drop withdrawn slugs from `shortlist` and `msme-launch.compare` at the next edition; 4th compare attempt announces the 3-business cap without mutating state; `Clear comparison` removes `msme-launch.compare`. |
| Typed phrase matches nothing, or shared link has unknown/withdrawn params | Keep unmatched words as name search and state no label matched; malformed query params parse to `null` and withdrawn/unknown targets open plain view with notice; copy permanent link when share sheet is absent. |
| Readiness rule is stale, delete requested, or area coverage is low | Block delivery with `rule-stale` until re-checked; delete private pre-opening records on request; label low-coverage or unlocated snapshots without estimates. |
| A build or cache update fails | Continue serving the preceding complete snapshot and restore committed inputs for rebuild. |

Use semantic control names, visible keyboard focus, ≥44 × 44 px phone touch targets (≥48 px on sheet handles and group markers) and a list equivalent for every map action. Escape submitted text, keep founder contacts and raw analytics private, and enforce CSP (`connect-src 'self' https://tiles.openfreemap.org` on hosted/sample builds; zero wildcard hosts). Keep every source and planning file strictly below 600 lines, each served chunk below 500,000 B and initial transfer ≤200,000 gzip B, with zero model calls.

## ADR

| ID | Decision | Rationale, consequence and revisit |
|---|---|---|
| ML-A1 | Build a daily static, offline-readable edition. Defer the single free-tier edge writer. | Static path runs locally; human intake suffices for the first ten founders. Revisit after ML-H1, ML-Q6 and hard-zero provider gates close. |
| ML-A2 | Reuse each owner's exact revision and keep launch-specific policy in the consumer. | Shared owners cover views, UI, map math, resolver and commerce contracts. Revisit ML-Q1 only when an eligible renderer export exists. |
| ML-A3 | Build an original dated board, category browse, archive, founder notes, opening offers, nearby alternatives and synchronized list/map. | Consented records or labelled fictional fixtures, original presentation and licensed local assets. Validate with ML-H2. |
| ML-A4 | Concierge launches and manual pack fulfilment precede public intake and checkout. | Tests eligibility, pain and WTP at $0 before building forms; ten of 30 submissions open the public-form decision. |
| ML-A5 | Remove voting, public counters, ranking and awards. Keep a stable declared order on `#board` and a private recap. | Popularity signals require traffic and abuse controls first; supersedes v0.1.0 votes/featured slots. Revisit after ML-H2 and ML-H3. |
| ML-A6 | Allow founder-supplied social URLs as consented text link-outs with removal on request. | Meets discovery without fetching platform content (ML-N8). Revisit embeds/APIs only after ML-H2 and ML-Q6/ML-Q8. |
| ML-A7 | Build pin grouping, group markers and phone sheet in Geo and the Design System, consumed at exact pins. | Rejects consumer-only map math/CSS (ML-N11) and engine canvas clustering (loses accessible DOM pins and SVG fallback). |
| ML-A8 | Keep the shortlist on the device with no account and no Database record. | Meets ML-P12 at $0 with zero personal data; cross-device sync is `Won't` until ML-H2 proves repeat visits. |
| ML-A9 | Resolve typed phrases by exact match against published category and area labels on Base `selectRecords` with zero model calls. | Deterministic, $0 and identical across browser and agent routes; drops R3-2 Gateway build. Revisit fuzzy matching after ML-H4. |
| ML-A10 | Superseded by ML-A13 (rev 0.7.0). Kept per-listing deep links out of v0.4.0. | `#listing/<id>` already existed; ML-A13 reuses that permanent slug without changing ML-N2. |
| ML-A11 | Sell a human-delivered Readiness Check to pre-opening founders before the launch pack or new code. | Pre-lease errors carry the highest cost, need no live board listings, and must be unit-specific under ML-N12/ML-Q13. Revisit after ML-H5. |
| ML-A12 | Build the area snapshot from product-owned records and licensed inputs only; defer vendor feeds, scraping and foot-traffic data. | Reuses ML-F4 and Geo distance at $0 under ML-N6/ML-N8, disclosing coverage on every snapshot. Revisit after ML-H5 and ML-Q15. |
| ML-A13 | Encode `#map` and `#directory` selections with Base `createRecordLinkCodec` rather than a consumer query parser. | Preserves single-owner link encoding (ML-N11); extended for multi-filter links in ML-A21 (closing ML-Q17). |
| ML-A14 | Put the phone sheet controller (positions, handle, keyboard steps, Escape, focus return) in the Design System. | Prevents a second consumer sheet controller; extended with vertical pointer drag in ML-A20. |
| ML-A15 | Add no guided tour, no visible result count and no canvas-only pins. | Avoids focus-trapping overlays on phones, preserves ML-A5 and keeps DOM pins keyboard-accessible. |
| ML-A16 | Superseded by ML-A19 (rev 0.9.0). Built maps hand-off as a Geo link export (`#25`) with web map link as default. | `openStreetMapPointLink` stays on `#listing/<id>` only; offline directory became default. |
| ML-A17 | Put engine map zoom touch-target sizing and selection Escape (`onDismiss` via `isDismissEscape`) in Design System `map-panel`. | Keeps pin/panel sizing and Escape guards in one owner rather than consumer CSS overrides. |
| ML-A18 | Keep explicit "Locate on map" buttons instead of whole-card buttons, keep map-area off by default, and exclude result counts. | Avoids nested `<button>` accessibility defects observed in REF-A; recheck map-area default in ML-H4 (ML-Q19). |
| ML-A19 | Open a business on the offline directory by default and Geo `2d-modern` (`tiles.openfreemap.org`) on opt-in tap; demote OpenStreetMap link to `#listing/<id>`. | Implements ML-Q18 ruling in #32 (`c540794`) with zero Geo/Design System forks, one CSP host and explicit ML-N16 disclosure. |
| ML-A20 | Extend `agentic-design-system` (`ca3a2ac`) for sheet pointer drag, `createMapPanel` list-collapse toggle, `createMapGroupMarker` `onActivate` hook and `setMapMarkerPreview` / `[data-agentic-preview="true"]`. | Closes ML-F12/ML-F21 drag, ML-F30 desktop full-map toggle, ML-V11 distinct-point zoom-to-separate and ML-F33 card-to-pin preview in the shared UI owner (ML-N11). Revisit after ML-H4. |
| ML-A21 | Extend `agentic-base` `createRecordLinkCodec` (`66524a4`) with optional validated `filters` (`category`, `q`, `since`) to close ML-Q17. | Keeps one canonical UTF-8/identifier-checked codec across views, preserves `#map?area=...&listing=...` compatibility, and excludes private/device state (ML-N15). |
| ML-A22 | Implement `Saved` shortlist filter toggle (ML-F31) and `#directory`/`#map` sort selector (ML-F32) in the consumer, keeping `#board` locked to ML-N3 and splitting `web/app.mjs` below 600 lines. | Shortlist slugs and launch sort semantics are product domain rules (`src/launches.mjs`, `web/shortlist.mjs`) with zero public counts (ML-A5), zero server writes (ML-A8) and strict `<600`-line modularity. |
| ML-A23 | Mount `#board-discovery` in `DashboardCanvasLayout` `overview` (`web/dashboard.mjs`), handing off via `phraseFilters` and `createSelectionLinks` to `#map?...` and `#directory?...` (ML-F35). | Bridges landing visitors directly into filtered map/directory views with zero digits/counts (ML-A5), zero model calls (ML-A9) and `input[type="text"]` preserving `#search` `searchbox` uniqueness. |
| ML-A24 | Add `#detail-drawer` inline preview (ML-F34, ML-F36) and a bounded 3-business device-local `#comparison-tray` / `table.comparison-table` (ML-F37), superseding the prior comparison deferral under strict ML-N10/ML-N15 rules. | Keeps map/directory context intact on `Escape`, writes zero `localStorage` bytes before opt-in, calls `removeItem` on clear, leaks nothing to URLs, and aligns with `agentic-design-system` #150 (`ac00a39a`) primitives without overriding `.agentic-*` selectors. |
| ML-A25 | Land spherical polyline and walking-time helpers (`80 m/min`) in `agentic-geo` PR #29 (`b0e9def`), surface pointer-events-safe route walk callout across WebGL and SVG fallback in PR #40 (`0d2a562`, ML-F38), and converge `owners.json` pins in Round 9 (`ML-A27`). | Preserved disjoint `writePaths` across concurrent Round 8 ADLC lanes while centralizing reusable geo/UI contracts in their upstream owners first. |
| ML-A26 | Ship MCP `v0.2.0` parity (`stdio`, loopback stateless `Streamable HTTP` `/mcp` + `/healthz` with `<=256 KiB` cap and `Origin`/`Host` guard, lazy `WebMCP`, `CLI`, `--profile all|directory|spatial`, `MSME_EDITION=live|sample` + per-call `edition?: "live" | "sample"` stamping `fictionalSample` or `emptyLiveEdition` + `hint`, 3 read-only tools + 4-boolean `ToolAnnotations` + `{content, structuredContent}`, resources, prompt, `skills/msme-launch/SKILL.md` and `server.json`/plugin manifests outside `dist/`) on `main` (`#39` `0ee5d71`, `#42` `709afb5`), delegating URA polygon math to `agentic-geo` `./boundaries` (`#28` `257a182`) and keeping live external open-data APIs in `agentic-gateway` (`#89` `481d1c9`). | Closes `ML-V8`/`ML-V14` out of the box on `main` while keeping `data/launches.json` strictly `[]`, zero runtime npm deps, zero consumer polygon math (`ML-N11`) and zero live public-API fetches inside `msme-launch`, preserving pure static Cloudflare Pages `dist/` at `$0` under `<200 kB` gzip and enforced single-tile-host CSP (`ML-N3`/`ML-A5`/`ML-N6`/`ML-N8`/`ML-N10`/`ML-N16`/`ML-F19`). |
| ML-A27 | Converge all seven `owners.json` pins (`8d8763bc`, `ac00a39a`, `dadc550e`, `257a182a`, `ebe317d8`, `b7f09173`, `97e30aab`), adopt upstream `createMapRouteCallout`, `setMapMarkerBadge`, `createComparisonTray` and `.agentic-inspector-drawer` directly, mount `#browse-discovery` (`input[type="text"]`) on `#map`/`#directory` (ML-F39), add `Nearby distances` (`Walking path`/`Straight-line`) + `#detail-drawer` `Walk on map` (ML-F40), inset `#comparison-tray` beside `#detail-drawer` at `>=769 px`, compact `<=560 px` short viewports, enforce form `id`/`name` + clamped `fitBounds`, and enforce a structural URL/GitHub-owner allowlist in `check-budgets.mjs` (ML-F41, PR #44 `a488186`). | Eliminates transitional consumer wrappers (`0` `.agentic-*` overrides, ML-N11), keeps `#search` as sole `searchbox` and `#map-panel` header height unchanged at `360 px`, keeps `package.json` + new test suites in `CLASS_BEHAVIORAL` (`escalates: false`), and blocks unallowlisted domains structurally without hardcoding forbidden strings. |

## MVP

The minimum slice is ML-F1, ML-F2, ML-F5 and ML-F6. The pre-opening pilot adds ML-F16, delivered by hand from templates before any code. Development checks cover the complete technical flow using fixtures. The public surface has passed production readback. The delivered rating for the whole slice remains limited by the first genuine founder handoff, confirmed payment and delivery. [Release and verification evidence](docs/handoff.md)

| Criterion | Evidence at the verified source revision | Next evidence |
|---|---|---|
| ML-V1 | Local and offline tests verify declared alphabetical board order, permanent slugs, dated boards and v0.1 upgrade. | First approved real launch |
| ML-V2 | Hosted sample and local checks verify list search, markers and unlocated listings at 360 and 1280 px; production passes empty-state and offline checks. | Physical-device use and a real listing |
| ML-V3 | Independent decoder verified fixture review URL in QR; link requires consent. | Founder-approved destination |
| ML-V4 | Automated checks cover same-category alternatives, radius, ordering and five-result cap. | Real nearby listings |
| ML-V5 | Public projection tests cover moderation, dates, consent and absence of vote endpoints; private ledger records rejection reasons. | Curator's first live decision |
| ML-V6 | Offline form and private ledger verify intake, matched payment, idempotent delivery and refunds. | Verified settlement and 48-hour delivery |
| ML-V7 | Private seven-day recap isolates businesses and deduplicates observations in fixture tests. | Measurement consent and founder delivery |
| ML-V8 | `CLI`, `MCP stdio` (`live` + `MSME_EDITION=sample` + per-call `edition`), loopback stateless `Streamable HTTP` (`/mcp` + `/healthz`, `<=256 KiB`, `Origin`/`Host` guard) and lazy `WebMCP` agree across `2026-07-28`/`2025-11-25`, `--profile all|directory|spatial`, `query_launch_directory` (`phrase`/`sort`/filters), `get_launch_listing` (`walks`/`alternatives`), `list_planning_areas` (55 URA areas + `agentic-geo` `./boundaries` `point` lookup), resources, prompt, `SKILL.md` and manifests (#39 `0ee5d71`, #42 `709afb5`). | Additional native hosts & real pilot records |
| ML-V9 | Link tests cover approved hosts, consent, withdrawal and zero external requests on view. | Operator approval of production social hosts |
| ML-V10 | Positive pan-and-compare check passes in `npm run check:browser` at 360 and 1280 px, offline and without WebGL (#21). | Real-phone validation under ML-H4 |
| ML-V11–ML-V14 | Shipped on `main` (#21, #23, #24, #143, #146 `ca3a2ac`, #35 `c2af3ed`): distinct-point `fitBounds` zoom-to-separate (ML-V11) and pointer-drag sheet snapping (ML-V12). **Not yet validated on a real phone.** | ML-H4: five moderated phone sessions |
| ML-V15–ML-V17 | Not started; `spec-complete` only. | Rule tables/templates (ML-C9) and area history (ML-C10) |
| ML-V18–ML-V23 | Shipped on `main` (#144, #29, #30, Base #144 `66524a4`, #35 `c2af3ed`): multi-filter `area`/`category`/`since`/`q`/`listing` links, sheet pointer drag and walking-path labels. **Not validated on a real phone.** | ML-H4 moderated phone sessions |
| ML-V24–ML-V31 | Shipped on `main` (#31 `c073626`, #32 `c540794`, #146 `ca3a2ac`, #35 `c2af3ed`): offline-default + opt-in `2d-modern` map, 44/48 px touch scan, selection Escape, skip links, desktop full-map toggle, `Saved` filter, `#sort` and card ↔ pin preview. | R6-3 live host/phone check and ML-H4 |
| ML-V32–ML-V35 | Shipped on `main` (#40 `0d2a562`, #43 `28f495f`, `agentic-geo` #29 `b0e9def`, `agentic-design-system` #150 `ac00a39a`), verified by `30/30` domain/MCP/budget tests and `test/round8.mjs` at 360 and 1280 px, offline and SVG fallback: `#board-discovery` handoff (ML-V32), `#detail-drawer` inline preview + `Escape` focus/selection preservation (ML-V33), 3-business device-local `#comparison-tray` with zero unopted storage writes and `removeItem` clear (ML-V34), and `80 m/min` walk route callout (ML-V35). | Real-phone validation under ML-H4 |
| ML-V36–ML-V38 | Built in Round 9 (PR #44 `a488186`, 7-owner converged `ac00a39a`/`8d8763bc`/`dadc550e`/`257a182a`/`ebe317d8`/`b7f09173`/`97e30aab`), verified by `npm run check`, `test/url-allowlist.test.mjs` and `test/round9.mjs` across `360×850` coarse & fine, `640×425`, `1280×850`, offline and SVG fallback: `#browse-discovery` on `#map`/`#directory` (ML-V36), `Nearby distances` (`Walking path`/`Straight-line`) + `#detail-drawer` `Walk on map` (ML-V37), and upstream `.agentic-map-route-callout`/`.agentic-comparison-tray`/`.agentic-inspector-drawer`/`setMapMarkerBadge`, drawer/tray coexistence, short-viewport ergonomics, form `id`/`name`, clamped `fitBounds` & URL allowlist (ML-V38). | Merge PR #44 and run ML-H4 |

**Five-minute demo.** Enter a brief on `#board` or `#browse-discovery` on `#map`, filter by `Saved`, toggle `Category badges` and `Full map`, preview a listing inline alongside `#comparison-tray`, toggle `Nearby distances` (`Walking path` / `Straight-line`) or a saved walk to inspect its `.agentic-map-route-callout`, open the permanent listing and review QR, and reload offline. [Open the sample edition](https://demo.msme-launch.pages.dev/#map)

### Hypotheses and roadmap

ML-H1 measures founder submissions (10 of 30 in 14 days). ML-H2 measures customer retention (20% seven-day return during 14 days). ML-H3 measures willingness to pay (one confirmed pack among ten offers in 30 days). ML-H4 measures phone browsing (four of five moderated visitors reach a listing within 30 seconds). ML-H5 measures willingness to pay before the lease (one confirmed Readiness Check among ten offers in 30 days). The operator records denominators and dates privately and excludes fixtures.

**Ranked next steps (rev 0.12.0).** 1. ML-H4: five moderated 360 px phone sessions ($0, `docs/ml-h4-phone-test.md` #27), including ML-Q19 (map-area default) and R6-3 (offline vs online map usefulness). 2. Pre-opening Readiness Check pre-sale (ML-H5, needs no live listing once ML-Q6, ML-Q13 and ML-Q16 close) alongside concierge founder outreach (ML-H1, ML-H3). 3. Land Round 9 PR #44 (`a488186`) and this `0.12.0` PRD onto canonical `main`.

| Phase | Smallest increment | Exit or stop | Active budget |
|---|---|---|---|
| 0 · Admission | Reuse the existing product and its registered planning lane. | START admitted this document at the baseline above. | Complete |
| 1 · Concierge board and pack offer | Declared ordering, zero public counters, permanent slugs and manual pack rehearsal. | ML-V1 online and offline; start ML-H1 and ML-H3 after ML-Q2, ML-Q4 and ML-Q6. | 2 build days, $0 |
| 1A · Pre-opening readiness | Prepare rule tables/templates (ML-C9) and area history (ML-C10); offer Readiness Check by hand; add Opening soon (ML-F17) after first paid check. | ML-V15 and ML-V17 on fixtures; start ML-H5; stop paid path after one lower-price retest fails. | 8 active hours, $0; no code before ML-H5 |
| 2 · Directory | Local list/map and bundled geometry. | ML-V2; escalate only a shared renderer export under ML-Q1. | Up to 2 build days if needed |
| 3 · Intake | Public intake after ML-H1, privacy, replay and $0 provider gates pass. | ML-V5; unknown cost or quota blocks activation. | 2 build days after eligibility |
| 4 · Pack checkout | Manual sales first; shared checkout only after a receipt-backed sale. | ML-V6 and ML-H3; stop after one lower-price retest fails. | 1 build day + 30-day window |
| 5 · Listing and follow-up | Review/social links, alternatives, private recap and agent route parity. | ML-V3, ML-V4, ML-V7, ML-V8, ML-V9. | 3 build days after prerequisites |
| 6–9 · Browse rounds 3–6 (done on `main`) | Pin groups, sheet, phrase filter, shortlist (#21, #23, #24, #143); selection links, phone bar, examples, share (#29, #30, #144); touch targets, Escape, skip links (#25, #31, #145); offline default + opt-in `2d-modern` (#32 `c540794`). | ML-V10–ML-V14, ML-V18–ML-V27 passing; phone sheet gated by ML-H4. | Shipped on `main`, $0, 41,028 B at #32 |
| 10 · Comparative browse polish (round 7, done on `main`) | `agentic-os` #811 (`57d2133`), Design System #146 (`ca3a2ac`), Base #144 (`66524a4`), `msme-launch` #34 (`916116a`), #35 (`c2af3ed`), #36 (`0be54d4`). | ML-V11, ML-V12, ML-V18, ML-V19, ML-V28–ML-V31 passing in `test/round7.mjs`. | Shipped on `main`, $0, 42,987 B sample / 41,096 B live |
| 11 · Discovery brief, inline preview, local compare & walk callouts (round 8, done on `main`) | `agentic-os` #821 (`6ffb6a3`) + #820 (`cbf17d5`), Geo #28 (`257a182`) + #29 (`b0e9def`), Design System #150 (`ac00a39a`), Gateway #89 (`481d1c9`), Commerce #360 (`f2acab8`), `msme-launch` #37–#43 (`0ee5d71`, `709afb5`, `0d2a562`, `28f495f`). | ML-V8, ML-V14, ML-V32–ML-V35 passing (`30/30` unit/MCP + 360/1280 px browser checks). | Shipped on `main`, $0, 48,962 B sample / 47,035 B live |
| 12 · Owner primitive convergence, map/directory brief, nearby connectors & allowlist hygiene (round 9) | R9-1 `msme-launch` PR #44 (`a488186`, 7-owner pins `8d8763bc`/`ac00a39a`/`dadc550e`/`257a182a`/`ebe317d8`/`b7f09173`/`97e30aab`, `web/browse-brief.mjs`, `Nearby distances`, multi-viewport/form/fitBounds polish, `test/url-allowlist.test.mjs`, `test/round9.mjs`); R9-2 PRD `0.12.0`. | ML-V36–ML-V38 passing in `test/round9.mjs` & `test/url-allowlist.test.mjs`. Roll back by reverting PR #44. | 0.5 active day, $0, 52,458 B sample / 50,599 B live; ranks below phases 1–4 |

## GTM

- **First segment.** Newly opening or recently opened independent Singapore food and beverage businesses. The founder buys and the local customer browses. Retail, services and additional cities follow evidence from this cohort; the directory is not limited to it (ML-Q22). The pre-opening wedge below also includes non-F&B service businesses.
- **Free offer.** An approved dated launch and permanent directory listing. The founder can share the link or a launch badge. A weekly "new near you" digest page can bring customers back without an email list.
- **Pre-opening wedge.** Promise: "Know your opening date, cash and lease risk for your unit before you sign or renovate." Segment: independent food and beverage and non-F&B service businesses (for example beauty, fitness or tuition; ML-Q14) and first-time operators in Singapore, before a lease is signed or fit-out starts (ML-Q2). Offer: a paid Readiness Check with a private area snapshot, delivered within 48 hours of complete intake and confirmed payment, as a planning aid and not advice. The free Opening soon listing converts to a launch and an optional Opening Pack. Confirm price (ML-Q16), rule sources (ML-Q13), data handling (ML-Q6) and area data (ML-Q15) before the first offer.
- **Pre-opening acquisition.** Find ten candidates through public signals (shopfront signage, teaser accounts, public landlord or mall notices), first-time-operator communities and courses, and community groups. Use each business's public channel, one follow-up on day four, then stop. Candidates from new-opening roundups are already open, so they test the Opening Pack (ML-H3), not the Readiness Check (ML-H5).
- **Pre-opening alternatives.** Free workshops and reports from platforms and agencies, consultants, accountants, landlords and contractors, address-level location reports priced for chains, or doing nothing. Record the founder's current workaround and response to the quoted price.
- **Opening Pack.** The operator prepares the opening-day page, listing and first-review link with QR, and sends one tip to a roundup editor. Coverage is at the editor's discretion. Deliver those materials within 48 hours of complete intake and send the private recap after the seven-day observation. Confirm price, consent and measurement before making the offer.
- **Acquisition.** Source the first ten candidates from new-opening roundups, verify independence and opening date, and use each business's public channel. One follow-up on day four, then stop. Continue to 30 invitations for ML-H1. Community groups, neighbourhood associations and roundup editors are additional channels. ML-Q6 gates outreach and measurement.
- **Buyer alternatives.** Personal social posts, marketplace listings, word of mouth, agency or influencer seeding, platform onboarding or doing nothing. Record the founder's current workaround and response to the quoted price.
- **First dollar and retention.** Record offers, confirmed receipts, refunds and fulfilled packs separately. Distinguish forecast, recognized and collected revenue. Continue if ML-H1 and ML-H2 pass, revisit segment or channel if submissions convert but visits do not, and stop if ML-H1 fails twice. ML-H3 independently governs the paid path.

### Market peers and platform terms — reference implementation

The 2 December 2026 authoring draft recorded these leads from a public scan for discovery interviews or distribution; their traffic, revenue, partnership interest and outreach suitability are unverified.

| Lead type | Singapore | Malaysia, for later research |
|---|---|---|
| Editorial new-opening roundups | Time Out Singapore, Burpple, HungryGoWhere, Sethlui, Honeycombers, Tatler Asia, AsiaOne | Tatler Asia, BURO 24/7, The Smart Local |
| Community discovery | Tekka.sg, Tiong Bahru Kakis | No lead recorded |
| Directories and onboarding | Yellow Pages SG, Listing Singapore, Lookup SG, Grab Full House Mission | Outside the initial scan |
| Additional incumbent channels | Google Maps, Carousell and Shopee were outside the scan | Outside the initial scan |
| Location intelligence and SME analytics | Spotfic, Locus, Symaps, GapMaps, Parrot Social, RFi SME MAP | GapMaps (Malaysia POI) and Parrot Social (ASEAN) |

Candidate social hosts (Facebook, Instagram, Xiaohongshu including `xiaohongshu.com` or `xhslink.com` if approved, and YouTube) share one intake rule: the founder supplies an HTTPS profile, post or page URL and the product shows a text link. Confirm allowed hosts, current terms, short-link destination handling and consent under ML-Q8 before activation. Privacy-enhanced YouTube embeds stay deferred pending consent, terms and page-weight review (ML-A6).

### Pre-opening evidence and location-intelligence services — reference implementation

Observed in a public web scan on 3 and 4 December 2026 (secondary sources; unverified figures, not market sizing).

| Pain or adjacent service | Reported observation or posture | Relevance or gap here |
|---|---|---|
| Licence/fit-out order · upfront cash · survival estimates | Renovating before food-licence layout alignment delays opening 4–8 weeks (association guide); ~S$60,000 upfront on S$15,000/mo rent before renovation & manpower ~30% of opex (news reports); ~30% close within 2 yrs (agency page) vs 57% 5-yr survival (law network study) | Mixed scope/date, unverified; motivates dated licence sequence and cash/break-even sheet |
| Address-level reports (Spotfic, Locus, Symaps) · POI (GapMaps) · SME analytics (Parrot Social, RFi SME MAP) · Platform programmes (Grab Full House Mission) | Credit/chain competitor, demographic & foot-traffic reports; market-level research; post-opening onboarding & free workshops | None found bundling a pre-sign unit timeline, cash sheet, lease checklist, quote comparison and openings/closures history (ML-F18; foot-traffic/demographics stay out per ML-F19, ML-A12) |

## From-0-to-1 coverage

All 16 domains have a disposition: 9 covered, 4 deferred and 3 inapplicable for this increment (16/16 dispositioned; 9/13 applicable domains covered). The product owner holds each revisit unless a role is named below.

| Domain | Disposition | Evidence or next decision |
|---|---|---|
| C01 Customer pain | Covered | Founder and customer hypotheses in PRD. Validate with ML-H1. |
| C02 Market size | Deferred | Use two sizing methods after ML-H1. |
| C03 Offer and alternatives | Covered | GTM pack and price hypotheses. Test ML-H3 and ML-H5. |
| C04 Product experience | Covered | ML-F1–ML-F42, keyboard access, 44/48 px touch targets, desktop/short-viewport ergonomics and offline acceptance. ML-H4 tests phone browsing. |
| C05 Architecture | Covered | ML-C1–ML-C10, browse reuse records (rev 0.4.0 and rounds 4 to 9) and ML-D1–ML-D6. Revisit shared map export at ML-Q1. |
| C06 Quality and security | Covered | Consent, failure, offline, CSP, structural URL allowlist and provider rules. Close ML-Q6. |
| C07 Decisions | Covered | ML-A1–ML-A27. |
| C08 Demonstrable slice | Covered | Per-criterion local evidence and five-minute demo. |
| C09 Distribution | Covered | Singapore pilot channels, activation and ML-H2. |
| C10 Operations at scale | Deferred | Curator reassesses capacity at 20 submissions per week. |
| C11 Legal and data obligations | Deferred | Product owner obtains ML-Q6 review before affected outreach, measurement or intake, and enforces ML-N12 before the first paid Readiness Check. |
| C12 Unit economics | Deferred | Measure price, delivery effort and refunds under ML-H3 and ML-H5. |
| C13 Capital | Inapplicable | Bootstrapped at $0. Revisit after the first paid month. |
| C14 Release | Covered | Admitted lanes and release/rollback boundaries below. |
| C15 Audience projections | Inapplicable | Revisit a deck, plan or financial model when an audience needs a capital decision. |
| C16 Learning | Inapplicable to observed outcomes | No pilot outcome yet. Record the first threshold decision at ML-H1 or ML-H5. |

## Repository implementation checkpoint

The concierge edition was admitted at `799a84667de5060f3a1dc2eb4b4360caeab0849b` under v0.1.0, and [docs/handoff.md](docs/handoff.md) records the hosted release receipts. Canonical `main` (`28f495fea9395d86a0da79f93cc4426344f72ae7`) integrates Round 6 `#32` (`c540794` at 41,028 B), `#28` (`50c960f`), `#33` (`1a8db38`), `#34` (`916116a`), Round 7 `#35` (`c2af3ed` at 42,987 B), `#36` (`0be54d4`), `#38` (`a4a9170`), `#37` (`6cf5238`), MCP `v0.2.0` `#39` (`0ee5d71`), `#41` (`44165e3`), `#42` (`709afb5`), Browse Round 8 `#40` (`0d2a562` at 48,962 B sample / 47,035 B live) and `#43` (`28f495f`), while Browse Round 9 PR #44 (`a4881867f85aac36fe940107b38a1e58bfe937b1`, **52,458 B sample / 50,599 B live** initial gzip, largest chunk **366,072 B**) converges all seven `owners.json` pins (`agentic-os@8d8763bc`, `agentic-design-system@ac00a39a`, `agentic-base@dadc550e`, `agentic-geo@257a182a`, `agentic-graph@ebe317d8`, `agentic-gateway@b7f09173`, `agentic-commerce-os@97e30aab`). The static build reads product code, templates, records and pinned owner assets, not this Markdown file.

| Surface | Evidence at the verified source revision | Limit |
|---|---|---|
| Domain, static build and agent | `npm run check` passes budget + URL/GitHub-owner allowlist (`scripts/check-budgets.mjs` + `test/url-allowlist.test.mjs`), domain, concierge, phrase, `daily-rebuild`, MCP parity/manifest (`6/6`), Streamable HTTP (`3/3`), live SDK `stdio` (`live` + `MSME_EDITION=sample` + `[103.832, 1.284] -> Bukit Merah`), and sample/live builds (`48,962 B` / `47,035 B` at `28f495f`; **52,458 B / 50,599 B** in PR #44 `a488186`). [Domain tests](test/domain.test.mjs) · [MCP checks](test/agents.mjs) | Live edition has zero approved listings (`emptyLiveEdition: true` + sample `hint`). |
| Mobile, desktop and offline | `npm run check:browser` (`test/browser.mjs` + `test/round4.mjs`–`test/round9.mjs`) passes at `360×850` (coarse & fine pointer), `640×425`, and `1280×850`, light/dark, online, offline and without WebGL. [Browser checks](test/browser.mjs) | Six fictional records; no physical-phone ML-H4 sessions yet. |
| Offer and demand | Read-only offer assessment rejects unverified featuring; live records are empty. [Offer assessment](scripts/offer.mjs) · [Live records](data/launches.json) | No real submission, settlement, recap, paid delivery or revenue. |
| Planning provenance | Consolidated v0.2.0 (`sha256:52c645b8cb50d70a7b8b03276771e770876984a9411b5dbe04b1bd980f05d08a`) and v0.7.0 (`sha256:ce9cfc0de6acb02be48ce0dd3db7819951f4d17257de111d9780148ddffe89a3`) drafts; zero planning-conformance or readiness-proof findings | This file is the sole product-plan SSOT. |

### Release, delivery and rollback

| Boundary | Current evidence | Required action and recovery |
|---|---|---|
| Authoring → source integration | PR #4 (`bc93b76`), PR #5 (`c0212ce`), Rounds 3–7 through PR #36 (`0be54d4`), PR #38 (`a4a9170`), PR #37 (`6cf5238`), MCP `v0.2.0` PR #39 (`0ee5d71`), PR #41 (`44165e3`), PR #42 (`709afb5`), Round 8 PR #40 (`0d2a562`) and PR #43 (`28f495f`) merged on `main` alongside Design System PR #150 (`ac00a39a`) and `agentic-os` PR #824 (`8d8763bc`); Round 9 PR #44 (`a488186`) published/ready. | Merge Round 9 PR #44 and this `0.12.0` PRD; revert PR #44, #40, #39 or #35 to restore prior state if ML-H4 fails. |
| Integrated source → hosted Dev | Direct Upload served static candidates under enforced CSP; mobile/desktop browsers reopened map and founder form offline. [Dev health](https://8c8b2eaf.msme-launch.pages.dev/health.json) | Recheck file hashes, shell routing and CSP after each host upload. |
| Hosted Dev → production | Production (`526ab70` readback: build `15249a4ee67d1c607158`, day 2026-12-04; demo build `d7cd2ea3977c685d4bc6`, day 2026-12-02; 0 live listings; daily scheduled rebuild #26 `1d7cb17`). [Production health](https://msme-launch.pages.dev/health.json) · [Receipts](docs/handoff.md#hosted-release-on-3-december-2026) | Promote sealed packages only via authorized recovery/release and verify live readback. |

**Next bounded handoff.** Confirm eligibility, contact and consent wording (ML-Q2, ML-Q4, ML-Q6) to schedule the first consenting Singapore F&B opening, and confirm Readiness Check rules and price (ML-Q13, ML-Q16) to offer ten pre-opening checks (ML-H5), while running the five moderated ML-H4 phone sessions on the sample edition.

## Planning record

Each row joins one `continuity_id@revision`. Rows changed in revision 0.13.0 are marked.

| Joined revision | Context, intent and directive | Role, action and outcome | Updated |
|---|---|---|---|
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0` | Establish a low-cost daily board and directory from shared owners. Admit a concierge product lane. | Product owner prepared the pilot. Local implementation produced a ranked sample board, list/map, offline edition and read-only routes. | 2026-12-02 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.2.0` | Replace the vote-ranked board and paid featured-slot hypothesis with a declared order and manual Opening Pack. Narrow the pilot to independent Singapore F&B. | Product owner tests consenting launches, one receipt-backed sale and delivery time, adding review/social link-outs, private recap criteria and owner bindings. | 2026-12-03 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.3.0` | Make phone list-and-map browsing faster without accounts, telemetry, model calls or public counts. Extend shared owners rather than adding consumer variants. | Product owner adds ML-F10–ML-F15, ML-V10–ML-V14, ML-H4, ML-A7–ML-A9 and the browse reuse record. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.4.0` to `@0.6.0` | Re-rank ML-F10–ML-F14 from the first REF-A study (0.4.0); correct consumer vs Gateway routes and drop R3-2 (0.5.0); record shipped round 3 (`msme-launch` #21/#23, `agentic-geo` #24, `agentic-design-system` #143), branch checks, page weight and closed ML-Q9/ML-Q12 (0.6.0). | Product owner revises and records round 3 evidence: automated browser checks pass at 360 and 1280 px, offline and without WebGL; real-phone validation awaits ML-H4. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.7.0` | Add pre-opening Readiness Check wedge, private area snapshot and Opening soon listing; add and ship browse round 4 from the second REF-A study (#144, #29, #30 at `14a9bd0`, +2,108 B). | Product owner adds ML-P15–ML-P27, ML-F16–ML-F25, ML-V15–ML-V23, ML-H5, ML-N12–ML-N15, ML-C9–ML-C10, ML-A11–ML-A15, ML-Q13–ML-Q17, ML-D6, closes ML-Q11 (ML-A13 supersedes ML-A10), and merges #28 (`50c960f`). | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.8.0` to `@0.9.0` | Add browse round 5 from the third REF-A study (0.8.0: ML-P28–ML-P32, ML-F26–ML-F30, ML-V24–ML-V27, ML-N16, ML-A16–ML-A18, ML-Q18–ML-Q20); record round 5 (`#25`, `#145`, `#31` `c073626`, 40,566 B on 36,045 B baseline), apply ML-Q18 ruling (ML-A19 supersedes ML-A16, offline default, `2d-modern` secondary, ML-Q21) and specify round 6 (0.9.0). | Product owner records round 5, closes ML-Q18, updates ML-F26, ML-V24, ML-N6, ML-N10 and ML-N16, and preserves ML-A5, ML-A8 and ML-A15. | 2026-12-05 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.10.0` | Record round 6 (#32 `c540794`, 41,028 B) and #28 (`50c960f`) as shipped on `main`; specify and ship Browse Round 7 (`agentic-os` #811 `57d2133`, `agentic-design-system` #146 `ca3a2ac`, `agentic-base` #144 `66524a4`, `msme-launch` #35 `c2af3ed` and #36 `0be54d4`). | Product owner promotes ML-F30 to `Could` (ML-V28), adds ML-P33–ML-P35, ML-F31–ML-F33, ML-V29–ML-V31 and ML-A20–ML-A22, closes ML-Q17, completes ML-F12/ML-F21 sheet drag and ML-V11 group zoom, and records 42,987 B sample / 41,096 B live. | 2026-12-05 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.11.0` | Record Round 7 (`0be54d4`), `#38` (`a4a9170`), `#37` (`6cf5238`), MCP `v0.2.0` `#39` (`0ee5d71`), `#41` (`44165e3`), `#42` (`709afb5`), and Browse Round 8 (`agentic-os` #821 `6ffb6a3`, `agentic-geo` #29 `b0e9def`, `agentic-design-system` #150 `ac00a39a`, `msme-launch` #40 `0d2a562` and #43 `28f495f`). | Product owner adds ML-P36–ML-P39, ML-F34–ML-F38, ML-V32–ML-V35 and ML-A23–ML-A26 (`#board-discovery`, `#detail-drawer`, 3-business `#comparison-tray`, `80 m/min` walk callouts, and MCP `v0.2.0` + `./boundaries` + `edition` DX closing `ML-V8`/`ML-V14`), shipping 48,962 B sample / 47,035 B live on `main`. | 2026-12-06 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.12.0` to `@0.13.0` | **Changed (rev 0.13.0).** 0.12.0: record Round 8 (`0d2a562`, `28f495f`) and Design System `#150`, specify Browse Round 9 and the structural URL allowlist in `msme-launch` PR #44 (`a488186`, ML-P40–ML-P42, ML-F39–ML-F41, ML-V36–ML-V38, ML-A27; 52,458 B sample / 50,599 B live). 0.13.0: record #46 (`c02ba23`) and #47 (`ae794350`), add ML-F42, ML-V39 and ML-Q22 (directory admits any category; consent, source, licence and curator approval still required; no import), correct pins to `owners.json`, drop `agentic-database`, and state that ML-N11 is a rule, not a check. Local `dev-proven`, delivered `spec-complete`. | Product owner confirms ML-Q22 before any real-data import. | 2026-12-19 |
