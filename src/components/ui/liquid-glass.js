/**
 * Apple Tahoe Liquid Glass Button & Surface Engine
 *
 * Implements Apple-inspired pure liquid glass:
 * - Pure refraction & backdrop filtering: strictly NO background colors on buttons or lenses
 * - Real-time squircle outline & normal map displacement (Chromium SVG filter / WebKit fallback)
 * - Dual-plane canvas renderer (displacement field + specular Fresnel overlay)
 * - Proximity-aware magnetic cursor attraction (smooth spring follow within threshold, capped to prevent overflow)
 * - Pointer-tracked internal glow and elastic compression physics
 * - Automated site-wide coverage with MutationObserver support for all dynamic buttons
 */

// --------------------------------------------------------------------------
// Math & Squircle Outline
// --------------------------------------------------------------------------

const SMOOTHING = 0.8125;
const rad = (d) => (d * Math.PI) / 180;
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const pow = Math.pow;
const sqrt = Math.sqrt;
const COS_SPREAD = Math.cos(1.08);
const COS_DIFFUSE = Math.cos(1.08 * 0.65);
const COS_SIDE = Math.cos(0.98);

function cornerParams(radius, budget) {
  const e = radius;
  let p = (1 + SMOOTHING) * e;
  const o = 90 * (1 - SMOOTHING);
  const i = Math.sin(rad(o / 2)) * e * Math.SQRT2;
  const g = e * Math.tan(rad((90 - o) / 4));
  const c = g * Math.cos(rad(45 * SMOOTHING));
  const d = c * Math.tan(rad(45 * SMOOTHING));
  let u = (p - i - c - d) / 3;
  let a = 2 * u;
  if (p > budget) {
    const rem = budget - d - i - c;
    const m = rem / 6;
    const l = rem - m;
    u = Math.min(u, l);
    a = rem - u;
    p = budget;
  }
  return { a, b: u, c, d, p, i, radius: e };
}

function bezier(out, x0, y0, x1, y1, x2, y2, x3, y3, steps) {
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const w = 1 - t;
    out.push(
      x0 * w * w * w + 3 * w * w * t * x1 + 3 * w * t * t * x2 + t * t * t * x3,
      y0 * w * w * w + 3 * w * w * t * y1 + 3 * w * t * t * y2 + t * t * t * y3
    );
  }
}

const outlineCache = new Map();

