# The Computational World — build notes

> 2026-12-13: the owner dropped the book and page turns ("trop"). The notes below describe the current build; `src/experience/Book.tsx` and `book/` were deleted, `three` is now a devDependency (offline renderer only). MacBook redone with a real-laptop desktop (menu bar, dock, then the profile window opens last).

Branch `portfolio-computational-book` (from `portfolio-computational-editorial`). Nothing deployed, nothing pushed.

## Flow
MacBook (scroll-scrubbed image sequence) → computational world (Codrops 3D grid fly-through → staggered plates) →
page-turn plates before each chapter (Intersection, Education, Research, Experience, Skills, Awards, Contact) → farewell.

## Where things are
| Piece | File |
|---|---|
| MacBook render (procedural model, Three.js, offline) | `tools/render/mac-scene.ts`, `tools/qa/render-mac.mjs` → `public/seq/mac/{lg,sm}/NNN.webp` + `meta.json` (120 frames, ~3 MB / ~1.8 MB) |
| Scrub + overlay + companion beats | `src/experience/MacIntro.tsx` (GSAP `imageSequenceScrub` technique: `gsap.to(playhead,{frame,snap,scrollTrigger:{scrub}})`) |
| Gallery (grid A fly-through, plates B) | `src/experience/World.tsx`, `world.css`, `cells.tsx` (one scheduler), `pieces/*.ts` (14 live computations) |
| Companion between sections | `src/experience/Trail.tsx` (hop at each section boundary, wave at Contact) |
| Swap the companion | `python3 tools/sprites/import_sheet.py <png\|gif>` (owner-supplied, owner-licensed asset only) |
| Companion engine + sprite | `src/experience/companion.tsx`, `tools/sprites/make_sprout.py` → `public/companion/sheet.png` |

Regenerate the MacBook: `node tools/qa/render-mac.mjs 120` (needs `tools/qa` deps), then convert PNG → WebP (see git history / this file's table).

## Licences and provenance
- Codrops *Scroll3DGrid* and *Staggered3DGridAnimations*: MIT, © Codrops. Their GSAP choreography is adapted (type 3 fly-through; per-item scrubbed entrance); Lenis dropped. Demo images replaced by live canvases.
- GSAP 3.15 (`gsap`, free "Standard no charge" licence, includes ScrollTrigger) and Three.js 0.187 (MIT) are npm dependencies.
- `alaminrifat/scroll-image-sequence`: GitHub returns 404, nothing was installed or run; the technique comes from the GSAP `imageSequenceScrub` helper instead.
- The MacBook is a procedural model with a blank lid (no logo). No third-party mesh, texture or HDRI is used.

## Flags for the owner
1. **Companion character.** The repo ships an *original* pixel creature ("Sprout": green leaf-hat, same behaviour spec: idle, hop at the lid, leap into the screen, perch, jump + landing bounce at every page-turn, wave at Contact). It is not Ralsei / Deltarune. If you want a specific third-party character, you must supply the asset and confirm usage rights; swap `public/companion/sheet.png` (12 frames, 20×24 px cells, order in `sheet.json`). Hidden under reduced motion and on narrow screens except during page turns.
2. GPA `4.3/4.3`, "up to 50x" and all FFX statements are unchanged and still need your verification. The gallery adds no performance claims; the join/hash-join cells are generic and labelled.
3. Every gallery cell is a demonstration (random data / toy network), captioned as such. The GP, attention, B-tree, A*, sort and pipeline cells are generic algorithm illustrations, not research results.
4. Unused legacy components remain in `src/components/portfolio/` (Hero, HeroStage, ProbScenes) and `src/components/gallery/Chapter.tsx`; delete when you are happy with the new flow.

## Behaviour notes
- Mac scrub 4.6 vh, then the gallery, then the sections in normal flow. Deep links (`#research`) land normally.
- No WebGL, or `prefers-reduced-motion`: no pinning, MacBook is one still, no fly-through grid, companion hidden.
- Measured: 60 fps sampled rAF through the whole scroll, no console errors (headless Chromium, Metal).


## MacBook frames (2026-12-13)
- Render: `node tools/qa/render-mac.mjs 180` (writes `f####.png` on white and `m####.png` silhouette masks), then `python3 -I tools/qa/compose-all.py <frames_dir>` (RGBA WebP + `meta.json`).
- The laptop is opaque (no blend mode on the page). Logo: owner-requested, platform logo glyph U+F8FF rendered on the lid and in the screen's menu bar (needs macOS system fonts to re-render).
- The screen shows `tools/render/slides/s0..s6.png`: captures of the previous site version (commit 5c45b84), after the desktop (menu bar, dock) and the profile window opening.

## Contact book (2026-12-13)
Own Three.js implementation (see CLAUDE.md, section "Contact — the closing book"). Chain of 32 slices from the spine, angle leading at the spine and trailing at the free edge (bending boards and pages),
page blocks thinner at the gutter, camera from three quarters to straight above, framed to the HTML spread rectangle (`layout.ts`). Renders only while progress changes.
