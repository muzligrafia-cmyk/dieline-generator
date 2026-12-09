// ============================================================
//  BOX FORMULAS  (inputs are INSIDE dimensions; t = material thickness)
//  Centre-line rule: a panel between two 90° folds = inside size + t
// ============================================================

// ---- Tuck end cartons: all folding-carton families from one formula ----
// Layout (industry standard): glue | D back | A side | B front | C side.
// Top: tuck lid on D or B.  Bottom: tuck lid on D or B, snap lock (1-2-3), or auto / crash lock.
function genTuck(v, t, warn, A) {
  const PL = v.L + t, PW = v.W + t, PH = v.H + t;
  const g = v.glue, gi = Math.min(g * Math.tan(v.glueAng * D2R), PH / 3), sh = v.shoulder, tk = v.tuck, dh = v.dust;
  const xD = g, xE = xD + PL, xA = xE, xB = xA + PW, xC = xB + PL, xF = xC + PW;
  const sw = v.slitW > sh ? v.slitW : 0, u0 = sw ? v.slitH : 0, sr = v.slitR;
  const topLid = v.lidTop === 'front' ? 'B' : 'D';
  const P = newPart('Box');
  const thumbOK = !!v.thumbOn && v.thumbW > 0 && v.thumbD > 0;
  // Everything is built for the TOP end (outward = negative y), then flipped for the bottom.
  const end = (lidOn, isTop) => {
    const pts = [], cuts = [], scores = [];
    const dust = (x0, x1, lidSide) => {
      const gp = v.dustGap, cL = v.dustChL, iL = v.dustInL, sF = v.dustSh, cF = v.dustChF, tF = v.dustTap, w = x1 - x0;
      let q = [pt(0, 0), pt(gp, 0), pt(gp + cL, -cL), pt(gp + cL + iL, -dh, v.dustRL),
               pt(w - gp - cF - tF, -dh, v.dustR), pt(w - gp - cF, -sF - cF), pt(w - gp, -sF), pt(w - gp, 0), pt(w, 0)];
      if (lidSide === 'R') q = q.map(p => pt(w - p.x, p.y, p.r)).reverse();
      pts.push(...q.map(p => pt(x0 + p.x, p.y, p.r)));
      scores.push([x0 + gp, 0, x1 - gp, 0]);
    };
    const lid = (x0, x1) => {
      const y = -PW - u0;
      pts.push(pt(x0, 0), pt(x0, y), pt(x0 + sh, y), pt(x0 + sh, -PW - tk, v.tuckR), pt(x1 - sh, -PW - tk, v.tuckR), pt(x1 - sh, y), pt(x1, y), pt(x1, 0));
      scores.push([x0, 0, x1, 0], sw ? [x0 + sw, -PW, x1 - sw, -PW] : [x0 + sh, -PW, x1 - sh, -PW]);
      if (sw) cuts.push([pt(x0 + sh, y), pt(x0 + sw, y, sr), pt(x0 + sw, -PW)], [pt(x1 - sh, y), pt(x1 - sw, y, sr), pt(x1 - sw, -PW)]);
    };
    const plain = (x0, x1) => {
      pts.push(pt(x0, 0));
      if (isTop && thumbOK) pts.push(notchItem((x0 + x1) / 2, Math.min(v.thumbW, x1 - x0 - 2), Math.min(v.thumbD, PH / 3)));
      pts.push(pt(x1, 0));
    };
    const [dsA, dsC] = lidOn === 'B' ? ['R', 'L'] : ['L', 'R'];
    (lidOn === 'D' ? lid : plain)(xD, xE); dust(xA, xB, dsA); (lidOn === 'B' ? lid : plain)(xB, xC); dust(xC, xF, dsC);
    return { pts, cuts, scores };
  };
  // snap-lock (1-2-3) bottom
  const snapEnd = () => {
    const pts = [], D = v.snapD, rw = Math.min(v.recessW, PL - 2), rd = Math.min(v.recessD, D - 1), r = v.snapR, hk = v.hook;
    const a = Math.min(PW / 2, D - 2);
    const m = (xD + xE) / 2;
    pts.push(pt(xD, 0), pt(xD, -D), pt(m - rw / 2, -D, r), pt(m - rw / 2, -D + rd), pt(m + rw / 2, -D + rd), pt(m + rw / 2, -D, r), pt(xE, -D), pt(xE, 0));
    pts.push(pt(xA + a, -a), pt(xA + a - hk, -D, Math.min(2, hk / 2)), pt(xB, -D), pt(xB, 0));
    const ins = clamp((PL - v.tongueW) / 2, 0, PL / 2 - 1), iy = Math.min(ins, D);
    pts.push(pt(xB + ins, -iy), pt(xB + ins, -D, r), pt(xC - ins, -D, r), pt(xC - ins, -iy), pt(xC, 0));
    pts.push(pt(xC, -D), pt(xF - a + hk, -D, Math.min(2, hk / 2)), pt(xF - a, -a), pt(xF, 0));
    return { pts, cuts: [], scores: [[xD, 0, xE, 0], [xA, 0, xB, 0], [xB, 0, xC, 0], [xC, 0, xF, 0]], a, ins, rw, rd, D, hk, r };
  };
  // auto / crash-lock bottom: long-panel flaps with a 45° creased glue tab, side-panel trapezoids
  const autoEnd = () => {
    const pts = [], glue = [], creases = [], D2 = v.autoD, ex = v.autoEx, D1 = D2 + ex, gp = v.autoGap, cn = Math.min(8.5, D2 * 0.3);
    const lflap = (x0, x1) => {
      const foot = clamp(v.autoFoot, v.autoLean + 2, x1 - x0 - D2 - ex - 2);
      pts.push(pt(x0, 0), pt(x0 + v.autoLean, -D1), pt(x0 + foot, -D1), pt(x0 + foot + ex, -D2), pt(x1 - D2, -D2),
        pt(x1 - D2 + ex, -D1), pt(x1 - gp, -D1, v.autoR), pt(x1 - gp, -cn), pt(x1, 0));
      creases.push([x1 - D2, -D2, x1, 0]);
      glue.push([pt(x1 - D2, -D2), pt(x1 - D2 + ex, -D1), pt(x1 - gp, -D1), pt(x1 - gp, -cn), pt(x1 - 0.5, -0.5)]);
      return foot;
    };
    const wflap = (x0, x1) => pts.push(pt(x0, 0), pt(x0 + Math.min(D2 * 0.67, (x1 - x0) / 2), -D2), pt(x1 - Math.min(D2, (x1 - x0) / 2), -D2), pt(x1, 0));
    const foot = lflap(xD, xE); wflap(xA, xB); lflap(xB, xC); wflap(xC, xF);
    return { pts, cuts: [], scores: [[xD, 0, xE, 0], [xA, 0, xB, 0], [xB, 0, xC, 0], [xC, 0, xF, 0], ...creases], glue, D1, D2, ex, gp, foot };
  };
  const top = end(topLid, true);
  const bottom = v.bottom === 'snap' ? snapEnd() : v.bottom === 'auto' ? autoEnd() : end(v.bottom === 'tuckFront' ? 'B' : 'D', false);
  const flip = p => pt(p.x, PH - p.y, p.r);
  P.outline = poly([pt(0, gi), ...top.pts, ...bottom.pts.map(flip).reverse(), pt(0, PH - gi)]);
  for (const c of top.cuts) P.cut.push(poly(c, false));
  for (const c of bottom.cuts) P.cut.push(poly(c.map(flip), false));
  for (const x of [xD, xA, xB, xC]) P.score.push(seg(x, 0, x, PH));
  for (const s of top.scores) P.score.push(seg(...s));
  for (const s of bottom.scores) P.score.push(seg(s[0], PH - s[1], s[2], PH - s[3]));
  P.glue.push(poly([pt(1, gi + 1), pt(g - 1, 1.5), pt(g - 1, PH - 1.5), pt(1, PH - gi - 1)]));
  if (bottom.glue) for (const gq of bottom.glue) P.glue.push(shrinkPoly(gq.map(flip), 1));
  // window
  const winOK = !!v.winOn && v.winW > 0 && v.winH > 0;
  if (winOK) {
    const [w0, w1] = v.winPanel === 'back' ? [xD, xE] : [xB, xC];
    const ww = Math.min(v.winW, w1 - w0 - 6), wh = Math.min(v.winH, PH - 6), cx = (w0 + w1) / 2, cy = clamp(PH / 2 + v.winY, wh / 2 + 3, PH - wh / 2 - 3);
    P.inner.push(rect(cx - ww / 2, cy - wh / 2, cx + ww / 2, cy + wh / 2, v.winR));
    dimA(A, 'winW', cx - ww / 2, cy - wh * 0.3, cx + ww / 2, cy - wh * 0.3); dimA(A, 'winH', cx + ww * 0.3, cy - wh / 2, cx + ww * 0.3, cy + wh / 2);
    labA(A, 'winR', cx - ww / 2 + v.winR * 0.3, cy - wh / 2 + v.winR * 0.3); labA(A, 'winY', cx - ww * 0.2, cy + wh / 2);
    if (v.winW > ww + 0.01 || v.winH > wh + 0.01) warn.push(W('Window was reduced to fit inside the panel.', ['winW', 'winH']));
  }
  if (dh > PL / 2 - t) warn.push(W('Dust flaps are taller than half the box length — they will collide inside.', ['dust']));
  if (tk >= PH * 0.8) warn.push(W('Tuck flap is almost as deep as the box is tall.', ['tuck']));
  if (g >= PW) warn.push(W('Glue flap is wider than the side panel it is glued to.', ['glue']));
  if (v.slitW > 0 && v.slitW <= sh) warn.push(W('Tuck lock slits must be longer than the tuck shoulder — slits are switched off.', ['slitW', 'shoulder']));
  if (2 * v.dustGap + v.dustChL + v.dustInL + v.dustChF + v.dustTap >= PW) warn.push(W('Dust flap side shapes are wider than the flap itself.', ['dustGap', 'dustChL', 'dustInL', 'dustChF', 'dustTap']));
  // measurements
  const [lx0, lx1] = topLid === 'B' ? [xB, xC] : [xD, xE];
  const [ox0, ox1] = topLid === 'B' ? [xD, xE] : [xB, xC];   // long panel without a top lid
  dimA(A, 'L', ox0, PH * 0.93, ox1, PH * 0.93); dimA(A, 'W', xA, PH * 0.6, xB, PH * 0.6); dimA(A, 'H', xC + PW * 0.5, 0, xC + PW * 0.5, PH);
  dimA(A, 'glue', 0, PH * 0.78, g, PH * 0.78); labA(A, 'glueAng', 0, gi);
  dimA(A, 'tuck', (lx0 + lx1) / 2, -PW, (lx0 + lx1) / 2, -PW - tk); gapA(A, 'shoulder', 'x', lx0, -PW - u0, lx0 + sh, -PW - u0, -PW - u0, -16); labA(A, 'tuckR', lx1 - sh, -PW - tk);
  if (sw) { gapA(A, 'slitW', 'x', lx0, -PW, lx0 + sw, -PW, -PW, 16); gapA(A, 'slitH', 'y', lx1 - sw, -PW, lx1 - sw, -PW - u0, lx1, 16); labA(A, 'slitR', lx0 + sw - sr * 0.3, -PW - u0 + sr * 0.3); }
  else labA(A, 'slitW', lx0 + sh, -PW);
  if (thumbOK) { const tw = Math.min(v.thumbW, PL - 2); dimA(A, 'thumbW', (ox0 + ox1) / 2 - tw / 2, -3, (ox0 + ox1) / 2 + tw / 2, -3); dimA(A, 'thumbD', (ox0 + ox1) / 2, 0, (ox0 + ox1) / 2, Math.min(v.thumbD, PH / 3)); }
  // dust flap on A: map "local" x (measured from its lid-side edge) to the drawing
  const dsA = topLid === 'B' ? 'R' : 'L', gp = v.dustGap;
  const DX = lx => dsA === 'L' ? xA + lx : xB - lx;
  dimA(A, 'dust', (xA + xB) / 2, 0, (xA + xB) / 2, -dh);
  const sg = dsA === 'L' ? 1 : -1;   // +1 when the front side of the dust flap is to the right
  gapA(A, 'dustGap', 'x', DX(PW), 0, DX(PW - gp), 0, 0, 16);
  gapA(A, 'dustChL', 'x', DX(gp), 0, DX(gp + v.dustChL), -v.dustChL, 0, 16);
  gapA(A, 'dustInL', 'x', DX(gp + v.dustChL), -v.dustChL, DX(gp + v.dustChL + v.dustInL), -dh, -dh, -16);
  labA(A, 'dustRL', DX(gp + v.dustChL + v.dustInL), -dh); labA(A, 'dustR', DX(PW - gp - v.dustChF - v.dustTap), -dh);
  gapA(A, 'dustTap', 'x', DX(PW - gp - v.dustChF), -v.dustSh - v.dustChF, DX(PW - gp - v.dustChF - v.dustTap), -dh, -dh, -16);
  gapA(A, 'dustSh', 'y', DX(PW - gp), 0, DX(PW - gp), -v.dustSh, DX(PW - gp), 16 * sg);
  gapA(A, 'dustChF', 'y', DX(PW - gp), -v.dustSh, DX(PW - gp - v.dustChF), -v.dustSh - v.dustChF, DX(PW - gp), 34 * sg);
  const info = [['Front/back panel (score–score)', PL], ['Side panel (score–score)', PW], ['Height (score–score)', PH], ['Lid depth', PW], ['Tuck depth', tk], ['Tuck width', PL - 2 * sh]];
  if (v.bottom === 'snap') {
    const S = bottom;
    dimA(A, 'snapD', xD + PL * 0.12, PH, xD + PL * 0.12, PH + S.D);
    dimA(A, 'recessW', (xD + xE) / 2 - S.rw / 2, PH + S.D - S.rd * 0.35, (xD + xE) / 2 + S.rw / 2, PH + S.D - S.rd * 0.35);
    gapA(A, 'recessD', 'y', (xD + xE) / 2 + S.rw / 2, PH + S.D - S.rd, (xD + xE) / 2 + S.rw / 2, PH + S.D, (xD + xE) / 2 + S.rw / 2, 16);
    labA(A, 'snapR', (xD + xE) / 2 + S.rw / 2, PH + S.D);
    dimA(A, 'tongueW', xB + S.ins, PH + S.D * 0.8, xC - S.ins, PH + S.D * 0.8);
    gapA(A, 'hook', 'x', xA + S.a, PH + S.a, xA + S.a - S.hk, PH + S.D, PH + S.D, 16);
    if (S.D < PW / 2) warn.push(W('Snap-lock flaps are shallower than half the box width — the bottom will not lock.', ['snapD']));
    info.push(['Bottom flap depth', S.D], ['Tongue flat end', PL - 2 * S.ins]);
  }
  if (v.bottom === 'auto') {
    const S = bottom;
    dimA(A, 'autoD', (xA + xB) / 2, PH, (xA + xB) / 2, PH + S.D2);
    dimA(A, 'autoEx', xD + S.foot * 0.85, PH + S.D2, xD + S.foot * 0.85, PH + S.D1);
    dimA(A, 'autoFoot', xD, PH + S.D1 - 2, xD + S.foot, PH + S.D1 - 2);
    gapA(A, 'autoLean', 'x', xD, PH, xD + v.autoLean, PH + S.D1, PH + S.D1, 16); gapA(A, 'autoGap', 'x', xE - S.gp, PH + S.D1, xE, PH, PH + S.D1, 16); labA(A, 'autoR', xE - S.gp, PH + S.D1);
    if (S.D2 < PW / 2 - 1) warn.push(W('Auto-bottom flaps are shallower than half the box width — the bottom will not close.', ['autoD']));
    info.push(['Bottom flap depth', S.D2], ['Long flap foot depth', S.D1]);
  }
  return { parts: [P], info };
}

