// ============================================================
//  PHASE 3: cards & tags (flat pieces, folds where noted)
// ============================================================
// smooth closed (or open) curve through points (Catmull-Rom → cubic béziers)
function smoothItems(ps, closed = true) {
  const n = ps.length, segs = [], g = i => ps[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    segs.push([p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y]);
  }
  return bzItem(ps[0].x, ps[0].y, segs);
}
// rotate outline items 180° about (W/2, H/2)
function rot180(items, W, H) {
  return items.map(i => i.arc ? arcItem(W - i.cx, H - i.cy, i.r, i.a0 + Math.PI, i.a1 + Math.PI)
    : i.bz ? bzItem(W - i.x0, H - i.y0, i.segs.map(s => [W - s[0], H - s[1], W - s[2], H - s[3], W - s[4], H - s[5]])) : pt(W - i.x, H - i.y, i.r));
}
// one end of a tag, drawn along the top edge from (0,0)-side to (W,0)-side, body below
function tagEnd(kind, W, o) {
  const r = o.r || 0;
  switch (kind) {
    case 'round': { const R = W / 2; return [pt(0, R), arcItem(R, R, R, Math.PI, 2 * Math.PI), pt(W, R)]; }
    case 'chamfer': { const c = Math.min(o.c, W / 2 - 0.5); return [pt(0, c, r), pt(c, 0, r), pt(W - c, 0, r), pt(W, c, r)]; }
    case 'point': return [pt(0, o.p, r), pt(W / 2, 0, r), pt(W, o.p, r)];
    case 'notch': return [pt(0, 0, r), pt(W / 2, o.v, r), pt(W, 0, r)];
    case 'inverted': { const c = Math.min(o.c, W / 2 - 0.5); return [pt(0, c), arcItem(0, 0, c, Math.PI / 2, 0), pt(W - c, 0), arcItem(W, 0, c, Math.PI, Math.PI / 2)]; }
    case 'leaf': { const R = Math.min(o.leafR, W - 0.5); return [pt(0, R), arcItem(R, R, R, Math.PI, 1.5 * Math.PI), pt(W, 0, r)]; }
    default: return [pt(0, 0, r), pt(W, 0, r)];
  }
}
const endDepth = (kind, W, o) => ({ round: W / 2, chamfer: o.c, point: o.p, notch: 0, inverted: o.c, leaf: o.leafR }[kind] || 0);
// hang holes
function holeShape(type, cx, cy, d, w, h) {
  const a = h / 2;
  if (type === 'round') return circle(cx, cy, d / 2);
  if (type === 'slot') return stadium(cx, cy, w, h);
  if (type === 'euro') {
    const b = Math.max(d / 2, a * 0.8);
    return poly([arcItem(cx - w / 2 + a, cy, a, Math.PI / 2, 1.5 * Math.PI), pt(cx - b, cy - a), arcItem(cx, cy - a, b, Math.PI, 2 * Math.PI), pt(cx + w / 2 - a, cy - a),
      arcItem(cx + w / 2 - a, cy, a, -Math.PI / 2, Math.PI / 2), pt(cx - w / 2 + a, cy + a)]);
  }
  if (type === 'cross') {
    const R = Math.max(d / 2, a + 0.5), be = Math.asin(a / R), k = R * Math.cos(be);
    return poly([arcItem(cx - w / 2 + a, cy, a, Math.PI / 2, 1.5 * Math.PI), pt(cx - k, cy - a), arcItem(cx, cy, R, -Math.PI + be, -be), pt(cx + w / 2 - a, cy - a),
      arcItem(cx + w / 2 - a, cy, a, -Math.PI / 2, Math.PI / 2), pt(cx + k, cy + a), arcItem(cx, cy, R, be, Math.PI - be), pt(cx - w / 2 + a, cy + a)]);
  }
  return null;
}
function holeAnn(A, v, cx, cy) {
  if (v.hole === 'none') return;
  gapA(A, 'holeY', 'y', cx, 0, cx, cy, cx + (v.hole === 'round' ? v.holeD / 2 : v.holeW / 2) + 4, 16);
  if (v.hole === 'round') labA(A, 'holeD', cx + v.holeD / 2, cy);
  else { dimA(A, 'holeW', cx - v.holeW / 2, cy + v.holeH / 2 + 4, cx + v.holeW / 2, cy + v.holeH / 2 + 4); labA(A, 'holeH', cx + v.holeW / 2, cy); if (v.hole !== 'slot') labA(A, 'holeD', cx, cy - v.holeH / 2); }
}
const holeParams = (def = 'round', D = 5, Y = 9) => [
  Object.assign(sel('hole', 'Hang hole', [['none', 'None'], ['round', 'Round hole'], ['slot', 'Slot'], ['euro', 'Euro slot (hook bump)'], ['cross', 'Slot with round centre']], def), { group: 'Hole' }),
  num('holeY', 'Hole centre from the top', { def: Y, group: 'Hole', show: v => v.hole !== 'none' }),
  num('holeD', 'Hole / bump diameter', { auto: v => v.hole === 'round' ? D : v.hole === 'euro' ? 6 : 9, pre: 'Ø', group: 'Hole', show: v => v.hole !== 'none' && v.hole !== 'slot' }),
  num('holeW', 'Slot width', { def: 25, group: 'Hole', show: v => v.hole !== 'none' && v.hole !== 'round' }),
  num('holeH', 'Slot height', { def: 6, group: 'Hole', show: v => v.hole !== 'none' && v.hole !== 'round' })];
