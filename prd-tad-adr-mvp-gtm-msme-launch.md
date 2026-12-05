---
title: "MSME Launch: pre-opening readiness, a daily launch board and a local directory for new micro, small and medium enterprises"
doc_type: "PRD-TAD-ADR-MVP-GTM"
version: "0.9.0"
revision: "0.9.0"
date: "2026-12-05"
lang: "en-US"
frontmatter_contract: "required"
owner: "MSME Launch product owner"
continuity_id: "PRD-TAD-ADR-MSME-LAUNCH-001"
prd_revision: "0.9.0"
tad_revision: "0.9.0"
adr_revision: "0.9.0"
mvp_revision: "0.9.0"
gtm_revision: "0.9.0"
grounding_revision: "0.9.0"
prior_revision: "0.8.0"
local_rung: "dev-proven"
delivered_rung: "spec-complete"
lifecycle_status: "proposed"
demand_status: "unvalidated"
runtime_readiness_policy: "fail-closed"
lane: "authoring"
universal_scope: false
worktree_id: "agent/device-0232231d4a19/msme-launch-prd-080"
agent_id: "kirocrew-worker"
guideline_revision: "3.5.1"
load_policy: "on-demand"
source_docs:
  - "huijoohwee.github.io@fc53dc02ea98e3119d1d1015fc72e1747a6d5087:guidelines/prd-tad-adr-mvp-gtm-guidelines.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:guides/prd-tad-adr-mvp-gtm-adlc-assets.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:guides/SYSTEM-PROMPT-RUNTIME.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:docs/START-WORKFLOW.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:docs/adlc-runtime-rules.md"
  - "agentic-os@8cf8d9b8427ae722a8d5cdbc116166e40ca9aca7:docs/RELEASE-WORKFLOW.md"
  - "msme-launch@8101f54:docs/handoff.md"
  - "agentic-gateway@5c96cb4fe81b9ef4bdee863fd41f8a5ceea43d78:resolver.mjs"
  - "agentic-commerce-os@99c500507c4b4c8d9ed553ec575bf22bad60ac71:README.md"
  - "agentic-base@3fbde9cd40ada9f6bca9b0b3c12136a3f3b0ced5:src/query.mjs"
  - "agentic-graph@39c382658f5a2b520df22dd29f685a0245f8b266:docs/agent-mission-workspace-stream.md"
  - "agentic-database@d4e439b432119cb4b766f6dc893b9cbd82dd2021:README.md"
  - "agentic-base@3fbde9cd40ada9f6bca9b0b3c12136a3f3b0ced5:src/record-links.mjs"
  - "agentic-design-system@e30a5b39fc7a4b70d227b26db05ff9ea280f868a:site/floating-panel.js"
  - "agentic-os@7e408e8bfbbe8ff593aabbd25f7fab7bfc3a3a10:skills/software-forensics/SKILL.md"
  - "msme-launch@14a9bd01f5d756acbcc6c41b7ccbd925216686b4:web/phone-sheet.mjs"
  - "msme-launch@c0736266e2f70cf898c96f815d6cb365f2e7d24f:web/app.mjs"
  - "msme-launch@c0736266e2f70cf898c96f815d6cb365f2e7d24f:web/map.mjs"
  - "msme-launch@c0736266e2f70cf898c96f815d6cb365f2e7d24f:scripts/build.mjs"
  - "agentic-geo@187253af825d40cb6781f938b747ca3e5d27b40f:src/views.mjs"
  - "agentic-geo@187253af825d40cb6781f938b747ca3e5d27b40f:src/core.mjs"
  - "agentic-design-system@e30a5b39fc7a4b70d227b26db05ff9ea280f868a:site/map-panel.js"
---

# MSME Launch

The pilot gives an independent food or beverage business opening in Singapore one day on a neighbourhood launch board and a permanent listing that customers can find by list or map. A founder who wants help can opt for a paid **Opening Pack**. The operator verifies payment, prepares the listing and delivers the launch materials. Free and paid launches follow the same moderation and ordering rules.

