---
title: "MSME Launch: a daily launch board and local directory for new micro, small and medium enterprises"
doc_type: "PRD-TAD-ADR-MVP-GTM"
version: "0.1.0"
revision: "0.1.0"
date: "2026-12-02"
lang: "en-US"
frontmatter_contract: "required"
owner: "MSME Launch product owner"
continuity_id: "PRD-TAD-ADR-MSME-LAUNCH-001"
prd_revision: "0.1.0"
tad_revision: "0.1.0"
adr_revision: "0.1.0"
mvp_revision: "0.1.0"
gtm_revision: "0.1.0"
grounding_revision: "0.1.0"
local_rung: "spec-complete"
delivered_rung: "undocumented"
lifecycle_status: "proposed"
demand_status: "unvalidated"
runtime_readiness_policy: "fail-closed"
lane: "authoring"
universal_scope: false
worktree_id: "workspace-root"
agent_id: "kiro"
guideline_revision: "3.5.1"
load_policy: "on-demand"
source_docs:
  - "huijoohwee.github.io@45b9384c3b3f8994d0ad4325efc1b9b39ab37c38:guidelines/prd-tad-adr-mvp-gtm-guidelines.md"
  - "agentic-os@112a3f12e23b28408e57e7d4d68813bcaa2c157e:guides/prd-tad-adr-mvp-gtm-adlc-assets.md"
  - "agentic-os@112a3f12e23b28408e57e7d4d68813bcaa2c157e:guides/SYSTEM-PROMPT-RUNTIME.md"
  - "agentic-os@112a3f12e23b28408e57e7d4d68813bcaa2c157e:docs/START-WORKFLOW.md"
  - "agentic-design-system@916821e3d0a33692093f29279edcd0c8bb9b16fd:README.md"
  - "agentic-gateway@5c96cb4fe81b9ef4bdee863fd41f8a5ceea43d78:README.md"
  - "agentic-commerce-os@99c500507c4b4c8d9ed553ec575bf22bad60ac71:README.md"
  - "agentic-geo@4dea3f8216488d5300c28fe1713cc561a7c217a6:README.md"
  - "agentic-base@110b3bb8cf6209a720113e2254fd6724ee34dc0d:README.md"
  - "agentic-graph@39c382658f5a2b520df22dd29f685a0245f8b266:docs/agent-mission-workspace-stream.md"
  - "agentic-graph@39c382658f5a2b520df22dd29f685a0245f8b266:README-sme-care-agent.md"
---

# MSME Launch

**Join:** `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0`. One joined record; PRD, TAD, ADR, MVP and GTM are section roles of this file.

A new micro, small or medium enterprise (MSME) has no cheap, trusted place to announce that it exists, collect first reviews and be found by nearby customers. This artifact plans a product that gives each new business one launch day on a community board, a permanent listing in a browsable directory with a list and map view, and a path to a first paid upgrade. It is a planning artifact only. It claims no built code, deployment, demand or payment.

Product, repository, host and vendor names appear only in sections labelled reference implementation. Two public products were studied as inspiration for interaction patterns only. They are not named, copied, linked, scraped or called at runtime; see ML-N6.

## Scope and join

- **Governing rules.** The planning guideline at `guideline_revision` 3.5.1 owns structure and findings. The lifecycle-assets artifact `ADLC-ASSET-001@0.4.0` owns where shared assets live; this artifact consumes shared owners and adds no asset to them.
- **Reuse rule.** Every capability below is consumed from its existing owner at an exact pin. This product owns only its launch domain: launch records, the daily board rules, ranking and moderation. A missing owner capability becomes an owner change request, never a local copy (ML-N1).
- **Conflict rule.** Where this artifact disagrees with an owner's published contract, the owner governs and this artifact is revised.
- **0.** The opportunity is grounded only in the operator's observation of two public patterns and in reusable owners already on disk. No MSME has been interviewed. Demand, willingness to pay and time-to-value are unmeasured.
- **1.** Ten real, newly launched MSMEs in one city each publish a launch through the product, and at least one pays for an upgrade with payment evidence, within a 30-day observation window (ML-H1, ML-H3).
- **Not in scope.** A new design system, record store, map engine, resolver or checkout; any paid hosting, map tiles or add-on; native mobile apps; advertising networks; regulated advice.

