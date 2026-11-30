/* ===========================================================================
   Metro Map Gallery — vanilla JS port of the React `metro-map-gallery.tsx`
   ---------------------------------------------------------------------------
   The React original lives in `components/ui/metro-map-gallery.tsx`; this site
   renders pages as HTML strings with vanilla JS + Web Animations, so the whole
   component is re-implemented here 1:1 — geometry, label layout algorithm,
   trains, bubbles, cards, dialog, keyboard, touch and reduced motion.

   Every function below mirrors its React counterpart (`buildRoute`,
   `buildGeometry`, `place`, `labelSpots`, `profile`, `advance`, …) and the DOM
   is updated with the same rules React used to re-render with.

   Flavour: Flavoro Hearth, 742 Emberwood Lane. Three walking corridors are
   drawn as transit lines; each terminates at one of the house doors.
   =========================================================================== */

const VIEW = { landscape: { w: 1200, h: 560 }, portrait: { w: 560, h: 900 } }
const PORTRAIT_BELOW = 480
const MAX_LINES = 5
const CORNER = 42
const CLEAR_OF_CROSSING = 48
const CLEAR_OF_STATION = 64
const MIN_STATION_GAP = 72
const START_DELAY = 1200
const BUBBLE_MS = 900
const CARD_W = 176
const FIRST_STOP = [3, 1, 2, 2, 1]
const FIRST_ARRIVAL = [0.6, 2.4, 4.2, 6, 7.8]
const DEFAULT_LABELS = { close: 'Close', previous: 'Previous', next: 'Next', line: 'Line', station: 'Station' }

/* ---------------------------------------------------------------------------
   Content — Flavoro's neighbourhood drawn as three walking lines.
   --------------------------------------------------------------------------- */

const METRO_LINES = [
  { name: 'Civic Avenue', tone: 1 },
  { name: 'Symphony Corridor', tone: 2 },
  { name: 'Garden Promenade', tone: 3 },
]

const METRO_STATIONS = [
  {
    id: 'civic-center-plaza',
    line: 0,
    order: 0,
    title: 'Civic Center Plaza',
    label: 'Civic landmark',
    date: '12 min walk',
    description: 'Start under the dome of City Hall. Grove Street runs west through the civic quarter and slides you into Hayes Valley in about twelve minutes.',
    image: '/images/market-fish.jpg',
  },
  {
    id: 'asian-art-museum',
    line: 0,
    order: 1,
    title: 'Asian Art Museum',
    label: 'Museum quarter',
    date: '9 min walk',
    description: 'Pass the museum on Larkin Street and keep west as the neighbourhood softens from marble into leafy residential blocks.',
    image: '/images/breakfast.jpg',
  },
  {
    id: 'hayes-valley-playground',
    line: 0,
    order: 2,
    title: 'Hayes Valley Playground',
    label: 'Neighbourhood green',
    date: '5 min walk',
    description: 'Cross the playground lawns where the city quiets down. Our corner of Hayes Valley begins at this block.',
    image: '/images/chef-team.jpg',
  },
  {
    id: 'flavoro-main-door',
    line: 0,
    order: 3,
    title: 'The Main Door',
    label: 'Flavoro Hearth',
    date: '742 Emberwood Lane',
    description: '742 Emberwood Lane, at Franklin & Fell. Push the brass handle — the hearth is straight ahead, burning live oak at 700 degrees.',
    image: '/images/restaurant-interior.jpg',
  },
  {
    id: 'davies-symphony-hall',
    line: 1,
    order: 0,
    title: 'Davies Symphony Hall',
    label: 'Performing arts',
    date: '10 min walk',
    description: 'Begin at the symphony on Van Ness. Follow Grove Street west and the concert hall gives way to wine bars and boutiques.',
    image: '/images/cocktails.jpg',
  },
  {
    id: 'sfjazz-center',
    line: 1,
    order: 1,
    title: 'SFJAZZ Center',
    label: 'Music quarter',
    date: '7 min walk',
    description: 'Turn down Franklin past SFJAZZ. If a set is on, the street hums — two more blocks and you are at our door.',
    image: '/images/private-dining.jpg',
  },
  {
    id: 'patricias-green',
    line: 1,
    order: 2,
    title: "Patricia's Green",
    label: 'Central plaza',
    date: '4 min walk',
    description: 'Cut through Patricia’s Green, the neighbourhood’s living room. Artisan shops line both sides of the park.',
    image: '/images/chef-portrait.jpg',
  },
  {
    id: 'flavoro-franklin-door',
    line: 1,
    order: 3,
    title: 'The Franklin Door',
    label: 'Flavoro Hearth',
    date: 'Franklin Street side',
    description: 'Our second entrance on Franklin Street, beside the porte-cochère. The maître d’ will walk you to the salon.',
    image: '/images/editorial/dining-room.jpg',
  },
  {
    id: 'octavia-boulevard',
    line: 2,
    order: 0,
    title: 'Octavia Boulevard',
    label: 'Boulevard stroll',
    date: '8 min walk',
    description: 'Start where the old freeway once stood. The tree-lined boulevard is the gentlest way into the neighbourhood.',
    image: '/images/garden-salad.jpg',
  },
  {
    id: 'blue-bottle-kiosk',
    line: 2,
    order: 1,
    title: 'Blue Bottle Kiosk',
    label: 'Coffee landmark',
    date: '5 min walk',
    description: 'The little kiosk on Linden Street that sparked a coffee revolution. Grab a cup for the last stretch.',
    image: '/images/hero-pasta.jpg',
  },
  {
    id: 'hayes-street-boutiques',
    line: 2,
    order: 2,
    title: 'Hayes Street Boutiques',
    label: 'Boutique row',
    date: '2 min walk',
    description: 'Stroll past independent boutiques, wine shops and galleries — Hayes Valley at its most charming.',
    image: '/images/dessert.jpg',
  },
  {
    id: 'flavoro-garden-door',
    line: 2,
    order: 3,
    title: 'The Garden Door',
    label: 'Flavoro Hearth',
    date: 'Terrace entrance',
    description: 'The lantern-lit entrance to the Garden Terrace. In summer the doors stand open and the smell of oak smoke leads you in.',
    image: '/images/editorial/hearth-coals.jpg',
  },
]

/* ---------------------------------------------------------------------------
   Geometry helpers — exact ports of the React module.
   --------------------------------------------------------------------------- */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function round(value) {
  return Math.round(value * 10) / 10
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function toPoints(flat) {
  const points = []
  for (let i = 0; i + 1 < flat.length; i += 2) points.push({ x: flat[i], y: flat[i + 1] })
  return points
}

// A polyline with every corner replaced by a circular arc, kept as pieces so
// that positions along it can be computed exactly (stations and trains share
// the same function).
function buildRoute(points, radius) {
  const pieces = []
  const first = points[0] ?? { x: 0, y: 0 }
  let cursor = first
  let d = `M${round(first.x)} ${round(first.y)}`
  const line = (to) => {
    const len = distance(cursor, to)
    if (len > 0.01) {
      pieces.push({ a: cursor, b: to, len, arc: null })
      d += ` L${round(to.x)} ${round(to.y)}`
    }
    cursor = to
  }
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    const next = points[i + 1]
    const prev = points[i - 1]
    if (!next) {
      line(p)
      break
    }
    const lenIn = distance(prev, p)
    const lenOut = distance(p, next)
    const u = { x: (p.x - prev.x) / lenIn, y: (p.y - prev.y) / lenIn }
    const v = { x: (next.x - p.x) / lenOut, y: (next.y - p.y) / lenOut }
    const turn = Math.acos(clamp(u.x * v.x + u.y * v.y, -1, 1))
    if (turn < 0.001) {
      line(p)
      continue
    }
    const tanHalf = Math.tan(turn / 2)
    const cut = Math.min(radius * tanHalf, lenIn / 2, lenOut / 2)
    const r = cut / tanHalf
    const s = { x: p.x - u.x * cut, y: p.y - u.y * cut }
    const e = { x: p.x + v.x * cut, y: p.y + v.y * cut }
    line(s)
    const side = u.x * v.y - u.y * v.x > 0 ? 1 : -1
    const c = { x: s.x - u.y * side * r, y: s.y + u.x * side * r }
    pieces.push({ a: s, b: e, len: r * turn, arc: { c, r, a0: Math.atan2(s.y - c.y, s.x - c.x), da: side * turn } })
    d += ` A${round(r)} ${round(r)} 0 0 ${side > 0 ? 1 : 0} ${round(e.x)} ${round(e.y)}`
    cursor = e
  }
  return { points, pieces, length: pieces.reduce((sum, piece) => sum + piece.len, 0), d }
}

function pointAt(route, at) {
  let left = clamp(at, 0, route.length)
  const last = route.pieces[route.pieces.length - 1]
  for (const piece of route.pieces) {
    if (left <= piece.len || piece === last) {
      const k = piece.len ? clamp(left / piece.len, 0, 1) : 0
      if (piece.arc) {
        const { c, r, a0, da } = piece.arc
        const angle = a0 + da * k
        return { x: c.x + r * Math.cos(angle), y: c.y + r * Math.sin(angle), angle: angle + (Math.sign(da) * Math.PI) / 2 }
      }
      return {
        x: piece.a.x + (piece.b.x - piece.a.x) * k,
        y: piece.a.y + (piece.b.y - piece.a.y) * k,
        angle: Math.atan2(piece.b.y - piece.a.y, piece.b.x - piece.a.x),
      }
    }
    left -= piece.len
  }
  return { x: 0, y: 0, angle: 0 }
}

