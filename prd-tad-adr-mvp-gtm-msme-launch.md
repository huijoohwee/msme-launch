---
title: "MSME Launch: a daily launch board and local directory for new micro, small and medium enterprises"
doc_type: "PRD-TAD-ADR-MVP-GTM"
version: "0.6.0"
revision: "0.6.0"
date: "2026-12-04"
lang: "en-US"
frontmatter_contract: "required"
owner: "MSME Launch product owner"
continuity_id: "PRD-TAD-ADR-MSME-LAUNCH-001"
prd_revision: "0.6.0"
tad_revision: "0.6.0"
adr_revision: "0.6.0"
mvp_revision: "0.6.0"
gtm_revision: "0.6.0"
grounding_revision: "0.6.0"
prior_revision: "0.5.0"
local_rung: "dev-proven"
delivered_rung: "spec-complete"
lifecycle_status: "proposed"
demand_status: "unvalidated"
runtime_readiness_policy: "fail-closed"
lane: "authoring"
universal_scope: false
worktree_id: "agent/device-0232231d4a19/msme-launch-prd-060"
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
  - "msme-launch@8101f54:owners.json"
  - "msme-launch@8101f54:docs/handoff.md"
  - "agentic-design-system@054c6eeced28a145ff262f05e47af97c0657855d:site/map-panel.js"
  - "agentic-design-system@054c6eeced28a145ff262f05e47af97c0657855d:site/floating-panel.css"
  - "agentic-gateway@5c96cb4fe81b9ef4bdee863fd41f8a5ceea43d78:resolver.mjs"
  - "agentic-commerce-os@99c500507c4b4c8d9ed553ec575bf22bad60ac71:README.md"
  - "agentic-geo@3a536741c94e302019a1b46a502d0247354b74ec:src/views.mjs"
  - "agentic-geo@3a536741c94e302019a1b46a502d0247354b74ec:src/core.mjs"
  - "agentic-base@3fbde9cd40ada9f6bca9b0b3c12136a3f3b0ced5:src/query.mjs"
  - "agentic-graph@39c382658f5a2b520df22dd29f685a0245f8b266:docs/agent-mission-workspace-stream.md"
  - "agentic-database@d4e439b432119cb4b766f6dc893b9cbd82dd2021:README.md"
---

# MSME Launch

The pilot gives an independent food or beverage business opening in Singapore one day on a neighbourhood launch board and a permanent listing that customers can find by list or map. A founder who wants help can opt for a paid **Opening Pack**. The operator verifies payment, prepares the listing and delivers the launch materials. Free and paid launches follow the same moderation and ordering rules.

