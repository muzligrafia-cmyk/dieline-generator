// ============================================================
//  TEMPLATE LIBRARY
// ============================================================
const dim = (key, label, def) => ({ key, label, def, min: 1, group: 'Size' });
const num = (key, label, o = {}) => Object.assign({ key, label, def: 0, min: 0, unit: 'mm' }, o);
const sel = (key, label, options, def) => ({ key, label, type: 'select', options, def });
const chk = (key, label, def, group) => ({ key, label, type: 'check', def, group });
const glueP = [num('glue', 'Glue flap width', { auto: (v, t) => r1(clamp(Math.min(v.L, v.W) * 0.3 + t, 8, 18)) }), num('glueAng', 'Glue flap end angle', { def: 15, unit: '°', max: 60 })];

const TPL = [
  { id: 'rsc', name: 'Slotted case', sub: 'flap options: 0201 / 0203 / 0200', cat: 'Corrugated', t: 4.5, dims: ['L', 'W', 'H'],
    params: [dim('L', 'Length', 300), dim('W', 'Width', 200), dim('H', 'Depth', 150),
      sel('top', 'Top flaps', [['meet', 'Meet in middle (0201)'], ['full', 'Full overlap (0203)'], ['none', 'None (0200)']], 'meet'),
      sel('bottom', 'Bottom flaps', [['meet', 'Meet in middle (0201)'], ['full', 'Full overlap (0203)'], ['none', 'None']], 'meet'),
      num('slot', 'Slot width', { auto: (v, t) => r1(Math.max(3, t * 1.5)) }),
      num('gap', 'Gap where flaps meet', { def: 0 }),
      num('flapR', 'Flap corner radius', { def: 0 }),
      num('joint', 'Glue joint width', { auto: (v, t) => r1(clamp(Math.min(v.L, v.W) * 0.15, 25, 40)) }),
      num('jointAng', 'Glue joint end angle', { def: 15, unit: '°', max: 60 })],
    gen: genRSC },
  { id: 'mailer', name: 'Mailer', sub: 'roll end, tuck front', cat: 'Corrugated', t: 3, dims: ['L', 'W', 'H'],
    params: [dim('L', 'Length (left–right)', 250), dim('W', 'Width (front–back)', 180), dim('H', 'Height', 60),
      sel('dbl', '180° folds', [['double', 'Double score (thickness gap)'], ['single', 'Single score']], 'double'),
      num('tuck', 'Tuck flap depth', { auto: (v, t) => r1(v.H - t) }),
      num('shoulder', 'Tuck shoulder (each side)', { auto: (v, t) => r1(2.5 * t + 1) }),
      num('tuckR', 'Tuck corner radius', { def: 6 }),
      num('ear', 'Ear length', { auto: (v, t) => r1(Math.min((v.W + 2 * t) * 0.4, (v.W + 2 * t) / 2 - 2 * t)) }),
      num('earR', 'Ear corner radius', { def: 4 }),
      num('flapR', 'Lid side flap radius', { def: 4 }),
      num('tabW', 'Locking tab width', { auto: (v, t) => r1(clamp(v.W * 0.15, 10, 30)) }),
      num('tabD', 'Locking tab depth', { auto: (v, t) => r1(t + 1) })],
    gen: genMailer },
  { id: 'foldtray', name: 'Fold-back tray', sub: 'no glue, double walls all round', cat: 'Trays & sleeves', t: 3, dims: ['L', 'W', 'H'], gen: genFoldTray,
    params: [dim('L', 'Length (left–right)', 250), dim('W', 'Width (front–back)', 180), dim('H', 'Height', 60),
      sel('dbl', '180° folds', [['double', 'Double score (thickness gap)'], ['single', 'Single score']], 'double'),
      num('ear', 'Ear length', { auto: (v, t) => r1(Math.min((v.W + 3 * t) * 0.4, (v.W + 3 * t) / 2 - 2 * t)) }), num('earR', 'Ear corner radius', { def: 4 }),
      num('tabW', 'Locking tab width', { auto: (v, t) => r1(clamp(v.W * 0.15, 10, 30)) }), num('tabD', 'Locking tab depth', { auto: (v, t) => r1(t + 1) })] },
  { id: 'tray', name: 'Tray, glued corners', cat: 'Trays & sleeves', t: 1.5, dims: ['L', 'W', 'H'],
    params: [dim('L', 'Length', 200), dim('W', 'Width', 150), dim('H', 'Height', 50),
      num('flapW', 'Corner glue flap length', { auto: (v, t) => r1(Math.min((v.W + t) * 0.35, 40)) }),
      num('flapR', 'Glue flap corner radius', { def: 2 }),
      num('wallR', 'Side wall corner radius', { def: 0 })],
    gen: genTray },
  { id: 'sleeve', name: 'Sleeve', cat: 'Trays & sleeves', t: 0.5, dims: ['L', 'W'],
    params: [dim('L', 'Width (front panel)', 100), dim('W', 'Depth (side panel)', 30), dim('H', 'Sleeve length', 150), ...glueP,
      sel('notch', 'Thumb notch', [['front', 'Front, both ends'], ['both', 'Front & back, both ends'], ['none', 'None']], 'front'),
      num('notchR', 'Thumb notch radius', { def: 12 })],
    gen: genSleeve },
];
const tuckParams = [dim('L', 'Length (front panel)', 120), dim('W', 'Width (side panel)', 60), dim('H', 'Height', 150),
  ...glueP,
  num('tuck', 'Tuck flap depth', { auto: (v, t) => r1(clamp((v.W + t) * 0.25, 10, 30)), group: 'Tuck flap' }),
  num('shoulder', 'Tuck shoulder (each side)', { auto: (v, t) => r1(t + 0.5), group: 'Tuck flap' }),
  num('tuckR', 'Tuck corner radius', { def: 5, group: 'Tuck flap' }),
  num('slitW', 'Lock slit length (0 = off)', { def: 6, group: 'Tuck flap' }),
  num('slitH', 'Lock slit height above fold', { def: 1, group: 'Tuck flap' }),
  num('slitR', 'Lock slit end curl radius', { def: 0.5, group: 'Tuck flap' }),
  num('dust', 'Dust flap height', { auto: (v, t) => r1(Math.min((v.L + t) * 0.45, (v.W + t) * 0.6)), group: 'Dust flaps' }),
  num('dustGap', 'Gap from fold corners', { auto: (v, t) => r1(t), group: 'Dust flaps' }),
  num('dustChL', 'Lid side: base chamfer', { def: 3, group: 'Dust flaps' }),
  num('dustInL', 'Lid side: lean-in at top', { def: 1, group: 'Dust flaps' }),
  num('dustRL', 'Lid side: top corner radius', { def: 0, group: 'Dust flaps' }),
  num('dustSh', 'Front side: shoulder height', { auto: (v, t) => r1(Math.min(6.5, (v.W + t) * 0.6 * 0.2)), group: 'Dust flaps' }),
  num('dustChF', 'Front side: shoulder chamfer', { def: 2, group: 'Dust flaps' }),
  num('dustTap', 'Front side: taper', { def: 4, group: 'Dust flaps' }),
  num('dustR', 'Front side: top corner radius', { def: 2, group: 'Dust flaps' })];
const snapParams = [num('snapD', 'Bottom flap depth', { auto: (v, t) => r1((v.W + t) * 0.67), group: 'Snap-lock bottom' }),
  num('tongueW', 'Front tongue flat end', { auto: (v, t) => r1((v.L + t) / 2), group: 'Snap-lock bottom' }),
  num('recessW', 'Back flap recess width', { auto: (v, t) => r1(v.W + t), group: 'Snap-lock bottom' }),
  num('recessD', 'Back flap recess depth', { auto: (v, t) => r1((v.W + t) / 6), group: 'Snap-lock bottom' }),
  num('snapR', 'Tongue / recess corner radius', { def: 5, group: 'Snap-lock bottom' }),
  num('hook', 'Side flap hook (0 = none)', { def: 6, group: 'Snap-lock bottom' })];
const autoParams = [num('autoD', 'Bottom flap depth', { auto: (v, t) => r1((v.W + t) / 2), group: 'Auto bottom (glued)', show: v => v.bottom === 'auto' }),
  num('autoEx', 'Long flap foot extra depth', { auto: (v, t) => r1((v.W + t) * 0.27), group: 'Auto bottom (glued)', show: v => v.bottom === 'auto' }),
  num('autoFoot', 'Long flap foot length', { auto: (v, t) => r1((v.L + t) * 0.4), group: 'Auto bottom (glued)', show: v => v.bottom === 'auto' }),
  num('autoLean', 'Foot lean-in', { def: 4, group: 'Auto bottom (glued)', show: v => v.bottom === 'auto' }),
  num('autoGap', 'Glue tab gap to fold', { def: 2, group: 'Auto bottom (glued)', show: v => v.bottom === 'auto' }),
  num('autoR', 'Glue tab corner radius', { def: 4, group: 'Auto bottom (glued)', show: v => v.bottom === 'auto' })];
const extraParams = [chk('thumbOn', 'Thumb cutout', false, 'Thumb cutout'),
  num('thumbW', 'Thumb cutout width', { def: 18, group: 'Thumb cutout', en: 'thumbOn' }),
  num('thumbD', 'Thumb cutout depth', { def: 8, group: 'Thumb cutout', en: 'thumbOn' }),
  chk('winOn', 'Window', false, 'Window'),
  num('winW', 'Window width', { auto: (v, t) => r1((v.L + t) * 0.58), group: 'Window', en: 'winOn' }),
  num('winH', 'Window height', { auto: (v, t) => r1(v.H * 0.67), group: 'Window', en: 'winOn' }),
  num('winR', 'Window corner radius', { def: 5, group: 'Window', en: 'winOn' }),
  num('winY', 'Window offset from centre (+ = down)', { def: 0, min: -1000, group: 'Window', en: 'winOn' }),
  Object.assign(sel('winPanel', 'Window on', [['front', 'Front panel'], ['back', 'Back panel (glue side)']], 'front'), { group: 'Window', en: 'winOn' })];
for (const p of snapParams) p.show = v => v.bottom === 'snap';
const closureParams = [sel('lidTop', 'Top tuck lid on', [['back', 'Back panel (glue side)'], ['front', 'Front panel']], 'back'),
  sel('bottom', 'Bottom closure', [['tuckFront', 'Tuck lid on front panel'], ['tuckBack', 'Tuck lid on back panel'], ['snap', 'Snap lock 1-2-3 (no glue)'], ['auto', 'Auto / crash lock (glued)']], 'tuckFront')];
for (const p of closureParams) p.group = 'Closures';
const allTuck = [...tuckParams.slice(0, 3), ...closureParams, ...tuckParams.slice(3), ...snapParams, ...autoParams, ...extraParams];
const FAMILIES = [
  ['rte', 'Reverse tuck end', { lidTop: 'back', bottom: 'tuckFront' }],
  ['rte_sw', 'Reverse tuck end, lids swapped', { lidTop: 'front', bottom: 'tuckBack' }],
  ['ste', 'Straight tuck end', { lidTop: 'front', bottom: 'tuckFront' }],
  ['ste_back', 'Straight tuck end, lids on back', { lidTop: 'back', bottom: 'tuckBack' }],
  ['snap', 'Snap-lock bottom', { bottom: 'snap' }, 'no glue'],
  ['auto', 'Auto bottom', { bottom: 'auto' }, 'crash lock, glued']];
