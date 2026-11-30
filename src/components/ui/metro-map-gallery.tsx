"use client";

import * as React from "react";
import { createPortal, flushSync } from "react-dom";

export interface RoadJunction {
  id: string;
  title: string;
  /** Short tag shown on the card and in the detail view, such as approach, parking, or transit. */
  label?: string;
  /** Distance or walking/driving time, e.g. "6 min walk" or "From Hwy 101". */
  date?: string;
  description?: string;
  image: string;
  /** Zero-based road corridor index. */
  line: number;
  /** Position within the corridor. */
  order?: number;
  /** Flag if this junction is the Flavoro destination */
  isDestination?: boolean;
}

export interface RoadCorridor {
  name: string;
  /** Chart token 1–5 used for the road corridor colour. Defaults to the corridor position. */
  tone?: 1 | 2 | 3 | 4 | 5;
  description?: string;
}

export interface RoadMapGalleryLabels {
  close: string;
  previous: string;
  next: string;
  line: string;
  station: string;
}

export interface RoadMapGalleryProps extends React.ComponentProps<"section"> {
  items: RoadJunction[];
  lines?: RoadCorridor[];
  eyebrow?: string;
  heading?: string;
  caption?: string;
  /** Cruising speed of vehicle in map units per second. 0 parks them. */
  trainSpeed?: number;
  /** Milliseconds vehicle pauses at each junction. */
  dwell?: number;
  autoplay?: boolean;
  interval?: number;
  active?: string | null;
  onActiveChange?: (id: string | null) => void;
  open?: string | null;
  onOpenChange?: (id: string | null) => void;
  labels?: RoadMapGalleryLabels;
}

type Pt = { x: number; y: number };
type Box = { l: number; t: number; r: number; b: number };
type Arc = { c: Pt; r: number; a0: number; da: number };
type Piece = { a: Pt; b: Pt; len: number; arc: Arc | null };
type Route = { points: Pt[]; pieces: Piece[]; length: number; d: string };
type Orientation = "landscape" | "portrait";
type Side = 1 | -1;
type JunctionGeo = {
  station: RoadJunction;
  id: string;
  line: number;
  index: number;
  count: number;
  distance: number;
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  side: Side;
  terminus: boolean;
  out: Pt | null;
  isDestination?: boolean;
};
type LineGeo = { index: number; tone: number; name: string; route: Route; stations: JunctionGeo[]; roundels: Pt[] };
type Geometry = { orientation: Orientation; w: number; h: number; lines: LineGeo[]; crossings: Pt[]; byId: { [id: string]: JunctionGeo } };
type Vehicle = { at: number; to: number; dir: Side; moving: boolean; clock: number; pos: number; hold: boolean };
type BubbleItem = { key: number; id: string };
type Spot = { x: number; y: number; side: "above" | "below" | "right" | "left" };
type LabelSpot = { dx: number; dy: number; offset: number; chip: boolean };
type LabelLayout = { [id: string]: { spot: number; sx: number; sy: number } };

const VIEW = { landscape: { w: 1200, h: 580 }, portrait: { w: 560, h: 900 } };
const PORTRAIT_BELOW = 480;
const MAX_LINES = 5;
const CORNER = 42;
const CLEAR_OF_CROSSING = 48;
const CLEAR_OF_STATION = 64;
const MIN_STATION_GAP = 72;
const START_DELAY = 1200;
const BUBBLE_MS = 900;
const CARD_W = 186;
const FIRST_STOP = [3, 1, 2, 2, 1];
const FIRST_ARRIVAL = [0.6, 2.4, 4.2, 6, 7.8];
const DEFAULT_LABELS: RoadMapGalleryLabels = { close: "Close", previous: "Previous Approach", next: "Next Approach", line: "Corridor", station: "Junction" };

const TONE_TEXT = ["text-amber-500", "text-orange-500", "text-yellow-500", "text-emerald-500", "text-rose-500"];
const TONE_BG = ["bg-amber-500", "bg-orange-500", "bg-yellow-500", "bg-emerald-500", "bg-rose-500"];

const LANDSCAPE: number[][][] = [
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
];
const PORTRAIT: number[][][] = [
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
];

function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function distance(a: Pt, b: Pt) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function toPoints(flat: number[]) {
  const points = [] as Pt[];
  for (let i = 0; i + 1 < flat.length; i += 2) points.push({ x: flat[i]!, y: flat[i + 1]! });
  return points;
}

