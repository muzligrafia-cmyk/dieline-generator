// ============================================================
//  PHASE 1: boxes with lid, polygonal boxes, pillow boxes, trays
// ============================================================
const V2 = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, k) => ({ x: a.x * k, y: a.y * k }), len: a => Math.hypot(a.x, a.y),
  norm: a => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; },
  dot: (a, b) => a.x * b.x + a.y * b.y, cross: (a, b) => a.x * b.y - a.y * b.x,
  rot: (a, r) => ({ x: a.x * Math.cos(r) - a.y * Math.sin(r), y: a.x * Math.sin(r) + a.y * Math.cos(r) }),
};
const centroid = ps => ({ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length });
// outward unit normal of edge P→Q of a convex shape with centre c
function outN(P, Q, c) { const d = V2.norm(V2.sub(Q, P)); let n = { x: d.y, y: -d.x }; if (V2.dot(n, V2.sub(c, P)) > 0) n = V2.mul(n, -1); return n; }
// keep the part of polygon on the side of line (P0, dir) where 'ref' lies, at least 'gap' away from the line
function clipHalf(ps, P0, dir, ref, gap) {
  const s = Math.sign(V2.cross(dir, V2.sub(ref, P0))) || 1, L = V2.len(dir) || 1;
  const f = p => s * V2.cross(dir, V2.sub(p, P0)) / L - gap;
  const out = [];
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i], b = ps[(i + 1) % ps.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const k = fa / (fa - fb); out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }); }
  }
  return out;
}
// A flap hinged on hS→hE, outer points in between; clipped by 'lines' [{P,dir,ref}]. Returns the outline chain hS…hE
// plus the hinge part that is still attached (for the crease).
function flapChain(hS, hE, outer, lines, gap = 0.5) {
  let ps = [hS, ...outer, hE];
  for (const l of lines) ps = clipHalf(ps, l.P, l.dir, l.ref, gap);
  if (ps.length < 3) return { chain: [hS, hE], hinge: null };
  const u = V2.norm(V2.sub(hE, hS)), onH = p => Math.abs(V2.cross(u, V2.sub(p, hS))) < 1e-6;
  let j = -1;
  for (let i = 0; i < ps.length; i++) { const a = ps[i], b = ps[(i + 1) % ps.length]; if (onH(a) && onH(b) && V2.dot(V2.sub(a, hS), u) > V2.dot(V2.sub(b, hS), u) + 1e-9) { j = i; break; } }
  if (j < 0) return { chain: [hS, hE], hinge: null };
  const m = ps.length, chain = []; for (let k = 1; k <= m; k++) chain.push(ps[(j + k) % m]);
  return { chain: [hS, ...chain, hE], hinge: [chain[0], chain[chain.length - 1]], poly: ps };
}
// regular n-gon with side s, flat bottom edge, centred on (0,0)
function regPoly(n, s) {
  const R = s / (2 * Math.sin(Math.PI / n)), out = [];
  for (let i = 0; i < n; i++) { const a = Math.PI / 2 + Math.PI / n + i * 2 * Math.PI / n; out.push({ x: R * Math.cos(a), y: R * Math.sin(a) }); }
  return out;   // clockwise on screen (y down)
}
// offset a convex polygon outwards by d (mitred corners)
function offsetPoly(ps, d) {
  const c = centroid(ps), n = ps.length, out = [];
  for (let i = 0; i < n; i++) {
    const P0 = ps[(i - 1 + n) % n], P1 = ps[i], P2 = ps[(i + 1) % n];
    const n1 = outN(P0, P1, c), n2 = outN(P1, P2, c), b = V2.norm(V2.add(n1, n2)), k = d / Math.max(0.2, V2.dot(b, n1));
    out.push(V2.add(P1, V2.mul(b, k)));
  }
  return out;
}
// circular arc on chord P→Q bulging by sagitta s towards 'side' (+1 = left of P→Q on screen, -1 = right)
function chordArc(P, Q, s, side) {
  const M = V2.mul(V2.add(P, Q), 0.5), c = V2.len(V2.sub(Q, P)), d = V2.norm(V2.sub(Q, P));
  const nrm = V2.mul({ x: d.y, y: -d.x }, side), R = (c * c / 4 + s * s) / (2 * s), C = V2.sub(M, V2.mul(nrm, R - s));
  const a0 = Math.atan2(P.y - C.y, P.x - C.x); let a1 = Math.atan2(Q.y - C.y, Q.x - C.x);
  const apex = V2.add(M, V2.mul(nrm, s)), aA = Math.atan2(apex.y - C.y, apex.x - C.x);
  let sw = a1 - a0; while (sw > Math.PI) sw -= 2 * Math.PI; while (sw < -Math.PI) sw += 2 * Math.PI;
  const mid = a0 + sw / 2, ok = Math.abs(Math.atan2(Math.sin(mid - aA), Math.cos(mid - aA))) < 0.01;
  if (!ok) sw = sw > 0 ? sw - 2 * Math.PI : sw + 2 * Math.PI;
  return { C, R, a0, a1: a0 + sw, apex, aA };
}
const arcOf = A => arcItem(A.C.x, A.C.y, A.R, A.a0, A.a1);
const polyPath = (ps, closed = true) => poly(ps.map(p => pt(p.x, p.y, p.r || 0)), closed);