const isRope = v => v.handle === 'rope', isDie = v => v.handle === 'diecut', isLoop = v => v.handle === 'loop', isFlat = v => v.handle === 'flat';
const bagParams = [dim('W', 'Width (front)', 120), dim('D', 'Gusset depth', 60), dim('H', 'Body height', 150),
  num('top', 'Top fold-over (0 = none)', { def: 16, group: 'Bag' }),
  num('glue', 'Side glue strip', { def: 13, group: 'Bag' }),
  Object.assign(sel('bottom', 'Bottom', [['fold', 'Folded (diamond) bottom'], ['slit', 'Slit bottom'], ['taper', 'Tapered slit bottom']], 'fold'), { group: 'Bottom' }),
  Object.assign(sel('upper', 'Upper bottom crease', [['back', 'Across the back panel'], ['front', 'Across the front panel and glue strip'], ['full', 'Across the full width']], 'back'), { group: 'Bottom' }),
  num('overlap', 'Bottom overlap', { def: 10, group: 'Bottom' }),
  num('slitOpen', 'Slit opening at the flap tips', { def: 1.5, group: 'Bottom', show: v => v.bottom === 'slit' }),
  num('taperIn', 'Taper inset (each side)', { def: 2, group: 'Bottom', show: v => v.bottom === 'taper' }),
  num('taperDepth', 'Taper depth', { def: 4, group: 'Bottom', show: v => v.bottom === 'taper' }),
  Object.assign(sel('handle', 'Handle', [['none', 'None'], ['rope', 'Rope (punched holes)'], ['diecut', 'Die-cut slot'], ['loop', 'Loop (arch on the top edge)'], ['flat', 'Flat strips (glued under the fold-over)']], 'rope'), { group: 'Handle' }),
  num('holeY', 'Holes from the fold line / top edge', { auto: v => r1(v.top > 0 ? v.top / 2 : 15), group: 'Handle', show: isRope }),
  num('holeSp', 'Hole spacing', { auto: (v, t) => r1(Math.min((v.W + t) * 0.42, 80)), group: 'Handle', show: isRope }),
  num('holeD', 'Hole diameter (bag body)', { def: 4, group: 'Handle', show: isRope, pre: 'Ø' }),
  num('holeD2', 'Hole diameter (fold-over)', { def: 5, group: 'Handle', show: v => isRope(v) && v.top > 0, pre: 'Ø' }),
  num('handW', 'Slot width', { auto: (v, t) => r1(Math.min((v.W + t) * 0.67, 90)), group: 'Handle', show: isDie }),
  num('handH', 'Slot height', { def: 25, group: 'Handle', show: isDie }),
  num('handY', 'Slot from the fold line / top edge', { def: 15, group: 'Handle', show: isDie }),
  num('loopW', 'Loop outer width', { auto: (v, t) => r1(Math.min((v.W + t) * 0.65, 110)), group: 'Handle', show: isLoop }),
  num('loopBand', 'Loop band width (sides)', { def: 12, group: 'Handle', show: isLoop }),
  num('loopTop', 'Hole distance from the loop top', { def: 12, group: 'Handle', show: isLoop }),
  num('loopLeg', 'Straight legs below the arch', { def: 0, group: 'Handle', show: isLoop }),
  num('flatSW', 'Slit length', { def: 25, group: 'Handle', show: isFlat }),
  num('flatSp', 'Slit spacing (centre to centre)', { def: 55, group: 'Handle', show: isFlat }),
  num('flatOff', 'Slit depth below the fold line', { def: 2, group: 'Handle', show: isFlat }),
  Object.assign(chk('stripsOn', 'Add the handle strips to the sheet', false), { group: 'Handle', show: isFlat, row: true }),
  num('flatL', 'Strip length', { auto: (v, t) => r1((v.W + t) * 1.8), group: 'Handle', show: v => isFlat(v) && v.stripsOn }),
  num('flatW', 'Strip width (unfolded)', { def: 30, group: 'Handle', show: v => isFlat(v) && v.stripsOn }),
  chk('scalOn', 'Scalloped top edge', false, 'Scalloped top edge'),
  num('scalW', 'Scallop width', { def: 10, group: 'Scalloped top edge', en: 'scalOn' }),
  num('scalD', 'Scallop height', { def: 4, group: 'Scalloped top edge', en: 'scalOn' })];
const BAGS = [
  ['bag', 'Shopping bag', { handle: 'rope' }, 'rope handles'],
  ['bag_slit', 'Slit-bottom bag', { handle: 'rope', bottom: 'slit' }],
  ['bag_die', 'Die-cut handle bag', { handle: 'diecut', top: 0 }],
  ['bag_loop', 'Loop handle bag', { handle: 'loop', top: 0 }],
  ['bag_flat', 'Flat handle bag', { handle: 'flat' }],
  ['bag_scal', 'Scalloped top bag', { handle: 'rope', top: 0, scalOn: true }]];
for (const [id, name, pre, sub] of BAGS)
  TPL.push({ id, name, sub, cat: 'Paper bags', t: 0.2, dims: ['W', 'D'], params: bagParams.map(p => pre[p.key] !== undefined ? Object.assign({}, p, { def: pre[p.key] }) : p), gen: genBag });
TPL.push({ id: 'bag_gift', name: 'Gift bag with flap', sub: 'snap-lock bottom', cat: 'Paper bags', t: 0.2, dims: ['W', 'D'], gen: genGiftBag,
  params: [dim('W', 'Width (front)', 100), dim('D', 'Gusset depth', 50), dim('H', 'Height', 140),
    num('glue', 'Side glue strip', { def: 14, group: 'Bag' }),
    Object.assign(sel('flapShape', 'Flap shape', [['scallop', 'Scalloped'], ['round', 'Round'], ['handle', 'With handle slot'], ['straight', 'Straight']], 'scallop'), { group: 'Flap' }),
    num('flapH', 'Flap height', { def: 60, group: 'Flap' }),
    num('flapSide', 'Straight sides before the curve', { auto: v => v.flapShape === 'round' ? 10 : 22, group: 'Flap', show: v => v.flapShape === 'round' || v.flapShape === 'scallop' }),
    num('scalW', 'Scallop width', { def: 11, group: 'Flap', show: v => v.flapShape === 'scallop' }),
    num('flapR', 'Flap corner radius', { def: 10, group: 'Flap', show: v => v.flapShape === 'straight' || v.flapShape === 'handle' }),
    num('handW', 'Slot width', { def: 50, group: 'Flap', show: v => v.flapShape === 'handle' }),
    num('handH', 'Slot height', { def: 18, group: 'Flap', show: v => v.flapShape === 'handle' }),
    num('handY', 'Slot from the fold line', { def: 22, group: 'Flap', show: v => v.flapShape === 'handle' }),
    Object.assign(chk('ribbonOn', 'Ribbon holes', true, 'Ribbon holes'), { show: v => v.flapShape !== 'handle' }),
    num('holeY', 'Holes from the fold line', { def: 14, group: 'Ribbon holes', en: 'ribbonOn', show: v => v.flapShape !== 'handle' }),
    num('holeSp', 'Hole spacing', { def: 36, group: 'Ribbon holes', en: 'ribbonOn', show: v => v.flapShape !== 'handle' }),
    num('holeD', 'Hole diameter (back panel)', { def: 4, group: 'Ribbon holes', en: 'ribbonOn', pre: 'Ø', show: v => v.flapShape !== 'handle' }),
    num('holeD2', 'Hole diameter (flap)', { def: 5, group: 'Ribbon holes', en: 'ribbonOn', pre: 'Ø', show: v => v.flapShape !== 'handle' }),
    num('snapD', 'Bottom flap depth', { auto: (v, t) => r1((v.D + t) * 0.72), group: 'Snap-lock bottom' }),
    num('tongueW', 'Front tongue flat end', { auto: (v, t) => r1((v.W + t) / 2), group: 'Snap-lock bottom' }),
    num('recessW', 'Back flap recess width', { auto: (v, t) => r1((v.W + t) / 2), group: 'Snap-lock bottom' }),
    num('recessD', 'Back flap recess depth', { def: 10, group: 'Snap-lock bottom' }),
    num('snapR', 'Tongue / recess corner radius', { def: 3, group: 'Snap-lock bottom' }),
    num('hook', 'Gusset flap hook', { def: 6, group: 'Snap-lock bottom' })] });
TPL.push({ id: 'bag_tent', name: 'Tent bag', sub: 'one-piece, no glue', cat: 'Paper bags', t: 0.2, dims: ['W', 'D'], gen: genTentBag,
  params: [dim('W', 'Width (front)', 160), dim('D', 'Depth (base and side wings)', 80), dim('H', 'Height (front and back)', 140),
    num('fanUp', 'Side fan crease — upper reach', { auto: (v, t) => r1((v.D + t) * 0.75), group: 'Side wings' }),
    num('fanLow', 'Side fan crease — lower reach', { auto: (v, t) => r1((v.D + t) * 0.3), group: 'Side wings' }),
    chk('ribbonOn', 'Ribbon holes', true, 'Ribbon holes'),
    num('holeY', 'Holes from the top edge', { def: 10, group: 'Ribbon holes', en: 'ribbonOn' }),
    num('holeSp', 'Hole spacing (front / back)', { def: 50, group: 'Ribbon holes', en: 'ribbonOn' }),
    num('wingHoleX', 'Side wing holes from the outer edge', { auto: (v, t) => r1((v.D + t) * 0.31), group: 'Ribbon holes', en: 'ribbonOn' }),
    num('holeD', 'Hole diameter', { def: 5, group: 'Ribbon holes', en: 'ribbonOn', pre: 'Ø' })] });
// ---- phase 4: geometric shapes ----
const TABP = () => [num('tabD', 'Glue tab depth', { def: 6, group: 'Glue tabs' }), num('tabA', 'Glue tab side angle', { def: 45, unit: '°', min: 10, max: 89, group: 'Glue tabs' })];
TPL.push(
  { id: 'geo_prism', name: 'Prism', sub: 'cube, cuboid, rhombic, trapezoid, n-sided, star, oblique', cat: 'Geometric shapes', t: 0.3, dims: [], gen: genGeoPrism,
    params: [Object.assign(sel('base', 'Base shape', [['regular', 'Regular polygon'], ['rect', 'Rectangle (cube / cuboid)'], ['rhombus', 'Rhombus'], ['trapezoid', 'Trapezoid'], ['star', 'Star']], 'regular'), { group: 'Size' }),
      num('n', 'Number of sides / points', { def: 6, min: 3, max: 16, unit: '', step: 1, group: 'Size', show: v => v.base === 'regular' || v.base === 'star' }),
      num('s', 'Side length / star radius', { def: 40, group: 'Size', show: v => ['regular', 'rhombus', 'star'].includes(v.base) }),
      num('L', 'Length (bottom edge)', { def: 60, group: 'Size', show: v => v.base === 'rect' || v.base === 'trapezoid' }),
      num('W', 'Width / depth', { def: 60, group: 'Size', show: v => v.base === 'rect' || v.base === 'trapezoid' }),
      num('top', 'Top edge (trapezoid)', { def: 30, group: 'Size', show: v => v.base === 'trapezoid' }),
      num('ang', 'Rhombus angle', { def: 60, unit: '°', min: 20, max: 160, group: 'Size', show: v => v.base === 'rhombus' }),
      num('inner', 'Star inner radius (% of outer)', { def: 45, unit: '', min: 10, max: 95, group: 'Size', show: v => v.base === 'star' }),
      num('H', 'Height', { def: 60, group: 'Size' }),
      num('leanX', 'Lean (oblique), left–right', { def: 0, unit: '°', min: -60, max: 60, group: 'Lean' }), num('leanY', 'Lean (oblique), front–back', { def: 0, unit: '°', min: -60, max: 60, group: 'Lean' }),
      Object.assign(sel('net', 'Net layout', [['strip', 'Strip (sides in a row)'], ['cross', 'Cross (sides around the bottom)']], 'strip'), { group: 'Glue tabs' }), ...TABP()] },
  { id: 'geo_pyramid', name: 'Pyramid / frustum', sub: 'triangular to n-sided, pointed or cut off', cat: 'Geometric shapes', t: 0.3, dims: [], gen: genGeoPyramid,
    params: [num('n', 'Number of sides', { def: 4, min: 3, max: 16, unit: '', step: 1, group: 'Size' }), num('s', 'Base side length', { def: 60, group: 'Size' }), num('H', 'Height (vertical)', { def: 70, group: 'Size' }),
      num('topR', 'Top size (% of base, 0 = pointed)', { def: 0, unit: '', max: 95, group: 'Size' }), ...TABP()] },
  { id: 'geo_gem', name: 'Gem', sub: 'diamond, brilliant cut, crystal, bipyramid', cat: 'Geometric shapes', t: 0.3, dims: [], gen: genGem,
    params: [Object.assign(sel('style', 'Cut', [['diamond', 'Diamond (table + crown + pavilion)'], ['brilliant', 'Brilliant (twisted crown)'], ['crystal', 'Crystal (prism with points)'], ['bipyramid', 'Bipyramid']], 'diamond'), { group: 'Size' }),
      num('n', 'Number of sides', { def: 8, min: 3, max: 16, unit: '', step: 1, group: 'Size' }), num('D', 'Girdle diameter', { def: 80, group: 'Size' }),
      num('table', 'Table size (% of girdle)', { def: 55, unit: '', min: 10, max: 95, group: 'Size', show: v => v.style === 'diamond' || v.style === 'brilliant' }),
      num('crown', 'Crown / top point height', { auto: v => r1(v.D * (v.style === 'diamond' || v.style === 'brilliant' ? 0.18 : 0.45)), group: 'Size' }),
      num('pav', 'Pavilion / bottom point depth', { auto: v => r1(v.D * (v.style === 'crystal' ? 0.45 : 0.45)), group: 'Size' }),
      num('body', 'Body height', { def: 60, group: 'Size', show: v => v.style === 'crystal' }), ...TABP()] },
  { id: 'geo_star', name: '3D star', sub: 'puffed star, one piece where it fits', cat: 'Geometric shapes', t: 0.3, dims: [], gen: genStar3D,
    params: [num('n', 'Number of points', { def: 5, min: 3, max: 12, unit: '', step: 1, group: 'Size' }), num('s', 'Outer radius', { def: 50, group: 'Size' }),
      num('inner', 'Inner radius (% of outer)', { def: 45, unit: '', min: 10, max: 95, group: 'Size' }), num('h', 'Thickness at the centre (each side)', { def: 15, group: 'Size' }), ...TABP()] },
  { id: 'geo_platonic', name: 'Platonic solid', sub: 'tetrahedron, cube, octahedron, icosahedron, dodecahedron', cat: 'Geometric shapes', t: 0.3, dims: [], gen: genPlatonic,
    params: [Object.assign(sel('kind', 'Solid', [['tetra', 'Tetrahedron (4)'], ['cube', 'Cube (6)'], ['octa', 'Octahedron (8)'], ['icosa', 'Icosahedron (20)'], ['dodeca', 'Dodecahedron (12)']], 'icosa'), { group: 'Size' }),
      num('s', 'Edge length', { def: 40, group: 'Size' }), ...TABP()] },
  { id: 'geo_geodesic', name: 'Geodesic sphere', sub: 'low-poly sphere from triangles', cat: 'Geometric shapes', t: 0.3, dims: [], gen: genGeodesic,
    params: [num('D', 'Diameter', { def: 100, group: 'Size' }), num('freq', 'Detail (frequency)', { def: 2, min: 1, max: 4, unit: '', step: 1, group: 'Size' }), ...TABP()] },
  { id: 'geo_round', name: 'Cylinder / cone', sub: 'cylinder, cone, truncated cone', cat: 'Geometric shapes', t: 0.3, dims: [], gen: genRound,
    params: [Object.assign(sel('kind', 'Shape', [['cylinder', 'Cylinder'], ['cone', 'Cone'], ['frustum', 'Truncated cone']], 'cylinder'), { group: 'Size' }),
      num('D', 'Diameter (base)', { def: 60, group: 'Size' }), num('Dt', 'Top diameter', { def: 30, group: 'Size', show: v => v.kind === 'frustum' }), num('H', 'Height (vertical)', { def: 80, group: 'Size' }),
      num('glue', 'Glue flap width', { def: 10, group: 'Glue tabs' }),
      Object.assign(chk('caps', 'End caps with glue teeth', false, 'End caps'), { row: true }), num('teeth', 'Number of teeth', { def: 16, min: 6, max: 60, unit: '', step: 1, group: 'End caps', en: 'caps' }),
      num('tabD', 'Tooth depth', { def: 6, group: 'End caps', en: 'caps' }), num('tabA', 'Tooth side angle', { def: 50, unit: '°', min: 10, max: 89, group: 'End caps', en: 'caps' })] },
  { id: 'geo_sphere', name: 'Gore sphere', sub: 'faceted gores with crease lines, hemisphere option', cat: 'Geometric shapes', t: 0.2, dims: [], gen: genSphere,
    params: [Object.assign(sel('kind', 'Shape', [['full', 'Full sphere (separate gores)'], ['hemi', 'Hemisphere (flat base, gores to the top)']], 'full'), { group: 'Size' }),
      num('D', 'Diameter', { def: 100, group: 'Size' }), num('gores', 'Number of gores', { def: 12, min: 3, max: 48, unit: '', step: 1, group: 'Size' }),
      num('rings', 'Facets per quarter (crease lines)', { def: 6, min: 1, max: 30, unit: '', step: 1, group: 'Size' }),
      num('tabD', 'Glue tab depth (0 = none)', { def: 5, group: 'Glue tabs' }), num('tabA', 'Glue tab side angle', { def: 45, unit: '°', min: 10, max: 89, group: 'Glue tabs' })] });