function along(route, target) {
  let best = 0
  let bestDist = Infinity
  for (let at = 0; at <= route.length; at += 3) {
    const d = distance(pointAt(route, at), target)
    if (d < bestDist) {
      bestDist = d
      best = at
    }
  }
  return best
}

function intersect(a, b, c, d) {
  const rx = b.x - a.x
  const ry = b.y - a.y
  const sx = d.x - c.x
  const sy = d.y - c.y
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return { x: a.x + rx * t, y: a.y + ry * t }
}

function segmentDistance(p, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = dx * dx + dy * dy
  const t = len ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1) : 0
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t))
}

function snap(x, y) {
  const angle = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4)
  return { x: Math.round(Math.cos(angle) * 1000) / 1000, y: Math.round(Math.sin(angle) * 1000) / 1000 }
}

// Octilinear waypoint templates, one set per line count. Every segment runs at
// 0°, 45° or 90°, and the lines cross each other at least once.
const LANDSCAPE = [
  [[90, 380, 470, 380, 670, 180, 1110, 180]],
  [
    [90, 150, 480, 150, 740, 410, 1110, 410],
    [90, 410, 420, 410, 680, 150, 1110, 150],
  ],
  [
    [90, 330, 400, 330, 530, 200, 1110, 200],
    [90, 110, 590, 110, 860, 380, 1110, 380],
    [90, 450, 560, 450, 890, 120, 1110, 120],
  ],
  [
    [90, 330, 400, 330, 530, 200, 1110, 200],
    [90, 110, 590, 110, 860, 380, 1110, 380],
    [90, 450, 560, 450, 890, 120, 1110, 120],
    [330, 60, 330, 160, 230, 260, 230, 500],
  ],
  [
    [90, 330, 400, 330, 530, 200, 1110, 200],
    [90, 110, 590, 110, 860, 380, 1110, 380],
    [90, 450, 560, 450, 890, 120, 1110, 120],
    [330, 60, 330, 160, 230, 260, 230, 500],
    [700, 500, 960, 500, 1040, 420, 1040, 60],
  ],
]

const PORTRAIT = [
  [[200, 80, 200, 400, 380, 580, 380, 830]],
  [
    [150, 80, 150, 330, 410, 590, 410, 830],
    [410, 80, 410, 280, 150, 540, 150, 830],
  ],
  [
    [250, 80, 250, 270, 330, 350, 330, 830],
    [470, 80, 470, 420, 110, 780, 110, 840],
    [90, 80, 90, 430, 480, 820, 480, 850],
  ],
  [
    [250, 80, 250, 270, 330, 350, 330, 830],
    [470, 80, 470, 420, 110, 780, 110, 840],
    [90, 80, 90, 430, 480, 820, 480, 850],
    [70, 260, 160, 260, 280, 140, 490, 140],
  ],
  [
    [250, 80, 250, 270, 330, 350, 330, 830],
    [470, 80, 470, 420, 110, 780, 110, 840],
    [90, 80, 90, 430, 480, 820, 480, 850],
    [70, 260, 160, 260, 280, 140, 490, 140],
    [70, 760, 200, 760, 260, 700, 490, 700],
  ],
]

function buildGeometry(orientation, groups, lines) {
  const view = VIEW[orientation]
  const set = (orientation === 'portrait' ? PORTRAIT : LANDSCAPE)[Math.max(0, groups.length - 1)] ?? []
  const routes = groups.map((_, n) => buildRoute(toPoints(set[n] ?? []), CORNER))
  const polylines = routes.map((route) => route.points)
  const crossings = []
  const crossingsOn = routes.map(() => [])
  for (let i = 0; i < polylines.length; i++) {
    for (let j = i + 1; j < polylines.length; j++) {
      const pa = polylines[i]
      const pb = polylines[j]
      for (let a = 0; a + 1 < pa.length; a++) {
        for (let b = 0; b + 1 < pb.length; b++) {
          const hit = intersect(pa[a], pa[a + 1], pb[b], pb[b + 1])
          if (!hit) continue
          crossings.push(hit)
          crossingsOn[i].push(along(routes[i], hit))
          crossingsOn[j].push(along(routes[j], hit))
        }
      }
    }
  }
  const placed = []
  const byId = {}
  const lineGeos = groups.map((stations, n) => {
    const route = routes[n]
    const count = stations.length
    const length = route.length
    const spacing = count > 1 ? length / (count - 1) : length
    const ok = (at, previous) => {
      const p = pointAt(route, at)
      return (
        crossingsOn[n].every((c) => Math.abs(c - at) >= CLEAR_OF_CROSSING) &&
        placed.every((other) => distance(other, p) >= CLEAR_OF_STATION) &&
        (previous === undefined || at - previous >= Math.min(MIN_STATION_GAP, spacing * 0.6))
      )
    }
    const distances = []
    for (let k = 0; k < count; k++) {
      const base = count === 1 ? length / 2 : (length * k) / (count - 1)
      let at = base
      const previous = distances[k - 1]
      if (k > 0 && k < count - 1 && !ok(base, previous)) {
        for (let step = 6; step <= spacing * 0.42; step += 6) {
          if (ok(base + step, previous)) { at = base + step; break }
          if (ok(base - step, previous)) { at = base - step; break }
        }
      }
      distances.push(at)
    }
    const start = pointAt(route, 0)
    const end = pointAt(route, length)
    const outStart = snap(-Math.cos(start.angle), -Math.sin(start.angle))
    const outEnd = snap(Math.cos(end.angle), Math.sin(end.angle))
    const geos = stations.map((station, k) => {
      const at = distances[k] ?? 0
      const p = pointAt(route, at)
      placed.push(p)
      const normal = snap(-Math.sin(p.angle), Math.cos(p.angle))
      const terminus = count > 1 && (k === 0 || k === count - 1)
      const outward = k === 0 ? outStart : outEnd
      const out = terminus && Math.abs(outward.y) > 0.7 ? outward : null
      return {
        station, id: station.id, line: n, index: k, count, distance: at,
        t: length ? at / length : 0, x: p.x, y: p.y, nx: normal.x, ny: normal.y,
        side: k % 2 === 0 ? 1 : -1, terminus, out,
      }
    })
    // A numbered roundel marks every end that runs out sideways; vertical ends
    // carry the number in the label chip instead.
    const roundels = [
      { x: start.x + outStart.x * 40, y: start.y + outStart.y * 40, vertical: Math.abs(outStart.y) > 0.7 },
      { x: end.x + outEnd.x * 40, y: end.y + outEnd.y * 40, vertical: Math.abs(outEnd.y) > 0.7 },
    ].filter((r) => !r.vertical).map(({ x, y }) => ({ x, y }))
    const tone = clamp((lines[n]?.tone ?? ((n % 5) + 1)) - 1, 0, 4)
    return { index: n, tone, name: lines[n]?.name ?? `${n + 1}`, route, stations: geos, roundels }
  })
  // Labels alternate sides; a label that would sit on another line moves to the
  // clearer side.
  for (const line of lineGeos) {
    for (const st of line.stations) {
      const clearance = (side) => {
        const probe = { x: st.x + st.nx * side * 34, y: st.y + st.ny * side * 34 }
        let min = Infinity
        for (const other of lineGeos) {
          if (other === line) continue
          const pts = other.route.points
          for (let i = 0; i + 1 < pts.length; i++) min = Math.min(min, segmentDistance(probe, pts[i], pts[i + 1]))
        }
        const edge = Math.min(probe.x, view.w - probe.x, probe.y, view.h - probe.y)
        return Math.min(min, edge + 20)
      }
      const mine = clearance(st.side)
      if (mine < 30 && clearance(-st.side) > mine) st.side = -st.side
      byId[st.id] = st
    }
  }
  return { orientation, w: view.w, h: view.h, lines: lineGeos, crossings, byId }
}

/* ---------------------------------------------------------------------------
   Train physics — exact ports.
   --------------------------------------------------------------------------- */

function profile(length, speed, accel) {
  const tAcc = speed / accel
  const dAcc = 0.5 * accel * tAcc * tAcc
  if (length >= 2 * dAcc) return { total: 2 * tAcc + (length - 2 * dAcc) / speed, tAcc, dAcc, peak: speed }
  const peak = Math.sqrt(accel * length)
  return { total: (2 * peak) / accel, tAcc: peak / accel, dAcc: length / 2, peak }
}

function travelled(length, speed, accel, time) {
  const p = profile(length, speed, accel)
  if (time <= 0) return 0
  if (time >= p.total) return length
  if (time < p.tAcc) return 0.5 * accel * time * time
  if (time > p.total - p.tAcc) {
    const r = p.total - time
    return length - 0.5 * accel * r * r
  }
  return p.dAcc + p.peak * (time - p.tAcc)
}

function accelFor(speed) {
  return Math.max(40, speed * 1.4)
}

function firstTrain(n, stops, speed, still) {
  const count = stops.length
  if (count === 0) return null
  if (count === 1) return { at: 0, to: 0, dir: 1, moving: false, clock: 0, pos: stops[0], hold: false }
  const target = clamp(FIRST_STOP[n % FIRST_STOP.length], 1, count - 1)
  if (still || speed <= 0) return { at: target, to: target, dir: 1, moving: false, clock: 0, pos: stops[target], hold: false }
  const from = stops[target - 1]
  const length = stops[target] - from
  const accel = accelFor(speed)
  const clock = Math.max(0, profile(length, speed, accel).total - (FIRST_ARRIVAL[n % FIRST_ARRIVAL.length] ?? 1))
  return { at: target - 1, to: target, dir: 1, moving: true, clock, pos: from + travelled(length, speed, accel, clock), hold: false }
}