// ---------- rectangular tray (used by the lid boxes) ----------
// corner flaps on the end walls glued inside the long walls (square / tapered), or none
function rectTray(L, W, H, t, o, name) {
  const BL = L + t, BW = W + (o.corner === 'none' ? t : 3 * t), PH = H;
  const P = newPart(name), fd = o.flapD, gp = o.flapGap, tp = o.corner === 'tapered' ? o.flapTaper : 0;
  const has = o.corner !== 'none';
  const fl = (x0, x1, y0, dir) => {   // flap on an end wall between x0..x1 (x0 at the base side) hinged at y0, growing in 'dir'
    const a = Math.min(x0, x1), b = Math.max(x0, x1);
    return [pt(a + tp * (x0 < x1 ? 0 : 1), y0 + dir * fd), pt(b - tp * (x0 < x1 ? 1 : 0), y0 + dir * fd)];
  };
  const it = [pt(0, -PH), pt(BL, -PH), pt(BL, 0)];
  if (has) it.push(pt(BL + gp, 0), pt(BL + gp, -fd), pt(BL + PH - tp, -fd), pt(BL + PH, 0));
  it.push(pt(BL + PH, 0), pt(BL + PH, BW));
  if (has) it.push(pt(BL + PH - tp, BW + fd), pt(BL + gp, BW + fd), pt(BL + gp, BW));
  it.push(pt(BL, BW), pt(BL, BW + PH), pt(0, BW + PH), pt(0, BW));
  if (has) it.push(pt(-gp, BW), pt(-gp, BW + fd), pt(-PH + tp, BW + fd), pt(-PH, BW));
  it.push(pt(-PH, BW), pt(-PH, 0));
  if (has) it.push(pt(-PH + tp, -fd), pt(-gp, -fd), pt(-gp, 0));
  it.push(pt(0, 0));
  P.outline = poly(it);
  P.score.push(seg(0, 0, BL, 0), seg(0, BW, BL, BW), seg(0, 0, 0, BW), seg(BL, 0, BL, BW));
  if (has) {
    P.score.push(seg(BL + gp, 0, BL + PH, 0), seg(BL + gp, BW, BL + PH, BW), seg(-PH, 0, -gp, 0), seg(-PH, BW, -gp, BW));
    P.glue.push(shrinkPoly([pt(BL + gp, 0), pt(BL + gp, -fd), pt(BL + PH - tp, -fd), pt(BL + PH, 0)], 1.5), shrinkPoly([pt(-gp, 0), pt(-gp, -fd), pt(-PH + tp, -fd), pt(-PH, 0)], 1.5),
      shrinkPoly([pt(BL + gp, BW), pt(BL + gp, BW + fd), pt(BL + PH - tp, BW + fd), pt(BL + PH, BW)], 1.5), shrinkPoly([pt(-gp, BW), pt(-gp, BW + fd), pt(-PH + tp, BW + fd), pt(-PH, BW)], 1.5));
  }
  return { P, BL, BW, PH };
}
function placeRight(parts, Pnew, gap = 15) {
  const b = partsBounds(parts), n = partsBounds([Pnew]);
  const dx = b.x + b.w + gap - n.x, dy = b.y - n.y;
  return { P: movePart(Pnew, dx, dy), dx, dy };
}
function placeBelow(parts, Pnew, gap = 15) {
  const b = partsBounds(parts), n = partsBounds([Pnew]);
  const dx = b.x - n.x, dy = b.y + b.h + gap - n.y;
  return { P: movePart(Pnew, dx, dy), dx, dy };
}
function genTrayLid(v, t, warn, A) {
  const o = { corner: v.corner, flapD: v.flapD, flapGap: v.flapGap, flapTaper: v.flapTaper };
  const B = rectTray(v.L, v.W, v.H, t, o, 'Base');
  const Li = B.BL + t + v.clear, Wi = B.BW + t + v.clear;                  // lid inside = base outside + clearance
  const Lid = rectTray(Li, Wi - (v.corner === 'none' ? 0 : 2 * t), v.lidH, t, o, 'Lid');
  const pl = placeRight([B.P], Lid.P);
  dimA(A, 'L', 0, B.BW * 0.6, B.BL, B.BW * 0.6); dimA(A, 'W', B.BL * 0.3, 0, B.BL * 0.3, B.BW); dimA(A, 'H', B.BL * 0.6, -B.PH, B.BL * 0.6, 0);
  dimA(A, 'lidH', pl.dx + Lid.BL * 0.6, pl.dy - Lid.PH, pl.dx + Lid.BL * 0.6, pl.dy); labA(A, 'clear', pl.dx + Lid.BL * 0.5, pl.dy + Lid.BW * 0.5);
  if (v.corner !== 'none') {
    dimA(A, 'flapD', B.BL + B.PH * 0.5, 0, B.BL + B.PH * 0.5, -v.flapD); gapA(A, 'flapGap', 'x', B.BL, 0, B.BL + v.flapGap, -v.flapD, -v.flapD, -16);
    if (v.corner === 'tapered') gapA(A, 'flapTaper', 'x', B.BL + B.PH - v.flapTaper, -v.flapD, B.BL + B.PH, 0, -v.flapD, -16);
    if (v.flapD > B.PH) warn.push(W('Corner flaps are deeper than the walls are tall.', ['flapD']));
  }
  return { parts: [B.P, pl.P], info: [['Base (score–score)', `${r1(B.BL)} × ${r1(B.BW)}`], ['Lid inside', `${r1(Li)} × ${r1(Wi)}`], ['Wall height', B.PH], ['Lid wall height', v.lidH]] };
}
// tube base (glued side seam, 4 bottom flaps, open top) + tray lid
function genTubeLid(v, t, warn, A) {
  const PL = v.L + t, PW = v.W + t, PH = v.H, g = v.glue, gi = Math.min(g * Math.tan(v.glueAng * D2R), PH / 3);
  const xs = [g, g + PL, g + PL + PW, g + 2 * PL + PW, g + 2 * PL + 2 * PW], fd = PW / 2 - v.flapGap / 2, sl = v.slit;
  const P = newPart('Base');
  const bot = [];
  for (let i = 0; i < 4; i++) { const l = i === 0 ? xs[0] : xs[i] + sl / 2, r = i === 3 ? xs[4] : xs[i + 1] - sl / 2; bot.push(pt(l, PH), pt(l, PH + fd), pt(r, PH + fd), pt(r, PH)); }
  P.outline = poly([pt(0, gi), pt(g, 0), pt(xs[4], 0), ...bot.slice().reverse(), pt(0, PH - gi)]);
  for (let i = 0; i < 4; i++) P.score.push(seg(xs[i], 0, xs[i], PH), seg(i === 0 ? xs[0] : xs[i] + sl / 2, PH, i === 3 ? xs[4] : xs[i + 1] - sl / 2, PH));
  P.glue.push(poly([pt(1, gi + 1), pt(g - 1, 1.5), pt(g - 1, PH - 1.5), pt(1, PH - gi - 1)]));
  if (v.holesOn) for (const cx of [xs[1] + PW / 2, xs[3] + PW / 2]) P.inner.push(stadium(cx, v.holeY + v.holeH / 2, Math.min(v.holeW, PW - 6), v.holeH));
  const o = { corner: v.corner, flapD: v.flapD, flapGap: 1, flapTaper: 5 };
  const Lid = rectTray(PL + t + v.clear, PW + t + v.clear, v.lidH, t, o, 'Lid');
  const pl = placeBelow([P], Lid.P);
  dimA(A, 'L', xs[0], PH * 0.4, xs[1], PH * 0.4); dimA(A, 'W', xs[1], PH * 0.55, xs[2], PH * 0.55); dimA(A, 'H', xs[2] + PL / 2, 0, xs[2] + PL / 2, PH);
  dimA(A, 'glue', 0, PH * 0.75, g, PH * 0.75); dimA(A, 'lidH', pl.dx + Lid.BL * 0.6, pl.dy - Lid.PH, pl.dx + Lid.BL * 0.6, pl.dy);
  if (v.holesOn) { const cx = xs[1] + PW / 2; dimA(A, 'holeW', cx - Math.min(v.holeW, PW - 6) / 2, v.holeY + v.holeH / 2, cx + Math.min(v.holeW, PW - 6) / 2, v.holeY + v.holeH / 2); gapA(A, 'holeY', 'y', cx, 0, cx, v.holeY, cx + Math.min(v.holeW, PW - 6) / 2, 16); }
  return { parts: [P, pl.P], info: [['Panels (score–score)', `${r1(PL)} / ${r1(PW)}`], ['Bottom flap depth', fd], ['Lid inside', `${r1(PL + t + v.clear)} × ${r1(PW + t + v.clear)}`]] };
}
// double-wall tray with rounded ears and floor tabs (no glue), plus its lid
function dwTray(L, W, H, t, o, name) {
  const BL = L + 5 * t, BW = W + 3 * t, PH = H, IH = PH - t, ds1 = t, ds2 = 2 * t, tab = o.tab;
  const inL = 2.5 * t + o.inset, inE = 1.5 * t + o.inset, ch = Math.min(tab * 0.6, 4);
  const ew = Math.min(o.ear, BW / 2 - 2 * t), er = o.earR, eg = o.earGap;
  const P = newPart(name);
  const yT1 = -PH, yT2 = yT1 - ds1, yT3 = yT2 - IH, yT4 = yT3 - tab;          // long wall (top) and its inner wall / floor tab
  const xL1 = -PH, xL2 = xL1 - ds2, xL3 = xL2 - IH, xL4 = xL3 - tab;          // end wall (left)
  const it = [];
  // top long wall + inner + tab (left to right)
  it.push(pt(0, yT1), pt(inL, yT1), pt(inL, yT3), pt(inL + ch, yT4), pt(BL - inL - ch, yT4), pt(BL - inL, yT3), pt(BL - inL, yT1), pt(BL, yT1));
  // right ear on the top wall
  it.push(pt(BL + ew, yT1, er), pt(BL + ew, -eg, er), pt(BL, -eg), pt(BL, 0));
  // right end wall + inner + tab (top to bottom)
  const xR1 = BL + PH, xR2 = xR1 + ds2, xR3 = xR2 + IH, xR4 = xR3 + tab;
  it.push(pt(xR1, 0), pt(xR1, inE), pt(xR3, inE), pt(xR4, inE + ch), pt(xR4, BW - inE - ch), pt(xR3, BW - inE), pt(xR1, BW - inE), pt(xR1, BW), pt(BL, BW));
  it.push(pt(BL, BW + eg), pt(BL + ew, BW + eg, er), pt(BL + ew, BW + PH, er), pt(BL, BW + PH));
  // bottom long wall
  const yB1 = BW + PH, yB2 = yB1 + ds1, yB3 = yB2 + IH, yB4 = yB3 + tab;
  it.push(pt(BL - inL, yB1), pt(BL - inL, yB3), pt(BL - inL - ch, yB4), pt(inL + ch, yB4), pt(inL, yB3), pt(inL, yB1), pt(0, yB1));
  it.push(pt(-ew, BW + PH, er), pt(-ew, BW + eg, er), pt(0, BW + eg), pt(0, BW));
  // left end wall
  it.push(pt(xL1, BW), pt(xL1, BW - inE), pt(xL3, BW - inE), pt(xL4, BW - inE - ch), pt(xL4, inE + ch), pt(xL3, inE), pt(xL1, inE), pt(xL1, 0), pt(0, 0));
  it.push(pt(0, -eg), pt(-ew, -eg, er), pt(-ew, yT1, er));
  P.outline = poly(it);
  P.score.push(seg(0, 0, BL, 0), seg(0, BW, BL, BW), seg(0, 0, 0, BW), seg(BL, 0, BL, BW),
    seg(inL, yT1, BL - inL, yT1), seg(inL, yT2, BL - inL, yT2), seg(inL, yT3, BL - inL, yT3),
    seg(inL, yB1, BL - inL, yB1), seg(inL, yB2, BL - inL, yB2), seg(inL, yB3, BL - inL, yB3),
    seg(xL1, inE, xL1, BW - inE), seg(xL2, inE, xL2, BW - inE), seg(xL3, inE, xL3, BW - inE),
    seg(xR1, inE, xR1, BW - inE), seg(xR2, inE, xR2, BW - inE), seg(xR3, inE, xR3, BW - inE),
    seg(0, yT1, 0, -eg), seg(BL, yT1, BL, -eg), seg(0, BW + eg, 0, yB1), seg(BL, BW + eg, BL, yB1));
  if (o.glue) for (const [x0, x1, y0, y1] of [[BL, BL + ew, yT1, -eg], [BL, BL + ew, BW + eg, yB1], [-ew, 0, BW + eg, yB1], [-ew, 0, yT1, -eg]])
    P.glue.push(rect(Math.min(x0, x1) + 1.5, Math.min(y0, y1) + 1.5, Math.max(x0, x1) - 1.5, Math.max(y0, y1) - 1.5, Math.max(0, er - 1.5)));
  return { P, BL, BW, PH, ew, yT4, xR4 };
}
function genDoubleWallLid(v, t, warn, A) {
  const o = { tab: v.tab, inset: v.inset, ear: v.ear, earR: v.earR, earGap: v.earGap, glue: v.glueEars };
  const B = dwTray(v.L, v.W, v.H, t, o, 'Base');
  const Lid = dwTray(B.BL + t + v.clear - 4 * t, B.BW + t + v.clear - 2 * t, v.lidH, t, o, 'Lid');
  const pl = placeRight([B.P], Lid.P);
  dimA(A, 'L', 0, B.BW * 0.6, B.BL, B.BW * 0.6); dimA(A, 'W', B.BL * 0.3, 0, B.BL * 0.3, B.BW); dimA(A, 'H', B.BL * 0.6, -B.PH, B.BL * 0.6, 0);
  dimA(A, 'tab', B.BL * 0.5, B.yT4 + v.tab, B.BL * 0.5, B.yT4); dimA(A, 'ear', B.BL, -B.PH * 0.5, B.BL + B.ew, -B.PH * 0.5); labA(A, 'earR', B.BL + B.ew, -B.PH);
  gapA(A, 'earGap', 'y', B.BL + B.ew * 0.5, 0, B.BL + B.ew * 0.5, -v.earGap, B.BL + B.ew, 16);
  dimA(A, 'lidH', pl.dx + Lid.BL * 0.6, pl.dy - Lid.PH, pl.dx + Lid.BL * 0.6, pl.dy);
  if (v.ear > B.BW / 2 - 2 * t) warn.push(W('Ears were shortened so the two ears of a corner do not collide.', ['ear']));
  return { parts: [B.P, pl.P], info: [['Base (score–score)', `${r1(B.BL)} × ${r1(B.BW)}`], ['Wall height', B.PH], ['Lid wall height', v.lidH]] };
}