// ---- hang tag (also luggage tag, price tag) ----
function genHangTag(v, t, warn, A) {
  const W = v.W, H = v.H, P = newPart('Tag'), o = { r: v.r, c: v.chamfer, p: v.point, v: v.notch, leafR: v.leafR };
  if (v.outline === 'circle') P.outline = circle(W / 2, W / 2, W / 2);
  else if (v.outline === 'diamond') P.outline = poly([pt(W / 2, 0, v.r), pt(W, W / 2, v.r), pt(W / 2, W, v.r), pt(0, W / 2, v.r)]);
  else {
    const top = tagEnd(v.top, W, o), bot = rot180(tagEnd(v.bottom, W, o), W, H);
    P.outline = poly([...top, ...bot]);
    if (endDepth(v.top, W, o) + endDepth(v.bottom, W, o) > H) warn.push(W('The top and bottom shapes overlap — make the tag taller.', ['H']));
  }
  const cx = W / 2, cy = v.holeY;
  if (v.hole !== 'none') P.inner.push(holeShape(v.hole, cx, cy, v.holeD, v.holeW, v.holeH));
  holeAnn(A, v, cx, cy);
  const Hh = v.outline === 'tag' ? H : W;
  dimA(A, 'W', 0, Hh * 0.6, W, Hh * 0.6); if (v.outline === 'tag') dimA(A, 'H', W * 0.8, 0, W * 0.8, H);
  if (v.outline === 'tag') {
    if (v.top === 'chamfer' || v.bottom === 'chamfer') labA(A, 'chamfer', v.top === 'chamfer' ? 0 : W, v.top === 'chamfer' ? v.chamfer : H - v.chamfer);
    if (v.top === 'point') labA(A, 'point', 0, v.point); if (v.bottom === 'point') labA(A, 'point', W, H - v.point);
    if (v.top === 'notch' || v.bottom === 'notch') labA(A, 'notch', W / 2, v.bottom === 'notch' ? H - v.notch : v.notch);
    if (v.top === 'inverted' || v.bottom === 'inverted') labA(A, 'chamfer', 0, v.top === 'inverted' ? v.chamfer : H - v.chamfer);
    if (v.top === 'leaf' || v.bottom === 'leaf') labA(A, 'leafR', v.top === 'leaf' ? v.leafR * 0.3 : W - v.leafR * 0.3, v.top === 'leaf' ? v.leafR * 0.3 : H - v.leafR * 0.3);
    labA(A, 'r', W, H * 0.98);
  }
  if (v.hole !== 'none' && v.holeY < (v.hole === 'round' ? v.holeD / 2 : v.holeH / 2) + 2) warn.push(W('The hole is too close to the top edge.', ['holeY']));
  return { parts: [P], info: [['Tag size', v.outline === 'tag' ? `${r1(W)} × ${r1(H)}` : `${r1(W)} × ${r1(W)}`]] };
}
// ---- folded hang tag ----
function genFoldTag(v, t, warn, A) {
  const W = v.W, H = v.H, r = v.r, P = newPart('Folded tag'), d = v.holeD / 2;
  if (v.fold === 'top') {          // panels stacked, fold across the middle, holes either side of the fold
    P.outline = poly([pt(0, 0, r), pt(W, 0, r), pt(W, 2 * H, r), pt(0, 2 * H, r)]); P.score.push(seg(0, H, W, H));
    for (const y of [H - v.holeY, H + v.holeY]) P.inner.push(circle(W / 2 + v.holeX, y, d));
    gapA(A, 'holeY', 'y', W / 2 + v.holeX, H, W / 2 + v.holeX, H + v.holeY, W / 2 + v.holeX + d + 4, 16);
    dimA(A, 'W', 0, H * 0.4, W, H * 0.4); dimA(A, 'H', W * 0.85, 0, W * 0.85, H); labA(A, 'holeD', W / 2 + v.holeX + d, H - v.holeY);
  } else {                         // panels side by side, fold vertical, holes near the fold at the top
    P.outline = poly([pt(0, 0, r), pt(2 * W, 0, r), pt(2 * W, H, r), pt(0, H, r)]); P.score.push(seg(W, 0, W, H));
    for (const x of [W - v.holeY, W + v.holeY]) P.inner.push(circle(x, v.holeX, d));
    gapA(A, 'holeY', 'x', W, v.holeX, W + v.holeY, v.holeX, v.holeX + d + 4, 16); gapA(A, 'holeX', 'y', W + v.holeY, 0, W + v.holeY, v.holeX, W + v.holeY + d + 4, 16);
    dimA(A, 'W', 0, H * 0.6, W, H * 0.6); dimA(A, 'H', W * 0.3, 0, W * 0.3, H); labA(A, 'holeD', W - v.holeY + d, v.holeX);
  }
  labA(A, 'r', 0, 0);
  if (v.hole === false) {}
  return { parts: [P], info: [['Folded size', `${r1(W)} × ${r1(H)}`]] };
}
// ---- bottle neck tag ----
function genNeckTag(v, t, warn, A) {
  const W = v.W, H = v.H, P = newPart('Neck tag'), R = v.neckD / 2, r = v.r;
  const two = v.folds === 'two', cy = two ? v.neckY : v.neckY;
  const top = two ? [pt(0, 0, r), pt(W, 0, r)] : tagEnd(v.top, W, { r });
  P.outline = poly([...top, pt(W, H, r), pt(0, H, r)]);
  P.inner.push(circle(W / 2, cy, R));
  if (two) { P.score.push(seg(0, cy - R - v.foldGap, W, cy - R - v.foldGap), seg(0, cy + R + v.foldGap, W, cy + R + v.foldGap)); gapA(A, 'foldGap', 'y', W * 0.15, cy + R, W * 0.15, cy + R + v.foldGap, W * 0.15, -16); }
  else { P.score.push(seg(0, v.foldY, W, v.foldY)); dimA(A, 'foldY', W * 0.85, 0, W * 0.85, v.foldY); }
  if (v.slits > 0) for (let k = 0; k < v.slits; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / v.slits, c = Math.cos(a), s = Math.sin(a); P.cut.push(seg(W / 2 + c * R, cy + s * R, W / 2 + c * (R + v.slitL), cy + s * (R + v.slitL))); }
  dimA(A, 'W', 0, H * 0.8, W, H * 0.8); dimA(A, 'H', W * 0.15, 0, W * 0.15, H); labA(A, 'neckD', W / 2 + R, cy); gapA(A, 'neckY', 'y', W / 2, 0, W / 2, cy, W / 2 + R + 4, 16);
  if (v.slits > 0) labA(A, 'slitL', W / 2, cy - R - v.slitL); labA(A, 'slits', W / 2 + R * 0.7, cy + R * 0.7);
  if (!two && v.foldY < cy + R) warn.push(W('The fold line runs through the neck hole.', ['foldY']));
  if (R * 2 > W - 4) warn.push(W('The neck hole is wider than the tag.', ['neckD']));
  return { parts: [P], info: [['Tag size', `${r1(W)} × ${r1(H)}`]] };
}
// ---- door hanger ----
function genDoorHanger(v, t, warn, A) {
  const W = v.W, H = v.H, R = W / 2, cx = R, cy = v.holeY, rh = v.holeD / 2, P = newPart('Door hanger');
  const bot = v.bottom === 'round' ? [pt(W, H - R), arcItem(cx, H - R, R, 0, Math.PI), pt(0, H - R)] : [pt(W, H, v.r), pt(0, H, v.r)];
  if (v.hook) {
    // the ring around the hole is cut open on the left: a hook that slips over the handle
    const yb = cy + rh, tip = Math.min(v.r, (R - rh) / 2);
    P.outline = poly([pt(0, cy, tip), arcItem(cx, cy, R, Math.PI, 2 * Math.PI), pt(W, cy), ...bot, pt(0, yb, v.r), pt(cx, yb), arcItem(cx, cy, rh, Math.PI / 2, -Math.PI), pt(cx - rh, cy, tip)]);
  } else {
    P.outline = poly([pt(0, R), arcItem(cx, R, R, Math.PI, 2 * Math.PI), pt(W, R), ...bot]);
    P.inner.push(circle(cx, cy, rh));
  }
  dimA(A, 'W', 0, H * 0.6, W, H * 0.6); dimA(A, 'H', W * 0.85, 0, W * 0.85, H); labA(A, 'holeD', cx + rh, cy); gapA(A, 'holeY', 'y', cx, 0, cx, cy, cx + rh + 4, 16);
  if (v.bottom !== 'round') labA(A, 'r', W, H);
  if (rh > R - 3) warn.push(W('The hole leaves less than 3 mm of material at the sides.', ['holeD']));
  return { parts: [P], info: [['Hanger size', `${r1(W)} × ${r1(H)}`]] };
}
// ---- card shapes ----
function edgeWaves(P0, P1, n, amp) {   // sine wave points along an edge (outward = left of P0→P1 on screen)
  const out = [], u = V2.sub(P1, P0), L = V2.len(u), nrm = V2.norm({ x: u.y, y: -u.x }), steps = n * 8;
  for (let i = 0; i < steps; i++) { const f = i / steps, w = Math.sin(f * n * 2 * Math.PI) * amp; out.push(V2.add(V2.add(P0, V2.mul(u, f)), V2.mul(nrm, w))); }
  return out;
}
function genCardShape(v, t, warn, A) {
  const W = v.W, H = v.H, P = newPart('Card'), s = v.shape;
  if (s === 'rect') P.outline = rect(0, 0, W, H, v.r);
  else if (s === 'circle') P.outline = circle(W / 2, W / 2, W / 2);
  else if (s === 'oval') P.outline = ellipse(W / 2, H / 2, W / 2, H / 2);
  else if (s === 'arch') P.outline = poly([pt(0, W / 2), arcItem(W / 2, W / 2, W / 2, Math.PI, 2 * Math.PI), pt(W, H, v.r), pt(0, H, v.r)]);
  else if (s === 'darch') P.outline = poly([pt(0, W / 2), arcItem(W / 2, W / 2, W / 2, Math.PI, 2 * Math.PI), pt(W, H - W / 2), arcItem(W / 2, H - W / 2, W / 2, 0, Math.PI)]);
  else if (s === 'scallop') {
    const it = [], e0 = Math.min(v.amp, v.wave / 2), C = [{ x: e0, y: e0 }, { x: W - e0, y: e0 }, { x: W - e0, y: H - e0 }, { x: e0, y: H - e0 }];
    for (let e = 0; e < 4; e++) { const a = C[e], b = C[(e + 1) % 4], L = V2.len(V2.sub(b, a)), n = Math.max(1, Math.round(L / v.wave)), u = V2.mul(V2.sub(b, a), 1 / n), nrm = V2.norm({ x: u.y, y: -u.x });
      for (let k = 0; k < n; k++) { const p = V2.add(a, V2.mul(u, k)), q = V2.add(p, u); it.push(halfEll(p, q, Math.min(v.amp, V2.len(u) / 2), nrm)); } }
    P.outline = poly(it);
  } else if (s === 'wavy') {
    const C = [{ x: v.amp, y: v.amp }, { x: W - v.amp, y: v.amp }, { x: W - v.amp, y: H - v.amp }, { x: v.amp, y: H - v.amp }], ps = [];
    for (let e = 0; e < 4; e++) { const a = C[e], b = C[(e + 1) % 4], n = Math.max(1, Math.round(V2.len(V2.sub(b, a)) / v.wave)); ps.push(...edgeWaves(a, b, n, v.amp)); }
    const rr = v.r; // soften the corners by pulling corner points in
    P.outline = poly([smoothItems(ps, true)]);
  } else if (s === 'wavyoval') {
    const ps = [], n = Math.max(3, Math.round(v.lobes)), N = n * 10;
    for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, k = v.amp * Math.cos(n * a); ps.push({ x: W / 2 + Math.cos(a) * (W / 2 - v.amp + k), y: H / 2 + Math.sin(a) * (H / 2 - v.amp + k) }); }
    P.outline = poly([smoothItems(ps, true)]);
  } else if (s === 'vintage') {
    // concave corners and a pinched notch in the middle of every edge (bracket frame)
    const c = Math.min(v.r, W / 4, H / 4), d = v.amp, it = [];
    const edge = (P0, P1, inward) => { const m = V2.mul(V2.add(P0, P1), 0.5), u = V2.norm(V2.sub(P1, P0)), L = V2.len(V2.sub(P1, P0)), mi = V2.add(m, V2.mul(inward, d)), bo = V2.mul(inward, -d * 0.6);
      return [cub(P0, V2.add(V2.add(P0, V2.mul(u, L * 0.25)), bo), V2.add(mi, V2.mul(u, -L * 0.18)), mi), cub(mi, V2.add(mi, V2.mul(u, L * 0.18)), V2.add(V2.add(P1, V2.mul(u, -L * 0.25)), bo), P1)]; };
    it.push(arcItem(0, 0, c, Math.PI / 2, 0), ...edge({ x: c, y: 0 }, { x: W - c, y: 0 }, { x: 0, y: 1 }), arcItem(W, 0, c, Math.PI, Math.PI / 2), ...edge({ x: W, y: c }, { x: W, y: H - c }, { x: -1, y: 0 }),
      arcItem(W, H, c, -Math.PI / 2, -Math.PI), ...edge({ x: W - c, y: H }, { x: c, y: H }, { x: 0, y: -1 }), arcItem(0, H, c, 0, -Math.PI / 2), ...edge({ x: 0, y: H - c }, { x: 0, y: c }, { x: 1, y: 0 }));
    P.outline = poly(it);
  }
  dimA(A, 'W', 0, (s === 'circle' ? W : H) * 0.5, W, (s === 'circle' ? W : H) * 0.5); if (s !== 'circle') dimA(A, 'H', W * 0.75, 0, W * 0.75, H);
  if (['rect', 'arch', 'vintage'].includes(s)) labA(A, 'r', W, H);
  if (['scallop', 'wavy'].includes(s)) labA(A, 'wave', W * 0.5, 0); if (['scallop', 'wavy', 'wavyoval', 'vintage'].includes(s)) labA(A, 'amp', W, H * 0.5); if (s === 'wavyoval') labA(A, 'lobes', W * 0.5, 0);
  return { parts: [P], info: [['Card size', s === 'circle' ? `Ø ${r1(W)}` : `${r1(W)} × ${r1(H)}`]] };
}
// ---- ticket / boarding pass with a tear-off stub ----
function genTicket(v, t, warn, A) {
  const W = v.W, H = v.H, r = v.r, P = newPart('Ticket'), sx = W - v.stub, fl = v.flap, it = [];
  const folds = [sx]; if (fl > 0) folds.unshift(fl);
  const nd = v.notchD / 2, joint = (x, top) => {   // the outline where it crosses a fold
    if (v.joint === 'round') return top ? [pt(x - r, 0, 0), arcItem(x - r, r, r, -Math.PI / 2, 0), pt(x, r), arcItem(x + r, r, r, Math.PI, 1.5 * Math.PI)]
      : [arcItem(x + r, H - r, r, Math.PI / 2, Math.PI), pt(x, H - r), arcItem(x - r, H - r, r, 0, Math.PI / 2)];
    if (v.joint === 'notch') return top ? [pt(x - nd, 0), arcItem(x, 0, nd, Math.PI, 0)] : [pt(x + nd, H), arcItem(x, H, nd, 0, -Math.PI)];
    return [];
  };
  it.push(pt(0, 0, r)); for (const x of folds) it.push(...joint(x, true)); it.push(pt(W, 0, r), pt(W, H, r));
  for (const x of [...folds].reverse()) it.push(...joint(x, false)); it.push(pt(0, H, r));
  P.outline = poly(it);
  const jr = v.joint === 'round' ? r : v.joint === 'notch' ? nd : 0;
  for (const x of folds) (v.stubLine === 'perf' && x === sx ? P.perf : P.score).push(seg(x, jr, x, H - jr));
  dimA(A, 'W', 0, H * 0.4, W, H * 0.4); dimA(A, 'H', W * 0.4, 0, W * 0.4, H); dimA(A, 'stub', sx, H * 0.6, W, H * 0.6); if (fl > 0) dimA(A, 'flap', 0, H * 0.7, fl, H * 0.7);
  labA(A, 'r', 0, H); if (v.joint === 'notch') labA(A, 'notchD', sx + nd, 0);
  return { parts: [P], info: [['Main panel', `${r1(sx - fl)} × ${r1(H)}`], ['Stub', `${r1(v.stub)}`]] };
}
// ---- folded invitation: bifold, trifold, gatefold (with arched or shaped doors) ----
function genInvite(v, t, warn, A) {
  const W = v.W, H = v.H, P = newPart('Invitation'), L = v.layout, it = [];
  if (L === 'bifold') { P.outline = rect(0, 0, 2 * W, H, v.r); P.score.push(seg(W, 0, W, H)); dimA(A, 'W', 0, H * 0.5, W, H * 0.5); dimA(A, 'H', W * 0.5, 0, W * 0.5, H); return { parts: [P], info: [['Flat size', `${r1(2 * W)} × ${r1(H)}`]] }; }
  if (L === 'trifold') { const w2 = W - v.inner; P.outline = rect(0, 0, 2 * W + w2, H, v.r); P.score.push(seg(W, 0, W, H), seg(2 * W, 0, 2 * W, H));
    dimA(A, 'W', 0, H * 0.5, W, H * 0.5); dimA(A, 'H', W * 0.5, 0, W * 0.5, H); gapA(A, 'inner', 'x', 2 * W + w2, H * 0.8, 3 * W, H * 0.8, H * 0.8, 0); return { parts: [P], info: [['Flat size', `${r1(2 * W + w2)} × ${r1(H)}`]] }; }
  // gatefold: door | centre | door, doors meet in the middle
  const D = v.door, x1 = D, x2 = D + W, x3 = 2 * D + W, a = v.top === 'arch';
  const R = W / 2, ah = a ? R : 0;                      // centre arch
  // top edge, left to right
  if (v.top === 'arch') {
    if (v.doorTop === 'down') it.push(pt(0, 0), arcItem(0, D, D, -Math.PI / 2, 0), pt(x1, D));        // door top falls toward the fold
    else it.push(pt(0, ah + D), arcItem(D, ah + D, D, Math.PI, 1.5 * Math.PI), pt(x1, ah));             // door top rises toward the fold
    it.push(pt(x1, R), arcItem(x1 + R, R, R, Math.PI, 2 * Math.PI), pt(x2, R));
    if (v.doorTop === 'down') it.push(pt(x2, D), arcItem(x3, D, D, Math.PI, 1.5 * Math.PI), pt(x3, 0));
    else it.push(pt(x2, ah), arcItem(x2, ah + D, D, -Math.PI / 2, 0), pt(x3, ah + D));
  }
  const ed = a ? 'straight' : v.edge, c = Math.min(v.edgeA, D / 2);
  // door outer edge from top (y0) to bottom (y1) at x; 'inw' = +1 for the left door, -1 for the right door
  const edgeDown = (x, y0, y1, inw) => {
    if (ed === 'wave') { const a2 = -v.edgeA * inw, h = y1 - y0; return [cub({ x, y: y0 }, { x: x + a2, y: y0 + h * 0.15 }, { x: x + a2, y: y0 + h * 0.35 }, { x, y: y0 + h * 0.5 }), cub({ x, y: y0 + h * 0.5 }, { x: x - a2, y: y0 + h * 0.65 }, { x: x - a2, y: y0 + h * 0.85 }, { x, y: y1 })]; }
    if (ed === 'bracket') {
      const P0 = { x, y: y0 + c }, P1 = { x, y: y1 - c }, m = (P0.y + P1.y) / 2, L = P1.y - P0.y, mi = { x: x + inw * c, y: m }, bo = -inw * c * 0.6;
      return [inw > 0 ? arcItem(x, y0, c, 0, Math.PI / 2) : arcItem(x, y0, c, Math.PI, Math.PI / 2),
        cub(P0, { x: x + bo, y: P0.y + L * 0.25 }, { x: mi.x, y: m - L * 0.18 }, mi), cub(mi, { x: mi.x, y: m + L * 0.18 }, { x: x + bo, y: P1.y - L * 0.25 }, P1),
        inw > 0 ? arcItem(x, y1, c, -Math.PI / 2, 0) : arcItem(x, y1, c, -Math.PI / 2, -Math.PI)];
    }
    return [pt(x, y0, v.r), pt(x, y1, v.r)];
  };
  const rev = items => items.slice().reverse().map(i => i.arc ? arcItem(i.cx, i.cy, i.r, i.a1, i.a0) : i.bz ? (() => { const sg = i.segs, pts = [[i.x0, i.y0], ...sg.map(q => [q[4], q[5]])], out = []; for (let k = sg.length - 1; k >= 0; k--) out.push([sg[k][2], sg[k][3], sg[k][0], sg[k][1], pts[k][0], pts[k][1]]); return bzItem(pts[sg.length][0], pts[sg.length][1], out); })() : i);
  if (!a) { if (ed === 'bracket') it.push(pt(c, 0), pt(x3 - c, 0)); else if (ed === 'straight') it.push(pt(0, 0, v.r), pt(x3, 0, v.r)); }
  const y0 = a ? (v.doorTop === 'down' ? 0 : ah + D) : 0;
  it.push(...edgeDown(x3, y0, H, -1));
  if (ed === 'straight') it.push(pt(0, H, v.r));
  it.push(...rev(edgeDown(0, y0, H, 1)));
  P.outline = poly(it);
  const sy = a ? Math.max(D * (v.doorTop === 'down' ? 1 : 0), R) : 0; P.score.push(seg(x1, sy, x1, H), seg(x2, sy, x2, H));
  dimA(A, 'W', x1, H * 0.7, x2, H * 0.7); dimA(A, 'H', x1 + W * 0.3, 0, x1 + W * 0.3, H); dimA(A, 'door', 0, H * 0.85, x1, H * 0.85);
  if (ed !== 'straight') labA(A, 'edgeA', x3, H * 0.5); else labA(A, 'r', x3, H);
  if (D > W / 2) warn.push(W('The doors are wider than half the centre panel — they overlap when closed.', ['door']));
  return { parts: [P], info: [['Flat size', `${r1(x3)} × ${r1(H)}`], ['Closed size', `${r1(W)} × ${r1(H)}`]] };
}
