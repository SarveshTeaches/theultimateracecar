/* =========================================================
   W11 — pressure map: high pressure above, low pressure
   below, and the downforce that results.
   ========================================================= */
(function () {
  'use strict';
  const W = window.W11;
  if (!W || !W.car) return;

  const scene = W.scene, camera = W.camera, renderer = W.renderer, car = W.car;

  /* ---------------- camera ---------------- */
  const target = new THREE.Vector3(0, 0.55, -0.05);
  const HOME = { theta: 1.20, phi: 1.27, dist: 9.6 };
  let theta = HOME.theta, phi = HOME.phi, dist = HOME.dist;
  let autoOrbit = true, orbitPhase = 0, dragging = false, lastX = 0, lastY = 0;

  function applyCamera() {
    phi = Math.max(0.18, Math.min(Math.PI / 2 - 0.02, phi));
    dist = Math.max(4, Math.min(24, dist));
    camera.position.set(
      target.x + dist * Math.sin(phi) * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  }
  applyCamera();

  const el = renderer.domElement;
  el.addEventListener('pointerdown', function (e) {
    dragging = true; autoOrbit = false;
    lastX = e.clientX; lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
    el.style.cursor = 'grabbing';
  });
  el.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    theta -= (e.clientX - lastX) * 0.0055;
    phi -= (e.clientY - lastY) * 0.0045;
    lastX = e.clientX; lastY = e.clientY;
    applyCamera();
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    try { el.releasePointerCapture(e.pointerId); } catch (_) {}
    el.style.cursor = 'grab';
  }
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.addEventListener('wheel', function (e) {
    e.preventDefault();
    dist *= 1 + Math.sign(e.deltaY) * 0.09;
    applyCamera();
  }, { passive: false });
  el.style.cursor = 'grab';

  /* =========================================================
     PRESSURE FIELD  (Cp, car space: +Z = nose, +Y = up)
     ========================================================= */
  function soft(v, r, p) {
    const d = Math.abs(v) / r;
    return d >= 1 ? 0 : Math.pow(1 - d * d, p || 1.25);
  }
  function blob(x, y, z, b) {
    return soft(x - b.c[0], b.r[0]) * soft(y - b.c[1], b.r[1]) * soft(z - b.c[2], b.r[2]);
  }

  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  /* approximate height of the bodywork top at a given station */
  const TOP_PTS = [
    [3.00, 0.30], [2.55, 0.33], [2.20, 0.37], [1.80, 0.48],
    [1.20, 0.57], [0.60, 0.72], [0.00, 1.00], [-0.55, 0.97],
    [-1.10, 0.79], [-1.65, 0.67], [-2.20, 0.90], [-2.60, 0.98],
    [-3.00, 0.85]
  ];

  function bodyTop(z) {
    if (z >= TOP_PTS[0][0]) return TOP_PTS[0][1];
    for (let i = 0; i < TOP_PTS.length - 1; i++) {
      const a = TOP_PTS[i], b = TOP_PTS[i + 1];
      if (z <= a[0] && z >= b[0]) {
        const f = (a[0] - z) / (a[0] - b[0]);
        const s = f * f * (3 - 2 * f);
        return a[1] + (b[1] - a[1]) * s;
      }
    }
    return TOP_PTS[TOP_PTS.length - 1][1];
  }

  function cpAt(x, y, z) {
    const base = 0.045;
    const top = bodyTop(z);
    let h = (y - base) / Math.max(0.14, top - base);
    h = Math.max(0, Math.min(1.35, h));

    /* pressure side above, suction side below */
    let cp;
    if (h <= 0.5) cp = -1.55 + (h / 0.5) * 1.55;
    else cp = 0.68 * Math.pow(Math.min(1, (h - 0.5) / 0.5), 0.75);

    /* fade out above and beside the car */
    cp *= 1 - smoothstep(1.02, 1.34, h);
    cp *= 1 - smoothstep(1.05, 1.72, Math.abs(x));
    cp *= 1 - smoothstep(2.90, 3.60, Math.abs(z));

    /* local features */
    cp += 0.55 * soft(x, 0.30) * soft(y - 0.26, 0.24) * soft(z - 2.60, 0.30); // nose stagnation
    cp += 0.60 * soft(x, 0.95) * soft(y - 0.15, 0.12) * soft(z - 2.45, 0.32); // front wing upper
    cp -= 0.35 * soft(x, 0.90) * soft(y - 0.05, 0.07) * soft(z - 2.45, 0.35); // front wing under
    cp += 0.30 * soft(x, 0.36) * soft(y - 0.92, 0.22) * soft(z, 0.55);        // airbox
    cp += 0.30 * soft(x, 0.55) * soft(y - 0.94, 0.12) * soft(z + 2.45, 0.26); // rear wing top
    cp -= 0.45 * soft(x, 0.55) * soft(y - 0.70, 0.10) * soft(z + 2.45, 0.26); // rear wing under
    cp -= 0.30 * soft(x, 0.62) * soft(y - 0.11, 0.13) * soft(z + 2.40, 0.34); // diffuser

    if (z < -2.75) cp -= 0.20 * Math.min(1, (-2.75 - z) / 1.4) * (1 - Math.min(1, y / 1.1));

    return Math.max(-1.9, Math.min(1.1, cp));
  }

  /* ---------------- diverging colour ramp ---------------- */
  const CP_STOPS = [
    [-1.80, 0x0626c9],
    [-1.20, 0x1557ff],
    [-0.70, 0x2f9dff],
    [-0.30, 0x2f6f9e],
    [-0.08, 0x1a2430],
    [0.08, 0x2a211c],
    [0.25, 0xc98a2e],
    [0.55, 0xf2691f],
    [0.85, 0xe8281c],
    [1.10, 0xb30000]
  ];
  const _a = new THREE.Color(), _b = new THREE.Color(), _out = new THREE.Color();

  function cpColor(cp) {
    const v = Math.max(-1.8, Math.min(1.15, cp));
    for (let i = 0; i < CP_STOPS.length - 1; i++) {
      const a = CP_STOPS[i], b = CP_STOPS[i + 1];
      if (v >= a[0] && v <= b[0]) {
        const f = (v - a[0]) / (b[0] - a[0]);
        _a.setHex(a[1]); _b.setHex(b[1]);
        return _out.copy(_a).lerp(_b, f);
      }
    }
    return _out.setHex(CP_STOPS[CP_STOPS.length - 1][1]);
  }

  /* =========================================================
     PAINT THE REAL CAR SURFACE
     ========================================================= */
  const uMix = { value: 0 };
  let mixTarget = 0;
  const matCache = new Map();
  let topMean = 0.34, botMean = -0.86;
  let built = false;

  function inject(mat) {
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uMix = uMix;
      shader.vertexShader = 'attribute vec3 aCp;\nvarying vec3 vCp;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vCp = aCp;'
      );
      shader.fragmentShader = 'uniform float uMix;\nvarying vec3 vCp;\n' + shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        'float cpl = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));\n' +
        '  vec3 cpTint = vCp * (0.35 + 1.20 * cpl);\n' +
        '  gl_FragColor.rgb = mix(gl_FragColor.rgb, cpTint, uMix);\n' +
        '#include <dithering_fragment>'
      );
    };
    mat.needsUpdate = true;
    return mat;
  }

  function build() {
    if (built) return;
    built = true;

    car.updateMatrixWorld(true);
    const invCar = new THREE.Matrix4().copy(car.matrixWorld).invert();
    const rel = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();

    let ts = 0, tn = 0, bs = 0, bn = 0;

    const roots = [];
    if (W.model) roots.push(W.model);
    if (W.drs && W.drs.pivot) roots.push(W.drs.pivot);
    if (!roots.length) roots.push(car);

    roots.forEach(function (root) {
    root.traverse(function (o) {
      if (!o.isMesh || !o.visible) return;
      if (o.name === 'contactShadow') return;
      if (!o.material || !o.material.isMeshStandardMaterial) return;

      o.updateMatrixWorld(true);
      rel.multiplyMatrices(invCar, o.matrixWorld);

      const g = o.geometry;
      const pos = g.attributes.position;
      const arr = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(rel);
        const cp = cpAt(p.x, p.y, p.z);
        const c = cpColor(cp);
        arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
      }
      g.setAttribute('aCp', new THREE.BufferAttribute(arr, 3));

      let m = matCache.get(o.material);
      if (!m) {
        m = inject(o.material.clone());
        m.map = null;
        m.alphaMap = null;
        m.transparent = false;
        m.color.setHex(0x2b333d);
        m.metalness = 0.55;
        m.roughness = 0.38;
        m.envMapIntensity = 0.7;
        matCache.set(o.material, m);
      }
      o.material = m;
    });
    });

    for (let z = -2.6; z <= 2.6; z += 0.1) {
      const top = bodyTop(z);
      const yTop = Math.max(0.16, top * 0.92);
      for (let x = -0.8; x <= 0.8; x += 0.1) {
        ts += cpAt(x, yTop, z); tn++;
        bs += cpAt(x, 0.05, z); bn++;
      }
    }

    if (tn) topMean = ts / tn;
    if (bn) botMean = bs / bn;

    mixTarget = 0.82;
    updateReadout();
  }

  /* ---------------- readout ---------------- */
  const vTop = document.getElementById('vTop');
  const vBot = document.getElementById('vBot');
  const vForce = document.getElementById('vForce');
  const barTop = document.getElementById('barTop');
  const barBot = document.getElementById('barBot');

  function updateReadout() {
    const dCp = Math.max(0.5, topMean - botMean);
    const rho = 1.225, v = 60, area = 2.1;
    const forceN = 0.5 * rho * v * v * dCp * area;
    const kg = forceN / 9.81;

    vTop.textContent = (topMean >= 0 ? '+' : '−') + Math.abs(topMean).toFixed(2);
    vBot.textContent = (botMean >= 0 ? '+' : '−') + Math.abs(botMean).toFixed(2);
    vForce.textContent = (forceN / 1000).toFixed(1) + ' kN';
    vForce.title = Math.round(kg) + ' kg of downforce at 216 km/h';

    barTop.style.width = Math.min(100, Math.abs(topMean) / 1.2 * 100) + '%';
    barBot.style.width = Math.min(100, Math.abs(botMean) / 1.8 * 100) + '%';
  }

  /* =========================================================
     PRESSURE SLICES
     ========================================================= */
  const sliceGroup = new THREE.Group();
  scene.add(sliceGroup);

  function sliceTexture(zPlane) {
    const w = 360, h = 170;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;

    for (let py = 0; py < h; py++) {
      const y = (1 - py / h) * 1.70;
      for (let px = 0; px < w; px++) {
        const x = (px / w - 0.5) * 3.60;
        const cp = cpAt(x, y, zPlane);
        const col = cpColor(cp);
        const i = (py * w + px) * 4;
        d[i] = Math.round(col.r * 255);
        d[i + 1] = Math.round(col.g * 255);
        d[i + 2] = Math.round(col.b * 255);

        let a = 0.05 + Math.min(0.92, Math.abs(cp) / 1.7 * 1.05);
        const gline = Math.abs(cp * 4 - Math.round(cp * 4));
        if (gline < 0.035) a *= 0.30;
        d[i + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  [2.10, 0.30, -1.60].forEach(function (z) {
    const planeGeo = new THREE.PlaneGeometry(3.60, 1.70);
    const m = new THREE.Mesh(
      planeGeo,
      new THREE.MeshBasicMaterial({
        map: sliceTexture(z), transparent: true, depthWrite: false,
        side: THREE.DoubleSide, opacity: 1
      })
    );
    m.position.set(0, 0.85, z);
    m.renderOrder = 4;
    sliceGroup.add(m);

    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(planeGeo),
      new THREE.LineBasicMaterial({ color: 0x00d2be, transparent: true, opacity: 0.22, depthWrite: false })
    );
    edge.position.z = 0.002;
    m.add(edge);
  });

  /* =========================================================
     DOWNFORCE ARROWS
     ========================================================= */
  const arrowGroup = new THREE.Group();
  scene.add(arrowGroup);

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0x7ff6e8, transparent: true, opacity: 0.82, depthWrite: false
  });

  const ARROWS = [
    { x: 0.00, y: 1.50, z: 2.28, len: 0.58 },
    { x: 0.00, y: 1.82, z: -0.08, len: 0.86 },
    { x: 0.56, y: 1.30, z: 0.18, len: 0.44 },
    { x: -0.56, y: 1.30, z: 0.18, len: 0.44 },
    { x: 0.00, y: 1.48, z: -2.46, len: 0.72 }
  ];

  ARROWS.forEach(function (A, idx) {
    const g = new THREE.Group();
    const shaftLen = A.len * 0.60;
    const headLen = A.len * 0.40;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, shaftLen, 8), arrowMat);
    shaft.position.y = -shaftLen / 2;
    g.add(shaft);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.052, headLen, 14), arrowMat);
    head.position.y = -shaftLen - headLen / 2;
    head.rotation.x = Math.PI;
    g.add(head);

    g.position.set(A.x, A.y, A.z);
    g.userData.baseY = A.y;
    g.userData.phase = idx * 0.9;
    arrowGroup.add(g);
  });

  /* =========================================================
     LABELS
     ========================================================= */
  const LABELS = [
    { t: 'High pressure · bodywork', p: [0.00, 1.02, 0.05], k: 'hi' },
    { t: 'Stagnation · nose', p: [0.00, 0.32, 2.80], k: 'hi' },
    { t: 'Low pressure · underfloor', p: [0.00, 0.02, 0.45], k: 'lo' },
    { t: 'Diffuser suction', p: [0.00, 0.12, -2.55], k: 'lo' },
    { t: 'Rear wing', p: [0.00, 1.02, -2.52], k: 'hi' }
  ];

  const labelLayer = document.getElementById('labels');
  const labelEls = LABELS.map(function (L) {
    const wrap = document.createElement('div');
    wrap.className = 'lbl ' + L.k;
    wrap.innerHTML = '<span class="dot"></span><span class="txt">' + L.t + '</span>';
    labelLayer.appendChild(wrap);
    return { el: wrap, pos: new THREE.Vector3(L.p[0], L.p[1], L.p[2]) };
  });

  const _v = new THREE.Vector3();
  function updateLabels(show) {
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = 0; i < labelEls.length; i++) {
      const L = labelEls[i];
      if (!show) { L.el.style.opacity = 0; continue; }
      _v.copy(L.pos).project(camera);
      if (_v.z > 1) { L.el.style.opacity = 0; continue; }
      L.el.style.left = (_v.x * 0.5 + 0.5) * w + 'px';
      L.el.style.top = (-_v.y * 0.5 + 0.5) * h + 'px';
      L.el.style.opacity = 1;
    }
  }

  /* =========================================================
     UI
     ========================================================= */
  const state = { map: true, slice: true, arrow: true, labels: true };

  function bind(id, key, apply) {
    const b = document.getElementById(id);
    if (!b) return;
    b.addEventListener('click', function () {
      state[key] = !state[key];
      b.classList.toggle('on', state[key]);
      apply(state[key]);
    });
  }

  bind('btnMap', 'map', function (v) { mixTarget = v ? 0.82 : 0.0; });
  bind('btnSlice', 'slice', function (v) { sliceGroup.visible = v; });
  bind('btnArrow', 'arrow', function (v) { arrowGroup.visible = v; });
  bind('btnLabels', 'labels', function () {});

  const btnReset = document.getElementById('btnReset');
  if (btnReset) {
    btnReset.addEventListener('click', function () {
      theta = HOME.theta; phi = HOME.phi; dist = HOME.dist;
      car.rotation.y = 0;
      applyCamera();
    });
  }

  /* =========================================================
     LOOP
     ========================================================= */
  const clock = new THREE.Clock();
  let loadingHidden = false;

  function hideLoading() {
    if (loadingHidden) return;
    loadingHidden = true;
    const l = document.getElementById('loading');
    if (l) { l.classList.add('hide'); setTimeout(function () { l.remove(); }, 700); }
  }

  if (W.modelLoaded) build();
  else window.addEventListener('w11:loaded', build, { once: true });
  window.addEventListener('w11:loaded', hideLoading);
  setTimeout(hideLoading, 6000);

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (autoOrbit && !dragging) {
      orbitPhase += dt * 0.085;
      theta = HOME.theta + Math.sin(orbitPhase) * 0.16;
      applyCamera();
    }

    uMix.value += (mixTarget - uMix.value) * Math.min(1, dt * 3.2);

    for (let i = 0; i < arrowGroup.children.length; i++) {
      const g = arrowGroup.children[i];
      g.position.y = g.userData.baseY + Math.sin(t * 2.1 + g.userData.phase) * 0.028;
    }

    updateLabels(state.labels);
    renderer.render(scene, camera);
  }

  animate();

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* offscreen capture helper (used for review screenshots) */
  W.pressure = {
    uMix: uMix,
    setMix: function (v) { mixTarget = v; },
    state: state,
    cpAt: cpAt
  };

  window.__shot = function (name, maxW, q) {
    renderer.render(scene, camera);
    const src = renderer.domElement;
    const s = Math.min(1, (maxW || 1400) / src.width);
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * s);
    c.height = Math.round(src.height * s);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q || 0.82);
    fetch('http://127.0.0.1:8766/shot?name=' + name, {
      method: 'POST', body: url, headers: { 'Content-Type': 'text/plain' }
    });
    return url.length;
  };
})();
