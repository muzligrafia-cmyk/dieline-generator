// ============================================================
//  FOLD 3D — turns a flat dieline part into foldable panels
//  1. flattens the cut outline and the crease lines into straight segments
//  2. splits the blank into panels wherever creases cross it
//  3. finds the hinges (creases with a panel on each side) and builds a fold tree
//  4. computes where every panel sits for any fold progress 0…1
//  No browser or three.js needed here, so it can be tested in Node.
//  Net coordinates: x right, y down (as drawn); z = x × y points away from the
//  printed side, so folding towards +z keeps the printed side outside.
// ============================================================
const Fold3D = (() => {
  const EPS = 1e-6, KEY = p => Math.round(p.x * 500) + ',' + Math.round(p.y * 500);

  // --- path → polylines ---
  function flatten(path, maxSeg = 2) {
    const subs = []; let cur = null, last = null;
    for (const o of path.ops) {
      if (o[0] === 'M') { cur = [{ x: o[1], y: o[2] }]; subs.push(cur); last = cur[0]; }
      else if (o[0] === 'L') { last = { x: o[1], y: o[2] }; cur.push(last); }
      else if (o[0] === 'C') {
        const p0 = last, p1 = { x: o[1], y: o[2] }, p2 = { x: o[3], y: o[4] }, p3 = { x: o[5], y: o[6] };
        const L = Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2.x - p1.x, p2.y - p1.y) + Math.hypot(p3.x - p2.x, p3.y - p2.y);
        const n = Math.max(2, Math.min(24, Math.ceil(L / maxSeg)));
        for (let i = 1; i <= n; i++) {
          const t = i / n, u = 1 - t;
          cur.push({ x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x, y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y });
        }
        last = p3;
      } else if (o[0] === 'Z') { if (cur && cur.length > 2 && KEY(cur[0]) !== KEY(cur[cur.length - 1])) cur.push({ ...cur[0] }); cur.closed = true; }
    }
    return subs.map(s => s.filter((p, i) => i === 0 || KEY(p) !== KEY(s[i - 1])));
  }
  const area = ps => { let a = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length]; a += p.x * q.y - q.x * p.y; } return a / 2; };
  const cen = ps => { let a = 0, x = 0, y = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length], c = p.x * q.y - q.x * p.y; a += c; x += (p.x + q.x) * c; y += (p.y + q.y) * c; } return Math.abs(a) < 1e-9 ? ps[0] : { x: x / (3 * a), y: y / (3 * a) }; };
  const inside = (p, ps) => { let s = false; for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) { const a = ps[i], b = ps[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) s = !s; } return s; };
  function nearestOnSeg(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L2, 0, 1); return { x: a.x + dx * t, y: a.y + dy * t, t }; }

  // --- split one part into panels and hinges ---
  function analyse(P) {
    const outlines = flatten(P.outline).filter(s => s.length > 2);
    if (!outlines.length) return null;
    const outer = outlines.reduce((a, b) => Math.abs(area(b)) > Math.abs(area(a)) ? b : a);
    const cutSegs = [];
    for (let i = 0; i < outer.length - 1; i++) cutSegs.push([outer[i], outer[i + 1]]);
    if (KEY(outer[0]) !== KEY(outer[outer.length - 1])) cutSegs.push([outer[outer.length - 1], outer[0]]);
    // creases (straight pieces); snap loose ends onto the outline / other creases
    let scoreSegs = [];
    P.score.forEach((s, si) => flatten(s, 1.5).forEach(pl => { for (let i = 0; i < pl.length - 1; i++) scoreSegs.push({ a: { ...pl[i] }, b: { ...pl[i + 1] }, id: si }); }));
    scoreSegs = scoreSegs.filter(s => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) > 0.05);
    const snapTargets = () => [...cutSegs, ...scoreSegs.map(s => [s.a, s.b])];
    for (const s of scoreSegs) for (const end of ['a', 'b']) {
      const p = s[end]; let best = null, bd = 0.9;
      if (cutSegs.some(([a, b]) => { const q = nearestOnSeg(p, a, b); return Math.hypot(q.x - p.x, q.y - p.y) < 1e-6; })) continue;   // already on the edge
      for (const [a, b] of snapTargets()) { if ((a === s.a && b === s.b)) continue; const q = nearestOnSeg(p, a, b), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd && d > 1e-9) { bd = d; best = q; } }
      if (best) { p.x = best.x; p.y = best.y; }
    }
    // creases that stop just short of the outline (tuck shoulders, lock slits): extend them to the edge
    const cutList = [...cutSegs, ...P.cut.flatMap(c => flatten(c).flatMap(pl => pl.slice(0, -1).map((q, i) => [q, pl[i + 1]])))];
    const touches = p => [...cutList, ...scoreSegs.map(s => [s.a, s.b])].some(([a, b]) => { const q = nearestOnSeg(p, a, b); return Math.hypot(q.x - p.x, q.y - p.y) < 0.05 && !(a === p || b === p); });
    for (const s of scoreSegs) for (const [end, other] of [['a', 'b'], ['b', 'a']]) {
      const p = s[end], o = s[other]; if (touches(p)) continue;
      const dx = p.x - o.x, dy = p.y - o.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      let bt = 12;
      for (const [a, b] of cutList) {
        const sx = b.x - a.x, sy = b.y - a.y, den = ux * sy - uy * sx; if (Math.abs(den) < 1e-12) continue;
        const qx = a.x - p.x, qy = a.y - p.y, t = (qx * sy - qy * sx) / den, u = (qx * uy - qy * ux) / den;
        if (t > 1e-6 && t < bt && u >= -1e-6 && u <= 1 + 1e-6) bt = t;
      }
      if (bt < 12) { p.x += ux * bt; p.y += uy * bt; }
    }
    // all segments, split at every crossing
    const segs = cutList.map(([a, b]) => ({ a, b, kind: 'cut' })).concat(scoreSegs.map(s => ({ a: s.a, b: s.b, kind: 'score', id: s.id })));
    const cuts = segs.map(() => [0, 1]);
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      if (segs[i].kind === 'cut' && segs[j].kind === 'cut') continue;
      const A = segs[i], B = segs[j], rx = A.b.x - A.a.x, ry = A.b.y - A.a.y, sx = B.b.x - B.a.x, sy = B.b.y - B.a.y, den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-12) continue;
      const qx = B.a.x - A.a.x, qy = B.a.y - A.a.y, t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den, tl = 1e-4;
      if (t < -tl || t > 1 + tl || u < -tl || u > 1 + tl) continue;
      cuts[i].push(clamp(t, 0, 1)); cuts[j].push(clamp(u, 0, 1));
    }
    const V = new Map(), vid = p => { const k = KEY(p); if (!V.has(k)) V.set(k, { id: V.size, x: p.x, y: p.y, out: [] }); return V.get(k); };
    const edges = [];
    segs.forEach((s, i) => {
      const L = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) || 1, tol = 1e-4 / L;   // merge split points closer than 0.1 µm, whatever the edge length
      const ts = cuts[i].slice().sort((a, b) => a - b).filter((t, k, arr) => k === 0 || t - arr[k - 1] > tol);
      for (let k = 0; k < ts.length - 1; k++) {
        const p = { x: s.a.x + (s.b.x - s.a.x) * ts[k], y: s.a.y + (s.b.y - s.a.y) * ts[k] }, q = { x: s.a.x + (s.b.x - s.a.x) * ts[k + 1], y: s.a.y + (s.b.y - s.a.y) * ts[k + 1] };
        const u = vid(p), v = vid(q); if (u === v) continue;
        if (edges.some(e => (e.u === u && e.v === v) || (e.u === v && e.v === u))) continue;
        edges.push({ u, v, kind: s.kind, id: s.id });
      }
    });
    // half-edge face tracing
    const H = [];
    edges.forEach((e, i) => { const h1 = { from: e.u, to: e.v, e: i }, h2 = { from: e.v, to: e.u, e: i }; h1.twin = h2; h2.twin = h1; H.push(h1, h2); e.u.out.push(h1); e.v.out.push(h2); });
    for (const v of V.values()) v.out.sort((a, b) => Math.atan2(a.to.y - v.y, a.to.x - v.x) - Math.atan2(b.to.y - v.y, b.to.x - v.x));
    const faces = [];
    for (const h of H) {
      if (h.face !== undefined) continue;
      const loop = [], fi = faces.length; let g = h, guard = 0;
      while (g.face === undefined && guard++ < 20000) {
        g.face = fi; loop.push(g);
        const v = g.to, outs = v.out, k = outs.indexOf(g.twin);
        g = outs[(k - 1 + outs.length) % outs.length];
      }
      faces.push({ hs: loop, pts: loop.map(x => ({ x: x.from.x, y: x.from.y })) });
    }
    faces.forEach(f => { f.area = area(f.pts); });
    // interior faces share one orientation; the outer boundary has the other sign
    const sign = Math.sign(area(outer.map(p => p))) || 1, total = Math.abs(area(outer));
    const panels = faces.filter(f => Math.sign(f.area) !== 0 && Math.abs(f.area) > 0.5 && !(Math.abs(Math.abs(f.area) - total) < 0.5 && f.hs.every(h => edges[h.e].kind === 'cut')));
    // keep the orientation that the panels actually have (the outer face is the odd one out)
    const s0 = panels.reduce((s, f) => s + Math.sign(f.area), 0) >= 0 ? 1 : -1;
    let good = panels.filter(f => Math.sign(f.area) === s0);
    if (!good.length) good = faces.filter(f => Math.abs(f.area) > 0.5).slice(0, 1);   // no creases at all: the whole blank is one panel
    good.forEach((f, i) => { f.idx = i; f.c = cen(f.pts); f.A = Math.abs(f.area); });
    // panels that carry a glue area
    for (const gp of P.glue) for (const pl of flatten(gp)) { if (pl.length < 3) continue; const c = cen(pl), f = good.find(g => inside(c, g.pts)); if (f) f.glue = true; }
    // holes (windows, hand holes) go into the panel that contains them
    for (const ip of P.inner) for (const pl of flatten(ip)) { if (pl.length < 3) continue; const c = cen(pl), f = good.find(g => inside(c, g.pts)); if (f) (f.holes = f.holes || []).push(pl); }
    // hinges
    const hinge = new Map();
    for (const f of good) for (const h of f.hs) {
      const e = edges[h.e]; if (e.kind !== 'score') continue;
      const g = good.find(x => x.hs.includes(h.twin)); if (!g || g === f) continue;
      const k = f.idx < g.idx ? f.idx + '-' + g.idx : g.idx + '-' + f.idx;
      if (!hinge.has(k)) hinge.set(k, { f1: Math.min(f.idx, g.idx), f2: Math.max(f.idx, g.idx), pts: [] });
      hinge.get(k).pts.push({ x: h.from.x, y: h.from.y }, { x: h.to.x, y: h.to.y });
    }
    const hinges = [...hinge.values()].map(h => {
      // the hinge axis = the longest span of its crease pieces
      let a = h.pts[0], b = h.pts[1], best = -1;
      for (const p of h.pts) for (const q of h.pts) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d > best) { best = d; a = p; b = q; } }
      return { f1: h.f1, f2: h.f2, a, b, len: best };
    }).filter(h => h.len > 0.3);
    return { panels: good, hinges, outer };
  }

  // --- fold tree ---
  function tree(net, rootIdx, skip) {
    const { panels, hinges } = net, n = panels.length;
    const root = rootIdx ?? panels.reduce((a, b) => b.A > a.A ? b : a).idx;
    const par = new Array(n).fill(-1), depth = new Array(n).fill(-1), via = new Array(n).fill(null), order = [root];
    depth[root] = 0;
    // hinges the rules ask to avoid are only used when nothing else reaches a panel
    for (const pass of skip ? [true, false] : [false]) for (let qi = 0; qi < order.length; qi++) {
      const f = order[qi];
      // longer hinges first so walls attach before small flaps
      const hs = hinges.filter(h => (h.f1 === f || h.f2 === f) && !(pass && skip(h))).sort((a, b) => b.len - a.len);
      for (const h of hs) { const g = h.f1 === f ? h.f2 : h.f1; if (depth[g] >= 0) continue; depth[g] = depth[f] + 1; par[g] = f; via[g] = h; order.push(g); }
    }
    // orient each hinge axis so that a positive angle swings the child to +z
    for (const g of order) {
      const h = via[g]; if (!h) continue;
      let ux = h.b.x - h.a.x, uy = h.b.y - h.a.y; const L = Math.hypot(ux, uy); ux /= L; uy /= L;
      const c = panels[g].c, vx = c.x - h.a.x, vy = c.y - h.a.y;
      if (ux * vy - uy * vx < 0) { ux = -ux; uy = -uy; }
      panels[g].axis = { p: h.a, u: [ux, uy, 0] };
    }
    const maxD = Math.max(...depth);
    return { root, par, depth, order, maxD, reachable: order.length, total: n };
  }

  // --- 3×4 matrices (rotation + translation) ---
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  function mul(A, B) {   // A·B
    const r = new Array(12);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) r[i * 4 + j] = A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j];
      r[i * 4 + 3] = A[i * 4] * B[3] + A[i * 4 + 1] * B[7] + A[i * 4 + 2] * B[11] + A[i * 4 + 3];
    }
    return r;
  }
  function rotAbout(p, u, th) {   // rotation by th around the line through p with direction u
    const [x, y, z] = u, c = Math.cos(th), s = Math.sin(th), C = 1 - c;
    const R = [c + x * x * C, x * y * C - z * s, x * z * C + y * s, 0, y * x * C + z * s, c + y * y * C, y * z * C - x * s, 0, z * x * C - y * s, z * y * C + x * s, c + z * z * C, 0];
    const px = p.x, py = p.y, pz = 0;
    R[3] = px - (R[0] * px + R[1] * py + R[2] * pz); R[7] = py - (R[4] * px + R[5] * py + R[6] * pz); R[11] = pz - (R[8] * px + R[9] * py + R[10] * pz);
    return R;
  }
  const apply = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3], M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7], M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11]];

  // fold every panel: progress 0…1, target angle per panel (degrees), staggered by depth
  function pose(net, T, progress, angleOf) {
    const raw = progress;
    if (T.settle) progress = clamp(progress / (1 - T.settle), 0, 1);   // the last stretch is kept for the paper settling (bags)
    const M = new Array(net.panels.length).fill(null);
    M[T.root] = I();
    // every fold belongs to a stage; stages run one after the other (slightly overlapping)
    // keyframed folds (T.track) follow their own timeline over [0, w0]; the staged folds share the rest
    const w0 = T.trackEnd || 0, pr = w0 ? clamp((progress - w0) / (1 - w0), 0, 1) : progress;
    const stages = [...new Set(T.order.filter(g => g !== T.root && !(T.track && T.track[g])).map(g => T.stage[g]))].sort((a, b) => a - b);
    const k = Math.max(1, stages.length), win = Math.min(0.55, 1.35 / k), step = k > 1 ? (1 - win) / (k - 1) : 0;
    for (const g of T.order) {
      if (g === T.root) continue;
      const pnl = net.panels[g];
      const tk = T.track && T.track[g];
      if (tk) {   // keyframes [[time, angle], …] on the whole-animation clock, smoothed between keys
        let a = tk[0][1];
        for (let i = 1; i < tk.length; i++) { const [t0, a0] = tk[i - 1], [t1, a1] = tk[i]; if (progress >= t1) { a = a1; continue; } if (progress > t0) { let e = (progress - t0) / (t1 - t0); e = e * e * (3 - 2 * e); a = a0 + (a1 - a0) * e; } break; }
        (T.ang || (T.ang = []))[g] = a; (T.L || (T.L = []))[g] = rotAbout(pnl.axis.p, pnl.axis.u, a * D2R); M[g] = mul(M[T.par[g]], T.L[g]); continue;
      }
      const s = stages.indexOf(T.stage[g]) * step;
      let k = clamp((pr - s) / win, 0, 1); k = k * k * (3 - 2 * k);
      // overshoot: swing past the target and settle back (snap-lock flaps); bump: fold part-way and back (auto-bottom diagonals)
      const os = T.over ? T.over[g] : 0, bp = T.bump ? T.bump[g] : 0;
      const ang = (angleOf(g) * k + os * Math.pow(Math.sin(Math.PI * k), 2) * k * 1.6 + bp * Math.sin(Math.PI * k)) * D2R;
      (T.ang || (T.ang = []))[g] = ang / D2R;
      // flat (180°) folds: lift the panel by whole board thicknesses so stacked layers don't pass through each other
      const lift = (T.lift && T.lift[g]) ? T.lift[g] * (T.t || 0.3) * k : 0;
      (T.L || (T.L = []))[g] = lift ? mul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, lift], rotAbout(pnl.axis.p, pnl.axis.u, ang)) : rotAbout(pnl.axis.p, pnl.axis.u, ang);
      M[g] = mul(M[T.par[g]], T.L[g]);
    }
    // panels that close a loop (fan triangles, block-bottom corners) are solved every frame, so they never tear away;
    // when that alone can't close the gap, the panel they hang from is moved too (a linked mechanism, e.g. a bag bottom)
    if (T.relaxTable) {   // linked mechanism: replay the path worked out when the model was built
      const N = T.relaxTable.length - 1, x = clamp(raw, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i, A = T.relaxTable[i], B = T.relaxTable[i + 1];
      const th = A.map((a, k) => a + (B[k] - a) * f), isVar = new Map(T.relax.map((g, k) => [g, k]));
      for (const g of T.order) { if (g === T.root || !M[g]) continue; const k = isVar.get(g), pn = net.panels[g];
        M[g] = mul(M[T.par[g]], k === undefined ? T.L[g] : rotAbout(pn.axis.p, pn.axis.u, th[k] * D2R)); }
    } else if (T.relax && T.relax.length) relax(net, T, M, progress);
    if (T.closeInfo && !T.relax) {
      const errOf = (g, ci, A) => [ci.h.a, ci.h.b].reduce((s, q) => { const p1 = apply(A, [q.x, q.y, 0]), p2 = apply(M[ci.o], [q.x, q.y, 0]); return s + Math.hypot(p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]); }, 0);
      const solveLeaf = (g, ci, quick) => {
        const pnl = net.panels[g], P = M[T.par[g]], at = a => mul(P, rotAbout(pnl.axis.p, pnl.axis.u, a * D2R)), err = a => errOf(g, ci, at(a));
        let best = ci.prev, be = err(best);
        const scan = (from, to, st) => { for (let a = from; a <= to; a += st) { const e = err(a); if (e < be - 1e-9) { be = e; best = a; } } };
        scan(best - 30, best + 30, quick ? 6 : 2); if (be > 1 && !quick) scan(-180, 180, 3);
        for (let st = quick ? 2 : 1; st > (quick ? 0.2 : 0.01); st /= 2) for (const a of [best - st, best + st]) { const e = err(a); if (e < be) { be = e; best = a; } }
        ci.prev = best; M[g] = at(best); return be; };
      const groups = new Map();
      for (const [g, ci] of T.closeInfo) { if (!M[T.par[g]] || !M[ci.o]) continue; const p = T.par[g]; (groups.get(p) || groups.set(p, []).get(p)).push([g, ci]); }
      for (const [p, list] of groups) {
        let tot = list.reduce((s, [g, ci]) => s + solveLeaf(g, ci, false), 0);
        if (tot <= 0.5 || !T.closeParent || p === T.root || !T.ang) continue;
        const pp = net.panels[p], PP = M[T.par[p]], a0 = T.ang[p];
        const kidsOK = T.order.every(i => T.par[i] !== p || T.closeInfo.has(i));   // only move a parent that carries nothing but closing panels
        if (!kidsOK) continue;
        const tryB = b => { M[p] = mul(PP, rotAbout(pp.axis.p, pp.axis.u, b * D2R)); return list.reduce((s, [g, ci]) => s + solveLeaf(g, ci, true), 0); };
        let bb = a0, be = tot;
        for (let b = a0 - 90; b <= a0 + 90; b += 4) { const e = tryB(b); if (e < be) { be = e; bb = b; } }
        for (let st = 2; st > 0.05; st /= 2) for (const b of [bb - st, bb + st]) { const e = tryB(b); if (e < be) { be = e; bb = b; } }
        M[p] = mul(PP, rotAbout(pp.axis.p, pp.axis.u, bb * D2R)); for (const [g, ci] of list) solveLeaf(g, ci, false);
      }
    }
    return M;
  }

  // linked mechanisms (a bag's block bottom, a tent's wings): the chosen creases are adjusted together, every frame,
  // so that every crease edge stays joined while the angles stay as close as possible to the planned sequence
  // (Levenberg–Marquardt on: gaps along all creases that aren't in the fold tree + a soft pull to the staged angles)
  function relax(net, T, M, progress) {
    const vars = T.relax, n = vars.length, th0 = vars.map(g => T.ang[g] || 0), W = 0.03 + 1.5 * Math.pow(Math.max(0, 1 - progress / 0.35), 3);
    // continuity: when the previous frame is close by in time, stay near it, so the paper never flips to another solution
    const near = progress > 0 && T.relaxPrev && T.relaxPrev.length === n && Math.abs(progress - T.relaxP) < 0.03;
    let th = near ? T.relaxPrev.slice() : th0.slice(); const prev = near ? T.relaxPrev.slice() : null, WP = 0.25;
    const isVar = new Map(vars.map((g, i) => [g, i]));
    const build = a => { const Q = M.slice(); for (const g of T.order) { if (g === T.root || !M[g]) continue; const i = isVar.get(g), pn = net.panels[g];
      Q[g] = mul(Q[T.par[g]], i === undefined ? T.L[g] : rotAbout(pn.axis.p, pn.axis.u, a[i] * D2R)); } return Q; };
    const res = a => { const Q = build(a), r = [];
      for (const h of T.loops) for (const q of [h.a, h.b]) { const p1 = apply(Q[h.f1], [q.x, q.y, 0]), p2 = apply(Q[h.f2], [q.x, q.y, 0]); r.push(p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]); }
      for (let i = 0; i < n; i++) r.push(W * (a[i] - th0[i]));
      if (prev) for (let i = 0; i < n; i++) r.push(WP * (a[i] - prev[i])); return r; };
    const cost = r => r.reduce((s, x) => s + x * x, 0);
    let r = res(th), c = cost(r), mu = 1e-2;
    for (let it = 0; it < 20 && c > 1e-6; it++) {
      const J = []; for (let j = 0; j < n; j++) { const a = th.slice(); a[j] += 0.5; const rj = res(a); J.push(rj.map((x, k) => (x - r[k]) / 0.5)); }
      const A = [], b = [];
      for (let i = 0; i < n; i++) { A.push([]); b.push(-J[i].reduce((s, x, k) => s + x * r[k], 0)); for (let j = 0; j < n; j++) A[i].push(J[i].reduce((s, x, k) => s + x * J[j][k], 0)); }
      let ok = false;
      for (let tries = 0; tries < 6 && !ok; tries++) {
        const S = A.map((row, i) => row.map((x, j) => x + (i === j ? mu * (1 + A[i][i]) : 0))), d = solveLin(S, b.slice());
        if (!d) { mu *= 10; continue; }
        const a = th.map((x, i) => x + Math.max(-20, Math.min(20, d[i]))), r2 = res(a), c2 = cost(r2);
        if (c2 < c) { th = a; r = r2; c = c2; mu = Math.max(1e-6, mu / 3); ok = true; } else mu *= 5;
      }
      if (!ok) break;
    }
    T.relaxPrev = th; T.relaxP = progress; const Q = build(th); for (let i = 0; i < M.length; i++) M[i] = Q[i];
  }
  function solveLin(A, b) {   // Gaussian elimination with partial pivoting
    const n = b.length;
    for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
      if (Math.abs(A[p][i]) < 1e-12) return null; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j < n; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; } }
    const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; } return x;
  }

  // ready-to-use model for one built dieline: every part analysed, tree + angle rules attached
  function model(res, allRules = {}) {
    const parts = [];
    for (const P of res.parts) {
      const rules = (allRules.parts && (allRules.parts[P.name] || allRules.parts['*'])) || allRules;   // per-part rules (e.g. base vs lid)
      const net = analyse(P); if (!net || !net.panels.length) continue;
      const rootIdx = rules.root ? rules.root(net, res.v) : undefined;
      const T = tree(net, rootIdx, rules.skip ? h => rules.skip(h, net, res.v) : null);
      // small flaps that end up glued against another panel get a touch more angle (≈ one board thickness),
      // so they sit on the inside surface instead of poking through it
      const t = Math.max(0.1, +res.t || 0.3), isLeaf = g => !T.par.some((p, i) => p === g && i !== g);
      const extra = g => {
        const pn = net.panels[g], par = net.panels[T.par[g]]; if (!isLeaf(g) || (!rules.layer && (T.par[g] === T.root || pn.A >= par.A))) return 0;
        const { p, u } = pn.axis; let ext = 0; for (const q of pn.pts) ext = Math.max(ext, Math.abs((q.x - p.x) * u[1] - (q.y - p.y) * u[0]));
        return ext > 0 ? Math.atan(1.2 * t / ext) / D2R : 0;
      };
      // what the rules get to know about each fold
      const rootP = net.panels[T.root], kids = g => T.order.filter(i => T.par[i] === g);
      const info = g => {
        const pn = net.panels[g], par = net.panels[T.par[g]], u = pn.axis.u, pu = par.axis ? par.axis.u : null;
        return { g, child: pn, parent: par, axis: pn.axis, depth: T.depth[g], leaf: isLeaf(g), glue: !!pn.glue, kids: kids(g).map(i => net.panels[i]),
          parentIsRoot: T.par[g] === T.root, vertical: Math.abs(u[0]) < 0.05, horizontal: Math.abs(u[1]) < 0.05,
          perpToParent: pu ? Math.abs(u[0] * pu[0] + u[1] * pu[1]) < 0.7 : true, below: pn.c.y > rootP.c.y, info };
      };
      const baseAngle = g => { const a = rules.angle ? rules.angle(info(g), net, res.v) : undefined; return a === undefined ? 90 : a; };
      const angleOf = g => { const base = baseAngle(g); return base === 0 || base >= 170 ? base : base + extra(g) * (1 + (rules.layer ? rules.layer(info(g), net, res.v) : 0)); };
      T.stage = T.order.map(() => 0);
      for (const g of T.order) if (g !== T.root) { const st = rules.stage ? rules.stage(info(g), net, res.v) : undefined; T.stage[g] = st === undefined ? T.depth[g] : st; }
      T.over = net.panels.map((_, g) => g !== T.root && rules.overshoot ? (rules.overshoot(info(g), net, res.v) || 0) : 0);
      T.bump = net.panels.map((_, g) => g !== T.root && rules.bump ? (rules.bump(info(g), net, res.v) || 0) : 0);
      // panels folded flat stack in the order they fold: each later one sits one board thickness higher
      T.t = t; T.lift = T.order.map(() => 0);
      const flats = T.order.filter(g => g !== T.root && baseAngle(g) >= 170);
      const ranks = [...new Set(flats.map(g => T.stage[g]))].sort((a, b) => a - b);
      for (const g of flats) T.lift[g] = 1 + ranks.indexOf(T.stage[g]);
      if (rules.track) {
        const W = rules.trackEnd || 0.8; T.trackEnd = W;
        T.track = net.panels.map((_, g) => { if (g === T.root) return null; const k = rules.track(info(g), net, res.v, angleOf(g)); if (!k) return null;
          const keys = [[0, 0], ...k.map(([u, a]) => [u * W, a])]; return keys; });
      }
      // folds marked 'close' (leaf panels only): the angle is whatever makes the panel's other crease meet its neighbour
      let fin = angleOf;
      if (rules.close) {
        T.closeInfo = new Map();
        for (const g of T.order) {
          if (g === T.root || !isLeaf(g) || !rules.close(info(g), net, res.v)) continue;
          const hz = net.hinges.find(h => (h.f1 === g || h.f2 === g) && (h.f1 === g ? h.f2 : h.f1) !== T.par[g]);
          if (hz) T.closeInfo.set(g, { o: hz.f1 === g ? hz.f2 : hz.f1, h: hz, prev: 0 });
        }
        pose(net, T, 1, angleOf); const fa = new Map([...T.closeInfo].map(([g, c]) => [g, c.prev]));
        for (const c of T.closeInfo.values()) c.prev = 0;
        fin = g => fa.has(g) ? fa.get(g) : angleOf(g);
      }
      T.settle = rules.settle || 0; T.closeParent = !!rules.closeParent;
      if (rules.relax) {
        T.relax = T.order.filter(g => g !== T.root && rules.relax(info(g), net, res.v));
        T.loops = net.hinges.filter(h => T.par[h.f1] !== h.f2 && T.par[h.f2] !== h.f1);   // creases the tree doesn't use
        // work the mechanism's path out once, backwards from the finished shape, so it always ends exactly right
        // and never jumps between solutions; playback then just reads it
        if (T.relax.length) { const N = 160, tab = []; T.relaxPrev = null;
          for (let i = N; i >= 0; i--) { pose(net, T, i / N, fin); tab[i] = T.relaxPrev.slice(); }
          T.relaxTable = tab; }
      }
      parts.push({ P, net, T, angleOf: fin, upright: !!rules.upright, lid: rules.lid || null, settle: T.settle, deform: rules.deform ? rules.deform(net, res.v, T) : null });
    }
    return parts;
  }
  return { flatten, analyse, tree, pose, apply, model, area, cen };
})();
