// ============================================================
//  3D VIEWER — folds the current dieline in 3D (three.js, bundled offline in js/vendor)
//  Assembly: a slider / play button runs every crease from flat (0 %) to folded (100 %),
//  inner panels first. Drag to orbit, scroll to zoom, right-drag to pan.
// ============================================================
const Viewer3D = (() => {
  const BOARDS = { white: ['White board', '#f2efe8'], kraft: ['Kraft', '#c79a63'], grey: ['Grey board', '#a9adab'], black: ['Black board', '#2b2b2b'] };
  let el = null, renderer, scene, camera, controls, root, ground, active = false, model = null, meshes = [], progress = 1, playing = false, playT0 = 0, playFrom = 0;
  let board = 'white', lastKey = '', needFit = true, raf = 0, res3d = null;
  // flat-lying (trays): x → x, fold side (z) → up, y → −z.  Upright (cartons): net top → up, printed side → towards the camera
  const NET_TO_WORLD = up => up ? new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1)
                                : new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
  const FOLD_END = 0.75;   // with a lid: folding takes the first 75 %, putting the lid on the last 25 %
  function ui() {
    el = document.createElement('div'); el.id = 'view3d';
    el.innerHTML = `<div class="v3bar">
        <button class="v3play" title="Play the assembly">▶ Fold</button>
        <input class="v3slider" type="range" min="0" max="100" step="1" value="100" title="Fold progress">
        <span class="v3pct">100 %</span>
        <button class="v3flat" title="Show flat">Flat</button><button class="v3done" title="Show folded">Folded</button>
        <select class="v3board" title="Board colour">${Object.entries(BOARDS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select>
        <button class="v3fit" title="Reset the camera">Reset view</button>
      </div><div class="v3msg"></div>`;
    document.querySelector('main').appendChild(el);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.prepend(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, 1, 20000);
    controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.12;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a9a, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(400, 900, 600); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun); scene.userData.sun = sun;
    ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.18 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    root = new THREE.Group(); scene.add(root);
    const $ = s => el.querySelector(s);
    $('.v3slider').oninput = e => { playing = false; setProgress(+e.target.value / 100); };
    $('.v3play').onclick = () => { if (playing) { playing = false; syncUI(); return; } playFrom = progress >= 0.999 ? 0 : progress; playT0 = performance.now(); playing = true; syncUI(); };
    $('.v3flat').onclick = () => { playing = false; setProgress(0); };
    $('.v3done').onclick = () => { playing = false; setProgress(1); };
    $('.v3fit').onclick = () => fitCamera();
    $('.v3board').onchange = e => { board = e.target.value; try { localStorage.setItem('dlg.board', board); } catch (er) {} recolour(); };
    try { board = localStorage.getItem('dlg.board') || 'white'; } catch (er) {}
    $('.v3board').value = board;
    new ResizeObserver(resize).observe(el);
  }
  function resize() { if (!el) return; const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function syncUI() {
    const $ = s => el.querySelector(s);
    $('.v3slider').value = Math.round(progress * 100); $('.v3pct').textContent = Math.round(progress * 100) + ' %';
    $('.v3play').textContent = playing ? '❚❚ Pause' : '▶ Fold';
  }
  function clear() { if (!root) return; root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); while (root.children.length) root.remove(root.children[0]); meshes = []; }
  function mats() {
    const c = new THREE.Color(BOARDS[board][1]), edge = c.clone().multiplyScalar(board === 'black' ? 2.2 : 0.55);
    return { face: new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
             line: new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: 0.6 }) };
  }
  function recolour() { const m = mats(); for (const x of meshes) x.group.traverse(o => { if (o.isMesh) o.material = m.face; else if (o.isLineSegments) o.material = m.line; }); }

  function rebuild(res, rules) {
    clear(); model = Fold3D.model(res, rules || {});
    const t = Math.max(0.15, +res.t || 0.3), m = mats();
    for (const part of model) {
      part.group = new THREE.Group(); part.group.matrixAutoUpdate = false; root.add(part.group);
      part.net.panels.forEach((pn, i) => {
        // panels that bend (bags settling) need extra points along their edges so the bend looks smooth
        const dense = pts => { if (!part.deform) return pts; const o = [];
          pts.forEach((a, k) => { const b = pts[(k + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5)); for (let j = 0; j < n; j++) o.push({ x: a.x + (b.x - a.x) * j / n, y: a.y + (b.y - a.y) * j / n }); });
          return o; };
        const sh = new THREE.Shape(dense(pn.pts).map(p => new THREE.Vector2(p.x, p.y)));
        for (const hole of pn.holes || []) sh.holes.push(new THREE.Path(dense(hole).map(p => new THREE.Vector2(p.x, p.y))));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 1 });
        geo.translate(0, 0, -t / 2);
        const mesh = new THREE.Mesh(geo, m.face); mesh.castShadow = true; mesh.receiveShadow = true;
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), m.line);
        const g = new THREE.Group(); g.add(mesh, lines); g.matrixAutoUpdate = false;
        const rec = { group: g, part, i };
        if (part.deform) { mesh.frustumCulled = lines.frustumCulled = false; rec.mesh = mesh; rec.lines = lines;
          rec.orig = Float32Array.from(geo.attributes.position.array); rec.lorig = Float32Array.from(lines.geometry.attributes.position.array); }
        part.group.add(g); meshes.push(rec);
      });
    }
    root.matrixAutoUpdate = false; root.matrix.identity();
    // lay the parts out side by side on the ground (base in the middle, lids to its right), far enough apart
    // that neither the flat sheets nor the folded parts overlap
    const boxOf = (part, p) => { part.bend = bendAt(part, p); part.M = Fold3D.pose(part.net, part.T, p, part.angleOf); applyPanels(part); part.group.matrix.copy(NET_TO_WORLD(part.upright)); part.group.updateMatrixWorld(true); return new THREE.Box3().setFromObject(part.group); };
    let cursor = null;
    for (const part of model) {
      const flat = boxOf(part, 0), fold = boxOf(part, 1);
      const minX = Math.min(flat.min.x, fold.min.x), maxX = Math.max(flat.max.x, fold.max.x);
      const dx = cursor === null ? -(fold.min.x + fold.max.x) / 2 : cursor - minX + 40;
      part.slot = new THREE.Matrix4().makeTranslation(dx, -fold.min.y, -(fold.min.z + fold.max.z) / 2).multiply(NET_TO_WORLD(part.upright));
      part.foldBox = fold.clone().translate(new THREE.Vector3(dx, -fold.min.y, -(fold.min.z + fold.max.z) / 2));
      cursor = maxX + dx;
    }
    // lids that must line up corner-to-corner (polygon box): find the polygon's true centre and the turn that
    // puts the flipped lid's corners onto the base's corners — odd polygons are not symmetric about the flip axis
    const base0 = model.find(p => !p.lid);
    const polyOf = part => { const Mf = Fold3D.pose(part.net, part.T, 1, part.angleOf), A = Mf[part.T.root], pts = part.net.panels[part.T.root].pts;
      const w = pts.map(q => { const r = Fold3D.apply(A, [q.x, q.y, 0]); return new THREE.Vector3(r[0], r[1], r[2]).applyMatrix4(part.slot); });
      const c = w.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / w.length); return { w, c }; };
    for (const part of model) if (part.lid && part.lid.match && base0) {
      const B = polyOf(base0), L = polyOf(part), n = B.w.length, cy = part.foldBox.getCenter(new THREE.Vector3()).y;
      const thB = Math.atan2(B.w[0].z - B.c.z, B.w[0].x - B.c.x);
      const thL = Math.atan2(L.w[0].z - L.c.z, -(L.w[0].x - L.c.x));      // after the half-turn about Z, x changes sign
      const st = 2 * Math.PI / n; let d = ((thB - thL) % st + st) % st; if (d > st / 2) d -= st;
      part.match = { c: new THREE.Vector3(L.c.x, cy, L.c.z), to: B.c.clone(), yaw: -d };
    }
    pose();
  }
  const bendAt = (part, p) => { if (!part.deform || !part.settle) return 0; const k = clamp((p - (1 - part.settle)) / part.settle, 0, 1); return k * k * (3 - 2 * k); };
  function applyPanels(part) {
    for (const m of meshes) if (m.part === part) {
      const A = part.M[m.i]; if (!A) { m.group.visible = false; continue; }
      m.group.visible = true;
      if (part.deform) {   // bending part: move every vertex (fold pose, then the settle) instead of moving the panel as a whole
        const amt = part.bend || 0;
        // stiff pieces (a gift bag's flap) don't bend: they ride along with the point where they're creased on
        let shift = null;
        if (amt > 0 && part.deform.rigidMat && part.deform.rigid.has(m.i)) {   // stiff piece with its own motion: move it whole
          const B = part.deform.rigidMat(m.i, A, amt), mv = (src, attr) => { const d = attr.array; for (let k = 0; k < src.length; k += 3) { const x = src[k], y = src[k + 1], z = src[k + 2];
            d[k] = B[0] * x + B[1] * y + B[2] * z + B[3]; d[k + 1] = B[4] * x + B[5] * y + B[6] * z + B[7]; d[k + 2] = B[8] * x + B[9] * y + B[10] * z + B[11]; } attr.needsUpdate = true; };
          mv(m.orig, m.mesh.geometry.attributes.position); m.mesh.geometry.computeVertexNormals(); m.mesh.geometry.computeBoundingBox(); mv(m.lorig, m.lines.geometry.attributes.position);
          m.group.matrix.identity(); continue;
        }
        if (amt > 0 && part.deform.rigid && part.deform.rigid.has(m.i)) { const q = part.net.panels[m.i].axis.p, X0 = A[0] * q.x + A[1] * q.y + A[3], Y0 = A[4] * q.x + A[5] * q.y + A[7], Z0 = A[8] * q.x + A[9] * q.y + A[11];
          const d = part.deform(X0, Y0, Z0, amt); shift = [d[0] - X0, d[1] - Y0, d[2] - Z0]; }
        const go = (src, attr) => { const d = attr.array;
          for (let k = 0; k < src.length; k += 3) { const x = src[k], y = src[k + 1], z = src[k + 2];
            let X = A[0] * x + A[1] * y + A[2] * z + A[3], Y = A[4] * x + A[5] * y + A[6] * z + A[7], Z = A[8] * x + A[9] * y + A[10] * z + A[11];
            if (amt > 0) { if (shift) { X += shift[0]; Y += shift[1]; Z += shift[2]; } else [X, Y, Z] = part.deform(X, Y, Z, amt); }
            d[k] = X; d[k + 1] = Y; d[k + 2] = Z; }
          attr.needsUpdate = true; };
        go(m.orig, m.mesh.geometry.attributes.position); m.mesh.geometry.computeVertexNormals(); m.mesh.geometry.computeBoundingBox();
        go(m.lorig, m.lines.geometry.attributes.position);
        m.group.matrix.identity(); continue;
      }
      m.group.matrix.set(A[0], A[1], A[2], A[3], A[4], A[5], A[6], A[7], A[8], A[9], A[10], A[11], 0, 0, 0, 1);
    }
  }
  // where a lid sits at assembly progress q (0 = beside the base, 1 = closed on it)
  function lidMatrix(part, base, q) {
    const from = part.foldBox, to = base.foldBox, c0 = from.getCenter(new THREE.Vector3()), h = from.max.y - from.min.y;
    const t = Math.max(0.15, +(res3d && res3d.t) || 0.3);
    const mt = part.match; if (mt) c0.copy(mt.c);
    const hover = new THREE.Vector3(mt ? mt.to.x : (to.min.x + to.max.x) / 2, to.max.y + h / 2 + Math.max(20, h * 0.6), mt ? mt.to.z : (to.min.z + to.max.z) / 2);
    const final = new THREE.Vector3(hover.x, to.max.y + t - h / 2, hover.z);
    const ease = k => k * k * (3 - 2 * k), a = ease(clamp(q / 0.55, 0, 1)), b = ease(clamp((q - 0.55) / 0.45, 0, 1));
    const pos = a < 1 ? c0.clone().lerp(hover, a) : hover.clone().lerp(final, b);
    if (a < 1) pos.y += Math.sin(a * Math.PI) * h * 0.6;
    const rot = part.lid.flip === 'x' ? new THREE.Matrix4().makeRotationX(Math.PI * a) : new THREE.Matrix4().makeRotationZ(part.lid.flip ? Math.PI * a : 0);   // flip along the long axis so asymmetric lids (coffin) still match
    if (mt) rot.premultiply(new THREE.Matrix4().makeRotationY(mt.yaw * a));
    return new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z).multiply(rot).multiply(new THREE.Matrix4().makeTranslation(-c0.x, -c0.y, -c0.z));
  }
  function pose() {
    const hasLid = (model || []).some(p => p.lid), pf = hasLid ? clamp(progress / FOLD_END, 0, 1) : progress, q = hasLid ? clamp((progress - FOLD_END) / (1 - FOLD_END), 0, 1) : 0;
    const base = (model || []).find(p => !p.lid);
    for (const part of model || []) {
      part.bend = bendAt(part, pf); part.M = Fold3D.pose(part.net, part.T, pf, part.angleOf); applyPanels(part);
      part.group.matrix.copy(part.lid && base && q > 0 ? lidMatrix(part, base, q).multiply(part.slot) : part.slot);
    }
    root.updateMatrixWorld(true);
  }
  function setProgress(p) { progress = clamp(p, 0, 1); pose(); syncUI(); }
  function fitCamera() {
    // frame both the flat sheet and the folded result so the whole assembly stays in view
    const keep = progress, sizes = [];
    for (const p of [0, 1]) { progress = p; pose(); const b = new THREE.Box3().setFromObject(root); sizes.push(b); }
    progress = keep; pose();
    const big = sizes[0].clone().union(sizes[1]), fold = sizes[1].getSize(new THREE.Vector3());
    const sph = big.getBoundingSphere(new THREE.Sphere()), r = sph.radius + 5;
    const target = new THREE.Vector3(sph.center.x * 0.6, Math.min(fold.y * 0.45, sph.center.y + fold.y * 0.2), sph.center.z * 0.6);
    const dist = r / Math.sin(camera.fov * D2R / 2) * 0.92, dir = new THREE.Vector3(0.55, 0.75, 0.95).normalize();
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.near = dist / 100; camera.far = dist * 10; camera.updateProjectionMatrix();
    controls.target.copy(target); controls.update();
    ground.scale.set(r * 6, r * 6, 1);
    const sun = scene.userData.sun; sun.position.set(r * 0.8, r * 2, r * 1.2); sun.target.position.set(0, 0, 0); scene.add(sun.target);
    const sc = sun.shadow.camera, e = r * 1.4; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = r * 0.1; sc.far = r * 6; sc.updateProjectionMatrix();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!active) return;
    if (playing) { const p = playFrom + (now - playT0) / 4500; if (p >= 1) { playing = false; setProgress(1); } else setProgress(p); }
    controls.update(); renderer.render(scene, camera);
  }

  return {
    supported: id => !!FOLD3D[id],
    get active() { return active; },
    get debugSize() { if (!root) return null; const b = new THREE.Box3().setFromObject(root), s = b.getSize(new THREE.Vector3()); return [s.x, s.y, s.z].map(v => Math.round(v)); },
    show(on, res) {
      if (on && typeof THREE === 'undefined') return false;
      active = on;
      if (on) { if (!el) { ui(); raf = requestAnimationFrame(loop); } el.style.display = 'block'; resize(); lastKey = ''; this.update(res); }
      else if (el) { el.style.display = 'none'; playing = false; }
      return true;
    },
    // called after every change of the dieline
    update(res) {
      if (!active || !res) return;
      const id = res.tpl.id, key = id + '|' + JSON.stringify(res.v) + '|' + res.t;
      if (key === lastKey) return;
      const sameBox = lastKey.split('|')[0] === id; lastKey = key;
      const msg = el.querySelector('.v3msg');
      if (!FOLD3D[id]) { clear(); msg.textContent = '3D is not available for this template yet.'; msg.style.display = 'block'; return; }
      msg.style.display = 'none';
      res3d = res; rebuild(res, FOLD3D[id]);
      el.classList.toggle('nofold', !model.some(p => p.net.hinges.length));   // flat pieces: nothing to fold
      if (!sameBox || needFit) { fitCamera(); needFit = false; }
      syncUI();
    },
    playFromStart() { if (!active) return; playFrom = 0; playT0 = performance.now(); playing = true; syncUI(); },
  };
})();