// ---------- polygon walls tray (polygonal tray, coffin box) ----------
function polyWallTray(verts, H, t, o, name) {
  const n = verts.length, c = centroid(verts), P = newPart(name), it = [];
  const N = [], D = [];
  for (let i = 0; i < n; i++) { const a = verts[i], b = verts[(i + 1) % n]; D.push(V2.norm(V2.sub(b, a))); N.push(outN(a, b, c)); }
  // one glue flap per corner, on every other wall (wall 2k carries both of its ends)
  const flapAt = []; for (let i = 0; i < n; i++) flapAt.push(i % 2 === 0 ? { wall: i, end: 'start' } : null);
  const hasEnd = i => i % 2 === 0 && !(n % 2 === 1 && i === n - 1), hasStart = i => i % 2 === 0;
  const dbl = !!o.double, IH = H - t, ds = t;
  const interior = i => { const a = V2.mul(D[(i - 1 + n) % n], -1), b = D[i]; return Math.acos(clamp(V2.dot(a, b), -1, 1)); };   // angle at vertex i
  for (let i = 0; i < n; i++) {
    const a = verts[i], b = verts[(i + 1) % n], nn = N[i], d = D[i];
    const aT = V2.add(a, V2.mul(nn, H)), bT = V2.add(b, V2.mul(nn, H));
    // start-of-wall flap (at vertex a), clipped by the previous wall's side line
    it.push(pt(a.x, a.y));
    if (hasStart(i) || (n % 2 === 1 && i === n - 1 && false)) {
      const fh = H - (o.flapTop || 0), hS = a, hE = V2.add(a, V2.mul(nn, fh)), out = V2.mul(d, -o.gf);
      const prevN = N[(i - 1 + n) % n];
      const fc = flapChain(hS, hE, [V2.add(hS, out), V2.add(V2.add(hE, out), V2.mul(nn, -Math.min(o.gf * 0.5, fh * 0.3)))], [{ P: a, dir: prevN, ref: V2.add(a, V2.mul(V2.add(nn, V2.mul(d, -0.01)), 1)) }]);
      for (const p of fc.chain) it.push(pt(p.x, p.y));
      if (fc.hinge) { P.score.push(seg(fc.hinge[0].x, fc.hinge[0].y, fc.hinge[1].x, fc.hinge[1].y)); if (fc.poly) P.glue.push(shrinkPoly(fc.poly.map(q => pt(q.x, q.y)), 1.5)); }
    }
    if (dbl) {
      const ia = interior(i), ib = interior((i + 1) % n), insA = (2 * t + 0.5) / Math.tan(ia / 2), insB = (2 * t + 0.5) / Math.tan(ib / 2);
      const p1 = V2.add(aT, V2.mul(d, insA)), p2 = V2.add(bT, V2.mul(d, -insB)), off = V2.mul(nn, ds + IH);
      it.push(pt(aT.x, aT.y), pt(p1.x, p1.y), pt(p1.x + off.x, p1.y + off.y), pt(p2.x + off.x, p2.y + off.y), pt(p2.x, p2.y), pt(bT.x, bT.y));
      P.score.push(seg(p1.x, p1.y, p2.x, p2.y), seg(p1.x + nn.x * ds, p1.y + nn.y * ds, p2.x + nn.x * ds, p2.y + nn.y * ds));
    } else it.push(pt(aT.x, aT.y), pt(bT.x, bT.y));
    if (hasEnd(i)) {
      const fh = H - (o.flapTop || 0), hE = b, hS = V2.add(b, V2.mul(nn, fh)), out = V2.mul(d, o.gf);
      const nextN = N[(i + 1) % n];
      const fc = flapChain(hS, hE, [V2.add(V2.add(hS, out), V2.mul(nn, -Math.min(o.gf * 0.5, fh * 0.3))), V2.add(hE, out)], [{ P: b, dir: nextN, ref: V2.add(b, V2.mul(V2.add(nn, V2.mul(d, 0.01)), 1)) }]);
      if (fh < H) it.push(pt(hS.x, hS.y));
      for (const p of fc.chain) it.push(pt(p.x, p.y));
      if (fc.hinge) { P.score.push(seg(fc.hinge[0].x, fc.hinge[0].y, fc.hinge[1].x, fc.hinge[1].y)); if (fc.poly) P.glue.push(shrinkPoly(fc.poly.map(q => pt(q.x, q.y)), 1.5)); }
    }
    P.score.push(seg(a.x, a.y, b.x, b.y));
  }
  P.outline = poly(it);
  return { P, N, D };
}
function genPolyTray(v, t, warn, A) {
  const n = Math.round(clamp(v.n, 3, 16)), s = v.s + t * Math.tan(Math.PI / n);
  const vs = regPoly(n, s), T = polyWallTray(vs, v.H, t, { gf: v.gf }, 'Tray');
  const b0 = vs[0], b1 = vs[1];
  dimA(A, 's', b0.x, b0.y, b1.x, b1.y); dimA(A, 'H', (b0.x + b1.x) / 2, b0.y, (b0.x + b1.x) / 2 + T.N[0].x * v.H, b0.y + T.N[0].y * v.H);
  labA(A, 'n', 0, 0); dimA(A, 'gf', vs[0].x + T.N[0].x * v.H * 0.5, vs[0].y + T.N[0].y * v.H * 0.5, vs[0].x + T.N[0].x * v.H * 0.5 - T.D[0].x * v.gf, vs[0].y + T.N[0].y * v.H * 0.5 - T.D[0].y * v.gf);
  return { parts: [T.P], info: [['Sides', String(n)], ['Side length (score)', s], ['Wall height', v.H]] };
}
function coffinVerts(v, t) {
  const tw = v.topW + t, mw = v.midW + t, bw = v.botW + t, L = v.L + t, sy = v.shoulder;
  return [{ x: -tw / 2, y: 0 }, { x: tw / 2, y: 0 }, { x: mw / 2, y: sy }, { x: bw / 2, y: L }, { x: -bw / 2, y: L }, { x: -mw / 2, y: sy }];
}
function genCoffin(v, t, warn, A) {
  const vs = coffinVerts(v, t), dbl = v.walls === 'double';
  const B = polyWallTray(vs, v.H, t, { gf: v.gf, double: dbl }, 'Base');
  const lv = offsetPoly(vs, t + v.clear / 2), Lid = polyWallTray(lv, v.lidH, t, { gf: v.gf, double: dbl }, 'Lid');
  const pl = placeRight([B.P], Lid.P);
  dimA(A, 'topW', vs[0].x, vs[0].y + 4, vs[1].x, vs[1].y + 4); dimA(A, 'midW', vs[5].x, vs[5].y, vs[2].x, vs[2].y); dimA(A, 'botW', vs[4].x, vs[4].y - 4, vs[3].x, vs[3].y - 4);
  dimA(A, 'L', vs[1].x * 0.3, 0, vs[1].x * 0.3, vs[3].y); dimA(A, 'shoulder', vs[1].x * 0.7, 0, vs[1].x * 0.7, vs[2].y);
  dimA(A, 'H', 0, 0, 0, -v.H); dimA(A, 'lidH', pl.dx, pl.dy + lv[0].y, pl.dx, pl.dy + lv[0].y - v.lidH);
  if (v.midW <= Math.max(v.topW, v.botW)) warn.push(W('The widest point must be wider than the head and foot.', ['midW']));
  return { parts: [B.P, pl.P], info: [['Head / widest / foot', `${r1(v.topW)} / ${r1(v.midW)} / ${r1(v.botW)}`], ['Length', v.L], ['Walls', dbl ? 'double (folded in)' : 'single']] };
}