// ---- Sleeve ----
function genSleeve(v, t, warn, A) {
  const PL = v.L + t, PW = v.W + t, PH = v.H;
  const g = v.glue, gi = Math.min(g * Math.tan(v.glueAng * D2R), PH / 3);
  const xA = g, xB = xA + PW, xC = xB + PL, xD = xC + PW, xE = xD + PL;
  const r = Math.min(v.notchR, PL / 2 - 2, PH / 3);
  const centers = (v.notch === 'none' || r <= 0) ? [] : v.notch === 'both' ? [(xB + xC) / 2, (xD + xE) / 2] : [(xB + xC) / 2];
  const P = newPart('Sleeve');
  P.outline = poly([pt(0, gi), pt(xA, 0), ...centers.map(cx => arcItem(cx, 0, r, Math.PI, 0)), pt(xE, 0),
    pt(xE, PH), ...centers.slice().reverse().map(cx => arcItem(cx, PH, r, 0, -Math.PI)), pt(xA, PH), pt(0, PH - gi)]);
  for (const x of [xA, xB, xC, xD]) P.score.push(seg(x, 0, x, PH));
  P.glue.push(poly([pt(1, gi + 1), pt(xA - 1, 1.5), pt(xA - 1, PH - 1.5), pt(1, PH - gi - 1)]));
  if (v.notchR > r + 0.01) warn.push(W('Thumb notch radius was reduced to fit the panel.', ['notchR']));
  dimA(A, 'L', xB, PH * 0.6, xC, PH * 0.6); dimA(A, 'W', xA, PH * 0.5, xB, PH * 0.5); dimA(A, 'H', (xD + xE) / 2, 0, (xD + xE) / 2, PH);
  dimA(A, 'glue', 0, PH * 0.78, xA, PH * 0.78); labA(A, 'glueAng', 0, gi);
  if (centers.length) labA(A, 'notchR', centers[0] + r * 0.7, r * 0.7);
  return { parts: [P], info: [['Front/back panel (score–score)', PL], ['Side panel (score–score)', PW], ['Sleeve length', PH]] };
}