// ---- phase 3: cards & tags ----
const isTag = v => v.outline === 'tag', usesEnd = (v, k) => isTag(v) && (v.top === k || v.bottom === k);
TPL.push(
  { id: 'tag_hang', name: 'Hang tag', sub: 'also luggage and price tags', cat: 'Cards & tags', t: 0.4, dims: [], gen: genHangTag,
    params: [Object.assign(sel('outline', 'Outline', [['tag', 'Tag (choose top and bottom)'], ['circle', 'Circle'], ['diamond', 'Diamond']], 'tag'), { group: 'Size' }),
      num('W', 'Width', { def: 50, min: 5, group: 'Size' }), num('H', 'Height', { def: 90, min: 5, group: 'Size', show: isTag }),
      Object.assign(sel('top', 'Top', [['square', 'Square (rounded corners)'], ['round', 'Round'], ['chamfer', 'Chamfered'], ['point', 'Point'], ['notch', 'Swallow-tail notch'], ['inverted', 'Inverted corners'], ['leaf', 'Leaf (one round corner)']], 'square'), { group: 'Shape', show: isTag }), Object.assign(sel('bottom', 'Bottom', [['square', 'Square (rounded corners)'], ['round', 'Round'], ['chamfer', 'Chamfered'], ['point', 'Point'], ['notch', 'Swallow-tail notch'], ['inverted', 'Inverted corners'], ['leaf', 'Leaf (one round corner)']], 'square'), { group: 'Shape', show: isTag }),
      num('r', 'Corner radius', { def: 3, group: 'Shape' }),
      num('chamfer', 'Chamfer / inverted corner size', { def: 15, group: 'Shape', show: v => usesEnd(v, 'chamfer') || usesEnd(v, 'inverted') }),
      num('point', 'Point height', { def: 20, group: 'Shape', show: v => usesEnd(v, 'point') }), num('notch', 'Notch depth', { def: 20, group: 'Shape', show: v => usesEnd(v, 'notch') }),
      num('leafR', 'Leaf corner radius', { auto: v => r1(v.W / 2), group: 'Shape', show: v => usesEnd(v, 'leaf') }),
      ...holeParams()] },
  { id: 'tag_fold', name: 'Folded hang tag', sub: 'two panels, holes mirrored at the fold', cat: 'Cards & tags', t: 0.3, dims: [], gen: genFoldTag,
    params: [Object.assign(sel('fold', 'Fold', [['top', 'Fold across (holes either side)'], ['side', 'Fold at the side (holes at the top)']], 'top'), { group: 'Size' }),
      num('W', 'Width (folded)', { auto: v => v.fold === 'top' ? 45 : 100, group: 'Size' }), num('H', 'Height (folded)', { auto: v => v.fold === 'top' ? 65 : 100, group: 'Size' }),
      num('r', 'Corner radius', { auto: v => v.fold === 'top' ? 3 : 0, group: 'Size' }),
      num('holeD', 'Hole diameter', { auto: v => v.fold === 'top' ? 4 : 6, pre: 'Ø', group: 'Holes' }), num('holeY', 'Hole distance from the fold', { auto: v => v.fold === 'top' ? 9 : 16, group: 'Holes' }),
      num('holeX', 'Hole offset (top fold: from centre; side fold: from top)', { auto: v => v.fold === 'top' ? 0 : 16, min: -200, group: 'Holes' })] },
  { id: 'tag_neck', name: 'Bottle neck tag', sub: 'neck hole with fold line', cat: 'Cards & tags', t: 0.4, dims: [], gen: genNeckTag,
    params: [Object.assign(sel('folds', 'Folds', [['one', 'One fold under the hole'], ['two', 'Hole between two folds']], 'one'), { group: 'Size' }),
      num('W', 'Width', { auto: v => v.folds === 'two' ? 30 : 40, group: 'Size' }), num('H', 'Height', { def: 120, group: 'Size' }),
      Object.assign(sel('top', 'Top', [['round', 'Round'], ['square', 'Square (rounded corners)']], 'round'), { group: 'Size', show: v => v.folds !== 'two' }),
      num('r', 'Corner radius', { def: 3, group: 'Size' }),
      num('neckD', 'Neck hole diameter', { auto: v => r1(v.W * (v.folds === 'two' ? 0.67 : 0.6)), pre: 'Ø', group: 'Neck hole' }),
      num('neckY', 'Hole centre from the top', { auto: v => r1(v.folds === 'two' ? v.H * 0.42 : v.W / 2), group: 'Neck hole' }),
      num('foldY', 'Fold line from the top', { auto: v => r1(v.H * 0.37), group: 'Neck hole', show: v => v.folds !== 'two' }),
      num('foldGap', 'Fold distance from the hole', { auto: v => r1(v.H * 0.12), group: 'Neck hole', show: v => v.folds === 'two' }),
      num('slits', 'Flex slits around the hole (0 = none)', { def: 0, max: 16, unit: '', step: 1, group: 'Neck hole' }), num('slitL', 'Slit length', { def: 3, group: 'Neck hole', show: v => v.slits > 0 })] },
  { id: 'tag_door', name: 'Door hanger', sub: 'round hole or open hook', cat: 'Cards & tags', t: 0.4, dims: [], gen: genDoorHanger,
    params: [num('W', 'Width', { def: 90, group: 'Size' }), num('H', 'Height', { def: 230, group: 'Size' }),
      Object.assign(sel('bottom', 'Bottom', [['round', 'Round'], ['square', 'Square (rounded corners)']], 'square'), { group: 'Size' }), num('r', 'Corner radius', { def: 8, group: 'Size' }),
      num('holeD', 'Hole diameter', { auto: v => r1(v.W * 0.62), pre: 'Ø', group: 'Hole' }), num('holeY', 'Hole centre from the top', { auto: v => r1(v.W / 2), group: 'Hole' }),
      Object.assign(chk('hook', 'Open hook (slips over the handle)', false, 'Hole'), { row: true })] },
  { id: 'card_shape', name: 'Card shape', sub: 'circle, oval, arch, scallop, wavy, vintage', cat: 'Cards & tags', t: 0.4, dims: [], gen: genCardShape,
    params: [Object.assign(sel('shape', 'Shape', [['rect', 'Rectangle'], ['circle', 'Circle'], ['oval', 'Oval'], ['arch', 'Arch'], ['darch', 'Double arch'], ['scallop', 'Scalloped'], ['wavy', 'Wavy'], ['wavyoval', 'Wavy oval'], ['vintage', 'Vintage frame']], 'arch'), { group: 'Size' }),
      num('W', 'Width', { def: 105, group: 'Size' }), num('H', 'Height', { def: 148, group: 'Size', show: v => v.shape !== 'circle' }),
      num('r', 'Corner radius', { auto: v => v.shape === 'vintage' ? r1(Math.min(v.W, v.H) * 0.12) : 0, group: 'Edge', show: v => ['rect', 'arch', 'vintage'].includes(v.shape) }),
      num('wave', 'Wave / scallop length', { auto: v => v.shape === 'scallop' ? 10 : 22, group: 'Edge', show: v => ['scallop', 'wavy'].includes(v.shape) }),
      num('amp', 'Wave depth', { auto: v => v.shape === 'scallop' ? 4 : v.shape === 'vintage' ? r1(Math.min(v.W, v.H) * 0.06) : v.shape === 'wavyoval' ? 5 : 2.5, group: 'Edge', show: v => ['scallop', 'wavy', 'wavyoval', 'vintage'].includes(v.shape) }),
      num('lobes', 'Number of waves', { def: 12, min: 3, max: 40, unit: '', step: 1, group: 'Edge', show: v => v.shape === 'wavyoval' })] },
  { id: 'card_ticket', name: 'Ticket / boarding pass', sub: 'tear-off stub, double fold option', cat: 'Cards & tags', t: 0.3, dims: [], gen: genTicket,
    params: [num('W', 'Width', { def: 200, group: 'Size' }), num('H', 'Height', { def: 80, group: 'Size' }), num('r', 'Corner radius', { def: 4, group: 'Size' }),
      num('stub', 'Stub width', { auto: v => r1(v.W * 0.25), group: 'Folds' }), num('flap', 'Left fold-over strip (0 = single fold)', { def: 0, group: 'Folds' }),
      Object.assign(sel('joint', 'At the fold lines', [['straight', 'Straight'], ['round', 'Rounded corners'], ['notch', 'Semicircle notches']], 'straight'), { group: 'Folds' }),
      num('notchD', 'Notch diameter', { def: 6, pre: 'Ø', group: 'Folds', show: v => v.joint === 'notch' }),
      Object.assign(sel('stubLine', 'Stub line', [['score', 'Crease'], ['perf', 'Perforation (tear-off)']], 'score'), { group: 'Folds' })] },
  { id: 'card_invite', name: 'Folded invitation', sub: 'bifold, trifold, gatefold', cat: 'Cards & tags', t: 0.4, dims: [], gen: genInvite,
    params: [Object.assign(sel('layout', 'Layout', [['bifold', 'Bifold'], ['trifold', 'Trifold'], ['gatefold', 'Gatefold (two doors)']], 'gatefold'), { group: 'Size' }),
      num('W', 'Panel width (closed)', { def: 127, group: 'Size' }), num('H', 'Height', { def: 178, group: 'Size' }), num('r', 'Corner radius', { def: 0, group: 'Size' }),
      num('inner', 'Inner panel narrower by', { def: 2, group: 'Size', show: v => v.layout === 'trifold' }),
      num('door', 'Door width', { auto: v => r1(v.W / 2 - 1), group: 'Doors', show: v => v.layout === 'gatefold' }),
      Object.assign(sel('top', 'Top', [['straight', 'Straight'], ['arch', 'Arched']], 'straight'), { group: 'Doors', show: v => v.layout === 'gatefold' }),
      Object.assign(sel('doorTop', 'Door tops', [['up', 'Rise toward the middle'], ['down', 'Fall toward the middle']], 'up'), { group: 'Doors', show: v => v.layout === 'gatefold' && v.top === 'arch' }),
      Object.assign(sel('edge', 'Door outer edges', [['straight', 'Straight'], ['wave', 'S-wave'], ['bracket', 'Vintage bracket']], 'straight'), { group: 'Doors', show: v => v.layout === 'gatefold' && v.top !== 'arch' }),
      num('edgeA', 'Edge shape depth', { auto: v => r1(v.door * (v.edge === 'wave' ? 0.4 : 0.25)), group: 'Doors', show: v => v.layout === 'gatefold' && v.top !== 'arch' && v.edge !== 'straight' })] });