// ---------- prism box (closed or with lid) and polygon lid box ----------
function polyOnEdge(A0, B0, n, up) {   // regular n-gon sharing edge A0→B0, lying above (up) or below
  const ext = 2 * Math.PI / n, vs = [A0, B0]; let d = V2.norm(V2.sub(B0, A0)); const s = V2.len(V2.sub(B0, A0));
  let p = B0;
  for (let k = 2; k < n; k++) { d = V2.rot(d, up ? -ext : ext); p = V2.add(p, V2.mul(d, s)); vs.push(p); }
  return vs;
}
function tuckFlapsChain(vs, fd, minIns, edgeY) {   // chain around the polygon from vs[0] to vs[1]; flaps never cross the tube edge (y = edgeY)
  const c = centroid(vs), n = vs.length, order = [vs[0]]; for (let k = n - 1; k >= 1; k--) order.push(vs[k]);
  const out = [], creases = [], slits = [], eq = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6, onE = p => Math.abs(p.y - edgeY) < 1e-6;
  const last = order.length - 2;
  for (let k = 0; k <= last; k++) {
    const P = order[k], Q = order[k + 1], nn = outN(P, Q, c), u = V2.norm(V2.sub(Q, P)), len = V2.len(V2.sub(Q, P)), ins = Math.min(Math.max(fd * 0.5, minIns), len / 2 - 1);
    let f = [P, V2.add(V2.add(P, V2.mul(nn, fd)), V2.mul(u, ins)), V2.add(V2.add(Q, V2.mul(nn, fd)), V2.mul(u, -ins)), Q];
    f = clipHalf(f, { x: 0, y: edgeY }, { x: 1, y: 0 }, c, 0).filter((p, i, a) => i === 0 || !eq(p, a[i - 1]));
    if (f.length > 1 && eq(f[0], f[f.length - 1])) f.pop();
    // rotate so it starts at P and ends at Q
    const iP = f.findIndex(p => eq(p, P)); if (iP > 0) f = [...f.slice(iP), ...f.slice(0, iP)];
    if (!eq(f[f.length - 1], Q)) { const iQ = f.findIndex(p => eq(p, Q)); f = [...f.slice(0, iQ + 1)]; }
    // where the flap was cut by the tube edge, flap and panel share one cut line (a slit)
    if (k === 0 && f.length > 2 && onE(f[1])) { slits.push([f[0], f[1]]); f = f.slice(1); }
    if (k === last && f.length > 2 && onE(f[f.length - 2])) { slits.push([f[f.length - 2], f[f.length - 1]]); f = f.slice(0, -1); }
    out.push(...(k === last ? f : f.slice(0, -1)));
    creases.push([P, Q]);
  }
  return { chain: out, creases, slits };
}
function prismTube(n, sP, H, t, g, gAng, opts, name) {
  const P = newPart(name), gi = Math.min(g * Math.tan(gAng * D2R), H / 3), xs = []; for (let i = 0; i <= n; i++) xs.push(g + i * sP);
  const fd = opts.fd, ext = 2 * Math.PI / n, minIns = fd * Math.tan(ext / 2) + 0.5;
  const top = [pt(0, gi), pt(g, 0)], bot = [];
  if (opts.top) { const vs = polyOnEdge({ x: xs[1], y: 0 }, { x: xs[2], y: 0 }, n, true), fc = tuckFlapsChain(vs, fd, minIns, 0); for (const [a, b] of fc.slits) P.cut.push(seg(a.x, a.y, b.x, b.y)); for (const p of fc.chain) top.push(pt(p.x, p.y)); for (const [a, b] of fc.creases) P.score.push(seg(a.x, a.y, b.x, b.y)); P.score.push(seg(xs[1], 0, xs[2], 0)); }
  top.push(pt(xs[n], 0), pt(xs[n], H));
  if (opts.bottom) { const vs = polyOnEdge({ x: xs[2], y: H }, { x: xs[1], y: H }, n, true), fc = tuckFlapsChain(vs, fd, minIns, H); for (const [a, b] of fc.slits) P.cut.push(seg(a.x, a.y, b.x, b.y)); for (const p of fc.chain) bot.push(pt(p.x, p.y)); for (const [a, b] of fc.creases) P.score.push(seg(a.x, a.y, b.x, b.y)); P.score.push(seg(xs[1], H, xs[2], H)); }
  P.outline = poly([...top, ...bot, pt(g, H), pt(0, H - gi)]);
  for (let i = 0; i < n; i++) P.score.push(seg(xs[i], 0, xs[i], H));
  P.glue.push(poly([pt(1, gi + 1), pt(g - 1, 1.5), pt(g - 1, H - 1.5), pt(1, H - gi - 1)]));
  return { P, xs };
}
function genPrism(v, t, warn, A, withLid) {
  const n = Math.round(clamp(v.n, 3, 16)), sP = v.s + t * Math.tan(Math.PI / n);
  if (!withLid) {
    const T = prismTube(n, sP, v.H, t, v.glue, v.glueAng, { top: true, bottom: true, fd: v.fd }, 'Box');
    dimA(A, 's', T.xs[3] || T.xs[2], v.H * 0.3, (T.xs[4] || T.xs[3]), v.H * 0.3); dimA(A, 'H', T.xs[n - 1] + sP / 2, 0, T.xs[n - 1] + sP / 2, v.H);
    dimA(A, 'glue', 0, v.H * 0.6, v.glue, v.H * 0.6); labA(A, 'n', T.xs[1] + sP / 2, -sP * 0.8);
    return { parts: [T.P], info: [['Sides', String(n)], ['Side (score–score)', sP], ['Height', v.H]] };
  }
  const T = prismTube(n, sP, v.H, t, v.glue, v.glueAng, { top: false, bottom: true, fd: v.fd }, 'Base');
  const sL = sP + 2 * (t + v.clear / 2) * Math.tan(Math.PI / n);
  const Lt = prismTube(n, sL, v.lidH, t, v.glue, v.glueAng, { top: true, bottom: false, fd: v.fd }, 'Lid');
  const pl = placeBelow([T.P], Lt.P);
  dimA(A, 's', T.xs[3] || T.xs[2], v.H * 0.3, T.xs[4] || T.xs[3], v.H * 0.3); dimA(A, 'H', T.xs[n - 1] + sP / 2, 0, T.xs[n - 1] + sP / 2, v.H);
  dimA(A, 'lidH', pl.dx + Lt.xs[n - 1] + sL / 2, pl.dy, pl.dx + Lt.xs[n - 1] + sL / 2, pl.dy + v.lidH); labA(A, 'n', T.xs[1] + sP / 2, v.H + sP * 0.8);
  return { parts: [T.P, pl.P], info: [['Sides', String(n)], ['Base side (score–score)', sP], ['Lid side', sL], ['Height / lid', `${r1(v.H)} / ${r1(v.lidH)}`]] };
}
// ---------- pyramid box ----------
function genPyramid(v, t, warn, A) {
  const n = Math.round(clamp(v.n, 3, 16)), s = v.s, ap = s / (2 * Math.tan(Math.PI / n));
  const hs = Math.hypot(v.H, ap), e = Math.hypot(hs, s / 2), phi = 2 * Math.atan((s / 2) / hs);
  if (n * phi >= 2 * Math.PI - 0.05) warn.push(W('The pyramid is too flat to fold — raise the height.', ['H']));
  const O = { x: 0, y: 0 }, E = []; for (let k = 0; k <= n; k++) { const th = -phi / 2 + k * phi; E.push({ x: Math.sin(th) * e, y: Math.cos(th) * e }); }
  const P = newPart('Pyramid'), it = [O];
  // base polygon on face 0, beyond its base edge E0→E1
  const base = polyOnEdge(E[0], E[1], n, false), c = centroid(base);
  // make sure the base lies away from the apex
  const away = V2.dot(V2.sub(c, V2.mul(V2.add(E[0], E[1]), 0.5)), V2.mul(V2.add(E[0], E[1]), 0.5)) > 0;
  const bverts = away ? base : polyOnEdge(E[0], E[1], n, true);
  it.push(E[0]); for (let k = bverts.length - 1; k >= 2; k--) it.push(bverts[k]); it.push(E[1]);
  P.score.push(seg(E[0].x, E[0].y, E[1].x, E[1].y));
  // narrow glue strips on the base edges of the other faces
  for (let k = 1; k < n; k++) {
    const a = E[k], b = E[k + 1], u = V2.norm(V2.sub(b, a)), nn = outN(a, b, O), gt = v.gt;
    it.push(a, V2.add(V2.add(a, V2.mul(nn, gt)), V2.mul(u, gt)), V2.add(V2.add(b, V2.mul(nn, gt)), V2.mul(u, -gt)), b);
    P.score.push(seg(a.x, a.y, b.x, b.y), seg(O.x, O.y, a.x, a.y));
    P.glue.push(shrinkPoly([a, V2.add(V2.add(a, V2.mul(nn, gt)), V2.mul(u, gt)), V2.add(V2.add(b, V2.mul(nn, gt)), V2.mul(u, -gt)), b].map(q => pt(q.x, q.y)), 0.8));
  }
  // side glue flap on the last free edge E[n]→O
  { const a = E[n], b = O, u = V2.norm(V2.sub(b, a)), nn = outN(a, b, E[n - 1]), gf = v.gf, L = e;
    const p1 = V2.add(V2.add(a, V2.mul(nn, gf)), V2.mul(u, gf)), p2 = V2.add(V2.add(b, V2.mul(nn, gf)), V2.mul(u, -Math.min(gf * 2.5, L * 0.3)));
    it.push(a, p1, p2, b); P.score.push(seg(a.x, a.y, b.x, b.y)); P.glue.push(shrinkPoly([a, p1, p2, b].map(q => pt(q.x, q.y)), 1)); }
  P.outline = poly(it.map(p => pt(p.x, p.y)));
  dimA(A, 's', E[0].x, E[0].y - 4, E[1].x, E[1].y - 4); labA(A, 'H', 0, e * 0.5); labA(A, 'n', c.x, c.y);
  dimA(A, 'gf', (E[n].x) * 0.5, E[n].y * 0.5, E[n].x * 0.5 + outN(E[n], O, E[n - 1]).x * v.gf, E[n].y * 0.5 + outN(E[n], O, E[n - 1]).y * v.gf);
  return { parts: [P], info: [['Sides', String(n)], ['Face height (slant)', hs], ['Edge length', e]] };
}

