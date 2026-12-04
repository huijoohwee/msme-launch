# Plan: ML-F11 pin grouping

Status: planning only. No feature code in this lane. The product owner reviews this plan before any owner lane starts.

Source: [PRD ML-F11, ML-V11, ML-A7, ML-N11, ML-Q9](../prd-tad-adr-mvp-gtm-msme-launch.md). Base: `6054361` (browse-polish v0.3.0).

## Outcome

Two openings on one block show one group marker. Tapping it shows both businesses, so either is reachable in one interaction. Every listing stays reachable by keyboard and from the list, with or without WebGL.

## Scope

| Where | Change | Lane |
|---|---|---|
| `agentic-geo` `src/core.mjs` @ `3a53674` | Add one pure export that groups screen points within a pixel radius. Today the file exports only bounds, distance and longitude helpers. | Owner lane 1, own PR |
| `agentic-design-system` `site/map-panel.js` @ `054c6ee` | Add a group variant next to `createMapMarker`, with its CSS in the existing map panel stylesheet. | Owner lane 2, own PR |
| `msme-launch` `owners.json` | Bump the two pins after both owner PRs merge. | Consumer lane 3 |
| `msme-launch` `web/map.mjs` | MapLibre path: recompute groups on `moveend` and when rows change, then render a group marker or single markers. The consumer passes rows only; it adds no grouping maths and no marker CSS (ML-N11). | Consumer lane 3 |
| `msme-launch` `src/projections.mjs` | No change expected. It projects records for Base tables and has no map logic. Listed so the review can confirm it stays untouched. | none |
| `msme-launch` `test/browser.mjs` | ML-V11 checks, described below. | Consumer lane 3 |

Note on the brief: the nearby-alternatives search lives in the consumer (`web/app.mjs`, "Nearby alternatives"), not in Geo, and it groups by category and kilometres. Grouping overlapping pins is a different question (screen pixels at the current zoom), so this plan adds a new Geo export instead of extending alternatives. That matches the PRD reuse row for ML-F11.

## Approach

### 1. Geo: grouping maths

- Proposed export: `groupScreenPoints(points, {radiusPx})`, where `points` is `[{id, x, y}]` in screen pixels.
- Returns `[{ids, x, y}]`: one entry per group, members in input order, centre at the members' mean position. A lone point is a group of one.
- Bucket points into a grid of `radiusPx` cells and compare only neighbouring cells, so cost stays near linear for the directory sizes we expect.
- Pure and deterministic: no DOM, no map engine, same input gives the same output. It fails loud on a non-finite coordinate or a radius that is not positive.
- Owner tests in `agentic-geo/test/core.test.mjs`: two identical points form one group; two points further apart than the radius stay separate; a chain of three close points; empty input; invalid input throws.

### 2. Design System: group marker

- Proposed export: `createMapGroupMarker(doc, {label, members:[{id, label}], onSelect})`, beside `createMapMarker` in `site/map-panel.js`.
- A native `<button>` with an accessible name such as "2 businesses here" and `aria-expanded`. Showing the count depends on ML-Q9 (draft answer: yes, it is a location aggregate, not popularity).
- Activating it toggles a small member list of buttons, one per business. Choosing one calls `onSelect(id)`. Escape closes the list and returns focus to the group button.
- Styling uses existing map marker tokens and a `agentic-map-marker--group` modifier in the shared stylesheet. Touch targets stay at least 48 px at 360 px width.
- Owner tests: accessible name, `aria-expanded` toggling, member selection, Escape and focus return.

### 3. Consumer: wire it in

- On each `update()` and on `moveend`, project located rows with `map.project`, call `groupScreenPoints`, and render one marker per group.
- Tapping a group whose members sit at different coordinates zooms to fit them (`fitBounds`, existing `geographicBounds`). If they share a point, or the map is at its maximum zoom, the member list opens instead.
- The selected listing is never hidden inside a closed group: its group shows as pressed, and `focusPin(id)` opens the group before focusing the member.
- SVG fallback (no WebGL) keeps single targets in this feature. The PRD treats group markers as an enhancement, and the list stays the guaranteed path. Grouping the SVG view is a follow-up only if ML-V11 shows overlapping SVG targets.
- Budget: ≤8,000 initial gzip bytes for the feature, checked by the existing bundle-size check.

## Browser test strategy (ML-V11)

Add to `test/browser.mjs`, at 360 px (touch) and 1280 px, offline:

1. Fixture: two sample businesses with identical coordinates, plus one nearby business at a different point. Test data only.
2. Exactly one group marker covers the two co-located businesses, with `aria-expanded="false"`.
3. Tap (360 px) or click (1280 px) the group: `aria-expanded="true"` and both member buttons are visible. Choosing each one selects that listing in the list and detail panel.
4. Escape collapses the group and focus returns to the group button. Tab order reaches the group and its members by keyboard.
5. Zoom in on a group of different points: it splits into single markers.
6. Captions: no caption box overlaps a neighbouring marker box.
7. WebGL unavailable: all three businesses are still reachable from the list and the SVG view.

Owner unit tests (Geo, Design System) run in their own repos before the consumer bump.

## Order, rollback and cost

1. Geo lane and PR, then Design System lane and PR. Each is its own lane, per the browse-polish release row.
2. Consumer lane: pin bump, `web/map.mjs`, `test/browser.mjs`. Gate: `npm run check` and `npm run check:browser`.
3. Rollback: restore the previous `owners.json` pins. No data migration.
4. Estimate from the PRD: 1 day per owner export, 0.5 day for the consumer bump. $0.

## Open before build

- ML-Q9: may the group marker show a count? Needed for the accessible name and the visible label.
- Owner acceptance of the two exports. If an owner declines, ML-A7 says to revisit; the fallback is not a consumer copy.
- Grouping radius: proposed 32 px (about one marker width). Confirm during the Design System review.