function buildRoute(points: Pt[], radius: number): Route {
  const pieces = [] as Piece[];
  const first = points[0] ?? { x: 0, y: 0 };
  let cursor = first;
  let d = `M${round(first.x)} ${round(first.y)}`;
  const line = (to: Pt) => {
    const len = distance(cursor, to);
    if (len > 0.01) {
      pieces.push({ a: cursor, b: to, len, arc: null });
      d += ` L${round(to.x)} ${round(to.y)}`;
    }
    cursor = to;
  };
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    const next = points[i + 1];
    const prev = points[i - 1]!;
    if (!next) {
      line(p);
      break;
    }
    const lenIn = distance(prev, p);
    const lenOut = distance(p, next);
    const u = { x: (p.x - prev.x) / lenIn, y: (p.y - prev.y) / lenIn };
    const v = { x: (next.x - p.x) / lenOut, y: (next.y - p.y) / lenOut };
    const turn = Math.acos(clamp(u.x * v.x + u.y * v.y, -1, 1));
    if (turn < 0.001) {
      line(p);
      continue;
    }
    const tanHalf = Math.tan(turn / 2);
    const cut = Math.min(radius * tanHalf, lenIn / 2, lenOut / 2);
    const r = cut / tanHalf;
    const s = { x: p.x - u.x * cut, y: p.y - u.y * cut };
    const e = { x: p.x + v.x * cut, y: p.y + v.y * cut };
    line(s);
    const side = u.x * v.y - u.y * v.x > 0 ? 1 : -1;
    const c = { x: s.x - u.y * side * r, y: s.y + u.x * side * r };
    pieces.push({ a: s, b: e, len: r * turn, arc: { c, r, a0: Math.atan2(s.y - c.y, s.x - c.x), da: side * turn } });
    d += ` A${round(r)} ${round(r)} 0 0 ${side > 0 ? 1 : 0} ${round(e.x)} ${round(e.y)}`;
    cursor = e;
  }
  return { points, pieces, length: pieces.reduce((sum, piece) => sum + piece.len, 0), d };
}

function pointAt(route: Route, at: number) {
  let left = clamp(at, 0, route.length);
  const last = route.pieces[route.pieces.length - 1];
  for (const piece of route.pieces) {
    if (left <= piece.len || piece === last) {
      const k = piece.len ? clamp(left / piece.len, 0, 1) : 0;
      if (piece.arc) {
        const { c, r, a0, da } = piece.arc;
        const angle = a0 + da * k;
        return { x: c.x + r * Math.cos(angle), y: c.y + r * Math.sin(angle), angle: angle + (Math.sign(da) * Math.PI) / 2 };
      }
      return { x: piece.a.x + (piece.b.x - piece.a.x) * k, y: piece.a.y + (piece.b.y - piece.a.y) * k, angle: Math.atan2(piece.b.y - piece.a.y, piece.b.x - piece.a.x) };
    }
    left -= piece.len;
  }
  return { x: 0, y: 0, angle: 0 };
}

function along(route: Route, target: Pt) {
  let best = 0;
  let bestDist = Infinity;
  for (let at = 0; at <= route.length; at += 3) {
    const d = distance(pointAt(route, at), target);
    if (d < bestDist) {
      bestDist = d;
      best = at;
    }
  }
  return best;
}

function intersect(a: Pt, b: Pt, c: Pt, d: Pt) {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a.x + rx * t, y: a.y + ry * t };
}

function segmentDistance(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function snap(x: number, y: number) {
  const angle = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: Math.round(Math.cos(angle) * 1000) / 1000, y: Math.round(Math.sin(angle) * 1000) / 1000 };
}