## Decision record (ranked next outcome)

| Rank | Next outcome | Riskiest uncertainty | Cheapest sufficient test | Threshold / window | Stop / revisit | Bounds |
|---|---|---|---|---|---|---|
| 1 | New MSMEs want a launch day enough to submit one | Founders may not value a community board over existing social channels | Concierge launch: the operator enters 10 businesses by hand into a static board built from committed records | 10 submissions from 30 asked; 14 days | Below 5: revisit the segment before writing ranking code | 8 active hours; $0; no new code beyond the static board |
| 2 | Local customers browse and vote | Visitors may not return daily | Publish the board for 14 days; count distinct returning devices and votes | 50 weekly visitors, 20% return; 14 days | Below 20 visitors: change the channel, not the product | $0; one edge function on a free tier |
| 3 | One MSME pays for an upgrade | Willingness to pay at any price | Offer a featured launch slot through the existing checkout owner | 1 paid of 10 offered; 30 days | 0 paid: test a lower price once, then stop the paid path | $0 platform spend; human confirms every payment |

## PRD

### Problem statement

A new small business usually announces itself on personal social accounts and a marketplace listing. Reach stops at existing followers, early reviews are scattered, and nearby customers cannot browse new businesses by area or category. The founder spends hours on posts that disappear in a day. Customers who like discovering new local places have no daily feed of them. The opportunity is one shared launch day, one durable listing and one place to compare alternatives nearby.

### Personas and journey stage

| Persona | Job to be done | Journey stage |
|---|---|---|
| MSME founder (buyer) | Announce a new business and get first customers and reviews | Submit; launch day; follow-up |
| Local customer (user) | Discover new businesses nearby and by category, compare alternatives | Browse; vote; review; visit |
| Community curator (operator) | Keep the board honest and free of spam | Moderate; schedule launches |
| Solo operator (owner) | Run the product at $0 platform cost and reach a first dollar | Operate; release |
| Agent client (any MCP or WebMCP host) | Query launches and listings for a user | Discover; invoke |

### Pain-point-to-feature mapping

All pains are `unvalidated` until ML-H1 observes them.

| Pain | Hook | Break | Fix | Close | Reuse or build |
|---|---|---|---|---|---|
| ML-P1 Launch reach stops at existing followers | "Nobody outside my friends saw the opening" | Posts reach only followers and expire | ML-F1 Launch day | The launch appears on a shared daily board with a vote count and a permanent link | Build launch rules; reuse records, views and tokens |
| ML-P2 Customers cannot find new businesses nearby | "What opened near me this month?" | No list or map filtered by new, area and category | ML-F2 Directory list and map | List and map stay in sync and filter by area, category and launch date | Reuse record views, map renderer and longitude math |
| ML-P3 Early reviews are scattered | "Is this place any good?" | Reviews sit on several sites | ML-F3 Reviews | Reviews attach to the listing with visit context | Reuse linked records |
| ML-P4 Comparing options takes many searches | "What else is like this?" | No alternatives view | ML-F4 Alternatives | Each listing links up to five alternatives in the same category and area | Reuse record links |
| ML-P5 Board spam and vote rings | "Are these votes real?" | Anonymous unlimited votes | ML-F5 One vote per device per launch, curator queue | Votes are rate-limited and auditable; submissions pass a queue | Build moderation rules; reuse the edge owner |
| ML-P6 No path to pay for more reach | "How do I get featured?" | No paid option | ML-F6 Featured slot | A human-confirmed checkout through the commerce owner | Reuse checkout and launch pack |
| ML-P7 Founders cannot see what worked | "Did the launch bring anyone?" | No traction view | ML-F7 Launch dashboard | Views, votes, reviews and direction requests per day | Reuse dashboard cards and mission dashboard pattern |

### User stories, acceptance criteria and VCCs