function squircleOutline(w, h, radius) {
  const key = `${w}|${h}|${radius}`;
  const cached = outlineCache.get(key);
  if (cached) return cached;
  const hw = w / 2;
  const hh = h / 2;
  const budget = Math.min(hw, hh);
  const r = Math.min(radius, budget);
  if (r < 0.5) {
    const outline = {
      corners: [new Float64Array(0), new Float64Array(0), new Float64Array(0), new Float64Array(0)],
      extent: 0,
      polygon: `polygon(0px 0px, ${w}px 0px, ${w}px ${h}px, 0px ${h}px)`,
      width: w,
      height: h,
      radius: 0,
    };
    outlineCache.set(key, outline);
    return outline;
  }

  const { a, b, c, d, p, i } = cornerParams(r, budget);
  const pts = [];
  const x0 = hw - p;
  const y0 = -hh;
  bezier(pts, x0, y0, x0 + a, y0, x0 + a + b, y0, x0 + a + b + c, y0 + d, 24);
  const ax = x0 + a + b + c;
  const ay = y0 + d;
  const chord = i * Math.SQRT2;
  const dx = i;
  const dy = i;
  const offset = Math.sqrt(Math.max(0, r * r - (chord * chord) / 4));
  const cx = ax + dx / 2 - (dy / chord) * offset;
  const cy = ay + dy / 2 + (dx / chord) * offset;
  const angle = Math.atan2(ay - cy, ax - cx);
  const extent = 2 * Math.asin(Math.min(1, chord / (2 * r)));
  for (let s = 1; s <= 8; s++) {
    const theta = angle + (extent * s) / 8;
    pts.push(cx + r * Math.cos(theta), cy + r * Math.sin(theta));
  }
  const qx = ax + dx;
  const qy = ay + dy;
  bezier(pts, qx, qy, qx + d, qy + c, qx + d, qy + b + c, qx + d, qy + a + b + c, 24);

  const withAnchors = [x0, y0, ...pts, hw, -hh + p];
  const count = withAnchors.length / 2;
  const trPts = new Float64Array(count * 2);
  const trNormals = new Float64Array(count * 2);
  for (let k = 0; k < count; k++) {
    const px = withAnchors[2 * k];
    const py = withAnchors[2 * k + 1];
    const prevX = withAnchors[2 * Math.max(0, k - 1)];
    const prevY = withAnchors[2 * Math.max(0, k - 1) + 1];
    const nextX = withAnchors[2 * Math.min(count - 1, k + 1)];
    const nextY = withAnchors[2 * Math.min(count - 1, k + 1) + 1];
    let tdx = nextX - prevX;
    let tdy = nextY - prevY;
    if (k === 0) { tdx = 1; tdy = 0; }
    if (k === count - 1) { tdx = 0; tdy = 1; }
    const len = Math.hypot(tdx, tdy) || 1;
    trPts[2 * k] = px;
    trPts[2 * k + 1] = py;
    trNormals[2 * k] = tdy / len;
    trNormals[2 * k + 1] = -tdx / len;
  }

  const mirror = (mx, my) => {
    const run = new Float64Array(count * 4);
    const sx = mx ? -1 : 1;
    const sy = my ? -1 : 1;
    for (let k = 0; k < count; k++) {
      run[4 * k] = sx * trPts[2 * k];
      run[4 * k + 1] = sy * trPts[2 * k + 1];
      run[4 * k + 2] = sx * trNormals[2 * k];
      run[4 * k + 3] = sy * trNormals[2 * k + 1];
    }
    return run;
  };
  const tr = mirror(false, false);
  const br = mirror(false, true);
  const bl = mirror(true, true);
  const tl = mirror(true, false);

  const poly = [];
  const push = (run, step) => {
    for (let k = step > 0 ? 0 : count - 1; step > 0 ? k < count : k >= 0; k += step) {
      poly.push(`${(run[4 * k] + hw).toFixed(2)}px ${(run[4 * k + 1] + hh).toFixed(2)}px`);
    }
  };
  push(tr, 1);
  push(br, -1);
  push(bl, 1);
  push(tl, -1);

  const outline = {
    corners: [tr, br, bl, tl],
    extent: p,
    polygon: `polygon(${poly.join(", ")})`,
    width: w,
    height: h,
    radius: r,
  };
  if (outlineCache.size > 256) outlineCache.delete(outlineCache.keys().next().value);
  outlineCache.set(key, outline);
  return outline;
}