// ---- FEFCO 0201 / 0203 / 0200 ----
function genRSC(v, t, warn, A) {
  const PL = v.L + t, PW = v.W + t, PH = v.H + 2 * t;
  const j = v.joint, ji = Math.min(j * Math.tan(v.jointAng * D2R), PH / 3), s = v.slot;
  const xs = [j, j + PL, j + PL + PW, j + 2 * PL + PW, j + 2 * PL + 2 * PW];
  const fh = st => st === 'none' ? 0 : st === 'full' ? PW - t - v.gap : (PW - v.gap) / 2;
  const P = newPart('Case');
  const end = st => {
    const h = fh(st), a = [];
    if (h <= 0) { a.push(pt(xs[0], 0), pt(xs[4], 0)); return a; }
    for (let i = 0; i < 4; i++) {
      const l = i === 0 ? xs[0] : xs[i] + s / 2, r = i === 3 ? xs[4] : xs[i + 1] - s / 2;
      a.push(pt(l, 0), pt(l, -h, v.flapR), pt(r, -h, v.flapR), pt(r, 0));
    }
    return a;
  };
  const top = end(v.top), bot = end(v.bottom).map(p => pt(p.x, PH - p.y, p.r)).reverse();
  P.outline = poly([pt(0, ji), ...top, ...bot, pt(0, PH - ji)]);
  for (let i = 0; i < 4; i++) P.score.push(seg(xs[i], 0, xs[i], PH));
  const hs = (st, y) => { if (fh(st) <= 0) return; for (let i = 0; i < 4; i++) P.score.push(seg(i === 0 ? xs[0] : xs[i] + s / 2, y, i === 3 ? xs[4] : xs[i + 1] - s / 2, y)); };
  hs(v.top, 0); hs(v.bottom, PH);
  P.glue.push(poly([pt(1, ji + 1), pt(j - 1, 1.5), pt(j - 1, PH - 1.5), pt(1, PH - ji - 1)]));
  if ((v.top === 'full' || v.bottom === 'full') && PW - t > PL / 2) warn.push(W('Full-overlap flaps on the side panels are longer than half the length — check fit.', ['top', 'bottom']));
  dimA(A, 'L', xs[0], PH / 2, xs[1], PH / 2); dimA(A, 'W', xs[1], PH / 2, xs[2], PH / 2); dimA(A, 'H', (xs[2] + xs[3]) / 2, 0, (xs[2] + xs[3]) / 2, PH);
  dimA(A, 'joint', 0, PH * 0.78, j, PH * 0.78); labA(A, 'jointAng', 0, ji);
  const ht = fh(v.top);
  if (ht > 0) { labA(A, 'slot', xs[1], -ht * 0.35); labA(A, 'gap', (xs[0] + xs[1]) / 2, -ht); labA(A, 'flapR', xs[2] - s / 2, -ht); }
  return { parts: [P], info: [['Length panel (score–score)', PL], ['Width panel (score–score)', PW], ['Depth (score–score, incl. 2× flap layers)', PH], ['Top flap height', fh(v.top)], ['Bottom flap height', fh(v.bottom)], ['Slot width', s]] };
}

