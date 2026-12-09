// ---- Envelopes ----
function genEnvelope(v, t, warn, A) {
  const EW = v.W + 2 * v.clear + t, EH = v.H + 2 * v.clear + t;
  const fT = flapPts(0, 0, EW, 0, v.topD, v.topA, v.tipR);
  const fR = flapPts(EW, 0, EW, EH, v.sideD, v.sideA, v.tipR);
  const fB = flapPts(EW, EH, 0, EH, v.botD, v.botA, v.tipR);
  const fL = flapPts(0, EH, 0, 0, v.sideD, v.sideA, v.tipR);
  const P = newPart('Envelope');
  P.outline = poly([...fT, ...fR, ...fB, ...fL]);
  P.score.push(seg(0, 0, EW, 0), seg(EW, 0, EW, EH), seg(0, EH, EW, EH), seg(0, 0, 0, EH));
  if (v.sideD > 0) { P.glue.push(shrinkPoly([...fR, pt(EW, EH)], 2.5), shrinkPoly([...fL, pt(0, 0)], 2.5)); }
  if (v.sideD > EW / 2) warn.push(W('Side flaps are deeper than half the width — they overlap each other.', ['sideD']));
  if (v.botD > EH) warn.push(W('Bottom flap is deeper than the envelope.', ['botD']));
  dimA(A, 'W', 0, EH * 0.4, EW, EH * 0.4); dimA(A, 'H', EW * 0.65, 0, EW * 0.65, EH); labA(A, 'clear', EW * 0.15, EH * 0.75);
  dimA(A, 'topD', EW / 2, 0, EW / 2, -v.topD); labA(A, 'topA', fT[1].x, fT[1].y);
  dimA(A, 'botD', EW / 2, EH, EW / 2, EH + v.botD); labA(A, 'botA', fB[1].x, fB[1].y);
  if (v.sideD > 0) { dimA(A, 'sideD', EW, EH / 2, EW + v.sideD, EH / 2); labA(A, 'sideA', fR[1].x, fR[1].y); }
  const tp = fL[fL.length - 1]; labA(A, 'tipR', tp.x, tp.y);
  return { parts: [P], info: [['Envelope panel', `${r1(EW)} × ${r1(EH)}`], ['Fits a card of', `${r1(v.W)} × ${r1(v.H)}`]] };
}