| ID | Priority | Story | Acceptance | VCC |
|---|---|---|---|---|
| ML-F1 | Must | As a founder I want one launch day on a shared board so that people outside my followers see my business | Given an approved submission scheduled for a date, when that date's board loads, then the launch appears ranked by votes with a permanent link | **ML-V1** Verify an approved launch appears on its scheduled day's board in vote order with a stable link by the `board-day` browser check exiting 0 on a mobile viewport online and from the offline snapshot |
| ML-F2 | Must | As a customer I want a list and a map of new businesses so that I can find one near me | Given listings with coordinates, when I filter by area or category, then list cards and map markers show the same set and selecting one focuses the other | **ML-V2** Verify list and map show the same filtered set and selection is shared by the `list-map-sync` browser check exiting 0 at 360 px and 1280 px widths, with map tiles from a free source and no paid key |
| ML-F3 | Should | As a customer I want to read and leave reviews on a listing | Given a listing, when I submit a review, then it appears after moderation linked to the listing | **ML-V3** Verify a moderated review is linked to its listing by the `review-link` check exiting 0 |
| ML-F4 | Should | As a customer I want alternatives for a listing | Given a listing, when I open alternatives, then up to five listings in the same category within the selected radius appear | **ML-V4** Verify alternatives are same-category, within radius and at most five by the `alternatives` check exiting 0 |
| ML-F5 | Must | As a curator I want one vote per device per launch and a submission queue | Given a second vote from the same device, when it is sent, then it is refused with a typed reason; given a new submission, then it waits in the queue | **ML-V5** Verify a duplicate vote is refused with `vote-duplicate` and unapproved submissions never reach the board by the `moderation` check exiting 0 |
| ML-F6 | Should | As a founder I want to pay for a featured slot | Given a featured offer, when I check out, then payment is confirmed by a human and the slot is marked featured only after payment evidence | **ML-V6** Verify a featured slot activates only with a payment receipt by the `featured-receipt` check exiting 0, with no payment step automated |
| ML-F7 | Could | As a founder I want a traction view for my launch | Given my launch, when I open the dashboard, then I see daily views, votes, reviews and direction requests | **ML-V7** Verify dashboard counts equal the event log for one launch by the `traction-count` check exiting 0 |
| ML-F8 | Could | As an agent client I want to query launches by `/`, `@` and `#` routes | Given the resolver, when a route is discovered, then it returns the same records as the web board | **ML-V8** Verify route results equal board results for one day by the `route-parity` check exiting 0 |

The original acceptance targets are retained. The repository implementation checkpoint below records the checks that now run locally.

### Success metrics

| Metric | Baseline | Target | Timeline |
|---|---|---|---|
| Launches submitted by real MSMEs | 0 | 10 | MVP + 30 days |
| Time-to-value (TTV steps): founder steps from landing to a scheduled launch | Unmeasured | ≤ 5 steps | MVP |
| Time-to-value (TTV elapsed): founder submission to live launch | Unmeasured | ≤ 24 hours including moderation | MVP |
| Customer TTV: landing to a filtered map of nearby new businesses | Unmeasured | ≤ 30 seconds on a mobile browser | MVP |
| Weekly visitors / 7-day return rate | 0 / unmeasured | 50 / 20% | MVP + 14 days |
| Paid featured slots with payment evidence | 0 | 1 | MVP + 30 days |
| Token cost / month | 0 | 0; no model call in MVP | Every phase |
| Monthly TCO (static hosting + free-tier edge) | 0 | 0 | Every phase |
| Readiness rung (local / delivered) | spec-complete / undocumented | dev-proven / dev-proven | After MVP |

### MoSCoW priority and min-viable scope

- **Must:** ML-F1 launch day, ML-F2 list and map, ML-F5 one vote per device and a submission queue.
- **Should:** ML-F3 reviews, ML-F4 alternatives, ML-F6 featured slot.
- **Could:** ML-F7 traction dashboard, ML-F8 agent routes, an optional risk-profile hand-off to an existing small-business care agent.
- **Won't (this increment):** accounts with passwords, messaging, ads, paid map tiles, native apps, automated payment, AI-written reviews.
- **Min-viable scope:** a static board and directory built from committed records, one free-tier edge function for votes and submissions, and an offline snapshot.

### Out of scope, dependencies and open questions