// ---- FEFCO 0427 mailer (roll end, tuck front) ----
function genMailer(v, t, warn, A) {
  const BL = v.L + 5 * t, BW = v.W + 2 * t, PH = v.H + t, LD = BW + t;
  const dbl = v.dbl !== 'single', dsS = dbl ? 2 * t : 0, dsF = dbl ? t : 0;
  const IH = PH - t - 0.5, c = t, c2 = 1.5 * t + 0.5, fi = 2.5 * t + 0.5, sh = v.shoulder;
  const ew = v.ear, k2 = 0, fw = PH - 2 * t, k = Math.min(fw * 0.5, (LD - 2 * t) * 0.2);
  const tw = v.tabW, td = v.tabD, a = -PH, b = a - LD, tk = v.tuck;
  const X1 = BL + PH, X3 = X1 + dsS + IH, LX3 = -(PH + dsS + IH);
  const Y1 = BW + PH, Y2 = Y1 + dsF, Y3 = Y2 + IH;
  const tys = [BW * 0.28, BW * 0.72], txs = [BL * 0.28, BL * 0.72];
  const it = [pt(0, b), pt(sh, b), pt(sh, b - tk, v.tuckR), pt(BL - sh, b - tk, v.tuckR), pt(BL - sh, b), pt(BL, b),
    pt(BL, b + t), pt(BL + fw, b + t + k, v.flapR), pt(BL + fw, a - t - k, v.flapR), pt(BL, a - t), pt(BL, a),
    pt(BL, a + t), pt(BL + ew, a + t + k2, v.earR), pt(BL + ew, 0), pt(BL, 0), pt(BL, c),
    pt(X1, c), pt(X1, c2), pt(X3, c2, 1)];
  for (const ty of tys) it.push(pt(X3, ty - tw / 2), pt(X3 + td, ty - tw / 2 + 0.5), pt(X3 + td, ty + tw / 2 - 0.5), pt(X3, ty + tw / 2));
  it.push(pt(X3, BW - c2, 1), pt(X1, BW - c2), pt(X1, BW - c), pt(BL, BW - c), pt(BL, BW),
    pt(BL + ew, BW), pt(BL + ew, Y1 - t - k2, v.earR), pt(BL, Y1 - t), pt(BL, Y1),
    pt(BL - fi, Y1), pt(BL - fi, Y3, 1));
  for (const tx of [...txs].reverse()) it.push(pt(tx + tw / 2, Y3), pt(tx + tw / 2 - 0.5, Y3 + td), pt(tx - tw / 2 + 0.5, Y3 + td), pt(tx - tw / 2, Y3));
  it.push(pt(fi, Y3, 1), pt(fi, Y1), pt(0, Y1),
    pt(0, Y1 - t), pt(-ew, Y1 - t - k2, v.earR), pt(-ew, BW), pt(0, BW), pt(0, BW - c),
    pt(-PH, BW - c), pt(-PH, BW - c2), pt(LX3, BW - c2, 1));
  for (const ty of [...tys].reverse()) it.push(pt(LX3, ty + tw / 2), pt(LX3 - td, ty + tw / 2 - 0.5), pt(LX3 - td, ty - tw / 2 + 0.5), pt(LX3, ty - tw / 2));
  it.push(pt(LX3, c2, 1), pt(-PH, c2), pt(-PH, c), pt(0, c), pt(0, 0),
    pt(-ew, 0), pt(-ew, a + t + k2, v.earR), pt(0, a + t), pt(0, a),
    pt(0, a - t), pt(-fw, a - t - k, v.flapR), pt(-fw, b + t + k, v.flapR), pt(0, b + t));
  const P = newPart('Mailer');
  P.outline = poly(it);
  P.score.push(seg(0, 0, BL, 0), seg(0, BW, BL, BW), seg(0, c, 0, BW - c), seg(BL, c, BL, BW - c),
    seg(0, a, BL, a), seg(sh, b, BL - sh, b), seg(BL, b + t, BL, a - t), seg(0, b + t, 0, a - t),
    seg(BL, a + t, BL, 0), seg(0, a + t, 0, 0), seg(BL, BW, BL, Y1 - t), seg(0, BW, 0, Y1 - t),
    seg(X1, c2, X1, BW - c2), seg(-PH, c2, -PH, BW - c2), seg(fi, Y1, BL - fi, Y1));
  if (dbl) P.score.push(seg(X1 + dsS, c2, X1 + dsS, BW - c2), seg(-PH - dsS, c2, -PH - dsS, BW - c2), seg(fi, Y2, BL - fi, Y2));
  // locking slots in the base (inner cuts)
  const sw0 = (dbl ? 1.5 : 0.5) * t - 0.3, sw1 = (dbl ? 2.5 : 1.5) * t + 0.3;
  for (const ty of tys) {
    P.inner.push(rect(sw0, ty - tw / 2 - 0.5, sw1, ty + tw / 2 + 0.5), rect(BL - sw1, ty - tw / 2 - 0.5, BL - sw0, ty + tw / 2 + 0.5));
  }
  const fy0 = BW - 1.5 * t - 0.3, fy1 = BW - 0.5 * t + 0.3;
  for (const tx of txs) P.inner.push(rect(tx - tw / 2 - 0.5, fy0, tx + tw / 2 + 0.5, fy1));
  if (ew > BW / 2 - t) warn.push(W('Ears are longer than half the box width — front and back ears will collide.', ['ear']));
  if (tk > PH - t) warn.push(W('Tuck flap is deeper than the front wall.', ['tuck']));
  dimA(A, 'L', 0, BW * 0.66, BL, BW * 0.66); dimA(A, 'W', BL * 0.22, 0, BL * 0.22, BW); dimA(A, 'H', BL * 0.5, a, BL * 0.5, 0);
  dimA(A, 'tuck', BL / 2, b, BL / 2, b - tk); gapA(A, 'shoulder', 'x', 0, b, sh, b, b, 16); labA(A, 'tuckR', BL - sh, b - tk);
  dimA(A, 'ear', BL, a * 0.5, BL + ew, a * 0.5); labA(A, 'earR', BL + ew, a + t + k2); labA(A, 'flapR', BL + fw, a - t - k);
  labA(A, 'tabW', X3 + td, tys[0]); labA(A, 'tabD', X3 + td, tys[1]);
  return { parts: [P], info: [['Base (score–score)', `${r1(BL)} × ${r1(BW)}`], ['Wall height (score–score)', PH], ['Inner wall height', IH], ['Lid depth', LD], ['Double-score gap: sides / front', dbl ? `${r1(dsS)} / ${r1(dsF)}` : '—'], ['Tuck depth', tk]] };
}