function advance(train, stops, dt, speed, dwell, onArrive) {
  if (train.hold || stops.length < 2) return
  const accel = accelFor(speed)
  train.clock += dt
  for (let guard = 0; guard < 4; guard++) {
    if (!train.moving) {
      if (train.clock < dwell) return
      train.clock -= dwell
      let next = train.at + train.dir
      if (next < 0 || next >= stops.length) {
        train.dir = -train.dir
        next = train.at + train.dir
      }
      train.to = next
      train.moving = true
    }
    const from = stops[train.at]
    const to = stops[train.to]
    const length = Math.abs(to - from)
    const total = profile(length, speed, accel).total
    if (train.clock < total) {
      train.pos = from + Math.sign(to - from) * travelled(length, speed, accel, train.clock)
      return
    }
    train.clock -= total
    train.at = train.to
    train.pos = to
    train.moving = false
    onArrive(train.at)
  }
}

/* ---------------------------------------------------------------------------
   Floating-box placement — exact ports.
   --------------------------------------------------------------------------- */

// Places a floating box next to an anchor: above/below/right/left, first inside
// the map, then anywhere inside the section, so nothing is clipped.
function place(anchor, w, h, gap, boxes, vertical, horizontal, avoid = []) {
  const sides = [vertical, vertical === 'above' ? 'below' : 'above', horizontal, horizontal === 'right' ? 'left' : 'right']
  for (const box of boxes) {
    let best = null
    let bestCover = Infinity
    for (const side of sides) {
      let spot = null
      if (side === 'above' || side === 'below') {
        const x = clamp(anchor.x - w / 2, box.l, box.r - w)
        const y = side === 'above' ? anchor.y - gap - h : anchor.y + gap
        if (y >= box.t && y + h <= box.b && box.r - box.l >= w) spot = { x, y, side }
      } else {
        const y = clamp(anchor.y - h / 2, box.t, box.b - h)
        const x = side === 'right' ? anchor.x + gap : anchor.x - gap - w
        if (x >= box.l && x + w <= box.r && box.b - box.t >= h) spot = { x, y, side }
      }
      if (!spot) continue
      const cover = polylineCover(avoid, { l: spot.x - 4, t: spot.y - 4, r: spot.x + w + 4, b: spot.y + h + 4 })
      if (cover < bestCover - 8) {
        best = spot
        bestCover = cover
      }
    }
    if (best) return best
  }
  const outer = boxes[boxes.length - 1] ?? { l: 0, t: 0, r: w, b: h }
  return { x: clamp(anchor.x - w / 2, outer.l, outer.r - w), y: clamp(anchor.y - gap - h, outer.t, outer.b - h), side: 'above' }
}

function boundsFor(stage) {
  const s = stage.getBoundingClientRect()
  const root = stage.closest('[data-slot="metro-map-gallery"]')?.getBoundingClientRect() ?? s
  const loose = { l: root.left - s.left + 8, t: root.top - s.top + 8, r: root.right - s.left - 8, b: root.bottom - s.top - 8 }
  const wrap = stage.parentElement?.getBoundingClientRect() ?? s
  const tight = {
    l: Math.max(loose.l, -10),
    t: Math.max(loose.t, Math.min(-14, wrap.top - s.top)),
    r: Math.min(loose.r, s.width + 10),
    b: Math.min(loose.b, Math.max(s.height + 14, wrap.bottom - s.top)),
  }
  return [tight, loose]
}

// Length of a segment inside a box (Liang–Barsky clipping); 0 when it misses.
function segmentCover(a, b, box) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  let t0 = 0
  let t1 = 1
  const edge = (p, q) => {
    if (p === 0) return q >= 0
    const r = q / p
    if (p < 0) {
      if (r > t1) return false
      if (r > t0) t0 = r
    } else {
      if (r < t0) return false
      if (r < t1) t1 = r
    }
    return true
  }
  if (!edge(-dx, a.x - box.l) || !edge(dx, box.r - a.x) || !edge(-dy, a.y - box.t) || !edge(dy, box.b - a.y)) return 0
  return Math.max(0, t1 - t0) * Math.hypot(dx, dy)
}

function polylineCover(points, box) {
  let sum = 0
  for (let i = 0; i + 1 < points.length; i++) sum += segmentCover(points[i], points[i + 1], box)
  return sum
}

function labelSpots(st, ink) {
  const offset = 9 * ink + 8
  if (st.out) return [{ dx: st.out.x, dy: st.out.y, offset: offset + 2, chip: true }]
  return [
    { dx: st.nx * st.side, dy: st.ny * st.side, offset, chip: false },
    { dx: -st.nx * st.side, dy: -st.ny * st.side, offset, chip: false },
  ]
}

function overlaps(a, b) {
  return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b
}

function alignFor(dx, dy) {
  const ax = Math.abs(dx) < 0.3 ? -0.5 : dx > 0 ? 0 : -1
  const ay = Math.abs(dy) < 0.3 ? -0.5 : dy > 0 ? 0 : -1
  return { ax, ay }
}

/* ---------------------------------------------------------------------------
   Shared markup helpers.
   --------------------------------------------------------------------------- */

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))

// Inline stroke icons — the component needs nothing beyond these three paths.
const ICONS = {
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
}

const SVG_NS = 'http://www.w3.org/2000/svg'

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue
    node.setAttribute(key, String(value))
  }
  return node
}

/* ---------------------------------------------------------------------------
   Public API — render() returns the static shell; init() builds everything
   that depends on geometry and wires the behaviour.
   --------------------------------------------------------------------------- */

export function renderMetroMapGallery() {
  return `
  <section class="mmap" data-slot="metro-map-gallery" data-mode="landscape" data-active="" data-open="" aria-label="Walking routes to Flavoro Hearth">
    <div class="mmap-veil" aria-hidden="true"></div>
    <div class="mmap-stage-wrap" data-stage-wrap>
      <div class="mmap-stage" data-stage role="group" aria-roledescription="metro map" aria-label="Walking routes map"></div>
    </div>
    <div class="mmap-footer">
      <ul class="mmap-legend" data-legend aria-label="Lines"></ul>
      <p class="mmap-caption" data-caption aria-live="polite"></p>
    </div>
  </section>`
}