// ---- phase 2: envelopes ----
const cardP = (w, hh) => [dim('W', 'Card width', w), dim('H', 'Card height', hh), num('clear', 'Clearance around card', { def: 2, group: 'Size' })];
const depthP = num('depth', 'Box depth (0 = flat envelope)', { def: 0, group: 'Size' });
TPL.push(
  { id: 'env4', name: 'Four-flap envelope', sub: 'euro, portrait, open end, wallet, square', cat: 'Envelopes', t: 0.2, dims: [], gen: genEnv4,
    params: [Object.assign(sel('style', 'Style', [['euro', 'Euro flap (pointed)'], ['portrait', 'Portrait (long bottom flap)'], ['openend', 'Open end (wide side flaps)'], ['wallet', 'Wallet (deep bottom flap)'], ['square', 'Square (straight flaps)']], 'euro'), { group: 'Size' }),
      ...cardP(148, 105), depthP,
      num('topD', 'Top flap depth', { auto: envAuto('topD'), group: 'Flaps' }), num('topA', 'Top flap side angle', { auto: envAuto('topA'), unit: '°', max: 90, group: 'Flaps' }),
      num('botD', 'Bottom flap depth', { auto: envAuto('botD'), group: 'Flaps' }), num('botA', 'Bottom flap side angle', { auto: envAuto('botA'), unit: '°', max: 90, group: 'Flaps' }),
      num('sideD', 'Side flap depth', { auto: envAuto('sideD'), group: 'Flaps' }), num('sideA', 'Side flap side angle', { auto: envAuto('sideA'), unit: '°', max: 90, group: 'Flaps' }),
      num('tipR', 'Flap tip radius', { auto: envAuto('tipR'), group: 'Flaps' }), num('lip', 'Straight start of each flap', { auto: envAuto('lip'), group: 'Flaps' }),
      num('shR', 'Shoulder radius', { auto: envAuto('shR'), group: 'Flaps' }),
      chk('linerOn', 'Liner', false, 'Liner'), num('linerIn', 'Liner inset', { def: 3, group: 'Liner', en: 'linerOn' }),
      num('linerH', 'Liner body height', { auto: (v, t) => r1(envEH(v, t) * 0.5), group: 'Liner', en: 'linerOn' })] },
  { id: 'env_petal', name: 'Petal envelope', sub: 'four round petals, box option', cat: 'Envelopes', t: 0.3, dims: [], gen: genPetal,
    params: [...cardP(100, 100), depthP,
      num('petTB', 'Top / bottom petal depth', { auto: (v, t) => r1(envEW(v, t) * (v.depth > 0 ? 0.65 : 0.5)), group: 'Petals' }), num('petS', 'Side petal depth', { auto: (v, t) => r1(envEH(v, t) * 0.5), group: 'Petals' }),
      chk('lockOn', 'Slot + button lock', false, 'Lock'), num('btnD', 'Button diameter', { def: 12, pre: 'Ø', group: 'Lock', en: 'lockOn' }), num('slotW', 'Slot width', { def: 3, group: 'Lock', en: 'lockOn' }),
      num('lockY', 'Lock distance from petal tip', { def: 4, group: 'Lock', en: 'lockOn' })] },
  { id: 'env_poly', name: 'Hexagonal envelope', sub: 'star of triangle flaps, any number of sides', cat: 'Envelopes', t: 0.2, dims: [], gen: genPolyEnv,
    params: [num('n', 'Number of sides', { def: 6, min: 3, max: 12, unit: '', step: 1, group: 'Size' }), num('s', 'Side length', { def: 60, group: 'Size' }),
      num('ang', 'Flap base angle', { def: 60, unit: '°', max: 85, group: 'Flaps' }), num('tipR', 'Flap tip radius', { def: 0, group: 'Flaps' })] },
  { id: 'env_seam', name: 'Side-seam envelope', sub: 'dome, rounded or oval flap', cat: 'Envelopes', t: 0.2, dims: [], gen: genSeamEnv,
    params: [Object.assign(sel('flap', 'Closing flap', [['dome', 'Dome'], ['rounded', 'Rounded corners'], ['oval', 'Oval arc']], 'dome'), { group: 'Size' }), ...cardP(105, 148),
      num('flapD', 'Flap depth', { auto: (v, t) => r1(envEW(v, t) * (v.flap === 'dome' ? 0.6 : v.flap === 'oval' ? 0.3 : 0.27)), group: 'Flap' }),
      num('flapR', 'Flap corner radius', { def: 8, group: 'Flap', show: v => v.flap === 'rounded' }),
      Object.assign(sel('open', 'Thumb cut in the back', [['semi', 'Semicircle'], ['wide', 'Wide rounded notch'], ['arc', 'Shallow arc'], ['none', 'None']], 'semi'), { group: 'Back' }),
      num('openW', 'Thumb cut width', { auto: (v, t) => r1(envEW(v, t) * (v.open === 'semi' ? 0.4 : 0.7)), group: 'Back', show: v => v.open !== 'none' }),
      num('openD', 'Thumb cut depth', { auto: (v, t) => r1(v.open === 'semi' ? envEW(v, t) * 0.2 : envEH(v, t) * 0.07), group: 'Back', show: v => v.open !== 'none' && v.open !== 'semi' }),
      num('openR', 'Notch corner radius', { def: 4, group: 'Back', show: v => v.open === 'wide' }),
      chk('slitOn', 'Tuck slit for the flap', false, 'Tuck slit'), num('slitW', 'Slit width', { auto: (v, t) => r1(envEW(v, t) * 0.18), group: 'Tuck slit', en: 'slitOn' }),
      num('slitY', 'Slit ends below the top edge', { auto: v => r1(v.flapD + 1), group: 'Tuck slit', en: 'slitOn' }),
      num('glue', 'Glue flap width', { auto: (v, t) => r1(clamp(envEW(v, t) * 0.08, 6, 15)), group: 'Flaps' }), num('botD', 'Bottom glue flap depth', { auto: (v, t) => r1(clamp(envEH(v, t) * 0.07, 6, 15)), group: 'Flaps' })] },
  { id: 'env_flapless', name: 'Flapless envelope', sub: 'fold-over with glued sides, box option', cat: 'Envelopes', t: 0.2, dims: [], gen: genFlapless,
    params: [...cardP(90, 120), depthP, num('sideW', 'Side glue flap width', { auto: (v, t) => r1(clamp(envEW(v, t) * 0.1, 6, 15)), group: 'Details' }),
      num('sideCh', 'Side flap corner chamfer', { def: 1.5, group: 'Details' }), num('notchD', 'Thumb notch diameter (0 = none)', { def: 12, pre: 'Ø', group: 'Details' })] },
  { id: 'env_trifold', name: 'Trifold envelope', sub: 'closing flap, pocket option', cat: 'Envelopes', t: 0.3, dims: [], gen: genTrifold,
    params: [Object.assign(sel('flap', 'Closing flap', [['point', 'Point'], ['round', 'Rounded point'], ['arc', 'Arc'], ['long', 'Long point']], 'point'), { group: 'Size' }), ...cardP(127, 178),
      num('flapD', 'Flap depth (crease to tip)', { auto: triAuto('D'), group: 'Flap' }), num('flapS', 'Straight part of the flap', { auto: triAuto('S'), group: 'Flap' }),
      num('flapR', 'Flap corner radius', { auto: triAuto('r'), group: 'Flap', show: v => v.flap !== 'arc' }), num('tipR', 'Flap tip radius', { auto: triAuto('tr'), group: 'Flap', show: v => v.flap !== 'arc' }),
      num('inner', 'Inner panel narrower by', { auto: (v, t) => v.pocketOn ? 2 : r1(envEW(v, t) * 0.1), group: 'Flap' }),
      chk('pocketOn', 'Pocket', false, 'Pocket'), num('pocketH', 'Pocket height', { auto: (v, t) => r1(envEH(v, t) * 0.47), group: 'Pocket', en: 'pocketOn' }),
      num('pocketV', 'Pocket notch depth', { auto: (v, t) => r1(envEH(v, t) * 0.16), group: 'Pocket', en: 'pocketOn' }), num('pocketVR', 'Notch radius', { auto: v => (v.flap === 'arc' || v.flap === 'long') ? 8 : 0, group: 'Pocket', en: 'pocketOn' }),
      num('pocketG', 'Pocket glue flap width', { def: 8, group: 'Pocket', en: 'pocketOn' })] },
  { id: 'env_sleeve', name: 'Pocket sleeve', sub: 'shaped opening, nine styles', cat: 'Envelopes', t: 0.3, dims: [], gen: genPocketSleeve,
    params: [Object.assign(sel('open', 'Opening', [['semi', 'Thumb semicircle'], ['v', 'V notch'], ['arc', 'Wide arc'], ['wave', 'Soft wave'], ['diag', 'Diagonal'], ['corner', 'Round corner'], ['cusp', 'Deep cusp'], ['steps', 'Stepped diagonal'], ['curvev', 'Curved V']], 'semi'), { group: 'Size' }),
      ...cardP(127, 178), num('openW', 'Opening width', { auto: slvAuto(0), group: 'Opening' }), num('openD', 'Opening depth', { auto: slvAuto(1), group: 'Opening', show: v => v.open !== 'semi' }),
      num('openR', 'Opening corner radius', { def: 3, group: 'Opening', show: v => ['v', 'diag', 'cusp', 'curvev'].includes(v.open) }),
      num('steps', 'Number of steps', { def: 3, min: 1, max: 8, unit: '', step: 1, group: 'Opening', show: v => v.open === 'steps' }),
      num('glue', 'Glue flap width', { auto: (v, t) => r1(clamp(envEW(v, t) * 0.08, 6, 15)), group: 'Flaps' }), num('botD', 'Bottom glue flap depth', { auto: (v, t) => r1(clamp(envEH(v, t) * 0.06, 6, 15)), group: 'Flaps' })] });