**Product decision for v0.2.0.** Show approved openings in a declared order and remove public votes, counters and ranks. Test whether founders will pay for launch help before building public intake or checkout. The live board orders openings alphabetically and has zero approved records. A separate sample edition contains six fictional businesses. [Live board](https://msme-launch.pages.dev/#board) · [Sample map](https://demo.msme-launch.pages.dev/#map)

**Browse increment for v0.3.0 to v0.9.0.** Make list-and-map browsing faster on a phone without adding accounts, telemetry, model calls or public popularity signals. Group co-located map pins, keep the list in step with the visible map, offer a map-first phone layout, let a visitor keep an on-device shortlist and turn a typed phrase into the existing filters. Every new behaviour extends a shared owner or is recorded as consumer-only with a reason. All v0.2.0 decisions stand, including ML-A5.

**Revisions 0.4.0 to 0.6.0.** 0.4.0 re-ranked ML-F10 to ML-F14 from a first behaviour study and set the round-3 plan with one owner change per repository. 0.5.0 corrected the route record: `msme-launch` binds `@today`, `#category` and `/launch` in its own `src/routes.mjs`, the shared Gateway binds no `msme-launch` route, and the Gateway phrase build (R3-2) was dropped. 0.6.0 recorded that ML-F10 to ML-F14 shipped (`msme-launch` #21 and #23, `agentic-geo` #24, `agentic-design-system` #143), with ML-V10 to ML-V14 covered by automated browser checks at 360 and 1280 px, offline and without WebGL, but **not yet validated on a real phone**, so the delivered rating stays `spec-complete` until ML-H4 runs. Changed rows are marked in the Planning record.

**Revision 0.7.0.** It adds one promise for the stage before the lease: "Know your opening date, cash and lease risk for your unit before you sign or renovate." A person delivers a paid Readiness Check (a dated licence and fit-out timeline, a cash and break-even sheet, a lease checklist and a quote comparison) with a private area snapshot of nearby same-category businesses and recent openings and closures. A coming opening can appear as an Opening soon listing that becomes a launch on its date. Outputs are planning aids, not legal, tax, financial or licensing advice (ML-N12). Location intelligence here means the area snapshot only; licensed foot-traffic and demographic data stay out (ML-F19). All earlier decisions stand, including ML-A5 and the Opening Pack. It also adds a fourth browse round from a second behaviour study (same anonymous reference, REF-A): a shareable map-selection link on the Base record-link codec, a phone browse bar with Escape and focus return in the Design System sheet, example phrases from published labels, alternatives shown on the map, an always-visible edition date and a share action (ML-F20 to ML-F25). The pre-opening additions are `spec-complete` only. Browse round 4 shipped (`agentic-design-system` #144, `msme-launch` #29 and #30) and was live-checked at `14a9bd0`.

**Revision 0.8.0.** A third read-only behaviour study of REF-A at 1280 and 360 px found four small gaps and one deferred: a maps hand-off link (ML-F26), phone controls under 44 px (ML-F27), Escape on a selection (ML-F28) and skip links (ML-F29). A desktop map-first layout (ML-F30) stays deferred. ML-A5, ML-A8 and ML-A15 stand: no result counts, no account-gated saves, no guided tour.

**Revision 0.9.0 (this revision).** Round 5 is built: `agentic-geo` #25 (`187253a`, `openStreetMapPointLink`), `agentic-design-system` #145 (`e30a5b3`) and `msme-launch` #31 (`c073626`), +380 B on a measured baseline of 40,186 B, now 40,566 B (sample edition). The product owner then ruled on ML-Q18: reuse the `agentic-geo` map, with the offline directory as the default and MapLibre as the secondary. ML-F26 now means "open on the map": the offline directory by default, one opt-in online view (`2d-modern`) loaded only on the visitor's tap, and the OpenStreetMap link demoted to the listing page. ML-V24, ML-N16 and ML-A16 change to match (ML-A19). No owner repository changes; round 6 is two `msme-launch` steps (R6-1, R6-2) and a live check (R6-3). Corrections: the "34,182 B before round 3" figure never reproduced (the build at `6054361` measures 36,045 B); and the rev 0.8.0 claim that a web link "matches the OpenStreetMap credit already shown" was false on the live edition, whose credit had no OpenStreetMap text because `data/walks.json` is empty. Everything new is `spec-complete` only. New identifiers start at ML-P33, ML-F31, ML-V28, ML-H6, ML-N17, ML-C11, ML-D7, ML-A20 and ML-Q22.

## Scope and join

The PRD, TAD, ADR, MVP and GTM share `PRD-TAD-ADR-MSME-LAUNCH-001@0.9.0`. The product owner is accountable for all five. The planning guideline and lifecycle sources are pinned in frontmatter. The local and delivered rungs describe the whole v0.2.0 Must slice. Individual criteria have their own evidence below.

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
| 5 | Does quicker phone browsing help a customer reach a listing? | Five moderated sessions on the sample edition at 360 px. Each visitor finds a named business type in a named area. Budget 3 active hours and $0. | ML-H4. Four of five reach a listing within 30 seconds. Below three, keep the current layout and do not wire the phone sheet (ML-F12). Runs only after ML-H2 produces real visitors, so it does not outrank ranks 1–4. |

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

The browse features below are re-ranked in revision 0.4.0 from the behaviour study's ranked list. The study compared list and map behaviour of an external product, read-only and anonymised. Its patterns are described in our own words. Rank order sets build order. The MoSCoW label sets the acceptance bar.

| Rank | Pain | Feature and priority | Acceptance criterion |
|---|---|---|---|
| 1 | ML-P9 The list and the map disagree after the visitor pans | **ML-F10 · Must** — map-area browsing (the existing control is kept and its check made positive) | **ML-V10 · map-area.** With the map-area control on, the list shows exactly the filtered listings whose markers are inside the visible map, and updates after each pan or zoom. Fixture: eight located listings, three pans. After each pan the list IDs equal the set of markers inside the viewport. Turning the control off restores every filtered listing, including unlocated ones. The control is a pressed-state button with a visible icon and label. |
| 2 | ML-P11 A phone shows the map or the list, rarely both | **ML-F12 · Should** — map-first phone layout, gated by ML-H4 | **ML-V12 · phone-sheet.** At 360 px the map fills the viewport and the list sits in a sheet with collapsed, half and full positions. The sheet is keyboard- and screen-reader-operable, never traps focus, returns focus to its opener when closed, keeps every touch target at least 48 px, and leaves the desktop layout unchanged. |
| 3 | ML-P13 Filters take several taps on a phone | **ML-F14 · Should** — typed-phrase filtering by exact match (see the premise correction in ML-C8) | **ML-V14 · phrase-filter.** A typed phrase sets category and area through the existing filter state when a whole published category or area label appears in it, compared case-insensitively after trimming and whitespace collapse. Words that match no label remain the name search. Each applied filter appears as a removable chip. A phrase with no label match changes no filter and says so. A synonym such as "food" for a label named "Food & Beverage" matches nothing unless the label is published exactly. Zero model calls. The CLI, MCP and WebMCP routes return the same IDs as the browser for the same phrase. |
| 4 | ML-P10 Nearby pins overlap and hide each other | **ML-F11 · Should** — co-located pin grouping (plan folded from pull request #17) | **ML-V11 · pin-group.** At any zoom, markers whose screen positions fall within 32 px of each other form one group marker. Selecting it zooms to separate them, or lists them when they share a point or the map is at maximum zoom. Every listing stays reachable by keyboard and from the list. Captions never overlap a neighbouring marker. The group states its member count only if ML-Q9 is answered yes. |
| 5 | ML-P12 A visitor loses the places they meant to visit | **ML-F13 · Could** — on-device shortlist | **ML-V13 · shortlist.** A visitor can save and remove listings. The shortlist stays on the device, works offline, survives a rebuild, drops withdrawn listings at the next edition and sends nothing to any server. Shortcut: the shortlist holds at most 50 slugs, because the pilot has no evidence of longer lists; upgrade when ML-H2 shows repeat visits. |
| — | Per-listing deep link (behaviour-study pattern P5) | Not in v0.4.0 scope | Recorded as open question ML-Q11. |
| — | Facility counts and listing comparison (study patterns P13 and P14) | Out of scope, not planned | No criterion. Revisit only with a new pain record. |
| 6 | ML-P14 Visitors want to judge a neighbourhood's amenities | **ML-F15 · Won't (this increment)** — amenity layers | No criterion. Transit, school, healthcare and park layers need a licensed dataset in the Geo owner and a page-weight review. Revisit after ML-H4. |

Browse round 4 (rev 0.7.0) comes from the second behaviour study of REF-A, read-only at 1280 and 360 px on 4 December 2026 with the same external-reference rules (the neutral mode added by `agentic-os` #802, `7e408e8`). The study is kept outside this repository. Rank order set build order. All six are built (`msme-launch` #29 and #30, `agentic-design-system` #144) and were live-checked on 4 December 2026 at `14a9bd0` (see Build plans). ML-F21 stays off for public visitors until ML-H4. Not built: finger drag on the sheet (handle and keys only). Untested: the walking-path label on alternatives (ML-V21).

| Rank | Pain | Feature and priority | Acceptance criterion |
|---|---|---|---|
| 7 | ML-P22 A visitor cannot send someone the map view with the business they picked | **ML-F20 · Should** — shareable map-selection link | **ML-V18 · selection-link.** Selecting a listing in the map or directory view writes one same-document link built with the Base record-link codec: view, listing ID and area. Opening that link on another device selects the listing, sets the area filter and centres the map on it, or shows the list when the map is unavailable. Back and Forward step through selections. A link to a withdrawn listing or an unknown area opens the plain view and says the listing is no longer in this edition. The link carries no shortlist, phrase, camera or device data (ML-N15). Category, phrase and since-date stay out of the link until ML-Q17 is answered. |
| 8 | ML-P23 On a phone, the list, filters and map-area control are hard to reach together | **ML-F21 · Should** — phone browse bar and sheet keys, gated by ML-H4 with ML-F12 | **ML-V19 · phone-bar.** At 360 px with the sheet collapsed, one bar shows the list toggle, a Filters entry and the map-area control, each at least 48 px. Filters open inside the sheet. A visible handle and the keyboard move the sheet between collapsed, half and full. Escape moves it one step down and returns focus to the control that opened it. The bar names active filters through the existing chips and shows no result count (ML-A5). The desktop layout is unchanged. |
| 9 | ML-P24 A visitor does not know what the phrase box understands | **ML-F22 · Could** — example phrases | **ML-V20 · phrase-examples.** Up to three example phrases appear under the empty search box, each built from a published category label and a published area label in the current edition. Choosing one fills the box and applies it through ML-F14. An edition with no category or area labels shows none. Zero model calls. The examples are the same for every visitor on the same edition. |
| 10 | ML-P25 Nearby alternatives cannot be seen on the map | **ML-F23 · Could** — alternatives on the map | **ML-V21 · alternative-locate.** Each nearby alternative with coordinates has a "Show on map" action that selects it in the map view through the existing locate action. An alternative without coordinates has no such action. A saved walking path, when one exists, is named next to the straight-line distance. No new distance maths in the consumer. |
| 11 | ML-P26 A visitor cannot tell how current the directory is | **ML-F24 · Could** — edition date always shown | **ML-V22 · edition-date.** The directory and map views always state the edition date, online and offline. Offline keeps the existing connection message (ML-N5). The date comes from the snapshot, not the device clock. |
| 12 | ML-P27 A visitor or founder wants to pass a listing on | **ML-F25 · Could** — share a listing | **ML-V23 · share-listing.** A listing page offers Share. Where the browser has a share sheet, it opens with the listing name and its permanent link. Otherwise the link is copied and the page says so. No third-party script, counter or request is added. Cancelling the share sheet changes nothing. |
| — | First-visit guided tour (study pattern P25) | **Won't** | No criterion. In REF-A it held keyboard focus on the phone and repeated what labels already say. The empty-state copy stays the guide. |
| — | Canvas-drawn pins and small facility toggles (study patterns P23 and P24) | **Won't** | Keep the named DOM pin buttons and 48 px targets, which REF-A does not have. |

Browse round 5 (rev 0.8.0) comes from the third behaviour study of REF-A, read-only at 1280 and 360 px on 4 December 2026, walked side by side with the sample edition on `main` at `14a9bd0` and driven by scripted Chrome. The study is kept outside this repository. Rank order sets build order. All five were built in round 5 (`msme-launch` #31 at `c073626`, `agentic-geo` #25, `agentic-design-system` #145) and pass the automated browser checks at 360 and 1280 px, offline and without WebGL (`test/round5.mjs`). They are not live-checked. ML-F26 is reshaped by the ML-Q18 ruling and rebuilt in round 6. The study found ML-F10 to ML-F25 present and working at both widths; the gaps below are the ones it measured.

| Rank | Pain | Feature and priority | Acceptance criterion |
|---|---|---|---|
| 13 | ML-P29 Small controls on the phone map are hard to hit | **ML-F27 · Should** — phone touch targets | **ML-V25 · touch-targets.** At 360 px in the map, directory and listing views every standalone control outside running text, including the map zoom buttons, "Locate on map", the summaries, the pack link and the brand link, is at least 44 × 44 px. The sheet handle and group marker keep 48 px. An automated bounding-box scan at 360 px fails the check on any smaller control. Desktop spacing is unchanged. |
| 14 | ML-P28 A visitor who found a new place cannot see it in its surroundings or take it into navigation | **ML-F26 · Should** — open on the map: offline default, online secondary (ML-Q18 ruling, rev 0.9.0) | **ML-V24 · map-open.** (a) Default: a business with coordinates offers one "show on the map" action on its listing page that selects it, sets its area and centres the offline directory through the ML-F20 link. It sends no request to any other host and works offline and without WebGL. (b) Secondary: where WebGL and a connection exist, an "Online map" control, off at every visit, names its host and about 1 to 2 MB beside it. Until the tap the page makes zero requests to that host. After the tap the same businesses, selection, area and camera show on the Geo `2d-modern` view, every added request goes to that one host, and the credit names OpenFreeMap, OpenMapTiles and OpenStreetMap contributors. A failed or blocked load returns to the offline map and says so. The choice is stored nowhere and is in no link. (c) One text link to OpenStreetMap on the listing page only, absent without coordinates, sending nothing until followed (ML-N16). |
| 15 | ML-P30 A keyboard user cannot clear a selected business with Escape | **ML-F28 · Could** — Escape on a selection | **ML-V26 · selection-escape.** With focus inside the map panel and a business selected, Escape clears the selection as Close does, updates the link, and returns focus to that business's pin. With nothing selected, or during IME composition, Escape does nothing. |
| 16 | ML-P31 A keyboard user needs 22 to 34 Tab presses to reach the list | **ML-F29 · Could** — skip links | **ML-V27 · skip-links.** From the top of the page a skip link to the list is reached within three Tab presses at 360 and 1280 px. Activating it moves focus to the list heading. |
| — | ML-P32 On a desktop the map fills about half the window | **ML-F30 · Won't (this increment)** — desktop map-first layout | No criterion. The device split is unmeasured (ML-H2). Revisit with a Design System size property and a list hide control if desktop visits dominate. |
| — | Whole-card selection (study pattern P28), visible result counts, account-gated saves, pin value layer, re-openable guide (patterns P26 to P35) | **Won't** | No criterion. Nested controls, ML-A5, ML-A8 and ML-A15 stand (ML-A18). |

Fixed-form mapping for the `Must` features (ML-F10, ML-F16), the unshipped pre-opening features and ML-F26. Shipped `Should` and `Could` browse features (ML-F11 to ML-F14, ML-F20 to ML-F25, ML-F27 to ML-F29) are recorded in the reuse records. Each fix reuses the named owner first.

| Feature | Hook | Break | Fix | Close | Min-time / max-value note |
|---|---|---|---|---|---|
| ML-F10 | The visitor pans to a familiar street | The list still shows the whole island | The list follows the visible map on request | Every list card is a marker in view | Built in the consumer from `isPointInMapViewport` (Geo). Remaining work is a positive browser check, no new code. |
| ML-F16 | A founder is about to sign a lease or start fit-out | Licence sequence, cash, lease terms and quotes are checked late or not at all | A reviewed readiness output for the founder's unit | The founder knows the earliest realistic opening date, upfront cash and break-even, lease terms to confirm and the quote differences before signing | Templates and committed rule tables, delivered by a person. No code before ML-H5. The Base Calendar view can group timeline dates if a persisted view is needed. ML-N12 limits what it may claim. |
| ML-F17 | The founder knows the target date weeks before opening | Nothing public exists until launch day | An Opening soon listing | Visitors and roundup editors see a coming opening, and it becomes the launch on its date | Consumer-owned status and view. Reuses the board ordering and permanent slugs. |
| ML-F18 | The founder is choosing between units | Who opened, closed or competes nearby is unknown | A private area snapshot built from recorded businesses | The founder sees nearby same-category businesses and recent openings and closures with source and as-of date | Reuses alternatives (ML-F4) and Geo distance. The new work is the opened and closed history records. Coverage is the limit (ML-Q15). |
| ML-F26 | The visitor picks a new place | The map shows only the bundled directory, and the visitor may want streets around it | The offline directory shows it, with one opt-in online view | The visitor sees the place in context, and nothing is sent before the tap | Both views are Geo views opened through `openMapLibreView`. Consumer-only wiring, one CSP host and a disclosure. No new owner export. |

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
| Browse page weight | 36,045 initial gzip bytes before round 3 (`6054361`, #14), 40,186 at `14a9bd0` and 40,566 at `c073626` (sample edition; live edition 38,680). Round 3 added 4,110 B in four steps, round 4 +2,108 B, round 5 +380 B (ML-Q12 closed) | Each v0.4.0 feature adds at most 8,000 initial gzip bytes. Round 6 adds at most 750 B in total. The 200,000-byte ceiling is unchanged. |
| Readiness Check | 0 verified payments or deliveries | One paid among ten offers by day 30 (ML-H5). Deliver within 48 hours of complete intake, time the first three against 90 operator minutes each, and record whether five of ten delivered founders report that it changed a lease, fit-out or budget decision. |
| Area snapshot | No history records | Each delivered snapshot states its coverage and as-of date. Record whether the founder reports that it changed a unit decision. |

A labelled sponsored slot in a fixed position and an optional hand-off to the small-business care agent are Could items after the pilot. Buying a pack does not determine board position. Public voting, leaderboards and awards are excluded. Foot-traffic and demographic layers are excluded from this increment (ML-F19).

### Open decisions

| ID | Decision or disposition | Owner and trigger |
|---|---|---|
| ML-Q1 | The local list/map works. Does the renderer owner offer a reusable, licensed shared surface? | Renderer owner before adopting such an export. Keep the present FOSS renderer and accessible list in the meantime. |
| ML-Q2 | Define a new opening. The draft proposes a 90-day window or first listing and includes businesses about to open. For the Readiness Check, also define the pre-opening stage: a lease not yet signed or fit-out not yet started, or up to six months before opening. | Product owner before screening the first cohort |
| ML-Q3 | Local Singapore land geometry ships with the edition. An external tile service is unnecessary for this MVP. | Product owner reopens only if coverage changes |
| ML-Q4 | Test S$149 for the pack, with S$79 as the single fallback. Both are price hypotheses. | Product owner confirms before the first offer |
| ML-Q5 | Proof of visit is unnecessary for a founder-owned review link. | Curator reopens if the product collects reviews |
| ML-Q6 | Approve the handling of private contact data, outreach and pilot measurement. | Product owner with legal review before the corresponding collection or contact |
| ML-Q7 | Default to business name ascending. A deterministic daily shuffle is an open alternative. | Product owner before changing the published ordering rule |
| ML-Q8 | Decide the social-host allow-list, consent wording and withdrawal procedure. | Product owner with legal review before enabling links |
| ML-Q9 | **Answered, shipped.** A group marker shows its member count ("2 businesses here") as a location aggregate, not popularity, so ML-A5 does not apply. The list keeps no public result count. | Closed by `msme-launch` #21 |
| ML-Q10 | **Shipped with a default.** The shortlist stores listing slugs in the browser only and shows the one-line notice "Your shortlist stays on this device only." The wording stays reviewable. | Product owner under ML-Q6 may change the wording |
| ML-Q11 | **Answered (rev 0.7.0).** The permanent listing route `#listing/<id>` already exists (`web/app.mjs` at `c1d7d7c`). A listing selected in the map or directory view becomes addressable through ML-F20, built on the Base record-link codec. The ML-N2 slug contract is unchanged, because the link uses the same permanent ID. | Closed by this revision; built in round 4 (#29) |
| ML-Q12 | **Closed.** The baseline before round 3 is 36,045 initial gzip bytes (the earlier "34,182" figure never reproduced), then +1,405 B (wiring) and +597 B (shortlist), each under the 8,000-byte cap. The behaviour study stays partial: the reference's 360 px filter and sheet controls were not driven, so ML-F12 follows ML-V12 and the floating-panel family. | Closed at R3-0 and R3-4 |
| ML-Q13 | Which licence, lease and cost rules does the Readiness Check encode, from which official sources, how old may a rule be at delivery, and who reviews rules before delivery? | Product owner with legal review before the first offer |
| ML-Q14 | Which non-F&B service categories come first (for example beauty, fitness or tuition), and which licence and fit-out rules differ from F&B? | Product owner before screening a non-F&B cohort |
| ML-Q15 | What source, licence, as-of cadence and minimum coverage apply to the opened and closed history behind the area snapshot? | Product owner under ML-Q6 before ML-F18 ships |
| ML-Q16 | Price the Readiness Check separately from the pack (ML-Q4). No figure is proposed; test one price and one lower fallback, both as hypotheses. | Product owner before the first offer |
| ML-Q17 | Should category, phrase and since-date also travel in the ML-F20 link? The Base codec at `3fbde9c` takes one view, one record and one group parameter. Carrying more filters needs an owner extension (optional named filter parameters), not a consumer parser. | Product owner after ML-H4; then a Base owner lane |
| ML-Q18 | **Answered (rev 0.9.0).** The product owner ruled: reuse the `agentic-geo` map, "Offline as default, MapLibre as secondary". ML-F26 opens the offline directory by default and one opt-in online view (`2d-modern`) as the secondary. The rev 0.8.0 default, a web map link, is demoted to the listing page (ML-A19). | Closed by this revision; built in round 6 |
| ML-Q19 | Should the map-area control start on at phone width? Default stays off. REF-A starts with the list following the map. Pan, then ask a participant what the list should do. | Product owner after the added ML-H4 task |
| ML-Q20 | Where does a visitor send feedback or a contact request? It needs a channel and consent wording, so it falls under ML-Q6. No build. | Product owner under ML-Q6 |
| ML-Q21 | Which online view and tile host does the secondary use? Default: `2d-modern`, the OpenFreeMap "Liberty" style at `tiles.openfreemap.org`, free with no key and no warranty (its terms, read 5 December 2026). `2d` and `3d` use demonstration tiles and globes, and GrabMaps needs a provider adapter and credentials (ML-N7). A change costs one view ID and one policy host. | Product owner before R6-2; revisit if the host fails, changes terms or after ML-H4 |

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

| ID | v0.2.0 invariant (carried forward unchanged) |
|---|---|
| ML-N1 | Consume shared code, styles and contracts at exact owner pins. The product owns only launch rules, projections and integration. |
| ML-N2 | Publish approved launches only on or after their scheduled date. Preserve slugs across corrections and rebuilds. |
| ML-N3 | Order a day's board by name ascending, then submission time, then stable slug for an exact tie. Exclude votes, public counts and ranks from the edition and its agent projection. |
| ML-N4 | A human-confirmed receipt precedes paid status and fulfilment. Preserve refunds and prevent duplicate fulfilment on retry. |
| ML-N5 | A saved edition opens offline and shows its edition date and connection state. A failed update preserves the last complete edition. |
| ML-N6 | Author the directory's copy, data, code and assets locally or consume licensed shared-owner inputs at their pins. The list and map run from product-owned records and bundled geometry; the opt-in online view of ML-N16 is the one exception. |
| ML-N7 | Unknown cost, entitlement or headroom blocks the affected provider action. Exhaustion must refuse service at $0. |
| ML-N8 | A social link is a text URL supplied by the founder. Opening the listing never fetches platform content. |
| ML-N9 | Record consent for each business-supplied photo, text or link. On withdrawal, suppress the item in the next published snapshot. An offline device receives removal when it next updates. |
| ML-N10 | Browse state (filters, map area, camera, shortlist) stays on the device. No browse feature sends an event, identifier or query to a server, except the tile requests of the opt-in online view (ML-N16). |
| ML-N11 | Each browse capability has one owner: viewport and grouping maths in Geo, markers, panels and sheets in the Design System, filter trees in Base, phrase routes in the consumer. The consumer passes product rows and keeps no copy or override of those behaviours. Forbid a conflicting, duplicate or overriding variant of any owner capability. |

| ID | v0.7.0 and v0.8.0 invariants |
|---|---|
| ML-N12 | Readiness outputs are planning aids. Each rule row carries an official-source reference and a last-checked date, each output states its assumptions and a planning-aid notice, an out-of-date rule blocks delivery, and a person reviews every output. No output states a legal, licensing, tax or financial conclusion as fact. |
| ML-N13 | Pre-opening data (unit address, lease terms, quotes, cash figures) and area history records are private to the founder and operator. Exclude them from the public snapshot and agent results. Delete on request. |
| ML-N14 | An area snapshot uses product-owned records or licensed inputs only, states its coverage and as-of date, and contains no foot-traffic, demographic, rent or revenue figure. It fetches nothing from a platform (ML-N8). |
| ML-N15 | A shareable browse link (ML-F20) carries only public view state: the view, a published listing ID and a published area. It never carries shortlist, camera, device or private data, and opening it sends nothing to a server (ML-N10). Category, phrase and since-date join the link only if ML-Q17 is answered yes. |
| ML-N16 | Opening a business on the map keeps the offline directory as the default. One online view (`2d-modern`, ML-Q21) loads only on the visitor's tap, never at page load, map open or selection, and every added request goes to that one host, which the policy names with no wildcard. The control states the host and the size beforehand. The tile host receives the visitor's IP address and the tiles for the area viewed, and no event, identifier or shortlist data. The choice is stored nowhere, is in no link (ML-N15) and does not survive a new visit. An unavailable, blocked or offline online view returns to the offline map with a message, and no WebGL means no control. The online credit names OpenFreeMap, OpenMapTiles and OpenStreetMap contributors. Any outbound map link (OpenStreetMap) is a text link built from one business's published longitude and latitude, followed only on the visitor's action, absent without coordinates, and sends no request when shown. |

**Migration from v0.1.0.** Continue reading committed records with legacy `votes` values. On implementation, omit the field from all public projections, remove vote controls, totals, rank labels and vote-based ordering, and update browser and agent expectations together. Test ties with unequal legacy votes, keep dated archive links and permanent slugs, and test an offline device advancing from the old edition. Existing featured flags or draft assessments cannot serve as Opening Pack receipts.

### Components and shared owners — reference implementation

[Owner pins](owners.json) bind assets read by the [build adapter](scripts/owners.mjs). The lifecycle executable is pinned separately in [package.json](package.json) and [package-lock.json](package-lock.json). The source references in frontmatter identify the exact revisions. Shared-owner changes require their own admission.

| Component | Owner and current reuse | v0.2.0 responsibility or gap |
|---|---|---|
| ML-C1 · Launch domain | `msme-launch` validates committed records and projects approved listings. [Domain rules](src/launches.mjs) | Change board ordering and public fields, add consent-aware listing links and private pack tracking. ML-V1, ML-V3, ML-V5, ML-V6, ML-V9. |
| ML-C2 · Records and views | `agentic-base` Table projects snapshot rows. Multi-dimensional Table projects area × category, Kanban groups moderation states, Calendar groups dates. [Snapshot](scripts/snapshot.mjs) · [Curator views](scripts/curate.mjs) | Keep one record identity for all views. Alternatives already derive from category and distance. The linked-record contract is available where a persisted link is needed. ML-V2, ML-V4, ML-V5. |
| ML-C3 · Browser interface | `agentic-design-system` provides dashboard layout, header, cards, toolbar, tokens and icons. `agentic-graph` supplies the Toolbar and Agent Mission Dashboard interaction references. [Dashboard](web/dashboard.mjs) · [Build](scripts/build.mjs) | Use the existing controls across board, list and map. The founder recap can reuse dashboard cards after ML-V7 has private data and access controls. ML-V1, ML-V2, ML-V7. |
| ML-C4 · Maps | `agentic-geo` supplies headless longitude bounds and the viewport test. `agentic-graph` pins the FOSS MapLibre version. The consumer renders bundled Natural Earth geometry and synchronizes selection by listing ID. [Map](web/map.mjs) | Geo owns map math. Graph's private application surface stays in its owner. A shared renderer export remains ML-Q1. Cold offline devices can browse the list when the map bundle is unavailable. The online secondary is the same Geo view registry (ML-F26, ML-A19). ML-V2, ML-V4, ML-V10, ML-V24. |
| ML-C5 · Intake | `msme-launch` currently supports operator entry and read-only public routes. `agentic-commerce-os` is the reuse boundary for a future free-tier edge intake and storage contract. | Add public submission and pack requests only after ML-H1, privacy approval, verified $0 limits and replay-safe writes. ML-V5. |
| ML-C6 · Opening Pack | `agentic-commerce-os` owns merchant offer setup, launch-pack and checkout contracts. The consumer assesses a draft and records matched receipts, delivery and refunds in its private ledger. [Offer assessment](scripts/offer.mjs) | Begin with manual payment confirmation against the agreed amount, currency and receipt. A manual PayNow transfer is a proposed Singapore option. Activate checkout only after ML-V6 has evidence. |
| ML-C7 · Founder recap | Use `agentic-design-system` cards and the `agentic-graph` Agent Mission Dashboard as a reference for organizing observations. | A private operator-delivered recap can precede a founder dashboard. Private event collection and authorization remain open. ML-V7. |
| ML-C8 · Agent routes | `msme-launch` binds `@today`, `#category` and `/launch` in its own `src/routes.mjs` (checked on `main` at `6a51db0`, 4 December 2026). The shared Gateway binds no `msme-launch` route and serves no `#category` route (`resolver.mjs` at `5c96cb4`). ML-F14 phrase handling stays in the consumer and reuses the Base filter tree (`selectRecords` in `agentic-base` `src/query.mjs`) with exact category and area labels only. [Routes](src/routes.mjs) | Keep read-only discovery. `/launch` currently returns `concierge-only`. Keep route parity checks with ML-N3. The Gateway phrase build (R3-2) is dropped. The optional SME care hand-off stays deferred. ML-V8, ML-V14. |
| ML-C9 · Readiness templates | `msme-launch` would author the documents and sheets from committed rule tables. The `agentic-base` Calendar view can group timeline dates. Proposed; none exists. | Build the rule tables, templates and the `rule-stale` check. No shared export is needed. ML-V15. |
| ML-C10 · Area snapshot | `agentic-geo` distance (core exports bounds, distance and longitude helpers) and the ML-C2 alternatives logic. The consumer would add the opened and closed history records. Proposed; none exists. | Add the private history records and the snapshot check. Confirm the data source under ML-Q15. ML-V17. |

**Browse reuse record (rev 0.4.0 to 0.7.0, shipped).** Inspected at the `owners.json` pins. ML-F10 reuses Geo `isPointInMapViewport` with no delta. ML-F11 extended Geo `src/core.mjs` (`groupScreenPoints`, 32 px radius, #24 `514e97e`) and the Design System `site/map-panel.js` (`createMapGroupMarker`, #143 `fab8576`: `aria-expanded`, member buttons, Escape and focus return); the wiring in `msme-launch` #21 zooms to fit, or lists the members at one point or maximum zoom, and without WebGL the list and SVG view keep every listing reachable. The plan came from pull request #17, now closed. ML-F12 and ML-F21 extended the Design System sheet (`mountBottomSheet`, #144 `b10ddf2`); `web/phone-sheet.mjs` passes the element only. ML-F13 stays on the device because `agentic-database` (`d4e439b`) is a trusted-host SQLite store; a signed-in cross-device shortlist is `Won't`. ML-F14 is consumer-only on Base `selectRecords` (`src/query.mjs` @ `3fbde9c`); the Gateway binds no `msme-launch` route (`resolver.mjs` @ `5c96cb4`). ML-F20 reuses Base `createRecordLinkCodec` (`src/record-links.mjs` @ `3fbde9c`: views `map` and `directory`, record `listing`, group `area`; more filter parameters wait for ML-Q17 and a Base owner lane). ML-F22 to ML-F25 are consumer-only: examples from published labels, the existing locate action and walking paths, the edition status, and the platform share sheet with a copy fallback (move it to the Design System if a second product needs it). Rollback restores the previous `owners.json` pins.

**Browse round 5 reuse record (rev 0.8.0, built).** Inspected at the `owners.json` pins on 4 December 2026, in the order Design System, Geo, Base, Graph, Gateway, Commerce, Database. ML-F26 added one pure link export in Geo (`openStreetMapPointLink`, `src/core.mjs`, `agentic-geo` #25 `187253a`); no link builder existed in the other six owners. ML-F27 and ML-F28 extended the Design System map panel in one change (`site/map-panel.css` touch size for the engine zoom buttons, which needed the extra `.agentic-map-panel` class to outrank the engine's own rule; an `onDismiss` option on `createMapPanel` using the shared `isDismissEscape`; #145 `e30a5b3`). ML-F29 is consumer-only markup, because no skip-link export exists in the Design System, Graph or Gateway. ML-F30 (desktop map-first) and the feedback entry (ML-Q20) stay deferred.

**Round 6 reuse record (rev 0.9.0).** Inspected on 5 December 2026 at `msme-launch` `c073626`, `agentic-geo` `187253a` and `agentic-design-system` `e30a5b3`, then the other five owners at their `main` heads. The full check, with files and lines, is `msme-launch-study/map-for-link-reuse-check.md`, kept outside this repository.

| Capability | Owner, export and pin | Decision and smallest delta | Check |
|---|---|---|---|
| Default: show a business on the map (ML-F26) | `agentic-geo` `tryOpenOfflineDirectory` and the `offline-directory` view (`src/views.mjs`); Base record-link codec (ML-F20); both already wired in `web/map.mjs` and `web/app.mjs` (`showOnMap`) | **Reuse as is.** Wording and placement only: one "show on the map" action leads the listing page, and the third-party link leaves the map selection panel and the map credit. | ML-V24 (a) |
| Secondary: one online view (ML-F26) | `agentic-geo` `geoViews` entry `2d-modern` (Liberty style at one tile host) and `openMapLibreView`, `supportsMapWebGL` (`src/views.mjs`). The Design System panel has no view switch and its touch rule already covers the engine controls. | **Reuse as is, consumer-only.** A control in `#map-dock` outside the panel, a second map built with `openMapLibreView` in the same viewport, the existing marker and group code, one added policy host in `scripts/build.mjs`, an error path back to the offline map, and a credit. | ML-V24 (b) |
| OpenStreetMap link and `openStreetMapPointLink` | `agentic-geo` `src/core.mjs` (#25) | **Keep, demote:** one text link on the listing page. No Geo change. Retiring it would be a Geo change plus a pin bump and would remove the only route to navigation. | ML-V24 (c) |
| Graph, Gateway, Commerce, Database, Base | No view switch or map component | No change. Graph keeps its own persisted modes as a private application surface. | none |

`agentic-commerce-os` and `agentic-graph` need no change for v0.4.0 or rounds 4 to 6. Graph's Toolbar and Agent Mission Dashboard remain the interaction references for ML-C3 and ML-C7. `agentic-os` owns START, review, RELEASE and the deploy/rollback protocol. The application owns its static artifact, release targets and product data. No new shared module or always-loaded dependency is required for this document.

**Duplicate and conflict guard (ML-N11).** Before any owner change, the lane must confirm that no existing export already does the job under another name. A second grouping function, a second sheet component or a phrase route that duplicates Base filtering is a defect and is rejected at review.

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

**ML-D5 · Browse journey · flowchart LR · v2, 2026-12-04.** A phone visitor narrows the directory by phrase or filters, then by map area, and reaches a listing or the shortlist.

```mermaid
flowchart LR
  P[Typed phrase or filters] --> F[Shared filter state]
  F --> M[Map with grouped pins]
  M -->|map-area on| L[List of listings in view]
  F -->|map-area off| L
  M --> G[Group marker expands]
  G --> D[Listing]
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

Flow types for ML-F10–ML-F14: the user journey is ML-D5. The data flow is device-local under ML-N10 and adds nothing to ML-D3. Topology is unchanged from ML-D4. Workflow and orchestration/harness flows are not applicable: no human hand-off or model call takes part. ML-F14 adds a consumer phrase route only; no Gateway route is added. Flow types for ML-F20–ML-F25: the user journey stays ML-D5. Data stays on the device or in the same-document link under ML-N10 and ML-N15, so ML-D3 and ML-D4 are unchanged. No workflow, hand-off or model call takes part. Flow types for ML-F16–ML-F18: the user journey is ML-D6. Delivery follows the ML-D2 hand-off pattern. The data stays private under ML-N13 and adds nothing to ML-D3. Topology is unchanged. No model call takes part. Flow types for ML-F26–ML-F29: the user journey stays ML-D5, with the map (M) opening offline and one opt-in online view of it, and one outbound text link from the listing (D). The data flow is unchanged (ML-D3). ML-D4 gains one dotted edge to the tile host (ML-N16). No workflow, hand-off to a person or model call takes part.

| Diagram | Node inventory | Implementation boundary | Criteria |
|---|---|---|---|
| ML-D1 | F founder, Q curator, P pack, B board, L listing, V directory | The hosted edition serves the board and directory. Real paid service and founder handoff await pilot evidence. | ML-V1, ML-V2, ML-V5, ML-V6 |
| ML-D2 | F founder, O operator, C commerce record | The private ledger supports manual payment confirmation and delivery. Founder settlement and the first paid delivery await a real pilot transaction. | ML-V6, ML-V7 |
| ML-D3 | E edge log, Q curator, R records, S snapshot, W web views, A agent routes, O offline edition | Local flows use committed records. The dotted edge is proposed. | ML-V1, ML-V2, ML-V5, ML-V8 |
| ML-D4 | B browser, H static edition, D device cache, G map assets, E edge intake, S private log, T tile host | Static path runs on loopback. Dotted connections require a separately admitted writer, or the visitor's tap for the tile host (proposed, round 6). | ML-N5, ML-N7, ML-N16 |
| ML-D5 | P phrase or filters, F filter state, M map, L list, G group marker, D listing, S shortlist | All exist (shipped by rev 0.6.0). Round 4 adds a selection link from D, example phrases into P and a phone bar over L; all are proposed. | ML-V10–ML-V14, ML-V18–ML-V23 |
| ML-D6 | U founder, I intake, Y payment, A area history, R preparation, K delivery, S Opening soon, B board | Proposed; none exists. Templates and records are planned (ML-C9, ML-C10). | ML-V15–ML-V17 |

### Build plans

**Round 3 (rev 0.5.0, done).** R3-0 recorded a baseline of 34,182 initial gzip bytes, which was wrong: the build before round 3 measures 36,045 (`6054361`, #14). R3-1 (Design System, #143) and R3-3 (Geo, #24) were the only owner changes. R3-2 (a Gateway phrase entry) was dropped. R3-4 (`msme-launch` #21) was the only change that bumped `owners.json`, and R3-5 (#23) added the shortlist without a pin bump. Every step was $0. The phone sheet stays gated by ML-H4: below three of five, restore the previous Design System pin and keep ML-F12 off.

**Round 4 (rev 0.7.0, done).** Same rules as round 3: one owner change per repository in its own lane and pull request, one wiring change alone edits `owners.json`, lanes never share a write path, and each lane starts with `npm run lane -- <scope> --write=<paths>` from the canonical checkout. Shipped: R4-1 `agentic-design-system` #144 (`b10ddf2`, `mountBottomSheet`); R4-2 `msme-launch` #29 (`85c9d55`, +1,601 initial gzip bytes, no pin bump); R4-3 `msme-launch` #30 (`14a9bd0`, Design System pin `fab8576` to `b10ddf2`, +507 B), the only `owners.json` change. Together +2,108 B, inside the 7,000 B cap. ML-F21 rides the ML-F12 switch, so ML-H4 gates both, and rollback is reverting #30. Live check at `14a9bd0` (scripted Chrome at 360 and 1280 px; no visual review): ML-V10 to ML-V14 and ML-V18 to ML-V23 passed, no application defect, one flaky harness check (the ML-V18 map-failure case in `test/round4.mjs`, about 8 of 25 sweeps, probable cause a service-worker fetch the page route misses, unconfirmed). Evidence is outside this repository in `msme-launch-study/round4-live-verify.md`.

**Round 5 (rev 0.8.0, done).** R5-1 `agentic-geo` #25 (`187253a`), R5-2 `agentic-design-system` #145 (`e30a5b3`) and R5-3 `msme-launch` #31 (`c073626`, the only `owners.json` change): +380 B on a measured 40,186 B baseline (cap 2,500 B), now 40,566 B on the sample edition. `npm run check` and `npm run check:browser` passed at 360 and 1280 px, offline and without WebGL (ML-V10 to ML-V27, PR #31). R5-0 was answered by a review: rounds 3 and 4 reproduce within 14 B per step from 36,045 B.

**Round 6 (rev 0.9.0, planned).** The ML-Q18 ruling makes ML-F26 consumer-only: no owner repository changes and no pin bump, so both code steps write only `msme-launch` and run in order, because both write `web/app.mjs`. Same lane rules as round 3. Baseline 40,566 initial gzip bytes (sample edition, PR #31).

| Step | Scope | ETA (working days, after the previous step) | Time cap | Byte cap | Exit gate |
|---|---|---|---|---|---|
| R6-1 | `msme-launch`: the default. One "show on the map" action leads the listing page and uses the ML-F20 link. The OpenStreetMap link moves to the listing page only, and the map selection panel and map credit lose it. Update `test/round4.mjs` and `test/round5.mjs` | 0.5 | 2 active hours | ≤150 B initial gzip | `npm run check` and `npm run check:browser` at 360 and 1280 px, offline and without WebGL; ML-V24 (a) and (c); ML-V10 to ML-V27 still pass |
| R6-2 | `msme-launch`: the secondary. An "Online map" control in `#map-dock`, the disclosure, the Geo `2d-modern` view through `openMapLibreView`, the error path back to the offline map, skipping the offline-only palette and walking-path layers, the credit, and the tile host in `connect-src` (`scripts/build.mjs`). A new browser check with the host routed | 1.5 | 6 active hours | ≤600 B initial gzip and ≤2,500 B gzip in the lazy map chunk | ML-V24 (b): zero requests to the host before the tap, only that host after it, a blocked host returns to the offline map, the control is absent without WebGL and disabled offline, the policy stays enforced and names one host; the existing no-external-request check still passes |
| R6-3 | Live check after publication at 360 and 1280 px with the real tile host, on one real phone if available. Record the result in the PRD | 0.5 | 2 active hours | none | ML-V24 on the deployed edition; ML-H4 gains one task: open a business on the map, then say what the online map adds |

Total 2.5 working days, $0, at most 750 initial gzip bytes. Rollback: revert R6-2 (restores `connect-src 'self'`) and R6-1 (restores the link on the map); no owner pin moves. R6-2 starts on the ML-Q21 default. A change of host is one view ID and one policy host. Known limits of the first version: the online view draws no planning-area fills or walking paths and its choice is not remembered.

**Gates and stops (rounds 4 to 6).** ML-F21 reaches public visitors only if ML-H4 reaches three of five, with the same rollback as ML-F12. Rounds 5 and 6 do not touch the sheet, so ML-F26 to ML-F29 do not wait for ML-H4. A lane that passes its time cap stops and reports where it stands. Every step is $0 platform spend and needs no data migration. Before each wiring merge, compare the run findings with the previous run and stop at zero `blocker` findings, or after three cycles without fewer `blocker` findings across two consecutive cycles. Each lane records its `worktree_id` and `agent_id`. Owners of the same capability never run concurrently.

### Failure, accessibility and operating budgets

| Condition | Required behaviour |
|---|---|
| Edge intake is closed, offline or at quota | Keep read access to the saved edition. Return `concierge-only` for the current submission route. A future writer reports `intake-unavailable` or `quota-exhausted` and acknowledges only a durable write. |
| A submission is retried or two operators act on one pack | Reuse the request identity and apply a conditional state transition. Preserve the receipt, open fulfilment once and keep an audit entry for a refund. |
| Map assets or coordinates are unavailable | Preserve the keyboard-accessible list and selection. Distinguish an unlocated business, a failed map load and an empty filtered result. |
| A link fails validation or the founder withdraws consent | Hide the link, notify the operator and rebuild after correction or withdrawal. Exclude internal consent records from public and agent results. |
| WebGL is unavailable for grouping or the phone sheet | The SVG fallback and the list keep every listing reachable. Group markers and the sheet are enhancements, never the only path. |
| A shortlisted listing is withdrawn or the device storage is cleared | Drop the withdrawn slug at the next installed edition. An empty or unreadable shortlist shows the normal list, with no error to the visitor. |
| A typed phrase matches nothing | Keep the whole phrase as the name search and say no category or area matched. Never guess. |
| A shared link names a withdrawn listing or unknown area, or the share sheet is unavailable | Open the plain view and say the listing is not in this edition. Without a share sheet, copy the permanent link and say so; if copying is refused, show the link as text. |
| A Readiness rule is older than the declared limit | Block delivery with `rule-stale` until a person re-checks the rule against its official source. |
| The founder asks to delete pre-opening data | Delete the private records and log a confirmation without content. |
| Area coverage is below the declared threshold or the unit has no coordinates | Label the snapshot limited or unavailable. Never fill the gap with estimates. |
| A build or cache update fails | Continue serving the preceding complete snapshot. Restore committed inputs for a rebuild. Replay a future private log only after verifying its deduplication and moderation history. |

Use semantic control names, visible keyboard focus and a list equivalent for every map action. Escape submitted text, keep founder contacts and raw analytics private and enforce CSP before production. Local sample Dev uses report-only CSP. Hosted Dev and production enforce CSP. Any proposed anti-bot service must satisfy the same $0 and privacy rules.

Keep files below 600 lines, each served chunk below 500,000 bytes and initial transfer at most 200,000 gzip bytes. Load the map on demand. The build reports initial gzip bytes (ML-Q12 closed). The MVP requires zero model calls. An external wait reopens on evidence of its named prerequisite.

## ADR

| ID | Decision | Rationale, consequence and revisit |
|---|---|---|
| ML-A1 | Build a daily static, offline-readable edition. Defer the single free-tier edge writer. | The static path already runs locally. Human intake is enough for the first ten founders. Revisit a writer when ML-H1 passes and ML-Q6 and the hard-zero provider gate close. Reassess capacity after three quota-exhaustion days in a week. |
| ML-A2 | Reuse each owner's exact revision and keep launch-specific policy in the consumer. | Existing record views, UI, map math, resolver and commerce contracts cover the pilot. Route missing exports to their owners. Revisit ML-Q1 only when an eligible export exists. |
| ML-A3 | Build an original dated board, category browse, archive, founder notes, opening offers, nearby alternatives and synchronized list/map. | Use consented records or labelled fictional examples, original presentation and licensed local assets. Validate navigation and usefulness with ML-H2. |
| ML-A4 | Concierge launches and manual pack fulfilment precede public intake and checkout. | A founder conversation tests eligibility, pain and willingness to pay at low cost. Ten submissions from 30 invitations open the public-form decision. |
| ML-A5 | Remove voting, public counters, ranking and awards. Keep a stable declared order and a private recap. | Popularity signals need traffic and abuse controls before they offer any value to this segment. This supersedes the v0.1.0 board and featured-slot hypothesis. Revisit ordering only after ML-H2 and ML-H3. |
| ML-A6 | Allow founder-supplied social URLs as link-outs, with recorded consent and removal on request. | This meets the discovery need without downloading third-party content. Defer feeds, APIs and embeds. Revisit only after ML-H2 and the ML-Q6/ML-Q8 review. |
| ML-A7 | Build pin grouping, the group marker and the phone sheet in Geo and the Design System, then consume them at exact pins. Group marker and phone sheet ship in one Design System change. | Alternatives were a consumer-only grouping (rejected: a second owner of map maths and marker styling, against ML-N11) and the pinned map renderer's built-in source clustering (rejected for now: it replaces the shared accessible DOM markers and has no SVG fallback). Owner extensions reach other products. Revisit if the owner declines the export. |
| ML-A8 | Keep the shortlist on the device. No account and no Database record. | It meets ML-P12 at $0 with no personal data. A cross-device shortlist needs sign-in, consent and the Database host, so it is `Won't` for this increment. Revisit after ML-H2 shows repeat visitors. |
| ML-A9 | Resolve typed phrases by exact match against published category and area labels, in the consumer on the Base filter tree. No model call. | Deterministic, free and identical for browser and agent routes. The Gateway binds no `msme-launch` route and the Gateway phrase build (R3-2) is dropped. Fuzzy or model-based parsing is deferred until ML-H4 shows unmatched phrases are common. |
| ML-A10 | Superseded by ML-A13 (rev 0.7.0). It kept the per-listing deep link out of v0.4.0. | The permanent slug already gives each listing a stable page, and ML-A13 reuses that ID, so the URL contract of ML-N2 is unchanged. |
| ML-A13 | Encode the map or directory selection with the Base record-link codec (view, listing, area). Add more filters only through a Base extension (ML-Q17). | Alternatives were a consumer query-string parser (rejected: a second link format beside Base, against ML-N11) and filters in `history.state` only (today; not shareable). Revisit after ML-H4. |
| ML-A14 | Put the phone sheet controller (handle, keyboard steps, Escape, focus return) in the Design System beside its sheet positions. | The positions are already a Design System contract set by the host. A consumer controller would be a second sheet owner. Revisit if the owner declines. |
| ML-A15 | Add no guided tour, no visible result count and no canvas-only pins. | The study showed a tour holding focus on the phone. Counts fall under ML-A5. DOM pins keep keyboard access. |
| ML-A11 | Sell a human-delivered Readiness Check to pre-opening founders before the launch pack or any new code. | Cost and delay concentrate before opening, platform programmes address demand after opening, and free workshops mean the output must be specific to the founder's unit. Generic content was rejected because free alternatives exist, and foot-traffic reports because chain-oriented vendors own that data. The check needs no approved listing, so it can run while the board is empty. Correctness depends on the rule tables, so ML-N12 and ML-Q13 apply. Revisit after ML-H5. |
| ML-A12 | Build the area snapshot from product-owned records and licensed inputs only. Defer vendor feeds, scraping and foot-traffic data. | It reuses alternatives and Geo distance at $0 and keeps ML-N6 and ML-N8. The limit is coverage, so every snapshot states it. Revisit after ML-H5 and the ML-Q15 data decision. |
| ML-A16 | Superseded by ML-A19 (rev 0.9.0). It built the maps hand-off as a pure Geo link export and one consumer text link, with a web map link as the default (ML-Q18). | The export (`agentic-geo` #25) and the link (`msme-launch` #31) stay, demoted. The default became the offline map. |
| ML-A17 | Put the touch-target rule for engine map controls and Escape on a selection in the Design System map panel, in one change. Consumer controls use the existing touch token. | The panel already owns pin sizes and the selection region, and `isDismissEscape` is the shared guard. A consumer override of engine CSS would be a second owner. Revisit if the owner declines. |
| ML-A18 | Keep the explicit "Locate on map" action instead of making the whole card a button, keep the map-area control off by default, and keep result counts out. | A card button that contains Save and share buttons nests controls, which REF-A shows is hard for assistive technology. The default direction is untested on people (ML-Q19), and counts fall under ML-A5. Revisit after ML-H4. |
| ML-A19 | Open a business on the map in the offline directory by default, with one opt-in online view as the secondary, both Geo views. Demote the OpenStreetMap link to the listing page. | The owner ruled on ML-Q18: reuse the `agentic-geo` map, offline first, MapLibre second. The rev 0.8.0 default rested on a credit line that the live edition did not show: it appeared only with walking paths, and `data/walks.json` is empty. Alternatives were the web link as default (rejected: the ruling, and a third-party exit), a consumer-owned online style (rejected: a second map owner, ML-N11), the `2d` and `3d` views (rejected: demonstration tiles and globes), GrabMaps (rejected: provider credentials, ML-N7), self-hosted Singapore tiles (not costed; revisit if the host fails or its terms change), and retiring the OpenStreetMap link (rejected: it is the only route to navigation, and removal costs a Geo change and a pin bump). Costs: one policy host, about 1 to 2 MB on the first online view, and one written exception to ML-N10 (ML-N16). Revisit after ML-H4 or on host failure. |

## MVP

The minimum slice is ML-F1, ML-F2, ML-F5 and ML-F6. The pre-opening pilot adds ML-F16, delivered by hand from templates before any code. Development checks cover the complete technical flow using fixtures. The public surface has passed production readback. The delivered rating for the whole slice remains limited by the first genuine founder handoff, confirmed payment and delivery. [Release and verification evidence](docs/handoff.md)

| Criterion | Evidence at the released runtime revision | Next evidence |
|---|---|---|
| ML-V1 | Local and offline tests verify the declared order, permanent slugs, dated boards and v0.1 upgrade. | First approved real launch |
| ML-V2 | The hosted sample verifies list search, five markers and an unlocated listing at 360 and 1280 px. Production passes empty-state and offline navigation checks. | Physical-device use and a real listing |
| ML-V3 | An independent decoder verified the fixture review URL encoded in the QR. The link requires consent. | Founder-approved destination |
| ML-V4 | Automated checks cover same-category alternatives, radius, ordering and the five-result cap. | Real nearby listings |
| ML-V5 | Public projection tests cover moderation, dates and consent. The private ledger records rejection feedback. | Curator's first live decision |
| ML-V6 | The offline form and private ledger support intake, matched payment, idempotent delivery and refunds. Concurrent confirmations produce one transition. | Verified settlement and delivery within 48 hours |
| ML-V7 | A private seven-day recap isolates businesses and deduplicates observations in fixture tests. | Measurement consent and private founder delivery |
| ML-V8 | CLI, MCP stdio and the WebMCP harness agree. The in-app browser queried the hosted production and demo boards. | Additional native hosts |
| ML-V9 | Link tests cover approved hosts, consent and withdrawal. Hosted browsing issued zero external application requests. | Operator approval of production social hosts |
| ML-V10 | The positive pan-and-compare check passes in `npm run check:browser` at 360 and 1280 px, offline and without WebGL (`msme-launch` #21). | Real-phone validation under ML-H4 |
| ML-V11–ML-V14 | Shipped and covered by automated browser checks (pin groups #21/#24/#143, phone sheet #21/#143, shortlist #23, phrase filters #21). `npm run check` and `npm run check:browser` pass on `main` at `526ab70`. **Not yet validated on a real phone.** | ML-H4: five moderated phone sessions |
| ML-V15–ML-V17 | Not started. Each is `spec-complete` only. | Templates and rule tables (ML-C9), area history records (ML-C10), then the named checks |
| ML-V18–ML-V23 | Shipped (#144, #29, #30) and live-checked at `14a9bd0` at 360 and 1280 px: pass, no defect. The ML-V18 map-failure case was flaky in the harness and was changed in #31 (25 clean sweeps). Not built: finger drag on the sheet. Untested: walking-path label (ML-V21). **Not validated on a real phone.** | ML-H4 for ML-V19; fix the flaky ML-V18 case |
| ML-V25–ML-V27 | Merged in `msme-launch` #31 (`c073626`) and covered by automated browser checks at 360 and 1280 px, offline and without WebGL (`test/round5.mjs`). They closed gaps measured on `14a9bd0`: map zoom 29 px and Locate on map 32 px at 360, Escape without effect on a selection, 22 (360 px) and 34 (1280 px) Tab presses to the first card. Not live-checked; whether `c073626` is published was not read in this revision. | A live check (R6-3); ML-H4 for use |
| ML-V24 | Round 5 built the link only and its checks (`test/round5.mjs`) pass. Rev 0.9.0 replaces the criterion: the offline default, the opt-in online view and the demoted link. Not started; `spec-complete` only. | R6-1 and R6-2 browser checks, then R6-3 |

The browse-polish lane also aligned the board-date and since-date labels with the other filter labels. `npm run check` passed 9 of 9 tests and the MCP round trip. `npm run check:browser` passed at 360 and 1280 px, offline and without WebGL. A list result count was tried and removed because ML-A5 and the existing browser check forbid public counts.

**Five-minute demo.** Open the sample, filter by neighbourhood, locate a business on the map, open its permanent listing and review QR, then reload offline. The production board is reserved for approved founders. [Open the sample edition](https://demo.msme-launch.pages.dev/#map)

### Hypotheses and roadmap

ML-H1 measures founder submissions (10 of 30 in 14 days). ML-H2 measures customer retention (20% seven-day return during 14 days). ML-H3 measures willingness to pay (one confirmed pack among ten offers in 30 days). ML-H4 measures phone browsing (four of five moderated visitors reach a listing within 30 seconds). ML-H5 measures willingness to pay before the lease (one confirmed Readiness Check among ten offers in 30 days). The operator records the denominators and dates privately and excludes fixtures.

**Ranked next steps (rev 0.9.0).** 1. ML-H4: five moderated phone sessions on the sample edition at 360 px, $0, using the test kit in `docs/ml-h4-phone-test.md` (#27). 2. Founder and paid-help test: the live board has 0 listings, so ML-H1 and ML-H3 cannot start. The Readiness Check pre-sale (ML-H5) needs no listing and can start first, once ML-Q6, ML-Q13 and ML-Q16 close. 3. Browse round 4 is shipped (#144, #29, #30). The flaky ML-V18 map-failure check now blocks service workers and ran 25 clean sweeps in #31; the cause is unproven. Decide finger drag on the sheet only after ML-H4. 4. Done since 0.6.0 (read with `gh` on 4 December 2026): the daily scheduled rebuild (#26, `1d7cb17`) and the Repository health fix (#25, `c1d7d7c`). 5. Refresh the `agentic-os`, `agentic-graph`, `agentic-commerce-os` and `maplibre-gl` pins later, each as its own owner lane. 6. Browse round 5 is built (#25, #145, #31). Round 6 is planned (R6-1 to R6-3, $0, 2.5 working days): the offline default and the opt-in online map (ML-F26). Add three tasks to the ML-H4 sessions: reach a listing and then say how you would get there, pan the map and say what you expect the list to do (ML-Q19), and open a business on the map and say what the online map adds. It ranks below items 1 and 2.

| Phase | Smallest increment | Exit or stop | Active budget |
|---|---|---|---|
| 0 · Admission | Reuse the existing product and its registered planning lane. | START admitted this document at the baseline above. | Complete |
| 1 · Concierge board and pack offer | Replace legacy ordering and public counters, preserve slugs, and rehearse one manual pack from consent to receipt. | ML-V1 online and offline. Start ML-H1 and ML-H3 after eligibility, price and contact decisions. | 2 build days, $0 |
| 1A · Pre-opening readiness | Prepare templates and rule tables (ML-C9) and area history records (ML-C10) from public sources, then offer the Readiness Check to ten pre-opening founders and deliver it by hand. Add the Opening soon view (ML-F17) only after the first paid check. | ML-V15 on three fixtures and ML-V17 on one fixture unit. Start ML-H5 after ML-Q6, ML-Q13 and ML-Q16 close. Stop the paid path at zero paid after one lower price, and rely on the Opening Pack (ML-H3). | 8 active hours for templates, $0. No code before ML-H5. |
| 2 · Directory | Keep the local list/map and bundled geometry. Reuse ML-V2 against future changes. | No new renderer is needed for the pilot. Escalate only an actual shared export gap under ML-Q1. | Up to 2 build days if a change is needed |
| 3 · Intake | Add public intake only after founder demand, privacy, replay and provider gates pass. | ML-V5. Unknown provider cost or quota blocks activation. | 2 build days after eligibility |
| 4 · Pack checkout | Continue manual sales. Consider shared checkout after a receipt-backed sale. A sponsored slot is optional later. | ML-V6 and ML-H3. Stop after the one permitted lower-price retest fails. | 1 build day plus the 30-day observation |
| 5 · Listing and follow-up | Add review and social links, check alternatives, deliver the private recap and retain read-only agent parity. | ML-V3, ML-V4, ML-V7, ML-V8 and ML-V9. Send shared capability gaps to the owner. | 3 build days after prerequisites |
| 6–7 · Browse polish (rounds 3 and 4, done) | The round-3 build plan, R3-0 to R3-5, and the round-4 plan, R4-0 to R4-3, in that order of ownership. | ML-V10–ML-V14 and ML-V18–ML-V23 at 360 and 1280 px, offline and without WebGL. The phone sheet and ML-F21 stay on only if ML-H4 reaches three of five. Roll back round 3 by restoring the previous `owners.json` pin, ML-F21 by reverting #30 (restoring the pin alone leaves bottom-sheet lines pointing at a missing file) and ML-F20 and ML-F22 to ML-F25 by reverting #29. | Round 3: about 10 active working days, $0, each feature ≤8,000 initial gzip bytes. Round 4: 3.25 days planned, $0, ≤7,000 B in total (+2,108 B measured). Rank below phases 1–4. |
| 8 · Browse polish (round 5, done) | R5-1 Geo #25, R5-2 Design System #145 and R5-3 wiring #31, with ML-V25–ML-V27 passing in automated checks. | Roll back by reverting #31, which restores both pins. | 3.25 days planned, $0, +380 B measured against a 2,500 B cap. |
| 9 · Open on the map (round 6, planned) | R6-1 the offline default and the demoted link, R6-2 the opt-in online view with one policy host, R6-3 the live check. Consumer-only: no owner change and no pin bump. | ML-V24 on the deployed edition, with ML-V10–ML-V27 still passing. Roll back by reverting R6-2 then R6-1. | 2.5 active working days planned, $0, ≤750 initial gzip bytes in total. Ranks below phases 1–4. |

Phases 6 to 9 are a hypothesis-led Should/Could set. It ranks below phases 1–4, which carry the founder and payer evidence, and proceeds only where it reuses a shared owner. ETAs are planning estimates, not commitments. A lane that passes its time cap stops and reports a question with where it stands.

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

The 2 December 2026 authoring draft recorded these leads from a public scan. They are candidates for discovery interviews or distribution. Their traffic, revenue, interest in partnering and suitability for outreach are unverified.

| Lead type | Singapore | Malaysia, for later research |
|---|---|---|
| Editorial new-opening roundups | Time Out Singapore, Burpple, HungryGoWhere, Sethlui, Honeycombers, Tatler Asia, AsiaOne | Tatler Asia, BURO 24/7, The Smart Local |
| Community discovery | Tekka.sg, Tiong Bahru Kakis | No lead recorded |
| Directories and onboarding | Yellow Pages SG, Listing Singapore, Lookup SG, Grab Full House Mission | Outside the initial scan |
| Additional incumbent channels | Google Maps, Carousell and Shopee were outside the scan | Outside the initial scan |
| Location intelligence and SME analytics | Spotfic, Locus, Symaps, GapMaps, Parrot Social, RFi SME MAP | GapMaps (Malaysian point-of-interest data) and Parrot Social (ASEAN) were listed |

Candidate social hosts (Facebook and Instagram, Xiaohongshu including `xiaohongshu.com` or `xhslink.com` if approved, and YouTube) share one intake rule: the founder supplies an HTTPS profile, post or page URL and the product shows a text link. Confirm allowed hosts, current terms, short-link destination handling and consent under ML-Q8 before activation. A privacy-enhanced YouTube embed is deferred pending consent, terms and page-weight review. The scan did not verify current platform clauses or API rights. Apply ML-A6 to all hosts.

### Pre-opening evidence and location-intelligence services — reference implementation

Observed in a public web scan on 3 and 4 December 2026. These are secondary sources. Figures are unverified, differ in scope and date, and are not market sizing.

| Pain | Reported evidence | Source type |
|---|---|---|
| Licence and fit-out order | A startup guide says renovating before aligning to food-licence layout requirements can cause costly changes and delay opening by 4 to 8 weeks | Industry association guide |
| Upfront cash | One operator described about S$60,000 upfront on S$15,000 monthly rent, before renovation | News report |
| Manpower | One restaurateur put manpower at about 30% of operating costs | News report |
| Failure rate | Estimates differ: about 30% of new F&B businesses close within two years (agency page); 57% survive five years (older study cited by a law network) | Mixed |

| Adjacent service | Posture | Gap relevant here |
|---|---|---|
| Address-level location reports (Spotfic, Locus, Symaps) | Competitor, demographic and foot-traffic reports; some credit-based | None found in this scan that bundle a pre-sign timeline, cash sheet, lease checklist, quote comparison and an openings-and-closures history for one unit (unverified) |
| Point-of-interest data (GapMaps) | Brand-level location data for Singapore and Malaysia | Chain-oriented |
| SME analytics (Parrot Social, RFi SME MAP) | F&B SME insights and market research | Market-level, not unit-level |
| Platform programmes (Grab Full House Mission) | Post-opening demand and onboarding for F&B, with free reports and workshops | Does not cover pre-opening decisions. Free workshops anchor price expectations. |

The area snapshot (ML-F18) is the only location-intelligence service in this plan. It does not compete on foot-traffic or demographic data, which these vendors hold (ML-F19, ML-A12).

## From-0-to-1 coverage

All 16 domains have a disposition. Nine are covered, four deferred and three inapplicable for this increment. The product owner holds each revisit unless a role is named below.

| Domain | Disposition | Evidence or next decision |
|---|---|---|
| C01 Customer pain | Covered | Founder and customer hypotheses in PRD. Validate with ML-H1. |
| C02 Market size | Deferred | Use two sizing methods after ML-H1. |
| C03 Offer and alternatives | Covered | GTM pack and price hypotheses. Test ML-H3 and ML-H5. |
| C04 Product experience | Covered | ML-F1–ML-F30, keyboard access and offline acceptance. ML-H4 tests phone browsing. |
| C05 Architecture | Covered | ML-C1–ML-C10, the browse reuse records (rev 0.4.0 and rounds 4 to 6) and ML-D1–ML-D6. Revisit the shared map export at ML-Q1. |
| C06 Quality and security | Covered | Consent, failure, offline and provider rules. Close ML-Q6. |
| C07 Decisions | Covered | ML-A1–ML-A19. |
| C08 Demonstrable slice | Covered | Per-criterion local evidence and five-minute demo. |
| C09 Distribution | Covered | Singapore pilot channels, activation and ML-H2. |
| C10 Operations at scale | Deferred | Curator reassesses capacity at 20 submissions per week. |
| C11 Legal and data obligations | Deferred | Product owner obtains ML-Q6 review before the affected outreach, measurement or intake, and sets the advice boundary under ML-N12 before the first paid Readiness Check. |
| C12 Unit economics | Deferred | Measure price, delivery effort and refunds under ML-H3. |
| C13 Capital | Inapplicable | Bootstrapped at $0. Revisit after the first paid month. |
| C14 Release | Covered | Admitted lane and release/rollback boundaries below. |
| C15 Audience projections | Inapplicable | Revisit a deck, plan or financial model when an audience needs a capital decision. |
| C16 Learning | Inapplicable to observed outcomes | No pilot outcome yet. Record the first threshold decision at ML-H1. |

## Repository implementation checkpoint

The concierge edition was admitted at `799a84667de5060f3a1dc2eb4b4360caeab0849b` under v0.1.0. The table below preserves the historical baseline for the consolidation. The [implementation handoff](docs/handoff.md) now records the released edition and its deployment receipts. The product source and owner references were checked against `main` at `c1d7d7c` for this revision. The planning consolidation changed this document. The static build reads product code, templates, records and licensed owner assets. It does not read this Markdown file.

| Surface | Evidence at the product baseline | Limit |
|---|---|---|
| Domain, static build and agent | `npm run check` passed six domain tests, the live build and an MCP stdio round trip. [Domain tests](test/domain.test.mjs) · [MCP checks](test/agents.mjs) | The live edition built zero listings. Its ranking test exercises v0.1.0. |
| Mobile, desktop and offline | `npm run check:browser` passed at 360 and 1280 px, including list/map selection, saved-edition reload, interrupted cache update, local network isolation and WebMCP test-host registration. [Browser checks](test/browser.mjs) | Six fictional records. No physical-device, hosted Dev or production evidence. |
| Offer and demand | Read-only assessment exists. The consumer rejects unverified featuring. The live input is empty. [Offer assessment](scripts/offer.mjs) · [Live records](data/launches.json) | No real submission, settlement, founder recap, paid delivery or verified revenue. |
| Planning input | Untracked authoring draft `prd-tad-adr-mvp-gtm-msme-launch_v0.2.0.md`, SHA-256 `52c645b8cb50d70a7b8b03276771e770876984a9411b5dbe04b1bd980f05d08a`, joined to the existing product record | This file owns the product plan. The draft is provenance only. |

The planning checker examined one product artifact with zero findings. All pinned source locators and the shared product-owner revisions resolved locally. The workspace fleet ownership scan separately reported competing revisions of the Graph Canvas authoring plan in the lifecycle and graph repositories. Its owners govern that finding. Recheck the fleet scan after they reconcile the plan.

### Release, delivery and rollback

| Boundary | Current evidence | Required action and recovery |
|---|---|---|
| Authoring → source integration | PR #4 integrated the v0.2 plan at `bc93b76b64cf1f0f35fe8d3c55405c9125b85c03`. PR #5 integrated the runtime at `c0212ce5822ef1c7485aeccb82e5cf1976feb65f`. | A reviewed revert can restore source. Retain the release packages separately. |
| Integrated source → hosted Dev | Direct Upload served the static candidate under enforced CSP. Mobile and desktop browsers reopened its map and founder form offline. | Recheck the exact file hashes, shell routing and missing-asset status after a host change. [Dev health](https://8c8b2eaf.msme-launch.pages.dev/health.json) |
| Hosted Dev → production | Production serves the same sealed Pages package and edition as Dev. The retained empty predecessor passed its own preview rehearsal. | Use a separately authorized recovery and verify the resulting live route and returning devices. [Production health](https://msme-launch.pages.dev/health.json) · [Release and recovery receipts](docs/handoff.md#hosted-release-on-3-december-2026) |

**Release of `main` at `526ab70` (done, read on 4 December 2026).** Production `health.json` reports build id `15249a4ee67d1c607158` and day 2026-12-04. The sample edition at the demo address reports build id `d7cd2ea3977c685d4bc6` and day 2026-12-02, which is its fixture day. Both were built from `526ab70`. The live board still has 0 approved listings. The receipt is kept in the workspace study folder, outside this repository.

**Main branch protection.** `main` now requires the checks `Checks / Domain tests` and `Checks / Browser tests`. A third job, Repository health (`agentic-os doctor`), runs but is not required. It failed on `526ab70` and passed on `c1d7d7c` after #25 (Checks run 47342005732: all three jobs succeeded). Changing branch protection stays the owner's decision.

**Next bounded handoff.** The operator confirms eligibility, contact and consent wording, then schedules the first consenting food or beverage opening in Singapore. Record a real founder outcome, receipt and fulfilment time before claiming demand or revenue. In parallel, the operator confirms the Readiness Check rules and price (ML-Q13, ML-Q16) and offers it to ten pre-opening founders.

## Planning record

Each row joins one `continuity_id@revision`. Rows changed in revision 0.9.0 are marked.

| Joined revision | Context, intent and directive | Role, action and outcome | Updated |
|---|---|---|---|
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0` | Establish a low-cost daily board and directory from shared owners. Admit a concierge product lane. | Product owner prepared the pilot. Local implementation produced a ranked sample board, list/map, offline edition and read-only routes. | 2026-12-02 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.2.0` | Replace the vote-ranked board and paid featured-slot hypothesis with a declared order and manual Opening Pack. Narrow the pilot to independent Singapore F&B. | Product owner tests consenting launches, one receipt-backed sale and delivery time. This revision adds review/social link-outs, private recap criteria, owner bindings and the evidence gaps above. | 2026-12-03 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.3.0` | Make phone list-and-map browsing faster without accounts, telemetry, model calls or public counts. Extend shared owners rather than adding consumer variants. | Product owner adds ML-F10–ML-F15, ML-V10–ML-V14, ML-H4, ML-A7–ML-A9 and the browse reuse record. The browse-polish lane aligned filter labels and marked the map-area control; ML-V11–ML-V14 remain spec-complete. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.4.0` to `@0.6.0` | Re-rank ML-F10 to ML-F14 from the first behaviour study and set the round-3 plan (0.4.0). Correct the route record: `msme-launch` binds `@today`, `#category` and `/launch` in its own `src/routes.mjs`, the Gateway binds no `msme-launch` route and the Gateway phrase build (R3-2) is dropped (0.5.0). Record the shipped browse increment, two required checks on `main`, page-weight figures, release readback and the closed ML-Q9 and ML-Q12 (0.6.0). | Product owner revises the browse increment, then records evidence: ML-F10 to ML-F14 merged (`msme-launch` #21 and #23, `agentic-geo` #24, `agentic-design-system` #143), automated checks only, not validated on a real phone. No owner or code change is made by these revisions. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.7.0` | Add a pre-opening wedge for independent food and beverage and non-F&B service businesses and first-time operators: know the opening date, cash and lease risk before signing or renovating. Add a private area snapshot as the plan's location-intelligence service. Add browse round 4 from a second read-only behaviour study of REF-A at 1280 and 360 px. Consolidate the untracked authoring draft `prd-tad-adr-mvp-gtm-msme-launch_v0.7.0.md` (SHA-256 `ce9cfc0de6acb02be48ce0dd3db7819951f4d17257de111d9780148ddffe89a3`, provenance only) and condense the shipped round-3 and pull request #17 records. | Product owner adds ML-P15–ML-P27, ML-F16–ML-F25, ML-V15–ML-V23, ML-H5, ML-N12–ML-N15, ML-C9–ML-C10, ML-A11–ML-A15, ML-Q13–ML-Q17, ML-D6, the round-4 reuse record and build plan, and a pre-opening evidence reference. ML-Q11 is answered and ML-A10 is superseded by ML-A13. All additions are `spec-complete` only; no code or founder evidence exists for them. Checks on `main` at `c1d7d7c` read green with `gh`. After rebasing on `14a9bd0`: record browse round 4 as shipped (#144, #29, #30) with +1,601 B and +507 B, the live-check result, no application defect, one flaky harness check, finger drag not built and walking-path label untested; ML-F21 still gated by ML-H4. No owner or code change is made by this revision. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.8.0` | Add browse round 5 from a third read-only behaviour study of REF-A at 1280 and 360 px: ML-P28 to ML-P32, ML-F26 to ML-F30, ML-V24 to ML-V27, ML-N16, ML-A16 to ML-A18, ML-Q18 to ML-Q20 and the R5 build plan. Condense the shipped round 3 and round 4 records. | Product owner adds a planned set only. ML-A5, ML-A8 and ML-A15 stand. All additions are `spec-complete`. The study is `list-map-behaviour-study-r3.md`, kept outside this repository. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.9.0` | **Changed (rev 0.9.0).** Record round 5 as built (`agentic-geo` #25, `agentic-design-system` #145, `msme-launch` #31 at `c073626`, +380 B on a measured 40,186 B baseline, now 40,566 B). Apply the product owner's ML-Q18 ruling (offline default, MapLibre secondary): close ML-Q18, revise ML-F26, ML-V24, ML-N6, ML-N10, ML-N16 and ML-A16, add ML-A19, ML-Q21 and the round-6 plan (R6-1 to R6-3). Correct the "34,182 B before round 3" figure (36,045 B measured) and the false OpenStreetMap-credit rationale. | Product owner adds a planned set only, with no owner change. ML-A5, ML-A8 and ML-A15 stand: no result counts. The reuse check is `map-for-link-reuse-check.md` and the earlier measurement is `round5-plan-review.md` (section R5-0), both kept outside this repository. All additions are `spec-complete`; no code is changed by this revision. | 2026-12-05 |
