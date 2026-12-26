/* =========================================================
   Mercedes-AMG F1 W11 — core: renderer, scene, lights, materials
   ========================================================= */
(function () {
  'use strict';

  if (typeof THREE === 'undefined') {
    document.getElementById('app').innerHTML =
      '<div style="padding:60px;font:15px system-ui;color:#9fb3c8;line-height:1.7">' +
      'three.js could not be loaded from the CDN.<br>Connect to the internet and reload this page.</div>';
    return;
  }

  const W11 = window.W11 = {};

  /* ---------------- renderer ---------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.touchAction = 'none';
  document.getElementById('app').appendChild(renderer.domElement);

  W11.renderer = renderer;

  /* ---------------- scene / camera ---------------- */
  const scene = new THREE.Scene();
  W11.scene = scene;

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 400);
  W11.camera = camera;

  /* ---------------- environment (studio reflections) ---------------- */
  function studioEnv() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');

    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0.00, '#05070c');
    grd.addColorStop(0.32, '#18202e');
    grd.addColorStop(0.47, '#7d8fa6');
    grd.addColorStop(0.50, '#b9c7d8');
    grd.addColorStop(0.53, '#20293a');
    grd.addColorStop(0.72, '#0b0f16');
    grd.addColorStop(1.00, '#030406');
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);

    // soft overhead strip lights
    const strips = [
      [70, 40, 300, 26, 'rgba(255,255,255,0.95)'],
      [430, 22, 190, 16, 'rgba(230,240,255,0.8)'],
      [700, 48, 260, 22, 'rgba(255,255,255,0.9)'],
      [150, 96, 720, 6, 'rgba(0,210,190,0.35)'],
      [200, 150, 620, 4, 'rgba(120,170,255,0.25)']
    ];
    for (const [x, y, w, h, col] of strips) {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromEquirectangular(tex);
    tex.dispose();
    pmrem.dispose();
    return rt.texture;
  }

  scene.environment = studioEnv();

  /* ---------------- lights ---------------- */
  const hemi = new THREE.HemisphereLight(0x9dc0ff, 0x0d1016, 0.30);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(5.0, 8.5, 5.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -6;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  const rimTeal = new THREE.DirectionalLight(0x00d2be, 0.65);
  rimTeal.position.set(-7, 3.5, -6);
  scene.add(rimTeal);

  const fillBlue = new THREE.DirectionalLight(0x6f9bff, 0.45);
  fillBlue.position.set(-4, 2.2, 7);
  scene.add(fillBlue);

  const under = new THREE.PointLight(0x00d2be, 0.22, 3.2, 2);
  under.position.set(0, 0.10, 0);
  scene.add(under);

  /* ---------------- ground ---------------- */
  function radialAlpha() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(256, 256, 20, 256, 256, 250);
    grd.addColorStop(0.00, '#ffffff');
    grd.addColorStop(0.30, '#9a9a9a');
    grd.addColorStop(0.60, '#1e1e1e');
    grd.addColorStop(1.00, '#000000');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
    return new THREE.CanvasTexture(c);
  }

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({
      color: 0x121a24,
      metalness: 0.62,
      roughness: 0.34,
      envMapIntensity: 0.55,
      transparent: true,
      alphaMap: radialAlpha(),
      depthWrite: false
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);
  W11.ground = ground;

  /* ---------------- materials ---------------- */
  const M = {
    body: new THREE.MeshPhysicalMaterial({
      color: 0x08090c, metalness: 0.55, roughness: 0.28,
      clearcoat: 1.0, clearcoatRoughness: 0.09,
      envMapIntensity: 0.55, side: THREE.DoubleSide
    }),
    carbon: new THREE.MeshStandardMaterial({
      color: 0x0d0f13, metalness: 0.18, roughness: 0.68,
      envMapIntensity: 0.22, side: THREE.DoubleSide
    }),
    carbonMatte: new THREE.MeshStandardMaterial({
      color: 0x08090c, metalness: 0.12, roughness: 0.80,
      envMapIntensity: 0.18, side: THREE.DoubleSide
    }),
    silver: new THREE.MeshStandardMaterial({
      color: 0xd9dee6, metalness: 1.0, roughness: 0.16, envMapIntensity: 1.0
    }),
    teal: new THREE.MeshStandardMaterial({
      color: 0x00d2be, metalness: 0.45, roughness: 0.26,
      emissive: 0x00302b, emissiveIntensity: 0.6, envMapIntensity: 0.5
    }),
    tyre: new THREE.MeshStandardMaterial({
      color: 0x090a0c, metalness: 0.0, roughness: 0.95, envMapIntensity: 0.10
    }),
    rim: new THREE.MeshStandardMaterial({
      color: 0x9aa4b0, metalness: 1.0, roughness: 0.30, envMapIntensity: 0.7
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x030406, metalness: 0.20, roughness: 0.70, envMapIntensity: 0.12
    }),
    visor: new THREE.MeshPhysicalMaterial({
      color: 0x0a1218, metalness: 0.9, roughness: 0.05, envMapIntensity: 1.0
    }),
    white: new THREE.MeshStandardMaterial({
      color: 0xf2f5f8, metalness: 0.30, roughness: 0.35, envMapIntensity: 0.5
    })
  };
  W11.M = M;

  /* ---------------- helpers ---------------- */
  function mesh(geo, mat, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    (parent || W11.car || scene).add(m);
    return m;
  }

  function box(w, h, d, mat, x, y, z, parent) {
    const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent);
    m.position.set(x, y, z);
    return m;
  }

  function rod(a, b, r, mat, parent) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const m = mesh(new THREE.CylinderGeometry(r, r, len, 10), mat, parent);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  }

  /* superellipse cross-section ring, points ordered around the loop */
  function ringOf(s) {
    const n = s.n || 40;
    const cy = (s.yBot + s.yTop) / 2;
    const hh = (s.yTop - s.yBot) / 2;
    const p = (s.p === undefined) ? 0.6 : s.p;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const c = Math.cos(t), sn = Math.sin(t);
      const x = s.cx + s.halfW * Math.sign(c) * Math.pow(Math.abs(c), p);
      const y = cy + hh * Math.sign(sn) * Math.pow(Math.abs(sn), p);
      pts.push(new THREE.Vector3(x, y, s.z));
    }
    return pts;
  }

  /* loft a series of cross-sections into a solid */
  function loft(sections, mat, parent) {
    const rings = sections.map(ringOf);
    const n = rings[0].length;
    const pos = [];
    const idx = [];

    for (let i = 0; i < rings.length; i++) {
      for (let j = 0; j < n; j++) {
        pos.push(rings[i][j].x, rings[i][j].y, rings[i][j].z);
      }
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < n; j++) {
        const j2 = (j + 1) % n;
        const a = i * n + j, b = i * n + j2;
        const c = (i + 1) * n + j, d = (i + 1) * n + j2;
        idx.push(a, c, b, b, c, d);
      }
    }

    // caps
    const first = sections[0], last = sections[sections.length - 1];
    const c0 = pos.length / 3;
    pos.push(first.cx, (first.yBot + first.yTop) / 2, first.z);
    for (let j = 0; j < n; j++) idx.push(c0, j, (j + 1) % n);

    const base = (rings.length - 1) * n;
    const c1 = pos.length / 3;
    pos.push(last.cx, (last.yBot + last.yTop) / 2, last.z);
    for (let j = 0; j < n; j++) idx.push(c1, base + (j + 1) % n, base + j);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return mesh(geo, mat, parent);
  }

  /* canvas text decal */
  function textDecal(text, opts) {
    const o = opts || {};
    const w = o.w || 512, h = o.h || 128;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = o.color || '#ffffff';
    g.font = o.font || 'bold 64px Arial, Helvetica, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (o.spacing) g.letterSpacing = o.spacing;
    g.fillText(text, w / 2, h / 2 + (o.dy || 0));
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  W11.mesh = mesh;
  W11.box = box;
  W11.rod = rod;
  W11.loft = loft;
  W11.ringOf = ringOf;
  W11.textDecal = textDecal;

  W11.car = new THREE.Group();
  scene.add(W11.car);
})();