**Product decision for v0.2.0.** Show approved openings in a declared order and remove public votes, counters and ranks. Test whether founders will pay for launch help before building public intake or checkout. The live board orders openings alphabetically and has zero approved records. A separate sample edition contains six fictional businesses. [Live board](https://msme-launch.pages.dev/#board) · [Sample map](https://demo.msme-launch.pages.dev/#map)

**Browse increment for v0.3.0 to v0.6.0.** Make list-and-map browsing faster on a phone without adding accounts, telemetry, model calls or public popularity signals. Group co-located map pins, keep the list in step with the visible map, offer a map-first phone layout, let a visitor keep an on-device shortlist and turn a typed phrase into the existing filters. Every new behaviour extends a shared owner or is recorded as consumer-only with a reason. All v0.2.0 decisions stand, including ML-A5.

**Revision 0.4.0.** It follows 0.3.0 and changes the browse increment only. It re-ranks ML-F10 to ML-F14 from a behaviour study, corrects the gateway premise (no `#category` route exists today), folds in the ML-F11 plan from open pull request #17, and sets the round-3 build plan with one owner change per repository. Identifiers carry forward. Changed rows are marked "rev 0.4.0" in the Planning record.

**Revision 0.5.0.** It corrects the route and build record only. `msme-launch` binds `@today`, `#category` and `/launch` in its own `src/routes.mjs`. The shared Gateway binds no `msme-launch` route, and the Gateway phrase build (R3-2) is dropped. The record now carries the round-3 merges: `agentic-geo` `514e97e` (#24), `agentic-design-system` `fab8576` (#143) and the `msme-launch` wiring merge `6a51db0` (#21). No owner or code change is made by this revision.

**Revision 0.6.0 (this revision).** It records what shipped and what is verified. All five browse features are built and merged: ML-F10 to ML-F14. Their criteria ML-V10 to ML-V14 are covered by automated browser checks at 360 and 1280 px, offline and without WebGL. They are **not yet validated on a real phone**, so the delivered rating stays `spec-complete` and ML-H4 is still to run. The record adds the merged pull requests, the page-weight figures, the branch protection that now requires two checks, the release readback of 4 December 2026, the closed questions ML-Q9 and ML-Q12, and a ranked roadmap. No owner or code change is made by this revision.

## Scope and join

The PRD, TAD, ADR, MVP and GTM share `PRD-TAD-ADR-MSME-LAUNCH-001@0.6.0`. The product owner is accountable for all five. The planning guideline and lifecycle sources are pinned in frontmatter. The local and delivered rungs describe the whole v0.2.0 Must slice. Individual criteria have their own evidence below.

- **Starting point.** The founder and customer pains are hypotheses. There are no recorded founder interviews, paid packs or retention measurements.
- **First outcome.** Within 30 days, ten real businesses publish with consent and at least one pays for the pack with a receipt. Publishing, payment and delivery each require their own evidence.
- **Ownership.** This product owns launch eligibility, scheduling, moderation, public field selection and pack fulfilment rules. Consume shared capabilities at the owner's pinned contract. Request a missing shared export from its owner.
- **Scope.** Mobile and desktop browsers, an offline snapshot and deterministic, read-only agent access. Native apps, advertising networks, hosted social content, public review collection, automated payments and model calls are outside this increment.

## Decision record (ranked next outcome)

| Rank | Uncertainty | Smallest test | Evidence and decision |
|---|---|---|---|
| 1 | Will a founder entrust an opening to a community board? | A curator asks 30 eligible businesses and enters consenting launches by hand. Budget 8 active hours and $0. | ML-H1. Ten submissions in 14 days opens the public-form decision. Fewer than five triggers a segment review. Five to nine leaves the form deferred. |
| 2 | Will a customer return to browse local openings? | Share the dated board for 14 days and measure visits privately under an approved measurement policy. | ML-H2. Target 50 weekly visitors and 20% seven-day return. Below 20 visitors, change the distribution channel. |
| 3 | Will a founder pay for hands-on launch help? | During the same concierge pilot, offer a fixed-price pack to ten eligible founders and deliver it manually. | ML-H3. One human-confirmed payment within 30 days earns the first dollar. At zero paid, test the lower price once, then stop the paid path if it also fails. |
| 4 | Does quicker phone browsing help a customer reach a listing? | Five moderated sessions on the sample edition at 360 px. Each visitor finds a named business type in a named area. Budget 3 active hours and $0. | ML-H4. Four of five reach a listing within 30 seconds. Below three, keep the current layout and do not wire the phone sheet (ML-F12). Runs only after ML-H2 produces real visitors, so it does not outrank ranks 1–3. |

## PRD

### Problem, people and journey

A founder can post an opening to existing followers, but the post is short-lived and its reach beyond those followers is unknown. Customers looking for a new place must compare separate pages. The proposed exchange gives the founder a link worth sharing and the customer a dated, filterable directory.

| Role | Job | Observable outcome |
|---|---|---|
| Founder, buyer and payer | Announce an opening, direct visitors to an owned review page, optionally delegate setup | Receives an approved link and, if purchased, the pack and delivery record |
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

**Build status (rev 0.6.0, read from `gh` on 4 December 2026).** All pull requests below are merged. "Automated" means the checks in `npm run check` and `npm run check:browser`. No criterion has been run on a physical phone.

| Feature | Status | Where it shipped | Criterion evidence |
|---|---|---|---|
| ML-F10 map-area browsing | Shipped | `msme-launch` #21 (merge `6a51db0`) with the positive pan-and-compare check | ML-V10 automated, not yet validated on a real phone |
| ML-F11 pin grouping | Shipped | `agentic-geo` #24 (`514e97e`, `groupScreenPoints`), `agentic-design-system` #143 (`fab8576`, `createMapGroupMarker`), wired in #21 | ML-V11 automated, not yet validated on a real phone |
| ML-F12 phone sheet | Shipped, public use gated by ML-H4 | `agentic-design-system` #143 (sheet positions), wired in #21 | ML-V12 automated, not yet validated on a real phone |
| ML-F13 device-only shortlist | Shipped | `msme-launch` #23 (merge `526ab70`) with a one-line on-device notice | ML-V13 automated, not yet validated on a real phone |
| ML-F14 typed-phrase filters | Shipped, consumer-only | `msme-launch` #21: exact-label phrase search over `filterListings`, removable chips | ML-V14 automated, not yet validated on a real phone |

Supporting merges: `msme-launch` #21 also updated `owners.json` pins; #22 was this PRD at 0.5.0 (`86cb77f`); `agentic-os` #802 (`7e408e8`) added a neutral external-reference mode to the software-forensics skill, which the behaviour study used. The reference product is recorded only as REF-A and is not named or linked.

Fixed-form mapping for the v0.3.0 and v0.4.0 browse features. Each fix reuses the named owner first.

| Feature | Hook | Break | Fix | Close | Min-time / max-value note |
|---|---|---|---|---|---|
| ML-F10 | The visitor pans to a familiar street | The list still shows the whole island | The list follows the visible map on request | Every list card is a marker in view | Built in the consumer from `isPointInMapViewport` (Geo). Remaining work is a positive browser check, no new code. |
| ML-F11 | Two openings sit on one block | One pin hides the other | One group marker that expands | Both are reachable in one tap | Extend Geo with the grouping maths and Design System with the group marker. The consumer only passes rows. |
| ML-F12 | The visitor opens the map on a phone | The list sits below the fold | A draggable list sheet over the map | Map and list visible together | Extend the Design System floating-panel family. No consumer-only sheet. |
| ML-F13 | A visitor plans a weekend walk | Places are forgotten between visits | A device-only shortlist | Shortlisted places open offline | Consumer-only device preference beside the existing saved edition. No account or server. |
| ML-F14 | The visitor types what they want | Three controls to set | Phrase to the existing filters | Filters appear as removable chips | Resolve the phrase in the consumer against the Base filter tree, wired from `src/routes.mjs`. No Gateway phrase entry is built. Zero model calls. Exact match only. |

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
| Browse page weight | Baseline 34,182 initial gzip bytes before round 3. Wiring added 1,405 B and the shortlist 597 B, so the browse increment is within the cap. Measured by the build on 4 December 2026 (ML-Q12 closed) | Each v0.4.0 feature adds at most 8,000 initial gzip bytes. The 200,000-byte ceiling is unchanged. |

A labelled sponsored slot in a fixed position and an optional hand-off to the small-business care agent are Could items after the pilot. Buying a pack does not determine board position. Public voting, leaderboards and awards are excluded.

### Open decisions

| ID | Decision or disposition | Owner and trigger |
|---|---|---|
| ML-Q1 | The local list/map works. Does the renderer owner offer a reusable, licensed shared surface? | Renderer owner before adopting such an export. Keep the present FOSS renderer and accessible list in the meantime. |
| ML-Q2 | Define a new opening. The draft proposes a 90-day window or first listing and includes businesses about to open. | Product owner before screening the first cohort |
| ML-Q3 | Local Singapore land geometry ships with the edition. An external tile service is unnecessary for this MVP. | Product owner reopens only if coverage changes |
| ML-Q4 | Test S$149 for the pack, with S$79 as the single fallback. Both are price hypotheses. | Product owner confirms before the first offer |
| ML-Q5 | Proof of visit is unnecessary for a founder-owned review link. | Curator reopens if the product collects reviews |
| ML-Q6 | Approve the handling of private contact data, outreach and pilot measurement. | Product owner with legal review before the corresponding collection or contact |
| ML-Q7 | Default to business name ascending. A deterministic daily shuffle is an open alternative. | Product owner before changing the published ordering rule |
| ML-Q8 | Decide the social-host allow-list, consent wording and withdrawal procedure. | Product owner with legal review before enabling links |
| ML-Q9 | **Answered, shipped.** A group marker shows its member count ("2 businesses here") as a location aggregate, not popularity, so ML-A5 does not apply. The list keeps no public result count. | Closed by `msme-launch` #21 |
| ML-Q10 | **Shipped with a default.** The shortlist stores listing slugs in the browser only and shows the one-line notice "Your shortlist stays on this device only." The wording stays reviewable. | Product owner under ML-Q6 may change the wording |
| ML-Q11 | Should a selected listing be addressable by URL (the study's per-listing deep link, pattern P5)? The permanent listing slug already gives each business a stable page. Recommendation: out of scope for v0.4.0, because the pain is unmeasured and the change touches the URL contract of ML-N2. Revisit after ML-H2. | Product owner decides before any URL-state work. Not in round 3. |
| ML-Q12 | **Closed.** One baseline is recorded: 34,182 initial gzip bytes before round 3, then +1,405 B (wiring) and +597 B (shortlist), each under the 8,000-byte cap. The behaviour study stays partial: the reference's 360 px filter and sheet controls were not driven, so ML-F12 follows ML-V12 and the floating-panel family. | Closed at R3-0 and R3-4 |

## TAD

### Launch contract and invariants

The product builds a public snapshot from approved records. Each day turns over at midnight in Asia/Singapore. One edition serves the dated board, list, lazy-loaded map and agent queries. Human moderation and payment confirmation can operate through private records during the pilot.

| Record | Fields and visibility |
|---|---|
| Launch | Stable listing ID, scheduled local date, submission time and moderation status. Keep rejection reasons, contact details and consent evidence private. |
| Listing | Permanent slug, name, category, area, description, opening date and optional longitude/latitude. Project only approved public fields. A founder's note, opening offer, review URL and social links require consent. |
| Opening Pack | Business, agreed price and currency, state, receipt reference, intake-complete and delivery times. Keep this ledger and refund history private. |

| ID | v0.2.0 invariant (carried forward unchanged) |
|---|---|
| ML-N1 | Consume shared code, styles and contracts at exact owner pins. The product owns only launch rules, projections and integration. |
| ML-N2 | Publish approved launches only on or after their scheduled date. Preserve slugs across corrections and rebuilds. |
| ML-N3 | Order a day's board by name ascending, then submission time, then stable slug for an exact tie. Exclude votes, public counts and ranks from the edition and its agent projection. |
| ML-N4 | A human-confirmed receipt precedes paid status and fulfilment. Preserve refunds and prevent duplicate fulfilment on retry. |
| ML-N5 | A saved edition opens offline and shows its edition date and connection state. A failed update preserves the last complete edition. |
| ML-N6 | Author the directory's copy, data, code and assets locally or consume licensed shared-owner inputs at their pins. The list and map run from product-owned records and bundled geometry. |
| ML-N7 | Unknown cost, entitlement or headroom blocks the affected provider action. Exhaustion must refuse service at $0. |
| ML-N8 | A social link is a text URL supplied by the founder. Opening the listing never fetches platform content. |
| ML-N9 | Record consent for each business-supplied photo, text or link. On withdrawal, suppress the item in the next published snapshot. An offline device receives removal when it next updates. |
| ML-N10 | Browse state (filters, map area, camera, shortlist) stays on the device. No browse feature sends an event, identifier or query to a server. |
| ML-N11 | Each browse capability has one owner: viewport and grouping maths in Geo, markers, panels and sheets in the Design System, filter trees in Base, phrase routes in the consumer. The consumer passes product rows and keeps no copy or override of those behaviours. Forbid a conflicting, duplicate or overriding variant of any owner capability. |

**Migration from v0.1.0.** Continue reading committed records with legacy `votes` values. On implementation, omit the field from all public projections, remove vote controls, totals, rank labels and vote-based ordering, and update browser and agent expectations together. Test ties with unequal legacy votes, keep dated archive links and permanent slugs, and test an offline device advancing from the old edition. Existing featured flags or draft assessments cannot serve as Opening Pack receipts.

### Components and shared owners — reference implementation

[Owner pins](owners.json) bind assets read by the [build adapter](scripts/owners.mjs). The lifecycle executable is pinned separately in [package.json](package.json) and [package-lock.json](package-lock.json). The source references in frontmatter identify the exact revisions. Shared-owner changes require their own admission.

| Component | Owner and current reuse | v0.2.0 responsibility or gap |
|---|---|---|
| ML-C1 · Launch domain | `msme-launch` validates committed records and projects approved listings. [Domain rules](src/launches.mjs) | Change board ordering and public fields, add consent-aware listing links and private pack tracking. ML-V1, ML-V3, ML-V5, ML-V6, ML-V9. |
| ML-C2 · Records and views | `agentic-base` Table projects snapshot rows. Multi-dimensional Table projects area × category, Kanban groups moderation states, Calendar groups dates. [Snapshot](scripts/snapshot.mjs) · [Curator views](scripts/curate.mjs) | Keep one record identity for all views. Alternatives already derive from category and distance. The linked-record contract is available where a persisted link is needed. ML-V2, ML-V4, ML-V5. |
| ML-C3 · Browser interface | `agentic-design-system` provides dashboard layout, header, cards, toolbar, tokens and icons. `agentic-graph` supplies the Toolbar and Agent Mission Dashboard interaction references. [Dashboard](web/dashboard.mjs) · [Build](scripts/build.mjs) | Use the existing controls across board, list and map. The founder recap can reuse dashboard cards after ML-V7 has private data and access controls. ML-V1, ML-V2, ML-V7. |
| ML-C4 · Maps | `agentic-geo` supplies headless longitude bounds and the viewport test. `agentic-graph` pins the FOSS MapLibre version. The consumer renders bundled Natural Earth geometry and synchronizes selection by listing ID. [Map](web/map.mjs) | Geo owns map math. Graph's private application surface stays in its owner. A shared renderer export remains ML-Q1. Cold offline devices can browse the list when the map bundle is unavailable. ML-V2, ML-V4, ML-V10. |
| ML-C5 · Intake | `msme-launch` currently supports operator entry and read-only public routes. `agentic-commerce-os` is the reuse boundary for a future free-tier edge intake and storage contract. | Add public submission and pack requests only after ML-H1, privacy approval, verified $0 limits and replay-safe writes. ML-V5. |
| ML-C6 · Opening Pack | `agentic-commerce-os` owns merchant offer setup, launch-pack and checkout contracts. The consumer assesses a draft and records matched receipts, delivery and refunds in its private ledger. [Offer assessment](scripts/offer.mjs) | Begin with manual payment confirmation against the agreed amount, currency and receipt. A manual PayNow transfer is a proposed Singapore option. Activate checkout only after ML-V6 has evidence. |
| ML-C7 · Founder recap | Use `agentic-design-system` cards and the `agentic-graph` Agent Mission Dashboard as a reference for organizing observations. | A private operator-delivered recap can precede a founder dashboard. Private event collection and authorization remain open. ML-V7. |
| ML-C8 · Agent routes | `msme-launch` binds `@today`, `#category` and `/launch` in its own `src/routes.mjs` (checked on `main` at `6a51db0`, 4 December 2026). The shared Gateway binds no `msme-launch` route and serves no `#category` route (`resolver.mjs` at `5c96cb4`). ML-F14 phrase handling stays in the consumer and reuses the Base filter tree (`selectRecords` in `agentic-base` `src/query.mjs`) with exact category and area labels only. [Routes](src/routes.mjs) | Keep read-only discovery. `/launch` currently returns `concierge-only`. Keep route parity checks with ML-N3. The Gateway phrase build (R3-2) is dropped. The optional SME care hand-off stays deferred. ML-V8, ML-V14. |

**Browse reuse record (rev 0.4.0).** Exports were inspected at the pins in `owners.json` on 4 December 2026. "Proposed" names a delta the owner has not accepted; it is not an existing capability.

| Capability | Owner, export and pin | Current consumers | Decision and smallest delta | Check |
|---|---|---|---|---|
| Visible-map test (ML-F10) | `agentic-geo` `isPointInMapViewport` in `src/views.mjs` @ `3a53674` | `web/map.mjs`, `web/app.mjs` | **Reuse.** No delta. Add a positive browser check that pans and compares list IDs with markers in view. | `npm run check:browser` (R3-4) |
| Grouping maths (ML-F11) | `agentic-geo` `src/core.mjs` @ `3a53674` exports bounds, distance and longitude helpers only | none | **Extend owner (R3-3).** Proposed pure export `groupScreenPoints(points, {radiusPx})` (detail under ML-F11 below). | Geo unit tests, then ML-V11 |
| Group marker (ML-F11) and phone sheet (ML-F12) | `agentic-design-system` `createMapMarker` in `site/map-panel.js` @ `054c6ee` takes one glyph; floating-panel family in `site/floating-panel.css` @ `054c6ee` | `web/map.mjs`, `web/app.mjs` via the map panel | **Extend owner, one change (R3-1).** Proposed `createMapGroupMarker` next to `createMapMarker`, and proposed sheet positions and keyboard contract in the panel family. One change, because both touch the same package exports. | DS tests, then ML-V11 and ML-V12 at 360 and 1280 px |
| Shortlist store (ML-F13) | `agentic-database` @ `d4e439b` is a trusted-host SQLite store, not a browser store | none | **Retain local.** A device preference beside the service-worker edition. Use Database only if a signed-in, cross-device shortlist is approved, which is `Won't` for this increment. | ML-V13 offline test (R3-5) |
| Phrase to filters (ML-F14) | `agentic-gateway` `createResolver` in `resolver.mjs` @ `5c96cb4` (binds no msme-launch route; no phrase route); `agentic-base` `selectRecords` filter tree in `src/query.mjs` @ `3fbde9c` | `src/routes.mjs`, `scripts/snapshot.mjs` | **Consumer-only, no owner change.** The consumer resolves exact category and area labels to a Base filter tree from its own `src/routes.mjs`. The Gateway phrase build (R3-2) is dropped. | ML-V14 and ML-V8 parity |
| Filter labels and map-area icon (polish) | `agentic-design-system` `createCalendarNavigator` `showLabel` option and `Map` icon @ `054c6ee` | `web/app.mjs`, `web/index.html` | **Reuse.** Done in the browse-polish lane: the calendar's own label is off and the consumer filter label is used, so all filter labels match. | `npm run check`, `npm run check:browser` |

`agentic-commerce-os` and `agentic-graph` need no change for v0.4.0. Graph's Toolbar and Agent Mission Dashboard remain the interaction references for ML-C3 and ML-C7.

`agentic-os` owns START, review, RELEASE and the deploy/rollback protocol. The application owns its static artifact, release targets and product data. No new shared module or always-loaded dependency is required for this document.

**Duplicate and conflict guard (ML-N11).** Before any owner change, the lane must confirm that no existing export already does the job under another name. A second grouping function, a second sheet component or a phrase route that duplicates Base filtering is a defect and is rejected at review.

### ML-F11 pin grouping: plan folded from pull request #17

Pull request #17 (branch `agent/device-0232231d4a19/pin-grouping`, file `.local-plans/pin-grouping.md`, still open) proposed this design. Its content is carried here so nothing is lost. The pull request itself is not closed by this revision; the conductor decides that.

- **Outcome.** Two openings on one block show one group marker. Tapping it shows both businesses, so either is reachable in one interaction. Every listing stays reachable by keyboard and from the list, with or without WebGL.
- **Geo export (R3-3).** `groupScreenPoints(points, {radiusPx})` where `points` is `[{id, x, y}]` in screen pixels. It returns `[{ids, x, y}]`, one entry per group, members in input order, centre at the members' mean position. A lone point is a group of one. It buckets points into a grid of `radiusPx` cells and compares neighbouring cells only. It is pure and deterministic, and it throws on a non-finite coordinate or a radius that is not positive. Owner tests in `agentic-geo/test/core.test.mjs`: identical points form one group; points further apart than the radius stay separate; a chain of three close points forms one group; empty input; invalid input throws.
- **Design System group marker (R3-1).** `createMapGroupMarker(doc, {label, members:[{id, label}], onSelect})` beside `createMapMarker`. It is a native `<button>` with an accessible name such as "2 businesses here" (the count depends on ML-Q9) and `aria-expanded`. Activating it toggles a member list of buttons; choosing one calls `onSelect(id)`. Escape closes the list and returns focus to the group button. Styling uses the existing map marker tokens and an `agentic-map-marker--group` modifier in the shared stylesheet. Touch targets stay at least 48 px at 360 px. Owner tests: accessible name, `aria-expanded` toggling, member selection, Escape and focus return.
- **Consumer wiring (R3-4).** On each update and on `moveend`, project located rows with `map.project`, call `groupScreenPoints`, and render one marker per group. Tapping a group whose members sit at different coordinates zooms to fit them (`fitBounds`, existing `geographicBounds`). If they share a point, or the map is at maximum zoom, the member list opens instead. The selected listing is never hidden inside a closed group: its group shows as pressed, and `focusPin(id)` opens the group before focusing the member. The consumer passes rows only and adds no grouping maths and no marker CSS (ML-N11).
- **SVG fallback.** Without WebGL, single targets remain. The list stays the guaranteed path. Grouping the SVG view is a follow-up only if ML-V11 shows overlapping SVG targets.
- **Browser test strategy (ML-V11).** At 360 px (touch) and 1280 px, offline. (1) Fixture: two sample businesses with identical coordinates, plus one nearby at a different point (test data only). (2) Exactly one group marker covers the two co-located businesses, `aria-expanded="false"`. (3) Tap or click the group: `aria-expanded="true"` and both member buttons are visible; choosing each selects that listing in the list and detail panel. (4) Escape collapses the group and focus returns to the group button; keyboard tab order reaches the group and its members. (5) Zooming in on a group of different points splits it into single markers. (6) No caption box overlaps a neighbouring marker box. (7) Without WebGL, all three businesses remain reachable from the list and the SVG view.
- **Radius.** 32 px, about one marker width. Confirm during the Design System review (R3-1).
- **Rollback.** Restore the previous `owners.json` pins. No data migration.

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

**ML-D4 · Topology · flowchart LR · v2, 2026-12-03.** The browser reads the static edition and its map locally, and the optional edge writer would keep requests private.

```mermaid
flowchart LR
  B[Browser] --> H[Static edition]
  B --> D[Device cache]
  H --> G[Bundled map assets]
  B -.-> E[Optional edge intake]
  E -.-> S[Private request log]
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

Flow types for ML-F10–ML-F14: the user journey is ML-D5. The data flow is device-local under ML-N10 and adds nothing to ML-D3. Topology is unchanged from ML-D4. Workflow and orchestration/harness flows are not applicable: no human hand-off or model call takes part. ML-F14 adds a consumer phrase route only; no Gateway route is added.

| Diagram | Node inventory | Implementation boundary | Criteria |
|---|---|---|---|
| ML-D1 | F founder, Q curator, P pack, B board, L listing, V directory | The hosted edition serves the board and directory. Real paid service and founder handoff await pilot evidence. | ML-V1, ML-V2, ML-V5, ML-V6 |
| ML-D2 | F founder, O operator, C commerce record | The private ledger supports manual payment confirmation and delivery. Founder settlement and the first paid delivery await a real pilot transaction. | ML-V6, ML-V7 |
| ML-D3 | E edge log, Q curator, R records, S snapshot, W web views, A agent routes, O offline edition | Local flows use committed records. The dotted edge is proposed. | ML-V1, ML-V2, ML-V5, ML-V8 |
| ML-D4 | B browser, H static edition, D device cache, G map assets, E edge intake, S private log | Static path runs on loopback. Dotted connections require a separately admitted writer. | ML-N5, ML-N7 |
| ML-D5 | P phrase or filters, F filter state, M map, L list, G group marker, D listing, S shortlist | F, M, L and D exist. G, S and phrase input are proposed. | ML-V10–ML-V14 |

### Round-3 build plan (rev 0.5.0)

Round 3 builds the browse features in the shared owners first and wires them once. Rules:

- **One owner change per repository.** Each owner change has its own lane and its own pull request. The two owner changes are: Geo grouping (R3-3) and Design System group marker and phone sheet in one change (R3-1). Both merged: Geo `514e97e` (#24), Design System `fab8576` (#143). The Gateway phrase entry (R3-2) is dropped.
- **One wiring change alone edits `owners.json`.** The msme-launch wiring change (R3-4) is the only change that bumps owner pins. No owner lane edits `owners.json`, so two pin bumps can never collide.
- **Lanes never share a write path.** Each lane names the files it writes in its admission scope. The owner lanes write only inside their own repository. R3-4 writes `web/map.mjs`, `web/app.mjs`, `test/browser.mjs` and `owners.json`. R3-5 writes only consumer files it names at admission.
- **Admission.** Each lane starts with `npm run lane -- <scope> --write=<path>` in its own repository. A refusal from another active lane is a wait, not a reason to retire that lane.

| Step | Scope | ETA (working days, after the previous step) | Time cap | Byte cap | Exit gate |
|---|---|---|---|---|---|
| R3-0 | Re-measure the sample-edition baseline on `main` and close ML-Q9 and ML-Q12 | 0.5 | 2 active hours | none | One recorded baseline and two answers |
| R3-1 | Design System: `createMapGroupMarker` and phone-sheet positions and keyboard contract (one change) | 2 | 6 active hours | Owner-side only; consumer cap applies at R3-4 | DS tests green. Accessible name, Escape, focus return, 48 px targets. |
| R3-2 | Dropped. No Gateway phrase entry is built; ML-F14 stays in the consumer. | 0 | none | none | Not applicable |
| R3-3 | Geo: `groupScreenPoints` pure export with owner tests | 0.5 | 3 active hours | none | Geo tests green, including the four cases in the ML-F11 plan. |
| R3-4 | msme-launch wiring: the only `owners.json` change. Pins for R3-1 to R3-3, consumer `web/map.mjs` and `web/app.mjs`, positive ML-F10 check, ML-V11 to ML-V12 checks, ML-V14 phrase entry in the consumer | 1.5 | 6 active hours | ≤8,000 initial gzip bytes for ML-F11 and ≤8,000 for ML-F12, each measured against the R3-0 baseline | `npm run check` and `npm run check:browser` at 360 and 1280 px, offline and without WebGL |
| R3-5 | msme-launch consumer-only shortlist (ML-F13) in its own lane, no `owners.json` change | 1 | 4 active hours | ≤8,000 initial gzip bytes | ML-V13 offline test |

**Gates and stops.** R3-1 to R3-3 can run in parallel because they touch different repositories, but the pin bump waits for all three. R3-4 may merge when the automated gates pass. The phone sheet is turned on for public visitors only when ML-H4 is at least three of five. If ML-H4 is below three, the wiring change is reverted by restoring the previous `owners.json` pin for the Design System, and ML-F12 stays off. Each step is recorded as a planning-record row when its exit gate passes.

**Priority order.** The build order follows the rank in the table above, with the owner constraints in the rules. ML-F10 (rank 1) needs no owner change and rides in R3-4. ML-F12 (rank 2) and ML-F11 (rank 4) share the Design System change (R3-1). ML-F14 (rank 3) is consumer-only and rides in R3-4. ML-F13 (rank 5) is R3-5.

**Alignment and work-tree integrity.** Before R3-4, compare the findings of the R3-4 run with those of the prior run. Stop at zero `blocker` findings, or after three alignment cycles without fewer open `blocker` findings across two consecutive cycles. Each lane records its `worktree_id` and `agent_id`. Owners of the same capability are never run concurrently.

**Cost and rollback.** Every step is $0 platform spend. Rollback restores the previous `owners.json` pin, or reverts the owner's own pull request. No data migration is needed.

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
| ML-A10 | Keep the per-listing deep link out of v0.4.0 (open question ML-Q11). | The permanent slug already gives each listing a stable page. A selection-in-URL change needs a measured pain and touches the URL contract, so it waits for ML-H2. |

## MVP

The minimum slice is ML-F1, ML-F2, ML-F5 and ML-F6. Development checks cover the complete technical flow using fixtures. The public surface has passed production readback. The delivered rating for the whole slice remains limited by the first genuine founder handoff, confirmed payment and delivery. [Release and verification evidence](docs/handoff.md)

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

The browse-polish lane also aligned the board-date and since-date labels with the other filter labels. `npm run check` passed 9 of 9 tests and the MCP round trip. `npm run check:browser` passed at 360 and 1280 px, offline and without WebGL. A list result count was tried and removed because ML-A5 and the existing browser check forbid public counts.

**Five-minute demo.** Open the sample, filter by neighbourhood, locate a business on the map, open its permanent listing and review QR, then reload offline. The production board is reserved for approved founders. [Open the sample edition](https://demo.msme-launch.pages.dev/#map)

### Hypotheses and roadmap

ML-H1 measures founder submissions (10 of 30 in 14 days). ML-H2 measures customer retention (20% seven-day return during 14 days). ML-H3 measures willingness to pay (one confirmed pack among ten offers in 30 days). ML-H4 measures phone browsing (four of five moderated visitors reach a listing within 30 seconds). The operator records the denominators and dates privately and excludes fixtures.

**Ranked next steps (rev 0.6.0).** 1. ML-H4: five moderated phone sessions on the sample edition at 360 px, $0. 2. Founder and paid-help test: the live board has 0 listings, so ML-H1 and ML-H3 cannot start. 3. A daily scheduled rebuild so the board date stays current. 4. Make the Repository health check green by fixing the `agentic-os doctor` findings. 5. Refresh the `agentic-os`, `agentic-graph`, `agentic-commerce-os` and `maplibre-gl` pins later, each as its own owner lane.

| Phase | Smallest increment | Exit or stop | Active budget |
|---|---|---|---|
| 0 · Admission | Reuse the existing product and its registered planning lane. | START admitted this document at the baseline above. | Complete |
| 1 · Concierge board and pack offer | Replace legacy ordering and public counters, preserve slugs, and rehearse one manual pack from consent to receipt. | ML-V1 online and offline. Start ML-H1 and ML-H3 after eligibility, price and contact decisions. | 2 build days, $0 |
| 2 · Directory | Keep the local list/map and bundled geometry. Reuse ML-V2 against future changes. | No new renderer is needed for the pilot. Escalate only an actual shared export gap under ML-Q1. | Up to 2 build days if a change is needed |
| 3 · Intake | Add public intake only after founder demand, privacy, replay and provider gates pass. | ML-V5. Unknown provider cost or quota blocks activation. | 2 build days after eligibility |
| 4 · Pack checkout | Continue manual sales. Consider shared checkout after a receipt-backed sale. A sponsored slot is optional later. | ML-V6 and ML-H3. Stop after the one permitted lower-price retest fails. | 1 build day plus the 30-day observation |
| 5 · Listing and follow-up | Add review and social links, check alternatives, deliver the private recap and retain read-only agent parity. | ML-V3, ML-V4, ML-V7, ML-V8 and ML-V9. Send shared capability gaps to the owner. | 3 build days after prerequisites |
| 6 · Browse polish (round 3) | The Round-3 build plan above, R3-0 to R3-5, in that order of ownership. | ML-V10–ML-V14 at 360 and 1280 px, offline and without WebGL. Phone sheet on only if ML-H4 reaches three of five. Roll back by restoring the previous `owners.json` pin. | About 10 active working days in total (sum of the R3 ETAs, which assume one lane at a time), $0, each feature ≤8,000 initial gzip bytes. Each owner lane waits on owner review and is rechecked at each owner pull request event. |

Phase 6 is a hypothesis-led Should/Could set. It ranks below phases 1–4, which carry the founder and payer evidence, and proceeds only where it reuses a shared owner. ETAs are planning estimates, not commitments. A lane that passes its time cap stops and reports a question with where it stands.

## GTM

- **First segment.** Newly opening or recently opened independent Singapore food and beverage businesses. The founder buys and the local customer browses. Retail, services and additional cities follow evidence from this cohort.
- **Free offer.** An approved dated launch and permanent directory listing. The founder can share the link or a launch badge. A weekly "new near you" digest page can bring customers back without an email list.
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

| Candidate social host | Proposed intake rule | Decision before activation |
|---|---|---|
| Facebook and Instagram | Founder supplies the HTTPS profile or post URL. Show a text link. | Confirm allowed hosts and current terms under ML-Q8. |
| Xiaohongshu | Preserve founder-supplied share URLs, including `xiaohongshu.com` or `xhslink.com` if approved. | Review short-link destination handling and consent. |
| YouTube | Founder supplies the page URL. Use a text link. | An official privacy-enhanced embed is deferred pending consent, terms and page-weight review. |

The scan did not verify current platform clauses or API rights. Apply ML-A6 to all hosts.

## From-0-to-1 coverage

All 16 domains have a disposition. Nine are covered, four deferred and three inapplicable for this increment. The product owner holds each revisit unless a role is named below.

| Domain | Disposition | Evidence or next decision |
|---|---|---|
| C01 Customer pain | Covered | Founder and customer hypotheses in PRD. Validate with ML-H1. |
| C02 Market size | Deferred | Use two sizing methods after ML-H1. |
| C03 Offer and alternatives | Covered | GTM pack and price hypotheses. Test ML-H3. |
| C04 Product experience | Covered | ML-F1–ML-F14, keyboard access and offline acceptance. ML-H4 tests phone browsing. |
| C05 Architecture | Covered | ML-C1–ML-C8, the browse reuse record and ML-D1–ML-D5. Revisit the shared map export at ML-Q1. |
| C06 Quality and security | Covered | Consent, failure, offline and provider rules. Close ML-Q6. |
| C07 Decisions | Covered | ML-A1–ML-A10. |
| C08 Demonstrable slice | Covered | Per-criterion local evidence and five-minute demo. |
| C09 Distribution | Covered | Singapore pilot channels, activation and ML-H2. |
| C10 Operations at scale | Deferred | Curator reassesses capacity at 20 submissions per week. |
| C11 Legal and data obligations | Deferred | Product owner obtains ML-Q6 review before the affected outreach, measurement or intake. |
| C12 Unit economics | Deferred | Measure price, delivery effort and refunds under ML-H3. |
| C13 Capital | Inapplicable | Bootstrapped at $0. Revisit after the first paid month. |
| C14 Release | Covered | Admitted lane and release/rollback boundaries below. |
| C15 Audience projections | Inapplicable | Revisit a deck, plan or financial model when an audience needs a capital decision. |
| C16 Learning | Inapplicable to observed outcomes | No pilot outcome yet. Record the first threshold decision at ML-H1. |

## Repository implementation checkpoint

The concierge edition was admitted at `799a84667de5060f3a1dc2eb4b4360caeab0849b` under v0.1.0. The table below preserves the historical baseline for the consolidation. The [implementation handoff](docs/handoff.md) now records the released edition and its deployment receipts. The product source and owner references were checked against `main` at `8101f54` for this revision. The planning consolidation changed this document. The static build reads product code, templates, records and licensed owner assets. It does not read this Markdown file.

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

**Main branch protection.** `main` now requires the checks `Checks / Domain tests` and `Checks / Browser tests`. A third job, Repository health (`agentic-os doctor`), runs but is not required, and it failed on `526ab70`. Changing branch protection stays the owner's decision.

**Next bounded handoff.** The operator confirms eligibility, contact and consent wording, then schedules the first consenting food or beverage opening in Singapore. Record a real founder outcome, receipt and fulfilment time before claiming demand or revenue.

## Planning record

Each row joins one `continuity_id@revision`. Rows changed in revision 0.6.0 are marked.

| Joined revision | Context, intent and directive | Role, action and outcome | Updated |
|---|---|---|---|
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0` | Establish a low-cost daily board and directory from shared owners. Admit a concierge product lane. | Product owner prepared the pilot. Local implementation produced a ranked sample board, list/map, offline edition and read-only routes. | 2026-12-02 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.2.0` | Replace the vote-ranked board and paid featured-slot hypothesis with a declared order and manual Opening Pack. Narrow the pilot to independent Singapore F&B. | Product owner tests consenting launches, one receipt-backed sale and delivery time. This revision adds review/social link-outs, private recap criteria, owner bindings and the evidence gaps above. | 2026-12-03 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.3.0` | Make phone list-and-map browsing faster without accounts, telemetry, model calls or public counts. Extend shared owners rather than adding consumer variants. | Product owner adds ML-F10–ML-F15, ML-V10–ML-V14, ML-H4, ML-A7–ML-A9 and the browse reuse record. The browse-polish lane aligned filter labels and marked the map-area control; ML-V11–ML-V14 remain spec-complete. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.4.0` | Changed. Re-rank ML-F10 to ML-F14 from the behaviour study. Correct the gateway premise: no `#category` route exists, so ML-F14 proposes a new exact-match Gateway phrase entry on the Base filter tree (ML-C8, ML-A9). Fold the ML-F11 plan from PR #17 (not closed by this revision). Add ML-Q11 (per-listing deep link, out of scope), ML-Q12 (baseline mismatch), ML-V10 to ML-V14 per-feature criteria, A10, and the round-3 build plan with one owner change per repository, one wiring change that alone edits `owners.json`, and ETA and caps per step. | Product owner revises the browse increment. Owner changes R3-1 to R3-3 and the wiring change R3-4 are planned, not built. No owner or code change is made by this revision. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.5.0` | **Changed (rev 0.5.0).** Correct the route record: `msme-launch` binds `@today`, `#category` and `/launch` in its own `src/routes.mjs`; the Gateway binds no `msme-launch` route; the Gateway phrase build (R3-2) is dropped. Record `msme-launch` PR #21 (wiring merge `6a51db0`) and the shared merges `agentic-geo` `514e97e` and `agentic-design-system` `fab8576`. | Product owner corrects the record. No owner or code change is made by this revision. | 2026-12-04 |
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.6.0` | **Changed.** Record the shipped browse increment: ML-F10 to ML-F14 merged (`msme-launch` #21, #23; `agentic-geo` #24; `agentic-design-system` #143), ML-V10 to ML-V14 automated but not validated on a real phone, two required checks on `main`, page-weight figures, release readback, closed ML-Q9 and ML-Q12, shortlist notice (ML-Q10), ranked next steps. | Product owner records evidence. No owner or code change is made by this revision. | 2026-12-04 |