// ---------- pillow boxes ----------
function genPillow(v, t, warn, A) {
  const PW = v.W + t, PL = v.L, s = Math.min(v.bulge, PW * 0.45), off = v.asym, g = v.glue;
  const tabs = v.tabs, tw = v.tabW;
  const x0 = tabs === 'both' ? tw : (tabs === 'none' ? g : 0);
  const xs = [x0, x0 + PW, x0 + 2 * PW];
  const P = newPart('Pillow box');
  const yTop = i => (i === 1 ? 0 : off), yBot = i => (i === 1 ? PL + 2 * off : PL + off);   // xs index → y of curve ends (fold line longer)
  const ends = [[{ x: xs[0], y: yTop(0) }, { x: xs[1], y: yTop(1) }], [{ x: xs[1], y: yTop(1) }, { x: xs[2], y: yTop(2) }]];
  const endsB = [[{ x: xs[0], y: yBot(0) }, { x: xs[1], y: yBot(1) }], [{ x: xs[1], y: yBot(1) }, { x: xs[2], y: yBot(2) }]];
  const top = [], bot = [];
  // circular end curve, optionally with a semicircular thumb notch dipping in at its apex
  const withNotch = (cut, r) => {
    const dl = Math.asin(Math.min(0.95, r / cut.R)), sg = Math.sign(cut.a1 - cut.a0) || 1;
    const n1 = cut.aA - sg * dl, n2 = cut.aA + sg * dl, ap = cut.apex;
    const pA = { x: cut.C.x + cut.R * Math.cos(n1), y: cut.C.y + cut.R * Math.sin(n1) }, pB = { x: cut.C.x + cut.R * Math.cos(n2), y: cut.C.y + cut.R * Math.sin(n2) };
    const aS = Math.atan2(pA.y - ap.y, pA.x - ap.x), aE = Math.atan2(pB.y - ap.y, pB.x - ap.x), aI = Math.atan2(cut.C.y - ap.y, cut.C.x - ap.x);
    let sw = aE - aS; while (sw > Math.PI) sw -= 2 * Math.PI; while (sw < -Math.PI) sw += 2 * Math.PI;
    const alt = sw > 0 ? sw - 2 * Math.PI : sw + 2 * Math.PI, dist = w => Math.abs(Math.atan2(Math.sin(aS + w / 2 - aI), Math.cos(aS + w / 2 - aI)));
    if (dist(alt) < dist(sw)) sw = alt;
    return [arcItem(cut.C.x, cut.C.y, cut.R, cut.a0, n1), arcItem(ap.x, ap.y, Math.hypot(pA.x - ap.x, pA.y - ap.y), aS, aS + sw), arcItem(cut.C.x, cut.C.y, cut.R, n2, cut.a1)];
  };
  for (let i = 0; i < 2; i++) {
    const [a, b] = ends[i], cut = chordArc(a, b, s, 1), sc = chordArc(a, b, s, -1);
    if (i === 0 && v.thumbOn) top.push(...withNotch(cut, v.thumbW / 2)); else top.push(arcOf(cut));
    P.score.push(new Path().arc(sc.C.x, sc.C.y, sc.R, sc.a0, sc.a1, 'M'));
    const [c1, d1] = endsB[i], cutB = chordArc(d1, c1, s, 1), scB = chordArc(c1, d1, s, 1);
    bot.unshift(i === 0 && v.thumbOn ? withNotch(cutB, v.thumbW / 2) : [arcOf(cutB)]);
    P.score.push(new Path().arc(scB.C.x, scB.C.y, scB.R, scB.a0, scB.a1, 'M'));
  }
  const botFlat = bot.flat();
  const leftItems = [], rightItems = [];
  if (tabs === 'both') {
    const r = v.tabR;
    leftItems.push(pt(xs[0], yBot(0)), pt(0, yBot(0), r), pt(0, yTop(0), r), pt(xs[0], yTop(0)));
    rightItems.push(pt(xs[2], yTop(2)), pt(xs[2] + tw, yTop(2), r), pt(xs[2] + tw, yBot(2), r), pt(xs[2], yBot(2)));
  } else if (tabs === 'side') {
    const xA = xs[2] + tw, xB = xA + tw, gi = Math.min(g * Math.tan(15 * D2R), PL / 4);
    rightItems.push(pt(xs[2], yTop(2)), pt(xB, yTop(2)), pt(xB + g, yTop(2) + gi), pt(xB + g, yBot(2) - gi), pt(xB, yBot(2)), pt(xs[2], yBot(2)));
    P.score.push(seg(xs[2], yTop(2), xs[2], yBot(2)), seg(xA, yTop(2), xA, yBot(2)), seg(xB, yTop(2), xB, yBot(2)));
    P.glue.push(rect(xB + 1, yTop(2) + gi + 1, xB + g - 1, yBot(2) - gi - 1));
  } else {
    const gi = Math.min(g * Math.tan(15 * D2R), PL / 4);
    leftItems.push(pt(xs[0], yBot(0)), pt(0, yBot(0) - gi), pt(0, yTop(0) + gi), pt(xs[0], yTop(0)));
    P.glue.push(poly([pt(1, yTop(0) + gi + 1), pt(xs[0] - 1, yTop(0) + 1.5), pt(xs[0] - 1, yBot(0) - 1.5), pt(1, yBot(0) - gi - 1)]));
  }
  if (!rightItems.length) rightItems.push(pt(xs[2], yTop(2)), pt(xs[2], yBot(2)));
  P.outline = poly([...leftItems.slice(-1), ...top, ...rightItems, ...botFlat, ...leftItems.slice(0, -1)]);
  P.score.push(seg(xs[0], yTop(0), xs[0], yBot(0)), seg(xs[1], yTop(1), xs[1], yBot(1)));
  if (tabs === 'both') P.score.push(seg(xs[2], yTop(2), xs[2], yBot(2)));
  // hang slots in the tabs
  if (tabs !== 'none') {
    const sw = v.slotW, sh = v.slotH, cy = (yTop(0) + yBot(0)) / 2, cxs = tabs === 'both' ? [tw / 2, xs[2] + tw / 2] : [xs[2] + tw / 2, xs[2] + 1.5 * tw];
    for (const cx of cxs) {
      if (v.slotShape === 'keyhole') {
        const rr = Math.max(v.keyD / 2, sw / 2 + 0.5), hy = Math.sqrt(rr * rr - (sw / 2) * (sw / 2)), w2 = sw / 2;
        P.inner.push(poly([arcItem(cx, cy - sh / 2 + w2, w2, Math.PI, 2 * Math.PI), pt(cx + w2, cy - hy), arcItem(cx, cy, rr, -Math.asin(hy / rr), Math.asin(hy / rr)), pt(cx + w2, cy + sh / 2 - w2),
          arcItem(cx, cy + sh / 2 - w2, w2, 0, Math.PI), pt(cx - w2, cy + hy), arcItem(cx, cy, rr, Math.PI - Math.asin(hy / rr), Math.PI + Math.asin(hy / rr)), pt(cx - w2, cy - sh / 2 + w2)]));
      } else P.inner.push(rect(cx - sw / 2, cy - sh / 2, cx + sw / 2, cy + sh / 2, Math.min(v.slotR, sw / 2)));
    }
    dimA(A, 'slotW', cxs[0] - sw / 2, cy + sh / 2 + 4, cxs[0] + sw / 2, cy + sh / 2 + 4); dimA(A, 'slotH', cxs[0] + sw / 2 + 4, cy - sh / 2, cxs[0] + sw / 2 + 4, cy + sh / 2);
    dimA(A, 'tabW', tabs === 'both' ? 0 : xs[2], yTop(0) + PL * 0.15, tabs === 'both' ? tw : xs[2] + tw, yTop(0) + PL * 0.15);
    if (tabs === 'both') labA(A, 'tabR', 0, yTop(0));
    if (v.slotShape === 'keyhole') labA(A, 'keyD', cxs[0], cy);
  }
  if (v.winOn) {
    const cx = xs[1] + PW / 2, cy = (yTop(1) + yBot(1)) / 2, ww = Math.min(v.winW, PW - 6), wh = Math.min(v.winH, PL - 6);
    P.inner.push(rect(cx - ww / 2, cy - wh / 2, cx + ww / 2, cy + wh / 2, v.winR));
    dimA(A, 'winW', cx - ww / 2, cy + wh / 2 + 4, cx + ww / 2, cy + wh / 2 + 4); dimA(A, 'winH', cx + ww / 2 + 4, cy - wh / 2, cx + ww / 2 + 4, cy + wh / 2); labA(A, 'winR', cx + ww / 2, cy - wh / 2);
  }
  if (v.ovalOn) {
    for (let i = 0; i < 2; i++) { const cut = chordArc(ends[i][0], ends[i][1], s, 1); P.inner.push(ellipse(cut.apex.x, cut.apex.y + v.ovalY + v.ovalH / 2, v.ovalW / 2, v.ovalH / 2)); }
    const cut = chordArc(ends[0][0], ends[0][1], s, 1);
    dimA(A, 'ovalW', cut.apex.x - v.ovalW / 2, cut.apex.y + v.ovalY + v.ovalH + 4, cut.apex.x + v.ovalW / 2, cut.apex.y + v.ovalY + v.ovalH + 4);
    gapA(A, 'ovalY', 'y', cut.apex.x + v.ovalW / 2, cut.apex.y, cut.apex.x + v.ovalW / 2, cut.apex.y + v.ovalY, cut.apex.x + v.ovalW / 2, 16);
    labA(A, 'ovalH', cut.apex.x - v.ovalW / 2, cut.apex.y + v.ovalY + v.ovalH / 2);
    if (v.ovalY + v.ovalH > s * 2) warn.push(W('The oval hole reaches past the closing curve.', ['ovalY', 'ovalH']));
  }
  if (v.thumbOn) labA(A, 'thumbW', (xs[0] + xs[1]) / 2, yTop(0) - s);
  if (v.bulge > s + 0.01) warn.push(W('End curve depth was reduced (max 45% of the width).', ['bulge']));
  dimA(A, 'W', xs[0], (yTop(0) + yBot(0)) / 2, xs[1], (yTop(0) + yBot(0)) / 2); dimA(A, 'L', (xs[1] + xs[2]) / 2 + PW * 0.2, yTop(2), (xs[1] + xs[2]) / 2 + PW * 0.2, yBot(2));
  dimA(A, 'bulge', (xs[1] + xs[2]) / 2, yTop(1) + (yTop(2) - yTop(1)) / 2 - s, (xs[1] + xs[2]) / 2, yTop(1) + (yTop(2) - yTop(1)) / 2);
  if (off > 0) gapA(A, 'asym', 'y', xs[0], 0, xs[0], off, xs[0], -18);
  if (tabs === 'none') dimA(A, 'glue', 0, (yTop(0) + yBot(0)) * 0.6, g, (yTop(0) + yBot(0)) * 0.6);
  return { parts: [P], info: [['Panel width (score–score)', PW], ['Length', PL], ['End curve depth', s]] };
}
function genPolyPillow(v, t, warn, A) {
  const PW = v.W + t, PL = v.L, s = Math.min(v.peak, PW * 0.6), g = v.glue, gi = Math.min(g * Math.tan(15 * D2R), PL / 4);
  const xs = [0, PW, 2 * PW], P = newPart('Polygonal pillow');
  const top = [], bot = [];
  for (let i = 0; i < 2; i++) { top.push(pt(xs[i], 0), pt(xs[i] + PW / 2, -s), pt(xs[i + 1], 0)); P.score.push(new Path().M(xs[i], 0).L(xs[i] + PW / 2, s).L(xs[i + 1], 0), new Path().M(xs[i], PL).L(xs[i] + PW / 2, PL - s).L(xs[i + 1], PL), seg(xs[i] + PW / 2, -s, xs[i] + PW / 2, PL + s)); }
  for (let i = 1; i >= 0; i--) bot.push(pt(xs[i + 1], PL), pt(xs[i] + PW / 2, PL + s), pt(xs[i], PL));
  P.outline = poly([...top, pt(xs[2] + g, gi), pt(xs[2] + g, PL - gi), ...bot]);
  P.score.push(seg(xs[1], 0, xs[1], PL), seg(xs[2], 0, xs[2], PL));
  P.glue.push(poly([pt(xs[2] + 1, 1.5), pt(xs[2] + g - 1, gi + 1), pt(xs[2] + g - 1, PL - gi - 1), pt(xs[2] + 1, PL - 1.5)]));
  dimA(A, 'W', xs[0], PL * 0.5, xs[1], PL * 0.5); dimA(A, 'L', xs[1] + PW * 0.25, 0, xs[1] + PW * 0.25, PL); dimA(A, 'peak', xs[1] + PW / 2, -s, xs[1] + PW / 2, 0); dimA(A, 'glue', xs[2], PL * 0.6, xs[2] + g, PL * 0.6);
  return { parts: [P], info: [['Panel width', PW], ['Length', PL], ['End point height', s]] };
}
function genSquarePillow(v, t, warn, A) {
  const a = v.a + t, R = a / Math.SQRT2, P = newPart('Square pillow');
  // outline: two circles around two squares that share an edge
  P.outline = poly([arcItem(0, 0, R, -Math.PI / 4, -7 * Math.PI / 4), arcItem(a, 0, R, 3 * Math.PI / 4, -3 * Math.PI / 4)]);
  for (const cx of [0, a]) {
    // each square side is the outer circle's arc mirrored inwards
    P.score.push(new Path().arc(cx, -a, R, 3 * Math.PI / 4, Math.PI / 4, 'M'), new Path().arc(cx, a, R, -3 * Math.PI / 4, -Math.PI / 4, 'M'),
      new Path().arc(cx - a, 0, R, -Math.PI / 4, Math.PI / 4, 'M'), new Path().arc(cx + a, 0, R, 3 * Math.PI / 4, 5 * Math.PI / 4, 'M'));
  }
  dimA(A, 'a', -a / 2, -a / 2, -a / 2, a / 2);
  return { parts: [P], info: [['Square side', a], ['Circle radius', R], ['Blank', `${r1(a + 2 * R)} × ${r1(2 * R)}`]] };
}

