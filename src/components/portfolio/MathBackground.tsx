import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { mulberry32 } from "@/lib/gen/rng";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * The site's mathematical atmosphere, in faint oxblood ink on ivory: drifting glyphs and typeset formulas from the
 * three fields (databases, AI, mathematics). The original wall, now with depth and a vector field:
 *  - three depths drift at different speeds with scroll
 *  - every glyph is rotated to the direction of one smooth vector field θ(x, y); the pointer adds a vortex,
 *    so moving the mouse bends the whole wall like iron filings
 *  - formulas are typeset in, left to right, one after another
 * Reduced motion: the wall is static (same glyphs, same field orientation, no drift, no scroll coupling).
 */
const GLYPHS = ["∫", "∑", "π", "∞", "∂", "∇", "λ", "θ", "σ", "⋈", "∈", "∀", "∃", "≈", "√", "Δ", "φ", "ψ", "Ω", "ℝ", "∮", "±", "∏", "ε", "x", "y", "f", "ℤ"];

const FORMULAS = [
  { text: "σ_p(R) ⋈ S", x: "3%", y: "14%" },
  { text: "π_A(R ∪ S)", x: "84%", y: "10%" },
  { text: "Attention(Q,K,V) = softmax(QKᵀ/√dₖ)V", x: "52%", y: "4%" },
  { text: "A = UΣVᵀ", x: "6%", y: "40%" },
  { text: "θ̂ = argmax ℓ(θ)", x: "86%", y: "34%" },
  { text: "O(n log n)", x: "4%", y: "64%" },
  { text: "P(A|B) = P(B|A)P(A)/P(B)", x: "70%", y: "58%" },
  { text: "∇f(x*) = 0", x: "88%", y: "78%" },
  { text: "KL(P‖Q) = ΣP(x)log(P(x)/Q(x))", x: "8%", y: "88%" },
  { text: "R ⋈ S = σ_{R.a=S.a}(R × S)", x: "56%", y: "92%" },
];

/** One smooth vector field, as an angle in degrees. Same function everywhere the wall is oriented. */
const fieldDeg = (x: number, y: number) => (Math.sin(x * 0.0042 + y * 0.0031) * 1.1 + Math.cos(y * 0.0053 - x * 0.0023) * 0.8) * 38;

export const MathBackground = () => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);

  const glyphs = useMemo(() => {
    const r = mulberry32(47);
    return Array.from({ length: 36 }, (_, i) => {
      const depth = [0.55, 1, 1.7][i % 3];
      return {
        id: i, depth, symbol: GLYPHS[i % GLYPHS.length],
        x: r() * 100, y: r() * 100,
        size: (18 + r() * 46) * (0.7 + depth * 0.3),
        base: (0.05 + r() * 0.05) * (0.8 + depth * 0.25),
        duration: 26 + r() * 26, delay: -r() * 30,
        dx: 30 + r() * 70, dy: 20 + r() * 50,
      };
    });
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-g]")];
    const pointer = { x: -9999, y: -9999 };
    let raf = 0;
    const tick = () => {
      raf = 0;
      const vw = innerWidth, vh = innerHeight, sy = reduced ? 0 : scrollY, span = vh + 200;
      for (const n of nodes) {
        const k = +n.dataset.depth! * 0.06;
        const gx = (+n.dataset.x! / 100) * vw;
        let gy = (+n.dataset.y! / 100) * vh - sy * k;
        gy = ((((gy + 100) % span) + span) % span) - 100;
        n.style.transform = `translate3d(0, ${gy}px, 0)`;
        const inner = n.firstElementChild as HTMLElement;
        const dx = pointer.x - gx, dy = pointer.y - gy;
        const d = Math.hypot(dx, dy);
        const near = reduced ? 0 : Math.max(0, 1 - d / 260);
        // the field's direction, bent toward a vortex around the pointer
        let deg = fieldDeg(gx, gy + sy * 0.4);
        if (near > 0) deg += ((Math.atan2(dy, dx) * 180) / Math.PI + 90 - deg) * near * 0.85;
        inner.style.rotate = `${deg.toFixed(1)}deg`;
        inner.style.opacity = String(+n.dataset.base! + near * 0.3);
        inner.style.scale = String(1 + near * 0.28);
      }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const move = (e: PointerEvent) => { pointer.x = e.clientX; pointer.y = e.clientY; ask(); };
    const leave = () => { pointer.x = pointer.y = -9999; ask(); };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    if (!reduced) { addEventListener("pointermove", move, { passive: true }); document.addEventListener("pointerleave", leave); }
    ask();
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", ask); removeEventListener("resize", ask);
      removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave);
    };
  }, [reduced, glyphs]);

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden text-primary">
      <div className="hidden md:block">
        {FORMULAS.map((f, i) => (
          <span
            key={i}
            className="font-mono-math absolute select-none whitespace-nowrap text-[12px]"
            style={{
              left: f.x, top: f.y, opacity: 0.24,
              "--dx": "26px", "--dy": "18px",
              animation: reduced
                ? "none"
                : `typeset 1.6s steps(24, end) ${0.9 + i * 0.35}s both, math-float ${34 + i * 3}s ease-in-out ${-i * 5}s infinite alternate`,
            } as CSSProperties}
          >
            {f.text}
          </span>
        ))}
      </div>
      {glyphs.map((g) => (
        <span key={g.id} data-g data-depth={g.depth} data-x={g.x} data-y={g.y} data-base={g.base} className="absolute left-0 top-0 will-change-transform" style={{ left: `${g.x}%` }}>
          <span
            className="font-academic block select-none"
            style={{
              fontSize: `${g.size}px`, opacity: g.base, "--dx": `${g.dx}px`, "--dy": `${g.dy}px`,
              animation: reduced ? "none" : `math-float ${g.duration}s ease-in-out ${g.delay}s infinite alternate`,
              transition: "opacity .35s, scale .35s",
            } as CSSProperties}
          >
            {g.symbol}
          </span>
        </span>
      ))}
    </div>
  );
};
