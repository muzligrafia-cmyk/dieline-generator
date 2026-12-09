// Runs every template through its generator in Node and checks the output.
// Usage:  node tests/run-tests.js          (add --pdf to also write PDFs to tests/out/)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const order = ['geometry', 'boxes', 'envelopes', 'cards-tags', 'geometric-shapes', 'paper-bags', 'lids-pillows-trays', 'templates', 'export', 'fold3d'];
const src = order.map(n => fs.readFileSync(path.join(root, 'js', n + '.js'), 'utf8')).join('\n');
const writePDF = process.argv.includes('--pdf');
eval(src + `
const col = { c: JSON.parse(JSON.stringify(HOUSE)), pinkRule: true, lw: 0.3, margin: 10 };
const cases = [];
for (const t of TPL) cases.push([t.id, {}]);              // every template at its defaults
for (const list of [[['bag',{}],['bag',{upper:'full'}],['bag_slit',{}],['bag',{bottom:'taper'}],['bag_die',{}],['bag_die',{top:60}],['bag_loop',{}],['bag_flat',{stripsOn:true}],['bag_scal',{}],['bag_slit',{bottom:'taper',upper:'front'}],['bag_gift',{}],['bag_gift',{flapShape:'round'}],['bag_gift',{flapShape:'handle'}],['bag_tent',{}]], [['lid_tray',{}],['lid_tray',{corner:'tapered'}],['lid_tray',{corner:'none'}],['lid_tube',{}],['lid_tube',{holesOn:true}],['lid_dw',{}],['lid_poly',{}],['lid_poly',{n:6}],['lid_coffin',{}],['lid_coffin',{walls:'double'}],['prism',{}],['prism',{n:3}],['pyramid',{}],['pyramid',{n:4}],['polytray',{}],['polytray',{n:5}],['pillow',{}],['pillow',{thumbOn:true,winOn:true}],['pillow',{asym:25}],['pillow',{tabs:'both'}],['pillow',{tabs:'side'}],['pillow',{tabs:'side',slotShape:'keyhole'}],['pillow',{ovalOn:true}],['pillow_poly',{}],['pillow_sq',{}],['nest_tray',{}],['tray',{}],['sleeve',{}]], [['prism',{}],['prism',{n:8}],['prism',{n:10}],['prism',{n:12}],['prism',{n:3}],['prism',{n:5}],['lid_poly',{n:8}],['lid_dw',{}],['foldtray',{}],['foldtray',{dbl:'single'}],['mailer',{}]], (()=>{const cases=[];
for(const s of ['euro','portrait','openend','wallet','square']) cases.push(['env4',{style:s}]);
cases.push(['env4',{linerOn:true}],['env4',{style:'square',depth:20}],['env4',{style:'portrait',depth:15}]);
cases.push(['env_petal',{}],['env_petal',{depth:20,lockOn:true}],['env_poly',{}],['env_poly',{n:5}]);
for(const f of ['dome','rounded','oval']) cases.push(['env_seam',{flap:f,open:f==='dome'?'semi':f==='rounded'?'wide':'arc',slitOn:f==='oval'}]);
cases.push(['env_flapless',{}],['env_flapless',{depth:15}]);
for(const f of ['point','round','arc','long']) cases.push(['env_trifold',{flap:f}],['env_trifold',{flap:f,pocketOn:true}]);
for(const o of ['semi','v','arc','wave','diag','corner','cusp','steps','curvev']) cases.push(['env_sleeve',{open:o}]);
return cases;})(), (()=>{const cases=[];
for(const [tp,bt] of [["square","square"],["round","round"],["round","square"],["square","round"],["leaf","leaf"],["chamfer","square"],["chamfer","chamfer"],["point","point"],["point","notch"],["inverted","inverted"]]) cases.push(["tag_hang",{top:tp,bottom:bt}]);
cases.push(["tag_hang",{outline:"circle"}],["tag_hang",{outline:"diamond"}],["tag_hang",{top:"chamfer",hole:"slot",r:5}],["tag_hang",{hole:"euro",r:5}],["tag_hang",{hole:"cross",r:5}]);
cases.push(["tag_fold",{}],["tag_fold",{fold:"side"}],["tag_neck",{}],["tag_neck",{top:"square"}],["tag_neck",{folds:"two"}],["tag_neck",{slits:8}]);
cases.push(["tag_door",{bottom:"round"}],["tag_door",{}],["tag_door",{hook:true}]);
for(const s of ["rect","circle","oval","arch","darch","scallop","wavy","wavyoval","vintage"]) cases.push(["card_shape",{shape:s}]);
cases.push(["card_ticket",{}],["card_ticket",{joint:"round"}],["card_ticket",{joint:"notch"}],["card_ticket",{flap:12}],["card_ticket",{flap:12,joint:"round"}],["card_ticket",{flap:12,joint:"notch",stubLine:"perf"}]);
cases.push(["card_invite",{layout:"bifold"}],["card_invite",{layout:"trifold"}],["card_invite",{}],["card_invite",{top:"arch"}],["card_invite",{top:"arch",doorTop:"down"}],["card_invite",{edge:"wave"}],["card_invite",{edge:"bracket"}]);
return cases;})(), (()=>{const cases=[];
for(const n of [3,4,5,6,8]) cases.push(["geo_prism",{n}]);
cases.push(["geo_prism",{base:"rect"}],["geo_prism",{base:"rect",net:"cross"}],["geo_prism",{base:"rhombus"}],["geo_prism",{base:"trapezoid"}],["geo_prism",{base:"star",n:5,s:30,H:20}],["geo_prism",{base:"rect",leanX:20}],["geo_prism",{base:"rect",leanX:20,leanY:15}]);
for(const n of [3,4,5,6]) cases.push(["geo_pyramid",{n}]); cases.push(["geo_pyramid",{topR:40}]);
for(const s of ["diamond","brilliant","crystal","bipyramid"]) cases.push(["geo_gem",{style:s}]);
cases.push(["geo_star",{}]); for(const k of ["tetra","cube","octa","icosa","dodeca"]) cases.push(["geo_platonic",{kind:k}]);
cases.push(["geo_geodesic",{freq:1}],["geo_geodesic",{}],["geo_geodesic",{freq:3}]);
cases.push(["geo_round",{}],["geo_round",{caps:true}],["geo_round",{kind:"cone"}],["geo_round",{kind:"frustum"}],["geo_round",{kind:"cone",caps:true}]);
cases.push(["geo_sphere",{}],["geo_sphere",{kind:"hemi",gores:8}]);
return cases;})()]) cases.push(...list);         // plus option combinations
let bad = 0, n = 0;
if (writePDF) fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
for (const [id, vals] of cases) {
  const t = TPLMAP[id]; if (!t) { console.log('MISSING TEMPLATE', id); bad++; continue; }
  let r;
  try { r = build({ tplId: id, t: t.t, dimsMode: 'inside', values: vals }); }
  catch (e) { console.log('CRASH', id, JSON.stringify(vals), e.message); bad++; continue; }
  const broken = r.parts.some(P => /NaN|Infinity/.test([P.outline, ...P.inner, ...P.cut, ...P.score, ...P.glue].map(p => p.svg()).join()))
    || r.ann.some(a => [a.x, a.y, a.x1, a.y1, a.x2, a.y2, a.at].some(x => x !== undefined && !isFinite(x)));
  if (broken) { console.log('BROKEN GEOMETRY', id, JSON.stringify(vals)); bad++; }
  if (writePDF) fs.writeFileSync(path.join(__dirname, 'out', String(n).padStart(3, '0') + '_' + id + '.pdf'), makePDF(r, col, id));
  n++;
}
// 3D: every template with a fold model must split into panels that all hang together and fold to a finite shape
let n3 = 0;
for (const id of Object.keys(FOLD3D)) {
  const t = TPLMAP[id], r = build({ tplId: id, t: t.t, dimsMode: 'inside', values: {} });
  for (const m of Fold3D.model(r, FOLD3D[id])) {
    n3++;
    const M = Fold3D.pose(m.net, m.T, 1, m.angleOf);
    const lost = m.T.reachable < m.T.total, nan = M.some((A, i) => A && m.net.panels[i].pts.some(q => Fold3D.apply(A, [q.x, q.y, 0]).some(v => !isFinite(v))));
    if (lost || nan || m.net.panels.length < 2) { console.log('3D PROBLEM', id, m.P.name, lost ? 'loose panels' : '', nan ? 'NaN' : '', 'panels ' + m.net.panels.length); bad++; }
  }
}
console.log(TPL.length + ' templates, ' + n + ' cases run, ' + n3 + ' 3D models checked, ' + bad + ' problems');
process.exitCode = bad ? 1 : 0;
`);
