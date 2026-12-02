# Concierge edition handoff

## Development evidence

The registered product lane began at `799a84667de5060f3a1dc2eb4b4360caeab0849b` with the committed `PRD-TAD-ADR-MSME-LAUNCH-001@0.1.0`. The local edition contains six fictional Singapore listings over two dates. The real input contains zero founders, submissions, visits or receipts. No provider resource is provisioned.

| Check | Covered locally | Remaining evidence |
|---|---|---|
| ML-V1 board-day | Scheduled day, vote order, tie breaks, stable links, online and offline reloads | Public delivery and founder submissions |
| ML-V2 list-map-sync | 360 px and 1280 px, category and area intersections, null coordinates, card → marker and marker → card focus, zero-result filters | Physical device and production readback |
| ML-V3 review-link | Deferred | Moderated review intake and a published review |
| ML-V4 alternatives | Coordinate distance, same-category alternatives, radius control, maximum five, links to listings | Live business data |
| ML-V5 moderation | Pending, rejected and future records excluded, private fields omitted, read-only votes refused visibly | Atomic one-device votes, rate limits and edge log replay |
| ML-V6 featured-receipt | Commerce owner assesses a local draft. Unverified featuring is refused | Human-confirmed settlement, refund evidence, paid-slot ordering |
| ML-V7 traction-count | Deferred | Actual per-day view, vote, review and direction events |
| ML-V8 route-parity | Same snapshot and pinned resolver for CLI, MCP stdio and browser registration. Browser checks compare records at both widths | Native browser-host qualification beyond the registration adapter test |

The basemap is self-hosted Singapore land geometry. MapLibre tiles the GeoJSON locally. Graph provides the renderer version binding. Its registry has no public grant for embedding the private map-preview application code. An owner-published FOSS adapter would close the remaining shared-surface gap. The browser's map has a keyboard-accessible list equivalent.

## Product gates

The operator runs the 14-day concierge test and records consenting submissions separately from the example dataset. Ten submissions from 30 invitations open the public-form decision. Fewer than five trigger a segment review. The live edge intake needs a proven hard-zero provider cap, quota-denial behavior, durable deduplication and an approved contact-data policy. Featured checkout needs a price decision and a human-confirmed commerce receipt. These gates also bound analytics and dashboard work. No outreach or payment is automated.

## Release, delivery and rollback

1. Verify the exact candidate with `npm ci`, `npm run check` and `npm run check:browser` in the registered lane. Inspect its source diff against the enrolled base.
2. Use `npm run land -- --message="feat: build the concierge launch edition"` from that lane. The source profile requires pull-request integration. GitHub reports that rules for the private repository require an upgrade or public visibility (HTTP 403). Current constraints keep protected integration pending. A local green check provides development evidence.
3. Before any preview or production deployment, bind the exact integrated SHA, candidate assets, target, authorised effect, free provider policy and retained predecessor. For a static host, serve the root HTML, worker, health file, notices, headers, and the immutable assets directory named by that build. Apply the generated production CSP header. The static build has no edge writer.
4. Read back the route, asset version and CSP in Dev. Repeat the browser checks. Promote the same immutable build only with the separate production grant. Retain the complete predecessor including its worker and asset directory.
5. To roll back a deployed static edition, restore that exact retained artifact, then read back its version and open its links online and offline on a clean browser and an updating browser. In the local preview, rebuild an earlier source revision in its own checkout. No deployment or rollback receipt exists for this candidate.