function buildGeometry(orientation: Orientation, groups: RoadJunction[][], lines: RoadCorridor[]): Geometry {
  const view = VIEW[orientation];
  const set = (orientation === "portrait" ? PORTRAIT : LANDSCAPE)[Math.max(0, groups.length - 1)] ?? [];
  const routes = groups.map((_, n) => buildRoute(toPoints(set[n] ?? []), CORNER));
  const polylines = routes.map((route) => route.points);
  const crossings = [] as Pt[];
  const crossingsOn = routes.map(() => [] as number[]);
  for (let i = 0; i < polylines.length; i++) {
    for (let j = i + 1; j < polylines.length; j++) {
      const pa = polylines[i]!;
      const pb = polylines[j]!;
      for (let a = 0; a + 1 < pa.length; a++) {
        for (let b = 0; b + 1 < pb.length; b++) {
          const hit = intersect(pa[a]!, pa[a + 1]!, pb[b]!, pb[b + 1]!);
          if (!hit) continue;
          crossings.push(hit);
          crossingsOn[i]!.push(along(routes[i]!, hit));
          crossingsOn[j]!.push(along(routes[j]!, hit));
        }
      }
    }
  }
  const placed = [] as Pt[];
  const byId: { [id: string]: JunctionGeo } = {};
  const lineGeos = groups.map((stations, n) => {
    const route = routes[n]!;
    const count = stations.length;
    const length = route.length;
    const spacing = count > 1 ? length / (count - 1) : length;
    const ok = (at: number, previous: number | undefined) => {
      const p = pointAt(route, at);
      return (
        (crossingsOn[n] ?? []).every((c) => Math.abs(c - at) >= CLEAR_OF_CROSSING) &&
        placed.every((other) => distance(other, p) >= CLEAR_OF_STATION) &&
        (previous === undefined || at - previous >= Math.min(MIN_STATION_GAP, spacing * 0.6))
      );
    };
    const distances = [] as number[];
    for (let k = 0; k < count; k++) {
      const base = count === 1 ? length / 2 : (length * k) / (count - 1);
      let at = base;
      const previous = distances[k - 1];
      if (k > 0 && k < count - 1 && !ok(base, previous)) {
        for (let step = 6; step <= spacing * 0.42; step += 6) {
          if (ok(base + step, previous)) { at = base + step; break; }
          if (ok(base - step, previous)) { at = base - step; break; }
        }
      }
      distances.push(at);
    }
    const start = pointAt(route, 0);
    const end = pointAt(route, length);
    const outStart = snap(-Math.cos(start.angle), -Math.sin(start.angle));
    const outEnd = snap(Math.cos(end.angle), Math.sin(end.angle));
    const geos = stations.map((station, k) => {
      const at = distances[k] ?? 0;
      const p = pointAt(route, at);
      placed.push(p);
      const normal = snap(-Math.sin(p.angle), Math.cos(p.angle));
      const terminus = count > 1 && (k === 0 || k === count - 1);
      const outward = k === 0 ? outStart : outEnd;
      const out = terminus && Math.abs(outward.y) > 0.7 ? outward : null;
      return {
        station,
        id: station.id,
        line: n,
        index: k,
        count,
        distance: at,
        t: length ? at / length : 0,
        x: p.x,
        y: p.y,
        nx: normal.x,
        ny: normal.y,
        side: (k % 2 === 0 ? 1 : -1) as Side,
        terminus,
        out,
        isDestination: Boolean(station.isDestination || station.id === "flavoro-destination"),
      };
    });
    const roundels = [
      { x: start.x + outStart.x * 40, y: start.y + outStart.y * 40, vertical: Math.abs(outStart.y) > 0.7 },
      { x: end.x + outEnd.x * 40, y: end.y + outEnd.y * 40, vertical: Math.abs(outEnd.y) > 0.7 },
    ].filter((roundel) => !roundel.vertical).map(({ x, y }) => ({ x, y }));
    const tone = clamp((lines[n]?.tone ?? ((n % 5) + 1)) - 1, 0, 4);
    return { index: n, tone, name: lines[n]?.name ?? `Corridor ${n + 1}`, route, stations: geos, roundels };
  });

  for (const line of lineGeos) {
    for (const st of line.stations) {
      const clearance = (side: Side) => {
        const probe = { x: st.x + st.nx * side * 34, y: st.y + st.ny * side * 34 };
        let min = Infinity;
        for (const other of lineGeos) {
          if (other === line) continue;
          const pts = other.route.points;
          for (let i = 0; i + 1 < pts.length; i++) min = Math.min(min, segmentDistance(probe, pts[i]!, pts[i + 1]!));
        }
        const edge = Math.min(probe.x, view.w - probe.x, probe.y, view.h - probe.y);
        return Math.min(min, edge + 20);
      };
      const mine = clearance(st.side);
      if (mine < 30 && clearance((-st.side) as Side) > mine) st.side = (-st.side) as Side;
      byId[st.id] = st;
    }
  }
  return { orientation, w: view.w, h: view.h, lines: lineGeos, crossings, byId };
}

function profile(length: number, speed: number, accel: number) {
  const tAcc = speed / accel;
  const dAcc = 0.5 * accel * tAcc * tAcc;
  if (length >= 2 * dAcc) return { total: 2 * tAcc + (length - 2 * dAcc) / speed, tAcc, dAcc, peak: speed };
  const peak = Math.sqrt(accel * length);
  return { total: (2 * peak) / accel, tAcc: peak / accel, dAcc: length / 2, peak };
}

function travelled(length: number, speed: number, accel: number, time: number) {
  const p = profile(length, speed, accel);
  if (time <= 0) return 0;
  if (time >= p.total) return length;
  if (time < p.tAcc) return 0.5 * accel * time * time;
  if (time > p.total - p.tAcc) {
    const r = p.total - time;
    return length - 0.5 * accel * r * r;
  }
  return p.dAcc + p.peak * (time - p.tAcc);
}

function accelFor(speed: number) {
  return Math.max(40, speed * 1.4);
}

function firstVehicle(n: number, stops: number[], speed: number, still: boolean): Vehicle | null {
  const count = stops.length;
  if (count === 0) return null;
  if (count === 1) return { at: 0, to: 0, dir: 1, moving: false, clock: 0, pos: stops[0]!, hold: false };
  const target = clamp(FIRST_STOP[n % FIRST_STOP.length]!, 1, count - 1);
  if (still || speed <= 0) return { at: target, to: target, dir: 1, moving: false, clock: 0, pos: stops[target]!, hold: false };
  const from = stops[target - 1]!;
  const length = stops[target]! - from;
  const accel = accelFor(speed);
  const clock = Math.max(0, profile(length, speed, accel).total - (FIRST_ARRIVAL[n % FIRST_ARRIVAL.length] ?? 1));
  return { at: target - 1, to: target, dir: 1, moving: true, clock, pos: from + travelled(length, speed, accel, clock), hold: false };
}