function outlineField(px, py, outline) {
  const hw = outline.width / 2;
  const hh = outline.height / 2;
  const p = outline.extent;
  const ax = Math.abs(px);
  const ay = Math.abs(py);
  const qx = ax - (hw - p);
  const qy = ay - (hh - p);
  if (qx > 0 && qy > 0) {
    const run =
      px >= 0 ? (py < 0 ? outline.corners[0] : outline.corners[1]) : py < 0 ? outline.corners[3] : outline.corners[2];
    if (run.length === 0) {
      const dx = ax - hw;
      const dy = ay - hh;
      const distance = Math.hypot(dx, dy);
      return { d: distance, nx: dx / (distance || 1), ny: dy / (distance || 1) };
    }
    let best2 = Infinity;
    let bx = 0;
    let by = 0;
    let bnx = 0;
    let bny = 0;
    const n = run.length / 4;
    for (let k = 0; k < n - 1; k++) {
      const x1 = run[4 * k];
      const y1 = run[4 * k + 1];
      const ex = run[4 * k + 4] - x1;
      const ey = run[4 * k + 5] - y1;
      const len2 = ex * ex + ey * ey;
      const t = len2 > 1e-12 ? sat(((px - x1) * ex + (py - y1) * ey) / len2) : 0;
      const qx2 = x1 + ex * t;
      const qy2 = y1 + ey * t;
      const dx = px - qx2;
      const dy = py - qy2;
      const d2 = dx * dx + dy * dy;
      if (d2 < best2) {
        best2 = d2;
        bx = qx2;
        by = qy2;
        bnx = run[4 * k + 2];
        bny = run[4 * k + 3];
      }
    }
    const distance = Math.sqrt(best2);
    const delta = distance > 1e-5 ? 1 / distance : 0;
    const dx = px - bx;
    const dy = py - by;
    const direction = dx * bnx + dy * bny >= 0 ? 1 : -1;
    return {
      d: distance * direction,
      nx: distance > 1e-5 ? dx * delta * direction : bnx,
      ny: distance > 1e-5 ? dy * delta * direction : bny,
    };
  }
  if (qx > qy) return { d: qx - p, nx: Math.sign(px) || 1, ny: 0 };
  return { d: qy - p, nx: 0, ny: Math.sign(py) || 1 };
}

// --------------------------------------------------------------------------
// Canvas Map Renderer
// --------------------------------------------------------------------------

const pixelScale = (w, h) =>
  w * h > 250_000 ? 0.5 : Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);

