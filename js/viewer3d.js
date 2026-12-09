// ============================================================
//  3D VIEWER — folds the current dieline in 3D (three.js, bundled offline in js/vendor)
//  Assembly: a slider / play button runs every crease from flat (0 %) to folded (100 %),
//  inner panels first. Drag to orbit, scroll to zoom, right-drag to pan.
// ============================================================
const Viewer3D = (() => {
  const BOARDS = { white: ['White board', '#f2efe8'], kraft: ['Kraft', '#c79a63'], grey: ['Grey board', '#a9adab'], black: ['Black board', '#2b2b2b'] };
  let el = null, renderer, scene, camera, controls, root, ground, active = false, model = null, meshes = [], progress = 1, playing = false, playT0 = 0, playFrom = 0;
  let board = 'white', lastKey = '', needFit = true, raf = 0;
  let upright = false;
  // flat-lying (trays): x → x, fold side (z) → up, y → −z.  Upright (cartons): net top → up, printed side → towards the camera
  const NET_TO_WORLD = () => upright ? new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1)
                                     : new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);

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
  function clear() { for (const m of meshes) { m.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); root.remove(m.group); } meshes = []; }
  function mats() {
    const c = new THREE.Color(BOARDS[board][1]), edge = c.clone().multiplyScalar(board === 'black' ? 2.2 : 0.55);
    return { face: new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
             line: new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: 0.6 }) };
  }
  function recolour() { const m = mats(); for (const x of meshes) x.group.traverse(o => { if (o.isMesh) o.material = m.face; else if (o.isLineSegments) o.material = m.line; }); }

  function rebuild(res, rules) {
    clear(); model = Fold3D.model(res, rules || {}); upright = !!(rules && rules.upright);
    const t = Math.max(0.15, +res.t || 0.3), m = mats();
    for (const part of model) {
      part.net.panels.forEach((pn, i) => {
        const sh = new THREE.Shape(pn.pts.map(p => new THREE.Vector2(p.x, p.y)));
        for (const hole of pn.holes || []) sh.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(p.x, p.y))));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 1 });
        geo.translate(0, 0, -t / 2);
        const mesh = new THREE.Mesh(geo, m.face); mesh.castShadow = true; mesh.receiveShadow = true;
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), m.line);
        const g = new THREE.Group(); g.add(mesh, lines); g.matrixAutoUpdate = false;
        root.add(g); meshes.push({ group: g, part, i });
      });
    }
    // place the folded object on the ground, centred; the base panel stays put while folding
    root.matrixAutoUpdate = false; root.matrix.copy(NET_TO_WORLD());
    const keep = progress; progress = 1; pose();
    const box = new THREE.Box3().setFromObject(root);
    root.matrix.premultiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
    progress = keep; pose();
  }
  function pose() {
    for (const part of model || []) part.M = Fold3D.pose(part.net, part.T, progress, part.angleOf);
    for (const m of meshes) {
      const A = m.part.M[m.i]; if (!A) { m.group.visible = false; continue; }
      m.group.visible = true;
      m.group.matrix.set(A[0], A[1], A[2], A[3], A[4], A[5], A[6], A[7], A[8], A[9], A[10], A[11], 0, 0, 0, 1);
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
      rebuild(res, FOLD3D[id]);
      if (!sameBox || needFit) { fitCamera(); needFit = false; }
      syncUI();
    },
    playFromStart() { if (!active) return; playFrom = 0; playT0 = performance.now(); playing = true; syncUI(); },
  };
})();
