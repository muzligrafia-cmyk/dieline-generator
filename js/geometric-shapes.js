// ============================================================
//  PHASE 4: geometric shapes — a general polyhedron unfolder + curved solids
// ============================================================
const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const cen3 = ps => V3.mul(ps.reduce((s, p) => V3.add(s, p), [0, 0, 0]), 1 / ps.length);
// make every face counter-clockwise seen from outside
function orientSolid(S) {
  const c = cen3(S.V);
  S.F = S.F.map(f => {
    const ps = f.map(i => S.V[i]); let n = [0, 0, 0];
    for (let k = 0; k < ps.length; k++) { const a = ps[k], b = ps[(k + 1) % ps.length]; n = V3.add(n, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]); }
    return V3.dot(n, V3.sub(cen3(ps), c)) < 0 ? f.slice().reverse() : f;
  });
  return S;
}
function faceLocal(S, fi) {
  const f = S.F[fi], ps = f.map(i => S.V[i]); let n = [0, 0, 0];
  for (let k = 0; k < ps.length; k++) { const a = ps[k], b = ps[(k + 1) % ps.length]; n = V3.add(n, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]); }
  n = V3.norm(n); const u = V3.norm(V3.sub(ps[1], ps[0])), w = V3.cross(n, u);
  return ps.map(p => { const d = V3.sub(p, ps[0]); return { x: V3.dot(d, u), y: V3.dot(d, w) }; });
}
// polygon overlap (after shrinking both slightly so shared edges / corners do not count)
function shrink2(ps, k = 0.004) { const c = centroid(ps); return ps.map(p => ({ x: c.x + (p.x - c.x) * (1 - k), y: c.y + (p.y - c.y) * (1 - k) })); }
function segX(a, b, c, d) { const d1 = V2.cross(V2.sub(b, a), V2.sub(c, a)), d2 = V2.cross(V2.sub(b, a), V2.sub(d, a)), d3 = V2.cross(V2.sub(d, c), V2.sub(a, c)), d4 = V2.cross(V2.sub(d, c), V2.sub(b, c)); return d1 * d2 < 0 && d3 * d4 < 0; }
function inPoly(p, ps) { let s = false; for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) { const a = ps[i], b = ps[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) s = !s; } return s; }
function polysOverlap(A, B) {
  A = shrink2(A); B = shrink2(B);
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) if (segX(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true;
  return inPoly(A[0], B) || inPoly(B[0], A) || inPoly(centroid(A), B) || inPoly(centroid(B), A);
}
// greedy unfolding into one or more flat pieces; pref(f, g) → weight (lower first) or null (never fold there)
function unfoldSolid(S, o = {}) {
  orientSolid(S);
  const E = new Map(), key = (a, b) => a < b ? a + '_' + b : b + '_' + a;
  S.F.forEach((f, fi) => f.forEach((a, k) => { const b = f[(k + 1) % f.length], kk = key(a, b); if (!E.has(kk)) E.set(kk, []); E.get(kk).push({ fi, a, b }); }));
  const nb = (fi) => { const f = S.F[fi], out = []; f.forEach((a, k) => { const b = f[(k + 1) % f.length], g = E.get(key(a, b)).find(e => e.fi !== fi); if (g) out.push({ g: g.fi, a, b }); }); return out; };
  const pos = new Map(), pieceOf = new Map(), depth = new Map(), folds = new Set(), pieces = [];
  const place = (fi, parent, a, b) => {
    const loc = faceLocal(S, fi); if (parent === undefined) return loc;
    const fP = S.F[parent], pP = pos.get(parent), iA = fP.indexOf(a), iB = fP.indexOf(b), A = pP[iA], B = pP[iB];
    const f = S.F[fi], la = loc[f.indexOf(a)], lb = loc[f.indexOf(b)];
    const th = Math.atan2(B.y - A.y, B.x - A.x) - Math.atan2(lb.y - la.y, lb.x - la.x), c = Math.cos(th), s = Math.sin(th);
    return loc.map(p => { const dx = p.x - la.x, dy = p.y - la.y; return { x: A.x + c * dx - s * dy, y: A.y + s * dx + c * dy }; });
  };
  while (pos.size < S.F.length) {
    let root = (o.root !== undefined && !pos.has(o.root)) ? o.root : S.F.findIndex((_, i) => !pos.has(i));
    const pc = pieces.length, list = [root]; pieces.push(list);
    pos.set(root, place(root)); pieceOf.set(root, pc); depth.set(root, 0);
    const fr = nb(root).map(e => ({ ...e, f: root }));
    while (fr.length) {
      let bi = -1, bw = Infinity;
      fr.forEach((e, i) => { if (pos.has(e.g)) return; const w = o.pref ? o.pref(e.f, e.g) : 0; if (w === null || w === undefined && o.pref) return; const ww = (w ?? 0) * 1000 + (o.dfs ? -depth.get(e.f) : depth.get(e.f)); if (ww < bw) { bw = ww; bi = i; } });
      if (bi < 0) break;
      const e = fr.splice(bi, 1)[0];
      const P = place(e.g, e.f, e.a, e.b);
      if (list.some(fi => polysOverlap(P, pos.get(fi)))) continue;
      pos.set(e.g, P); pieceOf.set(e.g, pc); depth.set(e.g, depth.get(e.f) + 1); list.push(e.g); folds.add(key(e.a, e.b));
      fr.push(...nb(e.g).map(x => ({ ...x, f: e.g })));
    }
  }
  return { S, E, pos, pieceOf, pieces, folds, key };
}
// try several roots and both growth orders; keep the net with the fewest pieces, then the most compact one
function unfoldBest(mk, budgetMs = 400) {
  const t0 = Date.now(), nF = mk().F.length, step = Math.max(1, Math.floor(nF / 24));
  let best = null, bestScore = Infinity;
  for (let r = 0; r < nF; r += step) for (const dfs of [false, true]) {
    if (best && Date.now() - t0 > budgetMs) return best;
    const U = unfoldSolid(mk(), { root: r, dfs });
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const P of U.pos.values()) for (const q of P) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const score = U.pieces.length * 1e9 + (x1 - x0) * (y1 - y0);
    if (score < bestScore) { bestScore = score; best = U; }
  }
  return best;
}
// turn an unfolding into parts: outline (chained boundary), creases, glue tabs on the cut edges
function unfoldToParts(U, o, name) {
  const { S, E, pos, pieceOf, pieces, folds, key } = U, td = o.tabD, ta = o.tabA;
  const tabsOf = pieces.map(() => []), tabOn = new Map();
  let alt = 0;
  for (const [k, es] of E) {
    if (folds.has(k) || es.length < 2) continue;
    const cands = (alt++ % 2 ? [es[1], es[0]] : [es[0], es[1]]);
    let chosen = null, chosenPoly = null;
    for (const depthK of [1, 0.6, 0.35]) {
      for (const e of cands) {
        const f = S.F[e.fi], P = pos.get(e.fi), A = P[f.indexOf(e.a)], B = P[f.indexOf(e.b)], L = V2.len(V2.sub(B, A)), u = V2.norm(V2.sub(B, A)), nO = { x: u.y, y: -u.x };
        const d = Math.min(td * depthK, L * 0.45), ins = Math.min(d / Math.tan(ta * D2R), L / 2 - 0.3);
        const T = [A, V2.add(V2.add(A, V2.mul(nO, d)), V2.mul(u, ins)), V2.add(V2.add(B, V2.mul(nO, d)), V2.mul(u, -ins)), B];
        // the tab must sit outside its own face
        if (inPoly(centroid(T), P)) { T[1] = V2.add(V2.add(A, V2.mul(nO, -d)), V2.mul(u, ins)); T[2] = V2.add(V2.add(B, V2.mul(nO, -d)), V2.mul(u, -ins)); }
        const pc = pieceOf.get(e.fi);
        if (pieces[pc].some(fi => polysOverlap(T, pos.get(fi))) || tabsOf[pc].some(t => polysOverlap(T, t.T))) continue;
        chosen = e; chosenPoly = T; break;
      }
      if (chosen) break;
    }
    if (!chosen) { const e = cands[0], f = S.F[e.fi], P = pos.get(e.fi), A = P[f.indexOf(e.a)], B = P[f.indexOf(e.b)]; chosen = e; chosenPoly = null; }
    if (chosenPoly) { tabsOf[pieceOf.get(chosen.fi)].push({ T: chosenPoly, fi: chosen.fi, k }); tabOn.set(chosen.fi + ':' + k, chosenPoly); }
  }
  const parts = [];
  pieces.forEach((list, pc) => {
    const P = newPart(pieces.length > 1 ? `${name} ${pc + 1}` : name), bseg = [], seen = new Set();
    for (const fi of list) {
      const f = S.F[fi], ps = pos.get(fi);
      f.forEach((a, i) => {
        const b = f[(i + 1) % f.length], k = key(a, b), A = ps[i], B = ps[(i + 1) % f.length];
        if (folds.has(k)) { if (!seen.has(k)) { seen.add(k); P.score.push(seg(A.x, A.y, B.x, B.y)); } return; }
        const T = tabOn.get(fi + ':' + k);
        if (T) { P.score.push(seg(A.x, A.y, B.x, B.y)); bseg.push([T[0], T[1]], [T[1], T[2]], [T[2], T[3]]); P.glue.push(shrinkPoly(T.map(q => pt(q.x, q.y)), Math.min(1, td * 0.15))); }
        else bseg.push([A, B]);
      });
    }
    // chain the boundary segments into closed loops
    const K = p => Math.round(p.x * 1000) + ',' + Math.round(p.y * 1000), adj = new Map(), used = new Array(bseg.length).fill(false);
    bseg.forEach(([a, b], i) => { for (const p of [a, b]) { const kk = K(p); if (!adj.has(kk)) adj.set(kk, []); adj.get(kk).push(i); } });
    const loops = [];
    for (let s = 0; s < bseg.length; s++) {
      if (used[s]) continue; used[s] = true;
      const loop = [bseg[s][0]]; let cur = bseg[s][1], guard = 0;
      while (K(cur) !== K(loop[0]) && guard++ < 100000) {
        loop.push(cur); const nx = (adj.get(K(cur)) || []).find(i => !used[i]); if (nx === undefined) break;
        used[nx] = true; cur = K(bseg[nx][0]) === K(cur) ? bseg[nx][1] : bseg[nx][0];
      }
      loops.push(loop);
    }
    const area = l => Math.abs(l.reduce((s, p, i) => s + V2.cross(p, l[(i + 1) % l.length]), 0) / 2);
    loops.sort((a, b) => area(b) - area(a));
    const clean = l => l.filter((p, i) => { const a = l[(i - 1 + l.length) % l.length], b = l[(i + 1) % l.length]; return Math.abs(V2.cross(V2.sub(p, a), V2.sub(b, p))) > 1e-6 * (1 + V2.len(V2.sub(b, a))); });
    P.outline = polyPath(clean(loops[0]));
    for (const l of loops.slice(1)) P.cut.push(polyPath(l, true));
    parts.push(P);
  });
  // lay pieces out left to right
  const out = [];
  for (const P of parts) { if (!out.length) { const b = partsBounds([P]); out.push(movePart(P, -b.x, -b.y)); } else out.push(placeRight(out, P, 12).P); }
  return out;
}
// ---- solids ----
function regPoly3(n, R, z, rot = 0) { const out = []; for (let i = 0; i < n; i++) { const a = rot + i * 2 * Math.PI / n; out.push([R * Math.cos(a), R * Math.sin(a), z]); } return out; }
function prismSolid(base, H, sx, sy) {
  const n = base.length, V = [...base.map(p => [p.x, p.y, 0]), ...base.map(p => [p.x + sx, p.y + sy, H])], F = [];
  F.push([...Array(n).keys()], [...Array(n).keys()].map(i => i + n));
  for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
  return { V, F };
}
function baseShape(v) {
  switch (v.base) {
    case 'rect': return [{ x: 0, y: 0 }, { x: v.L, y: 0 }, { x: v.L, y: v.W }, { x: 0, y: v.W }];
    case 'rhombus': { const a = v.ang * D2R; return [{ x: 0, y: 0 }, { x: v.s, y: 0 }, { x: v.s + v.s * Math.cos(a), y: v.s * Math.sin(a) }, { x: v.s * Math.cos(a), y: v.s * Math.sin(a) }]; }
    case 'trapezoid': { const o = (v.L - v.top) / 2; return [{ x: 0, y: 0 }, { x: v.L, y: 0 }, { x: v.L - o, y: v.W }, { x: o, y: v.W }]; }
    case 'star': { const out = [], n = Math.round(clamp(v.n, 3, 12)); for (let i = 0; i < 2 * n; i++) { const r = i % 2 ? v.s * v.inner / 100 : v.s, a = -Math.PI / 2 + i * Math.PI / n; out.push({ x: r * Math.cos(a), y: r * Math.sin(a) }); } return out; }
    default: { const n = Math.round(clamp(v.n, 3, 16)), R = v.s / (2 * Math.sin(Math.PI / n)); return regPoly3(n, R, 0, -Math.PI / 2).map(p => ({ x: p[0], y: p[1] })); }
  }
}
function genGeoPrism(v, t, warn, A) {
  const base = baseShape(v), n = base.length, sx = v.H * Math.tan(v.leanX * D2R), sy = v.H * Math.tan(v.leanY * D2R);
  const S = prismSolid(base, v.H, sx, sy);
  // which side carries the end faces: the longest one
  let k = 0, best = 0; for (let i = 0; i < n; i++) { const L = Math.hypot(base[(i + 1) % n].x - base[i].x, base[(i + 1) % n].y - base[i].y); if (L > best + 1e-6) { best = L; k = i; } }
  const side = fi => fi >= 2 ? fi - 2 : -1;
  const pref = v.net === 'cross'
    ? (f, g) => { if (f === 0 && side(g) >= 0) return 1; if (g === 1 && side(f) === k) return 2; return null; }
    : (f, g) => { const a = side(f), b = side(g); if (a >= 0 && b >= 0) return 1; if ((g <= 1 && a === k)) return 2; return null; };
  const U = unfoldSolid(S, { pref, root: v.net === 'cross' ? 0 : 2 + k });
  const parts = unfoldToParts(U, v, 'Prism');
  labA(A, 'H', 0, 0); geoTabAnn(A, parts);
  return { parts, info: [['Faces', String(S.F.length)], ['Pieces', String(U.pieces.length)]] };
}
function geoTabAnn(A, parts) { const b = partsBounds(parts); labA(A, 'tabD', b.x + b.w, b.y + b.h * 0.3); labA(A, 'tabA', b.x + b.w, b.y + b.h * 0.6); }
function genGeoPyramid(v, t, warn, A) {
  const n = Math.round(clamp(v.n, 3, 16)), R = v.s / (2 * Math.sin(Math.PI / n)), tr = clamp(v.topR, 0, 95) / 100;
  const V = regPoly3(n, R, 0, -Math.PI / 2), F = [[...Array(n).keys()]];
  if (tr > 0) { V.push(...regPoly3(n, R * tr, v.H, -Math.PI / 2)); F.push([...Array(n).keys()].map(i => i + n)); for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, n + (i + 1) % n, n + i]); }
  else { V.push([0, 0, v.H]); for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, n]); }
  const topI = tr > 0 ? 1 : -1, isSide = g => g !== 0 && g !== topI;
  const pref = (f, g) => { if (f === 0 && isSide(g)) return 1; if (g === topI && isSide(f)) return 2; return null; };
  const U = unfoldSolid({ V, F }, { pref, root: 0 }), parts = unfoldToParts(U, v, tr > 0 ? 'Frustum' : 'Pyramid');
  labA(A, 's', 0, 0); labA(A, 'H', 0, 10); geoTabAnn(A, parts);
  const ap = R * Math.cos(Math.PI / n), slant = Math.hypot(v.H, ap * (1 - tr));
  return { parts, info: [['Sides', String(n)], ['Face slant height', slant]] };
}
function gemSolid(v) {
  const n = Math.round(clamp(v.n, 3, 16)), R = v.D / 2, V = [], F = [], add = ps => { const i0 = V.length; V.push(...ps); return i0; };
  const g = add(regPoly3(n, R, 0)), idx = (i0, i) => i0 + ((i % n) + n) % n;
  const tag = {};   // face groups for the layout
  if (v.style === 'bipyramid') {
    const up = add([[0, 0, v.crown]]), dn = add([[0, 0, -v.pav]]);
    for (let i = 0; i < n; i++) { F.push([idx(g, i), idx(g, i + 1), up]); F.push([idx(g, i + 1), idx(g, i), dn]); }
    return { V, F, pref: null, root: 0 };
  }
  if (v.style === 'crystal') {
    const g2 = add(regPoly3(n, R, v.body)), up = add([[0, 0, v.body + v.crown]]), dn = add([[0, 0, -v.pav]]);
    for (let i = 0; i < n; i++) F.push([idx(g, i), idx(g, i + 1), idx(g2, i + 1), idx(g2, i)]);
    for (let i = 0; i < n; i++) F.push([idx(g2, i), idx(g2, i + 1), up]);
    for (let i = 0; i < n; i++) F.push([idx(g, i + 1), idx(g, i), dn]);
    const band = f => f < n, pref = (f, h) => (band(f) && band(h)) ? 1 : (band(f) && !band(h)) ? 1 : null;
    return { V, F, pref, root: 0 };
  }
  const tR = R * v.table / 100, rot = v.style === 'brilliant' ? Math.PI / n : 0, tb = add(regPoly3(n, tR, v.crown, rot)), ap = add([[0, 0, -v.pav]]);
  F.push([...Array(n).keys()].map(i => tb + i));                                  // table = face 0
  const crown0 = F.length;
  if (v.style === 'brilliant') for (let i = 0; i < n; i++) { F.push([idx(g, i), idx(g, i + 1), idx(tb, i)]); F.push([idx(tb, i), idx(g, i + 1), idx(tb, i + 1)]); }
  else for (let i = 0; i < n; i++) F.push([idx(g, i), idx(g, i + 1), idx(tb, i + 1), idx(tb, i)]);
  const crown1 = F.length;
  for (let i = 0; i < n; i++) F.push([idx(g, i + 1), idx(g, i), ap]);
  const isC = f => f >= crown0 && f < crown1, isP = f => f >= crown1;
  const pref = (f, h) => { if (isC(f) && isC(h)) return 1; if (isC(f) && isP(h)) return 1; if (h === 0 && isC(f)) return 2; return null; };
  return { V, F, pref, root: crown0 };
}
function genGem(v, t, warn, A) {
  const S = gemSolid(v), U = S.pref ? unfoldSolid(S, { pref: S.pref, root: S.root }) : unfoldBest(() => { const G = gemSolid(v); return { V: G.V, F: G.F }; }), parts = unfoldToParts(U, v, 'Gem');
  labA(A, 'D', 0, 0); geoTabAnn(A, parts);
  return { parts, info: [['Faces', String(S.F.length)], ['Pieces', String(U.pieces.length)]] };
}
function genStar3D(v, t, warn, A) {
  const n = Math.round(clamp(v.n, 3, 12)), V = [];
  for (let i = 0; i < 2 * n; i++) { const r = i % 2 ? v.s * v.inner / 100 : v.s, a = -Math.PI / 2 + i * Math.PI / n; V.push([r * Math.cos(a), r * Math.sin(a), 0]); }
  V.push([0, 0, v.h], [0, 0, -v.h]); const up = 2 * n, dn = 2 * n + 1, F = [];
  for (let i = 0; i < 2 * n; i++) { F.push([i, (i + 1) % (2 * n), up]); F.push([(i + 1) % (2 * n), i, dn]); }
  const U = unfoldBest(() => ({ V: V.map(p => p.slice()), F: F.map(f => f.slice()) })), parts = unfoldToParts(U, v, '3D star');
  labA(A, 's', 0, 0); geoTabAnn(A, parts);
  if (U.pieces.length > 1) warn.push(W(`At these proportions the star does not fit in one piece without overlaps, so it is split into ${U.pieces.length}. A larger inner radius or a smaller thickness usually brings it back to one piece.`, ['inner', 'h']));
  return { parts, info: [['Faces', String(F.length)], ['Pieces', String(U.pieces.length)]] };
}
function platonic(kind) {
  const p = (1 + Math.sqrt(5)) / 2;
  if (kind === 'tetra') return { V: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], F: [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]] };
  if (kind === 'cube') { const V = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) V.push([x, y, z]);
    return { V, F: [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]] }; }
  if (kind === 'octa') { const V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], F = []; for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) F.push([x, y, z]); return { V, F }; }
  const IV = []; for (const a of [-1, 1]) for (const b of [-p, p]) IV.push([0, a, b], [a, b, 0], [b, 0, a]);
  const IF = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (x, y) => V3.len(V3.sub(IV[x], IV[y])); if (Math.abs(d(i, j) - 2) < 1e-6 && Math.abs(d(j, k) - 2) < 1e-6 && Math.abs(d(i, k) - 2) < 1e-6) IF.push([i, j, k]); }
  if (kind === 'icosa') return { V: IV, F: IF };
  // dodecahedron = dual of the icosahedron
  const V = IF.map(f => cen3(f.map(i => IV[i]))), F = [];
  for (let vi = 0; vi < 12; vi++) {
    const fs = IF.map((f, i) => f.includes(vi) ? i : -1).filter(i => i >= 0), ax = V3.norm(IV[vi]), u = V3.norm(V3.sub(V[fs[0]], V3.mul(ax, V3.dot(V[fs[0]], ax)))), w = V3.cross(ax, u);
    fs.sort((a, b) => Math.atan2(V3.dot(V[a], w), V3.dot(V[a], u)) - Math.atan2(V3.dot(V[b], w), V3.dot(V[b], u))); F.push(fs);
  }
  return { V, F };
}
function scaleToEdge(S, e) { const f = S.F[0], L = V3.len(V3.sub(S.V[f[0]], S.V[f[1]])), k = e / L; S.V = S.V.map(p => V3.mul(p, k)); return S; }
function genPlatonic(v, t, warn, A) {
  const S = scaleToEdge(platonic(v.kind), v.s), U = unfoldBest(() => ({ V: S.V.map(p => p.slice()), F: S.F.map(f => f.slice()) })), parts = unfoldToParts(U, v, { tetra: 'Tetrahedron', cube: 'Cube', octa: 'Octahedron', icosa: 'Icosahedron', dodeca: 'Dodecahedron' }[v.kind]);
  labA(A, 's', 0, 0); geoTabAnn(A, parts);
  return { parts, info: [['Faces', String(S.F.length)], ['Pieces', String(U.pieces.length)]] };
}
function genGeodesic(v, t, warn, A) {
  const base = platonic('icosa'), f = Math.round(clamp(v.freq, 1, 4)), R = v.D / 2, V = [], F = [], vk = new Map();
  const vid = p => { const q = V3.mul(V3.norm(p), R), k = q.map(x => Math.round(x * 1e4)).join(','); if (!vk.has(k)) { vk.set(k, V.length); V.push(q); } return vk.get(k); };
  for (const [a, b, c] of base.F) {
    const A0 = base.V[a], B0 = base.V[b], C0 = base.V[c], P = (i, j) => V3.add(V3.add(A0, V3.mul(V3.sub(B0, A0), i / f)), V3.mul(V3.sub(C0, A0), j / f));
    for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) {
      F.push([vid(P(i, j)), vid(P(i + 1, j)), vid(P(i, j + 1))]);
      if (i + j < f - 1) F.push([vid(P(i + 1, j)), vid(P(i + 1, j + 1)), vid(P(i, j + 1))]);
    }
  }
  const U = unfoldBest(() => ({ V: V.map(p => p.slice()), F: F.map(f => f.slice()) }), 600), parts = unfoldToParts(U, v, 'Geodesic sphere');
  labA(A, 'D', 0, 0); labA(A, 'freq', 0, 10); geoTabAnn(A, parts);
  return { parts, info: [['Faces', String(F.length)], ['Pieces', String(U.pieces.length)]] };
}
// ---- curved solids ----
function teethAlong(pts, td, ang, outward) {   // glue teeth on a polyline (each segment one tooth); returns outline points + score
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i], B = pts[i + 1], u = V2.norm(V2.sub(B, A)), L = V2.len(V2.sub(B, A)), n = outward(A, B), d = Math.min(td, L), ins = Math.min(d / Math.tan(ang * D2R), L / 2 - 0.2);
    out.push(A, V2.add(V2.add(A, V2.mul(n, d)), V2.mul(u, ins)), V2.add(V2.add(B, V2.mul(n, d)), V2.mul(u, -ins)));
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function genRound(v, t, warn, A) {
  const parts = [], g = v.glue, ta = v.tabA, nT = Math.max(6, Math.round(v.teeth));
  if (v.kind === 'cylinder') {
    const C = Math.PI * (v.D + t), H = v.H, P = newPart('Cylinder'), gi = Math.min(g, H / 4);
    const top = [{ x: 0, y: 0 }, { x: C, y: 0 }], bot = [{ x: C, y: H }, { x: 0, y: H }];
    const it = [];
    if (v.caps) { const tp = []; for (let i = 0; i <= nT; i++) tp.push({ x: C * i / nT, y: 0 }); it.push(...teethAlong(tp, v.tabD, ta, () => ({ x: 0, y: -1 }))); P.score.push(seg(0, 0, C, 0)); }
    else it.push(...top);
    it.push({ x: C + g, y: gi }, { x: C + g, y: H - gi });
    if (v.caps) { const bp = []; for (let i = nT; i >= 0; i--) bp.push({ x: C * i / nT, y: H }); it.push(...teethAlong(bp, v.tabD, ta, () => ({ x: 0, y: 1 }))); P.score.push(seg(0, H, C, H)); }
    else it.push(...bot);
    P.outline = polyPath(it); P.score.push(seg(C, 0, C, H)); P.glue.push(rect(C + 1, gi + 1, C + g - 1, H - gi - 1));
    parts.push(P);
    if (v.caps) for (const nm of ['Top', 'Bottom']) { const Q = newPart(nm); Q.outline = circle(v.D / 2, v.D / 2, v.D / 2); parts.push(placeRight(parts, Q, 10).P); }
    dimA(A, 'D', 0, H * 0.4, C, H * 0.4); dimA(A, 'H', C * 0.5, 0, C * 0.5, H); dimA(A, 'glue', C, H * 0.7, C + g, H * 0.7);
    return { parts, info: [['Circumference', C], ['Height', H]] };
  }
  // cone / truncated cone: sector (or ring sector) around the apex
  const r = (v.D + t) / 2, rt = v.kind === 'frustum' ? clamp(v.Dt, 0, v.D - 1) / 2 : 0, Hh = v.H;
  const L = Math.hypot(r - rt, Hh) * r / Math.max(r - rt, 1e-6), Li = L * rt / r, th = 2 * Math.PI * r / L;
  if (th > 2 * Math.PI - 0.01) warn.push(W('The cone is almost flat — make it taller.', ['H']));
  const a0 = Math.PI / 2 + th / 2, a1 = Math.PI / 2 - th / 2, at = (R, a) => ({ x: R * Math.cos(a), y: R * Math.sin(a) }), P = newPart(rt > 0 ? 'Truncated cone' : 'Cone');
  const it = [];
  // glue flap along the straight edge at a0
  const s0 = at(Li, a0), s1 = at(L, a0), u = V2.norm(V2.sub(s1, s0)), nO = { x: -u.y, y: u.x }, nOut = V2.dot(nO, at(1, a0 + 0.5)) > 0 ? nO : V2.mul(nO, -1);
  const gi = Math.min(g, V2.len(V2.sub(s1, s0)) / 4);
  it.push(pt(s0.x, s0.y), pt(s0.x + nOut.x * g + u.x * gi, s0.y + nOut.y * g + u.y * gi), pt(s1.x + nOut.x * g - u.x * gi, s1.y + nOut.y * g - u.y * gi), pt(s1.x, s1.y));
  if (v.caps) { const ap = []; for (let i = 0; i <= nT; i++) ap.push(at(L, a0 + (a1 - a0) * i / nT)); it.push(...teethAlong(ap, v.tabD, ta, (A2, B2) => V2.norm(V2.mul(V2.add(A2, B2), 0.5))).map(p => pt(p.x, p.y))); P.score.push(new Path().arc(0, 0, L, a0, a1, 'M')); }
  else it.push(arcItem(0, 0, L, a0, a1));
  const e1 = at(Li, a1); it.push(pt(e1.x, e1.y));
  if (rt > 0) it.push(arcItem(0, 0, Li, a1, a0));
  P.outline = poly(it); P.score.push(seg(s0.x, s0.y, s1.x, s1.y)); P.glue.push(shrinkPoly([s0, V2.add(V2.add(s0, V2.mul(nOut, g)), V2.mul(u, gi)), V2.add(V2.add(s1, V2.mul(nOut, g)), V2.mul(u, -gi)), s1].map(q => pt(q.x, q.y)), 1));
  parts.push(P);
  if (v.caps) { const Q = newPart('Base'); Q.outline = circle(v.D / 2, v.D / 2, v.D / 2); parts.push(placeRight(parts, Q, 10).P); }
  const m = at(L, Math.PI / 2); dimA(A, 'H', 0, 0, 0, L * 0.4); labA(A, 'D', m.x, m.y); if (rt > 0) labA(A, 'Dt', 0, Li); labA(A, 'glue', s1.x, s1.y);
  return { parts, info: [['Slant length', L - Li], ['Sector angle', `${r1(th / D2R)}°`]] };
}
// ---- gore sphere / hemisphere: faceted gores (rings give the crease lines), tabs on one side ----
function goreShape(R, n, lat0, lat1, rings) {   // returns {L: left pts, Rr: right pts, ys: crease y's} from lat0 (top) to lat1 (bottom)
  const pts = [];
  for (let j = 0; j <= rings; j++) { const la = lat0 + (lat1 - lat0) * j / rings; pts.push({ hw: R * Math.cos(la) * Math.sin(Math.PI / n), mid: [R * Math.cos(la) * Math.cos(Math.PI / n), R * Math.sin(la)] }); }
  let y = 0; const rows = [{ y: 0, hw: pts[0].hw }];
  for (let j = 1; j <= rings; j++) { const a = pts[j - 1], b = pts[j], dm = Math.hypot(a.mid[0] - b.mid[0], a.mid[1] - b.mid[1]); y += dm; rows.push({ y, hw: b.hw }); }
  return rows;
}
function genSphere(v, t, warn, A) {
  const R = v.D / 2, n = Math.max(3, Math.round(v.gores)), parts = [], half = v.kind === 'hemi';
  const rings = Math.max(1, Math.round(v.rings));
  const rows = half ? goreShape(R, n, 0, Math.PI / 2, rings) : goreShape(R, n, Math.PI / 2, -Math.PI / 2, 2 * rings);
  const goreItems = (tf) => {   // gore outline: right side down with tabs, left side up; tf maps local → placed
    const right = rows.map(r => tf({ x: r.hw, y: r.y })), left = rows.map(r => tf({ x: -r.hw, y: r.y })).reverse();
    const c0 = tf({ x: 0, y: rows[rows.length - 1].y * 0.5 }), outw = (a, b) => { const u = V2.norm(V2.sub(b, a)), m = { x: u.y, y: -u.x }; return V2.dot(m, V2.sub(V2.mul(V2.add(a, b), 0.5), c0)) > 0 ? m : V2.mul(m, -1); };
    const rs = []; for (let i = 0; i < right.length - 1; i++) if (V2.len(V2.sub(right[i + 1], right[i])) > 0.05) rs.push(right[i]); rs.push(right[right.length - 1]);
    const teeth = v.tabD > 0 ? teethAlong(rs, v.tabD, v.tabA, outw) : rs;
    return { items: [...teeth, ...(half ? left : left.slice(1, -1))], right: rs, left };
  };
  if (!half) {
    for (let k = 0; k < n; k++) {
      const P = newPart(`Gore ${k + 1}`), g = goreItems(p => p);
      P.outline = polyPath(g.items.filter((p, i, a) => i === 0 || V2.len(V2.sub(p, a[i - 1])) > 1e-6));
      for (let j = 1; j < rows.length - 1; j++) P.score.push(seg(-rows[j].hw, rows[j].y, rows[j].hw, rows[j].y));
      if (v.tabD > 0) for (let i = 0; i < g.right.length - 1; i++) P.score.push(seg(g.right[i].x, g.right[i].y, g.right[i + 1].x, g.right[i + 1].y));
      parts.push(k === 0 ? P : placeRight(parts, P, 3).P);
    }
  } else {
    // flat base polygon (the equator) with a gore rising from each side to the pole
    const cap = regPoly3(n, R, 0, -Math.PI / 2 + Math.PI / n).map(p => ({ x: p[0], y: p[1] }));
    const P = newPart('Hemisphere'), it = [], cc = { x: 0, y: 0 };
    for (let k = 0; k < n; k++) {
      const a = cap[k], b = cap[(k + 1) % n], m = V2.mul(V2.add(a, b), 0.5), u = V2.norm(V2.sub(b, a)), nn = outN(a, b, cc);
      // local gore x runs along the cap side (a→b = +x), y outward
      const tf = p => V2.add(V2.add(m, V2.mul(u, -p.x)), V2.mul(nn, p.y));
      const g = goreItems(tf);
      it.push(...g.items);
      P.score.push(seg(a.x, a.y, b.x, b.y));
      for (let j = 1; j < rows.length - 1; j++) { const p1 = tf({ x: -rows[j].hw, y: rows[j].y }), p2 = tf({ x: rows[j].hw, y: rows[j].y }); P.score.push(seg(p1.x, p1.y, p2.x, p2.y)); }
      if (v.tabD > 0) for (let i = 0; i < g.right.length - 1; i++) P.score.push(seg(g.right[i].x, g.right[i].y, g.right[i + 1].x, g.right[i + 1].y));
    }
    P.outline = polyPath(it.filter((p, i, a) => i === 0 || V2.len(V2.sub(p, a[i - 1])) > 1e-6));
    parts.push(P);
  }
  const b = partsBounds(parts); labA(A, 'D', b.x, b.y); labA(A, 'gores', b.x + b.w * 0.5, b.y); labA(A, 'rings', b.x + b.w, b.y + b.h * 0.5); labA(A, 'tabD', b.x + b.w, b.y + b.h * 0.8);
  return { parts, info: [['Gore length', rows[rows.length - 1].y], ['Gore width at the equator', 2 * R * Math.sin(Math.PI / n)]] };
}