function advance(vehicle: Vehicle, stops: number[], dt: number, speed: number, dwell: number, onArrive: (index: number) => void) {
  if (vehicle.hold || stops.length < 2) return;
  const accel = accelFor(speed);
  vehicle.clock += dt;
  for (let guard = 0; guard < 4; guard++) {
    if (!vehicle.moving) {
      if (vehicle.clock < dwell) return;
      vehicle.clock -= dwell;
      let next = vehicle.at + vehicle.dir;
      if (next < 0 || next >= stops.length) {
        vehicle.dir = (-vehicle.dir) as Side;
        next = vehicle.at + vehicle.dir;
      }
      vehicle.to = next;
      vehicle.moving = true;
    }
    const from = stops[vehicle.at]!;
    const to = stops[vehicle.to]!;
    const length = Math.abs(to - from);
    const total = profile(length, speed, accel).total;
    if (vehicle.clock < total) {
      vehicle.pos = from + Math.sign(to - from) * travelled(length, speed, accel, vehicle.clock);
      return;
    }
    vehicle.clock -= total;
    vehicle.at = vehicle.to;
    vehicle.pos = to;
    vehicle.moving = false;
    onArrive(vehicle.at);
  }
}

function place(anchor: Pt, w: number, h: number, gap: number, boxes: Box[], vertical: "above" | "below", horizontal: "right" | "left", avoid: Pt[] = []) {
  const sides = [vertical, vertical === "above" ? "below" : "above", horizontal, horizontal === "right" ? "left" : "right"] as const;
  for (const box of boxes) {
    let best = null as Spot | null;
    let bestCover = Infinity;
    for (const side of sides) {
      let spot = null as Spot | null;
      if (side === "above" || side === "below") {
        const x = clamp(anchor.x - w / 2, box.l, box.r - w);
        const y = side === "above" ? anchor.y - gap - h : anchor.y + gap;
        if (y >= box.t && y + h <= box.b && box.r - box.l >= w) spot = { x, y, side };
      } else {
        const y = clamp(anchor.y - h / 2, box.t, box.b - h);
        const x = side === "right" ? anchor.x + gap : anchor.x - gap - w;
        if (x >= box.l && x + w <= box.r && box.b - box.t >= h) spot = { x, y, side };
      }
      if (!spot) continue;
      const cover = polylineCover(avoid, { l: spot.x - 4, t: spot.y - 4, r: spot.x + w + 4, b: spot.y + h + 4 });
      if (cover < bestCover - 8) {
        best = spot;
        bestCover = cover;
      }
    }
    if (best) return best;
  }
  const outer = boxes[boxes.length - 1] ?? { l: 0, t: 0, r: w, b: h };
  return { x: clamp(anchor.x - w / 2, outer.l, outer.r - w), y: clamp(anchor.y - gap - h, outer.t, outer.b - h), side: "above" as const };
}

function boundsFor(stage: HTMLElement): Box[] {
  const s = stage.getBoundingClientRect();
  const root = stage.closest("[data-slot=road-map-gallery]")?.getBoundingClientRect() ?? s;
  const loose = { l: root.left - s.left + 8, t: root.top - s.top + 8, r: root.right - s.left - 8, b: root.bottom - s.top - 8 };
  const wrap = stage.parentElement?.getBoundingClientRect() ?? s;
  const tight = { l: Math.max(loose.l, -10), t: Math.max(loose.t, Math.min(-14, wrap.top - s.top)), r: Math.min(loose.r, s.width + 10), b: Math.min(loose.b, Math.max(s.height + 14, wrap.bottom - s.top)) };
  return [tight, loose];
}

function segmentCover(a: Pt, b: Pt, box: Box) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let t0 = 0;
  let t1 = 1;
  const edge = (p: number, q: number) => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  if (!edge(-dx, a.x - box.l) || !edge(dx, box.r - a.x) || !edge(-dy, a.y - box.t) || !edge(dy, box.b - a.y)) return 0;
  return Math.max(0, t1 - t0) * Math.hypot(dx, dy);
}

function polylineCover(points: Pt[], box: Box) {
  let sum = 0;
  for (let i = 0; i + 1 < points.length; i++) sum += segmentCover(points[i]!, points[i + 1]!, box);
  return sum;
}

function labelSpots(st: JunctionGeo, ink: number): LabelSpot[] {
  const offset = 9 * ink + 8;
  if (st.out) return [{ dx: st.out.x, dy: st.out.y, offset: offset + 2, chip: true }];
  return [
    { dx: st.nx * st.side, dy: st.ny * st.side, offset, chip: false },
    { dx: -st.nx * st.side, dy: -st.ny * st.side, offset, chip: false },
  ];
}

function overlaps(a: Box, b: Box) {
  return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
}

function alignFor(dx: number, dy: number) {
  const ax = Math.abs(dx) < 0.3 ? -0.5 : dx > 0 ? 0 : -1;
  const ay = Math.abs(dy) < 0.3 ? -0.5 : dy > 0 ? 0 : -1;
  return { ax, ay };
}

