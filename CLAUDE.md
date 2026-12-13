# Portfolio — working agreement

Vite + React 18 + TypeScript + Tailwind 3 + framer-motion, static build for GitHub Pages.
Content lives in `src/data/content.ts` (FR/EN). Never invent publications, awards, results or roles.
Work on a feature branch; never deploy or overwrite production without the owner's approval.

## Art direction — "The Computational World" (owner-approved, supersedes every earlier direction; the book was dropped by the owner on 2026-12-13)

Journey, in order: **MacBook introduction (the screen shows the previous site as slides) → computational world (Codrops 3D grid fly-through only) → the previous site in normal flow (§ 0.1 hero with photo, Intersection, Education, Research, Experience, Skills, Awards) → contact (the closing book, below).** The captioned plates (`src/experience/Plates.tsx`) exist but are not rendered (owner, 2026-12-13). No book, no page turns (owner: "trop").
An interactive editorial portfolio. Not a game, not a bank of scientific simulators.

| Chapter | What it is | How it is built |
|---|---|---|
| 1. MacBook | The MacBook *is* the introduction (photo, name, bilingual intro, formula background). Scroll scrubs it open and dollies into the screen. | Pre-rendered WebP image sequence (`public/seq/mac`, rendered offline by `tools/render/mac-scene.ts` + `tools/qa/render-mac.mjs`; model: the rigged glTF from the npm package `rigged-macbook-3d` (MIT; model "MacBook Pro M3 16-inch 2024" by jackbaeten, CC BY 4.0, credit shown on the site and in `THIRD_PARTY_NOTICES.md`; the owner asked for it on 2026-12-13), rendered offline, so the site ships images only; the menu-bar logo is the system-font glyph U+F8FF; frames are RGBA so the laptop is opaque over the formula wall: `tools/qa/compose-all.py`), drawn to a canvas and scrubbed by scroll (GSAP `imageSequenceScrub` technique, ScrollTrigger). |
| 2. Computational world | One spatial gallery of the four disciplines. | Faithful adaptation of Codrops *Scroll3DGrid* (MIT) and *Staggered3DGridAnimations* (MIT): CSS perspective grid, GSAP ScrollTrigger scrub, random z/xPercent, inner scale. Cells are live procedural canvases (real simulations), not images. |
| 3. Chapters, then contact | LaTeX-style contact idea retained. | DOM. |

References (all studied from working demos or source): Codrops Scroll3DGrid + Staggered3DGridAnimations, GSAP imageSequenceScrub, Stripe Press,
Inconvergent (differential growth), Nervous System (computational geometry), PEV2 (query trees), Alessandro Ressia (asymmetric spatial composition).
`alaminrifat/scroll-image-sequence` does not exist publicly (404): its technique is reimplemented from the GSAP helper.

**Palette (fixed; do not add hues):** Ivory `#F8F5EF` · Ink `#191919` · Oxblood `#962438` · Stone `#C8B9AC` · Rose `#E7D0D2`.
Tints and mixes are fine. Exception: the companion sprite keeps its own greens (see below). Oxblood is the only saturated site colour.

**Preserve, always:** the mathematical formula background (floating symbols and equations, throughout), the owner's photograph
(`src/assets/profile-photo.jpeg`), the four disciplines, all existing academic and professional content, FR/EN toggle, the LaTeX-style contact.
**Never:** generic glossy spheres, glass toruses, random landscapes, four fullscreen discipline slides, simulator dashboards, a book or page-turn layer (dropped by the owner),
a simplistic CSS MacBook, excessive empty space, tiny unreadable content, a typography-only redesign, glow/bloom/glassmorphism.

**Typography:** Libre Caslon Condensed (display) + EB Garamond (prose) + JetBrains Mono (labels/data), self-hosted.

**Visual rules:** every gallery cell is computed from the real object it depicts (real simulation, real training loop, real join) and captioned
with what is and is not claimed. Demonstration models and datasets are labelled as demonstrations.

