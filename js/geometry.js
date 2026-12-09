// ============================================================
//  GEOMETRY ENGINE  (all units mm, y axis points down)
// ============================================================
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;

class Path {
  constructor() { this.ops = []; }
  M(x, y) { this.ops.push(['M', x, y]); return this; }
  L(x, y) { this.ops.push(['L', x, y]); return this; }
  C(a, b, c, d, e, f) { this.ops.push(['C', a, b, c, d, e, f]); return this; }
  Z() { this.ops.push(['Z']); return this; }
  // circular arc from angle a0 to a1 (radians, sign = direction), as cubic beziers
  arc(cx, cy, r, a0, a1, first) {
    const sx = cx + r * Math.cos(a0), sy = cy + r * Math.sin(a0);
    if (first === 'M') this.M(sx, sy); else if (first !== false) this.L(sx, sy);
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
    const d = (a1 - a0) / n, k = 4 / 3 * Math.tan(d / 4);
    for (let i = 0; i < n; i++) {
      const t1 = a0 + d * i, t2 = t1 + d;
      const x1 = cx + r * Math.cos(t1), y1 = cy + r * Math.sin(t1);
      const x2 = cx + r * Math.cos(t2), y2 = cy + r * Math.sin(t2);
      this.C(x1 - k * r * Math.sin(t1), y1 + k * r * Math.cos(t1),
             x2 + k * r * Math.sin(t2), y2 - k * r * Math.cos(t2), x2, y2);
    }
    return this;
  }
  moved(dx, dy) {
    const p = new Path();
    p.ops = this.ops.map(o => o[0] === 'Z' ? ['Z'] : [o[0], ...o.slice(1).map((v, i) => v + (i % 2 ? dy : dx))]);
    return p;
  }
  mirrorX(c) {
    const p = new Path();
    p.ops = this.ops.map(o => o[0] === 'Z' ? ['Z'] : [o[0], ...o.slice(1).map((v, i) => i % 2 ? v : c - v)]);
    return p;
  }
  svg() {
    const f = v => +v.toFixed(3);
    return this.ops.map(o => o[0] + (o.length > 1 ? o.slice(1).map(f).join(' ') : '')).join('');
  }
}

const pt = (x, y, r = 0) => ({ x, y, r });
const arcItem = (cx, cy, r, a0, a1) => ({ arc: 1, cx, cy, r, a0, a1 });
const bzItem = (x0, y0, segs) => ({ bz: 1, x0, y0, segs });
const itStart = i => i.arc ? { x: i.cx + i.r * Math.cos(i.a0), y: i.cy + i.r * Math.sin(i.a0) } : i.bz ? { x: i.x0, y: i.y0 } : i;
const itEnd = i => i.arc ? { x: i.cx + i.r * Math.cos(i.a1), y: i.cy + i.r * Math.sin(i.a1) } : i.bz ? { x: i.segs[i.segs.length - 1][4], y: i.segs[i.segs.length - 1][5] } : i;
// half-ellipse notch cut into an edge at y = 0 (dips into +y), traversed left to right
function notchItem(cx, w, d) {
  const k = 0.5523, a = w / 2;
  return bzItem(cx - a, 0, [[cx - a, k * d, cx - k * a, d, cx, d], [cx + k * a, d, cx + a, k * d, cx + a, 0]]);
}