// ---- phase 1 entries ----
const nP = (def, lbl = 'Number of sides') => num('n', lbl, { def, min: 3, max: 16, unit: '', step: 1, group: 'Size' });
const clearP = num('clear', 'Lid clearance (total)', { def: 2, group: 'Lid' });
const cornerSel = Object.assign(sel('corner', 'Corner flaps', [['square', 'Square glue flaps'], ['tapered', 'Tapered glue flaps'], ['none', 'None (tape the corners)']], 'square'), { group: 'Corners' });
TPL.push(
  { id: 'lid_tray', name: 'Tray box with lid', sub: 'base tray + lid tray', cat: 'Boxes with lid', t: 1, dims: ['L', 'W', 'H'], gen: genTrayLid,
    params: [dim('L', 'Length', 100), dim('W', 'Width', 80), dim('H', 'Height', 40), num('lidH', 'Lid height', { def: 20, group: 'Lid' }), clearP, cornerSel,
      num('flapD', 'Flap depth', { def: 15, group: 'Corners', show: v => v.corner !== 'none' }), num('flapGap', 'Gap to the long wall', { def: 1, group: 'Corners', show: v => v.corner !== 'none' }),
      num('flapTaper', 'Flap taper', { def: 5, group: 'Corners', show: v => v.corner === 'tapered' })] },
  { id: 'lid_tube', name: 'Tube box with lid', sub: 'glued tube, bottom flaps', cat: 'Boxes with lid', t: 0.5, dims: ['L', 'W', 'H'], gen: genTubeLid,
    params: [dim('L', 'Length', 100), dim('W', 'Width', 80), dim('H', 'Height', 60), num('glue', 'Glue flap width', { def: 15, group: 'Tube' }), num('glueAng', 'Glue flap end angle', { def: 15, unit: '°', max: 60, group: 'Tube' }),
      num('slit', 'Slit between bottom flaps', { def: 1, group: 'Tube' }), num('flapGap', 'Gap where bottom flaps meet', { def: 0, group: 'Tube' }),
      num('lidH', 'Lid height', { def: 20, group: 'Lid' }), clearP, Object.assign({}, cornerSel, { group: 'Lid' }), num('flapD', 'Lid corner flap depth', { def: 15, group: 'Lid', show: v => v.corner !== 'none' }),
      chk('holesOn', 'Hand holes', false, 'Hand holes'), num('holeW', 'Hole width', { def: 40, group: 'Hand holes', en: 'holesOn' }), num('holeH', 'Hole height', { def: 12, group: 'Hand holes', en: 'holesOn' }),
      num('holeY', 'Hole from the top edge', { def: 15, group: 'Hand holes', en: 'holesOn' })] },
  { id: 'lid_dw', name: 'Double-wall box with lid', sub: 'fold-over walls, corner ears', cat: 'Boxes with lid', t: 0.5, dims: ['L', 'W', 'H'], gen: genDoubleWallLid,
    params: [dim('L', 'Length', 100), dim('W', 'Width', 80), dim('H', 'Height', 30), num('lidH', 'Lid height', { def: 25, group: 'Lid' }), clearP,
      num('tab', 'Floor tab depth', { def: 10, group: 'Walls' }), num('inset', 'Inner wall extra inset', { def: 0.5, group: 'Walls' }),
      num('ear', 'Ear length', { auto: v => r1(v.H), group: 'Walls' }), num('earR', 'Ear corner radius', { def: 5, group: 'Walls' }), num('earGap', 'Gap between ear and end wall', { def: 0.5, group: 'Walls' }), Object.assign(chk('glueEars', 'Glue the ears to the end walls', true, 'Walls'), { row: true })] },
  { id: 'lid_poly', name: 'Polygon box with lid', sub: 'cube lid box at 4 sides', cat: 'Boxes with lid', t: 0.5, dims: [], gen: (v, t, w, a) => genPrism(v, t, w, a, true),
    params: [nP(4), num('s', 'Side length', { def: 50, group: 'Size' }), num('H', 'Height', { def: 50, group: 'Size' }), num('lidH', 'Lid height', { def: 20, group: 'Lid' }), clearP,
      num('glue', 'Glue flap width', { def: 10, group: 'Tube' }), num('glueAng', 'Glue flap end angle', { def: 25, unit: '°', max: 60, group: 'Tube' }),
      num('fd', 'Tuck flap depth (base / top)', { auto: v => r1(Math.min(v.s * 0.25, 15)), group: 'Tube' })] },
  { id: 'lid_coffin', name: 'Coffin box with lid', cat: 'Boxes with lid', t: 0.5, dims: [], gen: genCoffin,
    params: [num('topW', 'Head width', { def: 35, group: 'Size' }), num('midW', 'Widest width', { def: 70, group: 'Size' }), num('botW', 'Foot width', { def: 35, group: 'Size' }),
      num('L', 'Length', { def: 150, group: 'Size' }), num('shoulder', 'Widest point from the head', { def: 45, group: 'Size' }), num('H', 'Height', { def: 40, group: 'Size' }),
      num('lidH', 'Lid height', { def: 20, group: 'Lid' }), clearP,
      Object.assign(sel('walls', 'Walls', [['single', 'Single walls'], ['double', 'Double walls (folded in)']], 'single'), { group: 'Walls' }), num('gf', 'Corner glue flap width', { def: 12, group: 'Walls' })] },
  { id: 'prism', name: 'Prism box', sub: 'hexagonal, octagonal…', cat: 'Polygonal boxes', t: 0.5, dims: [], gen: (v, t, w, a) => genPrism(v, t, w, a, false),
    params: [nP(6), num('s', 'Side length', { def: 50, group: 'Size' }), num('H', 'Height', { def: 50, group: 'Size' }),
      num('glue', 'Glue flap width', { def: 12, group: 'Details' }), num('glueAng', 'Glue flap end angle', { def: 25, unit: '°', max: 60, group: 'Details' }),
      num('fd', 'Tuck flap depth (top / bottom)', { auto: v => r1(Math.min(v.s * 0.25, 15)), group: 'Details' })] },
  { id: 'pyramid', name: 'Pyramid box', cat: 'Polygonal boxes', t: 0.5, dims: [], gen: genPyramid,
    params: [nP(6), num('s', 'Base side length', { def: 100, group: 'Size' }), num('H', 'Height (vertical)', { def: 100, group: 'Size' }),
      num('gf', 'Side glue flap', { def: 12, group: 'Details' }), num('gt', 'Base glue strips', { def: 5, group: 'Details' })] },
  { id: 'polytray', name: 'Polygonal tray', cat: 'Polygonal boxes', t: 0.5, dims: [], gen: genPolyTray,
    params: [nP(6), num('s', 'Side length', { def: 50, group: 'Size' }), num('H', 'Wall height', { def: 30, group: 'Size' }), num('gf', 'Corner glue flap width', { def: 12, group: 'Details' })] },
  { id: 'pillow', name: 'Pillow box', cat: 'Pillow boxes', t: 0.4, dims: ['W'], gen: genPillow,
    params: [dim('W', 'Width', 80), dim('L', 'Length', 120), num('bulge', 'End curve depth', { def: 25, group: 'Details' }), num('asym', 'Asymmetric offset (0 = symmetric)', { def: 0, group: 'Details' }),
      num('glue', 'Glue flap width', { def: 12, group: 'Details', show: v => v.tabs !== 'both' }),
      Object.assign(sel('tabs', 'Hanging tab', [['none', 'None'], ['both', 'Tabs on both sides'], ['side', 'Double tab on one side']], 'none'), { group: 'Hanging tab' }),
      num('tabW', 'Tab width', { auto: v => v.tabs === 'both' ? 35 : 25, group: 'Hanging tab', show: v => v.tabs !== 'none' }),
      num('tabR', 'Tab corner radius', { def: 5, group: 'Hanging tab', show: v => v.tabs === 'both' }),
      Object.assign(sel('slotShape', 'Slot shape', [['slot', 'Rounded slot'], ['keyhole', 'Slot with centre hole']], 'slot'), { group: 'Hanging tab', show: v => v.tabs !== 'none' }),
      num('slotW', 'Slot width', { auto: v => v.tabs === 'both' ? 20 : 8, group: 'Hanging tab', show: v => v.tabs !== 'none' }),
      num('slotH', 'Slot height', { auto: v => v.tabs === 'both' ? 60 : 30, group: 'Hanging tab', show: v => v.tabs !== 'none' }),
      num('slotR', 'Slot corner radius', { def: 5, group: 'Hanging tab', show: v => v.tabs !== 'none' && v.slotShape === 'slot' }),
      num('keyD', 'Centre hole diameter', { def: 12, group: 'Hanging tab', pre: 'Ø', show: v => v.tabs !== 'none' && v.slotShape === 'keyhole' }),
      chk('thumbOn', 'Thumb notch', false, 'Thumb notch'), num('thumbW', 'Notch width', { def: 10, group: 'Thumb notch', en: 'thumbOn' }),
      chk('winOn', 'Window', false, 'Window'), num('winW', 'Window width', { def: 40, group: 'Window', en: 'winOn' }), num('winH', 'Window height', { def: 60, group: 'Window', en: 'winOn' }), num('winR', 'Window corner radius', { def: 5, group: 'Window', en: 'winOn' }),
      chk('ovalOn', 'Oval hang hole', false, 'Oval hang hole'), num('ovalW', 'Oval width', { def: 36, group: 'Oval hang hole', en: 'ovalOn' }), num('ovalH', 'Oval height', { def: 16, group: 'Oval hang hole', en: 'ovalOn' }),
      num('ovalY', 'Oval from the curve peak', { def: 15, group: 'Oval hang hole', en: 'ovalOn' })] },
  { id: 'pillow_poly', name: 'Polygonal pillow box', sub: 'straight pointed ends', cat: 'Pillow boxes', t: 0.4, dims: ['W'], gen: genPolyPillow,
    params: [dim('W', 'Width', 80), dim('L', 'Length', 120), num('peak', 'End point height', { def: 25, group: 'Details' }), num('glue', 'Glue flap width', { def: 12, group: 'Details' })] },
  { id: 'pillow_sq', name: 'Square pillow box', sub: 'two squares, curved creases', cat: 'Pillow boxes', t: 0.3, dims: [], gen: genSquarePillow,
    params: [num('a', 'Square side', { def: 125, group: 'Size' })] },
  { id: 'nest_tray', name: 'Nestable tray', sub: 'flared walls', cat: 'Trays & sleeves', t: 0.5, dims: ['L', 'W', 'H'], gen: genNestTray,
    params: [dim('L', 'Length', 150), dim('W', 'Width', 100), dim('H', 'Height (vertical)', 40), num('ang', 'Wall flare angle', { def: 15, unit: '°', max: 40, group: 'Details' }),
      num('gf', 'Glue flap width', { def: 10, group: 'Details' }), num('flapTaper', 'Glue flap end taper', { def: 7, group: 'Details' })] });