### The companion (small pixel-art character) — REMOVED from the page by the owner on 2026-12-13 ("enlève"). Code kept (`companion.tsx`, `Trail.tsx`, `tools/sprites/`) but not rendered; do not re-add without the owner asking.
The owner asked for a small green-hatted pixel-art companion with a full scroll-synchronised choreography (idle at the MacBook, reacts to the lid,
jumps toward the screen, edges of the gallery, then perches in the empty band between sections and hops as each boundary scrolls past (crouch → jump → arc → landing bounce),
reverses with scroll, waves goodbye at Contact). Rules: 32–48 CSS px tall, sprite sheet, `image-rendering: pixelated`, never over text/photo/nav/
formulas that must be readable/visualisations/controls (negative space only), no dialogue/health bars/menus/sound, reduced-motion = static pose.
**Character rights:** the sprite in the repo is an *original* design ("Sprout", `tools/sprites/make_sprout.py`), not a third-party character. If the
owner wants a specific licensed character, the owner supplies/approves the asset and rights; swap `public/companion/sheet.png` (same grid, same frame
order). Do not draw or ship third-party characters without that approval.

## Skill precedence (installed in `.claude/skills/`, 46 skills)
Order of authority: the owner's latest brief → this file → skills. The brief pins the palette, the mono labels and the
serif, so the generic "AI tell" lists in `frontend-design` (cream background, mono labels, caps eyebrows) do **not** apply here:
that skill itself says the brief's own words win. See `docs/direction/SKILLS-AUDIT.md` for the full conflict audit.

| Tier | Role | Skills | Rule |
|---|---|---|---|
| 1 | Direction | `frontend-design`, `awwwards-web-design` | Process, critique, evidence. Their default-avoidance lists yield to the brief. |
| 2 | Reviewers | `impeccable` (critique / audit / polish only), `design-taste-frontend` (checkers only), `hallmark` (**only when named**) | Run to review. They never regenerate the design. Do not run `impeccable hooks` / `npx impeccable install` or the first-use engine download without asking. |
| 3 | Motion craft | `emil-design-eng`, `animate`, `choreograph`, `interrupt-ui`, `animation-performance`, `improve-animations`, `review-animations`, `remove-animations`, `find-animation-opportunities`, `animation-vocabulary`, `apple-design`, `motion-framer`, `gsap-*` | GSAP + ScrollTrigger for the scroll-scrubbed chapters (approved by the owner); Framer Motion for small UI motion; imperative canvas/Three for simulations. `remove-animations` applies to *decorative* motion only. |
| 3 | Recipe lookup | `frontend-atlas`, `web3d-integration-patterns` | Cookbook only. Ignore bento, glass, neon, marquee-for-decoration recipes. |
| 4 | 3D implementation | `threejs-*` (scene, geometry, shaders, materials, lighting, particles, animation, interaction, html, postprocessing, performance, assets, webgpu, r3f, debugging, deployment, web) | Authority for Three.js correctness. Imperative Three, one lazy chunk. WebGPU only if WebGL2 cannot do it. |
| 4 | 3D technique reference | `awwwards-3d`, `awwwards-motion`, `immersive-3d-web` | Technique only. Their GSAP + Lenis + single-file pins and bloom/particle defaults are ignored. |
| 5 | QA | `webapp-testing`, `threejs-testing`, `threejs-accessibility`, `fix-layout-shift`, `break-ui`, `mobile-native` | Real-browser checks (screenshots, keyboard, reduced motion, 3 viewports) before anything is called done. |

