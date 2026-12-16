/* Small delights: leaf bursts and playful copy. Everything here is decoration and
 * silently does nothing when the user prefers reduced motion. */

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const LEAF_COLORS = ["#f6c453", "#e0573f", "#21513d", "#7fb48f", "#f08a5d"];
const rand = (a, b) => a + Math.random() * (b - a);

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const SAVED = ["Nice. Into the bowl.", "Yum. Logged.", "Logged. Fuel secured.", "Another one for the bowl.", "Noted, and it looks tasty."];

/** Spray little leaves from the center of an element (or a point) and let them drift down. */
export function leafBurst(origin, { count = 14 } = {}) {
  if (reduced() || !origin) return;
  let x, y;
  if (origin instanceof Element) {
    const r = origin.getBoundingClientRect();
    if (!r.width && !r.height) return;       // not on screen
    x = r.left + r.width / 2; y = r.top + r.height / 2;
  } else { ({ x, y } = origin); }

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:100";
  document.body.appendChild(layer);

  const anims = [];
  for (let i = 0; i < count; i++) {
    const size = rand(12, 22);
    const leaf = document.createElement("span");
    leaf.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    leaf.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M12 22C10 12 15 4 23 2C23 12 19 20 12 22Z" fill="${pick(LEAF_COLORS)}"/></svg>`;
    layer.appendChild(leaf);

    const angle = rand(-Math.PI * 0.95, -Math.PI * 0.05);   // upward fan
    const dist = rand(50, 150);
    const dx = Math.cos(angle) * dist, up = Math.sin(angle) * dist;
    const spin = rand(-280, 280);
    anims.push(leaf.animate([
      { transform: "translate(0,0) rotate(0deg) scale(.3)", opacity: 1 },
      { transform: `translate(${dx}px,${up}px) rotate(${spin * 0.5}deg) scale(1)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx * 1.25}px,${up + rand(110, 190)}px) rotate(${spin}deg) scale(.8)`, opacity: 0 },
    ], { duration: rand(900, 1400), easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" }).finished);
  }
  Promise.allSettled(anims).then(() => layer.remove());
}

/** Restart a one-shot CSS animation class on an element. */
export function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
