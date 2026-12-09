// ---- Paper bags ----
// Shopping-bag family layout: glue | front | gusset | back | gusset.  y = 0 is the top edge of the blank,
// y = tf is the fold-over line (the finished bag's top edge), y = Yb the bottom fold.
function stadium(cx, cy, w, hgt) { return rect(cx - w / 2, cy - hgt / 2, cx + w / 2, cy + hgt / 2, Math.min(w, hgt) / 2); }
function bulgeItem(x0, x1, y, d) {   // half-ellipse bulging upwards (towards -y) from (x0,y) to (x1,y)
  const k = 0.5523, c = (x0 + x1) / 2, a = (x1 - x0) / 2;
  return bzItem(x0, y, [[x0, y - k * d, c - k * a, y - d, c, y - d], [c + k * a, y - d, x1, y - k * d, x1, y]]);
}
function ellipse(cx, cy, rx, ry) {
  const k = 0.5523, p = new Path().M(cx + rx, cy);
  p.C(cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry).C(cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy)
   .C(cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry).C(cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy).Z();
  return p;
}
// row of round scallops between x0 and x1 on the line y (bulging upwards), as close to width w as fits
function scallopRow(x0, x1, y, w, d) {
  const n = Math.max(1, Math.round((x1 - x0) / w)), s = (x1 - x0) / n, out = [];
  for (let k = 0; k < n; k++) out.push(bulgeItem(x0 + k * s, x0 + (k + 1) * s, y, d));
  return out;
}
function genBag(v, t, warn, A) {
  const PW = v.W + t, PD = v.D + t, g = v.glue, tf = v.top, Yb = tf + v.H;
  const bh = PD / 2 + v.overlap, YT = Yb + bh;
  const gi = Math.min(g * Math.tan(15 * D2R), 8);
  const xs = [g, g + PW, g + PW + PD, g + 2 * PW + PD, g + 2 * PW + 2 * PD];
  const P = newPart('Bag'), extra = [];
  const panels = [xs[0] + PW / 2, xs[2] + PW / 2];
  const isL = i => i === 0 || i === 2;
  const scal = !!v.scalOn, notch = false;
  // ---------- top edge ----------
  const top = [];
  for (let i = 0; i < 4; i++) {
    const x0 = xs[i], x1 = xs[i + 1], c = (x0 + x1) / 2;
    top.push(pt(x0, 0));
    if (isL(i) && v.handle === 'loop') {
      const R = Math.min(v.loopW, PW - 4) / 2, r = Math.max(2, R - v.loopBand), leg = v.loopLeg, ih = Math.max(2, R + leg - v.loopTop - leg);
      if (scal) top.push(...scallopRow(x0, c - R, 0, v.scalW, v.scalD).slice(0)); // scallops either side of the loop
      top.push(pt(c - R, 0), pt(c - R, -leg), bulgeItem(c - R, c + R, -leg, R), pt(c + R, -leg), pt(c + R, 0));
      if (scal) top.push(...scallopRow(c + R, x1, 0, v.scalW, v.scalD));
      const hole = poly([pt(c - r, 0), pt(c - r, -leg), bulgeItem(c - r, c + r, -leg, ih), pt(c + r, -leg), pt(c + r, 0)]);
      P.inner.push(hole);
      if (i === 0) {
        dimA(A, 'loopW', c - R, 6, c + R, 6);
        gapA(A, 'loopBand', 'x', c + r, 0, c + R, 0, 0, 16);
        gapA(A, 'loopTop', 'y', c, -leg - ih, c, -leg - R, c, 20);
        if (leg > 0) gapA(A, 'loopLeg', 'y', c - R, 0, c - R, -leg, c - R, -18);
      }
    } else if (scal) top.push(...scallopRow(x0, x1, 0, v.scalW, v.scalD));
    top.push(pt(x1, 0));
  }
  // ---------- bottom edge ----------
  let bottom, gb;
  if (v.bottom === 'fold') { bottom = [pt(xs[0], YT), pt(xs[4], YT)]; gb = YT; }
  else {
    bottom = []; gb = Yb;
    if (v.bottom === 'slit') {
      const o = v.slitOpen;
      for (let i = 0; i < 4; i++) bottom.push(pt(xs[i], Yb), pt(xs[i] + o, YT), pt(xs[i + 1] - o, YT), pt(xs[i + 1], Yb));
      gapA(A, 'slitOpen', 'x', xs[1] - o, YT, xs[1], Yb, YT, 16);
    } else {
      const ti = v.taperIn, td = Math.min(v.taperDepth, bh - 1);
      for (let i = 0; i < 4; i++) bottom.push(pt(xs[i], Yb), pt(xs[i] + ti, Yb + td), pt(xs[i] + ti, YT), pt(xs[i + 1] - ti, YT), pt(xs[i + 1] - ti, Yb + td), pt(xs[i + 1], Yb));
      gapA(A, 'taperIn', 'x', xs[1], Yb, xs[1] + ti, Yb + td, YT, 16);
      gapA(A, 'taperDepth', 'y', xs[1] + ti, Yb, xs[1] + ti, Yb + td, xs[1] + ti, 18);
    }
  }
  P.outline = poly([pt(0, gi), pt(g, 0), ...top, ...bottom.slice().reverse(), pt(g, gb), pt(0, gb - gi)]);
  // ---------- creases ----------
  const foldB = v.bottom === 'fold';
  for (let i = 0; i < 4; i++) P.score.push(seg(xs[i], 0, xs[i], foldB ? YT : Yb));
  for (const xg of [xs[1], xs[3]]) {
    const m = xg + PD / 2;
    P.score.push(seg(m, 0, m, YT));                                                // gusset centre, through the bottom
    P.score.push(new Path().M(xg, Yb).L(m, Yb - PD / 2).L(xg + PD, Yb));           // triangle above the bottom fold
  }
  if (tf > 0) P.score.push(seg(0, tf, xs[4], tf));
  P.score.push(seg(foldB ? 0 : g, Yb, xs[4], Yb));
  if (v.upper === 'full') P.score.push(seg(0, Yb - PD / 2, xs[4], Yb - PD / 2));
  else if (v.upper === 'front') P.score.push(seg(0, Yb - PD / 2, xs[1] + PD / 2, Yb - PD / 2), seg(xs[3] + PD / 2, Yb - PD / 2, xs[4], Yb - PD / 2));
  else P.score.push(seg(xs[1] + PD / 2, Yb - PD / 2, xs[3] + PD / 2, Yb - PD / 2));
  if (foldB) {
    const dd = Math.min(bh, PW / 2);
    for (const [x0, x1] of [[xs[0], xs[1]], [xs[2], xs[3]]]) P.score.push(seg(x0, Yb, x0 + dd, Yb + dd), seg(x1, Yb, x1 - dd, Yb + dd));
    P.score.push(seg(xs[0], Yb, xs[0] - g, Yb - g));                               // continues into the glue strip
  }
  // ---------- handles (mirrored around the fold line when there is a fold-over) ----------
  const ref = tf;                      // finished top edge
  if (v.handle === 'rope') {
    for (const cx of panels) for (const sg of [-1, 1]) {
      P.inner.push(circle(cx + sg * v.holeSp / 2, ref + v.holeY, v.holeD / 2));
      if (tf > 0) P.inner.push(circle(cx + sg * v.holeSp / 2, ref - v.holeY, v.holeD2 / 2));
    }
    const cx = panels[0];
    dimA(A, 'holeSp', cx - v.holeSp / 2, ref + v.holeY, cx + v.holeSp / 2, ref + v.holeY);
    gapA(A, 'holeY', 'y', cx - v.holeSp / 2, ref, cx - v.holeSp / 2, ref + v.holeY, cx - v.holeSp / 2, -18);
    labA(A, 'holeD', cx + v.holeSp / 2, ref + v.holeY);
    if (tf > 0) labA(A, 'holeD2', cx + v.holeSp / 2, ref - v.holeY);
    if (v.holeSp + v.holeD > PW - 4) warn.push(W('Handle holes reach past the panel edges.', ['holeSp']));
    if (tf > 0 && v.holeY + v.holeD2 / 2 > tf - 1) warn.push(W('The fold-over is too short for the mirrored holes — make it taller or move the holes closer to the fold.', ['top', 'holeY']));
  }
  if (v.handle === 'diecut') {
    const hw = Math.min(v.handW, PW - 10);
    for (const cx of panels) {
      P.inner.push(stadium(cx, ref + v.handY + v.handH / 2, hw, v.handH));
      if (tf > 0) P.inner.push(stadium(cx, ref - v.handY - v.handH / 2, hw, v.handH));
    }
    const cx = panels[0];
    dimA(A, 'handW', cx - hw / 2, ref + v.handY + v.handH / 2, cx + hw / 2, ref + v.handY + v.handH / 2);
    dimA(A, 'handH', cx + hw / 2 + 4, ref + v.handY, cx + hw / 2 + 4, ref + v.handY + v.handH);
    gapA(A, 'handY', 'y', cx - hw / 2, ref, cx - hw / 2, ref + v.handY, cx - hw / 2, -18);
    if (v.handW > hw + 0.01) warn.push(W('Die-cut handle is wider than the panel.', ['handW']));
    if (tf > 0 && v.handY + v.handH > tf - 1) warn.push(W('The fold-over is too short for the mirrored handle slot — make it taller or the slot smaller.', ['top', 'handY', 'handH']));
  }
  if (v.handle === 'flat') {
    if (tf <= 0) warn.push(W('Flat handles are glued under the fold-over — set a fold-over height.', ['top', 'handle']));
    else {
      const r = Math.min(1, v.flatOff);
      for (const cx of panels) for (const sg of [-1, 1]) {
        const c = cx + sg * v.flatSp / 2, x0 = c - v.flatSW / 2, x1 = c + v.flatSW / 2;
        P.cut.push(poly([pt(x0, tf), pt(x0, tf + v.flatOff, r), pt(x1, tf + v.flatOff, r), pt(x1, tf)], false));
      }
      const cx = panels[0];
      dimA(A, 'flatSW', cx - v.flatSp / 2 - v.flatSW / 2, tf + v.flatOff + 4, cx - v.flatSp / 2 + v.flatSW / 2, tf + v.flatOff + 4);
      dimA(A, 'flatSp', cx - v.flatSp / 2, tf + v.flatOff + 12, cx + v.flatSp / 2, tf + v.flatOff + 12);
      gapA(A, 'flatOff', 'y', cx + v.flatSp / 2 + v.flatSW / 2, tf, cx + v.flatSp / 2 + v.flatSW / 2, tf + v.flatOff, cx + v.flatSp / 2 + v.flatSW / 2, 16);
      if (v.flatSp + v.flatSW > PW - 4) warn.push(W('Flat handle slits reach past the panel edges.', ['flatSp', 'flatSW']));
    }
    if (v.stripsOn) {
      const L = v.flatL, w = v.flatW, bb = partsBounds([P]);
      for (let k = 0; k < 2; k++) {
        const S = newPart('Handle ' + (k + 1)), x0 = g + k * (L + 15), y0 = bb.y + bb.h + 15;
        S.outline = rect(x0, y0, x0 + L, y0 + w);
        S.score.push(seg(x0, y0 + w / 3, x0 + L, y0 + w / 3), seg(x0, y0 + 2 * w / 3, x0 + L, y0 + 2 * w / 3));
        extra.push(S);
        if (k === 0) { dimA(A, 'flatL', x0, y0 + w / 2, x0 + L, y0 + w / 2); dimA(A, 'flatW', x0 + L * 0.85, y0, x0 + L * 0.85, y0 + w); }
      }
    }
  }
  if (scal) { labA(A, 'scalW', xs[0] + v.scalW / 2, -v.scalD); labA(A, 'scalD', xs[0] + v.scalW * 1.5, -v.scalD); }
  // ---------- glue ----------
  P.glue.push(poly([pt(1, gi + 1), pt(g - 1, 1.5), pt(g - 1, gb - 1.5), pt(1, gb - gi - 1)]));
  if (foldB) P.glue.push(rect(xs[0] + 1, YT - v.overlap + 1, xs[1] - 1, YT - 1));
  // ---------- warnings + measurements ----------
  if (scal && tf > 0) warn.push(W('The scallops are on the fold-over edge, so they end up inside the bag — set the fold-over to 0.', ['scalOn', 'top']));
  if (v.handle === 'loop' && tf > 0) warn.push(W('The loop handle sits on the fold-over edge, so it ends up inside the bag — set the fold-over to 0.', ['handle', 'top']));
  if (v.overlap > PD / 2) warn.push(W('Bottom overlap is larger than half the gusset.', ['overlap']));
  dimA(A, 'W', xs[0], Yb * 0.55, xs[1], Yb * 0.55); dimA(A, 'D', xs[1], Yb * 0.4, xs[2], Yb * 0.4);
  dimA(A, 'H', xs[2] + PW * 0.5, tf, xs[2] + PW * 0.5, Yb);
  if (tf > 0) dimA(A, 'top', xs[2] + PW * 0.85, 0, xs[2] + PW * 0.85, tf);
  dimA(A, 'glue', 0, Yb * 0.7, g, Yb * 0.7);
  dimA(A, 'overlap', xs[0] + PW * 0.5, YT - v.overlap, xs[0] + PW * 0.5, YT);
  return { parts: [P, ...extra], info: [['Front/back panel', PW], ['Gusset', PD], ['Body height (fold-over to bottom fold)', v.H], ['Bottom section', bh]] };
}