// Polygon/polyline with optional rounded corners (r on each point) and embedded arcs
function poly(items, closed = true) {
  const it = [];
  for (const i of items) {
    const last = it[it.length - 1];
    if (last && !i.arc && !last.arc && !i.bz && !last.bz && Math.hypot(i.x - last.x, i.y - last.y) < 1e-6) { last.r = Math.max(last.r || 0, i.r || 0); continue; }
    it.push((i.arc || i.bz) ? i : pt(i.x, i.y, i.r || 0));
  }
  if (closed && it.length > 2) {
    const f = it[0], l = it[it.length - 1];
    if (!f.arc && !l.arc && !f.bz && !l.bz && Math.hypot(f.x - l.x, f.y - l.y) < 1e-6) { f.r = Math.max(f.r, l.r); it.pop(); }
  }
  const p = new Path(); let started = false;
  const go = (x, y) => { if (!started) { p.M(x, y); started = true; } else p.L(x, y); };
  const n = it.length;
  for (let k = 0; k < n; k++) {
    const i = it[k];
    if (i.arc) { const s = itStart(i); go(s.x, s.y); p.arc(i.cx, i.cy, i.r, i.a0, i.a1, false); continue; }
    if (i.bz) { go(i.x0, i.y0); for (const s of i.segs) p.C(...s); continue; }
    const hasPrev = closed || k > 0, hasNext = closed || k < n - 1;
    if (i.r > 0 && hasPrev && hasNext) {
      const A = itEnd(it[(k - 1 + n) % n]), B = itStart(it[(k + 1) % n]);
      const ax = A.x - i.x, ay = A.y - i.y, bx = B.x - i.x, by = B.y - i.y;
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la > 1e-6 && lb > 1e-6) {
        const ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb;
        const th = Math.acos(clamp(ux * vx + uy * vy, -1, 1));
        if (th > 1e-3 && th < Math.PI - 1e-3) {
          let r = i.r, d = r / Math.tan(th / 2);
          const dm = Math.min(la, lb) * 0.5;
          if (d > dm) { d = dm; r = d * Math.tan(th / 2); }
          const t1x = i.x + ux * d, t1y = i.y + uy * d, t2x = i.x + vx * d, t2y = i.y + vy * d;
          const h = 4 / 3 * Math.tan((Math.PI - th) / 4) * r;
          go(t1x, t1y);
          p.C(t1x - ux * h, t1y - uy * h, t2x - vx * h, t2y - vy * h, t2x, t2y);
          continue;
        }
      }
    }
    go(i.x, i.y);
  }
  if (closed) p.Z();
  return p;
}
const seg = (x1, y1, x2, y2) => new Path().M(x1, y1).L(x2, y2);
const circle = (cx, cy, r) => new Path().arc(cx, cy, r, 0, 2 * Math.PI, 'M').Z();
const rect = (x0, y0, x1, y1, r = 0) => poly([pt(x0, y0, r), pt(x1, y0, r), pt(x1, y1, r), pt(x0, y1, r)]);
function shrinkPoly(points, d) {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length, cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  return poly(points.map(p => { const dx = p.x - cx, dy = p.y - cy, l = Math.hypot(dx, dy) || 1, f = Math.max(0, (l - d) / l); return pt(cx + dx * f, cy + dy * f); }));
}
// On-dieline measurement annotations: a dimension arrow between two points, or a pointer label at a spot
const dimA = (A, k, x1, y1, x2, y2) => A.push({ k, t: 'd', x1, y1, x2, y2 });
const labA = (A, k, x, y) => A.push({ k, t: 'l', x, y });
// Offset between two points (not a line length): extension lines from both points to a dimension line.
// axis 'x' = horizontal distance, dimension line at y = at; axis 'y' = vertical distance, dimension line at x = at.
// off = extra screen-pixel offset of the dimension line (sign = direction).
const gapA = (A, k, axis, x1, y1, x2, y2, at, off = 0) => A.push({ k, t: 'g', axis, x1, y1, x2, y2, at, off });
const W = (msg, keys) => ({ msg, keys });
const newPart = name => ({ name, outline: null, inner: [], cut: [], score: [], perf: [], glue: [] });
function movePart(P, dx, dy) {
  const m = a => a.map(p => p.moved(dx, dy));
  return { name: P.name, outline: P.outline.moved(dx, dy), inner: m(P.inner), cut: m(P.cut), score: m(P.score), perf: m(P.perf), glue: m(P.glue) };
}
function pathBounds(p, b) {
  let cx = 0, cy = 0, sx = 0, sy = 0;
  const add = (x, y) => { if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; };
  for (const o of p.ops) {
    if (o[0] === 'M') { cx = sx = o[1]; cy = sy = o[2]; add(cx, cy); }
    else if (o[0] === 'L') { cx = o[1]; cy = o[2]; add(cx, cy); }
    else if (o[0] === 'C') {
      for (let s = 1; s <= 10; s++) {
        const t = s / 10, u = 1 - t;
        add(u * u * u * cx + 3 * u * u * t * o[1] + 3 * u * t * t * o[3] + t * t * t * o[5],
            u * u * u * cy + 3 * u * u * t * o[2] + 3 * u * t * t * o[4] + t * t * t * o[6]);
      }
      cx = o[5]; cy = o[6];
    } else { cx = sx; cy = sy; }
  }
  return b;
}
function partsBounds(parts) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const P of parts) for (const p of [P.outline, ...P.inner, ...P.cut, ...P.score, ...P.perf, ...P.glue]) pathBounds(p, b);
  return { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 };
}
// Flap on an edge P0->P1 (clockwise traversal): depth D, side angle ang (90 = square), tip corner radius r.
// Depth is always honoured; if the sides would cross, the flap becomes a pointed (rounded) triangle.
function flapPts(x0, y0, x1, y1, D, ang, r) {
  const ex = x1 - x0, ey = y1 - y0, E = Math.hypot(ex, ey), ux = ex / E, uy = ey / E, nx = uy, ny = -ux;
  if (D <= 0) return [pt(x0, y0)];
  const s = ang >= 89.99 ? 0 : D / Math.tan(ang * D2R);
  if (2 * s >= E - 0.5) return [pt(x0, y0), pt(x0 + ex / 2 + nx * D, y0 + ey / 2 + ny * D, r)];
  return [pt(x0, y0), pt(x0 + nx * D + ux * s, y0 + ny * D + uy * s, r), pt(x1 + nx * D - ux * s, y1 + ny * D - uy * s, r)];
}