// ---------- nestable tray (flared walls) ----------
function genNestTray(v, t, warn, A) {
  const L = v.L + t, Wd = v.W + t, H = v.H, ang = clamp(v.ang, 0, 40) * D2R, e = H * Math.tan(ang), hs = H / Math.cos(ang);
  const P = newPart('Nestable tray'), gf = v.gf, it = [];
  // end-wall side edges carry the glue flaps; clip them against the neighbouring long wall
  const flap = (Pb, Qo, longDir) => {
    const u = V2.norm(V2.sub(Qo, Pb)), nIn = { x: -u.y, y: u.x };
    // outward = away from the end wall's middle
    const mid = { x: Pb.x < L / 2 ? -hs / 2 : L + hs / 2, y: Wd / 2 }, nn = V2.dot(nIn, V2.sub(mid, Pb)) > 0 ? V2.mul(nIn, -1) : nIn;
    const ch = v.flapTaper, outer = [V2.add(V2.add(Pb, V2.mul(nn, gf)), V2.mul(u, gf * 1.2)), V2.add(V2.add(Qo, V2.mul(nn, gf)), V2.mul(u, -ch))];
    const fc = flapChain(Pb, Qo, outer, [{ P: Pb, dir: longDir, ref: V2.add(Pb, V2.mul(u, 1)) }]);
    if (fc.hinge) { P.score.push(seg(fc.hinge[0].x, fc.hinge[0].y, fc.hinge[1].x, fc.hinge[1].y)); P.glue.push(shrinkPoly(fc.poly.map(q => pt(q.x, q.y)), 1.2)); }
    return fc.chain;
  };
  const C = { tl: { x: 0, y: 0 }, tr: { x: L, y: 0 }, br: { x: L, y: Wd }, bl: { x: 0, y: Wd } };
  it.push({ x: -e, y: -hs }, { x: L + e, y: -hs }, C.tr);
  for (const p of flap(C.tr, { x: L + hs, y: -e }, { x: e, y: -hs })) it.push(p);
  it.push({ x: L + hs, y: Wd + e });
  for (const p of flap(C.br, { x: L + hs, y: Wd + e }, { x: e, y: hs }).reverse()) it.push(p);
  it.push({ x: L + e, y: Wd + hs }, { x: -e, y: Wd + hs }, C.bl);
  for (const p of flap(C.bl, { x: -hs, y: Wd + e }, { x: -e, y: hs })) it.push(p);
  it.push({ x: -hs, y: -e });
  for (const p of flap(C.tl, { x: -hs, y: -e }, { x: -e, y: -hs }).reverse()) it.push(p);
  P.outline = poly(it.map(p => pt(p.x, p.y)));
  P.score.push(seg(0, 0, L, 0), seg(0, Wd, L, Wd), seg(0, 0, 0, Wd), seg(L, 0, L, Wd));
  dimA(A, 'L', 0, Wd * 0.5, L, Wd * 0.5); dimA(A, 'W', L * 0.3, 0, L * 0.3, Wd); labA(A, 'H', L / 2, -hs * 0.5); labA(A, 'ang', -e, -hs);
  labA(A, 'gf', L + hs * 0.5, -e * 0.5 - gf * 0.6);
  return { parts: [P], info: [['Base (score–score)', `${r1(L)} × ${r1(Wd)}`], ['Wall slant length', hs], ['Rim size', `${r1(L + 2 * e)} × ${r1(Wd + 2 * e)}`]] };
}