const tuckTpls = [];
for (const [id, name, pre, sub] of FAMILIES) {
  tuckTpls.push({ id, name, sub, cat: 'Folding cartons', t: 0.5, dims: ['L', 'W', 'H'],
    params: allTuck.map(p => pre[p.key] !== undefined ? Object.assign({}, p, { def: pre[p.key] }) : p), gen: genTuck });
}
TPL.unshift(...tuckTpls);
for (const t of TPL) for (const p of t.params) if (/radius/i.test(p.label)) p.rad = true;
const TPLMAP = Object.fromEntries(TPL.map(t => [t.id, t]));
const fullName = t => t.name;
// ---- Code system ----
// FEFCO codes where a universal code exists; otherwise our own readable codes.
// CODE_KEY below is the human-readable key shown in Settings → Code key (one entry per list category).
const CODE_KEY = [
  { cat: 'Folding cartons', codes: ['FC-'], pattern: 'FC-‹top›‹bottom›-‹extras›', example: 'FC-BS-T',
    parts: [
      ['Top and bottom closure', [['B', 'tuck lid on the back panel'], ['F', 'tuck lid on the front panel'], ['S', 'snap lock (1-2-3), bottom only'], ['A', 'auto / crash lock, bottom only']]],
      ['Extras, after a dash', [['M', 'mirrored layout'], ['T', 'thumb cutout'], ['W', 'window']]]] },
  { cat: 'Corrugated', codes: ['FEFCO'], pattern: 'FEFCO ‹number›', example: 'FEFCO 0201',
    parts: [['International corrugated codes', [['0200', 'half slotted container (no top flaps)'], ['0201', 'regular slotted container'], ['0203', 'full overlap flaps'], ['0201 mod.', '0201 with custom flap settings'], ['0427', 'mailer, roll end, tuck front']]]] },
  { cat: 'Boxes with lid', codes: ['LB-'], pattern: 'LB-‹type›-‹extras›', example: 'LB-TT',
    parts: [
      ['Tray box with lid', [['TN', 'no corner flaps'], ['TS', 'square corner glue flaps'], ['TT', 'tapered corner glue flaps']]],
      ['Other types', [['TB', 'tube box  ·  -H hand holes'], ['DW', 'double-wall box'], ['P4, P6…', 'polygon box with lid (number = sides)'], ['CF', 'coffin box  ·  -D double walls']]]] },
  { cat: 'Polygonal boxes', codes: ['PB-', 'TR-P'], pattern: 'PB-‹type›‹sides›', example: 'PB-PR6',
    parts: [['Types', [['PB-PR6', 'prism box'], ['PB-PY6', 'pyramid box'], ['TR-P6', 'polygonal tray']]], ['Number', [['3…16', 'number of sides']]]] },
  { cat: 'Pillow boxes', codes: ['PL-'], pattern: 'PL-‹ends›-‹extras›', example: 'PL-CE-TW',
    parts: [
      ['Ends', [['CE', 'curved ends'], ['PO', 'pointed ends'], ['SQ', 'square pillow']]],
      ['Extras, after a dash', [['A', 'asymmetric ends'], ['T', 'thumb notch'], ['W', 'window'], ['O', 'oval hang hole']]],
      ['Hanging tab', [['H1', 'tabs on both sides'], ['H2', 'double tab on one side, slot'], ['H3', 'double tab on one side, slot with centre hole']]]] },
  { cat: 'Trays & sleeves', codes: ['TR-', 'SL-'], pattern: 'TR-‹type›  ·  SL-4P-‹extras›', example: 'TR-FB',
    parts: [
      ['Trays', [['TR-GC', 'tray, glued corners'], ['TR-FB', 'fold-back tray'], ['TR-NS', 'nestable tray']]],
      ['Sleeve', [['SL-4P', 'four-panel sleeve'], ['-T', 'thumb notch'], ['-TT', 'thumb notch on both panels']]]] },
  { cat: 'Envelopes', codes: ['EN-'], pattern: 'EN-‹type›-‹variant›‹extras›', example: 'EN-4F-EL',
    parts: [
      ['Four-flap  ·  EN-4F-', [['E', 'euro flap'], ['P', 'portrait'], ['O', 'open end'], ['W', 'wallet'], ['S', 'square'], ['+B', 'box depth'], ['+L', 'liner']]],
      ['Petal  ·  EN-PT', [['-B', 'box depth'], ['K', 'slot + button lock']]],
      ['Side-seam  ·  EN-SS-', [['D', 'dome flap'], ['R', 'rounded flap'], ['O', 'oval flap']]],
      ['Trifold  ·  EN-TF-', [['P', 'point'], ['R', 'rounded point'], ['A', 'arc'], ['L', 'long point'], ['+K', 'pocket']]],
      ['Pocket sleeve  ·  EN-PS-', [['C', 'thumb semicircle'], ['V', 'V notch'], ['A', 'wide arc'], ['W', 'soft wave'], ['D', 'diagonal'], ['R', 'round corner'], ['K', 'deep cusp'], ['S', 'stepped diagonal'], ['M', 'curved V']]],
      ['Others', [['EN-PG6', 'polygon envelope (number = sides)'], ['EN-FL', 'flapless  ·  -B box depth']]]] },
  { cat: 'Paper bags', codes: ['BG-', 'GB-'], pattern: 'BG-‹bottom›‹handle›-‹extras›', example: 'BG-FR',
    parts: [
      ['Bottom', [['F', 'folded (diamond) bottom'], ['S', 'slit bottom'], ['T', 'tapered slit bottom']]],
      ['Handle', [['N', 'no handle'], ['R', 'rope holes'], ['D', 'die-cut slot'], ['L', 'loop handle'], ['P', 'flat paper strips']]],
      ['Extras, after a dash', [['C', 'scalloped top edge'], ['M', 'mirrored layout']]],
      ['Gift bags  ·  GB-', [['SL-C', 'snap-lock bottom, scalloped flap'], ['SL-R', 'round flap'], ['SL-H', 'flap with handle slot'], ['SL-S', 'straight flap'], ['TN', 'tent bag']]]] },
  { cat: 'Cards & tags', codes: ['TG-', 'CD-'], pattern: 'TG-‹type›  ·  CD-‹type›', example: 'TG-H-CS',
    parts: [
      ['Hang tag  ·  TG-H-‹top›‹bottom›', [['S', 'square'], ['R', 'round'], ['C', 'chamfered'], ['P', 'point'], ['V', 'swallow-tail notch'], ['I', 'inverted corners'], ['L', 'leaf'], ['O / D', 'circle / diamond outline']]],
      ['Other tags', [['TG-FT / FS', 'folded tag, fold at the top / side'], ['TG-BN', 'bottle neck tag  ·  2 two folds'], ['TG-DH', 'door hanger  ·  -K open hook']]],
      ['Card shape  ·  CD-S-', [['RC', 'rectangle'], ['CI', 'circle'], ['OV', 'oval'], ['AR', 'arch'], ['DA', 'double arch'], ['SC', 'scalloped'], ['WV', 'wavy'], ['WO', 'wavy oval'], ['VT', 'vintage frame']]],
      ['Ticket  ·  CD-T1 / T2 (single / double fold)', [['R', 'rounded corners at the folds'], ['N', 'notches at the folds'], ['P', 'perforated stub']]],
      ['Invitation  ·  CD-I-', [['B / T / G', 'bifold / trifold / gatefold'], ['AU / AD', 'arched doors rising / falling'], ['W', 'S-wave door edges'], ['K', 'bracket door edges']]]] },
  { cat: 'Geometric shapes', codes: ['GS-'], pattern: 'GS-‹shape›‹details›', example: 'GS-PR-N6',
    parts: [
      ['Prism  ·  GS-PR-', [['N6', 'regular polygon (number = sides)'], ['R', 'rectangle'], ['RH', 'rhombus'], ['TZ', 'trapezoid'], ['ST5', 'star (number = points)'], ['-O', 'oblique (leaning)'], ['-X', 'cross net']]],
      ['Pyramids & gems', [['PY4 / FR4', 'pyramid / frustum (number = sides)'], ['GM-D / B / C / P', 'gem: diamond, brilliant, crystal, bipyramid + sides'], ['ST5', '3D star (number = points)']]],
      ['Solids & spheres', [['PL-4 / 6 / 8 / 12 / 20', 'platonic solid (number = faces)'], ['GD2', 'geodesic sphere (number = detail)'], ['SPF12 / SPH8', 'gore sphere / hemisphere (number = gores)']]],
      ['Round', [['CY / CN / CT', 'cylinder / cone / truncated cone'], ['-C', 'with end caps']]]] },
];
const escK = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function renderCodeKey(openCat) {
  return `<div class="legend">` + CODE_KEY.map(f => `<details class="ck"${f.cat === openCat ? ' open' : ''}>
  <summary><span class="ckname">${escK(f.cat)}</span><span class="ckcodes">${f.codes.map(c => `<code>${escK(c)}</code>`).join('')}</span></summary>
  <div class="ckbody">
    <div class="ckpat">Pattern <code>${escK(f.pattern)}</code>  ·  e.g. <code>${escK(f.example)}</code></div>
    ${f.parts.map(([h, rows]) => `<div class="ckh">${escK(h)}</div><dl>${rows.map(([c, m]) => `<dt><code>${escK(c)}</code></dt><dd>${escK(m)}</dd>`).join('')}</dl>`).join('')}
  </div></details>`).join('') + `</div>`;
}
const CODES = {
  rsc: v => { const k = v.top + '/' + v.bottom;
    return 'FEFCO ' + ({ 'meet/meet': '0201', 'full/full': '0203', 'none/meet': '0200' }[k] || '0201 mod.'); },
  mailer: () => 'FEFCO 0427', tray: () => 'TR-GC',
  lid_tray: v => 'LB-T' + ({ none: 'N', square: 'S', tapered: 'T' }[v.corner] || ''), lid_tube: v => 'LB-TB' + (v.holesOn ? '-H' : ''), lid_dw: () => 'LB-DW',
  lid_poly: v => 'LB-P' + Math.round(v.n), lid_coffin: v => 'LB-CF' + (v.walls === 'double' ? '-D' : ''),
  prism: v => 'PB-PR' + Math.round(v.n), pyramid: v => 'PB-PY' + Math.round(v.n), polytray: v => 'TR-P' + Math.round(v.n), nest_tray: () => 'TR-NS', foldtray: () => 'TR-FB',
  pillow_poly: () => 'PL-PO', pillow_sq: () => 'PL-SQ',
  pillow: v => { const s = (v.asym > 0 ? 'A' : '') + (v.thumbOn ? 'T' : '') + (v.winOn ? 'W' : '') + (v.ovalOn ? 'O' : '') + (v.tabs === 'both' ? 'H1' : v.tabs === 'side' ? (v.slotShape === 'keyhole' ? 'H3' : 'H2') : ''); return 'PL-CE' + (s ? '-' + s : ''); },
  sleeve: v => 'SL-4P' + (v.notch === 'none' || !(v.notchR > 0) ? '' : v.notch === 'both' ? '-TT' : '-T'),
  env4: v => 'EN-4F-' + ({ euro: 'E', portrait: 'P', openend: 'O', wallet: 'W', square: 'S' }[v.style] || 'E') + (v.depth > 0 ? 'B' : '') + (v.linerOn ? 'L' : ''),
  env_petal: v => 'EN-PT' + (v.depth > 0 ? '-B' : '') + (v.lockOn ? 'K' : ''), env_poly: v => 'EN-PG' + Math.round(v.n),
  env_seam: v => 'EN-SS-' + ({ dome: 'D', rounded: 'R', oval: 'O' }[v.flap] || 'D'), env_flapless: v => 'EN-FL' + (v.depth > 0 ? '-B' : ''),
  env_trifold: v => 'EN-TF-' + ({ point: 'P', round: 'R', arc: 'A', long: 'L' }[v.flap] || 'P') + (v.pocketOn ? 'K' : ''),
  geo_prism: v => 'GS-PR-' + ({ regular: 'N' + Math.round(v.n), rect: 'R', rhombus: 'RH', trapezoid: 'TZ', star: 'ST' + Math.round(v.n) }[v.base] || 'N') + ((v.leanX || v.leanY) ? '-O' : '') + (v.net === 'cross' ? '-X' : ''),
  geo_pyramid: v => 'GS-' + (v.topR > 0 ? 'FR' : 'PY') + Math.round(v.n), geo_gem: v => 'GS-GM-' + ({ diamond: 'D', brilliant: 'B', crystal: 'C', bipyramid: 'P' }[v.style] || 'D') + Math.round(v.n),
  geo_star: v => 'GS-ST' + Math.round(v.n), geo_platonic: v => 'GS-PL-' + ({ tetra: '4', cube: '6', octa: '8', icosa: '20', dodeca: '12' }[v.kind] || '20'),
  geo_geodesic: v => 'GS-GD' + Math.round(v.freq), geo_round: v => 'GS-' + ({ cylinder: 'CY', cone: 'CN', frustum: 'CT' }[v.kind] || 'CY') + (v.caps ? '-C' : ''),
  geo_sphere: v => 'GS-SP' + (v.kind === 'hemi' ? 'H' : 'F') + Math.round(v.gores),
  tag_hang: v => { const L = { square: 'S', round: 'R', chamfer: 'C', point: 'P', notch: 'V', inverted: 'I', leaf: 'L' }; return v.outline === 'circle' ? 'TG-H-O' : v.outline === 'diamond' ? 'TG-H-D' : 'TG-H-' + (L[v.top] || 'S') + (L[v.bottom] || 'S'); },
  tag_fold: v => 'TG-F' + (v.fold === 'side' ? 'S' : 'T'), tag_neck: v => 'TG-BN' + (v.folds === 'two' ? '2' : ''), tag_door: v => 'TG-DH' + (v.hook ? '-K' : ''),
  card_shape: v => 'CD-S-' + ({ rect: 'RC', circle: 'CI', oval: 'OV', arch: 'AR', darch: 'DA', scallop: 'SC', wavy: 'WV', wavyoval: 'WO', vintage: 'VT' }[v.shape] || 'AR'),
  card_ticket: v => 'CD-T' + (v.flap > 0 ? '2' : '1') + ({ straight: '', round: 'R', notch: 'N' }[v.joint] || '') + (v.stubLine === 'perf' ? 'P' : ''),
  card_invite: v => 'CD-I-' + ({ bifold: 'B', trifold: 'T', gatefold: 'G' }[v.layout] || 'G') + (v.layout === 'gatefold' ? (v.top === 'arch' ? (v.doorTop === 'down' ? 'AD' : 'AU') : ({ straight: '', wave: 'W', bracket: 'K' }[v.edge] || '')) : ''),
  env_sleeve: v => 'EN-PS-' + ({ semi: 'C', v: 'V', arc: 'A', wave: 'W', diag: 'D', corner: 'R', cusp: 'K', steps: 'S', curvev: 'M' }[v.open] || 'C'),
};
function tuckCode(v) {
  const top = v.lidTop === 'front' ? 'F' : 'B', bot = { tuckFront: 'F', tuckBack: 'B', snap: 'S', auto: 'A' }[v.bottom] || '?';
  const suf = (v.mirror ? 'M' : '') + (v.thumbOn ? 'T' : '') + (v.winOn ? 'W' : '');
  return `FC-${top}${bot}${suf ? '-' + suf : ''}`;
}
const defaultsV = t => Object.fromEntries(t.params.map(p => [p.key, p.def]));
function bagCode(v) {
  const b = { fold: 'F', slit: 'S', taper: 'T' }[v.bottom] || '?', hd = { none: 'N', rope: 'R', diecut: 'D', loop: 'L', flat: 'P' }[v.handle] || '?';
  const suf = (v.mirror ? 'M' : '') + (v.scalOn ? 'C' : '');
  return `BG-${b}${hd}${suf ? '-' + suf : ''}`;
}
const codeOf = (t, v) => { v = v || defaultsV(t); return t.gen === genTuck ? tuckCode(v) : t.gen === genBag ? bagCode(v) : t.gen === genGiftBag ? 'GB-SL-' + ({ scallop: 'C', round: 'R', handle: 'H', straight: 'S' }[v.flapShape] || '?') + (v.mirror ? '-M' : '') : t.gen === genTentBag ? 'GB-TN' + (v.mirror ? '-M' : '') : (CODES[t.id] ? CODES[t.id](v) : ''); };