export function initMetroMapGallery(root = document, options = {}) {
  const section = root.querySelector('[data-slot="metro-map-gallery"]')
  if (!section) return () => {}

  const items = options.items ?? METRO_STATIONS
  const lines = options.lines ?? METRO_LINES
  const trainSpeed = options.trainSpeed ?? 60
  const dwell = options.dwell ?? 1100
  const autoplayOption = options.autoplay ?? true
  const interval = options.interval ?? 2600
  const caption = options.caption ?? 'Hover a station to preview it, click to open the directions. On touch, tap once to peek and twice to open.'
  const labels = { ...DEFAULT_LABELS, ...(options.labels ?? {}) }

  const stageWrap = section.querySelector('[data-stage-wrap]')
  const stage = section.querySelector('[data-stage]')
  const legendEl = section.querySelector('[data-legend]')
  const captionEl = section.querySelector('[data-caption]')

  const uid = 'mm' + Math.random().toString(36).slice(2, 8)
  captionEl.id = `${uid}-caption`
  stage.setAttribute('aria-describedby', `${uid}-caption`)

  /* ---------------------------------------------------------------- state */

  let size = { w: 0, h: 0 }
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let shown = null
  let openId = null
  let focusId = null
  let playing = autoplayOption
  let geometry = null
  let view = VIEW.landscape
  let builtOrientation = null
  let scale = 0.6
  let ink = clamp(0.62 / scale, 1, 1.7)
  let kx = 0
  let ky = 0
  let labelSize = 12.5
  let svg = null
  let trains = []
  let labelLayout = {}
  let lastRequest = undefined
  let leavingTimer = 0
  let autoplayTimer = 0
  let cardEl = null
  let coveredLabels = []
  let dialogEl = null
  let dialogClosing = false
  let prevBodyOverflow = ''
  let loopRaf = 0
  let loopHalt = null
  let loopObserver = null
  let onVisibility = null
  let destroyed = false

  const groupEls = []
  const layerEls = []
  const trainEls = []
  const pulseEls = {}
  const ringEls = {}
  const buttonRefs = {}
  const labelRefs = {}

  const swipe = { id: -1, x: 0, y: 0, moved: false }
  const press = { id: null, type: null, at: 0 }
  let hovered = null
  let viaHover = false

  const lineCount = Math.min(MAX_LINES, Math.max(lines.length, 0, ...items.map((station) => Math.floor(station.line) + 1)))
  const groups = (() => {
    const out = Array.from({ length: lineCount }, () => [])
    items.forEach((station) => {
      const n = clamp(Math.floor(station.line) || 0, 0, Math.max(0, lineCount - 1))
      const list = out[n]
      if (list) list.push({ station, key: station.order ?? list.length })
    })
    return out.map((list) => list.map((entry, i) => ({ ...entry, i })).sort((a, b) => a.key - b.key || a.i - b.i).map((entry) => entry.station))
  })()

  const orientation = () => (size.w > 0 && size.w < PORTRAIT_BELOW ? 'portrait' : 'landscape')
  const sequence = () => geometry.lines.flatMap((line) => line.stations.map((st) => st.id))
  const firstId = () => sequence()[0] ?? null
  const tabStopId = () => {
    const seq = sequence()
    if (focusId && geometry.byId[focusId]) return focusId
    if (shown && geometry.byId[shown]) return shown
    return seq[0] ?? null
  }

  /* ----------------------------------------------------------- svg build */

  function buildSvg() {
    svg = svgEl('svg', {
      'aria-hidden': 'true',
      viewBox: `0 0 ${view.w} ${view.h}`,
      preserveAspectRatio: 'xMidYMid meet',
      class: 'mmap-svg',
    })
    const defs = svgEl('defs')
    const pattern = svgEl('pattern', { id: `${uid}-grid`, width: 40, height: 40, patternUnits: 'userSpaceOnUse' })
    pattern.appendChild(svgEl('path', { d: 'M40 0H0V40', fill: 'none', stroke: 'currentColor', 'stroke-width': 1 }))
    const fade = svgEl('radialGradient', { id: `${uid}-fade` })
    fade.appendChild(svgEl('stop', { offset: '0.55', 'stop-color': 'currentColor', 'stop-opacity': 1 }))
    fade.appendChild(svgEl('stop', { offset: '1', 'stop-color': 'currentColor', 'stop-opacity': 0 }))
    const mask = svgEl('mask', { id: `${uid}-mask`, style: 'mask-type:alpha' })
    mask.appendChild(svgEl('rect', { width: view.w, height: view.h, fill: `url(#${uid}-fade)` }))
    defs.append(pattern, fade, mask)
    svg.appendChild(defs)
    const grid = svgEl('rect', { width: view.w, height: view.h, fill: `url(#${uid}-grid)`, mask: `url(#${uid}-mask)`, class: 'mmap-grid-rect' })
    svg.appendChild(grid)

    const activeGeo = shown ? geometry.byId[shown] : null
    const order = geometry.lines.map((line) => line.index).sort((a, b) => Number(a === activeGeo?.line) - Number(b === activeGeo?.line))

    for (const n of order) {
      const line = geometry.lines[n]
      const group = svgEl('g', { 'data-line-group': n, class: `mmap-line-group mmap-tone-${line.tone + 1}` })
      group.style.opacity = activeGeo && activeGeo.line !== n ? '0.3' : '1'
      group.appendChild(svgEl('path', { d: line.route.d, fill: 'none', class: 'mmap-casing', 'stroke-width': 22 * ink, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
      group.appendChild(svgEl('path', { d: line.route.d, fill: 'none', class: 'mmap-route', 'data-line-path': n, 'data-route': line.route.points.map((p) => `${p.x},${p.y}`).join(' '), stroke: 'currentColor', 'stroke-width': 14 * ink, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
      for (const p of line.roundels) {
        const roundel = svgEl('g', { transform: `translate(${round(p.x)} ${round(p.y)})` })
        roundel.appendChild(svgEl('circle', { r: 15 * ink, class: 'mmap-roundel-circle', stroke: 'currentColor', 'stroke-width': 3.2 * ink }))
        const text = svgEl('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 15 * ink, 'font-weight': 700, class: 'mmap-roundel-text' })
        text.textContent = n + 1
        roundel.appendChild(text)
        group.appendChild(roundel)
      }
      for (const st of line.stations) {
        const holder = svgEl('g', { transform: `translate(${round(st.x)} ${round(st.y)})` })
        const pulse = svgEl('circle', { 'data-pulse': st.id, r: 9 * ink, fill: 'none', stroke: 'currentColor', 'stroke-width': 3 * ink, opacity: 0, class: 'mmap-pulse' })
        const ring = svgEl('circle', { 'data-ring': st.id, r: (shown === st.id ? 11 : 9) * ink, class: 'mmap-ring', stroke: 'currentColor', 'stroke-width': (shown === st.id ? 5 : st.terminus ? 3.4 : 2.5) * ink })
        holder.append(pulse, ring)
        pulseEls[st.id] = pulse
        ringEls[st.id] = ring
        group.appendChild(holder)
      }
      if (line.stations.length > 0) {
        const train = svgEl('g', { 'data-train': n, class: 'mmap-train' })
        const body = svgEl('rect', { x: -20 * ink, y: -7.5 * ink, width: 40 * ink, height: 15 * ink, rx: 7.5 * ink, class: 'mmap-train-body', 'stroke-width': 3 * ink, 'paint-order': 'stroke' })
        train.appendChild(body)
        for (const dx of [-10, 0, 10]) {
          train.appendChild(svgEl('rect', { x: (dx - 3) * ink, y: -2.6 * ink, width: 6 * ink, height: 5.2 * ink, rx: 1.6 * ink, class: 'mmap-train-window' }))
        }
        trainEls[n] = train
        group.appendChild(train)
      }
      groupEls[n] = group
      svg.appendChild(group)
    }
    stage.appendChild(svg)
    updateSvgScale()
  }

  // The React render re-computed every ink-scaled attribute on each pass; this
  // mirrors that for size changes without rebuilding the DOM.
  function updateSvgScale() {
    if (!svg) return
    svg.querySelectorAll('.mmap-line-group').forEach((group) => {
      const casing = group.querySelector('.mmap-casing')
      const route = group.querySelector('.mmap-route')
      if (casing) casing.setAttribute('stroke-width', 22 * ink)
      if (route) route.setAttribute('stroke-width', 14 * ink)
      group.querySelectorAll('.mmap-pulse').forEach((pulse) => {
        pulse.setAttribute('r', 9 * ink)
        pulse.setAttribute('stroke-width', 3 * ink)
      })
      group.querySelectorAll('.mmap-roundel-circle').forEach((circle) => {
        circle.setAttribute('r', 15 * ink)
        circle.setAttribute('stroke-width', 3.2 * ink)
      })
      group.querySelectorAll('.mmap-roundel-text').forEach((text) => {
        text.setAttribute('font-size', 15 * ink)
      })
      const train = group.querySelector('.mmap-train')
      if (train) {
        const body = train.querySelector('.mmap-train-body')
        if (body) {
          body.setAttribute('x', -20 * ink)
          body.setAttribute('y', -7.5 * ink)
          body.setAttribute('width', 40 * ink)
          body.setAttribute('height', 15 * ink)
          body.setAttribute('rx', 7.5 * ink)
          body.setAttribute('stroke-width', 3 * ink)
        }
        train.querySelectorAll('.mmap-train-window').forEach((window, index) => {
          const dx = [-10, 0, 10][index] ?? 0
          window.setAttribute('x', (dx - 3) * ink)
          window.setAttribute('y', -2.6 * ink)
          window.setAttribute('width', 6 * ink)
          window.setAttribute('height', 5.2 * ink)
          window.setAttribute('rx', 1.6 * ink)
        })
      }
    })
  }

  /* -------------------------------------------------------- station layer */

  function buildLayers() {
    for (const line of geometry.lines) {
      const activeGeo = shown ? geometry.byId[shown] : null
      const layer = document.createElement('div')
      layer.className = 'mmap-line-layer'
      layer.setAttribute('role', 'group')
      layer.setAttribute('aria-label', `${line.name} ${labels.line.toLowerCase()}`)
      layer.dataset.lineStations = line.index
      layer.style.opacity = activeGeo && activeGeo.line !== line.index ? '0.3' : '1'
      for (const st of line.stations) {
        const label = document.createElement('span')
        label.className = 'mmap-line-label'
        label.dataset.label = st.id
        label.setAttribute('aria-hidden', 'true')
        labelRefs[st.id] = label

        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'mmap-station'
        button.dataset.station = st.id
        button.dataset.line = st.line
        button.dataset.order = st.index
        button.setAttribute('aria-label', `${st.station.title}, ${line.name} ${labels.line.toLowerCase()}, ${labels.station.toLowerCase()} ${st.index + 1} of ${st.count}`)
        button.setAttribute('aria-haspopup', 'dialog')
        button.style.left = `${(st.x / view.w) * 100}%`
        button.style.top = `${(st.y / view.h) * 100}%`
        button.innerHTML = '<span aria-hidden="true" class="mmap-station-ring"></span>'
        button.addEventListener('pointerenter', onStationPointerEnter)
        button.addEventListener('pointerleave', onStationPointerLeave)
        button.addEventListener('pointerdown', onStationPointerDown)
        button.addEventListener('focus', onStationFocus)
        button.addEventListener('click', onStationClick)
        buttonRefs[st.id] = button
        layer.append(label, button)
      }
      layerEls[line.index] = layer
      stage.appendChild(layer)
    }
    syncTabStops()
  }

  function buildLegend() {
    legendEl.replaceChildren()
    const activeGeo = shown ? geometry.byId[shown] : null
    for (const line of geometry.lines) {
      const item = document.createElement('li')
      const dim = activeGeo && activeGeo.line !== line.index
      if (dim) item.classList.add('is-dim')
      item.innerHTML = `
        <span aria-hidden="true" class="mmap-legend-bar mmap-fill-${line.tone + 1} mmap-tone-${line.tone + 1}">
          <span class="mmap-legend-dot"></span>
        </span>
        <span class="mmap-legend-name">${esc(line.name)}</span>
        <span class="mmap-legend-count">${line.stations.length}</span>`
      legendEl.appendChild(item)
    }
  }

  function syncTabStops() {
    const stop = tabStopId()
    for (const [id, button] of Object.entries(buttonRefs)) button.tabIndex = id === stop ? 0 : -1
  }

  /* --------------------------------------------------------- label layout */

  // Station names are measured once per layout. Each name tries its own side of
  // the line, then the other side; a spot that would cover another name, a
  // station or any line is skipped, and a name with no free spot hides until
  // its station is selected. Termini always show, sliding inward at the edges.
  function layoutLabels() {
    if (!stage || !size.w || !size.h || !geometry) return
    const lx = size.w / geometry.w
    const ly = size.h / geometry.h
    const dotR = Math.max(5, 9 * ink * lx) + 2
    const half = (14 * ink * lx) / 2 + 1
    const stations = geometry.lines.flatMap((line) => line.stations)
    const dots = stations.map((st) => ({ id: st.id, box: { l: st.x * lx - dotR, t: st.y * ly - dotR, r: st.x * lx + dotR, b: st.y * ly + dotR } }))
    const paths = geometry.lines.map((line) => line.route.points.map((point) => ({ x: point.x * lx, y: point.y * ly })))
    const order = [...stations].sort((a, b) => Number(b.terminus) - Number(a.terminus) || a.line - b.line || a.index - b.index)
    const placedBoxes = []
    const next = {}
    for (const st of order) {
      const node = labelRefs[st.id]
      if (!node) continue
      const w = node.offsetWidth
      const h = node.offsetHeight
      const spots = labelSpots(st, ink)
      const boxFor = (spot, slide) => {
        const { ax, ay } = alignFor(spot.dx, spot.dy)
        const slidePx = slide * w * 0.38
        const x0 = (st.x + spot.dx * spot.offset) * lx + ax * w - spot.dy * slidePx
        const y = (st.y + spot.dy * spot.offset) * ly + ay * h + spot.dx * slidePx
        const sx = ax === -0.5 ? clamp(0, 4 - x0, size.w - 4 - (x0 + w)) - spot.dy * slidePx : -spot.dy * slidePx
        const x = x0 + (sx + spot.dy * slidePx)
        return { box: { l: x - 2, t: y - 1, r: x + w + 2, b: y + h + 1 }, sx, sy: spot.dx * slidePx }
      }
      const tries = spots.flatMap((spot, i) => (spot.chip ? [{ i, slide: 0 }] : [0, 1, -1].map((slide) => ({ i, slide }))))
      tries.sort((a, b) => Math.abs(a.slide) - Math.abs(b.slide) || a.i - b.i)
      const free = (box) =>
        box.l >= -12 && box.r <= size.w + 12 && box.t >= -26 && box.b <= size.h + 26 &&
        !placedBoxes.some((other) => overlaps(box, other)) &&
        !dots.some((dot) => dot.id !== st.id && overlaps(box, dot.box)) &&
        paths.every((path) => polylineCover(path, { l: box.l - half, t: box.t - half, r: box.r + half, b: box.b + half }) === 0)
      let pick = null
      for (const attempt of tries) {
        const spot = boxFor(spots[attempt.i], attempt.slide)
        if (free(spot.box)) {
          pick = { i: attempt.i, ...spot }
          break
        }
      }
      if (!pick && st.terminus) pick = { i: 0, ...boxFor(spots[0], 0) }
      if (pick) placedBoxes.push(pick.box)
      next[st.id] = pick ? { spot: pick.i, sx: Math.round(pick.sx), sy: Math.round(pick.sy) } : { spot: -1, sx: 0, sy: 0 }
    }
    const keys = Object.keys(next)
    const same = keys.length === Object.keys(labelLayout).length && keys.every((key) => labelLayout[key]?.spot === next[key]?.spot && labelLayout[key]?.sx === next[key]?.sx && labelLayout[key]?.sy === next[key]?.sy)
    labelLayout = next
    applyLabels()
    return same
  }

  function applyLabels() {
    for (const line of geometry.lines) {
      for (const st of line.stations) {
        const node = labelRefs[st.id]
        if (!node) continue
        const layout = labelLayout[st.id]
        const spots = labelSpots(st, ink)
        const spot = spots[layout && layout.spot >= 0 ? layout.spot : 0] ?? spots[0]
        const { ax, ay } = alignFor(spot.dx, spot.dy)
        const chipMarkup = spot.chip
          ? `<span class="mmap-label-chip mmap-tone-${line.tone + 1}"><span>${line.index + 1}</span></span>`
          : ''
        node.innerHTML = chipMarkup + esc(st.station.title)
        node.style.left = `${((st.x + spot.dx * spot.offset) / view.w) * 100}%`
        node.style.top = `${((st.y + spot.dy * spot.offset) / view.h) * 100}%`
        node.style.transform = `translate(calc(${ax * 100}% + ${layout?.sx ?? 0}px), calc(${ay * 100}% + ${layout?.sy ?? 0}px))`
        node.style.fontSize = `${labelSize}px`
        node.classList.toggle('is-center', ax === -0.5)
        node.classList.toggle('is-left', ax === 0)
        node.classList.toggle('is-right', ax === -1)
        const on = shown === st.id
        const hidden = (layout?.spot === -1 && !on) || (on && size.w > 0)
        node.classList.toggle('is-label-hidden', hidden)
        node.classList.toggle('is-strong', st.terminus || on)
      }
    }
  }

  /* --------------------------------------------------------------- trains */

  function paintTrain(n) {
    const node = trainEls[n]
    const train = trains[n]
    const line = geometry?.lines[n]
    if (!node || !train || !line) return
    const p = pointAt(line.route, train.pos)
    node.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${((p.angle * 180) / Math.PI).toFixed(2)})`)
    node.style.setProperty('--t', (line.route.length ? train.pos / line.route.length : 0).toFixed(4))
    node.setAttribute('data-state', train.hold ? 'held' : train.moving ? 'moving' : 'dwell')
  }

  function resetTrains() {
    trains = geometry.lines.map((line, n) => firstTrain(n, line.stations.map((st) => st.distance), trainSpeed, reduced))
    trains.forEach((_, n) => paintTrain(n))
    clearBubbles()
  }

  function haltLoop() {
    if (loopHalt) loopHalt()
    loopObserver?.disconnect()
    loopObserver = null
    if (onVisibility) document.removeEventListener('visibilitychange', onVisibility)
    onVisibility = null
    loopHalt = null
    loopRaf = 0
  }

  // One rAF loop drives every train. Slow frames still advance in real time;
  // the cap only guards against one huge step.
  function startLoop() {
    if (loopRaf || loopHalt || reduced || trainSpeed <= 0 || openId !== null) return
    const stops = geometry.lines.map((line) => line.stations.map((st) => st.distance))
    let last = 0
    let visible = true
    const frame = (now) => {
      loopRaf = 0
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60
      last = now
      trains.forEach((train, n) => {
        if (!train) return
        advance(train, stops[n] ?? [], dt, trainSpeed, Math.max(0, dwell) / 1000, (index) => arrive(n, index))
        paintTrain(n)
      })
      if (visible && !document.hidden && !destroyed) loopRaf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (!loopRaf && visible && !document.hidden && !destroyed) {
        last = 0
        loopRaf = requestAnimationFrame(frame)
      }
    }
    const halt = () => {
      cancelAnimationFrame(loopRaf)
      loopRaf = 0
    }
    loopHalt = halt
    onVisibility = () => (document.hidden ? halt() : start())
    loopObserver = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting)
          if (visible) start()
          else halt()
        })
    if (loopObserver && stage) loopObserver.observe(stage)
    start()
    document.addEventListener('visibilitychange', onVisibility)
  }

  function syncTrains() {
    haltLoop()
    const held = openId ? geometry.byId[openId] ?? null : null
    trains.forEach((train, n) => {
      if (!train) return
      const holding = !!held && held.line === n
      if (holding && held) {
        train.at = held.index
        train.to = held.index
        train.pos = held.distance
        train.moving = false
        train.clock = 0
      } else if (train.hold) {
        train.clock = 0
      }
      if (reduced && !holding && train.moving) {
        train.at = train.to
        train.pos = geometry.lines[n]?.stations[train.at]?.distance ?? train.pos
        train.moving = false
      }
      train.hold = holding
      paintTrain(n)
    })
    if (!(reduced || trainSpeed <= 0 || openId !== null)) startLoop()
  }

  function arrive(n, index) {
    const st = geometry.lines[n]?.stations[index]
    if (!st || reduced) return
    const pulse = pulseEls[st.id]
    pulse?.animate(
      [{ transform: 'scale(1)', opacity: 0.7 }, { transform: 'scale(2.8)', opacity: 0 }],
      { duration: 900, easing: 'cubic-bezier(.2,.7,.3,1)' },
    )
    const focus = shown ? geometry.byId[shown] : null
    if (focus && (focus.id === st.id || focus.line !== st.line)) return
    showBubble(st)
  }

  /* -------------------------------------------------------------- bubbles */

  function removeBubble(id) {
    stage.querySelectorAll(`[data-bubble="${CSS.escape(id)}"]`).forEach((node) => node.remove())
  }

  function clearBubbles() {
    stage.querySelectorAll('.mmap-bubble').forEach((node) => node.remove())
  }

  function showBubble(st) {
    removeBubble(st.id)
    const el = document.createElement('div')
    el.className = 'mmap-bubble'
    el.dataset.bubble = st.id
    el.setAttribute('aria-hidden', 'true')
    el.innerHTML = `
      <div class="mmap-bubble-body">
        <span class="mmap-bubble-photo"><img src="${esc(st.station.image)}" alt="" draggable="false" decoding="async"></span>
        <span class="mmap-bubble-tail"></span>
      </div>`
    stage.appendChild(el)
    const body = el.querySelector('.mmap-bubble-body')
    const tail = el.querySelector('.mmap-bubble-tail')
    const w = body.offsetWidth
    const h = body.offsetHeight
    const anchor = { x: st.x * kx, y: st.y * ky }
    const ring = 9 * ink * kx
    const spot = place(anchor, w, h, ring + 9, boundsFor(stage), 'above', 'right')
    el.style.left = `${spot.x}px`
    el.style.top = `${spot.y}px`
    const below = spot.side === 'below'
    const tx = clamp(anchor.x - spot.x, 12, w - 12)
    tail.style.left = `${tx}px`
    tail.style.top = below ? '-4px' : `${h - 5}px`
    body.style.transformOrigin = `${tx}px ${below ? 0 : h}px`
    // A bubble never covers the open card.
    const cardBody = stage.querySelector('.mmap-card:not([data-leaving]) .mmap-card-body')
    if (cardBody) {
      const s = stage.getBoundingClientRect()
      const mine = { l: spot.x + s.left, t: spot.y + s.top, r: spot.x + s.left + w, b: spot.y + s.top + h }
      const r = cardBody.getBoundingClientRect()
      if (overlaps(mine, { l: r.left, t: r.top, r: r.right, b: r.bottom })) {
        el.remove()
        return
      }
    }
    const lift = below ? -6 : 6
    // Per-segment easing: a quick pop, a steady hold while the train stands,
    // then a short fade.
    const animation = body.animate(
      [
        { opacity: 0, transform: `translateY(${lift}px) scale(0.55)`, easing: 'cubic-bezier(.3,.7,.3,1)' },
        { opacity: 1, transform: 'translateY(0) scale(1.05)', offset: 0.18, easing: 'ease-out' },
        { opacity: 1, transform: 'translateY(0) scale(1)', offset: 0.28 },
        { opacity: 1, transform: 'translateY(0) scale(1)', offset: 0.8, easing: 'ease-in' },
        { opacity: 0, transform: `translateY(${-lift / 2}px) scale(0.92)` },
      ],
      { duration: BUBBLE_MS, fill: 'forwards' },
    )
    animation.onfinish = () => {
      if (!destroyed) removeBubble(st.id)
    }
  }

  /* ----------------------------------------------------------------- card */

  function restoreCoveredLabels() {
    coveredLabels.forEach((label) => label.style.removeProperty('opacity'))
    coveredLabels = []
  }

  function destroyCard() {
    window.clearTimeout(leavingTimer)
    leavingTimer = 0
    if (cardEl) {
      cardEl.remove()
      cardEl = null
    }
    restoreCoveredLabels()
  }

  function markCardLeaving() {
    if (!cardEl) return
    const el = cardEl
    el.dataset.leaving = ''
    el.querySelector('.mmap-card-body')?.classList.add('is-leaving')
    restoreCoveredLabels()
    window.clearTimeout(leavingTimer)
    leavingTimer = window.setTimeout(() => {
      leavingTimer = 0
      if (cardEl === el) {
        el.remove()
        cardEl = null
      }
    }, 180)
  }

  function createCard(id) {
    destroyCard()
    const st = geometry.byId[id]
    if (!st || !size.w) return
    const line = geometry.lines[st.line]
    const meta = [st.station.label, st.station.date].filter(Boolean).join(' · ') || line.name
    const el = document.createElement('div')
    el.className = 'mmap-card'
    el.dataset.card = id
    el.setAttribute('aria-hidden', 'true')
    el.innerHTML = `
      <div class="mmap-card-body" style="width:${CARD_W}px">
        <span class="mmap-card-tail" aria-hidden="true"></span>
        <span class="mmap-card-photo"><img src="${esc(st.station.image)}" alt="" draggable="false" decoding="async"></span>
        <div class="mmap-card-text">
          <p class="mmap-card-title">${esc(st.station.title)}</p>
          <p class="mmap-card-meta">
            <span aria-hidden="true" class="mmap-card-dot mmap-fill-${line.tone + 1}"></span>
            <span class="mmap-card-meta-label">${esc(meta)}</span>
          </p>
        </div>
      </div>`
    stage.appendChild(el)
    cardEl = el
    const grewFromBubble = !!stage.querySelector(`[data-bubble="${CSS.escape(id)}"]`)
    positionCard({ animate: true, grewFromBubble })
  }

  function positionCard({ animate = false, grewFromBubble = false } = {}) {
    const el = cardEl
    if (!el || !size.w || !size.h) return
    const st = geometry.byId[el.dataset.card]
    const line = geometry.lines[st.line]
    const body = el.querySelector('.mmap-card-body')
    const tail = el.querySelector('.mmap-card-tail')
    const anchor = { x: st.x * kx, y: st.y * ky }
    const ring = 11 * ink * kx
    const center = { x: size.w / 2, y: size.h / 2 }
    const avoid = (geometry.lines[st.line]?.route.points ?? []).map((point) => ({ x: point.x * kx, y: point.y * ky }))
    const w = body.offsetWidth
    const h = body.offsetHeight
    const spot = place(anchor, w, h, ring + 10, boundsFor(stage), anchor.y > center.y ? 'above' : 'below', anchor.x < center.x ? 'right' : 'left', avoid)
    el.style.left = `${spot.x}px`
    el.style.top = `${spot.y}px`
    let origin = `${w / 2}px ${h}px`
    if (spot.side === 'above' || spot.side === 'below') {
      const tx = clamp(anchor.x - spot.x, 16, w - 16)
      tail.style.left = `${tx}px`
      tail.style.top = spot.side === 'above' ? `${h - 6}px` : '-6px'
      origin = `${tx}px ${spot.side === 'above' ? h : 0}px`
    } else {
      const ty = clamp(anchor.y - spot.y, 16, h - 16)
      tail.style.top = `${ty}px`
      tail.style.left = spot.side === 'right' ? '-6px' : `${w - 6}px`
      origin = `${spot.side === 'right' ? 0 : w}px ${ty}px`
    }
    tail.dataset.side = spot.side
    el.dataset.side = spot.side
    body.style.transformOrigin = origin
    // Station names under the card step aside instead of peeking out from its
    // edges.
    restoreCoveredLabels()
    if (!el.hasAttribute('data-leaving')) {
      const s = stage.getBoundingClientRect()
      const box = { l: s.left + spot.x - 4, t: s.top + spot.y - 4, r: s.left + spot.x + w + 4, b: s.top + spot.y + h + 4 }
      for (const label of stage.querySelectorAll('.mmap-line-label')) {
        if (label.dataset.label === st.id) continue
        const r = label.getBoundingClientRect()
        if (r.width > 0 && r.left < box.r && box.l < r.right && r.top < box.b && box.t < r.bottom) {
          label.style.opacity = '0'
          coveredLabels.push(label)
        }
      }
    }
    if (!animate || reduced || el.hasAttribute('data-leaving')) return
    const from = grewFromBubble ? 0.4 : 0.6
    body.animate(
      [
        { opacity: 0, transform: `scale(${from})` },
        { opacity: 1, transform: 'scale(1.02)', offset: 0.7 },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  }

  /* ------------------------------------------------------- shown / active */

  function captionFor(id) {
    const activeGeo = id ? geometry.byId[id] : null
    if (activeGeo) {
      const line = geometry.lines[activeGeo.line]
      const date = activeGeo.station.date ? `, ${activeGeo.station.date}` : ''
      return `${activeGeo.station.title} — ${line?.name ?? ''} ${labels.line.toLowerCase()}, ${labels.station.toLowerCase()} ${activeGeo.index + 1} of ${activeGeo.count}${date}`
    }
    return caption
  }

  function updateActiveVisuals() {
    const activeGeo = shown ? geometry.byId[shown] ?? null : null
    section.dataset.active = shown ?? ''
    // The active line is drawn last, so it rides on top of the others.
    const order = geometry.lines.map((line) => line.index).sort((a, b) => Number(a === activeGeo?.line) - Number(b === activeGeo?.line))
    for (const n of order) {
      if (groupEls[n] && groupEls[n].parentElement === svg && svg.lastElementChild !== groupEls[n]) svg.appendChild(groupEls[n])
    }
    for (const line of geometry.lines) {
      const dim = activeGeo !== null && activeGeo.line !== line.index
      if (groupEls[line.index]) groupEls[line.index].style.opacity = dim ? '0.3' : '1'
      if (layerEls[line.index]) layerEls[line.index].style.opacity = dim ? '0.3' : '1'
    }
    legendEl.querySelectorAll('li').forEach((item, index) => {
      const line = geometry.lines[index]
      item.classList.toggle('is-dim', activeGeo !== null && line && activeGeo.line !== line.index)
    })
    for (const line of geometry.lines) {
      for (const st of line.stations) {
        const on = shown === st.id
        const ring = ringEls[st.id]
        if (ring) {
          ring.setAttribute('r', ((on ? 11 : 9) * ink).toFixed(2))
          ring.setAttribute('stroke-width', ((on ? 5 : st.terminus ? 3.4 : 2.5) * ink).toFixed(2))
        }
        const button = buttonRefs[st.id]
        if (button) {
          if (on) button.setAttribute('aria-current', 'location')
          else button.removeAttribute('aria-current')
          button.style.zIndex = on ? '3' : '1'
        }
        const label = labelRefs[st.id]
        if (label) {
          const layout = labelLayout[st.id]
          const hidden = (layout?.spot === -1 && !on) || (on && size.w > 0)
          label.classList.toggle('is-label-hidden', hidden)
          label.classList.toggle('is-strong', st.terminus || on)
        }
      }
    }
    captionEl.textContent = captionFor(shown)
    syncTabStops()
  }

  function setShown(id) {
    if (lastRequest === id && shown === id) return
    lastRequest = id
    const previous = shown
    shown = id
    // The card that just lost its station stays mounted in the same frame, so
    // it can fade out instead of vanishing.
    if (previous !== shown) {
      const leaving = previous && !shown && !reduced ? previous : null
      if (leaving && cardEl && cardEl.dataset.card === leaving) markCardLeaving()
      else destroyCard()
      if (shown) createCard(shown)
    }
    if (shown) removeBubble(shown)
    updateActiveVisuals()
  }

  /* -------------------------------------------------------------- autoplay */

  function clearAutoplay() {
    window.clearTimeout(autoplayTimer)
    autoplayTimer = 0
  }

  function scheduleAutoplay() {
    clearAutoplay()
    if (!geometry || !playing || reduced || openId !== null || sequence().length === 0) return
    autoplayTimer = window.setTimeout(function tick() {
      if (destroyed) return
      const seq = sequence()
      const index = shown === null ? 0 : (seq.indexOf(shown) + 1) % seq.length
      setShown(seq[index] ?? null)
      autoplayTimer = window.setTimeout(tick, interval)
    }, shown === null ? START_DELAY : interval)
  }

  function stop() {
    playing = false
    clearAutoplay()
  }

  /* --------------------------------------------------------------- dialog */

  function originRect() {
    const card = stage.querySelector('.mmap-card:not([data-leaving]) .mmap-card-photo img')
    const rect = card?.getBoundingClientRect()
    if (rect && rect.width > 0) return rect
    return openId ? buttonRefs[openId]?.getBoundingClientRect() ?? null : null
  }

  function showDialog(id) {
    const st = geometry.byId[id]
    if (!st || dialogEl) return
    const line = geometry.lines[st.line]
    dialogEl = document.createElement('div')
    dialogEl.className = 'mmap-dialog'
    dialogEl.setAttribute('role', 'dialog')
    dialogEl.setAttribute('aria-modal', 'true')
    dialogEl.setAttribute('aria-labelledby', `${uid}-dialog-title`)
    dialogEl.dataset.metroDialog = st.id
    dialogEl.innerHTML = `
      <div class="mmap-dialog-backdrop" aria-hidden="true"></div>
      <div class="mmap-dialog-panel">
        <div class="mmap-dialog-grid">
          <div class="mmap-dialog-figure" data-dialog-figure>
            <img src="${esc(st.station.image)}" alt="${esc(st.station.title)}" draggable="false" decoding="async">
          </div>
          <div class="mmap-dialog-body">
            <p class="mmap-dialog-kicker">
              <span aria-hidden="true" class="mmap-dialog-roundel mmap-tone-${line.tone + 1}"><span>${line.index + 1}</span></span>
              <span data-dialog-line>${esc(line.name)}</span>
            </p>
            <h3 class="mmap-dialog-title" id="${uid}-dialog-title" data-dialog-title>${esc(st.station.title)}</h3>
            <div class="mmap-dialog-chips" data-dialog-chips></div>
            <p class="mmap-dialog-desc" data-dialog-desc>${esc(st.station.description ?? '')}</p>
            <div class="mmap-dialog-track" aria-hidden="true">
              <span class="mmap-dialog-track-bar mmap-fill-${line.tone + 1}" data-dialog-bar></span>
              <span class="mmap-dialog-dots" data-dialog-dots></span>
            </div>
            <p class="mmap-dialog-position" data-dialog-position></p>
            <div class="mmap-dialog-actions">
              <button type="button" data-dialog-step="previous" class="mmap-dialog-btn">${ICONS.left}<span>${esc(labels.previous)}</span></button>
              <button type="button" data-dialog-step="next" class="mmap-dialog-btn"><span>${esc(labels.next)}</span>${ICONS.right}</button>
            </div>
          </div>
        </div>
        <button type="button" aria-label="${esc(labels.close)}" data-dialog-close class="mmap-dialog-close">${ICONS.close}</button>
      </div>`
    document.body.appendChild(dialogEl)

    prevBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogEl.querySelector('[data-dialog-close]')?.focus({ preventScroll: true })

    if (!reduced) {
      const panel = dialogEl.querySelector('.mmap-dialog-panel')
      panel?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
      const figure = dialogEl.querySelector('[data-dialog-figure]')
      const from = originRect()
      if (figure && from && from.width > 0) {
        const to = figure.getBoundingClientRect()
        const sx = from.width / to.width
        const sy = from.height / to.height
        const dx = from.left - to.left
        const dy = from.top - to.top
        // The opening flight runs once per dialog, not on every station step.
        figure.animate(
          [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: '14px' }, { transform: 'none', borderRadius: '0px' }],
          { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' },
        )
      }
    }

    dialogEl.querySelector('.mmap-dialog-backdrop').addEventListener('click', dismissDialog)
    dialogEl.querySelector('[data-dialog-close]').addEventListener('click', dismissDialog)
    dialogEl.querySelector('[data-dialog-step="previous"]').addEventListener('click', () => step(-1))
    dialogEl.querySelector('[data-dialog-step="next"]').addEventListener('click', () => step(1))
    dialogEl.addEventListener('keydown', onDialogTab)
    document.addEventListener('keydown', onDialogKey)

    fillDialog(st, true)
  }

  function fillDialog(st, first) {
    if (!dialogEl) return
    const line = geometry.lines[st.line]
    dialogEl.dataset.metroDialog = st.id
    const roundel = dialogEl.querySelector('.mmap-dialog-roundel')
    roundel.className = `mmap-dialog-roundel mmap-tone-${line.tone + 1}`
    roundel.innerHTML = `<span>${line.index + 1}</span>`
    dialogEl.querySelector('[data-dialog-line]').textContent = line.name
    dialogEl.querySelector('[data-dialog-title]').textContent = st.station.title
    const chips = dialogEl.querySelector('[data-dialog-chips]')
    chips.replaceChildren()
    if (st.station.label) {
      const chip = document.createElement('span')
      chip.className = 'mmap-dialog-chip'
      chip.textContent = st.station.label
      chips.appendChild(chip)
    }
    if (st.station.date) {
      const date = document.createElement('span')
      date.className = 'mmap-dialog-date'
      date.textContent = st.station.date
      chips.appendChild(date)
    }
    const desc = dialogEl.querySelector('[data-dialog-desc]')
    desc.textContent = st.station.description ?? ''
    desc.hidden = !st.station.description
    const bar = dialogEl.querySelector('[data-dialog-bar]')
    bar.className = `mmap-dialog-track-bar mmap-fill-${line.tone + 1}`
    const dots = dialogEl.querySelector('[data-dialog-dots]')
    dots.replaceChildren()
    for (const other of line.stations) {
      const dot = document.createElement('span')
      dot.className = `mmap-dialog-dot mmap-tone-${line.tone + 1}${other.id === st.id ? ' is-active' : ''}`
      dots.appendChild(dot)
    }
    dialogEl.querySelector('[data-dialog-position]').textContent =
      `${labels.line} ${line.index + 1} · ${labels.station} ${st.index + 1}/${st.count}`
    dialogEl.querySelector('[data-dialog-step="previous"]').disabled = st.index === 0
    dialogEl.querySelector('[data-dialog-step="next"]').disabled = st.index === st.count - 1
    const figure = dialogEl.querySelector('[data-dialog-figure]')
    const image = figure.querySelector('img')
    if (image.src !== st.station.image) {
      image.src = st.station.image
      image.alt = st.station.title
    }
    if (!first && !reduced) {
      image.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' })
    }
  }

  function step(delta) {
    if (!openId) return
    const st = geometry.byId[openId]
    if (!st) return
    const line = geometry.lines[st.line]
    const next = line?.stations[clamp(st.index + delta, 0, st.count - 1)]
    if (!next || next.id === st.id) return
    focusId = next.id
    setShown(next.id)
    openId = next.id
    section.dataset.open = next.id ?? ''
    syncTabStops()
    fillDialog(next, false)
  }

  const onDialogKey = (event) => {
    if (!dialogEl) return
    if (event.key === 'Escape') {
      event.preventDefault()
      dismissDialog()
      return
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      step(event.key === 'ArrowLeft' ? -1 : 1)
      return
    }
    if (event.key === 'Tab' && !dialogEl.contains(event.target)) {
      event.preventDefault()
      dialogEl.querySelector('[data-dialog-close]')?.focus()
    }
  }

  const onDialogTab = (event) => {
    if (event.key !== 'Tab' || !dialogEl) return
    const controls = [...dialogEl.querySelectorAll('button')].filter((node) => !node.disabled)
    const head = controls[0]
    const tail = controls[controls.length - 1]
    if (!head || !tail) return
    if (event.shiftKey && document.activeElement === head) {
      event.preventDefault()
      tail.focus()
    } else if (!event.shiftKey && document.activeElement === tail) {
      event.preventDefault()
      head.focus()
    }
  }

  function dismissDialog() {
    if (!dialogEl || dialogClosing) return
    dialogClosing = true
    const panel = dialogEl.querySelector('.mmap-dialog-panel')
    if (!panel || reduced) {
      finishDialogClose()
      return
    }
    const animation = panel.animate(
      [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(10px) scale(0.985)' }],
      { duration: 170, easing: 'ease-in', fill: 'forwards' },
    )
    animation.onfinish = () => {
      finishDialogClose()
      requestAnimationFrame(() => animation.cancel())
    }
  }

  function finishDialogClose() {
    const before = openId
    document.removeEventListener('keydown', onDialogKey)
    dialogEl?.remove()
    dialogEl = null
    dialogClosing = false
    document.body.style.overflow = prevBodyOverflow ?? ''
    openId = null
    section.dataset.open = ''
    syncTrains()
    if (before) buttonRefs[before]?.focus({ preventScroll: true })
  }

  /* --------------------------------------------------------- interactions */

  function openStation(id) {
    stop()
    focusId = id
    setShown(id)
    openId = id
    section.dataset.open = id ?? ''
    syncTrains()
    syncTabStops()
    showDialog(id)
  }

  function neighbour(id, key) {
    const st = id ? geometry.byId[id] : null
    if (!st) return firstId()
    const line = geometry.lines[st.line]
    if (!line) return null
    if (key === 'ArrowRight') return line.stations[Math.min(st.count - 1, st.index + 1)]?.id ?? null
    if (key === 'ArrowLeft') return line.stations[Math.max(0, st.index - 1)]?.id ?? null
    if (key === 'Home') return line.stations[0]?.id ?? null
    if (key === 'End') return line.stations[st.count - 1]?.id ?? null
    const stepDir = key === 'ArrowDown' ? 1 : -1
    for (let n = st.line + stepDir; n >= 0 && n < geometry.lines.length; n += stepDir) {
      const other = geometry.lines[n].stations
      if (other.length === 0) continue
      return [...other].sort((a, b) => distance(a, st) - distance(b, st))[0].id
    }
    return st.id
  }

  function stepBy(delta) {
    const seq = sequence()
    const current = shown ?? focusId
    const index = current ? seq.indexOf(current) : -1
    const next = seq[clamp(index < 0 ? 0 : index + delta, 0, seq.length - 1)]
    if (!next) return
    focusId = next
    setShown(next)
    syncTabStops()
  }

  const onStageKeyDown = (event) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
    const holder = event.target instanceof Element ? event.target.closest('[data-station]') : null
    const from = holder ? holder.getAttribute('data-station') : tabStopId()
    const next = neighbour(from, event.key)
    event.preventDefault()
    if (!next) return
    stop()
    focusId = next
    setShown(next)
    buttonRefs[next]?.focus({ preventScroll: true })
  }

  const onStagePointerDown = (event) => {
    stop()
    if (event.pointerType === 'mouse') return
    swipe.id = event.pointerId
    swipe.x = event.clientX
    swipe.y = event.clientY
    swipe.moved = false
  }

  const onStagePointerUp = (event) => {
    if (swipe.id !== event.pointerId) return
    swipe.id = -1
    const dx = event.clientX - swipe.x
    const dy = event.clientY - swipe.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swipe.moved = true
      stepBy(dx < 0 ? 1 : -1)
    }
  }

  const onStagePointerCancel = () => {
    swipe.id = -1
  }

  const onStagePointerLeave = (event) => {
    if (event.pointerType !== 'mouse' || !viaHover || openId !== null) return
    viaHover = false
    hovered = null
    if (!stage.querySelector('[data-station]:focus-visible')) setShown(null)
  }

  const onStageClick = (event) => {
    if (swipe.moved) {
      swipe.moved = false
      return
    }
    if (!(event.target instanceof Element) || !event.target.closest('[data-station]')) setShown(null)
  }

  const onStageFocusOut = (event) => {
    const next = event.relatedTarget
    if (next && stage.contains(next)) return
    if (hovered === null && openId === null && !(next instanceof Element && next.closest('[role=dialog]'))) setShown(null)
  }

  function onStationPointerEnter(event) {
    if (event.pointerType !== 'mouse') return
    const id = event.currentTarget.dataset.station
    stop()
    hovered = id
    viaHover = true
    setShown(id)
  }

  function onStationPointerLeave(event) {
    if (event.pointerType !== 'mouse') return
    const id = event.currentTarget.dataset.station
    if (hovered === id) hovered = null
  }

  function onStationPointerDown(event) {
    press.id = event.currentTarget.dataset.station
    press.type = event.pointerType
    press.at = performance.now()
  }

  function onStationFocus(event) {
    const id = event.currentTarget.dataset.station
    focusId = id
    syncTabStops()
    // Focus that comes with a fresh press is left to the click; a press
    // released elsewhere goes stale.
    if (press.id === id && performance.now() - press.at < 800) return
    stop()
    setShown(id)
  }

  function onStationClick(event) {
    const id = event.currentTarget.dataset.station
    const pressedId = press.id
    const pressedType = press.type
    press.id = null
    press.type = null
    if (swipe.moved) return
    event.stopPropagation()
    if (event.detail !== 0 && pressedId === id && pressedType !== 'mouse' && shown !== id) {
      stop()
      focusId = id
      setShown(id)
      syncTabStops()
      return
    }
    openStation(id)
  }

  /* -------------------------------------------------------------- sizing */

  function refreshReserve() {
    // Narrow landscape maps are shorter than a card, so room above and below
    // the map keeps cards off the heading.
    const reserve = builtOrientation === 'landscape' && size.h ? Math.round(clamp(190 - size.h * 0.55, 0, 72)) : 0
    stageWrap.style.paddingTop = `${20 + reserve}px`
    stageWrap.style.paddingBottom = `${reserve}px`
  }

  function computeScale() {
    view = VIEW[builtOrientation]
    scale = size.w ? size.w / view.w : 0.6
    ink = clamp(0.62 / scale, 1, 1.7)
    kx = size.w ? size.w / geometry.w : 0
    ky = size.h ? size.h / geometry.h : 0
    labelSize = clamp(8.5 + 3.4 * scale, 10, 12.5)
  }

  function refreshScale() {
    computeScale()
    updateSvgScale()
    refreshReserve()
    positionCard()
    layoutLabels()
    updateActiveVisuals()
  }

  function build() {
    builtOrientation = orientation()
    view = VIEW[builtOrientation]
    geometry = buildGeometry(builtOrientation, groups, lines)
    section.dataset.mode = builtOrientation
    stage.style.aspectRatio = `${view.w} / ${view.h}`
    stage.replaceChildren()
    groupEls.length = 0
    layerEls.length = 0
    trainEls.length = 0
    for (const key of Object.keys(pulseEls)) delete pulseEls[key]
    for (const key of Object.keys(ringEls)) delete ringEls[key]
    for (const key of Object.keys(buttonRefs)) delete buttonRefs[key]
    for (const key of Object.keys(labelRefs)) delete labelRefs[key]
    computeScale()
    buildSvg()
    buildLayers()
    buildLegend()
    resetTrains()
    syncTrains()
    refreshReserve()
    layoutLabels()
    updateActiveVisuals()
    if (cardEl && shown && geometry.byId[shown]) positionCard()
  }

  const measure = () => {
    if (destroyed) return
    const w = stage.clientWidth
    const h = stage.clientHeight
    if (size.w === w && size.h === h) return
    size = { w, h }
    if (!builtOrientation || orientation() !== builtOrientation) build()
    else refreshScale()
  }

  // The React original built its geometry synchronously on the first render
  // (landscape, until the stage was measured); do the same here, then let the
  // ResizeObserver refine it.
  build()
  measure()

  const resizeObserver = new ResizeObserver(measure)
  resizeObserver.observe(stage)

  // Warm the image cache so the first card, bubble and dialog do not pop in.
  for (const url of [...new Set(items.map((station) => station.image))]) {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
  }

  const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
  const onReducedChange = () => {
    reduced = reducedMedia.matches
    section.classList.toggle('is-reduced', reduced)
    syncTrains()
    if (playing && !reduced) scheduleAutoplay()
    else clearAutoplay()
  }
  reducedMedia.addEventListener?.('change', onReducedChange)
  section.classList.toggle('is-reduced', reduced)

  const fontsReady = document.fonts?.ready
  fontsReady?.then(() => {
    if (!destroyed) layoutLabels()
  }).catch(() => undefined)

  /* ------------------------------------------------------------- listeners */

  stage.addEventListener('keydown', onStageKeyDown)
  stage.addEventListener('pointerdown', onStagePointerDown)
  stage.addEventListener('pointerup', onStagePointerUp)
  stage.addEventListener('pointercancel', onStagePointerCancel)
  stage.addEventListener('pointerleave', onStagePointerLeave)
  stage.addEventListener('click', onStageClick)
  stage.addEventListener('focusout', onStageFocusOut)

  scheduleAutoplay()

  return () => {
    destroyed = true
    resizeObserver.disconnect()
    haltLoop()
    clearAutoplay()
    window.clearTimeout(leavingTimer)
    reducedMedia.removeEventListener?.('change', onReducedChange)
    document.removeEventListener('keydown', onDialogKey)
    if (dialogEl) {
      dialogEl.remove()
      dialogEl = null
      document.body.style.overflow = prevBodyOverflow ?? ''
    }
    stage.removeEventListener('keydown', onStageKeyDown)
    stage.removeEventListener('pointerdown', onStagePointerDown)
    stage.removeEventListener('pointerup', onStagePointerUp)
    stage.removeEventListener('pointercancel', onStagePointerCancel)
    stage.removeEventListener('pointerleave', onStagePointerLeave)
    stage.removeEventListener('click', onStageClick)
    stage.removeEventListener('focusout', onStageFocusOut)
  }
}

export default { renderMetroMapGallery, initMetroMapGallery, METRO_STATIONS, METRO_LINES }