function renderCanvases(w, h, radius, bezel, dark, tint) {
  try {
    const outline = squircleOutline(w, h, radius);
    const hw = w / 2;
    const hh = h / 2;
    const p = outline.extent;
    const bz = Math.max(1, Math.min(bezel, hw, hh));
    const k = pixelScale(w, h);
    const mw = Math.max(1, Math.round(w * k));
    const mh = Math.max(1, Math.round(h * k));

    const fieldCanvas = document.createElement("canvas");
    fieldCanvas.width = mw;
    fieldCanvas.height = mh;
    const fctx = fieldCanvas.getContext("2d");
    if (!fctx) return { field: null, overlay: null };
    const fimg = fctx.createImageData(mw, mh);

    const pad = 2;
    const bw = w + pad * 2;
    const bh = h + pad * 2;
    const ok = pixelScale(bw, bh);
    const omw = Math.max(1, Math.round(bw * ok));
    const omh = Math.max(1, Math.round(bh * ok));
    const overlayCanvas = document.createElement("canvas");
    overlayCanvas.width = omw;
    overlayCanvas.height = omh;
    const octx = overlayCanvas.getContext("2d");
    if (!octx) return { field: null, overlay: null };
    const oimg = octx.createImageData(omw, omh);

    for (let pass = 0; pass < 2; pass++) {
      const isField = pass === 0;
      const cw = isField ? w : bw;
      const ch = isField ? h : bh;
      const scale = isField ? k : ok;
      const width = isField ? mw : omw;
      const height = isField ? mh : omh;
      const img = isField ? fimg : oimg;
      const data = img.data;
      const aa = 1;
      for (let j = 0; j < height; j++) {
        const py = (j + 0.5) / scale - ch / 2;
        for (let i = 0; i < width; i++) {
          const px = (i + 0.5) / scale - cw / 2;
          const { d, nx, ny } = outlineField(px, py, outline);
          const o = (j * width + i) * 4;
          if (isField) {
            const coverage = sat(0.5 - d / aa);
            if (d < -(bz + 4)) {
              data[o] = 128;
              data[o + 1] = 128;
              data[o + 2] = 128;
              data[o + 3] = 255;
              continue;
            }
            const depth = sat(-d / bz);
            const edge = 1 - sat(sqrt((2 - depth) * depth));
            data[o] = Math.round(255 * (0.5 - nx * edge * 0.5));
            data[o + 1] = Math.round(255 * (0.5 - ny * edge * 0.5));
            data[o + 2] = 128;
            data[o + 3] = Math.round(255 * coverage);
          } else {
            const qx = Math.abs(px) - (hw - p);
            const qy = Math.abs(py) - (hh - p);
            if (Math.max(qx, qy) - p > pad + 6) continue;
            const coverage = sat(0.5 - d / aa);
            const directional = pow(sat((Math.abs(ny) - COS_SPREAD) / (1 - COS_SPREAD)), 1.25);
            const diffuseDir = pow(sat((Math.abs(ny) - COS_DIFFUSE) / (1 - COS_DIFFUSE)), 1.25);
            const stroke = sat((d + 0.9) / aa + 0.5) * sat(0.5 - d / aa);
            let specular = directional * stroke;
            specular = specular / (1 + 0.5 * (1 - specular));
            const diffuse = diffuseDir * 0.18 * pow(1 - sat(-d / 4.5), 2) * coverage;
            const highlight = sat(specular * (dark ? 0.82 : 1) + diffuse * (dark ? 0.4 : 1));
            const adjusted = d - 0.5;
            const falloff = 1 - sat(-adjusted / 0.5);
            const ramp = (falloff > 0 ? 1 : 0) * 0.25 + falloff * 0.75;
            const outlineBand = ramp * sat((adjusted + 0.5) / aa + 0.5) * sat(-adjusted / aa + 0.5);
            const wx = sat((nx - COS_SIDE) / (1 - COS_SIDE)) * outlineBand;
            const wy = sat((-nx - COS_SIDE) / (1 - COS_SIDE)) * outlineBand;
            const shade = (wx / (1 + 0.4 * (1 - wx)) + wy / (1 + 0.4 * (1 - wy))) * (dark ? 0.6 : 0.48);
            const alpha = highlight + shade * (1 - highlight);
            if (alpha <= 0.002) continue;
            if (tint) {
              const base = highlight / Math.max(alpha, 1e-5);
              data[o] = Math.round(255 * Math.min(1, base * (0.45 + 0.55 * tint[0])));
              data[o + 1] = Math.round(255 * Math.min(1, base * (0.45 + 0.55 * tint[1])));
              data[o + 2] = Math.round(255 * Math.min(1, base * (0.45 + 0.55 * tint[2])));
              data[o + 3] = Math.round(255 * alpha);
            } else {
              const light = ((dark ? 0.82 : 1) * highlight) / Math.max(alpha, 1e-5);
              data[o] = data[o + 1] = data[o + 2] = Math.round(255 * Math.min(1, light));
              data[o + 3] = Math.round(255 * alpha);
            }
          }
        }
      }
      (isField ? fctx : octx).putImageData(img, 0, 0);
    }
    return {
      field: fieldCanvas.toDataURL("image/png"),
      overlay: overlayCanvas.toDataURL("image/png"),
    };
  } catch {
    return { field: null, overlay: null };
  }
}

// --------------------------------------------------------------------------
// SVG Shared Filter Host
// --------------------------------------------------------------------------

let defsHost = null;
const filterRefs = new Map();

function getDefsHost() {
  if (defsHost && defsHost.isConnected) return defsHost;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "fixed";
  svg.style.width = "0";
  svg.style.height = "0";
  svg.style.overflow = "hidden";
  svg.style.pointerEvents = "none";
  svg.style.zIndex = "-9999";
  document.body.appendChild(svg);
  defsHost = svg;
  return svg;
}

function acquireFilter(id, markup) {
  const existing = filterRefs.get(id);
  if (existing) {
    existing.count++;
    return;
  }
  const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.innerHTML = markup;
  getDefsHost().appendChild(filter);
  filterRefs.set(id, { el: filter, count: 1 });
}

function releaseFilter(id) {
  const entry = filterRefs.get(id);
  if (!entry) return;
  if (--entry.count <= 0) {
    entry.el.remove();
    filterRefs.delete(id);
  }
}

