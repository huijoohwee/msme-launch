# MSME Launch v0.2.0 implementation handoff

The implementation follows the [v0.2.0 product plan at its reviewed revision](https://github.com/huijoohwee/msme-launch/blob/8131be47461779079e3dab7d40135e65e0a3ae2c/prd-tad-adr-mvp-gtm-msme-launch.md). The previous concierge edition was admitted at `799a84667de5060f3a1dc2eb4b4360caeab0849b`. The implementation starts from `f0f32418e4e74aa770a8604f0e9fdc6423617d7c` and binds that plan as an immutable input. Source, hosted delivery and pilot results have separate evidence.

## Local verification

| Criterion | What the local edition demonstrates | Outstanding evidence |
|---|---|---|
| ML-V1 · Daily board | Browser, saved edition and agent share alphabetical ordering, timestamp/slug ties and stable links. Legacy vote inputs are excluded from public records. The actual v0.1 → v0.2 service-worker upgrade preserves a bookmarked listing and dated archive. | Real approved openings |
| ML-V2 · List and map | Search, category, area and date act on one filtered result set. Selection works in both directions. Unlocated businesses remain in the list. Map assets and labels use local data. Browser checks exercise mobile and desktop widths. | Physical-device and hosted readback |
| ML-V3, ML-V9 · Consented links | Founder review destination and QR agree. Optional social links require exact approved hosts. Withdrawal and missing permission suppress fields. Browser tests exercise link attributes, offline QR display and zero third-party HTTP requests when browsing. | Operator approval of production social hosts and consent wording |
| ML-V4 · Alternatives | Distinct same-category businesses within radius, limited to the nearest five. | Real listings with coordinates |
| ML-V5 · Moderation | The public projection excludes pending, rejected, future and withdrawn records and private fields. Curator reports withheld items. A rejection reason can be recorded and read in the private ledger. Submission stays concierge-only. | Founder receipt of the curator's reply |
| ML-V6 · Opening Pack | A founder can download a brief. A private operator workflow handles intake, matched human confirmation, one fulfilment, timed delivery and full refunds. Fixture tests check duplicate/reused receipts, replay, mismatched amounts and preserved history. | Settlement and fulfilment for a real founder |
| ML-V7 · Recap | The operator can record approved observations and generate one founder’s private seven-day recap. The fixture covers duplicate events, Singapore day boundaries and isolation between businesses. | Approved measurement, actual observations and private delivery |
| ML-V8 · Agent | CLI, MCP stdio and the browser WebMCP registration harness read the same public projection. | Additional native host qualification |

Run `npm ci`, `npm run check` and `npm run check:browser`. For the actual migration, set `MSME_LEGACY_EDITION` to the absolute path of a built v0.1 sample edition before the browser check. The check runs an isolated loopback server and exercises an incomplete install, old and new tabs, and offline reloads. Browser captures are local to `.cache/checks/`. The product build enforces the 200,000-byte initial gzip budget and 500,000-byte per-asset ceiling.

The 3 December local run passed nine domain/ledger checks, MCP stdio and browser checks at 360 and 1280 px. An independent decoder read the expected review URL from the browser-rendered QR. Two concurrent CLI processes replayed the same confirmation against a temporary private database, producing one transition. The sample build measured under 49 kB initial gzip and 311 kB for its largest chunk. These observations used fixtures.

## Data and dependencies

The map reuses the Geo longitude contract, the Graph-pinned MapLibre engine and Natural Earth land geometry. It bundles a local, simplified derivative of URA’s Master Plan 2019 Planning Area Boundary (No Sea), obtained 3 December 2026. Original source SHA-256 is `f23856251b467089f788d0fff72ef5a38e753f21aa69b4352401d7ed50d380cc`. Rings were simplified at 0.00012 degrees and rounded to five decimal places. Area and region names are retained. Treat edges as indicative. The map credits its source and licence. [URA dataset](https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view) · [Singapore Open Data Licence](https://data.gov.sg/open-data-licence).

All six product owner bindings remain in [owners.json](../owners.json). The only added package is the MIT-licensed build-time QR encoder at version 2.0.4. The ledger uses Node’s built-in SQLite. Six fictional records exercise the sample. The live input has no verified founders, payments or visits.

## Pilot and release gates

The operator chooses eligibility, price, contact policy and consent wording before the corresponding pilot actions. Ten submissions from thirty invitations over fourteen days opens the public-form decision. The first paid test needs one receipt among ten offers within thirty days. Take no public edge writes or automated payments. Any hosted effect needs a verified hard-zero cost cap or deny-at-quota policy.

Use the registered lane and exact candidate review for source integration. A local preview serves the candidate for inspection. Hosted Dev needs separate target authority, immutable artifact, enforced CSP, served identity and browser readback. Promote that same artifact to production only with its own authorization and retained predecessor.

For rollback, restore the verified, complete static edition including its worker and assets. Check the route, identity, permanent links and offline update on both clean and returning devices. Preserve the private ledger and receipt history independently. Review the predecessor’s public fields and consent withdrawals before any rollback to v0.1.0, which published vote totals and used different consent rules. Hosted release, rollback and real revenue remain unverified.
