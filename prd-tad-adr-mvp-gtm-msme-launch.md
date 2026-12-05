---
title: "MSME Launch: pre-opening readiness, a daily launch board and a local directory for new micro, small and medium enterprises"
doc_type: "PRD-TAD-ADR-MVP-GTM"
version: "0.10.0"
revision: "0.10.0"
date: "2026-12-05"
lang: "en-US"
frontmatter_contract: "required"
owner: "MSME Launch product owner"
continuity_id: "PRD-TAD-ADR-MSME-LAUNCH-001"
prd_revision: "0.10.0"
tad_revision: "0.10.0"
adr_revision: "0.10.0"
mvp_revision: "0.10.0"
gtm_revision: "0.10.0"
grounding_revision: "0.10.0"
prior_revision: "0.9.0"
local_rung: "dev-proven"
delivered_rung: "spec-complete"
lifecycle_status: "proposed"
demand_status: "unvalidated"
runtime_readiness_policy: "fail-closed"
lane: "authoring"
universal_scope: false
worktree_id: "agent/device-0232231d4a19/msme-launch-prd-0100"
agent_id: "prd-spec"
guideline_revision: "3.5.1"
load_policy: "on-demand"
source_docs:
  - "huijoohwee.github.io@fc53dc02ea98e3119d1d1015fc72e1747a6d5087:guidelines/prd-tad-adr-mvp-gtm-guidelines.md"
  - "huijoohwee.github.io@fc53dc02ea98e3119d1d1015fc72e1747a6d5087:guidelines/prd-tad-adr-mvp-gtm-verification.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:guides/prd-tad-adr-mvp-gtm-adlc-assets.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:guides/SYSTEM-PROMPT-RUNTIME.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:docs/START-WORKFLOW.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:docs/adlc-runtime-rules.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:docs/RELEASE-WORKFLOW.md"
  - "agentic-os@57d21332c7b7b5189b60ec27fef144363e413b59:skills/software-forensics/SKILL.md"
  - "agentic-os@57d21332c7b7b5189b60ec27fef144363e413b59:__tests__/portable-skills.test.mjs"
  - "agentic-design-system@ca3a2ac9c47cb7ad9f317e5583ead806a2a5c7a1:site/bottom-sheet.js"
  - "agentic-design-system@ca3a2ac9c47cb7ad9f317e5583ead806a2a5c7a1:site/floating-panel.css"
  - "agentic-design-system@ca3a2ac9c47cb7ad9f317e5583ead806a2a5c7a1:site/map-panel.js"
  - "agentic-design-system@ca3a2ac9c47cb7ad9f317e5583ead806a2a5c7a1:site/map-panel.css"
  - "agentic-base@66524a41e41b4bc59ad282d669e90b6eb32e7a63:src/query.mjs"
  - "agentic-base@66524a41e41b4bc59ad282d669e90b6eb32e7a63:src/record-links.mjs"
  - "agentic-geo@187253af825d40cb6781f938b747ca3e5d27b40f:src/core.mjs"
  - "agentic-geo@187253af825d40cb6781f938b747ca3e5d27b40f:src/views.mjs"
  - "agentic-gateway@5c96cb4fe81b9ef4bdee863fd41f8a5ceea43d78:resolver.mjs"
  - "agentic-commerce-os@99c500507c4b4c8d9ed553ec575bf22bad60ac71:README.md"
  - "agentic-graph@39c382658f5a2b520df22dd29f685a0245f8b266:docs/agent-mission-workspace-stream.md"
  - "agentic-database@d4e439b432119cb4b766f6dc893b9cbd82dd2021:README.md"
  - "msme-launch@8101f5466b18bb87f80bbfcc1180b62c8fa5ae4c:docs/handoff.md"
  - "msme-launch@c540794249ce096758d4f5926fe5f1a7688c7d75:test/round6.mjs"
  - "msme-launch@c2af3edd1d364d6e4d30c6b418260bb87b018f08:owners.json"
  - "msme-launch@c2af3edd1d364d6e4d30c6b418260bb87b018f08:src/launches.mjs"
  - "msme-launch@c2af3edd1d364d6e4d30c6b418260bb87b018f08:web/app.mjs"
  - "msme-launch@c2af3edd1d364d6e4d30c6b418260bb87b018f08:web/listing-view.mjs"
  - "msme-launch@c2af3edd1d364d6e4d30c6b418260bb87b018f08:web/map.mjs"
  - "msme-launch@c2af3edd1d364d6e4d30c6b418260bb87b018f08:web/selection-link.mjs"
  - "msme-launch@c2af3edd1d364d6e4d30c6b418260bb87b018f08:test/round7.mjs"
---

# MSME Launch

The pilot gives an independent food or beverage business opening in Singapore one day on a neighbourhood launch board and a permanent listing that customers can find by list or map. A founder who wants help can opt for a paid **Opening Pack**. The operator verifies payment, prepares the listing and delivers the launch materials. Free and paid launches follow the same moderation and ordering rules.