// ---- Fold-back tray: the mailer with its lid replaced by a second fold-back wall ----
function genFoldTray(v, t, warn, A) {
  const BL = v.L + 5 * t, BW = v.W + 3 * t, PH = v.H + t;
  const dbl = v.dbl !== 'single', dsS = dbl ? 2 * t : 0, dsF = dbl ? t : 0;
  const IH = PH - t - 0.5, c = t, c2 = 1.5 * t + 0.5, fi = 2.5 * t + 0.5;
  const ew = v.ear, k2 = 0, tw = v.tabW, td = v.tabD;
  const X1 = BL + PH, X3 = X1 + dsS + IH, LX3 = -(PH + dsS + IH), Y1 = BW + PH, Y2 = Y1 + dsF, Y3 = Y2 + IH;
  const tys = [BW * 0.28, BW * 0.72], txs = [BL * 0.28, BL * 0.72];
  const B = [pt(BL, BW), pt(BL + ew, BW), pt(BL + ew, Y1 - t - k2, v.earR), pt(BL, Y1 - t), pt(BL, Y1), pt(BL - fi, Y1), pt(BL - fi, Y3, 1)];
  for (const tx of [...txs].reverse()) B.push(pt(tx + tw / 2, Y3), pt(tx + tw / 2 - 0.5, Y3 + td), pt(tx - tw / 2 + 0.5, Y3 + td), pt(tx - tw / 2, Y3));
  B.push(pt(fi, Y3, 1), pt(fi, Y1), pt(0, Y1), pt(0, Y1 - t), pt(-ew, Y1 - t - k2, v.earR), pt(-ew, BW), pt(0, BW));
  const Tp = B.map(p => pt(p.x, BW - p.y, p.r)).reverse();          // the back wall = the front wall mirrored
  const it = [...Tp.slice(0, -1), pt(BL, 0), pt(BL, c), pt(X1, c), pt(X1, c2), pt(X3, c2, 1)];
  for (const ty of tys) it.push(pt(X3, ty - tw / 2), pt(X3 + td, ty - tw / 2 + 0.5), pt(X3 + td, ty + tw / 2 - 0.5), pt(X3, ty + tw / 2));
  it.push(pt(X3, BW - c2, 1), pt(X1, BW - c2), pt(X1, BW - c), pt(BL, BW - c), ...B.slice(0, -1), pt(0, BW), pt(0, BW - c), pt(-PH, BW - c), pt(-PH, BW - c2), pt(LX3, BW - c2, 1));
  for (const ty of [...tys].reverse()) it.push(pt(LX3, ty + tw / 2), pt(LX3 - td, ty + tw / 2 - 0.5), pt(LX3 - td, ty - tw / 2 + 0.5), pt(LX3, ty - tw / 2));
  it.push(pt(LX3, c2, 1), pt(-PH, c2), pt(-PH, c), pt(0, c));
  const P = newPart('Tray');
  P.outline = poly(it);
  const m = s => s; // helper for readability
  P.score.push(seg(0, 0, BL, 0), seg(0, BW, BL, BW), seg(0, c, 0, BW - c), seg(BL, c, BL, BW - c),
    seg(BL, BW, BL, Y1 - t), seg(0, BW, 0, Y1 - t), seg(BL, 0, BL, -(PH - t)), seg(0, 0, 0, -(PH - t)),
    seg(X1, c2, X1, BW - c2), seg(-PH, c2, -PH, BW - c2), seg(fi, Y1, BL - fi, Y1), seg(fi, -PH, BL - fi, -PH));
  if (dbl) P.score.push(seg(X1 + dsS, c2, X1 + dsS, BW - c2), seg(-PH - dsS, c2, -PH - dsS, BW - c2), seg(fi, Y2, BL - fi, Y2), seg(fi, -PH - dsF, BL - fi, -PH - dsF));
  const sw0 = (dbl ? 1.5 : 0.5) * t - 0.3, sw1 = (dbl ? 2.5 : 1.5) * t + 0.3;
  for (const ty of tys) P.inner.push(rect(sw0, ty - tw / 2 - 0.5, sw1, ty + tw / 2 + 0.5), rect(BL - sw1, ty - tw / 2 - 0.5, BL - sw0, ty + tw / 2 + 0.5));
  const f0 = 0.5 * t - 0.3 + (dbl ? t : 0), f1 = 1.5 * t + 0.3 + (dbl ? t : 0);
  for (const tx of txs) P.inner.push(rect(tx - tw / 2 - 0.5, BW - f1, tx + tw / 2 + 0.5, BW - f0), rect(tx - tw / 2 - 0.5, f0, tx + tw / 2 + 0.5, f1));
  if (ew > BW / 2 - t) warn.push(W('Ears are longer than half the tray width — front and back ears will collide.', ['ear']));
  dimA(A, 'L', 0, BW * 0.66, BL, BW * 0.66); dimA(A, 'W', BL * 0.22, 0, BL * 0.22, BW); dimA(A, 'H', BL * 0.5, -PH, BL * 0.5, 0);
  dimA(A, 'ear', BL, -PH * 0.5, BL + ew, -PH * 0.5); labA(A, 'earR', BL + ew, -(PH - t - k2));
  labA(A, 'tabW', X3 + td, tys[0]); labA(A, 'tabD', X3 + td, tys[1]);
  return { parts: [P], info: [['Base (score–score)', `${r1(BL)} × ${r1(BW)}`], ['Wall height (score–score)', PH], ['Inner wall height', IH], ['Double-score gap: sides / front & back', dbl ? `${r1(dsS)} / ${r1(dsF)}` : '—']] };
}