// Resolve values (manual / auto / default) and generate
function build(state) {
  const tpl = TPLMAP[state.tplId], t = Math.max(0, +state.t || 0);
  const v = {}, autoVals = {};
  for (const p of tpl.params) {
    const raw = state.values[p.key];
    if (p.type === 'select') { v[p.key] = raw ?? p.def; continue; }
    if (p.type === 'check') { v[p.key] = raw === undefined || raw === null ? !!p.def : !!raw; continue; }
    let val;
    if (raw !== undefined && raw !== null && raw !== '' && isFinite(+raw)) val = +raw;
    else if (p.auto) { val = p.auto(v, t); autoVals[p.key] = val; }
    else val = p.def;
    if (tpl.dims.includes(p.key) && state.dimsMode === 'outside') val -= 2 * t;
    v[p.key] = val;
  }
  const warn = [], ann = [];
  let res;
  try { res = tpl.gen(v, t, warn, ann); }
  catch (e) { res = { parts: [], info: [] }; warn.push('Could not draw this combination: ' + e.message); }
  v.mirror = !!state.mirror || state.values.mirror === 'right';
  if (v.mirror && res.parts.length) {
    const b0 = partsBounds(res.parts), c = 2 * b0.x + b0.w, mp = a => a.map(p => p.mirrorX(c));
    res.parts = res.parts.map(P => ({ name: P.name, outline: P.outline.mirrorX(c), inner: mp(P.inner), cut: mp(P.cut), score: mp(P.score), perf: mp(P.perf), glue: mp(P.glue) }));
    for (const a of ann) {
      if (a.t === 'd' || a.t === 'g') { a.x1 = c - a.x1; a.x2 = c - a.x2; } else a.x = c - a.x;
      if (a.t === 'g' && a.axis === 'y') { a.at = c - a.at; a.off = -a.off; }
    }
  }
  const bounds = res.parts.length ? partsBounds(res.parts) : { x: 0, y: 0, w: 100, h: 100 };
  for (const P of res.parts) if (P.outline && /NaN|Infinity/.test(P.outline.svg())) warn.push('Some values are out of range.');
  const warns = warn.map(w => typeof w === 'string' ? { msg: w, keys: [] } : w);
  return { tpl, t, v, autoVals, parts: res.parts, info: res.info, warn: warns, bounds, ann };
}

// ---- 3D folding: which templates can be shown in 3D, their fold order and any angles that are not 90° ----
// The rules get one fold at a time (h): h.child / h.parent panels, h.depth, h.leaf (nothing hangs off it),
// h.glue (carries a glue area), h.vertical / h.horizontal crease, h.perpToParent, h.below (lower half of the net),
// h.parentIsRoot, h.info(i) for any other panel. stage() returns the step number (lower folds first);
// angle() returns degrees or undefined for 90°. Small flaps that end up against another panel are
// automatically tilted a board-thickness further so they sit on the inside.
const isDiagonal = h => Math.abs(h.axis.u[0]) > 0.05 && Math.abs(h.axis.u[1]) > 0.05;
// Tuck-end cartons and the sleeve: glue flap in first, then the body tube, then each end:
// small flaps (dust flaps, snap-lock side flaps) → bigger flaps → tuck pre-bent → lid closes. Bottom end before top end.
// a crease of the body tube: vertical, and the panel lies in the same row as the base panel
const rootPanel = net => net.panels.find(p => !p.axis) || net.panels[0];
const inBodyRow = (h, net) => { const r = rootPanel(net), ys = r.pts.map(q => q.y), lo = Math.min(...ys) - 0.5, hi = Math.max(...ys) + 0.5; return h.vertical && h.child.c.y > lo && h.child.c.y < hi; };
const onBody = h => h.parentIsRoot || (h.parent.axis && Math.abs(h.parent.axis.u[0]) < 0.05);
// size rank of a flap among the flaps on the same end of the body (0 = smallest); returns [rank, number of ranks]
const endFlapRank = (h, net) => {
  const flaps = net.panels.map((p, i) => p.axis && i !== h.g ? h.info(i) : null).filter(o => o && !inBodyRow(o, net) && o.leaf && o.below === h.below && onBody(o));
  const sizes = [...new Set(flaps.map(o => Math.round(o.child.A / 50)).concat(Math.round(h.child.A / 50)))].sort((x, y) => x - y);
  return [sizes.indexOf(Math.round(h.child.A / 50)), sizes.length];
};
const cartonStage = (h, net) => {
  if (inBodyRow(h, net) && h.glue) return 0;                       // side-seam glue flap
  if (inBodyRow(h, net)) return 1;                                  // body panels form the tube
  const end = h.below ? 2 : 12;                                     // bottom end first, then the top end
  if (onBody(h) && h.leaf) return end + 0.4 * endFlapRank(h, net)[0];   // flaps on the body: smaller ones first (dust flaps, then snap-lock flaps)
  if (onBody(h)) return end + 2;                                    // lid / closing panel carrying the tuck flap
  return end + 1.5;                                                 // tuck flap: bent in just before the lid closes
};
// flaps folded earlier sit further inside, under the ones folded after them
const cartonLayer = (h, net) => { if (inBodyRow(h, net) || !h.leaf || !onBody(h)) return 0; const [r, n] = endFlapRank(h, net); return n - 1 - r; };
// Trays: corner flaps / ears in first, then the walls that carry them, then the other walls, then fold-over walls
const trayStage = h => {
  if (h.parentIsRoot) return h.kids.some(k => Math.abs(k.axis.u[0] * h.axis.u[0] + k.axis.u[1] * h.axis.u[1]) < 0.7) ? 1 : 2;
  if (h.perpToParent) return 0;                                     // corner glue flaps / ears
  return 3;                                                         // fold-over strip and inner wall
};
// Mailer: ears in, front + back walls up, side walls, fold-over walls over the ears, then the lid:
// its side flaps bend in, the tuck flap bends, and the lid closes
// the base is the panel with the locking slots in it (the lid is about the same size, so size alone can't tell)
const slottedRoot = net => net.panels.reduce((a, b) => ((b.holes || []).length > (a.holes || []).length || ((b.holes || []).length === (a.holes || []).length && b.A > a.A)) ? b : a).idx;
const isLidPanel = o => o && o.depth === 2 && !o.perpToParent && o.kids.length > 0 && o.child.A > 0.5 * o.parent.A;
const mailerStage = (h, net) => {
  if (h.parentIsRoot) return h.kids.some(k => Math.abs(k.axis.u[0] * h.axis.u[0] + k.axis.u[1] * h.axis.u[1]) < 0.7) ? 1 : 2;
  if (isLidPanel(h)) return 6;
  const par = h.parentIsRoot ? null : h.info(net.panels.indexOf(h.parent));
  if (isLidPanel(par)) return h.perpToParent ? 4 : 5;
  if (h.depth === 2 && h.perpToParent) return 0;                    // ears
  return 3;                                                         // fold-over strips and inner walls
};
// polygon tubes: neighbouring wall panels meet at the polygon's outside angle (360° / sides)
const polyTubeAngle = (h, net, v) => inBodyRow(h, net) ? 360 / Math.round(v.n) : undefined;
// polygon trays (coffin, polygonal tray): a corner flap turns by the outside angle of the corner it sits on
const polyFlapAngle = (h, net) => {
  if (h.parentIsRoot || !h.perpToParent) return undefined;
  const base = net.panels.find(p => !p.axis) || net.panels[0];
  const ps = base.pts.filter((q, i, a) => { const p0 = a[(i - 1 + a.length) % a.length], p1 = a[(i + 1) % a.length]; return Math.abs((q.x - p0.x) * (p1.y - q.y) - (q.y - p0.y) * (p1.x - q.x)) > 1e-3; });
  const { p, u } = h.axis; let best = null, bd = Infinity;
  ps.forEach((q, i) => { const d = Math.abs((q.x - p.x) * u[1] - (q.y - p.y) * u[0]) + 0.01 * Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = i; } });
  const q = ps[best], a = ps[(best - 1 + ps.length) % ps.length], c = ps[(best + 1) % ps.length];
  const ang = Math.acos(clamp(((a.x - q.x) * (c.x - q.x) + (a.y - q.y) * (c.y - q.y)) / (Math.hypot(a.x - q.x, a.y - q.y) * Math.hypot(c.x - q.x, c.y - q.y)), -1, 1)) / D2R;
  return 180 - ang;
};
// cartons and sleeves stand on the biggest body panel that is not the one carrying the glue flap
const cartonRoot = net => {
  const glueSide = new Set(net.hinges.filter(h => net.panels[h.f1].glue || net.panels[h.f2].glue).flatMap(h => [h.f1, h.f2]));
  return net.panels.filter(p => !p.glue && !glueSide.has(p.idx)).reduce((a, b) => (!a || b.A > a.A ? b : a), null)?.idx;
};
// ---- flat folds (envelopes, cards): flaps close flat (180°) in order; each later flap lies on top ----
const FLAT = 180;
const sideOf = h => h.vertical ? (h.child.c.x < h.parent.c.x ? 'left' : 'right') : (h.child.c.y > h.parent.c.y ? 'bottom' : 'top');
// four-flap style envelopes: (box walls up), side flaps, bottom flap, top flap last
const envBoxDepth = v => (v.depth || 0) > 0;
const env4Stage = (h, net, v) => {
  if (envBoxDepth(v) && h.parentIsRoot) return 0;                  // box walls
  return ({ left: 1, right: 1, bottom: 2, top: 3 })[sideOf(h.parentIsRoot || !envBoxDepth(v) ? h : h.info(net.panels.indexOf(h.parent)))];
};
const env4Angle = (h, net, v) => envBoxDepth(v) ? 90 : FLAT;
const env4Layer = (h, net, v) => envBoxDepth(v) && !h.parentIsRoot ? 3 - env4Stage(h, net, v) : 0;
// side-seam style (side-seam envelope, pocket sleeve): glue flap, bottom flap, back panel over them, closing flap last
const seamStage = h => h.glue && h.vertical ? 0 : h.glue ? 1 : h.vertical ? 2 : 3;
// flapless: side flaps, then the back folds up over them (box version: walls first)
const flaplessStage = (h, net, v) => envBoxDepth(v) && h.parentIsRoot ? 0 : h.glue ? 1 : 2;
// trifold: pocket glue flaps, pocket, inner panel, closing flap last
const trifoldStage = h => h.parentIsRoot ? (sideOf(h) === 'left' ? 10 : 0) : -h.depth;
// polygon envelope: triangles one after another around the middle
const polyEnvStage = (h, net) => { const r = net.panels.find(p => !p.axis) || net.panels[0]; return Math.atan2(h.child.c.y - r.c.y, h.child.c.x - r.c.x); };
// cards: inner / left panels first, outer / right ones after
const leftFirst = h => h.child.c.x + h.child.c.y * 1e-3;
const rightFirst = h => -h.child.c.x;
// snap-lock: the bottom flaps push in past flat, then come back and lock; auto bottom: the flaps swing past while
// the glued diagonal half-folds and opens again, so the bottom wiggles itself into place
const snapOvershoot = (h, net) => h.below && !inBodyRow(h, net) && onBody(h) ? 35 : 0;
const autoOvershoot = (h, net) => h.below && !inBodyRow(h, net) && onBody(h) && !h.leaf ? 25 : 0;
const autoBump = h => isDiagonal(h) && h.below ? 70 : 0;
// double-wall box: the floor tabs at the end of the inner walls turn inwards onto the floor
const dwAngle = h => h.depth >= 4 && !h.perpToParent ? -90 : undefined;
// polygon box with lid: stands on its polygon (bottom of the base, top of the lid); the tuck flaps on the polygon
// stand up first, the glue flap bends, then the side panels rise and close the tube around them
const polyRoot = net => net.panels.reduce((a, b) => { const n = p => net.hinges.filter(h => h.f1 === p.idx || h.f2 === p.idx).length; return n(b) > n(a) || (n(b) === n(a) && b.A > a.A) ? b : a; }).idx;
const polyBoxStage = h => h.parentIsRoot ? (h.leaf ? 0 : 1) : h.glue ? 0.5 : 1;
const polyBoxAngle = (h, net, v) => h.parentIsRoot ? 90 : 360 / Math.round(v.n);
// ---- factory-glued sleeves (snap-lock, auto bottom): the glue flap folds, the sheet folds in half into the flat
// glued sleeve, the sleeve pops open (through a parallelogram) and only then does the bottom close ----
const bodyOrder = net => { const r = rootPanel(net), ys = r.pts.map(q => q.y), lo = Math.min(...ys) - 0.5, hi = Math.max(...ys) + 0.5;
  return net.panels.filter(p => !p.glue && p.c.y > lo && p.c.y < hi).sort((a, b) => a.c.x - b.c.x); };
// which tube corner a crease is (1 … n); corners alternate between closing flat (A) and opening flat (B) in the sleeve
const sleeveCorner = (h, net) => { if (!inBodyRow(h, net)) return 0; const o = bodyOrder(net); if (h.glue) return o.length;
  const i = o.indexOf(h.child), j = o.indexOf(h.parent); return i < 0 || j < 0 ? 0 : Math.min(i, j) + 1; };