export function RoadMapGallery({
  items,
  lines = [],
  eyebrow = "GETTING HERE · SAN FRANCISCO",
  heading = "Notable Road Junctions & Approaches to Flavoro",
  caption = "Select or hover any notable junction to view approach directions, street landmarks, and parking.",
  trainSpeed = 50,
  dwell = 1200,
  autoplay = false,
  interval = 2800,
  active: activeProp,
  onActiveChange,
  open: openProp,
  onOpenChange,
  labels = DEFAULT_LABELS,
  className,
  ...rest
}: RoadMapGalleryProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const stageRef = React.useRef(null as HTMLDivElement | null);
  const vehicleRefs = React.useRef([] as (SVGGElement | null)[]);
  const pulseRefs = React.useRef({} as { [id: string]: SVGCircleElement | null });
  const buttonRefs = React.useRef({} as { [id: string]: HTMLButtonElement | null });
  const labelRefs = React.useRef({} as { [id: string]: HTMLSpanElement | null });
  const vehicles = React.useRef([] as (Vehicle | null)[]);
  const press = React.useRef(null as { id: string; type: string; at: number } | null);
  const swipe = React.useRef({ id: -1, x: 0, y: 0, moved: false });
  const hovered = React.useRef(null as string | null);
  const viaHover = React.useRef(false);
  const lastRequest = React.useRef(undefined as string | null | undefined);
  const bubbleKey = React.useRef(0);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const [reduced, setReduced] = React.useState(false);
  const [activeState, setActiveState] = React.useState(null as string | null);
  const [openState, setOpenState] = React.useState(null as string | null);
  const [focusId, setFocusId] = React.useState(null as string | null);
  const [playing, setPlaying] = React.useState(autoplay);
  const [bubbles, setBubbles] = React.useState([] as BubbleItem[]);
  const [leaving, setLeaving] = React.useState(null as string | null);
  const [labelLayout, setLabelLayout] = React.useState({} as LabelLayout);

  const controlled = activeProp !== undefined;
  const shown = controlled ? activeProp : activeState;
  const openId = openProp !== undefined ? openProp : openState;
  const orientation: Orientation = size.w > 0 && size.w < PORTRAIT_BELOW ? "portrait" : "landscape";
  const view = VIEW[orientation];
  const scale = size.w ? size.w / view.w : 0.6;
  const ink = clamp(0.62 / scale, 1, 1.7);

  const lineCount = Math.min(MAX_LINES, Math.max(lines.length, 0, ...items.map((station) => Math.floor(station.line) + 1)));
  const groups = React.useMemo(() => {
    const out = Array.from({ length: lineCount }, () => [] as { station: RoadJunction; key: number }[]);
    items.forEach((station) => {
      const n = clamp(Math.floor(station.line) || 0, 0, Math.max(0, lineCount - 1));
      const list = out[n];
      if (list) list.push({ station, key: station.order ?? list.length });
    });
    return out.map((list) => list.map((entry, i) => ({ ...entry, i })).sort((a, b) => a.key - b.key || a.i - b.i).map((entry) => entry.station));
  }, [items, lineCount]);
  const geometry = React.useMemo(() => buildGeometry(orientation, groups, lines), [orientation, groups, lines]);
  const sequence = React.useMemo(() => geometry.lines.flatMap((line) => line.stations.map((st) => st.id)), [geometry]);
  const firstId = sequence[0] ?? null;
  const tabStop = (focusId && geometry.byId[focusId] ? focusId : null) ?? (shown && geometry.byId[shown] ? shown : null) ?? firstId;
  const activeGeo = shown ? geometry.byId[shown] ?? null : null;
  const openGeo = openId ? geometry.byId[openId] ?? null : null;

  const callbacks = React.useRef({ onActiveChange, onOpenChange });
  callbacks.current = { onActiveChange, onOpenChange };
  const live = React.useRef({ shown, openId, reduced, controlled, openControlled: openProp !== undefined, geometry });
  live.current = { shown, openId, reduced, controlled, openControlled: openProp !== undefined, geometry };

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  React.useEffect(() => setPlaying(autoplay), [autoplay]);

  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => setSize((old) => (old.w === stage.clientWidth && old.h === stage.clientHeight ? old : { w: stage.clientWidth, h: stage.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const setShown = React.useCallback((id: string | null) => {
    if (lastRequest.current === id && (live.current.controlled || live.current.shown === id)) return;
    lastRequest.current = id;
    if (!live.current.controlled) setActiveState(id);
    callbacks.current.onActiveChange?.(id);
  }, []);

  const requestOpen = React.useCallback((id: string | null) => {
    if (!live.current.openControlled) setOpenState(id);
    callbacks.current.onOpenChange?.(id);
  }, []);

  const stop = React.useCallback(() => setPlaying(false), []);

  React.useEffect(() => {
    if (!playing || reduced || openId !== null || sequence.length === 0) return;
    let timer = window.setTimeout(function advanceAutoplay() {
      const current = live.current.shown;
      const index = current === null ? 0 : (sequence.indexOf(current) + 1) % sequence.length;
      setShown(sequence[index] ?? null);
      timer = window.setTimeout(advanceAutoplay, interval);
    }, live.current.shown === null ? START_DELAY : interval);
    return () => window.clearTimeout(timer);
  }, [playing, reduced, openId, sequence, interval, setShown]);

  const [previousShown, setPreviousShown] = React.useState(shown);
  if (previousShown !== shown) {
    setPreviousShown(shown);
    setLeaving(previousShown && !shown && !reduced ? previousShown : null);
  }
  React.useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), 180);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const paintVehicle = React.useCallback((n: number) => {
    const node = vehicleRefs.current[n];
    const vehicle = vehicles.current[n];
    const line = live.current.geometry.lines[n];
    if (!node || !vehicle || !line) return;
    const p = pointAt(line.route, vehicle.pos);
    node.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${((p.angle * 180) / Math.PI).toFixed(2)})`);
  }, []);

  const arrive = React.useCallback((n: number, index: number) => {
    const st = live.current.geometry.lines[n]?.stations[index];
    if (!st || live.current.reduced) return;
    const pulse = pulseRefs.current[st.id];
    pulse?.animate([{ transform: "scale(1)", opacity: 0.7 }, { transform: "scale(2.8)", opacity: 0 }], { duration: 900, easing: "cubic-bezier(.2,.7,.3,1)" });
    const focus = live.current.shown ? live.current.geometry.byId[live.current.shown] : null;
    if (focus && (focus.id === st.id || focus.line !== st.line)) return;
    const key = ++bubbleKey.current;
    setBubbles((list) => [...list.filter((bubble) => bubble.id !== st.id), { key, id: st.id }]);
  }, []);

  React.useLayoutEffect(() => {
    vehicles.current = geometry.lines.map((line, n) => firstVehicle(n, line.stations.map((st) => st.distance), trainSpeed, live.current.reduced));
    geometry.lines.forEach((_, n) => paintVehicle(n));
    setBubbles([]);
  }, [geometry, paintVehicle, trainSpeed]);

  React.useEffect(() => {
    const states = vehicles.current;
    const held = openId ? geometry.byId[openId] ?? null : null;
    states.forEach((vehicle, n) => {
      if (!vehicle) return;
      const holding = !!held && held.line === n;
      if (holding && held) {
        vehicle.at = held.index;
        vehicle.to = held.index;
        vehicle.pos = held.distance;
        vehicle.moving = false;
        vehicle.clock = 0;
      }
      vehicle.hold = holding;
      paintVehicle(n);
    });
    if (reduced || trainSpeed <= 0 || openId !== null) return;
    const stops = geometry.lines.map((line) => line.stations.map((st) => st.distance));
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      states.forEach((vehicle, n) => {
        if (!vehicle) return;
        advance(vehicle, stops[n] ?? [], dt, trainSpeed, Math.max(0, dwell) / 1000, (index) => arrive(n, index));
        paintVehicle(n);
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [geometry, reduced, trainSpeed, dwell, openId, paintVehicle, arrive]);

  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage || !size.w || !size.h) return;
    const kx = size.w / geometry.w;
    const ky = size.h / geometry.h;
    const next: LabelLayout = {};
    geometry.lines.forEach((line) => {
      line.stations.forEach((st) => {
        const spots = labelSpots(st, ink);
        next[st.id] = { spot: 0, sx: 0, sy: 0 };
      });
    });
    setLabelLayout(next);
  }, [geometry, size.w, size.h, ink]);

  const openStation = (id: string) => {
    stop();
    setFocusId(id);
    setShown(id);
    requestOpen(id);
  };

  const step = (delta: number) => {
    if (!openGeo) return;
    const line = geometry.lines[openGeo.line];
    const next = line?.stations[clamp(openGeo.index + delta, 0, openGeo.count - 1)];
    if (!next || next.id === openGeo.id) return;
    setFocusId(next.id);
    setShown(next.id);
    requestOpen(next.id);
  };

  const lineOrder = geometry.lines.map((line) => line.index).sort((a, b) => Number(a === activeGeo?.line) - Number(b === activeGeo?.line));
  const kx = size.w ? size.w / geometry.w : 0;
  const ky = size.h ? size.h / geometry.h : 0;
  const cardGeo = activeGeo ?? (leaving ? geometry.byId[leaving] ?? null : null);
  const captionText = activeGeo
    ? `${activeGeo.station.title} — ${geometry.lines[activeGeo.line]?.name ?? ""}, ${activeGeo.station.date ? activeGeo.station.date : ""}`
    : caption;

  return (
    <section
      {...rest}
      data-slot="road-map-gallery"
      data-mode={orientation}
      data-active={shown ?? ""}
      data-open={openId ?? ""}
      className={cx("relative isolate w-full overflow-hidden bg-[#120f0d] text-[#f7f3ee] rounded-3xl border border-white/10 shadow-2xl p-6 sm:p-10", className)}
    >
      <header className="relative z-10 flex flex-col items-center gap-2 text-center pb-6">
        {eyebrow && <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-amber-500">{eyebrow}</p>}
        {heading && <h2 className="text-2xl font-serif sm:text-3xl font-semibold tracking-tight text-white">{heading}</h2>}
        <p className="text-xs text-stone-400 max-w-2xl">{captionText}</p>
      </header>

      <div data-stage-wrap className="relative z-20 px-2 sm:px-6">
        <div
          ref={stageRef}
          role="group"
          aria-label={heading ?? "Road approaches map"}
          className="relative mx-auto w-full max-w-[1180px] touch-pan-y select-none"
          style={{ aspectRatio: `${view.w} / ${view.h}` }}
        >
          <svg aria-hidden="true" viewBox={`0 0 ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <pattern id={`${uid}-road-grid`} width={30} height={30} patternUnits="userSpaceOnUse">
                <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={1} />
              </pattern>
              <radialGradient id={`${uid}-hearth-glow`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#f88a08" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#f88a08" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#f88a08" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width={view.w} height={view.h} fill={`url(#${uid}-road-grid)`} />

            {/* Roads */}
            {lineOrder.map((n) => {
              const line = geometry.lines[n]!;
              const dim = activeGeo !== null && activeGeo.line !== n;
              return (
                <g key={n} className={cx(TONE_TEXT[line.tone], !reduced && "transition-opacity duration-200")} style={{ opacity: dim ? 0.25 : 1 }}>
                  {/* Road Asphalt Casing */}
                  <path d={line.route.d} fill="none" stroke="#251f1a" strokeWidth={24 * ink} strokeLinecap="round" strokeLinejoin="round" />
                  {/* Road Surface */}
                  <path d={line.route.d} fill="none" stroke="#383029" strokeWidth={18 * ink} strokeLinecap="round" strokeLinejoin="round" />
                  {/* Road Center Dashed Line */}
                  <path d={line.route.d} fill="none" stroke="currentColor" strokeWidth={2.4 * ink} strokeDasharray="8 8" strokeLinecap="round" strokeLinejoin="round" />

                  {/* Junction Points */}
                  {line.stations.map((st) => {
                    const on = shown === st.id;
                    const isDest = st.isDestination;
                    return (
                      <g key={st.id} transform={`translate(${round(st.x)} ${round(st.y)})`}>
                        {isDest && (
                          <>
                            <circle cx={0} cy={0} r={44 * ink} fill={`url(#${uid}-hearth-glow)`} />
                            <circle cx={0} cy={0} r={28 * ink} fill="none" stroke="#f88a08" strokeWidth={1.5} opacity={0.6} className="animate-ping" />
                          </>
                        )}
                        <circle
                          ref={(node) => { pulseRefs.current[st.id] = node; }}
                          r={10 * ink}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={3 * ink}
                          opacity={0}
                        />
                        <circle
                          r={(on ? 12 : isDest ? 14 : 8) * ink}
                          className={isDest ? "fill-amber-500" : "fill-[#1c1714]"}
                          stroke={isDest ? "#ffffff" : "currentColor"}
                          strokeWidth={(on ? 5 : isDest ? 4 : 2.5) * ink}
                        />
                        {isDest && (
                          <text textAnchor="middle" dominantBaseline="central" fontSize={9 * ink} fontWeight={800} fill="#100c08">
                            742
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Vehicles on the road */}
                  {line.stations.length > 0 && (
                    <g ref={(node) => { vehicleRefs.current[n] = node; }}>
                      <rect x={-14 * ink} y={-6 * ink} width={28 * ink} height={12 * ink} rx={4 * ink} fill="#f88a08" stroke="#ffffff" strokeWidth={2 * ink} />
                      <circle cx={-5 * ink} cy={-5 * ink} r={1.5 * ink} fill="#ffffff" />
                      <circle cx={5 * ink} cy={-5 * ink} r={1.5 * ink} fill="#ffffff" />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Interactive Junction Buttons & Labels */}
          {geometry.lines.map((line) => {
            const dim = activeGeo !== null && activeGeo.line !== line.index;
            return (
              <div key={line.index} className={cx("pointer-events-none absolute inset-0", !reduced && "transition-opacity duration-200")} style={{ opacity: dim ? 0.3 : 1 }}>
                {line.stations.map((st) => {
                  const on = shown === st.id;
                  const isDest = st.isDestination;
                  return (
                    <React.Fragment key={st.id}>
                      <span
                        ref={(node) => { labelRefs.current[st.id] = node; }}
                        className={cx(
                          "absolute block w-max max-w-[10rem] text-[11px] leading-tight font-medium -translate-x-1/2 mt-3 select-none pointer-events-none",
                          isDest ? "text-amber-400 font-bold tracking-wider" : on ? "text-white font-semibold" : "text-stone-300"
                        )}
                        style={{ left: `${(st.x / view.w) * 100}%`, top: `${(st.y / view.h) * 100}%` }}
                      >
                        {isDest ? "★ FLAVORO HEARTH" : st.station.title}
                      </span>

                      <button
                        ref={(node) => { buttonRefs.current[st.id] = node; }}
                        type="button"
                        aria-label={`${st.station.title}, ${line.name}`}
                        className="group pointer-events-auto absolute size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-none"
                        style={{ left: `${(st.x / view.w) * 100}%`, top: `${(st.y / view.h) * 100}%`, zIndex: on ? 10 : 2 }}
                        onPointerEnter={() => { stop(); flushSync(() => setShown(st.id)); }}
                        onClick={() => openStation(st.id)}
                      >
                        <span aria-hidden="true" className="absolute inset-[6px] rounded-full ring-amber-500/80 ring-offset-2 ring-offset-stone-900 group-focus-visible:ring-2" />
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })}

          {size.w > 0 && cardGeo && (
            <Card
              key={cardGeo.id}
              station={cardGeo}
              line={geometry.lines[cardGeo.line]!}
              anchor={{ x: cardGeo.x * kx, y: cardGeo.y * ky }}
              ring={12 * ink * kx}
              center={{ x: size.w / 2, y: size.h / 2 }}
              avoid={[]}
              stageRef={stageRef}
              reduced={reduced}
              leaving={!activeGeo}
            />
          )}
        </div>
      </div>

      {/* Corridor Legend & Destination Highlight */}
      <div className="relative z-10 flex flex-col items-center gap-4 pt-6 border-t border-white/10 mt-6 text-center">
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
          {geometry.lines.map((line) => (
            <div key={line.index} className="flex items-center gap-2">
              <span className={cx("size-3 rounded-full", TONE_BG[line.tone])} />
              <span className="font-semibold text-white">{line.name}</span>
              <span className="text-stone-400">({line.stations.length} junctions)</span>
            </div>
          ))}
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs">
          <span className="size-2 rounded-full bg-amber-500 animate-ping" />
          <span><b>Destination:</b> Flavoro Hearth · 742 Emberwood Lane (Franklin &amp; Fell), Hayes Valley, SF</span>
        </div>
      </div>

      {openGeo && (
        <StationDialog
          uid={uid}
          station={openGeo}
          line={geometry.lines[openGeo.line]!}
          labels={labels}
          reduced={reduced}
          onStep={step}
          onClose={() => requestOpen(null)}
        />
      )}
    </section>
  );
}

function Card({ station, line, anchor, ring, center, stageRef, reduced, leaving }: {
  station: JunctionGeo;
  line: LineGeo;
  anchor: Pt;
  ring: number;
  center: Pt;
  avoid: Pt[];
  stageRef: { current: HTMLDivElement | null };
  reduced: boolean;
  leaving: boolean;
}) {
  const outer = React.useRef(null as HTMLDivElement | null);
  const st = station.station;

  React.useLayoutEffect(() => {
    const node = outer.current;
    const stage = stageRef.current;
    if (!node || !stage) return;
    const w = CARD_W;
    const h = 175;
    const spot = place(anchor, w, h, ring + 10, boundsFor(stage), anchor.y > center.y ? "above" : "below", anchor.x < center.x ? "right" : "left");
    node.style.left = `${spot.x}px`;
    node.style.top = `${spot.y}px`;
  }, [anchor.x, anchor.y, ring, center.x, center.y, stageRef]);

  return (
    <div ref={outer} aria-hidden="true" className={cx("pointer-events-none absolute left-0 top-0 z-30 transition-opacity duration-200", leaving ? "opacity-0" : "opacity-100")}>
      <div className="relative rounded-2xl border border-white/20 bg-[#1c1613] p-2 text-stone-200 shadow-2xl" style={{ width: CARD_W }}>
        <img src={st.image} alt="" className="h-[105px] w-[170px] rounded-xl object-cover bg-stone-800" onError={(e) => { (e.target as HTMLImageElement).src = "/images/restaurant-interior.jpg"; }} />
        <div className="px-1 pt-2 pb-1 text-left">
          <p className="text-xs font-bold text-white leading-tight">{st.title}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-400 font-medium">
            <span className={cx("size-2 rounded-full", TONE_BG[line.tone])} />
            <span className="truncate">{[st.label, st.date].filter(Boolean).join(" · ") || line.name}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function StationDialog({ station, line, labels, onStep, onClose }: {
  uid: string;
  station: JunctionGeo;
  line: LineGeo;
  labels: RoadMapGalleryLabels;
  reduced: boolean;
  onStep: (delta: number) => void;
  onClose: () => void;
}) {
  const st = station.station;
  return createPortal(
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-white/20 bg-[#1a1512] text-white shadow-2xl">
        <div className="grid md:grid-cols-2">
          <div className="relative aspect-[16/11] md:aspect-auto md:h-full bg-stone-900">
            <img src={st.image} alt={st.title} className="size-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = "/images/restaurant-interior.jpg"; }} />
          </div>
          <div className="flex flex-col gap-3 p-6 sm:p-7">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-500">
              <span className={cx("size-2.5 rounded-full", TONE_BG[line.tone])} />
              {line.name}
            </p>
            <h3 className="text-2xl font-serif font-bold text-white">{st.title}</h3>
            {(st.label || st.date) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {st.label && <span className="rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-400 px-2.5 py-0.5">{st.label}</span>}
                {st.date && <span className="text-stone-400">{st.date}</span>}
              </div>
            )}
            {st.description && <p className="text-xs leading-relaxed text-stone-300">{st.description}</p>}
            <div className="mt-auto flex items-center gap-2 pt-4">
              <button type="button" disabled={station.index === 0} onClick={() => onStep(-1)} className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-40">
                {labels.previous}
              </button>
              <button type="button" disabled={station.index === station.count - 1} onClick={() => onStep(1)} className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-40">
                {labels.next}
              </button>
            </div>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label={labels.close} className="absolute right-3 top-3 size-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black">
          ✕
        </button>
      </div>
    </div>,
    document.body
  );
}

export default RoadMapGallery;