// ---- Glued-corner tray (used by Tray and Two-piece lid box) ----
function trayPart(L, W, H, t, o, name) {
  const BL = L + 3 * t, BW = W + t, PH = H + t, c = t, fh = PH - t;
  const gf = Math.min(o.flapW, BW - 2 * t), k = Math.min(gf * 0.25, fh * 0.3), fr = o.flapR, wr = o.wallR;
  const P = newPart(name);
  const fTR = [pt(BL, -fh), pt(BL + gf, -fh + k, fr), pt(BL + gf, 0), pt(BL, 0)];
  const fBR = [pt(BL, BW), pt(BL + gf, BW), pt(BL + gf, BW + fh - k, fr), pt(BL, BW + fh)];
  const fBL = [pt(0, BW + fh), pt(-gf, BW + fh - k, fr), pt(-gf, BW), pt(0, BW)];
  const fTL = [pt(0, 0), pt(-gf, 0), pt(-gf, -fh + k, fr), pt(0, -fh)];
  P.outline = poly([pt(0, -PH), pt(BL, -PH), ...fTR, pt(BL, c), pt(BL + PH, c, wr), pt(BL + PH, BW - c, wr), pt(BL, BW - c),
    ...fBR, pt(BL, BW + PH), pt(0, BW + PH), ...fBL, pt(0, BW - c), pt(-PH, BW - c, wr), pt(-PH, c, wr), pt(0, c), ...fTL]);
  P.score.push(seg(0, 0, BL, 0), seg(0, BW, BL, BW), seg(0, c, 0, BW - c), seg(BL, c, BL, BW - c),
    seg(BL, -fh, BL, 0), seg(0, -fh, 0, 0), seg(BL, BW, BL, BW + fh), seg(0, BW, 0, BW + fh));
  for (const f of [fTR, fBR, fBL, fTL]) P.glue.push(shrinkPoly(f, 2));
  return { P, BL, BW, PH, gf, fh, k, c };
}
function trayAnn(A, T, dx, dy, map) {
  const { BL, BW, PH, gf, fh, k, c } = T;
  if (map.L) dimA(A, map.L, dx, dy + BW * 0.68, dx + BL, dy + BW * 0.68);
  if (map.W) dimA(A, map.W, dx + BL * 0.3, dy, dx + BL * 0.3, dy + BW);
  if (map.H) dimA(A, map.H, dx + BL * 0.6, dy - PH, dx + BL * 0.6, dy);
  if (map.flap) { dimA(A, 'flapW', dx + BL, dy - fh * 0.5, dx + BL + gf, dy - fh * 0.5); labA(A, 'flapR', dx + BL + gf, dy - fh + k); labA(A, 'wallR', dx + BL + PH, dy + c); }
}
function genTray(v, t, warn, A) {
  const T = trayPart(v.L, v.W, v.H, t, v, 'Tray');
  trayAnn(A, T, 0, 0, { L: 'L', W: 'W', H: 'H', flap: 1 });
  if (v.flapW > T.BW - 2 * t) warn.push(W('Corner flap was shortened to fit the side wall.', ['flapW']));
  return { parts: [T.P], info: [['Base (score–score)', `${r1(T.BL)} × ${r1(T.BW)}`], ['Wall height (score–score)', T.PH], ['Outside size (approx.)', `${r1(T.BL + t)} × ${r1(T.BW + t)} × ${r1(T.PH + t / 2)}`], ['Corner flap', T.gf]] };
}
function genLidBox(v, t, warn, A) {
  const B = trayPart(v.L, v.W, v.H, t, v, 'Base');
  const Lo = B.BL + t, Wo = B.BW + t;               // outside of the base tray
  const Ll = Lo + v.clear - 2 * t, Wl = Wo + v.clear; // lid inside (lid tray formula adds 3t / t again)
  const Lid = trayPart(Ll - t, Wl, v.lidH, t, v, 'Lid');
  const bb = partsBounds([B.P]), lb = partsBounds([Lid.P]);
  const ldx = bb.x + bb.w + 15 - lb.x, ldy = bb.y - lb.y;
  const lidP = movePart(Lid.P, ldx, ldy);
  trayAnn(A, B, 0, 0, { L: 'L', W: 'W', H: 'H', flap: 1 });
  trayAnn(A, Lid, ldx, ldy, { H: 'lidH' }); labA(A, 'clear', ldx + Lid.BL * 0.7, ldy + Lid.BW * 0.5);
  if (v.lidH > v.H) warn.push(W('Lid is taller than the base.', ['lidH', 'H']));
  return { parts: [B.P, lidP], info: [['Base outside (approx.)', `${r1(Lo)} × ${r1(Wo)} × ${r1(B.PH + t / 2)}`], ['Lid inside (approx.)', `${r1(Lid.BL - 2 * t)} × ${r1(Lid.BW - t)}`], ['Clearance', v.clear], ['Lid wall height', Lid.PH]] };
}