- **Dependencies:** each reused owner in [Role bindings](#role-bindings--reference-implementation) at its pin.
- **Ecosystem outcome:** founders gain reach, customers gain discovery, the operator earns from featured slots. Payer evidence is absent.

| ID | Open question | Decision owner |
|---|---|---|
| ML-Q1 | Does the map-rendering owner export a reusable list-and-map surface, or must it gain one? | Graph owner |
| ML-Q2 | What qualifies as "new": opened within 90 days, or not yet listed elsewhere? | Product owner |
| ML-Q3 | Which free map-tile source meets the license and quota limits at MVP traffic? | Product owner |
| ML-Q4 | Price of a featured slot for the first test | Product owner |
| ML-Q5 | Does a review need proof of visit, or is moderation enough for MVP? | Community curator |
| ML-Q6 | Which personal-data rules apply to founder contact details in the first city? | Product owner with legal review |

## TAD

### Overview

A static, mobile-first web app reads launch and listing records projected by the records owner, renders them with the design-system owner's tokens and components, and renders the map through the map-rendering owner. One free-tier edge function accepts votes and submissions and writes them to the edge owner's storage. A daily build publishes the board as a static snapshot that also works offline. No model call exists in the MVP.

### Launch contract and invariants

**Records.** `launch` (business, scheduled date, status, vote count), `listing` (name, category, area, coordinates, opened date, links), `review` (listing link, text, status), `vote` (launch, device key hash, time). Alternatives are `recordLink` fields on `listing`.

**Board rule.** A day's board shows approved launches scheduled for that date, ordered by votes, then submission time. Featured launches carry a label and a fixed top slot count of at most two. Votes close at day end in the operator's declared timezone.

| ID | Invariant |
|---|---|
| ML-N1 | Every shared capability comes from its owner at an exact pin. No fork, override or copied component, token or style. |
| ML-N2 | An unapproved submission never reaches a public board or listing. |
| ML-N3 | One vote per device key per launch; a duplicate is refused with a typed reason, never silently dropped. |
| ML-N4 | A featured label requires a payment receipt; a human confirms every payment. |
| ML-N5 | The board renders from the last snapshot when the network or edge is unavailable, and says it is offline. |
| ML-N6 | No byte, asset, data, URL or name from the inspiration products is copied, linked or called. |
| ML-N7 | Platform spend stays $0; an unknown quota or cost blocks the dependent action. |

### Component specifications and reuse record

| Component | Responsibility | Decision and smallest delta | Runtime boundary | VCC | Evidence | Local / delivered rung |
|---|---|---|---|---|---|---|
| ML-C1 Launch domain | Launch, listing, review, vote schemas; board rule | `build`: the only product-owned logic | Pure module; no network | ML-V1, ML-V5 | None yet | spec-complete / undocumented |
| ML-C2 Records and views | Store records; Table, Multi-dimensional Table, Kanban and Calendar projections; record links and bookmarks | `reuse` records owner at a pin; Calendar = launch schedule, Kanban = moderation queue | Browser storage | ML-V3, ML-V4 | None yet | spec-complete / undocumented |
| ML-C3 Interface | Tokens, toolbar, panels, dashboard cards | `reuse` design-system owner at a pin | Browser | ML-V2, ML-V7 | None yet | spec-complete / undocumented |
| ML-C4 Map | List-and-map rendering and selection | `reuse` map-rendering owner; longitude spans from the geo owner. Gap: ML-Q1 | Browser | ML-V2 | None yet | spec-complete / undocumented |
| ML-C5 Edge intake | Votes, submissions, moderation state | `reuse` edge and commerce owner's free-tier runtime | Edge function; free tier | ML-V5 | None yet | spec-complete / undocumented |
| ML-C6 Featured checkout | Offer, launch pack, human-confirmed payment | `reuse` commerce owner's offer workspace and checkout | Commerce owner | ML-V6 | None yet | spec-complete / undocumented |
| ML-C7 Traction dashboard | Daily counts per launch | `reuse` dashboard cards and the mission-dashboard observation pattern | Browser, read-only | ML-V7 | None yet | spec-complete / undocumented |
| ML-C8 Agent routes | `/`, `@`, `#` discovery over launches | `reuse` resolver owner; manifest only | Browser or host | ML-V8 | None yet | spec-complete / undocumented |

**Dependency order.** ML-C1, then ML-C2 and ML-C3, then ML-C4, then ML-C5; ML-C6 to ML-C8 after the MVP gate.

**Invocation join.** Planned routes: `/launch` (submit), `@today` (today's board), `#category` (filter). They are registered in the resolver owner's manifest shape and add no new route syntax.

**Compatibility cases.** An offline device opening a bookmarked listing; a listing without coordinates (list only, no marker); a vote sent twice during a flaky connection; a featured payment refunded after activation (label removed, receipt kept); a category with fewer than five alternatives.

**Migration and recovery.** Records are committed text plus edge storage. Recovery restores the last committed snapshot and replays the edge vote log for the open day.

### Applicable flows

| Flow type | Applicable? | View / reason |
|---|---|---|
| User journey | yes | ML-D1 |
| Workflow | yes | ML-D2 |
| Data flow | yes | ML-D3 |
| Orchestration / harness | not applicable | No model call or agent loop in the MVP; ML-F8 routes are deterministic lookups. Revisit if a model is added. |
| Topology | yes | ML-D4 |

A solid edge is a runtime call or read. A label ending in "(planned)" is not built; every node here is planned.

**Diagram ML-D1** · Class: Journey stage map · Notation: flowchart LR · Version: 1 — 2026-12-02
**Caption**: A founder submits, a curator approves, the launch has one day on the board, and it stays in the directory.

```mermaid
flowchart LR
  J1["Founder submits launch<br/>Actor · MSME founder (planned)"] -->|"sync request"| J2["Moderation queue<br/>Store · Kanban view (planned)"]
  J2 -->|"approved"| J3["Launch day board<br/>Consumer · local customer (planned)"]
  J3 -->|"vote or review"| J4["Listing in directory<br/>Store · list and map (planned)"]
  J4 -->|"optional"| J5["Featured slot checkout<br/>Producer · commerce owner (planned)"]
```

**Diagram ML-D2** · Class: User workflow · Notation: sequenceDiagram · Version: 1 — 2026-12-02
**Caption**: A vote is accepted once per device and launch; the featured label waits for a human-confirmed receipt.

```mermaid
sequenceDiagram
  participant CU as Customer (Actor · browser)
  participant EF as Edge intake (Executor · free tier, planned)
  participant ST as Edge storage (Store · planned)
  participant OP as Operator (Actor · human)
  participant CO as Commerce owner (Producer · checkout)
  CU->>EF: sync request · vote(launch, device key hash)
  EF->>ST: sync request · insert if absent
  ST-->>EF: sync response · accepted or vote-duplicate
  EF-->>CU: sync response · count or typed refusal
  OP->>CO: sync request · confirm payment
  CO-->>EF: async event · payment receipt
  EF->>ST: sync request · mark featured with receipt id
```

**Diagram ML-D3** · Class: Data flow · Notation: flowchart LR · Version: 1 — 2026-12-02
**Caption**: Committed records and the edge log build one daily snapshot that serves both online and offline reads.

```mermaid
flowchart LR
  D1["Committed records<br/>Store · Git text (planned)"] -->|"batch"| D3["Daily snapshot build<br/>Executor · static build (planned)"]
  D2["Vote and submission log<br/>Store · edge storage (planned)"] -->|"batch"| D3
  D3 -->|"read-only"| D4["Board, list and map<br/>Consumer · browser (planned)"]
  D3 -->|"read-only"| D5["Offline cache<br/>Store · device (planned)"]
  D3 -->|"read-only"| D6["Agent routes<br/>Consumer · resolver (planned)"]
```

**Diagram ML-D4** · Class: Topology · Notation: flowchart LR · Version: 1 — 2026-12-02
**Caption**: Static hosting and one free-tier edge function; no server the operator pays for.

```mermaid
flowchart LR
  T1["Mobile or desktop browser<br/>Consumer · device"] -->|"read-only"| T2["Static host<br/>Store · free tier (planned)"]
  T1 -->|"sync request"| T3["Edge intake<br/>Executor · free tier (planned)"]
  T3 -->|"sync request"| T4["Edge storage<br/>Store · free tier (planned)"]
  T1 -->|"read-only"| T5["Map tiles<br/>Producer · free source, ML-Q3 (planned)"]
```

| Diagram | Node | Role · type | Status | Spec join |
|---|---|---|---|---|
| ML-D1 | J1–J5 | Actor, Store, Consumer, Producer | planned | ML-F1, ML-F2, ML-F5, ML-F6 |
| ML-D2 | CU, EF, ST, OP, CO | Actor, Executor, Store, Producer | planned; OP and CO existing roles | ML-V5, ML-V6 |
| ML-D3 | D1–D6 | Store, Executor, Consumer | planned | ML-N5, ML-V8 |
| ML-D4 | T1–T5 | Consumer, Store, Executor, Producer | planned | ML-N7 |

### Failure behavior, budgets and quality attributes

| Failure | Behavior |
|---|---|
| Edge intake unavailable | Board renders from snapshot with an offline notice; votes are refused with `intake-unavailable`, not queued silently |
| Free-tier quota reached | Intake refuses with `quota-exhausted`; no paid overage is enabled |
| Map tiles unavailable | List view remains; map shows a typed placeholder |
| Duplicate vote | Refused with `vote-duplicate` |
| Spam submission | Stays in the queue; rejected with a reason visible to the founder |
| Payment without receipt | Featured label stays off |

**Budgets.** Spend $0. Model tokens 0. Each file under 600 lines and each served chunk under 500 kB. Initial page load target ≤ 200 kB compressed on a mobile connection. Edge requests bounded below the free-tier daily limit with a declared margin.

**Privacy and security.** Founder contact details stay out of public records. Device keys are stored as salted hashes. Submitted text is escaped at render. Content Security Policy is enforced in production and report-only in development before promotion. Anti-bot verification uses a free tier only (ML-Q6 covers jurisdiction rules).

**Accessibility.** Map selection has a list equivalent; every control is keyboard reachable; visible names match the design-system owner's annotation targets.

### Deploy Boundary Register

| Boundary | From | To | Evidence | Operator instruction | Rollback | State |
|---|---|---|---|---|---|---|
| Draft to tracked source | Authoring draft | Product repository lane | none | none | Delete the lane; draft stays | closed |
| Source to preview | Authoring | Mirror | none | none | Redeploy previous static build | closed |
| Preview to public | Mirror | Delivery | none | none | Restore previous static build and edge version | closed |

Human gates: lane admission, moderation, every payment, every promotion.

## ADR

### ADR ML-A1: Static snapshot plus one free-tier edge function
**Status**: Proposed · **Context**: the board must work on a mobile browser, offline, at $0. · **Decision**: build the board and directory as a daily static snapshot; accept votes and submissions in one edge function on a free tier. · **Alternatives**: a hosted database and server (rejected: recurring cost); fully local votes (rejected: a community board needs shared counts); a third-party form tool (rejected: vendor dependency and data leaves the owner). · **Consequences**: vote counts on the snapshot lag until the next build; live counts come from the edge when online. · **Reversibility**: high; records are text. · **Revisit**: if the edge free tier is exceeded on 3 days in a week.

### ADR ML-A2: Reuse every shared owner; the product owns only the launch domain
**Status**: Proposed · **Context**: tokens, records, views, map, resolver and checkout already have owners. · **Decision**: consume each at an exact pin; file owner change requests for gaps such as ML-Q1. · **Alternatives**: copy components (rejected: ML-N1 and the design-system rule against forks); new shared package (rejected: one consumer). · **Consequences**: the MVP can wait on an owner for the map surface. · **Revisit**: if an owner declines a needed export.

### ADR ML-A3: Interaction patterns from inspiration, no dependency on it
**Status**: Proposed · **Context**: two public products show a list-and-map directory and a daily community launch board. · **Decision**: adopt only the patterns: synchronized list and map, daily ranked board, category browsing, reviews, alternatives and traction signals. Write all copy, data and code from scratch. · **Alternatives**: embed or scrape (rejected: license, dependency and ML-N6). · **Consequences**: seed data is collected by the concierge test. · **Revisit**: never for dependency; patterns revisit after ML-H2.

### ADR ML-A4: Concierge launches before submission code
**Status**: Proposed · **Context**: demand is unvalidated. · **Decision**: the operator enters the first 10 launches from conversations; the public form ships only after ML-H1 passes. · **Alternatives**: build the full flow first (rejected: builds before evidence). · **Consequences**: ML-F5 moderation is manual at first. · **Revisit**: at ML-H1.

## MVP

**Projects:** `Must` features ML-F1, ML-F2, ML-F5 · components ML-C1 to ML-C5 · ADR ML-A1, ML-A2, ML-A4 at `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0`.

| Feature | VCC | Evidence Reference | Local rung | Delivered rung |
|---|---|---|---|---|
| ML-F1 | ML-V1 | none | spec-complete | undocumented |
| ML-F2 | ML-V2 | none | spec-complete | undocumented |
| ML-F5 | ML-V5 | none | spec-complete | undocumented |

**Demo Skeleton** — budget 300 seconds.

| Beat | Bound | Content |
|---|---|---|
| Hook | 30 s | "Ten businesses opened in this neighbourhood this month. Where would you have heard about them?" |
| Probe | 60 s | Open today's board on a phone; three launches ranked by votes |
| Reveal = ML-V2 | 90 s | Filter by category; list and map stay in sync; select a card and the marker focuses |
| Domain action | 90 s | Vote once, vote again and see `vote-duplicate`; switch to airplane mode and the board still loads |
| Close | 30 s | Open the founder's listing with its alternatives |

### Hypotheses

| ID | Hypothesis | Threshold | Window |
|---|---|---|---|
| ML-H1 | New MSMEs will submit a launch when asked | 10 of 30 | 14 days |
| ML-H2 | Local customers return to the board | 20% 7-day return | 14 days |
| ML-H3 | A founder pays for a featured slot | 1 of 10 offered | 30 days |

### Roadmap

| Phase / outcome | Reuse / delta | Exit | Bounds | Stop |
|---|---|---|---|---|
| 0 Product repository lane admitted | Lifecycle harness START with this file as plan | Lane admitted | 1 hour | Stop on preflight findings |
| 1 Concierge board | Records owner, design-system owner, launch domain | ML-V1 offline and online | 2 days; $0 | ML-H1 below 5 |
| 2 List and map | Map owner, geo owner | ML-V2 | 2 days; waits on ML-Q1 | Owner declines export: record gap, ship list only |
| 3 Edge intake and moderation | Edge owner free tier | ML-V5 | 2 days | Quota unknown: block |
| 4 Featured slot | Commerce owner | ML-V6 and ML-H3 | 1 day + 30-day window | 0 paid after two prices: stop paid path |
| 5 Reviews, alternatives, dashboard, routes | Records, dashboard, resolver owners | ML-V3, V4, V7, V8 | 3 days | Any owner fork needed: stop |

## GTM

- **Segment:** newly opened food, retail and service MSMEs in one city, opened within the ML-Q2 window.
- **Buyer and payer:** the founder. **User:** local customers.
- **Offer:** free launch day and listing. Paid featured slot at the ML-Q4 price (hypothesis: one low fixed price per launch).
- **Channels:** direct outreach to new openings, local community groups, neighbourhood associations, and a shareable launch badge on each listing.
- **Activation:** the founder shares the launch link on launch day. **Retention:** a weekly "new this week near you" digest page, no email list in MVP.
- **First dollar:** one featured slot with payment evidence (ML-H3). Forecast, recognized and collected revenue are reported separately.
- **Alternatives for the buyer:** posting on personal social accounts, marketplace listings, word of mouth, doing nothing.
- **Continue / pivot / stop:** continue if ML-H1 and ML-H2 pass; pivot the segment if ML-H1 passes and ML-H2 fails; stop if ML-H1 fails twice.

## From-0-to-1 coverage

Dispositioned domains: 16 / 16. Covered applicable: 9 / 13. Deferred: 4. Not applicable: 3.

| ID | Disposition | Where / reason | Next check |
|---|---|---|---|
| C01 | covered | PRD problem, personas, pains; evidence is a gap | ML-H1 |
| C02 | deferred | Market size needs two methods; owner: product owner; trigger: ML-H1 passes | ML-H1 |
| C03 | covered | GTM offer and alternatives | ML-H3 |
| C04 | covered | Stories, VCCs, accessibility, offline | ML-V1, ML-V2 |
| C05 | covered | TAD components, flows, data | ML-Q1 |
| C06 | covered | Failure, privacy, security; no AI in MVP | ML-Q6 |
| C07 | covered | ADR ML-A1 to ML-A4 | Phase 2 |
| C08 | covered | MVP slice and demo | Phase 3 |
| C09 | covered | GTM channels, activation, retention | ML-H2 |
| C10 | deferred | Curator capacity beyond the operator; trigger: 20 submissions a week | Phase 3 |
| C11 | deferred | Entity and data obligations under ML-Q6; trigger: before public intake | Phase 3 |
| C12 | deferred | Unit economics need ML-Q4 price; trigger: ML-H3 | ML-H3 |
| C13 | not-applicable | Bootstrapped at $0; no capital ask. Reviewer: product owner | First paid month |
| C14 | covered | Roadmap phases run through the lifecycle harness START, RELEASE, DEPLOY | Phase 0 |
| C15 | not-applicable | No audience decision needs a deck, plan or model yet. Reviewer: product owner | Capital decision |
| C16 | not-applicable at 0.1.0 | No outcome to learn from yet; thresholds stated in GTM. Reviewer: product owner | ML-H1 |

## Codebase grounding — reference implementation

Observed in the local workspace on 2026-12-02 from each repository's README or named doc at the pin in `source_docs`. A claim marked gap is not evidence of a capability.

| Claim | Observation | Status |
|---|---|---|
| Records owner provides Table, Multi-dimensional Table, Kanban and Calendar projections, IndexedDB storage, record links and bookmark codec | agentic-base README | observed in docs; not run |
| Design-system owner centrally owns shared tokens and the toolbar and panel-control runtime; packages include dashboard, panels, KTV and viewer | agentic-design-system README and `packages/` | observed in docs; not run |
| Geo owner is headless longitude math only; map rendering stays with its product owner | agentic-geo README | observed |
| Map rendering lives in the graph owner (maplibre dependency) | agentic-graph package.json | observed; reusable export is a gap (ML-Q1) |
| Graph owner provides a shared floating toolbar and an Agent Mission dashboard observation pattern | agentic-graph docs/agent-mission-workspace-stream.md | observed in docs |
| Graph owner has an SME care agent `/sme-care-agent` | agentic-graph README-sme-care-agent.md | observed; Could-tier hand-off only |
| Commerce owner provides offer workspace, merchant launch pack, checkout with human-confirmed payment on an edge runtime | agentic-commerce-os README | observed in docs; free-tier fit is a gap |
| Resolver owner provides offline `/`, `@`, `#` discovery and prompt presets | agentic-gateway README | observed in docs |
| Product repository `msme-launch` exists | Not present under the workspace root | gap; Phase 0 creates it |

## Role bindings — reference implementation

| Role in this artifact | Reference implementation |
|---|---|
| Lifecycle harness | `agentic-os` (`npm run lane`, START → RELEASE → DEPLOY) |
| Design-system owner | `agentic-design-system` |
| Records and views owner | `agentic-base` |
| Geo owner | `agentic-geo` |
| Map-rendering, toolbar and mission-dashboard reference owner | `agentic-graph` |
| Edge and commerce owner | `agentic-commerce-os` (Cloudflare Workers and Durable Objects, free tier only) |
| Resolver owner | `agentic-gateway` |
| Product repository | `msme-launch` (to be created in Phase 0) |
| First city | Singapore; personal-data rules under ML-Q6 |

## Planning record

| PRD-TAD-ADR-MVP-GTM | CID | RAO | Updated Date |
|---|---|---|---|
| `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0` | C: new MSMEs lack a shared launch and discovery surface; owners for records, tokens, map, edge and checkout exist · I: one $0 board and directory reusing those owners · D: admit a product lane and ship the concierge board (Phase 1) | R: MSME Launch product owner · A: run the concierge test and build ML-C1 to ML-C3 · O: ML-V1 holds and ML-H1 is measured | 2026-12-02 |

## Repository implementation checkpoint · 2026-12-02

The admitted concierge edition implements the approved-record snapshot, ranked daily board, permanent listing links, filtered list and locally rendered map, offline shell, nearby alternatives and read-only agent routes. Six explicitly fictional records exercise the sample edition. The live dataset remains empty. The planning-stage statements above describe the input baseline.

| Boundary | Current local result | Evidence |
|---|---|---|
| Source admission | Private repository and PRD-bound worktree admitted at base `799a84667de5060f3a1dc2eb4b4360caeab0849b` | Native START receipt |
| Board, directory and offline | Mobile and desktop local browser proof | `npm run check:browser` |
| Domain and agent parity | Approved-only projection, ordering, filter coverage, MCP stdio round trip | `npm run check` |
| Moderation and commerce | Manual queue and closed intake. Draft review is available. Live votes and featured receipts remain open | `npm run curate`, `npm run offer:assess` |
| Demand and delivery | No verified real submissions, revenue, hosted Dev or production candidate | [Product gates and release handoff](docs/handoff.md) |