// ---- Gift bag with flap: pinch-flat top (gussets tuck in), one-fold closing flap, snap-lock bottom ----
// Layout: glue | front (carries the flap) | gusset | back | gusset
function arcBump(P, Q, outx, outy) {   // semicircle on chord P→Q bulging towards (outx,outy)
  const mx = (P.x + Q.x) / 2, my = (P.y + Q.y) / 2, r = Math.hypot(Q.x - P.x, Q.y - P.y) / 2, a0 = Math.atan2(P.y - my, P.x - mx);
  const s = (Math.cos(a0 + Math.PI / 2) * outx + Math.sin(a0 + Math.PI / 2) * outy) > 0 ? 1 : -1;
  return arcItem(mx, my, r, a0, a0 + s * Math.PI);
}
function genGiftBag(v, t, warn, A) {
  const PW = v.W + t, PD = v.D + t, PH = v.H, g = v.glue;
  const gi = Math.min(g * Math.tan(15 * D2R), 8);
  const xs = [g, g + PW, g + PW + PD, g + 2 * PW + PD, g + 2 * PW + 2 * PD];
  const P = newPart('Gift bag');
  const x0 = xs[0], x1 = xs[1], c = (x0 + x1) / 2, FH = v.flapH;
  // ---------- flap on the front panel ----------
  const flap = [pt(x0, 0)];
  if (v.flapShape === 'straight' || v.flapShape === 'handle') flap.push(pt(x0, -FH, v.flapR), pt(x1, -FH, v.flapR));
  else {
    const side = Math.min(v.flapSide, FH - 2), dome = FH - side;
    if (v.flapShape === 'round') flap.push(pt(x0, -side), bulgeItem(x0, x1, -side, dome), pt(x1, -side));
    else {
      // scallops placed along the dome: sample the half-ellipse, then bulge each chord outwards
      const N = 400, pts = [];
      for (let i = 0; i <= N; i++) { const a = Math.PI - Math.PI * i / N; pts.push({ x: c + Math.cos(a) * PW / 2, y: -side - Math.sin(a) * dome }); }
      const len = []; let L = 0; for (let i = 0; i < N; i++) { L += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); len.push(L); }
      const n = Math.max(3, Math.round(L / v.scalW)), step = L / n, at = d => { let i = len.findIndex(l => l >= d); if (i < 0) i = N - 1; return pts[i + 1]; };
      flap.push(pt(x0, -side));
      let prev = { x: x0, y: -side };
      for (let k = 1; k <= n; k++) {
        const q = k === n ? { x: x1, y: -side } : at(k * step);
        flap.push(arcBump(prev, q, (prev.x + q.x) / 2 - c, (prev.y + q.y) / 2 + side));
        prev = q;
      }
      flap.push(pt(x1, -side));
      labA(A, 'scalW', c, -FH);
    }
    gapA(A, 'flapSide', 'y', x0, 0, x0, -side, x0, -18);
  }
  flap.push(pt(x1, 0));
  // ---------- snap-lock bottom (tongue on the front, recess on the back, hooked gusset flaps) ----------
  const D = v.snapD, a = Math.min(PD / 2, D - 2), hk = v.hook, rr = v.snapR;
  const ins = clamp((PW - v.tongueW) / 2, 0, PW / 2 - 1), iy = Math.min(ins, D), rw = Math.min(v.recessW, PW - 2), rd = Math.min(v.recessD, D - 1);
  const m3 = (xs[2] + xs[3]) / 2;
  const bot = [
    pt(xs[0], PH), pt(xs[0] + ins, PH + iy), pt(xs[0] + ins, PH + D, rr), pt(xs[1] - ins, PH + D, rr), pt(xs[1] - ins, PH + iy), pt(xs[1], PH),
    pt(xs[1], PH + D), pt(xs[2] - a + hk, PH + D, Math.min(2, hk / 2)), pt(xs[2] - a, PH + a), pt(xs[2], PH),
    pt(xs[2], PH + D), pt(m3 - rw / 2, PH + D, rr), pt(m3 - rw / 2, PH + D - rd), pt(m3 + rw / 2, PH + D - rd), pt(m3 + rw / 2, PH + D, rr), pt(xs[3], PH + D), pt(xs[3], PH),
    pt(xs[3] + a, PH + a), pt(xs[3] + a - hk, PH + D, Math.min(2, hk / 2)), pt(xs[4], PH + D), pt(xs[4], PH)];
  P.outline = poly([pt(0, gi), pt(g, 0), ...flap, pt(xs[4], 0), ...bot.slice().reverse(), pt(g, PH), pt(0, PH - gi)]);
  // ---------- creases ----------
  for (let i = 0; i < 4; i++) P.score.push(seg(xs[i], 0, xs[i], PH));
  P.score.push(seg(x0, 0, x1, 0), seg(xs[0], PH, xs[4], PH));
  for (const xg of [xs[1], xs[3]]) { const m = xg + PD / 2; P.score.push(seg(m, 0, m, PH - PD / 2), new Path().M(xg, PH).L(m, PH - PD / 2).L(xg + PD, PH)); }
  // ---------- ribbon holes / handle slots, mirrored between the flap and the back panel ----------
  const bx = (xs[2] + xs[3]) / 2;
  if (v.flapShape === 'handle') {
    const hw = Math.min(v.handW, PW - 10);
    P.inner.push(stadium(c, -v.handY - v.handH / 2, hw, v.handH), stadium(c, v.handY + v.handH / 2, hw, v.handH), stadium(bx, v.handY + v.handH / 2, hw, v.handH));
    dimA(A, 'handW', bx - hw / 2, v.handY + v.handH / 2, bx + hw / 2, v.handY + v.handH / 2);
    dimA(A, 'handH', bx + hw / 2 + 4, v.handY, bx + hw / 2 + 4, v.handY + v.handH);
    gapA(A, 'handY', 'y', bx - hw / 2, 0, bx - hw / 2, v.handY, bx - hw / 2, -18);
    labA(A, 'flapR', x1, -FH);
    if (v.handY + v.handH > FH - 2) warn.push(W('The flap is too short for the handle slot.', ['flapH', 'handY', 'handH']));
  } else if (v.ribbonOn) {
    for (const sg of [-1, 1]) P.inner.push(circle(c + sg * v.holeSp / 2, -v.holeY, v.holeD2 / 2), circle(bx + sg * v.holeSp / 2, v.holeY, v.holeD / 2));
    dimA(A, 'holeSp', bx - v.holeSp / 2, v.holeY, bx + v.holeSp / 2, v.holeY);
    gapA(A, 'holeY', 'y', bx - v.holeSp / 2, 0, bx - v.holeSp / 2, v.holeY, bx - v.holeSp / 2, -18);
    labA(A, 'holeD', bx + v.holeSp / 2, v.holeY); labA(A, 'holeD2', c + v.holeSp / 2, -v.holeY);
    if (v.flapShape === 'straight') labA(A, 'flapR', x1, -FH);
  } else if (v.flapShape === 'straight') labA(A, 'flapR', x1, -FH);
  P.glue.push(poly([pt(1, gi + 1), pt(g - 1, 1.5), pt(g - 1, PH - 1.5), pt(1, PH - gi - 1)]));
  if (D < PD / 2) warn.push(W('Snap-lock flaps are shallower than half the gusset — the bottom will not lock.', ['snapD']));
  dimA(A, 'W', bx - PW / 2, PH * 0.5, bx + PW / 2, PH * 0.5); dimA(A, 'D', xs[1], PH * 0.35, xs[2], PH * 0.35); dimA(A, 'H', c, 0, c, PH);
  dimA(A, 'flapH', x0 + PW * 0.9, 0, x0 + PW * 0.9, -FH); dimA(A, 'glue', 0, PH * 0.7, g, PH * 0.7);
  dimA(A, 'snapD', bx - PW * 0.38, PH, bx - PW * 0.38, PH + D); dimA(A, 'tongueW', xs[0] + ins, PH + D * 0.8, xs[1] - ins, PH + D * 0.8);
  gapA(A, 'recessD', 'y', m3 + rw / 2, PH + D - rd, m3 + rw / 2, PH + D, m3 + rw / 2, 16);
  gapA(A, 'hook', 'x', xs[3] + a, PH + a, xs[3] + a - hk, PH + D, PH + D, 16);
  return { parts: [P], info: [['Front/back panel', PW], ['Gusset', PD], ['Height', PH], ['Flap', FH], ['Bottom flap depth', D]] };
}