## Hard rules (unchanged unless noted)
- Every time the page is opened at the top (no stored flag; owner wants to be able to see the beginning again): the Mac opening plays once on its own, time-driven, then returns to the closed base. It never moves the page and any scroll/key/touch cancels it. No "scroll" hint on the intro (owner removed it).
- Native scroll. No scroll hijacking, no smooth-scroll library (no Lenis; the Codrops demos' Lenis is dropped). Scroll-scrubbed storytelling and pinning via
  GSAP ScrollTrigger on native scroll are approved: the page still scrolls normally, every section is reachable by anchor, and all content is readable without the animation.
- Every animation and simulation honours `prefers-reduced-motion` in JS and canvas (static, fully readable frame instead);
  the page reads completely without motion.
- Runtime 3D is allowed only as a lazy chunk with a static fallback. The one runtime 3D piece is the Contact book (`src/experience/book/`, owner brief 2026-12-13); `three` is therefore a dependency (also used by the offline renderer in `tools/render/`).
- Keyboard-reachable, visible focus, real text alternatives for every canvas figure (what it shows and what it does not claim).
- Fonts self-hosted, never `@import`ed from a third party.
- Performance: canvases pause when off-screen or tab hidden; capped DPR; no work before first paint beyond the hero.

## Tooling notes
- `webapp-testing` needs `pip install playwright`. `hallmark` and `design-taste-frontend` scripts need Chrome and Node ≥ 18.
- `impeccable/scripts/impeccable` downloads a pinned, SHA-256-verified engine binary on first use. Not run. Run only via a verified
  binary in a sandbox with a stripped environment (see `docs/phase1-report.md` on the archive branch).
- `hallmark/scripts/imagegen.mjs` calls a paid third-party API only if `TOGETHER_API_KEY` is set. It is not set; do not set it.
- Reference capture and QA live in `tools/qa/` (isolated Playwright). Third-party pages are captured read-only; nothing from this
  project is ever uploaded to a third-party service (e.g. never submit data to hosted visualisers; use their offline builds).

## Deployment (do not touch without explicit approval)
- Production = repo `axo47/axo47.github.io`, branch `main`, GitHub Actions on push (`npm ci && npm run build`, Node 20, uploads `dist`).
- This working copy's remote is `axo47/new-portfolio` (no workflow; pushing here deploys nothing).
- Never push to `axo47.github.io`, merge to a production branch, or edit workflows. Keep `package-lock.json` in sync (CI uses `npm ci`).
- Current working branch: `portfolio-computational-book` (from `portfolio-computational-editorial`). Earlier branches are history; do not build on them.

## Content and confidentiality rules (set by the owner, unchanged)
- Preserve existing academic/professional facts. UdeM GPA `4.3/4.3` stays as is until the owner verifies it against a transcript.
- **FFX is unpublished research.** Only generic, scientifically accurate depictions of factorised computation, expression reuse and
  query optimisation. No private source, internal architecture, operator names beyond what `content.ts` already publishes, or
  experimental results. **No new performance claims** until the owner supplies benchmark, baseline, workload and permission.
  The existing "up to 50x" statement is kept verbatim and flagged for owner verification; visuals never imply a measured speed-up.
- The software-engineering visual is a **generic** microservice illustration. It is not a diagram of any employer's system.
- Label clearly: completed research · ongoing research · professional experience · personal projects · future research interests.
  AI and mathematics get visibility as interests where they are not completed research. Gradescope pipeline only with a real engineering contribution to present.
- Any model/dataset shown in a visual (e.g. the toy network) is labelled as a demonstration, never as the owner's research result.
- Flag anything that needs the owner's verification instead of guessing.

## Layout of the repo additions
- `docs/direction/` references, analysis, skill audit, comparison. `tools/qa/` isolated Playwright. `prototypes/specimen-lab/` earlier WebGL lab.
- `src/lib/gen/` generative algorithms (pure TS, deterministic with a seed, no React).

## Contact — the closing book (owner brief, 2026-12-13; supersedes "no book", scoped to Contact only)
A hardcover (`src/experience/ContactBook.tsx`, scene in `src/experience/book/bookScene.ts`, own Three.js code, lazy chunk) opens as the page scrolls
and settles on a correspondence spread: left page = email / LinkedIn / GitHub / CV (real HTML links), right page = `contact.tex` highlighted
(bibliography links, Halmos quotation, QED). The pages are HTML laid over the canvas (`src/experience/book/Spread.tsx`), always in the DOM.
- `#contact` is an anchor near the end of the scroll range: a link to Contact lands on the open book, nothing to wait for. Focusing any link in the spread jumps to the open state.
- Static fallback (same two pages, plain layout) for reduced motion, windows under 960x680, phones, WebGL failure or context loss.
- Casebound (Apache-2.0, https://github.com/OthmanAdi/casebound) was inspected (licence, deps, agent skill, engine). It is a full bookshelf/reader engine; it was not
  incorporated, so no third-party code or notice is shipped. Do not copy its code without adding its LICENSE/NOTICE.
- The Ralsei jump from the brief is **not implemented**: the companion was removed by the owner and no licensed asset was supplied.
