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

/* ------------------------------------------------------------------
 * The entrance: the sign-in logo hops, its tomato circle swells to fill the screen,
 * a big bowl sprouts while the app loads behind the veil, then the veil shrinks
 * down into the logo in the top bar.
 *   run    - async function that actually shows the app (it is awaited while covered)
 *   fromEl - the logo to burst out of; omit to start already covered (e.g. /?demo)
 * ------------------------------------------------------------------ */
const HOP = 320, EXPAND = 520, HOLD = 450, COLLAPSE = 620;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BOWL = `<svg viewBox="8 8 48 48" aria-hidden="true"><path d="M13 33H51A19 19 0 0 1 13 33Z" fill="#fff8ec"/><path class="leaf l1" d="M32 31C31 22 25 17 17 17 17 25 23 31 32 31Z" fill="#f6c453"/><path class="leaf l2" d="M32 31C33 20 39 14 48 14 48 23 41 30 32 31Z" fill="#21513d"/></svg>`;
let entering = false;

export async function enterApp(run, fromEl) {
  if (reduced()) return run();
  if (entering) return;
  entering = true;
  const veil = document.createElement("div");
  try {
    const vw = innerWidth, vh = innerHeight;
    const rect = fromEl?.getBoundingClientRect();
    const hasOrigin = !!(rect && rect.width);
    const cx = hasOrigin ? rect.left + rect.width / 2 : vw / 2;
    const cy = hasOrigin ? rect.top + rect.height / 2 : vh / 2;
    const maxR = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy)) + 24;
    const clip = (r, x, y) => `circle(${r}px at ${x}px ${y}px)`;

    veil.className = "veil";
    veil.setAttribute("aria-hidden", "true");
    if (hasOrigin) {
      replay(fromEl, "boing");
      leafBurst(fromEl, { count: 12 });
      await wait(HOP);
      veil.style.clipPath = clip(rect.width / 2, cx, cy);
      document.body.appendChild(veil);
      await veil.animate({ clipPath: [clip(rect.width / 2, cx, cy), clip(maxR, cx, cy)] },
        { duration: EXPAND, easing: "cubic-bezier(.65,0,.35,1)", fill: "forwards" }).finished;
    } else {
      document.body.appendChild(veil);
    }
    veil.style.clipPath = clip(maxR, cx, cy);

    const logo = document.createElement("div");
    logo.className = "veil-logo";
    logo.innerHTML = BOWL;
    veil.appendChild(logo);

    try { await Promise.all([run(), wait(HOLD)]); }
    catch (err) {
      await veil.animate({ opacity: [1, 0] }, { duration: 200, fill: "forwards" }).finished;
      throw err;
    }

    const target = document.querySelector(".topbar .brand-mark");
    const tr = target?.getBoundingClientRect();
    if (tr && tr.width) {
      const tx = tr.left + tr.width / 2, ty = tr.top + tr.height / 2;
      logo.animate({ transform: ["scale(1)", "scale(.1)"], opacity: [1, 0] }, { duration: COLLAPSE * 0.75, easing: "ease-in", fill: "forwards" });
      await veil.animate({ clipPath: [clip(maxR, cx, cy), clip(tr.width / 2, tx, ty)] },
        { duration: COLLAPSE, easing: "cubic-bezier(.7,0,.3,1)", fill: "forwards" }).finished;
      veil.remove();
      replay(target, "boing");
      leafBurst(target, { count: 12 });
    } else {
      await veil.animate({ opacity: [1, 0] }, { duration: 250, fill: "forwards" }).finished;
    }
  } finally {
    veil.remove();
    entering = false;
  }
}