function createFilterMarkup(w, h, field, refraction = 18) {
  return [
    `<feImage href="${field}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="field"/>`,
    `<feDisplacementMap in="SourceGraphic" in2="field" scale="${refraction * 2}" xChannelSelector="R" yChannelSelector="G" result="refracted"/>`,
    `<feComponentTransfer in="refracted" result="toned">`,
    `  <feFuncR type="linear" slope="1.08" intercept="0.04"/>`,
    `  <feFuncG type="linear" slope="1.06" intercept="0.03"/>`,
    `  <feFuncB type="linear" slope="1.04" intercept="0.02"/>`,
    `</feComponentTransfer>`,
    `<feComposite in="toned" in2="field" operator="in"/>`,
  ].join("");
}

// --------------------------------------------------------------------------
// Spring Physics for Proximity & Compression
// --------------------------------------------------------------------------

class Spring {
  constructor(value, { duration = 0.35, bounce = 0.2 } = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.configure(duration, bounce);
  }

  configure(duration, bounce) {
    const omega = (2 * Math.PI) / duration;
    this.stiffness = omega * omega;
    this.damping =
      bounce >= 0
        ? (4 * Math.PI * (1 - bounce)) / duration
        : (4 * Math.PI) / (duration * (1 + bounce));
  }

  get settled() {
    return Math.abs(this.value - this.target) < 0.005 && Math.abs(this.velocity) < 0.005;
  }

  step(dt) {
    if (this.settled || !(dt > 0)) {
      this.value = this.target;
      this.velocity = 0;
      return this;
    }
    const omega = Math.sqrt(this.stiffness);
    const zeta = this.damping / (2 * omega);
    const x0 = this.value - this.target;
    const v0 = this.velocity;
    let x, v;
    if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * omega * dt);
      const a = x0;
      const b = (v0 + zeta * omega * x0) / wd;
      const cos = Math.cos(wd * dt);
      const sin = Math.sin(wd * dt);
      x = decay * (a * cos + b * sin);
      v = decay * ((b * wd - zeta * omega * a) * cos - (a * wd + zeta * omega * b) * sin);
    } else {
      const decay = Math.exp(-omega * dt);
      const b = v0 + omega * x0;
      x = decay * (x0 + b * dt);
      v = decay * (b - omega * (x0 + b * dt));
    }
    this.value = this.target + x;
    this.velocity = v;
    return this;
  }
}

// --------------------------------------------------------------------------
// Liquid Glass Button Setup
// --------------------------------------------------------------------------

const isChromium =
  typeof navigator !== "undefined" &&
  /Chrome|Chromium|Edg|SamsungBrowser/i.test(navigator.userAgent) &&
  !/Firefox/i.test(navigator.userAgent);

/**
 * Attaches pure liquid glass refractive surface, specular highlight, pointer glow,
 * and magnetic proximity cursor attraction to any button or link element.
 * Guarantees NO solid background color: pure liquid refraction.
 *
 * @param {HTMLElement} btn - The button or anchor element
 * @param {Object} options
 * @param {number} [options.refraction=20] - Rim refraction pull
 * @param {number} [options.proximityRadius=110] - Radius around button where magnetic pull activates
 * @param {number} [options.maxOffset=12] - Max px translation toward cursor (prevents overflow)
 * @param {string} [options.appearance="dark"] - "light" or "dark" calibration
 * @param {boolean} [options.solidEmber=false] - Whether button has ember rim warmth
 */
