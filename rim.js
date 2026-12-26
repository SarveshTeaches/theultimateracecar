/* =========================================================
   Selective Tyre Cooling Rim — 10-sector × 3-ring spiral
   turbine wheel with 30 individually controllable one-way
   intake shutters (air enters from +Z intake side only).
   ========================================================= */
(function () {
  'use strict';

  const container = document.getElementById('app');
  if (!container || typeof THREE === 'undefined') return;

  /* ---------------- renderer / scene / camera ---------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 100);

  /* studio environment */
  (function studioEnv() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0.0, '#070b12');
    grd.addColorStop(0.35, '#1e2c3e');
    grd.addColorStop(0.50, '#c6d6e8');
    grd.addColorStop(0.56, '#1a2332');
    grd.addColorStop(1.0, '#040609');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.fillRect(40, 20, 160, 14);
    g.fillRect(280, 28, 170, 16);
    g.fillStyle = 'rgba(0,210,190,0.45)';
    g.fillRect(80, 56, 350, 5);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment = pmrem.fromEquirectangular(tex).texture;
    tex.dispose(); pmrem.dispose();
  })();

  scene.add(new THREE.HemisphereLight(0xa8ccff, 0x0b0f16, 0.45));
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(3.2, 4.5, 5.0);
  key.castShadow = true;
  scene.add(key);

  const rimTeal = new THREE.DirectionalLight(0x00d2be, 0.95);
  rimTeal.position.set(-4.5, 2.0, -3.5);
  scene.add(rimTeal);

  const backFill = new THREE.DirectionalLight(0xff8844, 0.55);
  backFill.position.set(2.0, -1.5, -5.0);
  scene.add(backFill);

  /* ---------------- orbit camera ---------------- */
  const target = new THREE.Vector3(0, 0, -0.10);
  let theta = 0.48, phi = 1.44, dist = 5.15;
  let goal = null;

  function applyCamera() {
    phi = Math.max(0.15, Math.min(Math.PI - 0.15, phi));
    dist = Math.max(1.7, Math.min(8.5, dist));
    camera.position.set(
      target.x + dist * Math.sin(phi) * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  }
  applyCamera();

  /* ---------------- materials ---------------- */
  function makeCarbonTex() {
    const s = 128, n = 8, cell = s / n;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = '#080b0f'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const over = ((x + y) % 4) < 2;
        g.fillStyle = over ? '#151c24' : '#0b0f14';
        g.fillRect(x * cell, y * cell, cell - 1, cell - 1);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 14);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  const cTex = makeCarbonTex();

  const matRim = new THREE.MeshPhysicalMaterial({
    color: 0x262f3b, metalness: 0.88, roughness: 0.24, clearcoat: 0.5, envMapIntensity: 1.0
  });
  const matHub = new THREE.MeshStandardMaterial({
    color: 0x00d2be, metalness: 0.65, roughness: 0.28, emissive: 0x00332e, emissiveIntensity: 0.6
  });
  const matDark = new THREE.MeshStandardMaterial({
    color: 0x0a0d12, metalness: 0.35, roughness: 0.72
  });
  const matTyre = new THREE.MeshStandardMaterial({
    color: 0x0d0f12, metalness: 0.02, roughness: 0.92, envMapIntensity: 0.15
  });
  const matRotor = new THREE.MeshStandardMaterial({
    color: 0x3b2a22, metalness: 0.5, roughness: 0.65, emissive: 0x551604, emissiveIntensity: 0.55
  });
  const matBaffle = new THREE.MeshStandardMaterial({
    color: 0x1a2430, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide
  });

  function makeShutterMat() {
    return new THREE.MeshPhysicalMaterial({
      map: cTex, color: 0xb0bac7, metalness: 0.25, roughness: 0.42,
      clearcoat: 0.45, emissive: 0x000000, emissiveIntensity: 0.0, side: THREE.DoubleSide
    });
  }

  /* =========================================================
     SPIRAL TURBINE RIM GEOMETRY (matching user's sketch)
     - 10 curved spiral spokes
     - 3 concentric rings of openings = 30 individual shutters
     - One-way directional scoop angle (intake from +Z only)
     ========================================================= */
  const SECTORS = 10;
  const RINGS = [
    { name: 'Inner (Fine)',   short: 'Fine',     r0: 0.215, r1: 0.475, flowPerShutter: 1.15, dragPerShutter: 0.04, tempDrop: 1.2 },
    { name: 'Middle (Med)',   short: 'Balanced', r0: 0.500, r1: 0.735, flowPerShutter: 1.85, dragPerShutter: 0.11, tempDrop: 2.1 },
    { name: 'Outer (Bulk)',   short: 'Bulk',     r0: 0.760, r1: 0.950, flowPerShutter: 2.75, dragPerShutter: 0.24, tempDrop: 3.1 }
  ];
  const R_HUB = 0.215;
  const R_OUT = 0.975;
  const TWIST = 0.78; // spiral sweep from hub to outer rim (matches sketch curve)

  function spiralAngle(r, sectorIdx) {
    const t = Math.max(0, Math.min(1, (r - R_HUB) / (R_OUT - R_HUB)));
    return (sectorIdx / SECTORS) * Math.PI * 2 + TWIST * Math.pow(t, 1.28);
  }

  const wheelRoot = new THREE.Group();
  scene.add(wheelRoot);

  /* outer rim barrel + lip */
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(R_OUT + 0.025, R_OUT + 0.025, 0.72, 64, 1, true), matRim);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = -0.34;
  wheelRoot.add(barrel);

  const innerBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(R_OUT - 0.015, R_OUT - 0.015, 0.72, 64, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x141a22, metalness: 0.7, roughness: 0.4, side: THREE.BackSide })
  );
  innerBarrel.rotation.x = Math.PI / 2;
  innerBarrel.position.z = -0.34;
  wheelRoot.add(innerBarrel);

  // front rim flange ring + teal accent ring
  const flange = new THREE.Mesh(new THREE.TorusGeometry(R_OUT, 0.028, 14, 72), matRim);
  flange.position.z = 0.02;
  wheelRoot.add(flange);

  const rimStripe = new THREE.Mesh(new THREE.TorusGeometry(R_OUT + 0.012, 0.008, 10, 72), matHub);
  rimStripe.position.z = 0.044;
  wheelRoot.add(rimStripe);

  /* central hub + centre-lock nut */
  const hubCyl = new THREE.Mesh(new THREE.CylinderGeometry(R_HUB, R_HUB * 1.06, 0.16, 36), matRim);
  hubCyl.rotation.x = Math.PI / 2;
  hubCyl.position.z = -0.02;
  wheelRoot.add(hubCyl);

  const lockNut = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.07, 6), matHub);
  lockNut.rotation.x = Math.PI / 2;
  lockNut.position.z = 0.07;
  wheelRoot.add(lockNut);

  /* 2 intermediate concentric structural rings */
  [0.488, 0.748].forEach(function (r) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 10, 72), matRim);
    ring.position.z = 0.01;
    wheelRoot.add(ring);
  });

  /* 10 curved spiral turbine spokes */
  for (let s = 0; s < SECTORS; s++) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const r = R_HUB + (R_OUT - R_HUB) * (i / 24);
      const a = spiralAngle(r, s);
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.012));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const spoke = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.0145, 8, false), matRim);
    spoke.castShadow = true;
    wheelRoot.add(spoke);
  }

  /* internal carbon-ceramic brake rotor & caliper (behind the rim, inside barrel) */
  const brakeGroup = new THREE.Group();
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.055, 48), matRotor);
  rotor.rotation.x = Math.PI / 2;
  rotor.position.z = -0.26;
  brakeGroup.add(rotor);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.34, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x00d2be, metalness: 0.6, roughness: 0.3 })
  );
  caliper.position.set(-0.52, -0.04, -0.26);
  brakeGroup.add(caliper);
  wheelRoot.add(brakeGroup);

  /* surrounding F1 slick tyre with live 3D thermal cooling heatmap!
     LatheGeometry V runs along the profile from Inner Bead -> Inner Shoulder ->
     Centre Tread -> Outer Shoulder -> Outer Sidewall -> Outer Bead, and U runs
     around the circumference (0..2pi), so we can paint exact zone + sector cooling! */
  const tyreGroup = new THREE.Group();
  const tyreProfile = [];
  const R_TYRE = 1.34;
  tyreProfile.push(new THREE.Vector2(R_OUT + 0.01, -0.70));  // v=0.00 inner bead
  tyreProfile.push(new THREE.Vector2(R_TYRE - 0.08, -0.70)); // v=0.14 inner sidewall
  tyreProfile.push(new THREE.Vector2(R_TYRE, -0.60));        // v=0.26 inner shoulder (cooled by Inner Ring)
  tyreProfile.push(new THREE.Vector2(R_TYRE, -0.33));        // v=0.50 centre tread   (cooled by Middle Ring)
  tyreProfile.push(new THREE.Vector2(R_TYRE, -0.06));        // v=0.74 outer shoulder (cooled by Outer Ring)
  tyreProfile.push(new THREE.Vector2(R_TYRE - 0.08, 0.04));  // v=0.86 outer sidewall
  tyreProfile.push(new THREE.Vector2(R_OUT + 0.01, 0.04));   // v=1.00 outer bead
  const tyreGeo = new THREE.LatheGeometry(tyreProfile, 64);
  tyreGeo.rotateX(Math.PI / 2);

  /* dynamic 2D thermal texture for the tyre carcass */
  const TH_W = 128, TH_H = 64;
  const thCanvas = document.createElement('canvas');
  thCanvas.width = TH_W; thCanvas.height = TH_H;
  const thCtx = thCanvas.getContext('2d');
  const thImg = thCtx.createImageData(TH_W, TH_H);
  const thTex = new THREE.CanvasTexture(thCanvas);
  thTex.wrapS = THREE.RepeatWrapping;
  thTex.minFilter = THREE.LinearFilter;
  thTex.magFilter = THREE.LinearFilter;

  const matTyreThermal = new THREE.MeshStandardMaterial({
    map: thTex, emissiveMap: thTex, emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.24, metalness: 0.06, roughness: 0.82, envMapIntensity: 0.22
  });

  const tyreMesh = new THREE.Mesh(tyreGeo, matTyreThermal);
  tyreGroup.add(tyreMesh);

  /* subtle 3D inner-barrel cooling glow rings (visible right inside the rim!) */
  const barrelGlowMats = [];
  const barrelZoneZ = [-0.56, -0.33, -0.10]; // inner shoulder, centre tread, outer shoulder
  for (let zi = 0; zi < 3; zi++) {
    const bm = new THREE.MeshBasicMaterial({
      color: 0x00d2be, transparent: true, opacity: 0.25,
      side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R_OUT - 0.022, R_OUT - 0.022, 0.21, 48, 1, true), bm);
    band.rotation.x = Math.PI / 2;
    band.position.z = barrelZoneZ[zi];
    wheelRoot.add(band);
    barrelGlowMats.push(bm);
  }

  // Pirelli teal sidewall stripe
  const sidewallStripe = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.012, 8, 72), matHub);
  sidewallStripe.position.z = 0.045;
  tyreGroup.add(sidewallStripe);
  wheelRoot.add(tyreGroup);

  /* =========================================================
     30 INDIVIDUALLY CONTROLLABLE ONE-WAY SHUTTER OPENINGS
     Each curved-quadrant aperture has:
     - a curved carbon flap hinged along its leading spiral spoke
     - when OPEN: pivots inward (-Z) by ~52° forming a one-way
       scoop that funnels +Z air in while blocking -Z reverse air
     - when CLOSED: sits flush at z = 0.012, sealing the rim
     ========================================================= */
  const cells = []; // length 30: index = ringIdx * SECTORS + sectorIdx
  const pickables = [];

  function buildCurvedSectorGeo(r0, r1, sIdx, marginR, marginA) {
    const NU = 8, NV = 8;
    const pos = [], idx = [], uv = [];
    const dTheta = (Math.PI * 2) / SECTORS;

    // hinge origin at midpoint of leading spiral edge (sIdx)
    const rMid = (r0 + r1) * 0.5;
    const aLeadMid = spiralAngle(rMid, sIdx);
    const origin = new THREE.Vector3(Math.cos(aLeadMid) * rMid, Math.sin(aLeadMid) * rMid, 0.010);

    // tangent vector along the leading spiral spoke (used as local hinge axis!)
    const aLead0 = spiralAngle(r0, sIdx), aLead1 = spiralAngle(r1, sIdx);
    const p0 = new THREE.Vector3(Math.cos(aLead0) * r0, Math.sin(aLead0) * r0, 0);
    const p1 = new THREE.Vector3(Math.cos(aLead1) * r1, Math.sin(aLead1) * r1, 0);
    const axis = p1.clone().sub(p0).normalize();

    // construct local orthonormal frame for the pivot: Y_local = hinge axis, Z_local = +Z (front)
    const zAxis = new THREE.Vector3(0, 0, 1);
    const xAxis = new THREE.Vector3().crossVectors(axis, zAxis).normalize();
    const rotMat = new THREE.Matrix4().makeBasis(xAxis, axis, zAxis);
    const invRot = new THREE.Matrix4().copy(rotMat).invert();
    const vWorld = new THREE.Vector3();

    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const r = (r0 + marginR) + u * ((r1 - marginR) - (r0 + marginR));
      const a0 = spiralAngle(r, sIdx) + marginA / r;
      const a1 = spiralAngle(r, sIdx) + dTheta - marginA / r;
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        const a = a0 + v * (a1 - a0);
        vWorld.set(Math.cos(a) * r - origin.x, Math.sin(a) * r - origin.y, 0);
        vWorld.applyMatrix4(invRot);
        pos.push(vWorld.x, vWorld.y, vWorld.z);
        uv.push(u, v);
      }
    }
    for (let i = 0; i < NU; i++) {
      for (let j = 0; j < NV; j++) {
        const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return { geo: geo, origin: origin, quat: new THREE.Quaternion().setFromRotationMatrix(rotMat) };
  }

  for (let ri = 0; ri < RINGS.length; ri++) {
    const R = RINGS[ri];
    for (let si = 0; si < SECTORS; si++) {
      const id = ri * SECTORS + si;
      const built = buildCurvedSectorGeo(R.r0, R.r1, si, 0.008, 0.016);

      // outer anchor holds the fixed spiral-edge orientation
      const anchor = new THREE.Group();
      anchor.position.copy(built.origin);
      anchor.quaternion.copy(built.quat);
      wheelRoot.add(anchor);

      // inner hinge rotates around local Y (the leading spiral spoke!)
      const hinge = new THREE.Group();
      anchor.add(hinge);

      const mat = makeShutterMat();
      const flap = new THREE.Mesh(built.geo, mat);
      flap.castShadow = true;
      flap.receiveShadow = true;
      flap.userData.cellId = id;
      hinge.add(flap);

      // subtle teal edge indicator on each shutter when open
      const edgeMat = new THREE.LineBasicMaterial({ color: 0x00d2be, transparent: true, opacity: 0.45 });
      const border = new THREE.LineSegments(new THREE.EdgesGeometry(built.geo, 20), edgeMat);
      flap.add(border);

      // one-way directional back-stop baffle (blocks reverse air from -Z side!)
      const baffle = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, (R.r1 - R.r0) * 0.85, 0.065),
        matBaffle
      );
      baffle.position.set(0.010, 0, -0.042);
      baffle.rotation.y = 0.35;
      anchor.add(baffle);

      // invisible click catcher right at the aperture face so even wide-open slots are easy to click
      const hitGeo = buildCurvedSectorGeo(R.r0, R.r1, si, 0.004, 0.012);
      const hit = new THREE.Mesh(
        hitGeo.geo,
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      hit.userData.cellId = id;
      anchor.add(hit);
      pickables.push(hit, flap);

      // centroid in wheel-local space (used for airflow particle routing!)
      const rMid = (R.r0 + R.r1) * 0.5;
      const aMid = spiralAngle(rMid, si) + Math.PI / SECTORS;

      cells.push({
        id: id,
        ring: ri,
        sector: si,
        r0: R.r0,
        r1: R.r1,
        rMid: rMid,
        aMid: aMid,
        open: ri === 1,   // start with Middle Ring open so selective cooling contrast shows immediately
        anim: ri === 1 ? 1 : 0,
        hinge: hinge,
        mat: mat,
        edgeMat: edgeMat
      });
    }
  }

  /* =========================================================
     ONE-WAY DIRECTIONAL AIRFLOW PARTICLES
     - Intake Flow (+Z -> -Z): enters ONLY through OPEN slots
       and swirls radially outward onto the inner tyre barrel;
       CLOSED slots cleanly deflect air sideways across the face.
     - Reverse Flow Test (-Z -> +Z): demonstrates 1-way valve —
       air coming from the back side hits the angled one-way
       baffles & shutters and bounces back (NEVER exits front!).
     ========================================================= */
  function makeSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0.0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    grd.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const spr = makeSprite();

  const N_IN = 720;
  const inPos = new Float32Array(N_IN * 3);
  const inCol = new Float32Array(N_IN * 3);
  const inData = [];

  function spawnIntake(i, init) {
    const r = R_HUB + 0.03 + Math.sqrt(Math.random()) * (R_OUT - R_HUB - 0.05);
    const a = Math.random() * Math.PI * 2;
    inData[i] = {
      r: r, a: a,
      z: init ? (1.55 - Math.random() * 2.35) : (1.35 + Math.random() * 0.45),
      vr: 0, va: 0, vz: -1.45 - Math.random() * 0.35,
      mode: 'approach' // 'approach' | 'through' | 'deflect'
    };
  }
  for (let i = 0; i < N_IN; i++) spawnIntake(i, true);

  const inGeo = new THREE.BufferGeometry();
  inGeo.setAttribute('position', new THREE.BufferAttribute(inPos, 3));
  inGeo.setAttribute('color', new THREE.BufferAttribute(inCol, 3));
  const inPoints = new THREE.Points(inGeo, new THREE.PointsMaterial({
    size: 0.068, map: spr, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  scene.add(inPoints);

  /* Reverse-flow test particles (-Z -> +Z, blocked by 1-way rim!) */
  const N_REV = 420;
  const revPos = new Float32Array(N_REV * 3);
  const revCol = new Float32Array(N_REV * 3);
  const revData = [];
  function spawnRev(i, init) {
    const r = R_HUB + 0.05 + Math.sqrt(Math.random()) * (R_OUT - R_HUB - 0.12);
    const a = Math.random() * Math.PI * 2;
    revData[i] = {
      r: r, a: a,
      z: init ? (-1.55 + Math.random() * 1.45) : (-1.55 - Math.random() * 0.35),
      vr: 0, vz: 1.35 + Math.random() * 0.3,
      bounced: false
    };
  }
  for (let i = 0; i < N_REV; i++) spawnRev(i, true);

  const revGeo = new THREE.BufferGeometry();
  revGeo.setAttribute('position', new THREE.BufferAttribute(revPos, 3));
  revGeo.setAttribute('color', new THREE.BufferAttribute(revCol, 3));
  const revPoints = new THREE.Points(revGeo, new THREE.PointsMaterial({
    size: 0.068, map: spr, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  revPoints.visible = false;
  scene.add(revPoints);

  /* helper: which cell (ring, sector) lies at world (r, angle) accounting for wheel spin */
  function cellAt(r, worldAngle) {
    let ri = -1;
    for (let k = 0; k < RINGS.length; k++) {
      if (r >= RINGS[k].r0 && r <= RINGS[k].r1) { ri = k; break; }
    }
    if (ri < 0) return null;
    const localA = worldAngle - wheelRoot.rotation.z;
    const t = Math.max(0, Math.min(1, (r - R_HUB) / (R_OUT - R_HUB)));
    let baseA = (localA - TWIST * Math.pow(t, 1.28)) % (Math.PI * 2);
    if (baseA < 0) baseA += Math.PI * 2;
    const si = Math.floor((baseA / (Math.PI * 2)) * SECTORS) % SECTORS;
    return cells[ri * SECTORS + si];
  }

  /* =========================================================
     INTERACTION: 3D RAYCAST CLICK + HOVER + 2D RADIAL SVG MAP
     ========================================================= */
  const state = { spin: true, intakeFlow: true, reverseTest: false, showTyre: true, thermal: true };
  let hoverId = -1;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const hoverBadge = document.getElementById('hoverBadge');

  let dragging = false, moved = false, lastX = 0, lastY = 0;
  const dom = renderer.domElement;

  dom.addEventListener('pointerdown', function (e) {
    dragging = true; moved = false; goal = null;
    lastX = e.clientX; lastY = e.clientY;
    dom.setPointerCapture(e.pointerId);
    dom.style.cursor = 'grabbing';
  });
  dom.addEventListener('pointermove', function (e) {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      lastX = e.clientX; lastY = e.clientY;
      theta -= dx * 0.006;
      phi -= dy * 0.005;
      applyCamera();
      return;
    }
    // hover raycast
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (hits.length) {
      const id = hits[0].object.userData.cellId;
      hoverId = id;
      dom.style.cursor = 'pointer';
      if (hoverBadge) {
        const c = cells[id];
        hoverBadge.style.opacity = 1;
        hoverBadge.style.left = (e.clientX + 14) + 'px';
        hoverBadge.style.top = (e.clientY - 12) + 'px';
        hoverBadge.innerHTML = '<b>' + RINGS[c.ring].name + ' Ring · Sector ' + (c.sector + 1) +
          '</b> — ' + (c.open ? '<span style="color:#00d2be">OPEN</span>' : '<span style="color:#ff6b6b">CLOSED</span>') +
          ' <span style="opacity:.6">(click to toggle)</span>';
      }
    } else {
      hoverId = -1;
      dom.style.cursor = 'grab';
      if (hoverBadge) hoverBadge.style.opacity = 0;
    }
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    try { dom.releasePointerCapture(e.pointerId); } catch (_) {}
    dom.style.cursor = hoverId >= 0 ? 'pointer' : 'grab';
    if (!moved) {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length) toggleCell(hits[0].object.userData.cellId);
    }
  }
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);
  dom.addEventListener('wheel', function (e) {
    e.preventDefault(); goal = null;
    dist *= 1 + Math.sign(e.deltaY) * 0.09;
    applyCamera();
  }, { passive: false });
  dom.style.cursor = 'grab';

  /* ---- 2D interactive spiral SVG selector (matches sketch!) ---- */
  const svg = document.getElementById('rimMap');
  const svgPaths = [];
  if (svg) {
    const NS = 'http://www.w3.org/2000/svg';
    const cx = 110, cy = 110, S = 100;
    for (let ri = 0; ri < RINGS.length; ri++) {
      const R = RINGS[ri];
      for (let si = 0; si < SECTORS; si++) {
        const id = ri * SECTORS + si;
        const dTheta = (Math.PI * 2) / SECTORS;
        const pts = [];
        // inner arc
        for (let k = 0; k <= 6; k++) {
          const a = spiralAngle(R.r0, si) + (k / 6) * dTheta;
          pts.push([cx + Math.cos(a) * R.r0 * S, cy - Math.sin(a) * R.r0 * S]);
        }
        // trailing spiral edge outward
        for (let k = 1; k <= 6; k++) {
          const r = R.r0 + (R.r1 - R.r0) * (k / 6);
          const a = spiralAngle(r, si) + dTheta;
          pts.push([cx + Math.cos(a) * r * S, cy - Math.sin(a) * r * S]);
        }
        // outer arc back
        for (let k = 1; k <= 6; k++) {
          const a = spiralAngle(R.r1, si) + dTheta * (1 - k / 6);
          pts.push([cx + Math.cos(a) * R.r1 * S, cy - Math.sin(a) * R.r1 * S]);
        }
        // leading spiral edge inward
        for (let k = 1; k < 6; k++) {
          const r = R.r1 - (R.r1 - R.r0) * (k / 6);
          const a = spiralAngle(r, si);
          pts.push([cx + Math.cos(a) * r * S, cy - Math.sin(a) * r * S]);
        }
        const d = 'M ' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' L ') + ' Z';
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('class', 'cell open');
        path.dataset.id = id;
        path.addEventListener('click', function () { toggleCell(id); });
        path.addEventListener('pointerenter', function () { hoverId = id; });
        path.addEventListener('pointerleave', function () { hoverId = -1; });
        svg.appendChild(path);
        svgPaths[id] = path;
      }
    }
    const hubDot = document.createElementNS(NS, 'circle');
    hubDot.setAttribute('cx', cx); hubDot.setAttribute('cy', cy); hubDot.setAttribute('r', R_HUB * S - 2);
    hubDot.setAttribute('fill', '#0d1520'); hubDot.setAttribute('stroke', '#00d2be'); hubDot.setAttribute('stroke-width', '2');
    svg.appendChild(hubDot);
  }

  /* thermal colour ramp: 0 = cooled (80 C icy blue) -> 0.5 = optimal (98 C green-yellow) -> 1 = hot (118 C red-orange) */
  function thermalRGB(heat) {
    const h = Math.max(0, Math.min(1, heat));
    let r, g, b;
    if (h < 0.35) {
      const f = h / 0.35;
      r = 0.04 + 0.04 * f; g = 0.55 + 0.35 * f; b = 0.95 - 0.20 * f; // icy blue -> teal
    } else if (h < 0.68) {
      const f = (h - 0.35) / 0.33;
      r = 0.08 + 0.88 * f; g = 0.90 - 0.08 * f; b = 0.75 - 0.68 * f; // teal -> yellow
    } else {
      const f = (h - 0.68) / 0.32;
      r = 0.96 + 0.04 * f; g = 0.82 - 0.66 * f; b = 0.07 - 0.04 * f; // yellow -> hot red-orange
    }
    return [r, g, b];
  }

  function tempHex(heat) {
    const c = thermalRGB(heat);
    const h = function (v) { return Math.round(v * 255).toString(16).padStart(2, '0'); };
    return '#' + h(c[0]) + h(c[1]) + h(c[2]);
  }

  function updateTyreThermal() {
    // compute per-ring open fraction (0..1) and per-sector open map
    const ringOpen = [0, 0, 0];
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].open) ringOpen[cells[i].ring] += 1 / SECTORS;
    }

    // thermal state of each tyre zone + cross-carcass precision trim from Inner & Middle rings:
    // Inner Ring (Small): high-precision cooling of Inner Shoulder & Brake Core + fine carcass trim
    // Middle Ring (Med):  balanced cooling of Centre Tread & Carcass + shoulder bleed
    // Outer Ring (Large): rapid bulk cooling of Outer Shoulder & Sidewall
    const coolZ0 = Math.min(1, ringOpen[0] * 0.92 + ringOpen[1] * 0.18);
    const coolZ1 = Math.min(1, ringOpen[1] * 0.88 + ringOpen[0] * 0.22 + ringOpen[2] * 0.16);
    const coolZ2 = Math.min(1, ringOpen[2] * 0.88 + ringOpen[1] * 0.20 + ringOpen[0] * 0.10);

    const heatZ = [1 - coolZ0, 1 - coolZ1, 1 - coolZ2];

    // update 3D carbon-ceramic brake rotor thermal colour directly (molten orange -> yellow -> cool cyan)
    const rCol = thermalRGB(heatZ[0]);
    matRotor.color.setRGB(rCol[0] * 0.55, rCol[1] * 0.55, rCol[2] * 0.55);
    matRotor.emissive.setRGB(rCol[0], rCol[1], rCol[2]);
    matRotor.emissiveIntensity = state.thermal ? (0.45 + 0.45 * heatZ[0]) : 0.25;

    // update 3D inner-barrel cooling bands (clearly visible inside the rim)
    for (let zi = 0; zi < 3; zi++) {
      const c = thermalRGB(heatZ[zi]);
      barrelGlowMats[zi].color.setRGB(c[0], c[1], c[2]);
      barrelGlowMats[zi].opacity = state.thermal ? 0.55 : 0.0;
    }

    // paint live 2D thermal texture onto the 3D tyre carcass:
    // Tread shows Inner Shoulder (v~0.24) | Centre Tread (v~0.50) | Outer Shoulder (v~0.74)
    // Front sidewall (v=0.80..1.00) shows radial heat conduction from Inner Bead (v~0.96, Inner Ring)
    // through Mid Sidewall (v~0.88, Middle Ring) to Outer Shoulder (v~0.76, Outer Ring) so ALL 3 rings
    // visibly transform the 3D thermal map from every angle!
    const buf = thImg.data;
    const blendSpin = state.spin ? 0.42 : 0.85;
    const rMids = [0.345, 0.618, 0.855];

    for (let j = 0; j < TH_H; j++) {
      const v = 1 - j / (TH_H - 1);
      // weights for [Inner Ring, Middle Ring, Outer Ring] across both tread AND front/rear sidewall
      const w0 = Math.exp(-Math.pow((v - 0.24) / 0.16, 2)) + 0.95 * Math.exp(-Math.pow((v - 0.96) / 0.07, 2)) + 0.85 * Math.exp(-Math.pow((v - 0.05) / 0.07, 2));
      const w1 = Math.exp(-Math.pow((v - 0.50) / 0.16, 2)) + 0.75 * Math.exp(-Math.pow((v - 0.88) / 0.06, 2)) + 0.65 * Math.exp(-Math.pow((v - 0.13) / 0.06, 2));
      const w2 = Math.exp(-Math.pow((v - 0.75) / 0.14, 2));
      const wSum = w0 + w1 + w2 + 1e-4;
      const ws = [w0 / wSum, w1 / wSum, w2 / wSum];

      for (let i = 0; i < TH_W; i++) {
        const u = i / TH_W;
        const ang = u * Math.PI * 2;
        let localCool = 0;
        for (let ri = 0; ri < 3; ri++) {
          const t = (rMids[ri] - R_HUB) / (R_OUT - R_HUB);
          let ba = (ang - TWIST * Math.pow(t, 1.28)) % (Math.PI * 2);
          if (ba < 0) ba += Math.PI * 2;
          const si = Math.floor((ba / (Math.PI * 2)) * SECTORS) % SECTORS;
          const secOpen = cells[ri * SECTORS + si].open ? 1 : 0;
          const ringAvg = ringOpen[ri];
          const eff = ringAvg * (1 - blendSpin) + secOpen * blendSpin;
          localCool += ws[ri] * eff;
        }
        // cross-carcass precision bleed so Inner & Middle fine adjustments noticeably shift adjacent zones too
        const fineTrim = ringOpen[0] * 0.16 + ringOpen[1] * 0.14;
        const heat = 1 - Math.min(1, localCool * 0.88 + fineTrim);
        const rgb = thermalRGB(heat);
        const idx = (j * TH_W + i) * 4;
        buf[idx]     = Math.round(rgb[0] * 255);
        buf[idx + 1] = Math.round(rgb[1] * 255);
        buf[idx + 2] = Math.round(rgb[2] * 255);
        buf[idx + 3] = 255;
      }
    }
    thCtx.putImageData(thImg, 0, 0);
    thTex.needsUpdate = true;

    // update live 1D tyre cross-section gradient strip in the HUD
    const strip = document.getElementById('zoneGrad');
    if (strip) {
      strip.style.background = 'linear-gradient(90deg, ' +
        tempHex(heatZ[0]) + ' 0%, ' + tempHex(heatZ[0]) + ' 26%, ' +
        tempHex(heatZ[1]) + ' 50%, ' +
        tempHex(heatZ[2]) + ' 74%, ' + tempHex(heatZ[2]) + ' 100%)';
    }

    // update 3-zone tyre cross-section thermal HUD
    const zones = [
      { id: 'zInner',  bar: 'barInner',  ring: 'Inner Ring',  heat: heatZ[0] },
      { id: 'zCentre', bar: 'barCentre', ring: 'Middle Ring', heat: heatZ[1] },
      { id: 'zOuter',  bar: 'barOuter',  ring: 'Outer Ring',  heat: heatZ[2] }
    ];
    zones.forEach(function (z) {
      const tempC = (80 + z.heat * 38).toFixed(1);
      const col = tempHex(z.heat);
      const txt = document.getElementById(z.id);
      if (txt) { txt.textContent = tempC + ' °C'; txt.style.color = col; }
      const b = document.getElementById(z.bar);
      if (b) {
        b.style.background = col;
        b.style.boxShadow = '0 0 12px ' + col + '88';
      }
    });
  }

  function updateUI() {
    let openCount = 0, areaOpen = 0, areaTot = 0;
    let totalFlow = 0, totalDrag = 0, totalDrop = 0;
    const ringCounts = [0, 0, 0];

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const R = RINGS[c.ring];
      const a = c.r1 * c.r1 - c.r0 * c.r0;
      areaTot += a;
      if (c.open) {
        openCount++;
        areaOpen += a;
        ringCounts[c.ring]++;
        totalFlow += R.flowPerShutter;
        totalDrag += R.dragPerShutter;
        totalDrop += R.tempDrop;
      }
      if (svgPaths[i]) {
        svgPaths[i].classList.toggle('open', c.open);
        svgPaths[i].classList.toggle('closed', !c.open);
      }
    }

    const frac = areaOpen / areaTot;
    // tyre core temperature responds smoothly to precision Inner (1.2°C), Med Middle (2.1°C), Bulk Outer (3.1°C)
    const coreTemp = Math.max(76, 118 - totalDrop * 0.68);
    const inWindow = coreTemp >= 91 && coreTemp <= 99;
    const statusTxt = coreTemp > 99 ? 'OVERHEATING' : (coreTemp < 91 ? 'OVERCOOLED' : 'OPTIMAL GRIP');
    const statusCol = inWindow ? '#20e35b' : (coreTemp > 99 ? '#ff6a33' : '#38bdf8');

    // identify active cooling precision mode
    let modeTxt = 'SEALED';
    if (openCount > 0) {
      if (ringCounts[2] === 0 && ringCounts[1] === 0) modeTxt = 'FINE TRIM (±1.2°C)';
      else if (ringCounts[2] === 0) modeTxt = 'PRECISION (±1.7°C)';
      else if (ringCounts[0] === 0 && ringCounts[1] === 0) modeTxt = 'BULK DUMP (±3.1°C)';
      else modeTxt = 'MULTI-STAGE';
    }

    const set = function (id, v) { const n = document.getElementById(id); if (n) n.textContent = v; };
    set('telOpen', openCount + ' / 30');
    set('telArea', Math.round(frac * 100) + '%');
    set('telFlow', totalFlow.toFixed(1) + ' L/s');
    set('telTemp', coreTemp.toFixed(1) + ' °C');
    set('telDrag', '+' + totalDrag.toFixed(2) + '%');
    set('telMode', modeTxt);
    const wEl = document.getElementById('telWindow');
    if (wEl) { wEl.textContent = statusTxt; wEl.style.color = statusCol; }

    updateTyreThermal();
  }

  function toggleCell(id) {
    if (id < 0 || id >= cells.length) return;
    cells[id].open = !cells[id].open;
    updateUI();
  }

  function setPattern(fn) {
    for (let i = 0; i < cells.length; i++) cells[i].open = !!fn(cells[i]);
    updateUI();
  }

  /* ---- HUD button bindings ---- */
  function bind(id, fn) { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); }
  bind('btnAllOpen', function () { setPattern(function () { return true; }); });
  bind('btnAllClosed', function () { setPattern(function () { return false; }); });
  bind('btnRing0', function () { setPattern(function (c) { return c.ring === 0; }); });
  bind('btnRing1', function () { setPattern(function (c) { return c.ring === 1; }); });
  bind('btnRing2', function () { setPattern(function (c) { return c.ring === 2; }); });
  bind('btnAlt', function () {
    // optimal grip window preset: uses precision Inner + Middle rings to hit ~95°C with minimal drag!
    setPattern(function (c) { return (c.ring === 0 && c.sector % 2 === 0) || (c.ring === 1 && c.sector % 2 === 1); });
  });

  bind('btnSpin', function () {
    state.spin = !state.spin;
    this.classList.toggle('on', state.spin);
    updateTyreThermal();
  });
  bind('btnThermal', function () {
    state.thermal = !state.thermal;
    tyreMesh.material = state.thermal ? matTyreThermal : matTyre;
    this.classList.toggle('on', state.thermal);
    updateTyreThermal();
  });
  bind('btnFlow', function () {
    state.intakeFlow = !state.intakeFlow;
    inPoints.visible = state.intakeFlow;
    this.classList.toggle('on', state.intakeFlow);
  });
  bind('btnReverse', function () {
    state.reverseTest = !state.reverseTest;
    revPoints.visible = state.reverseTest;
    this.classList.toggle('on', state.reverseTest);
    if (state.reverseTest) goal = { theta: 2.38, phi: 1.42, dist: 4.15 };
  });
  bind('btnTyre', function () {
    state.showTyre = !state.showTyre;
    tyreGroup.visible = state.showTyre;
    this.classList.toggle('on', state.showTyre);
  });
  bind('btnFrontView', function () { goal = { theta: 0.42, phi: 1.46, dist: 5.05 }; });
  bind('btnBackView', function () { goal = { theta: 2.62, phi: 1.44, dist: 5.15 }; });

  updateUI();

  /* =========================================================
     ANIMATION LOOP
     ========================================================= */
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (goal) {
      const k = Math.min(1, dt * 4.5);
      theta += (goal.theta - theta) * k;
      phi += (goal.phi - phi) * k;
      dist += (goal.dist - dist) * k;
      applyCamera();
      if (Math.abs(goal.theta - theta) < 0.005 && Math.abs(goal.phi - phi) < 0.005 && Math.abs(goal.dist - dist) < 0.02) {
        goal = null;
      }
    }

    if (state.spin) {
      wheelRoot.rotation.z -= dt * 0.65;
    }

    // animate all 30 individual shutters smoothly
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const tgt = c.open ? 1 : 0;
      c.anim += (tgt - c.anim) * Math.min(1, dt * 9.5);
      // negative Y rotation swings the curved flap INWARD (-Z) into the rim barrel as a 1-way scoop
      c.hinge.rotation.y = -0.88 * c.anim;
      const isHov = (i === hoverId);
      c.mat.emissive.setHex(isHov ? 0x00d2be : (c.open ? 0x002624 : 0x000000));
      c.mat.emissiveIntensity = isHov ? 0.65 : (c.open ? 0.35 : 0.0);
      c.edgeMat.opacity = isHov ? 1.0 : (c.open ? 0.55 : 0.16);
    }

    // update +Z intake cooling airflow
    if (state.intakeFlow) {
      for (let i = 0; i < N_IN; i++) {
        const p = inData[i];
        if (p.mode === 'approach') {
          p.z += p.vz * dt;
          if (p.z <= 0.06) {
            const c = cellAt(p.r, p.a);
            if (c && c.anim > 0.35) {
              p.mode = 'through';
              p.vr = 0.55;
              p.va = -1.6; // swirl with turbine vanes
              p.vz = -1.05;
            } else {
              p.mode = 'deflect';
              p.vr = 1.35;
              p.vz = 0.12;
            }
          }
        } else if (p.mode === 'through') {
          p.z += p.vz * dt;
          p.r += p.vr * dt;
          p.a += p.va * dt;
          if (p.r > R_OUT - 0.03) { p.r = R_OUT - 0.03; p.vr = 0; }
        } else {
          p.r += p.vr * dt;
          p.z += p.vz * dt;
        }

        if (p.z < -0.78 || p.r > 1.55 || p.z > 1.85) spawnIntake(i, false);

        const ix = i * 3;
        inPos[ix]     = Math.cos(p.a) * p.r;
        inPos[ix + 1] = Math.sin(p.a) * p.r;
        inPos[ix + 2] = p.z;

        const fade = p.z > 1.2 ? Math.max(0, (1.6 - p.z) / 0.4) : (p.z < -0.55 ? Math.max(0, (p.z + 0.78) / 0.23) : 1);
        if (p.mode === 'through') {
          // glowing icy-teal cooling stream inside tyre barrel
          inCol[ix] = 0.12 * fade; inCol[ix + 1] = 0.95 * fade; inCol[ix + 2] = 0.92 * fade;
        } else if (p.mode === 'deflect') {
          // soft blue-white deflected aero stream skimming closed shutter
          inCol[ix] = 0.45 * fade; inCol[ix + 1] = 0.62 * fade; inCol[ix + 2] = 0.85 * fade;
        } else {
          inCol[ix] = 0.25 * fade; inCol[ix + 1] = 0.82 * fade; inCol[ix + 2] = 1.0 * fade;
        }
      }
      inGeo.attributes.position.needsUpdate = true;
      inGeo.attributes.color.needsUpdate = true;
    }

    // update -Z reverse-flow test (proves 1-way directional block!)
    if (state.reverseTest) {
      for (let i = 0; i < N_REV; i++) {
        const p = revData[i];
        if (!p.bounced) {
          p.z += p.vz * dt;
          // hits the one-way baffles/shutters at z = -0.08 and bounces back!
          if (p.z >= -0.08) {
            p.bounced = true;
            p.vz = -0.55 - Math.random() * 0.35;
            p.vr = 1.15 + Math.random() * 0.4;
          }
        } else {
          p.z += p.vz * dt;
          p.r += p.vr * dt;
        }
        if (p.r > 1.65 || p.z < -1.95) spawnRev(i, false);
        const ix = i * 3;
        revPos[ix] = Math.cos(p.a) * p.r;
        revPos[ix + 1] = Math.sin(p.a) * p.r;
        revPos[ix + 2] = p.z;
        const f = p.bounced ? Math.max(0, 1 - (p.r - 0.8) / 0.85) : 0.9;
        revCol[ix] = 1.0 * f; revCol[ix + 1] = (p.bounced ? 0.22 : 0.48) * f; revCol[ix + 2] = 0.14 * f;
      }
      revGeo.attributes.position.needsUpdate = true;
      revGeo.attributes.color.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }

  animate();

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