const tubeKeys = (h, net, fin, open, hold, square) => {
  const c = sleeveCorner(h, net); if (!c) return null;
  if (c % 2 === 0) return [[h.glue ? 0.04 : 0.16, 0], [h.glue ? 0.14 : 0.34, 178], [0.42, 178], [hold, 180 - open], [square, 180 - open], [square + 0.16, fin]];
  return [[0.42, 0], [hold, open], [square, open], [square + 0.16, fin]];
};
const bottomFlap = (h, net) => h.below && onBody(h) && !inBodyRow(h, net);
const isDust = (h, net) => bottomFlap(h, net) && h.parent.A < Math.max(...bodyOrder(net).map(p => p.A)) * 0.75;
const snapTrack = (h, net, v, fin) => {
  const tb = tubeKeys(h, net, fin, 90, 0.6, 0.6); if (tb) return tb.filter((k, i, a) => i === 0 || k[0] > a[i - 1][0]);
  if (!bottomFlap(h, net)) return null;
  if (isDust(h, net)) return [[0.62, 0], [0.72, fin]];
  if (h.parentIsRoot) return [[0.68, 0], [0.78, 90], [0.84, 90], [0.9, 118], [0.97, fin]];      // first major flap, then pushed in with the lock
  return [[0.74, 0], [0.86, 122], [0.9, 122], [0.97, fin]];                                      // locking flap: snaps past flat, then settles
};
const autoTrack = (h, net, v, fin) => {
  const tb = tubeKeys(h, net, fin, 60, 0.58, 0.76); if (tb) return tb;
  if (isDiagonal(h) && h.below) return [[0.02, 0], [0.12, 160], [0.76, 160], [0.92, fin]];   // glue triangles fold in first, open as the bottom locks
  if (!bottomFlap(h, net)) return null;
  if (isDust(h, net)) return [[0.58, 0], [0.68, fin]];
  return [[0.64, 0], [0.74, 65], [0.78, 65], [0.92, fin]];                                       // major flaps half in while the tube is a parallelogram
};
// ---- paper bags ----
const xr = p => { const xs = p.pts.map(q => q.x); return [Math.min(...xs), Math.max(...xs)]; };
const yr = p => { const ys = p.pts.map(q => q.y); return [Math.min(...ys), Math.max(...ys)]; };
// the bag tube: panels crossing the root's height band, left to right; a crease between two narrow panels is a gusset centre
const bagTube = net => { if (net._bag) return net._bag;
  const r = net.panels[net._root != null ? net._root : 0], [rt, rb] = yr(r), mid = (rt + rb) / 2;
  const row = net.panels.filter(p => { const [a, b] = yr(p); return a < mid && b > mid; }).sort((a, b) => a.c.x - b.c.x);
  const wmax = Math.max(...row.map(p => xr(p)[1] - xr(p)[0])), narrow = p => xr(p)[1] - xr(p)[0] < wmax * 0.75;
  const centres = [];
  for (let i = 0; i + 1 < row.length; i++) if (!row[i].glue && narrow(row[i]) && narrow(row[i + 1])) centres.push(xr(row[i])[1]);
  const gw = Math.min(...row.filter(p => !p.glue && narrow(p)).map(p => xr(p)[1] - xr(p)[0]));
  const gtop = Math.min(...row.filter(p => !p.glue && narrow(p)).map(p => yr(p)[0]));   // gussets carry no handles or scallops
  return net._bag = { top: Number.isFinite(gtop) ? gtop : rt, bot: Math.max(...row.map(p => yr(p)[1])), centre: x => centres.some(c => Math.abs(c - x) < 0.5), narrow, wmax, gw }; };
const bagRoot = net => { const i = cartonRoot(net); net._root = i; return i; };
const diagonalH = h => !h.vertical && !h.horizontal;
const bagLayer = (t, k) => Math.atan(1.5 * t * k / 40) / D2R;
const bagAngle = (h, net, v) => {
  const B = bagTube(net), y = h.child.c.y, x = h.axis.p.x, t = 0.2;
  if (y < B.top) return h.horizontal ? 180 : B.centre(x) ? 0 : -90;                   // turned-over top strip follows the walls, mirrored
  if (y < B.bot) return h.vertical ? (B.centre(x) ? 0 : 90) : 0;                  // wall corners; gusset centres and flat-pack creases stay open
  if (diagonalH(h) || h.vertical) return 180;                                         // block-bottom corner triangles and the gusset pieces they carry
  if (B.narrow(h.parent)) return 90 + bagLayer(t, 2);                                // gusset bottoms, innermost
  return h.glue || h.child.c.x < xr(net.panels[net._root])[0] ? 90 : 90 + bagLayer(t, 1);   // front flap (with glue) closes last, outside
};
const inBottom = (h, net) => h.child.c.y > bagTube(net).bot;
// the block bottom: corner triangles hang from the gusset bottoms and are re-attached to the flaps every frame
const bagSkip = (h, net) => { const B = bagTube(net), P = net.panels, f = P[h.f1], g = P[h.f2];
  if (f.c.y <= B.bot || g.c.y <= B.bot) return false;
  const dx = Math.abs(h.b.x - h.a.x), dy = Math.abs(h.b.y - h.a.y);
  return (dx > 0.5 && dy > 0.5) || (dx < 0.5 && B.centre(h.a.x)); };
const bagClose = (h, net) => inBottom(h, net) && h.vertical;
const bagStage = (h, net) => { const B = bagTube(net), y = h.child.c.y, x = h.axis.p.x;
  const mid = (B.top + B.bot) / 2, glueX = (net.panels.find(p => p.glue && yr(p)[0] < mid && yr(p)[1] > mid) || { pts: [{ x: -1e9, y: 0 }] });
  const seam = Math.abs(xr(glueX)[1] - x) < 0.5;
  if (y < B.top) return h.horizontal ? 0 : seam ? 1 : 2;              // the strip folds down in one piece, then follows the walls
  if (y < B.bot) return h.glue ? 1 : 2;
  return 3; };                                                        // the block bottom closes as one movement
// paper bags aren't boxes: once folded, the gussets cave in towards the top and the front and back lean together
const bagDeform = (net, kk) => { const B = bagTube(net), r = net.panels[net._root], [x0, x1] = xr(r), H = B.bot - B.top;
  const gw = B.gw;
  const zc = gw, k = kk || 0.42, P = 1.6;
  const f = (X, Y, Z, a) => { const h = clamp((B.bot - Y) / H, 0, 1), f = Math.pow(h, P), u = (Z - zc) / zc, s = zc * (1 - a * k * f);
    const din = Math.sqrt(Math.max(0, zc * zc - s * s)) * (1 - Math.min(1, Math.abs(u)));
    const w0 = Math.max(0, 1 - Math.abs(X - x0) / 3), w1 = Math.max(0, 1 - Math.abs(X - x1) / 3);
    return [X + din * (w0 - w1), Y, zc + u * s]; };
  f.info = { zc, k, P, H, top: B.top, bot: B.bot }; return f; };
// gift bag: same tube and bottom logic; the top flap closes over the opening like a lid, last
const giftAngle = (h, net, v) => h.child.c.y < bagTube(net).top && h.horizontal ? 90 : bagAngle(h, net, v);
const giftStage = (h, net) => h.child.c.y < bagTube(net).top && h.horizontal ? 7 : bagStage(h, net);
// tent bag: stands on its base; front and back lean in until their top edges meet, the side wings fold into the
// side faces and the fan triangles tuck inside (their angles are designed to take up exactly that lean)
const tentAngle = (h, net) => {
  const base = net.panels[net._root], D = yr(base)[1] - yr(base)[0];
  if (h.horizontal && h.parentIsRoot) { const Hc = yr(h.child)[1] - yr(h.child)[0]; return 90 + Math.asin(Math.min(1, D / 2 / Hc)) / D2R; }
  if (h.vertical) return h.parentIsRoot ? 90 : 180;      // base wings form the sides; front/back wings lie flat inside their walls, holes lined up
  return 90; };            // fan triangles: solved by 'close'
const tentStage = h => h.horizontal && h.parentIsRoot ? 1 : h.vertical ? (h.parentIsRoot ? 1 : 0) : 1;   // wall wings fold flat first, then everything rises together
const tentRoot = net => { const n = p => net.hinges.filter(h => h.f1 === p.idx || h.f2 === p.idx).length;
  const i = net.panels.reduce((a, b) => n(b) > n(a) || (n(b) === n(a) && b.A > a.A) ? b : a).idx; net._root = i; return i; };
const BAG3D = { upright: true, root: bagRoot, angle: bagAngle, stage: bagStage, skip: bagSkip, close: bagClose, relax: inBottom, settle: 0.15, deform: bagDeform };
const FOLD3D = {
  rte: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer }, rte_sw: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer }, ste: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer },
  ste_back: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer }, snap: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer, track: snapTrack },
  auto: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer, track: autoTrack, angle: h => isDiagonal(h) ? 0 : undefined },   // the glued diagonal crease lies flat in the erected box
  sleeve: { upright: true, root: cartonRoot, stage: h => h.glue ? 0 : 1 },
  rsc: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer },
  mailer: { root: slottedRoot, stage: mailerStage },
  lid_tray: { parts: { Base: { stage: trayStage }, Lid: { stage: trayStage, lid: { flip: true } } } },
  lid_tube: { parts: { Base: { upright: true, root: cartonRoot, stage: cartonStage, layer: cartonLayer }, Lid: { stage: trayStage, lid: { flip: true } } } },
  lid_dw: { parts: { Base: { stage: trayStage, angle: dwAngle }, Lid: { stage: trayStage, angle: dwAngle, lid: { flip: true } } } },
  bag_gift: { upright: true, root: bagRoot, angle: giftAngle, stage: giftStage, skip: bagSkip, close: bagClose, relax: inBottom, settle: 0.15,
    deform: net => { const f = bagDeform(net, 1), B = bagTube(net), I = f.info; f.rigid = new Set(net.panels.filter(p => p.axis && p.c.y < B.top).map(p => p.idx));
      // the stiff flap swings on from lying across the top to lying down the back wall, following the shut top edge
      f.rigidMat = (i, A, a) => { const q = net.panels[i].axis.p, hp = [A[0] * q.x + A[1] * q.y + A[3], A[4] * q.x + A[5] * q.y + A[7], A[8] * q.x + A[9] * q.y + A[11]];
        const np = f(hp[0], hp[1], hp[2], a), m = I.zc * I.k * I.P / I.H, th = a * (Math.PI / 2 - Math.atan(m)), c = Math.cos(th), s = Math.sin(th);
        const R = [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0], mulM = (X, Y) => [0, 1, 2].flatMap(r => [0, 1, 2, 3].map(k => X[r * 4] * Y[k] + X[r * 4 + 1] * Y[4 + k] + X[r * 4 + 2] * Y[8 + k] + (k === 3 ? X[r * 4 + 3] : 0)));
        const toO = [1, 0, 0, -hp[0], 0, 1, 0, -hp[1], 0, 0, 1, -hp[2]], back = [1, 0, 0, np[0], 0, 1, 0, np[1], 0, 0, 1, np[2] - 0.5 * a];
        return mulM(back, mulM(R, mulM(toO, A))); };
      return f; } },
  bag_tent: { root: tentRoot, angle: tentAngle, stage: tentStage, close: h => !h.vertical && !h.horizontal, relax: h => !(h.horizontal && h.parentIsRoot) },
  bag: BAG3D, bag_slit: BAG3D, bag_die: BAG3D, bag_loop: BAG3D, bag_flat: BAG3D, bag_scal: BAG3D,
  lid_poly: { parts: { Base: { root: polyRoot, stage: polyBoxStage, angle: polyBoxAngle, layer: () => 0 },
                       Lid: { root: polyRoot, stage: polyBoxStage, angle: polyBoxAngle, layer: () => 0, lid: { flip: true, match: true } } } },
  lid_coffin: { parts: { Base: { stage: trayStage, angle: polyFlapAngle }, Lid: { stage: trayStage, angle: polyFlapAngle, lid: { flip: true } } } },
  polytray: { stage: trayStage, angle: polyFlapAngle },
  env4: { parts: { Envelope: { stage: env4Stage, angle: env4Angle, layer: env4Layer }, Liner: { angle: () => 0 } } },
  env_petal: { stage: env4Stage, angle: env4Angle, layer: env4Layer },
  env_poly: { stage: polyEnvStage, angle: () => FLAT },
  env_seam: { stage: seamStage, angle: () => FLAT },
  env_sleeve: { stage: seamStage, angle: () => FLAT },
  env_flapless: { stage: flaplessStage, angle: (h, net, v) => envBoxDepth(v) ? 90 : FLAT },
  env_trifold: { stage: trifoldStage, angle: () => FLAT },
  tag_hang: {}, tag_door: {}, card_shape: {},
  tag_fold: { angle: () => FLAT },
  tag_neck: { stage: leftFirst, angle: () => FLAT },
  card_ticket: { stage: leftFirst, angle: () => FLAT },
  card_invite: { stage: (h, net, v) => v.layout === 'trifold' ? rightFirst(h) : leftFirst(h), angle: () => FLAT },
  tray: { stage: trayStage }, foldtray: { root: slottedRoot, stage: trayStage },
  nest_tray: { stage: trayStage, angle: (h, net, v) => {             // walls lean out; corner flaps follow the leaning wall
    const a = clamp(v.ang, 0, 40) * D2R;
    return h.depth === 1 ? 90 - v.ang : Math.acos(Math.sin(a) ** 2) / D2R;
  } },
};
