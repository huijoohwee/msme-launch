# MSME Launch v0.2.0 implementation handoff

The implementation follows the [v0.2.0 product plan at its reviewed revision](https://github.com/huijoohwee/msme-launch/blob/8131be47461779079e3dab7d40135e65e0a3ae2c/prd-tad-adr-mvp-gtm-msme-launch.md). The previous concierge edition was admitted at `799a84667de5060f3a1dc2eb4b4360caeab0849b`. The implementation starts from `f0f32418e4e74aa770a8604f0e9fdc6423617d7c` and binds that plan as an immutable input. Source, hosted delivery and pilot results have separate evidence.

## Local verification

| Criterion | What the local edition demonstrates | Outstanding evidence |
|---|---|---|
| ML-V1 · Daily board | Browser, saved edition and agent share alphabetical ordering, timestamp/slug ties and stable links. Legacy vote inputs are excluded from public records. The actual v0.1 → v0.2 service-worker upgrade preserves a bookmarked listing and dated archive. | Real approved openings |
| ML-V2 · List and map | Search, category, area and date act on one filtered result set. Selection works in both directions. Unlocated businesses remain in the list. Map assets and labels use local data. Browser checks exercise mobile and desktop widths. | Physical-device testing |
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

## Pilot gates

The operator chooses eligibility, price, contact policy and consent wording before the corresponding pilot actions. Ten submissions from thirty invitations over fourteen days opens the public-form decision. The first paid test needs one receipt among ten offers within thirty days. Take no public edge writes or automated payments. Any hosted effect needs a verified hard-zero cost cap or deny-at-quota policy.

## Hosted release on 3 December 2026

The six product-owner revisions and the lifecycle revision resolve in their respective repositories. The central fleet reuse checker reports that this consumer is unregistered. Product tests and release checks ran directly. Shared TODO enrollment is disabled for this consuming clone.

The application release is `c0212ce5822ef1c7485aeccb82e5cf1976feb65f` (PR #5). The consolidated plan integrated at `bc93b76b64cf1f0f35fe8d3c55405c9125b85c03` (PR #4). The product runtime files are identical at those commits. The production edition contains zero founder records. [Source release](https://github.com/huijoohwee/msme-launch/pull/5) · [Consolidated plan](https://github.com/huijoohwee/msme-launch/pull/4)

| Surface | Deployment | Verified result |
|---|---|---|
| Hosted Dev | `8c8b2eaf-0f6f-4b63-a28c-3b7d81ac1987` | All 26 public files matched source artifact hashes. The immutable deployment and Dev alias passed browser checks. [Dev](https://dev.msme-launch.pages.dev/#map) |
| Production | `ec4277ec-f5ec-4353-baec-2fc4ef3f198a` | Served edition `17278ec6ee017622b7ce` and the same 26 file hashes on the stable and immutable origins. [Live map](https://msme-launch.pages.dev/#map) · [Immutable health](https://ec4277ec.msme-launch.pages.dev/health.json) |
| Demo | `a268f956-a985-4619-8537-f3d85a1dd198` | Six labelled fictional businesses, five map markers and an offline fixture listing at 360 and 1280 px. [Sample map](https://demo.msme-launch.pages.dev/#map) |
| Recovery rehearsal | `0684d333-4a63-4775-8393-c968dd4fc36d` | The empty v0.1 recovery edition `ede96200512b3f2c5c68` passed file, CSP and offline board/map checks on its own preview. [Recovery health](https://0684d333.msme-launch.pages.dev/health.json) |

The in-app browser discovered the hosted WebMCP tool and called `@today`. Production returned an empty board at `c0212ce5822ef1c7485aeccb82e5cf1976feb65f`. The sample returned three scheduled openings at its build revision `bc93b76b64cf1f0f35fe8d3c55405c9125b85c03`. Recovery was built at `8131be47461779079e3dab7d40135e65e0a3ae2c`, which has the same runtime files as `f0f32418e4e74aa770a8604f0e9fdc6423617d7c`.

The verified application ZIP has SHA-256 `e72e7488383e4fa2a57390d0d152b4752f7345108ba8ce66f672a5ca2bcb0ce8`. The Pages ZIP adds two hosting settings and has SHA-256 `e5ecb25adcd1921c8dc3d84cf3d8bfb8e27c45fb974da3b97a4396a3c7ad523e`. Dev and production received the same unpacked files via Wrangler Direct Upload. The standalone project uses static assets and its provider-assigned hostname. Static requests have a published price of zero, including at high traffic. [Provider pricing](https://developers.cloudflare.com/pages/functions/pricing/)

Pages initially redirected the cached HTML and returned the root page for missing chunks. The [internal rewrite](../deploy/pages/_redirects) serves the edition shell at its original URL. The [empty 404 file](../deploy/pages/assets/404.html) makes missing asset requests fail. Production returned 200 directly for the cached shell and 404 for the absent asset. Chrome at 360 and 1280 px opened the map, disconnected, reloaded and opened the founder form with the site's CSP enforced. The browser checks recorded zero external application requests and zero page exceptions. [Pages routing](https://developers.cloudflare.com/pages/configuration/serving-pages/)

For subsequent releases, stage only the sealed edition's files, including its immutable asset directory, and overlay the contents of `deploy/pages/`. Preserve older assets needed by updating clients when producing a successor. Upload to the `dev` branch, verify the served files, policy, direct shell, missing chunk and offline behavior, then promote the same staged package to `main` under the applicable release grant. The published board reflects the dated snapshot until its operator publishes a new edition.

This was the first production deployment. The retained recovery ZIP has SHA-256 `1920e458f492ba6cead2613aa7b29e8e9c26e4c57d8a0dc9a8d244f7b24da929` and can be uploaded under a rollback grant. It restores the previous empty board and directory. The old edition predates Opening Packs. Review live consent withdrawals, preserve the private ledger and verify returning devices before declaring a recovery successful. The production route served v0.2 throughout the rehearsal.

**Next pilot action.** After the product owner settles contact and consent wording, the curator can record the first consenting Singapore F&B opening. Track the first real receipt, fulfilment time and founder feedback privately. The hosted checks establish technical readiness only.