// ============================================================
//  PHASE 2: envelopes
// ============================================================
const cub = (P0, C1, C2, P1) => bzItem(P0.x, P0.y, [[C1.x, C1.y, C2.x, C2.y, P1.x, P1.y]]);
// half ellipse bulging out of edge P→Q (outward = 'out' unit normal), depth d
function halfEll(P, Q, d, out) {
  const k = 0.5523, u = V2.norm(V2.sub(Q, P)), a = V2.len(V2.sub(Q, P)) / 2, M = V2.mul(V2.add(P, Q), 0.5), ap = V2.add(M, V2.mul(out, d));
  return bzItem(P.x, P.y, [[P.x + out.x * k * d, P.y + out.y * k * d, ap.x - u.x * k * a, ap.y - u.y * k * a, ap.x, ap.y],
    [ap.x + u.x * k * a, ap.y + u.y * k * a, Q.x + out.x * k * d, Q.y + out.y * k * d, Q.x, Q.y]]);
}
// envelope flap on hinge (x0,y0)→(x1,y1), on the left of the direction: straight lip, angled sides, tip
function flapPts2(x0, y0, x1, y1, D, ang, tipR, lip, shR) {
  const ex = x1 - x0, ey = y1 - y0, E = Math.hypot(ex, ey), ux = ex / E, uy = ey / E, nx = uy, ny = -ux;
  if (D <= 0) return [pt(x0, y0)];
  const L = Math.min(lip, D * 0.6), Dr = D - L, s = ang >= 89.99 ? 0 : Dr / Math.tan(ang * D2R);
  const out = [pt(x0, y0)];
  if (L > 0) out.push(pt(x0 + nx * L, y0 + ny * L, shR));
  if (2 * s >= E - 0.5) out.push(pt(x0 + ex / 2 + nx * D, y0 + ey / 2 + ny * D, tipR));
  else out.push(pt(x0 + nx * D + ux * s, y0 + ny * D + uy * s, tipR), pt(x1 + nx * D - ux * s, y1 + ny * D - uy * s, tipR));
  if (L > 0) out.push(pt(x1 + nx * L, y1 + ny * L, shR));
  return out;
}
const ENV_STYLE = {   // proportions read off DiecutMaker's dieline previews (fractions of the panel)
  euro:     { topD: [0.85, 'H'], topA: 45, botD: [0.55, 'H'], botA: 50, sideD: [0.40, 'W'], sideA: 45, tipR: 6, lip: 3, shR: 6 },
  portrait: { topD: [0.22, 'H'], topA: 85, botD: [0.83, 'H'], botA: 87, sideD: [0.13, 'W'], sideA: 70, tipR: 4, lip: 0, shR: 0 },
  openend:  { topD: [0.22, 'H'], topA: 84, botD: [0.15, 'H'], botA: 80, sideD: [0.53, 'W'], sideA: 84, tipR: 4, lip: 0, shR: 0 },
  wallet:   { topD: [0.27, 'H'], topA: 80, botD: [0.87, 'H'], botA: 79, sideD: [0.10, 'W'], sideA: 35, tipR: 4, lip: 0, shR: 0 },
  square:   { topD: [0.50, 'H'], topA: 68, botD: [0.50, 'H'], botA: 68, sideD: [0.50, 'W'], sideA: 52, tipR: 0, lip: [0.06, 'W'], shR: 0 },
};
const envEW = (v, t) => v.W + 2 * v.clear + t, envEH = (v, t) => v.H + 2 * v.clear + t;
const envAuto = key => (v, t) => { const s = ENV_STYLE[v.style] || ENV_STYLE.euro, x = s[key]; return Array.isArray(x) ? r1(x[0] * (x[1] === 'W' ? envEW(v, t) : envEH(v, t))) : x; };
function genEnv4(v, t, warn, A) {
  const EW = envEW(v, t), EH = envEH(v, t), B = v.depth > 0 ? v.depth + t : 0, f = (a, b, c, d, D, ang) => flapPts2(a, b, c, d, D, ang, v.tipR, v.lip, v.shR);
  const fT = f(0, -B, EW, -B, v.topD, v.topA), fR = f(EW + B, 0, EW + B, EH, v.sideD, v.sideA), fB = f(EW, EH + B, 0, EH + B, v.botD, v.botA), fL = f(-B, EH, -B, 0, v.sideD, v.sideA);
  const P = newPart('Envelope');
  P.outline = poly([...fT, pt(EW, -B), pt(EW, 0), ...fR, pt(EW + B, EH), pt(EW, EH), ...fB, pt(0, EH + B), pt(0, EH), ...fL, pt(-B, 0), pt(0, 0)]);
  P.score.push(seg(0, 0, EW, 0), seg(EW, 0, EW, EH), seg(0, EH, EW, EH), seg(0, 0, 0, EH));
  if (B > 0) P.score.push(seg(0, -B, EW, -B), seg(EW + B, 0, EW + B, EH), seg(0, EH + B, EW, EH + B), seg(-B, 0, -B, EH));
  if (v.sideD > 0) P.glue.push(shrinkPoly([...fR, pt(EW + B, EH)], 2.5), shrinkPoly([...fL, pt(-B, 0)], 2.5));
  const parts = [P];
  if (v.linerOn) {
    const li = v.linerIn, LW = EW - 2 * li, LH = v.linerH, L = newPart('Liner'), fl = flapPts2(0, 0, LW, 0, Math.max(1, v.topD - li), v.topA, v.tipR, v.lip, v.shR);
    L.outline = poly([...fl, pt(LW, 0), pt(LW, LH), pt(0, LH)]); L.score.push(seg(0, 0, LW, 0));
    const pl = placeRight(parts, L); parts.push(pl.P);
    labA(A, 'linerIn', pl.dx + LW * 0.2, pl.dy + LH * 0.5); dimA(A, 'linerH', pl.dx + LW * 0.8, pl.dy, pl.dx + LW * 0.8, pl.dy + LH);
  }
  if (v.sideD > EW) warn.push(W('Side flaps are deeper than the whole width.', ['sideD']));
  if (v.botD > EH + B) warn.push(W('Bottom flap is deeper than the envelope.', ['botD']));
  dimA(A, 'W', 0, EH * 0.4, EW, EH * 0.4); dimA(A, 'H', EW * 0.65, 0, EW * 0.65, EH); labA(A, 'clear', EW * 0.15, EH * 0.75);
  dimA(A, 'topD', EW / 2, -B, EW / 2, -B - v.topD); labA(A, 'topA', fT[fT.length - 1].x, fT[fT.length - 1].y);
  dimA(A, 'botD', EW / 2, EH + B, EW / 2, EH + B + v.botD); labA(A, 'botA', fB[fB.length - 1].x, fB[fB.length - 1].y);
  if (v.sideD > 0) { dimA(A, 'sideD', EW + B, EH / 2, EW + B + v.sideD, EH / 2); labA(A, 'sideA', fR[fR.length - 1].x, fR[fR.length - 1].y); }
  labA(A, 'tipR', fL[Math.min(1, fL.length - 1)].x, fL[Math.min(1, fL.length - 1)].y);
  if (v.lip > 0) labA(A, 'lip', -B, -v.lip * 0.5);
  if (B > 0) dimA(A, 'depth', EW * 0.3, 0, EW * 0.3, -B);
  return { parts, info: [['Envelope panel', `${r1(EW)} × ${r1(EH)}`], ['Fits a card of', `${r1(v.W)} × ${r1(v.H)}`]].concat(B ? [['Side band (box depth + t)', B]] : []) };
}
// ---- petal envelope / petal envelope box ----
function genPetal(v, t, warn, A) {
  const EW = envEW(v, t), EH = envEH(v, t), B = v.depth > 0 ? v.depth + t : 0, P = newPart('Petal envelope');
  const up = { x: 0, y: -1 }, dn = { x: 0, y: 1 }, lf = { x: -1, y: 0 }, rt = { x: 1, y: 0 };
  P.outline = poly([pt(0, -B), halfEll({ x: 0, y: -B }, { x: EW, y: -B }, v.petTB, up), pt(EW, 0), pt(EW + B, 0), halfEll({ x: EW + B, y: 0 }, { x: EW + B, y: EH }, v.petS, rt),
    pt(EW, EH), pt(EW, EH + B), halfEll({ x: EW, y: EH + B }, { x: 0, y: EH + B }, v.petTB, dn), pt(0, EH), pt(-B, EH), halfEll({ x: -B, y: EH }, { x: -B, y: 0 }, v.petS, lf), pt(0, 0)]);
  P.score.push(seg(0, 0, EW, 0), seg(EW, 0, EW, EH), seg(0, EH, EW, EH), seg(0, 0, 0, EH));
  if (B > 0) P.score.push(seg(0, -B, EW, -B), seg(EW + B, 0, EW + B, EH), seg(0, EH + B, EW, EH + B), seg(-B, 0, -B, EH));
  if (v.lockOn) {
    const cx = EW / 2, bd = v.btnD, yS = -B - v.petTB + v.lockY, yB = EH + B + v.petTB - v.lockY, g = 2 * t + 0.5, r = bd / 2;
    P.inner.push(stadium(cx, yS + (bd + 1) / 2, v.slotW, bd + 1));
    // push-through button: two half-disc tabs that fold up on a double crease
    const h = Math.sqrt(Math.max(0, r * r - (g / 2) * (g / 2))), aa = Math.asin(Math.min(1, g / 2 / r));
    const by = yB - r;
    P.cut.push(new Path().arc(cx, by, r, -Math.PI / 2 - aa, -3 * Math.PI / 2 + aa, 'M'), new Path().arc(cx, by, r, -Math.PI / 2 + aa, Math.PI / 2 - aa, 'M'));
    P.score.push(seg(cx - g / 2, by - h, cx - g / 2, by + h), seg(cx + g / 2, by - h, cx + g / 2, by + h));
    labA(A, 'btnD', cx + r, by); labA(A, 'slotW', cx + v.slotW / 2, yS + bd / 2); gapA(A, 'lockY', 'y', cx, EH + B + v.petTB, cx, yB, cx + r + 4, 16);
    if (v.lockY + bd > v.petTB) warn.push(W('The lock sits lower than the petal is deep.', ['lockY', 'btnD']));
  }
  dimA(A, 'W', 0, EH * 0.4, EW, EH * 0.4); dimA(A, 'H', EW * 0.65, 0, EW * 0.65, EH);
  dimA(A, 'petTB', EW / 2, -B, EW / 2, -B - v.petTB); dimA(A, 'petS', EW + B, EH / 2, EW + B + v.petS, EH / 2); labA(A, 'clear', EW * 0.15, EH * 0.75);
  if (B > 0) dimA(A, 'depth', EW * 0.3, 0, EW * 0.3, -B);
  return { parts: [P], info: [['Envelope panel', `${r1(EW)} × ${r1(EH)}`]] };
}
// ---- polygon (hexagonal) envelope: one triangle flap on every side ----
function genPolyEnv(v, t, warn, A) {
  const n = Math.round(clamp(v.n, 3, 12)), s = v.s + t * Math.tan(Math.PI / n), vs = regPoly(n, s), c = centroid(vs), P = newPart('Polygon envelope'), it = [];
  for (let i = 0; i < n; i++) {
    const a = vs[i], b = vs[(i + 1) % n], nn = outN(a, b, c), m = V2.mul(V2.add(a, b), 0.5), h = s / 2 * Math.tan(v.ang * D2R), tip = V2.add(m, V2.mul(nn, h));
    it.push(pt(a.x, a.y), pt(tip.x, tip.y, v.tipR)); P.score.push(seg(a.x, a.y, b.x, b.y));
  }
  P.outline = poly(it);
  dimA(A, 's', vs[0].x, vs[0].y - 4, vs[1].x, vs[1].y - 4); labA(A, 'n', 0, 0); labA(A, 'ang', it[1].x, it[1].y); labA(A, 'tipR', it[3].x, it[3].y);
  if (v.ang < 180 / n + 1) warn.push(W('Flaps are too shallow to cover the middle.', ['ang']));
  return { parts: [P], info: [['Sides', String(n)], ['Side (score)', s], ['Flap height', s / 2 * Math.tan(v.ang * D2R)]] };
}
// ---- side-seam envelope (dome / rounded / oval flap) ----
function genSeamEnv(v, t, warn, A) {
  const EW = envEW(v, t), EH = envEH(v, t), g = v.glue, gi = Math.min(g, EH / 4), bd = v.botD, bi = Math.min(bd, EW / 4);
  const x0 = g, x1 = g + EW, x2 = g + 2 * EW, fd = v.flapD, P = newPart('Envelope'), top = [];
  // closing flap on the front panel
  if (v.flap === 'oval') top.push(pt(x0, 0), arcOf(chordArc({ x: x0, y: 0 }, { x: x1, y: 0 }, fd, 1)));
  else { const r = v.flap === 'dome' ? Math.min(EW / 2, fd) : v.flapR; top.push(pt(x0, 0), pt(x0, -fd, r), pt(x1, -fd, r)); }
  top.push(pt(x1, 0));
  // thumb cut in the back panel
  const cx = x1 + EW / 2, ow = v.openW, od = v.openD;
  if (v.open === 'semi') top.push(pt(cx - ow / 2, 0), arcItem(cx, 0, ow / 2, Math.PI, 0));
  else if (v.open === 'wide') top.push(pt(cx - ow / 2, 0, v.openR), pt(cx - ow / 2, od, v.openR), pt(cx + ow / 2, od, v.openR), pt(cx + ow / 2, 0, v.openR));
  else if (v.open === 'arc') { const sl = Math.min(ow * 0.12, 15); top.push(pt(cx - ow / 2 - sl, 0), arcOf(chordArc({ x: cx - ow / 2, y: od * 0.25 }, { x: cx + ow / 2, y: od * 0.25 }, od * 0.75, -1)), pt(cx + ow / 2 + sl, 0)); }
  P.outline = poly([...top, pt(x2, 0), pt(x2, EH), pt(x1, EH), pt(x1 - bi, EH + bd), pt(x0 + bi, EH + bd), pt(x0, EH), pt(0, EH - gi), pt(0, gi), pt(x0, 0)]);
  P.score.push(seg(x0, 0, x1, 0), seg(x0, 0, x0, EH), seg(x1, 0, x1, EH), seg(x0, EH, x1, EH));
  P.glue.push(shrinkPoly([pt(x0, 0), pt(0, gi), pt(0, EH - gi), pt(x0, EH)], 1.5), shrinkPoly([pt(x0, EH), pt(x0 + bi, EH + bd), pt(x1 - bi, EH + bd), pt(x1, EH)], 1.5));
  if (v.slitOn) {
    // closed, the flap folds over the back panel's top edge and its tip lands 'flapD' below it; the slit sits so the tip ends inside it
    const r = v.slitW / 2, sy = v.slitY, open = v.open === 'none' ? 0 : v.open === 'semi' ? ow / 2 : od;
    P.cut.push(new Path().arc(cx, sy, r, Math.PI, 2 * Math.PI, 'M')); labA(A, 'slitW', cx + r, sy); gapA(A, 'slitY', 'y', cx - r, 0, cx - r, sy, cx - r - 4, -16);
    if (fd > sy + 0.01) warn.push(W(`Closed, the flap tip reaches ${r1(fd)} mm down, past the slit ends at ${r1(sy)} mm — move the slit down or shorten the flap.`, ['slitY', 'flapD']));
    else if (fd < sy - r + 2) warn.push(W(`Closed, the flap tip (${r1(fd)} mm down) does not reach far enough under the slit (top at ${r1(sy - r)} mm) to tuck in.`, ['slitY', 'flapD']));
    if (sy - r < open + 2) warn.push(W('The slit overlaps the thumb cut — move it lower (a longer flap moves it down automatically) or make the thumb cut smaller.', ['slitY', 'openW', 'openD']));
    if (v.slitW > (v.flap === 'oval' ? ow : EW) * 0.95) {}
  }
  if (v.open !== 'none') { dimA(A, 'openW', cx - ow / 2, -6, cx + ow / 2, -6); if (v.open !== 'semi') dimA(A, 'openD', cx + ow / 2 + 6, 0, cx + ow / 2 + 6, od); if (v.open === 'wide') labA(A, 'openR', cx - ow / 2, od); }
  dimA(A, 'W', x0, EH * 0.5, x1, EH * 0.5); dimA(A, 'H', x0 + EW * 0.7, 0, x0 + EW * 0.7, EH); dimA(A, 'flapD', x0 + EW / 2, 0, x0 + EW / 2, -fd);
  if (v.flap === 'rounded') labA(A, 'flapR', x1, -fd); dimA(A, 'glue', 0, EH * 0.7, g, EH * 0.7); dimA(A, 'botD', x0 + EW * 0.3, EH, x0 + EW * 0.3, EH + bd); labA(A, 'clear', x0 + EW * 0.15, EH * 0.85);
  if (ow > EW - 4) warn.push(W('The thumb cut is wider than the back panel.', ['openW']));
  return { parts: [P], info: [['Panels', `${r1(EW)} × ${r1(EH)}`], ['Fits a card of', `${r1(v.W)} × ${r1(v.H)}`]] };
}
// ---- flapless envelope / flapless envelope box ----
function genFlapless(v, t, warn, A) {
  const EW = envEW(v, t), EH = envEH(v, t), B = v.depth > 0 ? v.depth + t : 0, sw = v.sideW, ch = Math.min(v.sideCh, sw), P = newPart('Envelope');
  const yb = EH + B, nd = v.notchD / 2, cx = EW / 2;
  const it = [pt(0, 0)];
  if (nd > 0) it.push(pt(cx - nd, 0), arcItem(cx, 0, nd, Math.PI, 0));
  it.push(pt(EW, 0), pt(EW + B, 0), pt(EW + B + sw, ch, 2), pt(EW + B + sw, EH - ch, 2), pt(EW + B, EH), pt(EW, EH), pt(EW, yb + EH));
  if (nd > 0) it.push(pt(cx + nd, yb + EH), arcItem(cx, yb + EH, nd, 0, -Math.PI));
  it.push(pt(0, yb + EH), pt(0, EH), pt(-B, EH), pt(-B - sw, EH - ch, 2), pt(-B - sw, ch, 2), pt(-B, 0));
  P.outline = poly(it);
  P.score.push(seg(0, 0, 0, EH), seg(EW, 0, EW, EH), seg(0, EH, EW, EH));
  if (B > 0) P.score.push(seg(-B, 0, -B, EH), seg(EW + B, 0, EW + B, EH), seg(0, EH + B, EW, EH + B));
  P.glue.push(shrinkPoly([pt(EW + B, 0), pt(EW + B + sw, ch), pt(EW + B + sw, EH - ch), pt(EW + B, EH)], 1.5), shrinkPoly([pt(-B, EH), pt(-B - sw, EH - ch), pt(-B - sw, ch), pt(-B, 0)], 1.5));
  dimA(A, 'W', 0, EH * 0.5, EW, EH * 0.5); dimA(A, 'H', EW * 0.7, 0, EW * 0.7, EH); dimA(A, 'sideW', EW + B, EH * 0.6, EW + B + sw, EH * 0.6);
  if (nd > 0) dimA(A, 'notchD', cx - nd, -6, cx + nd, -6); if (B > 0) dimA(A, 'depth', EW * 0.3, EH, EW * 0.3, EH + B); labA(A, 'clear', EW * 0.15, EH * 0.8); labA(A, 'sideCh', EW + B + sw, ch);
  return { parts: [P], info: [['Panels', `${r1(EW)} × ${r1(EH)}`], ['Fits a card of', `${r1(v.W)} × ${r1(v.H)}`]].concat(B ? [['Side band (box depth + t)', B]] : []) };
}
// ---- trifold envelope (with optional pocket) ----
const TRI_STYLE = { point: { S: 0.14, D: 0.28, r: 0, tr: 0 }, round: { S: 0.17, D: 0.29, r: 3, tr: 6 }, arc: { S: 0.28, D: 0.43, r: 0, tr: 0 }, long: { S: 0.10, D: 0.50, r: 10, tr: 10 } };
const triAuto = k => (v, t) => { const s = TRI_STYLE[v.flap] || TRI_STYLE.point; return k === 'r' || k === 'tr' ? s[k] : r1(s[k] * envEH(v, t)); };
function genTrifold(v, t, warn, A) {
  const EW = envEW(v, t), EH = envEH(v, t), S = v.flapS, D = Math.max(v.flapD, S + 1), xc = D, x1 = xc + EW, x2 = x1 + EW - v.inner, P = newPart('Trifold envelope');
  const left = [];
  if (v.flap === 'arc') left.push(pt(xc - S, EH), arcOf(chordArc({ x: xc - S, y: EH }, { x: xc - S, y: 0 }, D - S, 1)), pt(xc - S, 0));
  else left.push(pt(xc - S, EH, v.flapR), pt(0, EH / 2, v.tipR), pt(xc - S, 0, v.flapR));
  const it = [...left, pt(x2, 0), pt(x2, EH)];
  if (v.pocketOn) {
    const ph = v.pocketH, pv = v.pocketV, g = v.pocketG, gi = Math.min(g, ph / 4), mx = (x1 + x2) / 2;
    it.push(pt(x2 + g, EH + gi * 0.5), pt(x2 + g, EH + ph - gi * 0.5), pt(x2, EH + ph), pt(mx, EH + ph - pv, v.pocketVR), pt(x1, EH + ph), pt(x1 - g, EH + ph - gi * 0.5), pt(x1 - g, EH + gi * 0.5), pt(x1, EH));
    P.score.push(seg(x1, EH, x2, EH), seg(x2, EH, x2, EH + ph), seg(x1, EH, x1, EH + ph));
    P.glue.push(shrinkPoly([pt(x2, EH), pt(x2 + g, EH + gi * 0.5), pt(x2 + g, EH + ph - gi * 0.5), pt(x2, EH + ph)], 1.2), shrinkPoly([pt(x1, EH + ph), pt(x1 - g, EH + ph - gi * 0.5), pt(x1 - g, EH + gi * 0.5), pt(x1, EH)], 1.2));
    dimA(A, 'pocketH', x2 - 6, EH, x2 - 6, EH + ph); dimA(A, 'pocketV', mx, EH + ph, mx, EH + ph - pv); dimA(A, 'pocketG', x2, EH + ph * 0.5, x2 + g, EH + ph * 0.5);
    if (v.pocketVR > 0) labA(A, 'pocketVR', mx, EH + ph - pv);
    if (pv >= ph) warn.push(W('The pocket notch is deeper than the pocket.', ['pocketV']));
  }
  it.push(pt(xc - S, EH));
  P.outline = poly(it);
  P.score.push(seg(xc, 0, xc, EH), seg(x1, 0, x1, EH));
  dimA(A, 'W', xc, EH * 0.45, x1, EH * 0.45); dimA(A, 'H', x1 + (x2 - x1) * 0.5, 0, x1 + (x2 - x1) * 0.5, EH); dimA(A, 'flapD', 0, EH * 0.2, xc, EH * 0.2); dimA(A, 'flapS', xc - S, EH * 0.06, xc, EH * 0.06);
  if (v.inner > 0) gapA(A, 'inner', 'x', x2, EH * 0.8, x1 + EW, EH * 0.8, EH * 0.8, 0);
  if (v.flap !== 'arc') labA(A, 'tipR', 0, EH / 2); if (v.flapR > 0 && v.flap !== 'arc') labA(A, 'flapR', xc - S, 0); labA(A, 'clear', xc + EW * 0.15, EH * 0.85);
  return { parts: [P], info: [['Panels', `${r1(EW)} / ${r1(EW - v.inner)} × ${r1(EH)}`], ['Fits a card of', `${r1(v.W)} × ${r1(v.H)}`]] };
}
// ---- pocket sleeve envelope: front with a shaped opening, back, glue + bottom flap ----
const SLV = { semi: [0.23, 0.12], v: [0.32, 0.15], arc: [0.47, 0.08], wave: [0.85, 0.14], diag: [0.78, 0.39], corner: [0.6, 0.42], cusp: [0.63, 0.45], steps: [0.86, 0.73], curvev: [0.92, 0.16] };
const slvAuto = i => (v, t) => r1((SLV[v.open] || SLV.semi)[i] * (i === 0 ? envEW(v, t) : envEH(v, t)));
function genPocketSleeve(v, t, warn, A) {
  const EW = envEW(v, t), EH = envEH(v, t), g = v.glue, bd = v.botD, bi = Math.min(bd * 0.8, EW / 4), x0 = g, x1 = g + EW, x2 = x1 + EW;
  const ow = Math.min(v.openW, EW), od = Math.min(v.openD, EH - 10), cx = x0 + EW / 2, P = newPart('Pocket sleeve');
  let yL = 0;            // where the front's top edge meets the glue flap
  const top = [];        // front top edge, from the left crease to the middle crease
  const o = v.open;
  if (o === 'semi') top.push(pt(x0, 0), pt(cx - ow / 2, 0), arcItem(cx, 0, ow / 2, Math.PI, 0), pt(x1, 0));
  else if (o === 'v') top.push(pt(x0, 0), pt(cx - ow / 2, 0), pt(cx, od, v.openR), pt(cx + ow / 2, 0), pt(x1, 0));
  else if (o === 'arc') top.push(pt(x0, 0), pt(cx - ow / 2, 0), arcOf(chordArc({ x: cx - ow / 2, y: 0 }, { x: cx + ow / 2, y: 0 }, od, -1)), pt(x1, 0));
  else if (o === 'wave') { const a = { x: cx - ow / 2, y: 0 }, b = { x: cx + ow / 2, y: 0 }, m = { x: cx, y: od }, k = ow * 0.25;
    top.push(pt(x0, 0), cub(a, { x: a.x + k, y: 0 }, { x: m.x - k * 0.9, y: od }, m), cub(m, { x: m.x + k * 0.9, y: od }, { x: b.x - k, y: 0 }, b), pt(x1, 0)); }
  else if (o === 'diag') { yL = od; top.push(pt(x0, od, v.openR), pt(x0 + ow, 0, v.openR), pt(x1, 0)); }
  else if (o === 'corner') { yL = od; top.push(pt(x0, od), cub({ x: x0, y: od }, { x: x0, y: od * 0.45 }, { x: x0 + ow * 0.45, y: 0 }, { x: x0 + ow, y: 0 }), pt(x1, 0)); }
  else if (o === 'cusp') { const a = { x: cx - ow / 2, y: 0 }, b = { x: cx + ow / 2, y: 0 }, m = { x: cx, y: od };
    top.push(pt(x0, 0), pt(a.x, 0, v.openR), cub(a, { x: a.x + ow * 0.28, y: od * 0.2 }, { x: cx, y: od * 0.5 }, m), cub(m, { x: cx, y: od * 0.5 }, { x: b.x - ow * 0.28, y: od * 0.2 }, b), pt(b.x, 0, v.openR), pt(x1, 0)); }
  else if (o === 'steps') { yL = od; const n = Math.max(1, Math.round(v.steps)), dx = ow / n, dy = od / n; top.push(pt(x0, od));
    for (let i = 0; i < n; i++) { const p = { x: x0 + i * dx, y: od - i * dy }, q = { x: p.x + dx, y: p.y - dy }; top.push(cub(p, { x: p.x + dx * 0.7, y: p.y }, { x: q.x - dx * 0.3, y: q.y + dy * 0.15 }, { x: q.x - dx * 0.15, y: q.y + dy * 0.05 }), cub({ x: q.x - dx * 0.15, y: q.y + dy * 0.05 }, { x: q.x - dx * 0.05, y: q.y }, { x: q.x, y: q.y }, q)); }
    top.push(pt(x1, 0)); }
  else if (o === 'curvev') { const sr = Math.min(v.openR || 4, ow * 0.1), a = { x: cx - ow / 2 + sr, y: sr }, b = { x: cx + ow / 2 - sr, y: sr }, m = { x: cx, y: od };
    top.push(pt(x0, 0), pt(cx - ow / 2, 0), arcItem(cx - ow / 2 + sr, 0, sr, Math.PI, Math.PI / 2), cub(a, { x: a.x + ow * 0.3, y: sr }, { x: m.x - ow * 0.08, y: od * 0.8 }, m), cub(m, { x: m.x + ow * 0.08, y: od * 0.8 }, { x: b.x - ow * 0.3, y: sr }, b), arcItem(cx + ow / 2 - sr, 0, sr, Math.PI / 2, 0), pt(x1, 0)); }
  const gH = EH - yL, gi = Math.min(g, gH / 4);
  P.outline = poly([...top, pt(x2, 0), pt(x2, EH), pt(x1, EH), pt(x1 - bi, EH + bd), pt(x0 + bi, EH + bd), pt(x0, EH), pt(0, EH - gi), pt(0, yL + gi), pt(x0, yL)]);
  P.score.push(seg(x0, yL, x0, EH), seg(x1, 0, x1, EH), seg(x0, EH, x1, EH));
  P.glue.push(shrinkPoly([pt(x0, yL), pt(0, yL + gi), pt(0, EH - gi), pt(x0, EH)], 1.5), shrinkPoly([pt(x0, EH), pt(x0 + bi, EH + bd), pt(x1 - bi, EH + bd), pt(x1, EH)], 1.5));
  dimA(A, 'W', x1, EH * 0.5, x2, EH * 0.5); dimA(A, 'H', x1 + EW * 0.7, 0, x1 + EW * 0.7, EH);
  const ax = ['diag', 'corner', 'steps'].includes(o) ? x0 : cx - ow / 2;
  dimA(A, 'openW', ax, -6, ax + ow, -6); dimA(A, 'openD', ['diag', 'corner', 'steps'].includes(o) ? x0 + 6 : cx, 0, ['diag', 'corner', 'steps'].includes(o) ? x0 + 6 : cx, od);
  dimA(A, 'glue', 0, EH * 0.8, g, EH * 0.8); dimA(A, 'botD', x0 + EW * 0.5, EH, x0 + EW * 0.5, EH + bd); labA(A, 'clear', x1 + EW * 0.15, EH * 0.85);
  if (v.open === 'steps') labA(A, 'steps', x0 + ow * 0.5, od * 0.5);
  return { parts: [P], info: [['Panels', `${r1(EW)} × ${r1(EH)}`], ['Fits a card of', `${r1(v.W)} × ${r1(v.H)}`]] };
}
