// One-off visual effects. Pure canvas, no library, cleans itself up.

const COLORS = ["#1f5fe0", "#3b7bff", "#15803d", "#22a35a", "#f59e0b", "#0f1b33", "#a9c2f5"];

/** Brand-coloured confetti bursting from a point, with gravity and spin. Skipped when the user prefers reduced motion. */
export function confetti(x: number, y: number, count = 140) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement("canvas");
  c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:80";
  c.width = window.innerWidth * dpr;
  c.height = window.innerHeight * dpr;
  document.body.appendChild(c);
  const g = c.getContext("2d")!;
  g.scale(dpr, dpr);
  const parts = Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
    const v = 7 + Math.random() * 10;
    return {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 2,
      w: 6 + Math.random() * 7,
      h: 3 + Math.random() * 5,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      color: COLORS[i % COLORS.length],
      round: Math.random() < 0.25,
    };
  });
  const t0 = performance.now();
  const life = 2600;
  const frame = (t: number) => {
    const k = (t - t0) / life;
    g.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (const p of parts) {
      p.vy += 0.32;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      g.save();
      g.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.color;
      if (p.round) {
        g.beginPath();
        g.arc(0, 0, p.h, 0, Math.PI * 2);
        g.fill();
      } else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
      g.restore();
    }
    if (k < 1) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

/** A short shake that does not touch the element's own CSS animations (uses the separate `translate` property). */
export function shake(el: Element | null) {
  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.animate(
    [{ translate: "0" }, { translate: "-7px" }, { translate: "7px" }, { translate: "-6px" }, { translate: "5px" }, { translate: "-3px" }, { translate: "0" }],
    { duration: 600, easing: "cubic-bezier(.36,.07,.19,.97)" },
  );
}