// ---- Tent bag: one flat blank — front, base and back in the middle column, side wings with fan creases ----
function genTentBag(v, t, warn, A) {
  const W = v.W + t, D = v.D + t, H = v.H, up = v.fanUp, lo = v.fanLow;
  const X0 = 0, X1 = D, X2 = D + W, X3 = 2 * D + W, Y1 = H, Y2 = H + D, Y3 = 2 * H + D;
  const P = newPart('Tent bag');
  P.outline = rect(X0, 0, X3, Y3);
  P.score.push(seg(X1, 0, X1, Y3), seg(X2, 0, X2, Y3), seg(X1, Y1, X2, Y1), seg(X1, Y2, X2, Y2));
  for (const [xc, xe] of [[X1, X0], [X2, X3]]) {
    P.score.push(seg(xc, Y1, xe, Y1 - up), seg(xc, Y1, xe, Y1 + lo), seg(xc, Y2, xe, Y2 - lo), seg(xc, Y2, xe, Y2 + up));
  }
  if (v.ribbonOn) {
    const r = v.holeD / 2, cx = (X1 + X2) / 2;
    for (const y of [v.holeY, Y3 - v.holeY]) {
      for (const sg of [-1, 1]) P.inner.push(circle(cx + sg * v.holeSp / 2, y, r));
      P.inner.push(circle(X0 + v.wingHoleX, y, r), circle(X3 - v.wingHoleX, y, r));
    }
    dimA(A, 'holeSp', cx - v.holeSp / 2, Y3 - v.holeY, cx + v.holeSp / 2, Y3 - v.holeY);
    gapA(A, 'holeY', 'y', cx + v.holeSp / 2, Y3, cx + v.holeSp / 2, Y3 - v.holeY, cx + v.holeSp / 2, 16);
    gapA(A, 'wingHoleX', 'x', X0, 0, X0 + v.wingHoleX, v.holeY, 0, -16);
    labA(A, 'holeD', cx + v.holeSp / 2, v.holeY);
  }
  if (up < D * 0.3 || lo <= 0) warn.push(W('Check the fan creases against a test fold — they set how the side wings tuck in.', ['fanUp', 'fanLow']));
  dimA(A, 'W', X1, (Y1 + Y2) / 2, X2, (Y1 + Y2) / 2); dimA(A, 'D', (X1 + X2) / 2 + W * 0.25, Y1, (X1 + X2) / 2 + W * 0.25, Y2);
  dimA(A, 'H', (X1 + X2) / 2 + W * 0.25, Y2, (X1 + X2) / 2 + W * 0.25, Y3);
  gapA(A, 'fanUp', 'y', X0, Y1 - up, X0, Y1, X0, -18); gapA(A, 'fanLow', 'y', X0, Y1, X0, Y1 + lo, X0, -18);
  return { parts: [P], info: [['Front/back', `${r1(W)} × ${r1(H)}`], ['Base', `${r1(W)} × ${r1(D)}`], ['Side wings', `${r1(D)} wide`], ['Blank', `${r1(X3)} × ${r1(Y3)}`]] };
}