export function attachLiquidGlassButton(btn, options = {}) {
  if (!btn || btn.dataset.liquidGlassActive) return;
  btn.dataset.liquidGlassActive = "true";

  const isEmber =
    options.solidEmber ??
    (btn.classList.contains("hm-btn--solid") ||
      btn.classList.contains("fla-btn--accent") ||
      btn.classList.contains("button-primary") ||
      btn.classList.contains("apple-action-btn"));

  const {
    refraction = isEmber ? 18 : 22,
    proximityRadius = 110,
    maxOffset = 12,
    appearance = "dark",
    solidEmber = isEmber,
  } = options;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Enforce zero background color on the button element itself
  btn.classList.add("liquid-glass-btn");
  if (solidEmber) btn.classList.add("liquid-glass-btn--ember");
  btn.style.setProperty("background", "transparent", "important");
  btn.style.setProperty("background-color", "transparent", "important");
  btn.style.setProperty("background-image", "none", "important");

  // Create internal visual layers
  const lens = document.createElement("span");
  lens.className = "liquid-glass-lens";
  lens.setAttribute("aria-hidden", "true");
  lens.style.setProperty("background", "transparent", "important");
  lens.style.setProperty("background-color", "transparent", "important");

  const overlay = document.createElement("span");
  overlay.className = "liquid-glass-overlay";
  overlay.setAttribute("aria-hidden", "true");

  const glow = document.createElement("span");
  glow.className = "liquid-glass-glow";
  glow.setAttribute("aria-hidden", "true");

  btn.prepend(lens, overlay, glow);

  // Springs for translation and press feel
  const springX = new Spring(0, { duration: 0.28, bounce: 0.25 });
  const springY = new Spring(0, { duration: 0.28, bounce: 0.25 });
  const springScale = new Spring(1, { duration: 0.24, bounce: 0.1 });
  const springGlow = new Spring(0, { duration: 0.35, bounce: 0 });

  let filterId = null;
  let activeRaf = 0;
  let isHovered = false;
  let isPressed = false;
  let glowX = 0;
  let glowY = 0;
  let prevTime = 0;

  // Cached layout rect to minimize getBoundingClientRect calls
  let cachedRect = null;
  let rectTime = 0;

  function getRect() {
    const now = performance.now();
    if (!cachedRect || now - rectTime > 500) {
      cachedRect = btn.getBoundingClientRect();
      rectTime = now;
    }
    return cachedRect;
  }

  function invalidateRect() {
    cachedRect = null;
  }

  function updateSurface() {
    invalidateRect();
    const w = Math.round(btn.offsetWidth);
    const h = Math.round(btn.offsetHeight);
    if (w < 4 || h < 4) return;

    // Determine shape radius from computed CSS border-radius
    const cs = window.getComputedStyle(btn);
    const parsedRadius = parseFloat(cs.borderTopLeftRadius);
    const radius = Number.isFinite(parsedRadius) && parsedRadius > 0
      ? Math.min(parsedRadius, Math.round(h / 2), Math.round(w / 2))
      : Math.min(Math.round(h / 2), Math.round(w / 2));

    const bezel = Math.min(24, Math.round(h / 2));
    const tint = solidEmber ? [1, 0.72, 0.42] : undefined;

    const outline = squircleOutline(w, h, radius);
    lens.style.clipPath = outline.polygon;

    const { field, overlay: overlayURL } = renderCanvases(w, h, radius, bezel, appearance === "dark", tint);

    if (overlayURL) {
      overlay.style.backgroundImage = `url(${overlayURL})`;
      overlay.style.backgroundSize = "100% 100%";
    }

    if (isChromium && field) {
      const nextFilterId = `lg-${w}x${h}-${refraction}-${solidEmber ? "e" : "c"}`;
      if (filterId !== nextFilterId) {
        if (filterId) releaseFilter(filterId);
        filterId = nextFilterId;
        acquireFilter(filterId, createFilterMarkup(w, h, field, refraction));
      }
      lens.style.backdropFilter = `url(#${filterId}) blur(0.5px)`;
      lens.style.webkitBackdropFilter = `url(#${filterId}) blur(0.5px)`;
    } else {
      lens.style.backdropFilter = "blur(12px) saturate(1.4) brightness(1.08)";
      lens.style.webkitBackdropFilter = "blur(12px) saturate(1.4) brightness(1.08)";
    }
  }

  // Animation step loop
  function loop(now) {
    const dt = prevTime ? Math.min(0.05, (now - prevTime) / 1000) : 1 / 60;
    prevTime = now;

    springX.step(dt);
    springY.step(dt);
    springScale.step(dt);
    springGlow.step(dt);

    const x = springX.value;
    const y = springY.value;
    const s = springScale.value;

    if (!reduceMotion) {
      btn.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(3)})`;
    }

    btn.style.setProperty("--lg-glow-val", springGlow.value.toFixed(3));
    btn.style.setProperty("--lg-glow-x", `${glowX.toFixed(1)}px`);
    btn.style.setProperty("--lg-glow-y", `${glowY.toFixed(1)}px`);

    const shouldContinue =
      !springX.settled ||
      !springY.settled ||
      !springScale.settled ||
      !springGlow.settled ||
      isHovered ||
      isPressed;

    if (shouldContinue) {
      activeRaf = requestAnimationFrame(loop);
    } else {
      activeRaf = 0;
      prevTime = 0;
    }
  }

  function wake() {
    if (!activeRaf) {
      prevTime = performance.now();
      activeRaf = requestAnimationFrame(loop);
    }
  }

  // Proximity and Pointer tracking
  function onPointerMove(e) {
    if (reduceMotion) return;

    // Viewport visibility quick cull
    const rect = getRect();
    if (rect.bottom < -proximityRadius || rect.top > window.innerHeight + proximityRadius) {
      return;
    }

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);

    // Update glow coordinates inside the button bounds
    glowX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    glowY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

    // Cursor proximity effect: attract button toward cursor when close, capped to maxOffset
    if (dist < proximityRadius) {
      const factor = Math.pow(1 - dist / proximityRadius, 1.35);
      springX.target = (dx / (dist || 1)) * maxOffset * factor;
      springY.target = (dy / (dist || 1)) * maxOffset * factor;
      springGlow.target = Math.max(0.35, factor);
      wake();
    } else {
      if (springX.target !== 0 || springY.target !== 0 || springGlow.target !== 0) {
        springX.target = 0;
        springY.target = 0;
        springGlow.target = 0;
        wake();
      }
    }
  }

  function onMouseEnter(e) {
    isHovered = true;
    springScale.target = 1.02;
    springGlow.target = 1;
    onPointerMove(e);
    wake();
  }

  function onMouseLeave() {
    isHovered = false;
    springScale.target = isPressed ? 0.96 : 1;
    springGlow.target = 0;
    wake();
  }

  function onPointerDown() {
    isPressed = true;
    springScale.target = 0.95;
    springGlow.target = 1;
    wake();
  }

  function onPointerUp() {
    isPressed = false;
    springScale.target = isHovered ? 1.02 : 1;
    wake();
  }

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("scroll", invalidateRect, { passive: true });
  window.addEventListener("resize", invalidateRect, { passive: true });
  btn.addEventListener("mouseenter", onMouseEnter);
  btn.addEventListener("mouseleave", onMouseLeave);
  btn.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);

  const resizeObserver = new ResizeObserver(() => {
    updateSurface();
  });
  resizeObserver.observe(btn);
  updateSurface();

  return function destroy() {
    if (activeRaf) cancelAnimationFrame(activeRaf);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("scroll", invalidateRect);
    window.removeEventListener("resize", invalidateRect);
    btn.removeEventListener("mouseenter", onMouseEnter);
    btn.removeEventListener("mouseleave", onMouseLeave);
    btn.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    resizeObserver.disconnect();
    if (filterId) releaseFilter(filterId);
    lens.remove();
    overlay.remove();
    glow.remove();
    delete btn.dataset.liquidGlassActive;
  };
}

// --------------------------------------------------------------------------
// Scoped Selectors (Navbar "Book a Table" & Hero Section Buttons Only)
// --------------------------------------------------------------------------

export const LIQUID_GLASS_SELECTORS = [
  // 1. The "Book a Table" button in the navbar
  ".site-header .header-cta",
  ".header-cta",

  // 2. Buttons in the home hero section ("Reserve a table", "See the menu")
  ".hm-hero .hm-btn",
  ".hm-hero-actions .hm-btn",
  ".home-hero .hm-btn",

  // 3. Buttons in any other hero sections across the site
  ".fla-hero-actions .fla-btn",
  ".fla-hero-actions a",
  ".ct-hero-actions .ct-pill",
  ".ct-hero-actions a",
  ".page-hero a.button",
  ".page-hero button",
  ".page-hero .button",
  "[class*='hero-actions'] a",
  "[class*='hero-actions'] button",
  "section[class*='hero'] button",
  "section[class*='hero'] a.button",
  "section[class*='hero'] a.btn",
  "[class*='hero'] .hm-btn",
  "[class*='hero'] .fla-btn",
  "[class*='hero'] .ct-pill",
].join(", ");

let globalObserver = null;
const globalCleanups = new Map();

/**
 * Initializes liquid glass EXCLUSIVELY on:
 * - The "Book a Table" button in the navbar
 * - Any buttons on hero sections across the site
 *
 * All other buttons remain standard non-glassy components.
 *
 * @param {string} [selector=LIQUID_GLASS_SELECTORS]
 * @returns {() => void} Teardown function
 */
export function initLiquidGlassButtons(selector = LIQUID_GLASS_SELECTORS) {
  // Clean up any non-hero, non-navbar buttons that were previously activated
  document.querySelectorAll(".liquid-glass-btn").forEach((el) => {
    if (!el.matches(selector)) {
      const cleanup = globalCleanups.get(el);
      if (cleanup) {
        cleanup();
        globalCleanups.delete(el);
      } else {
        delete el.dataset.liquidGlassActive;
        el.classList.remove("liquid-glass-btn", "liquid-glass-btn--ember");
        el.style.removeProperty("background");
        el.style.removeProperty("background-color");
        el.style.removeProperty("background-image");
        el.style.removeProperty("transform");
        el.style.removeProperty("--lg-glow-val");
        el.style.removeProperty("--lg-glow-x");
        el.style.removeProperty("--lg-glow-y");
        el.querySelectorAll(".liquid-glass-lens, .liquid-glass-overlay, .liquid-glass-glow").forEach((n) => n.remove());
      }
    }
  });

  function processButton(el) {
    if (!el || el.dataset.liquidGlassActive || !el.isConnected) return;
    if (!el.matches(selector)) return;

    // Check if element is currently rendered with dimensions
    if (el.offsetWidth === 0 && el.offsetHeight === 0) {
      requestAnimationFrame(() => {
        if (el.isConnected && (el.offsetWidth > 0 || el.offsetHeight > 0)) {
          processButton(el);
        }
      });
      return;
    }

    const isEmber =
      el.classList.contains("hm-btn--solid") ||
      el.classList.contains("fla-btn--accent") ||
      el.classList.contains("ct-pill--solid") ||
      el.classList.contains("button-primary");

    const cleanup = attachLiquidGlassButton(el, {
      refraction: isEmber ? 18 : 22,
      proximityRadius: Math.min(130, Math.max(90, Math.max(el.offsetWidth, el.offsetHeight) * 1.5)),
      maxOffset: 12, // Subtle spring translation that never clips or overflows
      appearance: "dark",
      solidEmber: isEmber,
    });

    if (cleanup) globalCleanups.set(el, cleanup);
  }

  function scan() {
    const elements = document.querySelectorAll(selector);
    elements.forEach(processButton);
  }

  // Initial scan
  scan();

  // Watch for any dynamically rendered hero buttons (routing, transitions)
  if (!globalObserver && typeof MutationObserver !== "undefined") {
    globalObserver = new MutationObserver((mutations) => {
      let needsScan = false;
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          needsScan = true;
          break;
        }
      }
      if (needsScan) {
        requestAnimationFrame(scan);
      }
    });

    globalObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  return () => {
    globalCleanups.forEach((destroy) => destroy());
    globalCleanups.clear();
    if (globalObserver) {
      globalObserver.disconnect();
      globalObserver = null;
    }
  };
}