**Product decision for v0.2.0.** Show approved openings in a declared order and remove public votes, counters and ranks. Test whether founders will pay for launch help before building public intake or checkout. The live board orders openings alphabetically and has zero approved records. A separate sample edition contains six fictional businesses. [Live board](https://msme-launch.pages.dev/#board) · [Sample map](https://demo.msme-launch.pages.dev/#map)

**Browse increment for v0.3.0 to v0.10.0.** Make list-and-map browsing faster on phones and desktops without adding accounts, telemetry, model calls or public popularity signals. Group co-located map pins, keep the list in step with the visible map, offer map-first layouts, let a visitor keep and filter an on-device shortlist, sort directory and map views while preserving alphabetical board order, preview pins from list cards, and carry public filters in shareable links. Every new behaviour extends a shared owner or is recorded as consumer-only with a reason. All v0.2.0 decisions stand, including ML-A5.

**Revisions 0.4.0 to 0.9.0.** 0.4.0 re-ranked ML-F10 to ML-F14 from the first REF-A study; 0.5.0 corrected the route record (`msme-launch` binds `@today`, `#category` and `/launch` in `src/routes.mjs`; the Gateway binds none, dropping R3-2); 0.6.0 recorded round 3 shipped (`msme-launch` #21 and #23, `agentic-geo` #24, `agentic-design-system` #143). 0.7.0 added the pre-opening Readiness Check wedge ("Know your opening date, cash and lease risk for your unit before you sign or renovate" — person-delivered planning aid under ML-N12, private area snapshot ML-F18, Opening soon ML-F17, licensed foot-traffic/demographics excluded under ML-F19) and shipped round 4 (`agentic-design-system` #144, `msme-launch` #29 and #30, live-checked at `14a9bd0`). 0.8.0 and 0.9.0 recorded round 5 (`agentic-geo` #25 `187253a`, `agentic-design-system` #145 `e30a5b3`, `msme-launch` #31 `c073626`, 40,566 B on a corrected 36,045 B pre-round-3 baseline at `6054361` and corrected live credit note) and applied the ML-Q18 ruling (ML-A19: offline directory default, opt-in `2d-modern` secondary, OpenStreetMap link demoted to `#listing/<id>`). Round 6 shipped on `main` in #32 (`c540794`, 41,028 initial gzip bytes on the sample edition, +462 B) alongside #28 (`50c960f`).

**Revision 0.10.0 (this revision).** A fourth read-only live UI study of REF-A at 1280 × 850 and 360 × 800 px using the enhanced native `software-forensics` skill (`agentic-os` `57d2133`, `7,679` B, 126 lines) specifies and records **Browse Round 7**: pointer-drag phone bottom sheet (completing ML-F12 and ML-F21 in `agentic-design-system` `site/bottom-sheet.js`), group-marker zoom-to-separate alignment closing spec-versus-runtime drift on ML-V11 (`site/map-panel.js` and `web/map.mjs`), desktop map-first collapsible list toggle (ML-F30 promoted from `Won't` to `Could` via `createMapPanel`, ML-V28), multi-filter shareable browse links answering ML-Q17 via `agentic-base` `src/record-links.mjs`, on-device `Saved` shortlist filter toggle across list and map (ML-F31, ML-V29), `#directory` and `#map` sort selector (`Newest launch`, `Opening date`, `Name (A–Z)`, keeping `#board` on ML-N3; ML-F32, ML-V30), bidirectional card-and-pin hover/focus preview (`site/map-panel.css` `data-agentic-preview`, ML-F33, ML-V31), 360 px `#online-map` dock layout fix, and modularizing `web/app.mjs` (552 lines, extracting `web/listing-view.mjs` at 169 lines, below the 600-line cap). Delivered readiness stays `spec-complete` until ML-H4 and pilot outcomes run. Future identifiers start at ML-P36, ML-F34, ML-V32, ML-H6, ML-N17, ML-C11, ML-D7, ML-A23 and ML-Q22.

## Scope and join

The PRD, TAD, ADR, MVP and GTM share `PRD-TAD-ADR-MSME-LAUNCH-001@0.10.0`. The product owner is accountable for all five. The planning guideline and lifecycle sources are pinned in frontmatter. The local and delivered rungs describe the whole v0.2.0 Must slice. Individual criteria have their own evidence below.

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
| Agent clients need the same approved records | **ML-F8 · Could** — read-only routes | **ML-V8 · route-parity.** CLI, MCP stdio and WebMCP return browser-equivalent IDs and ordering for the same edition. A closed intake route returns its typed refusal. |
| ML-P8 A business's own social pages are hard to find | **ML-F9 · Should** — founder-supplied social links | **ML-V9 · social-links.** Store consent and an allow-listed HTTPS destination. Open with `rel="noopener noreferrer"` only on visitor action. Verify that viewing a listing sends no request for remote posts, images, counters, embeds or scripts. |
| ML-P15 The opening date slips · ML-P16 Cash runs out before the first sale · ML-P17 Lease terms hide cost · ML-P18 Fit-out quotes are hard to compare | **ML-F16 · Must** — Readiness Check | **ML-V15 · readiness-output.** For each of three fixture intakes the output has four parts: a dated licence and fit-out timeline, a cash and break-even sheet, a lease checklist and a quote comparison. Every rule row carries an official-source reference and a last-checked date. Every part states its assumptions and a planning-aid notice. A fixture with a rule older than the declared limit is refused with `rule-stale`. A person reviews the output before delivery. It is due within 48 hours of complete intake, with payment confirmed first (ML-N4). |
| ML-P19 A founder choosing a unit cannot see who opened or closed nearby | **ML-F18 · Should** — private area snapshot | **ML-V17 · area-snapshot.** For a fixture unit with coordinates, list up to ten same-category businesses within the chosen radius, nearest first, and the businesses recorded as opened or closed within the chosen window (default six months, ML-Q15). Give each a source note and as-of date. State the coverage (how many businesses are recorded in the area). Label a unit without coordinates as unavailable. Include no foot-traffic, demographic, rent or revenue figure, fetch nothing from a platform, and keep the snapshot private to the founder and operator. |
| ML-P20 A coming opening cannot be announced before the day | **ML-F17 · Should** — Opening soon listing | **ML-V16 · opening-soon.** An approved listing with a target date and no opening date appears in the Opening soon view ordered by target date, then name, then slug, with no count. On its launch date it moves to that day's board with the same permanent slug. Browser, offline snapshot and agent results agree. Public output exposes no vote, counter or rank. |
| ML-P21 A founder wants foot-traffic and demographic figures for a unit | **ML-F19 · Won't (this increment)** — foot-traffic and demographic layers | No criterion. These need a licensed dataset, a privacy review and a page-weight review. Revisit after ML-H5. |

Browse rounds 3 to 7 come from four read-only, anonymised live UI studies of REF-A at 1280 and 360 px using the neutral `software-forensics` workflow (kept outside this repository). Rank order sets build order; MoSCoW sets the acceptance bar.

| Rank | Pain | Feature and priority | Acceptance criterion |
|---|---|---|---|
| 1 | ML-P9 The list and the map disagree after the visitor pans | **ML-F10 · Must** — map-area browsing | **ML-V10 · map-area.** With the map-area control on, the list shows exactly the filtered listings whose markers are inside the visible map, and updates after each pan or zoom (fixture: eight located listings, three pans). Turning it off restores every filtered listing, including unlocated ones. Pressed-state button with visible icon and label. |
| 2 | ML-P11 A phone shows the map or the list, rarely both | **ML-F12 · Should** — map-first phone layout, gated by ML-H4 | **ML-V12 · phone-sheet.** At 360 px the map fills the viewport and the list sits in a sheet with `collapsed`, `half` and `full` positions operable by vertical pointer drag, handle tap (`<6 px` movement) and keyboard (`ArrowUp`, `ArrowDown`, `Home`, `End`, `Escape`), respecting `prefers-reduced-motion`, never trapping focus, returning focus when closed, keeping ≥48 px sheet targets and leaving desktop unchanged. |
| 3 | ML-P13 Filters take several taps on a phone | **ML-F14 · Should** — typed-phrase filtering by exact match (ML-C8) | **ML-V14 · phrase-filter.** A typed phrase sets category and area when a whole published label appears case-insensitively after whitespace normalisation; unmatched words remain the name search. Applied filters show as removable chips; no match changes no filter and says so; synonyms match nothing unless published; zero model calls; CLI, MCP and WebMCP agree with the browser. |
| 4 | ML-P10 Nearby pins overlap and hide each other | **ML-F11 · Should** — co-located pin grouping | **ML-V11 · pin-group.** At any zoom, markers within 32 px form one group marker. Activating it zooms (`fitBounds`) to separate distinct-coordinate members when below maximum zoom (`16`), or opens the accessible member list when co-located or at maximum zoom. Every listing stays reachable by keyboard and list; captions never overlap; group states member count per ML-Q9. |
| 5 | ML-P12 A visitor loses the places they meant to visit | **ML-F13 · Could** — on-device shortlist | **ML-V13 · shortlist.** Save and remove listings on the device (cap 50 slugs), working offline, surviving rebuilds, dropping withdrawn slugs at the next edition and sending nothing to any server. |
| 6 | ML-P14 Visitors want to judge a neighbourhood's amenities | **ML-F15 · Won't (this increment)** — amenity layers | No criterion. Transit, school, healthcare and park layers need a licensed Geo dataset and page-weight review after ML-H4. (Per-listing deep link closed in ML-Q11; facility counts and comparison drawers remain out of scope.) |
| 7 | ML-P22 A visitor cannot send someone a filtered or selected map view | **ML-F20 · Should** — shareable browse and selection link (extended by ML-Q17 in rev 0.10.0) | **ML-V18 · selection-link.** Selecting a listing or setting public filters in `#map` or `#directory` writes one same-document link via Base `createRecordLinkCodec`: `view`, optional `area`, `category`, `since`, `q` and `listing` (`#map?area=...&listing=...` compatible). Opening it restores those filters and selection (or plain view with notice if withdrawn/unknown); Back/Forward step through history; shortlist, sort, list-collapse, camera, online-map and device state never enter the link (ML-N15). |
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
| — | Guided tour, canvas-only pins, whole-card nested buttons, public result counts, account-gated saves, comparison drawer (REF-A patterns) | **Won't** | No criterion. Preserves 44/48 px DOM targets, non-nested card controls, ML-A5, ML-A8, ML-A15 and ML-A18. |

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
| Browse page weight | 36,045 initial gzip B before round 3 (`6054361`), 40,186 B at `14a9bd0` (R4), 40,566 B at `c073626` (R5), 41,028 B at `c540794` (R6 #32, +462 B), and 42,987 B at `c2af3ed` (R7 #35, +1,959 B on sample; live edition 41,096 B from 39,140 B, +1,956 B; largest chunk 366,072 B) | Each v0.4.0 feature ≤8,000 B; round 6 ≤750 B (+462 B actual); round 7 ≤2,000 B (+1,959 B actual); 200,000 B initial gzip and 500,000 B chunk ceilings unchanged. |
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
| ML-Q10 | **Shipped with a default.** The shortlist stores listing slugs in the browser only and shows "Your shortlist stays on this device only." | Product owner under ML-Q6 may change the wording |
| ML-Q11 | **Answered (rev 0.7.0).** `#listing/<id>` already exists (`c1d7d7c`), and map/directory selections use ML-F20 on the same permanent ID (ML-N2 unchanged). | Closed in rev 0.7.0; built in #29 |
| ML-Q12 | **Closed.** Pre-round-3 baseline is 36,045 initial gzip B (`6054361`); every round stayed inside its byte cap, and round 7 completed 360 px sheet drag and Saved filter controls. | Closed at R3-0, R3-4 and round 7 |
| ML-Q13 | Which licence, lease and cost rules does the Readiness Check encode, from which official sources, how old may a rule be at delivery, and who reviews rules before delivery? | Product owner with legal review before the first offer |
| ML-Q14 | Which non-F&B service categories come first (beauty, fitness, tuition), and which licence and fit-out rules differ from F&B? | Product owner before screening a non-F&B cohort |
| ML-Q15 | What source, licence, as-of cadence and minimum coverage apply to the opened and closed history behind the area snapshot? | Product owner under ML-Q6 before ML-F18 ships |
| ML-Q16 | Price the Readiness Check separately from the pack (ML-Q4). Test one price and one lower fallback, both as hypotheses. | Product owner before the first offer |
| ML-Q17 | **Answered, shipped (rev 0.10.0).** Optional `category`, `q` and `since` filter parameters travel alongside `view`, `area` and `listing` in `#map?...` and `#directory?...` via `agentic-base` `createRecordLinkCodec` (`src/record-links.mjs` @ `66524a4`), preserving `#map?area=...&listing=...` compatibility and excluding shortlist, sort, list-collapse, camera and online-map state (ML-N15, ML-A21). | Closed in rev 0.10.0; built in round 7 |
| ML-Q18 | **Answered, shipped (rev 0.9.0 / #32).** Reuse the `agentic-geo` map with offline directory default, `2d-modern` MapLibre secondary, and OpenStreetMap link demoted to `#listing/<id>` (ML-A19). | Closed in rev 0.9.0; shipped in #32 (`c540794`) |
| ML-Q19 | Should the map-area control start on at phone width? Default stays off while REF-A starts on. Pan, then ask a participant what the list should do. | Product owner after ML-H4 |
| ML-Q20 | Where does a visitor send feedback or a contact request? Needs a channel and consent wording under ML-Q6. No build. | Product owner under ML-Q6 |
| ML-Q21 | **Default shipped (#32).** Secondary uses Geo `2d-modern` (`tiles.openfreemap.org` Liberty style, free, no key, no warranty). GrabMaps needs credentials (ML-N7). | Revisit on host failure, terms change or after ML-H4 |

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
| ML-N10 | Browse state (filters, map area, sort, list-collapse, camera, shortlist) stays on the device. No browse feature sends an event, identifier or query to a server, except the tile requests of the opt-in online view (ML-N16). |
| ML-N11 | Each browse capability has one owner: viewport, bounds and grouping maths in Geo, markers, previews, panels and sheets in the Design System, filter trees and record-link codecs in Base, phrase and sort projections in the consumer. Forbid a conflicting, duplicate or overriding variant of any owner capability. |
| ML-N12 | Readiness outputs are planning aids. Each rule row carries an official-source reference and a last-checked date, each output states its assumptions and a planning-aid notice, an out-of-date rule blocks delivery, and a person reviews every output. No output states a legal, licensing, tax or financial conclusion as fact. |
| ML-N13 | Pre-opening data (unit address, lease terms, quotes, cash figures) and area history records are private to the founder and operator. Exclude them from the public snapshot and agent results. Delete on request. |
| ML-N14 | An area snapshot uses product-owned records or licensed inputs only, states its coverage and as-of date, and contains no foot-traffic, demographic, rent or revenue figure. It fetches nothing from a platform (ML-N8). |
| ML-N15 | A shareable browse link (ML-F20, ML-Q17) carries only public view state: `view`, published `listing` ID, `area`, `category`, `since` and `q`. It never carries shortlist, sort, list-collapse, camera, online-map, device or private data, and opening it sends nothing to a server (ML-N10). |
| ML-N16 | Opening a business on the map keeps the offline directory as the default. One online view (`2d-modern`, ML-Q21) loads only on the visitor's tap after disclosing host (`tiles.openfreemap.org`) and ~1–2 MB size, sending tile requests only to that policy-pinned host with no event, identifier or shortlist data, storing nothing, falling back to offline on failure, and naming OpenFreeMap, OpenMapTiles and OpenStreetMap contributors. Any outbound OpenStreetMap link stays a text link on `#listing/<id>` followed only on visitor action. |

**Migration from v0.1.0.** Continue reading committed records with legacy `votes` values while omitting them from all public projections, controls, totals, ranks and ordering across browser and agent routes, preserving dated archive links, permanent slugs and offline edition upgrades. Existing featured flags or draft assessments cannot serve as Opening Pack receipts.

### Components and shared owners — reference implementation

[Owner pins](owners.json) bind assets read by the [build adapter](scripts/owners.mjs). The lifecycle executable is pinned separately in [package.json](package.json) and [package-lock.json](package-lock.json). The source references in frontmatter identify the exact revisions. Shared-owner changes require their own admission.

| Component | Owner and current reuse | Responsibility or gap |
|---|---|---|
| ML-C1 · Launch domain | `msme-launch` validates committed records, ordering and directory sort options. [Domain rules](src/launches.mjs) | Board ordering (ML-N3), directory/map sort (ML-F32), consent-aware listing links and private pack tracking. ML-V1, ML-V3, ML-V5, ML-V6, ML-V9, ML-V30. |
| ML-C2 · Records and views | `agentic-base` (`66524a4`) Table/Matrix/Kanban/Calendar views and `createRecordLinkCodec` (`filters` support). [Snapshot](scripts/snapshot.mjs) · [Curator views](scripts/curate.mjs) · [Selection links](web/selection-link.mjs) | One record identity across views, alternatives and multi-filter shareable browse links. ML-V2, ML-V4, ML-V5, ML-V18. |
| ML-C3 · Browser interface | `agentic-design-system` (`ca3a2ac`) layout, tokens, cards, `mountBottomSheet` pointer drag, `createMapPanel` list-collapse toggle and `data-agentic-preview` marker styling; `agentic-graph` Toolbar and Agent Mission Dashboard references. [App](web/app.mjs) · [Dashboard](web/dashboard.mjs) · [Build](scripts/build.mjs) | Board, list, shortlist `Saved` toggle, sort control, card-to-pin preview, desktop full-map toggle, phone sheet and modularized `web/` (`<600` lines per file). ML-V1, ML-V2, ML-V7, ML-V12, ML-V19, ML-V25–ML-V31. |
| ML-C4 · Maps | `agentic-geo` (`187253a`) headless bounds (`geographicBounds`), viewport (`isPointInMapViewport`), grouping (`groupScreenPoints`), `openStreetMapPointLink` and `offline-directory`/`2d-modern` views; `agentic-graph` pins MapLibre. [Map](web/map.mjs) | Offline-default map, opt-in `2d-modern` secondary (#32), distinct-coordinate `fitBounds` group zoom-to-separate (ML-V11) and SVG fallback. Shared renderer export remains ML-Q1. ML-V2, ML-V4, ML-V10, ML-V11, ML-V24, ML-V31. |
| ML-C5 · Intake | `msme-launch` supports operator entry and read-only public routes; `agentic-commerce-os` (`99c5005`) owns future edge intake contracts. | Public submission and pack requests wait for ML-H1, ML-Q6, $0 limits and replay-safe writes. ML-V5. |
| ML-C6 · Opening Pack | `agentic-commerce-os` (`99c5005`) offer/checkout contracts; consumer private receipt/refund ledger. [Offer assessment](scripts/offer.mjs) | Manual payment confirmation first; PayNow is a proposed Singapore option; checkout waits for ML-V6 evidence. |
| ML-C7 · Founder recap | `agentic-design-system` cards and `agentic-graph` (`39c3826`) Agent Mission Dashboard reference. | Manual private recap precedes any founder dashboard; collection and auth remain open. ML-V7. |
| ML-C8 · Agent routes | `msme-launch` binds `@today`, `#category` and `/launch` (`concierge-only`) in [src/routes.mjs](src/routes.mjs); `agentic-gateway` (`5c96cb4`) binds no `msme-launch` route. | Consumer phrase matching reuses Base `selectRecords` (`src/query.mjs`) with route parity; SME care hand-off deferred. ML-V8, ML-V14. |
| ML-C9 · Readiness templates | `msme-launch` rule tables and templates; `agentic-base` Calendar view optional. Proposed; none exists. | Author rule tables, templates and `rule-stale` check before ML-H5. ML-V15. |
| ML-C10 · Area snapshot | `agentic-geo` distance plus ML-C2 alternatives logic and private history records. Proposed; none exists. | Add private opened/closed history records and snapshot check under ML-Q15. ML-V17. |

**Shipped reuse summary (rounds 3 to 6, rev 0.4.0 to 0.9.0).** Round 3 reused Geo `isPointInMapViewport` (ML-F10), added Geo `groupScreenPoints` (#24 `514e97e`) and Design System `createMapGroupMarker` (#143 `fab8576`) wired in `msme-launch` #21 (ML-F11, folding #17), kept ML-F13 device-only (`msme-launch` #23; `agentic-database` `d4e439b` is Node SQLite), and built ML-F14 in the consumer on Base `selectRecords` (`3fbde9c`). Round 4 added Design System `mountBottomSheet` (#144 `b10ddf2`, wired in #30 `14a9bd0` via `web/phone-sheet.mjs`), wired Base `createRecordLinkCodec` (`3fbde9c`) for ML-F20, and kept ML-F22–ML-F25 consumer-only (#29 `85c9d55`). Round 5 added Geo `openStreetMapPointLink` (#25 `187253a`), Design System zoom touch-target CSS and `createMapPanel` `onDismiss` (#145 `e30a5b3`), and consumer skip links in #31 (`c073626`). Round 6 (#32 `c540794`) reused Geo `tryOpenOfflineDirectory`, `openMapLibreView`, `supportsMapWebGL` and `2d-modern` with zero owner deltas.

**Round 7 reuse record (rev 0.10.0, shipped on `main`).** Audited via the enhanced `agentic-os` `software-forensics` skill (`57d2133`, `7,679` B, 126 lines, adding multi-viewport live interaction checks and headless shared-owner reuse disposition) across all seven centralized owners before touching `msme-launch` (`c2af3ed`):

| Capability | Centralized owner, export and pin | Disposition and smallest delta | Check |
|---|---|---|---|
| Phone bottom-sheet pointer/touch drag (ML-F12, ML-F21) | `agentic-design-system` `mountBottomSheet` (`site/bottom-sheet.js`, `site/floating-panel.css` @ `ca3a2ac`) | **`extend-owner`.** Vertical pointer-capture drag snapping across `['collapsed', 'half', 'full']` (`<6 px` click preserved, `touch-action: none`, `--agentic-floating-panel-block-start-offset` top-bar clearance, sticky sheet controls, `prefers-reduced-motion` and keyboard handling intact); inherited automatically by `web/phone-sheet.mjs`. | ML-V12, ML-V19 (`test/round7.mjs`) |
| Desktop map-first collapsible list toggle (ML-F30) | `agentic-design-system` `createMapPanel` (`site/map-panel.js` @ `ca3a2ac`) + `msme-launch` `web/app.mjs` | **`extend-owner` + consumer wiring.** Optional `toggleLabel`/`onToggle`/`expanded` header control in `createMapPanel`; consumer collapses `.feed` on `>768 px`, resizes map full-width, and uncollapses on skip-to-list. | ML-V28 (`test/round7.mjs`) |
| Group marker zoom-to-separate (ML-V11 drift fix) | `agentic-design-system` `createMapGroupMarker` (`site/map-panel.js` @ `ca3a2ac`) + `agentic-geo` `geographicBounds` (`187253a`) + `web/map.mjs` | **`extend-owner` + `reuse` + consumer wiring.** Optional `onActivate` hook on `createMapGroupMarker`; `web/map.mjs` calls `fitBounds(geographicBounds(...))` when members have distinct coordinates below `maxZoom` (`16`), else opens the member list. | ML-V11 (`test/browser.mjs`, `test/round7.mjs`) |
| Card ↔ Pin hover/focus preview & card scroll (ML-F33) | `agentic-design-system` `site/map-panel.css` (`setMapMarkerPreview` and `[data-agentic-preview="true"]` @ `ca3a2ac`) + `web/map.mjs`, `web/app.mjs` | **`extend-owner` + consumer wiring.** Shared token preview ring on markers/groups without overriding `aria-pressed="true"`; `.row` hover/focus sets preview, and desktop pin selection scrolls `.row` (`block: 'nearest'`). | ML-V31 (`test/round7.mjs`) |
| Multi-filter shareable links (ML-F20, ML-Q17) | `agentic-base` `createRecordLinkCodec` (`src/record-links.mjs` @ `66524a4`) + `web/selection-link.mjs`, `web/app.mjs` | **`extend-owner` + consumer wiring.** Per-view `filters` (`category`, `q`, `since`) with identifier/UTF-8 validation, collision guards, canonical parameter order and backward-compatible shape. | ML-V18 (`test/round4.mjs`, `test/round6.mjs`, `test/round7.mjs`) |
| Saved filter toggle (ML-F31), sort selector (ML-F32), 360 px dock layout & `<600` line split | `msme-launch` (`c2af3ed`); `agentic-geo` (`187253a`), `agentic-gateway` (`5c96cb4`), `agentic-commerce-os` (`99c5005`), `agentic-database` (`d4e439b`), `agentic-graph` (`39c3826`) | **`consumer-only` / `reuse` as-is.** Zero changes in Geo, Gateway, Commerce, Database or Graph. Consumer adds `Saved` toggle/chip (zero counts), `#sort` on `#directory`/`#map` (`hidden` on `#board`), compact `#online-map` dock row at 360 px, and modularizes `web/app.mjs` (552 lines). | ML-V25, ML-V29, ML-V30 (`test/round7.mjs`) |

**Duplicate and conflict guard (ML-N11).** Before any owner change, the lane confirms no existing export already covers the behaviour under another name. A second grouping function, sheet controller, marker-preview CSS rule or consumer query parser is rejected at review.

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

**ML-D5 · Browse journey · flowchart LR · v3, 2026-12-05.** A visitor narrows the directory by phrase, filters or Saved toggle, sorts or pans the map, previews pins, and opens a listing or shares the view link.

```mermaid
flowchart LR
  P[Typed phrase, filters or Saved] --> F[Shared filter and sort state]
  F --> M[Map with grouped pins]
  M -->|map-area on| L[List of listings in view]
  F -->|map-area off| L
  M --> G[Group zooms or lists]
  G --> D[Listing]
  L -->|hover preview| M
  L --> D
  D --> S[Device shortlist]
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

Flow classification: ML-F10–ML-F14, ML-F20–ML-F25 and ML-F26–ML-F33 use user journey ML-D5; data stays device-local or in same-document public links under ML-N10/ML-N15 (no ML-D3 change); topology is ML-D4 (one dotted opt-in tile-host edge under ML-N16); workflow and orchestration/harness flows are inapplicable (zero human hand-offs or model calls). ML-F16–ML-F18 use journey ML-D6 and ML-D2's manual hand-off pattern, keeping private data off ML-D3 under ML-N13, with ML-D4 unchanged and zero model calls.

| Diagram | Node inventory | Implementation boundary | Criteria |
|---|---|---|---|
| ML-D1 | F founder, Q curator, P pack, B board, L listing, V directory | Hosted edition serves board and directory; paid service and founder handoff await pilot evidence. | ML-V1, ML-V2, ML-V5, ML-V6 |
| ML-D2 | F founder, O operator, C commerce record | Private ledger supports manual confirmation and delivery; awaits first real pilot transaction. | ML-V6, ML-V7 |
| ML-D3 | E edge log, Q curator, R records, S snapshot, W web views, A agent routes, O offline edition | Local flows use committed records; dotted edge is proposed. | ML-V1, ML-V2, ML-V5, ML-V8 |
| ML-D4 | B browser, H static edition, D device cache, G map assets, E edge intake, S private log, T tile host | Static path and opt-in tile host (#32 `c540794`) run locally; edge intake remains proposed. | ML-N5, ML-N7, ML-N16 |
| ML-D5 | P phrase/filters/Saved, F filter/sort state, M map, L list, G group marker, D listing, S shortlist | Shipped through round 7 (#35 `c2af3ed`), verified at 360 and 1280 px online, offline and without WebGL. | ML-V10–ML-V14, ML-V18–ML-V31 |
| ML-D6 | U founder, I intake, Y payment, A area history, R preparation, K delivery, S Opening soon, B board | Proposed; templates and records planned (ML-C9, ML-C10). | ML-V15–ML-V17 |

### Build plans

**Rounds 3 to 6 (shipped on `main`).** Each round used disjoint single-owner lanes (`npm run lane`), one `owners.json` wiring commit and $0 spend, measured from the 36,045 initial gzip B baseline (`6054361`, #14): Round 3 (`agentic-design-system` #143, `agentic-geo` #24, `msme-launch` #21 and #23; +4,110 B total); Round 4 (`agentic-design-system` #144 `b10ddf2`, `msme-launch` #29 `85c9d55` +1,601 B and #30 `14a9bd0` +507 B, 40,186 B, live-checked); Round 5 (`agentic-geo` #25 `187253a`, `agentic-design-system` #145 `e30a5b3`, `msme-launch` #31 `c073626`, +380 B to 40,566 B); Round 6 (`msme-launch` #32 `c540794`, consumer-only R6-1 offline default and demoted OpenStreetMap link plus R6-2 opt-in `2d-modern` online view with `connect-src 'self' https://tiles.openfreemap.org` and `test/round6.mjs`, +462 B inside the 750 B cap to **41,028 initial gzip B** on the sample edition; R6-3 live phone check joins ML-H4).

**Round 7 (rev 0.10.0, shipped on `main`).** Four disjoint lanes at $0 platform spend from `50c960f` / `916116a` (41,028 B baseline, cap +2,000 initial gzip B):

| Step | Lane and scope | Caps | Measured outcome and exit gate |
|---|---|---|---|
| R7-1 | `agentic-os` PR #811 (`57d2133`, `7,679` B, 126 lines): enhance `skills/software-forensics/SKILL.md` (interactive multi-viewport verification, spec-vs-runtime drift, headless shared-owner reuse disposition) + `__tests__/portable-skills.test.mjs` | <8,192 B, <160 lines | Portable skills test, `npm run evals` and `npm run check` green; skill stays standalone and neutral. |
| R7-2 | `agentic-design-system` PR #146 (`ca3a2ac`): `mountBottomSheet` pointer drag (`site/bottom-sheet.js`, `site/floating-panel.css`), `createMapPanel` list-collapse toggle & `createMapGroupMarker` `onActivate` (`site/map-panel.js`), `data-agentic-preview` (`site/map-panel.css`); `agentic-base` PR #144 (`66524a4`): `createRecordLinkCodec` `filters` (`src/record-links.mjs`); `agentic-geo` (`187253a`): verified as-is | <600 lines/file, 0 deps | Owner unit suites and checks 100% green; backward-compatible return shapes preserved. |
| R7-3 | `msme-launch` PR #35 (`c2af3ed`): bump `owners.json`, wire ML-F30–ML-F33, ML-Q17 multi-filter links, ML-V11 group zoom-to-separate, 360 px `#online-map` dock layout, extract focused view module so `web/app.mjs` is 552 lines (<600), add `test/round7.mjs` | ≤2,000 B initial gzip delta, <600 lines/file | 42,987 initial gzip B (+1,959 B vs 41,028 B), largest chunk 366,072 B (<500,000 B); `npm run check` and `npm run check:browser` (`test/round4.mjs`–`test/round7.mjs`) green at 360 & 1280 px, online, offline and without WebGL. |

**Gates and stops.** ML-F12 and ML-F21 remain gated by ML-H4 (below three of five moderated phone passes, revert the phone-sheet wiring; roll back Round 7 by reverting the `msme-launch` Round 7 commit to restore prior `owners.json` pins). Stop any lane exceeding its time/byte cap or failing to reduce `blocker` findings across two consecutive cycles (max 3 alignment cycles).

### Failure, accessibility and operating budgets

| Condition | Required behaviour |
|---|---|
| Edge intake is closed, offline or at quota | Keep read access to the saved edition. Return `concierge-only` for `/launch`. A future writer reports `intake-unavailable` or `quota-exhausted` and acknowledges only a durable write. |
| A submission is retried or two operators act on one pack | Reuse request identity and apply a conditional state transition. Preserve receipt, open fulfilment once and log any refund. |
| Map assets, online tiles or coordinates are unavailable | Preserve keyboard-accessible list and selection; blocked or offline `Online map` falls back cleanly to `offline-directory` with a notice; distinguish unlocated, failed-map and empty-filter states. |
| A link fails validation or the founder withdraws consent | Hide the link, notify the operator and rebuild. Exclude internal consent records from public and agent results. |
| WebGL is unavailable for grouping, online map or phone sheet | Hide `#online-map`; the SVG fallback and list keep every listing reachable. Group markers and the sheet are progressive enhancements. |
| Shortlisted listing withdrawn or storage cleared | Drop withdrawn slugs at the next edition; empty or unreadable storage shows the normal list with no error; `Saved` filter shows a clear empty state. |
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
| ML-A20 | Extend `agentic-design-system` (`ca3a2ac`) for sheet pointer drag, `createMapPanel` list-collapse toggle, `createMapGroupMarker` `onActivate` hook and `setMapMarkerPreview` and `[data-agentic-preview="true"]` marker styling. | Closes ML-F12/ML-F21 drag, ML-F30 desktop full-map toggle, ML-V11 distinct-point zoom-to-separate and ML-F33 card-to-pin preview in the shared UI owner rather than consumer overrides (ML-N11). Revisit after ML-H4. |
| ML-A21 | Extend `agentic-base` `createRecordLinkCodec` (`66524a4`) with optional validated `filters` (`category`, `q`, `since`) to close ML-Q17. | Keeps one canonical UTF-8/identifier-checked codec across views, preserves `#map?area=...&listing=...` compatibility, and excludes shortlist, sort, list-collapse, camera and online-map state (ML-N15). |
| ML-A22 | Implement `Saved` shortlist filter toggle (ML-F31) and `#directory`/`#map` sort selector (ML-F32) in the consumer, keeping `#board` locked to ML-N3 and splitting `web/app.mjs` below 600 lines. | Shortlist slugs and launch sort semantics are product domain rules (`src/launches.mjs`, `web/shortlist.mjs`) with zero public counts (ML-A5), zero server writes (ML-A8) and strict `<600`-line modularity. |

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
| ML-V8 | CLI, MCP stdio and WebMCP harness agree across sample and live editions. | Additional native hosts |
| ML-V9 | Link tests cover approved hosts, consent, withdrawal and zero external requests on view. | Operator approval of production social hosts |
| ML-V10 | Positive pan-and-compare check passes in `npm run check:browser` at 360 and 1280 px, offline and without WebGL (#21). | Real-phone validation under ML-H4 |
| ML-V11–ML-V14 | Shipped (#21, #23, #24, #143) and completed in Round 7 (#146 `ca3a2ac`, #35 `c2af3ed`): ML-V11 zooms (`fitBounds`) on distinct-coordinate groups below zoom 16 and lists co-located/max-zoom groups; ML-V12 adds pointer drag snapping on `.agentic-sheet-handle`. **Not yet validated on a real phone.** | ML-H4: five moderated phone sessions |
| ML-V15–ML-V17 | Not started; `spec-complete` only. | Rule tables/templates (ML-C9) and area history (ML-C10) |
| ML-V18–ML-V23 | Shipped (#144, #29, #30, live-checked at `14a9bd0`) and extended in Round 7 (`agentic-base` #144 `66524a4`, #35 `c2af3ed`): ML-V18 carries multi-filter `area`, `category`, `since`, `q` and `listing` links; ML-V19 adds sheet pointer drag. Walking-path alternative label (ML-V21) covered by fixture checks; **not validated on a real phone.** | ML-H4 moderated phone sessions |
| ML-V24 | Shipped on `main` in Round 6 (#32 `c540794`, 41,028 B) and verified by `test/round6.mjs` at 360 and 1280 px, online, offline, blocked-host and without WebGL; 360 px `#online-map` dock occlusion fixed in Round 7 (#35 `c2af3ed`). | R6-3 live host/phone check with ML-H4 |
| ML-V25–ML-V27 | Shipped on `main` in #31 (`c073626`) and re-verified in Round 7 (`test/round5.mjs` and `test/round7.mjs` 44/48 px touch-target scan across all new controls, selection Escape and skip-to-list uncollapse). | Live check and ML-H4 |
| ML-V28–ML-V31 | Shipped on `main` in Round 7 (#146 `ca3a2ac`, #35 `c2af3ed`) and verified by `test/round7.mjs` at 360 and 1280 px (light/dark, online, offline, without WebGL): desktop full-map list toggle (ML-V28), offline `Saved` filter toggle/chip with zero counts (ML-V29), `#directory`/`#map` sort keeping `#board` alphabetical (ML-V30), and card ↔ pin preview + card scroll (ML-V31). | Hosted release and ML-H4 |

**Five-minute demo.** Open the sample, filter by neighbourhood or `Saved`, sort or toggle `Full map`, hover a card to preview its pin, locate a business on the map, open its permanent listing and review QR, and reload offline. The production board is reserved for approved founders. [Open the sample edition](https://demo.msme-launch.pages.dev/#map)

### Hypotheses and roadmap

ML-H1 measures founder submissions (10 of 30 in 14 days). ML-H2 measures customer retention (20% seven-day return during 14 days). ML-H3 measures willingness to pay (one confirmed pack among ten offers in 30 days). ML-H4 measures phone browsing (four of five moderated visitors reach a listing within 30 seconds). ML-H5 measures willingness to pay before the lease (one confirmed Readiness Check among ten offers in 30 days). The operator records denominators and dates privately and excludes fixtures.

**Ranked next steps (rev 0.10.0).** 1. ML-H4: five moderated 360 px phone sessions ($0, `docs/ml-h4-phone-test.md` #27), including ML-Q19 (map-area default) and R6-3 (offline vs online map usefulness). 2. Pre-opening Readiness Check pre-sale (ML-H5, needs no live listing once ML-Q6, ML-Q13 and ML-Q16 close) alongside concierge founder outreach (ML-H1, ML-H3). 3. Verify Hosted Dev and production readback for Round 7 (#811 `57d2133`, #146 `ca3a2ac`, #144 `66524a4`, #35 `c2af3ed` on `main`). 4. Refresh remaining `agentic-os`, `agentic-graph`, `agentic-commerce-os` and `maplibre-gl` pins in dedicated lanes when needed.

| Phase | Smallest increment | Exit or stop | Active budget |
|---|---|---|---|
| 0 · Admission | Reuse the existing product and its registered planning lane. | START admitted this document at the baseline above. | Complete |
| 1 · Concierge board and pack offer | Declared ordering, zero public counters, permanent slugs and manual pack rehearsal. | ML-V1 online and offline; start ML-H1 and ML-H3 after ML-Q2, ML-Q4 and ML-Q6. | 2 build days, $0 |
| 1A · Pre-opening readiness | Prepare rule tables/templates (ML-C9) and area history (ML-C10); offer Readiness Check by hand; add Opening soon (ML-F17) after first paid check. | ML-V15 and ML-V17 on fixtures; start ML-H5; stop paid path after one lower-price retest fails. | 8 active hours, $0; no code before ML-H5 |
| 2 · Directory | Local list/map and bundled geometry. | ML-V2; escalate only a shared renderer export under ML-Q1. | Up to 2 build days if needed |
| 3 · Intake | Public intake after ML-H1, privacy, replay and $0 provider gates pass. | ML-V5; unknown cost or quota blocks activation. | 2 build days after eligibility |
| 4 · Pack checkout | Manual sales first; shared checkout only after a receipt-backed sale. | ML-V6 and ML-H3; stop after one lower-price retest fails. | 1 build day + 30-day window |
| 5 · Listing and follow-up | Review/social links, alternatives, private recap and agent route parity. | ML-V3, ML-V4, ML-V7, ML-V8, ML-V9. | 3 build days after prerequisites |
| 6–8 · Browse rounds 3–5 (done) | Pin groups, sheet, phrase filter, shortlist (#21, #23, #24, #143); selection links, phone bar, examples, share (#29, #30, #144); touch targets, Escape, skip links (#25, #31, #145). | ML-V10–ML-V14, ML-V18–ML-V23, ML-V25–ML-V27 passing; phone sheet gated by ML-H4. | Shipped on `main`, $0, 40,566 B at #31 |
| 9 · Open on the map (round 6, done on `main`) | Offline default, demoted OpenStreetMap link and opt-in `2d-modern` secondary (#32 `c540794`). | ML-V24 passing in `test/round6.mjs`; R6-3 live phone check joins ML-H4. | Shipped on `main`, $0, +462 B (41,028 B) |
| 10 · Comparative browse polish (round 7, done on `main`) | R7-1 `agentic-os` forensics skill (#811 `57d2133`), R7-2 Design System (#146 `ca3a2ac`) + Base (#144 `66524a4`) owners, R7-3 `msme-launch` wiring & `<600`-line split (#35 `c2af3ed`). | ML-V11, ML-V12, ML-V18, ML-V19, ML-V28–ML-V31 passing in `test/round7.mjs`. Roll back by reverting #35 (`c2af3ed`). | Shipped on `main`, $0, +1,959 B (42,987 B); ranks below phases 1–4 |

## GTM

- **First segment.** Newly opening or recently opened independent Singapore food and beverage businesses. The founder buys and the local customer browses. Retail, services and additional cities follow evidence from this cohort. The pre-opening wedge below also includes non-F&B service businesses.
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
| Licence and fit-out order | Renovating before aligning to food-licence layout rules can delay opening by 4 to 8 weeks | Industry association guide; motivates dated licence sequence |
| Upfront cash and manpower | ~S$60,000 upfront on S$15,000 monthly rent before renovation; manpower ~30% of operating costs | News reports; motivates cash and break-even sheet |
| Survival estimates | ~30% of new F&B close within two years (agency page); 57% survive five years (law network study) | Mixed scope/date; unverified |
| Address-level reports (Spotfic, Locus, Symaps) · POI (GapMaps) · SME analytics (Parrot Social, RFi SME MAP) · Platform programmes (Grab Full House Mission) | Credit/chain competitor, demographic & foot-traffic reports; market-level research; post-opening onboarding & free workshops | None found bundling a pre-sign unit timeline, cash sheet, lease checklist, quote comparison and openings/closures history (ML-F18; foot-traffic/demographics stay out per ML-F19, ML-A12) |

## From-0-to-1 coverage

All 16 domains have a disposition: 9 covered, 4 deferred and 3 inapplicable for this increment (16/16 dispositioned; 9/13 applicable domains covered). The product owner holds each revisit unless a role is named below.

| Domain | Disposition | Evidence or next decision |
|---|---|---|
| C01 Customer pain | Covered | Founder and customer hypotheses in PRD. Validate with ML-H1. |
| C02 Market size | Deferred | Use two sizing methods after ML-H1. |
| C03 Offer and alternatives | Covered | GTM pack and price hypotheses. Test ML-H3 and ML-H5. |
| C04 Product experience | Covered | ML-F1–ML-F33, keyboard access, 44/48 px touch targets and offline acceptance. ML-H4 tests phone browsing. |
| C05 Architecture | Covered | ML-C1–ML-C10, browse reuse records (rev 0.4.0 and rounds 4 to 7) and ML-D1–ML-D6. Revisit shared map export at ML-Q1. |
| C06 Quality and security | Covered | Consent, failure, offline, CSP and provider rules. Close ML-Q6. |
| C07 Decisions | Covered | ML-A1–ML-A22. |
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

The concierge edition was admitted at `799a84667de5060f3a1dc2eb4b4360caeab0849b` under v0.1.0, and [docs/handoff.md](docs/handoff.md) records the hosted release receipts. Canonical `main` is at `c2af3edd1d364d6e4d30c6b418260bb87b018f08` (integrating Round 6 `#32` `c540794` at 41,028 initial gzip B, `#28` `50c960f`, `#33` `1a8db38`, `#34` `916116a` and Round 7 `#35` `c2af3ed` at 42,987 initial gzip B). The static build reads product code, templates, records and pinned owner assets, not this Markdown file.

| Surface | Evidence at the verified source revision | Limit |
|---|---|---|
| Domain, static build and agent | `npm run check` passes 14/14 domain, concierge and phrase tests, sample/live builds and MCP stdio round trips (`c2af3ed`). [Domain tests](test/domain.test.mjs) · [MCP checks](test/agents.mjs) | Live edition has zero approved listings. |
| Mobile, desktop and offline | `npm run check:browser` (`test/browser.mjs` + `test/round4.mjs`–`test/round7.mjs`) passes at 360 and 1280 px, light/dark, online, offline and without WebGL. [Browser checks](test/browser.mjs) | Six fictional records; no physical-phone ML-H4 sessions yet. |
| Offer and demand | Read-only offer assessment rejects unverified featuring; live records are empty. [Offer assessment](scripts/offer.mjs) · [Live records](data/launches.json) | No real submission, settlement, recap, paid delivery or revenue. |
| Planning provenance | Consolidated v0.2.0 (`sha256:52c645b8cb50d70a7b8b03276771e770876984a9411b5dbe04b1bd980f05d08a`) and v0.7.0 (`sha256:ce9cfc0de6acb02be48ce0dd3db7819951f4d17257de111d9780148ddffe89a3`) drafts; zero planning-conformance or readiness-proof findings | This file is the sole product-plan SSOT. |

### Release, delivery and rollback

| Boundary | Current evidence | Required action and recovery |
|---|---|---|
| Authoring → source integration | PR #4 (`bc93b76`), PR #5 (`c0212ce`), Rounds 3–7 through PR #32 (`c540794`), PR #28 (`50c960f`), PR #34 (`916116a`) and PR #35 (`c2af3ed`) on `main` (`agentic-os` #811 `57d2133`, `agentic-design-system` #146 `ca3a2ac`, `agentic-base` #144 `66524a4`); `Checks / Domain tests`, `Checks / Browser tests` and `Repository health` (`c1d7d7c` #25) green. | Revert PR #35 (`c2af3ed`) on `main` to restore prior `owners.json` pins if ML-H4 fails. |
| Integrated source → hosted Dev | Direct Upload served static candidates under enforced CSP; mobile/desktop browsers reopened map and founder form offline. [Dev health](https://8c8b2eaf.msme-launch.pages.dev/health.json) | Recheck file hashes, shell routing and CSP after each host upload. |
| Hosted Dev → production | Production (`526ab70` readback: build `15249a4ee67d1c607158`, day 2026-12-04; demo build `d7cd2ea3977c685d4bc6`, day 2026-12-02; 0 live listings; daily scheduled rebuild #26 `1d7cb17`). [Production health](https://msme-launch.pages.dev/health.json) · [Receipts](docs/handoff.md#hosted-release-on-3-december-2026) | Promote sealed packages only via authorized recovery/release and verify live readback. |

**Next bounded handoff.** Confirm eligibility, contact and consent wording (ML-Q2, ML-Q4, ML-Q6) to schedule the first consenting Singapore F&B opening, and confirm Readiness Check rules and price (ML-Q13, ML-Q16) to offer ten pre-opening checks (ML-H5), while running the five moderated ML-H4 phone sessions on the sample edition.

## Planning record

Each row joins one `continuity_id@revision`. Rows changed in revision 0.10.0 are marked.

| Joined revision | Context, intent and directive | Role, action and outcome | Updated |
|---|---|---|---|
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0` | Establish a low-cost daily board and directory from shared owners. Admit a concierge product lane. | Product owner prepared the pilot. Local implementation produced a ranked sample board, list/map, offline edition and read-only routes. | 2026-12-02 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.2.0` | Replace the vote-ranked board and paid featured-slot hypothesis with a declared order and manual Opening Pack. Narrow the pilot to independent Singapore F&B. | Product owner tests consenting launches, one receipt-backed sale and delivery time, adding review/social link-outs, private recap criteria and owner bindings. | 2026-12-03 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.3.0` | Make phone list-and-map browsing faster without accounts, telemetry, model calls or public counts. Extend shared owners rather than adding consumer variants. | Product owner adds ML-F10–ML-F15, ML-V10–ML-V14, ML-H4, ML-A7–ML-A9 and the browse reuse record. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.4.0` to `@0.6.0` | Re-rank ML-F10–ML-F14 from the first REF-A study (0.4.0); correct consumer vs Gateway routes and drop R3-2 (0.5.0); record shipped round 3 (`msme-launch` #21/#23, `agentic-geo` #24, `agentic-design-system` #143), branch checks, page weight and closed ML-Q9/ML-Q12 (0.6.0). | Product owner revises and records round 3 evidence: automated browser checks pass at 360 and 1280 px, offline and without WebGL; real-phone validation awaits ML-H4. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.7.0` | Add pre-opening Readiness Check wedge, private area snapshot and Opening soon listing; add and ship browse round 4 from the second REF-A study (#144, #29, #30 at `14a9bd0`, +2,108 B). | Product owner adds ML-P15–ML-P27, ML-F16–ML-F25, ML-V15–ML-V23, ML-H5, ML-N12–ML-N15, ML-C9–ML-C10, ML-A11–ML-A15, ML-Q13–ML-Q17, ML-D6, closes ML-Q11 (ML-A13 supersedes ML-A10), and merges #28 (`50c960f`). | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.8.0` | Add browse round 5 from the third REF-A study: ML-P28–ML-P32, ML-F26–ML-F30, ML-V24–ML-V27, ML-N16, ML-A16–ML-A18 and ML-Q18–ML-Q20. | Product owner records the round-5 specification; ML-A5, ML-A8 and ML-A15 stand. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.9.0` | Record round 5 as built (`#25`, `#145`, `#31` at `c073626`, 40,566 B on corrected 36,045 B baseline); apply ML-Q18 ruling (ML-A19 supersedes ML-A16, offline default, `2d-modern` secondary, ML-Q21) and specify round 6. | Product owner closes ML-Q18, updates ML-F26, ML-V24, ML-N6, ML-N10 and ML-N16, and corrects pre-round-3 byte and live-credit notes. | 2026-12-05 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.10.0` | **Changed (rev 0.10.0).** Record round 6 (#32 `c540794`, 41,028 B) and #28 (`50c960f`) as shipped on `main`. From a fourth read-only REF-A live UI study using the enhanced `agentic-os` `software-forensics` skill (PR #811 `57d2133`, `7,679` B, 126 lines), specify and ship Browse Round 7 on `main` across `agentic-design-system` (PR #146 `ca3a2ac`), `agentic-base` (PR #144 `66524a4`), `agentic-geo` (`187253a`, reused as-is) and `msme-launch` (PR #35 `c2af3ed`). | Product owner promotes ML-F30 to `Could` (ML-V28), adds ML-P33–ML-P35, ML-F31–ML-F33, ML-V29–ML-V31 and ML-A20–ML-A22, closes ML-Q17 (multi-filter Base codec), completes ML-F12/ML-F21 sheet pointer drag and ML-V11 group zoom-to-separate, fixes 360 px `#online-map` dock layout, splits `web/app.mjs` to 552 lines (<600), and records 42,987 initial gzip B (+1,959 B). Local `dev-proven`, delivered `spec-complete`. | 2026-12-05 |
