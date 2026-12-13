# Direction: Computational Editorial

One idea: the beauty comes from the computation. Four references, each used for one thing.

| Reference | Used for |
|---|---|
| Stripe Press | Hierarchy: condensed-serif words at very large and very small scale, mono bracket labels, ivory ground |
| Inconvergent | Line work from simple rules: differential growth, venation by space colonisation, bundles of hairlines |
| PostgreSQL EXPLAIN visualiser (PEV2) | The logic only: a plan is a tree, an edge's width is the rows that travel along it, computed on a real join |
| Nervous System | Layered, cut, cellular geometry: the growth curve cut as lifted paper sheets |
| Alessandro Ressia (landing.love capture, partial) | Spatial composition: many pieces at different scales, overlapping, entering and leaving on their own schedules |

## The chapter (src/components/gallery/)

One sticky stage, 740vh of native scroll. Five pieces persist and overlap; none is a slide.

- `pieces/VeinPiece`: space-colonisation venation, grows with scroll; its attractors skip the first beat's words (negative space).
- `pieces/SheetsPiece` + `lib/gen/paperlayers`: the differential growth curve stroked at six widths, lifted apart as you scroll.
- `plates/Latent`: five small networks trained live on two spirals; scroll scrubs the epoch.
- `plates/Plan`: chain join as strand bundles; flat to factorised as you scroll (measured on random relations).
- `plates/Services`: generic queueing fabric (gateway, 2 tiers of 4, 2 stores); scripted failures as you scroll, click a service to take it down.
- `Beats.tsx`: the typographic layer; `Chapter.tsx`: keyframes (position, scale, rotation, opacity) per piece.

Below 1000×620 px, or with reduced motion, the same pieces are stacked, finished and still.

## Verification
`tools/qa/chapter.mjs` (stills), `tools/qa/rec2.mjs` (screen recording of the chapter), `tools/qa/stacked.mjs` (mobile / reduced motion), `tools/qa/hover.mjs`.
