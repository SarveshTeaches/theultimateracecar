/* =========================================================
   W11 — Wind Tunnel & ANSYS-style CFD Flow Visualisation
   Rolling-road test section, smoke-rake streamlines,
   interactive X/Z velocity contour slices with iso-lines,
   velocity-coloured tracers, Q-criterion vortex cores,
   and live DRS + freestream telemetry.
   ========================================================= */
(function () {
  'use strict';
  const W = window.W11;
  if (!W || !W.car) return;

  const scene = W.scene, camera = W.camera, renderer = W.renderer, car = W.car;

  /* ---------------- camera ---------------- */
  const target = new THREE.Vector3(0, 0.56, -0.30);
  let theta = 1.28, phi = 1.26, dist = 10.2;
  let goal = null;
  let autoOrbit = false;

  function applyCamera() {
    phi = Math.max(0.14, Math.min(Math.PI / 2 - 0.02, phi));
    dist = Math.max(3.2, Math.min(24, dist));
    camera.position.set(
      target.x + dist * Math.sin(phi) * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  }
  applyCamera();

  const el = renderer.domElement;
  let dragging = false, panning = false, lastX = 0, lastY = 0;
  const _right = new THREE.Vector3(), _up = new THREE.Vector3();

  el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.addEventListener('pointerdown', function (e) {
    dragging = true; goal = null; autoOrbit = false;
    panning = (e.button === 2 || e.button === 1 || e.shiftKey);
    lastX = e.clientX; lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
    el.style.cursor = panning ? 'move' : 'grabbing';
  });
  el.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    if (panning) {
      camera.updateMatrixWorld();
      _right.setFromMatrixColumn(camera.matrixWorld, 0);
      _up.setFromMatrixColumn(camera.matrixWorld, 1);
      const k = dist * 0.0014;
      target.addScaledVector(_right, -dx * k);
      target.addScaledVector(_up, dy * k);
      target.y = Math.max(0.1, Math.min(2.2, target.y));
    } else {
      theta -= dx * 0.0055;
      phi -= dy * 0.0045;
    }
    applyCamera();
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false; panning = false;
    try { el.releasePointerCapture(e.pointerId); } catch (_) {}
    el.style.cursor = 'grab';
  }
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.addEventListener('wheel', function (e) {
    e.preventDefault();
    goal = null;
    dist *= 1 + Math.sign(e.deltaY) * 0.09;
    applyCamera();
  }, { passive: false });
  el.style.cursor = 'grab';

  /* =========================================================
     STATE & MODES
     mode: 'cfd' (ANSYS Fluent rainbow) | 'tunnel' (laser smoke)
     ========================================================= */
  const state = {
    mode: 'cfd',
    stream: true,
    particles: true,
    vortex: true,
    sliceX: true,
    sliceZ: false,
    tunnel: true,
    drs: false,
    labels: true,
    speedKmh: 250,
    sliceXPos: 0.0,
    sliceZPos: -3.05
  };

  let drsValue = 0;
  let drsOpen = 0;

  /* =========================================================
     WIND TUNNEL TEST SECTION & ROLLING ROAD
     ========================================================= */
  const tunnelGroup = new THREE.Group();
  tunnelGroup.name = 'windTunnel';
  scene.add(tunnelGroup);

  // hide default studio ground so the rolling-road test bed owns y = 0
  if (W.ground) W.ground.visible = false;

  /* moving rolling-road belt texture */
  function makeBeltTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#0c1118';
    g.fillRect(0, 0, 512, 512);

    // brushed stainless rolling-road grain
    for (let x = 0; x < 512; x += 4) {
      g.fillStyle = (x % 8 === 0) ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.03)';
      g.fillRect(x, 0, 2, 512);
    }

    // transverse speed-reference bars (1 m spacing)
    g.fillStyle = 'rgba(0, 210, 190, 0.14)';
    g.fillRect(0, 0, 512, 4);
    g.fillStyle = 'rgba(255, 255, 255, 0.045)';
    g.fillRect(0, 128, 512, 2);
    g.fillRect(0, 256, 512, 3);
    g.fillRect(0, 384, 512, 2);

    // longitudinal centreline + track width guide rails
    g.fillStyle = 'rgba(0, 210, 190, 0.25)';
    g.fillRect(255, 0, 2, 512);
    g.fillStyle = 'rgba(255, 255, 255, 0.08)';
    g.fillRect(64, 0, 2, 512);
    g.fillRect(446, 0, 2, 512);

    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 10);
    t.anisotropy = 8;
    return t;
  }

  const beltTex = makeBeltTexture();
  const beltMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 11.4),
    new THREE.MeshStandardMaterial({
      map: beltTex, metalness: 0.45, roughness: 0.48, envMapIntensity: 0.45
    })
  );
  beltMesh.rotation.x = -Math.PI / 2;
  beltMesh.position.set(0, 0.001, -0.5);
  beltMesh.receiveShadow = true;
  tunnelGroup.add(beltMesh);

  /* outer wind-tunnel concrete/slate floor deck */
  const deckMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({
      color: 0x070a10, metalness: 0.25, roughness: 0.82, envMapIntensity: 0.2
    })
  );
  deckMesh.rotation.x = -Math.PI / 2;
  deckMesh.position.set(0, -0.004, -0.5);
  deckMesh.receiveShadow = true;
  tunnelGroup.add(deckMesh);

  /* stainless curb rails bordering the rolling-road belt */
  const railMat = new THREE.MeshStandardMaterial({ color: 0x263140, metalness: 0.85, roughness: 0.3 });
  [-1, 1].forEach(function (s) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.018, 11.4), railMat);
    curb.position.set(s * 1.80, 0.009, -0.5);
    tunnelGroup.add(curb);
  });

  /* CFD computational domain wireframe box */
  const domW = 5.4, domH = 2.55, domL = 10.8;
  const domBox = new THREE.EdgesGeometry(new THREE.BoxGeometry(domW, domH, domL));
  const domMat = new THREE.LineBasicMaterial({ color: 0x294666, transparent: true, opacity: 0.36 });
  const domWire = new THREE.LineSegments(domBox, domMat);
  domWire.position.set(0, domH / 2 + 0.002, -0.5);
  tunnelGroup.add(domWire);

  /* wind-tunnel structural portal frames (open viewing window across the car) + overhead strip lights */
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x101722, metalness: 0.6, roughness: 0.55 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x9cecff, transparent: true, opacity: 0.55 });
  [-4.9, 3.6].forEach(function (z) {
    [-1, 1].forEach(function (s) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.06, domH, 0.08), frameMat);
      col.position.set(s * (domW / 2 + 0.04), domH / 2, z);
      tunnelGroup.add(col);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(domW + 0.14, 0.06, 0.08), frameMat);
    beam.position.set(0, domH + 0.03, z);
    tunnelGroup.add(beam);
  });
  [-4.2, -1.8, 0.6, 3.0].forEach(function (z) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.06), lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, domH - 0.005, z);
    tunnelGroup.add(lamp);
  });

  /* upstream vertical smoke-rake / pitot-rake bar at z = +3.85 */
  const rakeGroup = new THREE.Group();
  const rakeMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, metalness: 0.9, roughness: 0.25 });
  const rakeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.55, 12), rakeMat);
  rakeBar.position.set(0, 0.80, 3.88);
  rakeGroup.add(rakeBar);

  // horizontal airfoil spreader bar + nozzles
  const rakeCross = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.018, 0.045), rakeMat);
  rakeCross.position.set(0, 0.06, 3.88);
  rakeGroup.add(rakeCross);

  const nozzleMat = new THREE.MeshBasicMaterial({ color: 0x6ff0e2 });
  for (let iy = 0; iy < 10; iy++) {
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 8), nozzleMat);
    noz.rotation.x = Math.PI / 2;
    noz.position.set(0, 0.09 + iy * 0.145, 3.84);
    rakeGroup.add(noz);
  }
  tunnelGroup.add(rakeGroup);

  /* =========================================================
     FLOW FIELD (analytical potential + ground-effect + wake)
     Returns local speed ratio (v / U) and writes velocity to `out`.
     ========================================================= */
  const U = 3.6;
  const OBST = [
    // monocoque + cockpit + engine cover
    { c: [0, 0.45, -0.05], r: [0.40, 0.43, 2.35], g: 2.1 },
    // nose cone
    { c: [0, 0.24, 2.02], r: [0.16, 0.14, 0.85], g: 1.9 },
    // sidepods
    { c: [0.50, 0.39, -0.35], r: [0.27, 0.27, 1.25], g: 2.2 },
    { c: [-0.50, 0.39, -0.35], r: [0.27, 0.27, 1.25], g: 2.2 },
    // front tyres
    { c: [0.79, 0.30, 1.61], r: [0.17, 0.30, 0.30], g: 2.4 },
    { c: [-0.79, 0.30, 1.61], r: [0.17, 0.30, 0.30], g: 2.4 },
    // rear tyres
    { c: [0.76, 0.30, -2.07], r: [0.21, 0.30, 0.30], g: 2.5 },
    { c: [-0.76, 0.30, -2.07], r: [0.21, 0.30, 0.30], g: 2.5 },
    // front wing
    { c: [0, 0.11, 2.70], r: [0.96, 0.09, 0.22], g: 2.3 },
    // rear wing (unloads strongly when DRS opens)
    { c: [0, 0.86, -2.55], r: [0.53, 0.12, 0.22], g: 2.5, rw: true },
    // halo + airbox roll hoop
    { c: [0, 0.86, -0.38], r: [0.24, 0.18, 0.55], g: 2.0 }
  ];

  function flowAt(x, y, z, out) {
    let vx = 0, vy = 0, vz = -U;
    let stag = 0;

    for (let i = 0; i < OBST.length; i++) {
      const o = OBST[i];
      const qx = (x - o.c[0]) / o.r[0];
      const qy = (y - o.c[1]) / o.r[1];
      const qz = (z - o.c[2]) / o.r[2];

      const rho2 = qx * qx + qy * qy + qz * qz;
      if (rho2 > 36) continue;
      const rho = rho2 < 1 ? 1 : Math.sqrt(rho2);

      const r3 = rho * rho * rho;
      const r5 = r3 * rho * rho;

      const G = o.g * (o.rw ? (1 - 0.64 * drsOpen) : 1);
      const px = G * 3 * U * qx * qz / (2 * r5);
      const py = G * 3 * U * qy * qz / (2 * r5);
      const pz = -G * (U / 2) * (1 / r3 - 3 * qz * qz / r5);

      vx += px;
      vy += py;
      vz += pz;

      // stagnation deceleration right in front of leading surfaces
      if (qz > 0.45 && rho < 1.85) {
        const s = (1 - (rho - 1) / 0.85) * Math.min(1, (qz - 0.45) / 0.55);
        stag = Math.max(stag, s * (o.rw ? (1 - 0.6 * drsOpen) : 1));
      }
    }

    // ground plane boundary
    if (y < 0.24) vy += (0.24 - y) * 2.4;

    // front-wing suction jet underneath
    if (y < 0.16 && Math.abs(x) < 0.96 && z > 2.30 && z < 2.86) {
      const f = (1 - Math.abs(z - 2.62) / 0.30) * (1 - y / 0.16);
      vz -= Math.max(0, f) * 2.5;
    }

    // ground-effect underfloor venturi acceleration
    if (y < 0.24 && Math.abs(x) < 0.84 && z < 1.65 && z > -2.35) {
      const f = (1 - y / 0.24) * (1 - Math.abs(x) / 0.92);
      vz -= Math.max(0, f) * 2.45;
    }

    // diffuser upwash & expansion
    if (z < -1.95 && z > -3.15 && y < 0.58 && Math.abs(x) < 0.72) {
      const f = (1 - Math.abs(z + 2.55) / 0.65) * (1 - Math.abs(x) / 0.76);
      vy += Math.max(0, f) * 0.95;
      vz -= Math.max(0, f) * 0.85;
    }

    // coke-bottle inwash toward the rear
    if (z < -0.7 && z > -2.2 && y < 0.68 && Math.abs(x) > 0.22 && Math.abs(x) < 0.92) {
      vx -= Math.sign(x) * 0.42 * (1 - Math.abs(z + 1.45) / 0.8);
    }

    // rear-wing suction + downwash (collapses with DRS)
    if (z < -2.35 && y > 0.30 && y < 1.48 && Math.abs(x) < 0.78) {
      const f = Math.min(1, (-2.35 - z) / 0.95) * (1 - Math.abs(y - 0.86) / 0.62);
      vy += Math.max(0, f) * 1.10 * (1 - 0.78 * drsOpen); // upwash behind wing
      // high-speed suction over the wing underside
      if (z > -2.78 && y > 0.68 && y < 0.95 && Math.abs(x) < 0.54) {
        vz -= 1.85 * (1 - 0.72 * drsOpen);
      }
    }

    // turbulent low-velocity wake behind car & tyres
    let wakeDeficit = 0;
    if (z < -2.42) {
      const dz = -2.42 - z;
      const spread = 0.65 + dz * 0.20;
      const hWake = (1.12 - 0.28 * drsOpen) + dz * 0.10;
      if (Math.abs(x) < spread && y < hWake) {
        const fx = 1 - Math.pow(Math.abs(x) / spread, 2);
        const fy = 1 - Math.pow(Math.max(0, y - 0.35) / Math.max(0.2, hWake - 0.35), 2);
        const fz = Math.exp(-dz * 0.24);
        wakeDeficit = Math.max(0, fx * fy * fz) * (0.64 - 0.28 * drsOpen);
        vx += Math.sin(z * 3.4 + y * 5.2) * wakeDeficit * 0.95;
        vy += Math.cos(z * 2.9 - y * 4.4) * wakeDeficit * 0.75;
      }
    }

    // tyre wakes (behind front & rear tyres)
    [1, -1].forEach(function (s) {
      if (z < 1.35 && z > -0.8 && Math.abs(x - s * 0.82) < 0.26 && y < 0.62) {
        const fw = (1 - Math.abs(x - s * 0.82) / 0.26) * Math.exp(-(1.35 - z) * 0.75) * 0.48;
        wakeDeficit = Math.max(wakeDeficit, fw);
      }
      if (z < -2.32 && Math.abs(x - s * 0.78) < 0.32 && y < 0.66) {
        const fw = (1 - Math.abs(x - s * 0.78) / 0.32) * Math.exp(-(-2.32 - z) * 0.5) * 0.56;
        wakeDeficit = Math.max(wakeDeficit, fw);
      }
    });

    const damp = Math.max(0.18, 1 - stag * 0.72 - wakeDeficit);
    vx *= damp; vy *= damp; vz *= damp;

    const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
    const maxSp = U * 1.82;
    if (sp > maxSp) { const k = maxSp / sp; vx *= k; vy *= k; vz *= k; }

    out[0] = vx; out[1] = vy; out[2] = vz;
    return Math.min(maxSp, sp);
  }

  /* ---------------- ANSYS Fluent Rainbow / Turbo Colormap ---------------- */
  const ANSYS_RAMP = [
    [0.00, 0x0b1f75], // 0%   deep blue (stagnation / wake core)
    [0.18, 0x0066ff], // 18%  royal blue
    [0.36, 0x00d9ff], // 36%  cyan
    [0.54, 0x20e35b], // 54%  green (freestream U_inf)
    [0.74, 0xffd014], // 74%  yellow
    [0.90, 0xff5a00], // 90%  orange
    [1.00, 0xff1122]  // 100% red (peak suction)
  ];

  const TUNNEL_RAMP = [
    [0.00, 0x2a4560],
    [0.45, 0x9ad7e6],
    [0.78, 0xdff8ff],
    [1.00, 0xffffff]
  ];

  const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _co = new THREE.Color();

  function colorFromRamp(t, ramp) {
    t = Math.max(0, Math.min(1, t));
    for (let i = 0; i < ramp.length - 1; i++) {
      const a = ramp[i], b = ramp[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const f = (t - a[0]) / (b[0] - a[0]);
        _c1.setHex(a[1]); _c2.setHex(b[1]);
        _co.copy(_c1).lerp(_c2, f);
        return _co;
      }
    }
    _co.setHex(ramp[ramp.length - 1][1]);
    return _co;
  }

  function speedColor(sp) {
    // map speed [0.4 .. U*1.72] -> [0 .. 1] so freestream U lands in green (~0.52)
    const t = (sp - 0.35) / (U * 1.72 - 0.35);
    return colorFromRamp(t, state.mode === 'cfd' ? ANSYS_RAMP : TUNNEL_RAMP);
  }

  /* =========================================================
     INTERACTIVE ANSYS CONTOUR CUT-PLANES (X-Slice & Z-Slice)
     Renders a high-res 2D velocity contour map with crisp
     iso-velocity contour lines onto a translucent plane.
     ========================================================= */
  const sliceGroup = new THREE.Group();
  scene.add(sliceGroup);

  function createSliceCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return { canvas: c, ctx: c.getContext('2d'), img: c.getContext('2d').createImageData(w, h), tex: tex };
  }

  const SX_W = 192, SX_H = 68;
  const xSliceData = createSliceCanvas(SX_W, SX_H);
  const xSliceMat = new THREE.MeshBasicMaterial({
    map: xSliceData.tex, transparent: true, opacity: 0.72,
    side: THREE.DoubleSide, depthWrite: false
  });
  const xSliceMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.05), xSliceMat);
  xSliceMesh.rotation.y = Math.PI / 2;
  xSliceMesh.position.set(0, 1.03, -0.55);
  xSliceMesh.renderOrder = 2;
  sliceGroup.add(xSliceMesh);

  // thin border frame around X-slice
  const xBorder = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(8.6, 2.05)),
    new THREE.LineBasicMaterial({ color: 0x00d2be, transparent: true, opacity: 0.45 })
  );
  xSliceMesh.add(xBorder);

  const SZ_W = 96, SZ_H = 68;
  const zSliceData = createSliceCanvas(SZ_W, SZ_H);
  const zSliceMat = new THREE.MeshBasicMaterial({
    map: zSliceData.tex, transparent: true, opacity: 0.76,
    side: THREE.DoubleSide, depthWrite: false
  });
  const zSliceMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.95), zSliceMat);
  zSliceMesh.position.set(0, 0.98, state.sliceZPos);
  zSliceMesh.renderOrder = 2;
  sliceGroup.add(zSliceMesh);

  const zBorder = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.4, 1.95)),
    new THREE.LineBasicMaterial({ color: 0xffb340, transparent: true, opacity: 0.55 })
  );
  zSliceMesh.add(zBorder);

  function fillSlicePixel(buf, idx, sp, isInsideCar) {
    if (isInsideCar) {
      buf[idx] = 8; buf[idx + 1] = 12; buf[idx + 2] = 18; buf[idx + 3] = 20;
      return;
    }
    const t = Math.max(0, Math.min(1, (sp - 0.35) / (U * 1.72 - 0.35)));
    const c = colorFromRamp(t, state.mode === 'cfd' ? ANSYS_RAMP : TUNNEL_RAMP);

    // crisp ANSYS iso-contour bands (14 discrete levels with thin dark isolines)
    const levels = 14;
    const f = t * levels;
    const frac = f - Math.floor(f);
    const iso = (frac < 0.07 || frac > 0.93) ? 0.62 : 1.0;

    // emphasize flow disturbance (keep freestream subtle so the car reads clearly)
    const dev = Math.min(1, Math.abs(sp - U) / (U * 0.42));
    const alpha = state.mode === 'cfd'
      ? Math.round((0.15 + 0.72 * dev) * 255)
      : Math.round((0.08 + 0.52 * dev) * 255);

    buf[idx]     = Math.round(c.r * 255 * iso);
    buf[idx + 1] = Math.round(c.g * 255 * iso);
    buf[idx + 2] = Math.round(c.b * 255 * iso);
    buf[idx + 3] = alpha;
  }

  function insideCarApprox(x, y, z) {
    for (let i = 0; i < OBST.length; i++) {
      const o = OBST[i];
      const qx = (x - o.c[0]) / (o.r[0] * 0.92);
      const qy = (y - o.c[1]) / (o.r[1] * 0.92);
      const qz = (z - o.c[2]) / (o.r[2] * 0.92);
      if (qx * qx + qy * qy + qz * qz < 0.85) return true;
    }
    return false;
  }

  function updateXSlice() {
    xSliceMesh.visible = state.sliceX;
    if (!state.sliceX) return;
    xSliceMesh.position.x = state.sliceXPos;
    const v = [0, 0, 0];
    const d = xSliceData.img.data;
    const x = state.sliceXPos;

    for (let j = 0; j < SX_H; j++) {
      const y = 2.055 - (j / (SX_H - 1)) * 2.05; // top -> bottom
      for (let i = 0; i < SX_W; i++) {
        // plane rotated +90 deg about Y: local +X maps to world -Z
        const z = 3.75 - (i / (SX_W - 1)) * 8.6;
        const sp = flowAt(x, y, z, v);
        fillSlicePixel(d, (j * SX_W + i) * 4, sp, insideCarApprox(x, y, z));
      }
    }
    xSliceData.ctx.putImageData(xSliceData.img, 0, 0);
    xSliceData.tex.needsUpdate = true;
  }

  function updateZSlice() {
    zSliceMesh.visible = state.sliceZ;
    if (!state.sliceZ) return;
    zSliceMesh.position.z = state.sliceZPos;
    const v = [0, 0, 0];
    const d = zSliceData.img.data;
    const z = state.sliceZPos;

    for (let j = 0; j < SZ_H; j++) {
      const y = 1.955 - (j / (SZ_H - 1)) * 1.95;
      for (let i = 0; i < SZ_W; i++) {
        const x = -1.70 + (i / (SZ_W - 1)) * 3.40;
        const sp = flowAt(x, y, z, v);
        fillSlicePixel(d, (j * SZ_W + i) * 4, sp, insideCarApprox(x, y, z));
      }
    }
    zSliceData.ctx.putImageData(zSliceData.img, 0, 0);
    zSliceData.tex.needsUpdate = true;
  }

  /* =========================================================
     STREAMLINES (smoke-rake seeded + multi-plane ribbons)
     ========================================================= */
  const streamGroup = new THREE.Group();
  scene.add(streamGroup);

  function buildStreamlines() {
    const pos = [], col = [];
    const v = [0, 0, 0], v2 = [0, 0, 0];
    const STEPS = 360, H = 0.028;

    const seeds = [];
    // dense central smoke-rake curtain (10 vertical nozzles at x = 0)
    for (let iy = 0; iy < 10; iy++) {
      seeds.push([0.0, 0.09 + iy * 0.145, 3.82]);
    }
    // symmetric 3D grid across the car width
    const xs = [-1.25, -0.82, -0.42, 0.42, 0.82, 1.25];
    const ys = [0.08, 0.28, 0.56, 0.90, 1.24];
    for (let ix = 0; ix < xs.length; ix++) {
      for (let iy = 0; iy < ys.length; iy++) {
        seeds.push([xs[ix], ys[iy], 3.82]);
      }
    }
    // low underfloor ground-effect streamlines
    for (let ix = -2; ix <= 2; ix++) {
      seeds.push([ix * 0.28, 0.045, 3.55]);
    }

    for (let s = 0; s < seeds.length; s++) {
      let x = seeds[s][0], y = seeds[s][1], z = seeds[s][2];
      let px = x, py = y, pz = z;

      for (let n = 0; n < STEPS; n++) {
        flowAt(x, y, z, v);
        const xm = x + v[0] * H * 0.5, ym = y + v[1] * H * 0.5, zm = z + v[2] * H * 0.5;
        const sp = flowAt(xm, ym, zm, v2);

        x += v2[0] * H; y += v2[1] * H; z += v2[2] * H;
        if (y < 0.02) y = 0.02;

        pos.push(px, py, pz, x, y, z);
        const c = speedColor(sp);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);

        px = x; py = y; pz = z;
        if (z < -4.9 || Math.abs(x) > 3.6) break;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true,
      opacity: state.mode === 'cfd' ? 0.72 : 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    streamGroup.add(new THREE.LineSegments(geo, mat));
  }

  function rebuildStreamlines() {
    while (streamGroup.children.length) {
      const c = streamGroup.children.pop();
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    }
    buildStreamlines();
  }

  /* =========================================================
     VELOCITY-COLOURED FLOW TRACERS (PARTICLES)
     ========================================================= */
  const PCOUNT = 2400;
  const pPos = new Float32Array(PCOUNT * 3);
  const pCol = new Float32Array(PCOUNT * 3);
  const pAge = new Float32Array(PCOUNT);

  function respawn(i, initial) {
    // bias 25% of tracers onto the central smoke rake so it looks like a real wind-tunnel laser sheet
    if (i < PCOUNT * 0.25) {
      pPos[i * 3 + 0] = (Math.random() - 0.5) * 0.08;
      pPos[i * 3 + 1] = 0.06 + Math.random() * 1.42;
    } else {
      pPos[i * 3 + 0] = (Math.random() - 0.5) * 3.1;
      pPos[i * 3 + 1] = 0.05 + Math.random() * 1.50;
    }
    pPos[i * 3 + 2] = initial ? (Math.random() * 8.6 - 4.7) : 3.82 + Math.random() * 0.35;
    pAge[i] = 0;
  }
  for (let i = 0; i < PCOUNT; i++) respawn(i, true);

  function dotTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0.0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    grd.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(32, 32, 32, 0, 6.283); g.fill();
    return new THREE.CanvasTexture(c);
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const pMat = new THREE.PointsMaterial({
    size: 0.078, map: dotTexture(), vertexColors: true,
    transparent: true, opacity: 0.92,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
  });

  const particles = new THREE.Points(pGeo, pMat);
  particles.renderOrder = 4;
  scene.add(particles);

  /* =========================================================
     Q-CRITERION VORTEX CORES
     ========================================================= */
  const vortexGroup = new THREE.Group();
  scene.add(vortexGroup);

  function addVortex(x0, y0, z0, len, r0, r1, turns, dx, dy, c0, c1) {
    const pts = [];
    const N = 160;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const a = t * turns * Math.PI * 2;
      const r = r0 + (r1 - r0) * Math.pow(t, 0.85);
      pts.push(new THREE.Vector3(
        x0 + Math.sin(a) * r + dx * t * t,
        y0 + Math.cos(a) * r * 0.78 + dy * t * t,
        z0 - len * t
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 220, 0.011, 6, false);

    // vertex-colour gradient along vortex length (intense orange-yellow core -> fading cyan tail)
    const nV = geo.attributes.position.count;
    const cols = new Float32Array(nV * 3);
    const aCol = new THREE.Color(c0), bCol = new THREE.Color(c1), tmpC = new THREE.Color();
    for (let i = 0; i < nV; i++) {
      const z = geo.attributes.position.getZ(i);
      const t = Math.max(0, Math.min(1, (z0 - z) / len));
      tmpC.copy(aCol).lerp(bCol, t);
      cols[i * 3] = tmpC.r; cols[i * 3 + 1] = tmpC.g; cols[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    vortexGroup.add(mesh);
    return mesh;
  }

  const rearVortices = [];
  function buildVortices() {
    while (vortexGroup.children.length) {
      const c = vortexGroup.children.pop();
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    }
    rearVortices.length = 0;
    const cfd = state.mode === 'cfd';
    [1, -1].forEach(function (s) {
      // front wing endplate outwash vortices
      addVortex(s * 0.93, 0.14, 2.70, 3.1, 0.018, 0.25, 7.5, -s * 0.18, 0.12,
        cfd ? 0xff9b1a : 0xd0f8ff, cfd ? 0x00b7ff : 0x5ab8cc);
      // Y250 vortex sealing the floor edge
      addVortex(s * 0.245, 0.20, 2.40, 4.3, 0.022, 0.19, 9.5, s * 0.10, 0.06,
        cfd ? 0xff4222 : 0xffffff, cfd ? 0x22e564 : 0x6ff0e2);
      // rear wing tip vortex
      rearVortices.push(addVortex(s * 0.52, 0.88, -2.54, 2.3, 0.018, 0.28, 5.5, s * 0.06, -0.05,
        cfd ? 0xffcc1a : 0xe4fcff, cfd ? 0x0077ff : 0x62b0c8));
    });
  }

  /* =========================================================
     LABELS
     ========================================================= */
  const LABELS = [
    { t: 'Front wing', p: [0.62, 0.16, 2.78] },
    { t: 'Y250 vortex', p: [0.34, 0.36, 2.20] },
    { t: 'Bargeboards', p: [0.64, 0.46, 1.10] },
    { t: 'Floor seal', p: [0.84, 0.10, -0.70] },
    { t: 'Coke bottle', p: [0.50, 0.62, -1.30] },
    { t: 'Diffuser', p: [0.0, 0.16, -2.72] },
    { t: 'Rear wing', p: [0.0, 1.08, -2.60] },
    { t: 'Turbulent wake', p: [0.0, 0.82, -3.90] }
  ];

  const labelLayer = document.getElementById('labels');
  const labelEls = LABELS.map(function (L) {
    const wrap = document.createElement('div');
    wrap.className = 'lbl';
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
      L.el.style.left = ((_v.x * 0.5 + 0.5) * w) + 'px';
      L.el.style.top = ((-_v.y * 0.5 + 0.5) * h) + 'px';
      L.el.style.opacity = 1;
    }
  }

  /* =========================================================
     TELEMETRY & COLORBAR HUD UPDATES
     ========================================================= */
  function updateTelemetry() {
    const vMs = state.speedKmh / 3.6;
    const rho = 1.225;
    const A = 1.48; // reference frontal area (m^2)
    const q = 0.5 * rho * vMs * vMs;
    const cl = state.drs ? 3.24 : 3.86;
    const cd = state.drs ? 0.88 : 1.04;
    const downforceKn = (q * A * cl) / 1000;
    const dragKn = (q * A * cd) / 1000;
    const ld = cl / cd;
    const reM = (rho * vMs * 5.63 / 1.81e-5) / 1e6;

    const set = function (id, txt) { const n = document.getElementById(id); if (n) n.textContent = txt; };
    set('valSpeed', state.speedKmh + ' km/h (' + vMs.toFixed(1) + ' m/s)');
    set('telDF', downforceKn.toFixed(2) + ' kN');
    set('telDrag', dragKn.toFixed(2) + ' kN');
    set('telLD', ld.toFixed(2));
    set('telRe', reM.toFixed(1) + 'M');
    set('telQ', (q / 1000).toFixed(2) + ' kPa');
    set('telMode', state.drs ? 'DRS OPEN' : 'HIGH DF');

    // scale colorbar tick labels to current freestream velocity
    const vMax = vMs * 1.72;
    set('cbMax', vMax.toFixed(0));
    set('cbHi', (vMax * 0.75).toFixed(0));
    set('cbMid', (vMax * 0.50).toFixed(0));
    set('cbLo', (vMax * 0.25).toFixed(0));
    set('cbMin', '0');

    const bar = document.getElementById('cbBar');
    if (bar) {
      bar.classList.toggle('tunnel', state.mode === 'tunnel');
    }
  }

  /* =========================================================
     UI BINDINGS
     ========================================================= */
  function toggle(id, key, apply) {
    const b = document.getElementById(id);
    if (!b) return;
    b.addEventListener('click', function () {
      state[key] = !state[key];
      b.classList.toggle('on', state[key]);
      if (apply) apply(state[key]);
    });
  }

  toggle('btnStream', 'stream', function (v) { streamGroup.visible = v; });
  toggle('btnParticles', 'particles', function (v) { particles.visible = v; });
  toggle('btnVortex', 'vortex', function (v) { vortexGroup.visible = v; });
  toggle('btnSliceX', 'sliceX', function () { updateXSlice(); });
  toggle('btnSliceZ', 'sliceZ', function () { updateZSlice(); });
  toggle('btnTunnel', 'tunnel', function (v) { tunnelGroup.visible = v; });
  toggle('btnLabels', 'labels', function () {});

  const btnDrs = document.getElementById('btnDrs');
  if (btnDrs) {
    btnDrs.addEventListener('click', function () {
      state.drs = !state.drs;
      btnDrs.classList.toggle('on', state.drs);
      drsOpen = state.drs ? 1 : 0;
      rebuildStreamlines();
      updateXSlice();
      updateZSlice();
      updateTelemetry();
    });
  }

  function setMode(m) {
    state.mode = m;
    const bC = document.getElementById('btnModeCfd');
    const bT = document.getElementById('btnModeTunnel');
    if (bC) bC.classList.toggle('on', m === 'cfd');
    if (bT) bT.classList.toggle('on', m === 'tunnel');
    pMat.size = m === 'cfd' ? 0.078 : 0.125;
    pMat.opacity = m === 'cfd' ? 0.92 : 0.85;
    xSliceMat.opacity = m === 'cfd' ? 0.72 : 0.34;
    zSliceMat.opacity = m === 'cfd' ? 0.76 : 0.40;
    rebuildStreamlines();
    buildVortices();
    updateXSlice();
    updateZSlice();
    updateTelemetry();
  }
  const bCfd = document.getElementById('btnModeCfd');
  const bTun = document.getElementById('btnModeTunnel');
  if (bCfd) bCfd.addEventListener('click', function () { setMode('cfd'); });
  if (bTun) bTun.addEventListener('click', function () { setMode('tunnel'); });

  const speedRange = document.getElementById('rngSpeed');
  if (speedRange) {
    speedRange.addEventListener('input', function () {
      state.speedKmh = +this.value;
      updateTelemetry();
    });
  }

  const sliceXRange = document.getElementById('rngSliceX');
  if (sliceXRange) {
    sliceXRange.addEventListener('input', function () {
      state.sliceXPos = +this.value;
      const lbl = document.getElementById('valSliceX');
      if (lbl) lbl.textContent = (state.sliceXPos >= 0 ? '+' : '') + state.sliceXPos.toFixed(2) + ' m';
      if (!state.sliceX) {
        state.sliceX = true;
        const b = document.getElementById('btnSliceX');
        if (b) b.classList.add('on');
      }
      updateXSlice();
    });
  }

  const sliceZRange = document.getElementById('rngSliceZ');
  if (sliceZRange) {
    sliceZRange.addEventListener('input', function () {
      state.sliceZPos = +this.value;
      const lbl = document.getElementById('valSliceZ');
      if (lbl) lbl.textContent = (state.sliceZPos >= 0 ? '+' : '') + state.sliceZPos.toFixed(2) + ' m';
      if (!state.sliceZ) {
        state.sliceZ = true;
        const b = document.getElementById('btnSliceZ');
        if (b) b.classList.add('on');
      }
      updateZSlice();
    });
  }

  /* camera preset buttons */
  const VIEWS = {
    camHero:   { theta: 1.28, phi: 1.26, dist: 10.2, tx: 0, ty: 0.56, tz: -0.30 },
    camSide:   { theta: 1.57, phi: 1.48, dist: 8.6,  tx: 0, ty: 0.65, tz: -0.45 },
    camWake:   { theta: 2.58, phi: 1.24, dist: 6.8,  tx: 0, ty: 0.62, tz: -2.10 },
    camTop:    { theta: 0.02, phi: 0.18, dist: 10.6, tx: 0, ty: 0.40, tz: -0.35 }
  };
  const camButtons = Object.keys(VIEWS).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  function setActiveCam(activeId) {
    camButtons.forEach(function (b) { b.classList.toggle('on', b.id === activeId); });
  }
  setActiveCam('camHero');
  Object.keys(VIEWS).forEach(function (id) {
    const b = document.getElementById(id);
    if (b) {
      b.addEventListener('click', function () {
        // normalize theta so camera takes shortest angular path
        const g = VIEWS[id];
        const twoPi = Math.PI * 2;
        while (theta - g.theta > Math.PI) theta -= twoPi;
        while (theta - g.theta < -Math.PI) theta += twoPi;
        goal = g;
        setActiveCam(id);
      });
    }
  });

  /* initial build */
  rebuildStreamlines();
  buildVortices();
  updateXSlice();
  updateZSlice();
  updateTelemetry();

  /* =========================================================
     LOOP
     ========================================================= */
  const clock = new THREE.Clock();
  const tmp = [0, 0, 0];

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    // smooth camera presets
    if (goal) {
      const k = Math.min(1, dt * 4.5);
      theta += (goal.theta - theta) * k;
      phi += (goal.phi - phi) * k;
      dist += (goal.dist - dist) * k;
      target.x += (goal.tx - target.x) * k;
      target.y += (goal.ty - target.y) * k;
      target.z += (goal.tz - target.z) * k;
      applyCamera();
      if (Math.abs(goal.theta - theta) < 0.004 &&
          Math.abs(goal.phi - phi) < 0.004 &&
          Math.abs(goal.dist - dist) < 0.02 &&
          Math.abs(goal.tx - target.x) < 0.01 &&
          Math.abs(goal.ty - target.y) < 0.01 &&
          Math.abs(goal.tz - target.z) < 0.01) {
        goal = null;
      }
    }

    // scroll rolling-road belt rearward proportional to wind speed
    const speedFactor = state.speedKmh / 250;
    beltTex.offset.y -= dt * 2.2 * speedFactor;

    // DRS animation
    const targetDrs = state.drs ? 1 : 0;
    drsValue += (targetDrs - drsValue) * Math.min(1, dt * 6);
    if (W.rearWing && W.rearWing.flap) W.rearWing.flap.rotation.x = -0.50 * drsValue;
    if (W.drs && W.drs.pivot) W.drs.pivot.rotation.x = -W.drs.max * drsValue;
    for (let i = 0; i < rearVortices.length; i++) {
      rearVortices[i].material.opacity = 0.62 * (1 - 0.74 * drsValue);
    }

    // velocity-coloured flow particles
    if (state.particles) {
      const step = dt * 0.68 * speedFactor;
      for (let i = 0; i < PCOUNT; i++) {
        const ix = i * 3;
        const x = pPos[ix], y = pPos[ix + 1], z = pPos[ix + 2];

        const sp = flowAt(x, y, z, tmp);
        pPos[ix]     += tmp[0] * step;
        pPos[ix + 1] += tmp[1] * step;
        pPos[ix + 2] += tmp[2] * step;

        const c = speedColor(sp);
        const fade = Math.min(1, pAge[i] * 5) * (z < -4.0 ? Math.max(0, 1 - (-4.0 - z) / 0.9) : 1);
        pCol[ix]     = c.r * fade;
        pCol[ix + 1] = c.g * fade;
        pCol[ix + 2] = c.b * fade;

        pAge[i] += dt;
        if (pPos[ix + 2] < -4.9 || pPos[ix + 1] < 0.015 || Math.abs(pPos[ix]) > 3.2 || pAge[i] > 5.5) {
          respawn(i, false);
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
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

  /* debug / capture helpers */
  W.aero = {
    state: state,
    setMode: setMode,
    setDrs: function (v) {
      state.drs = !!v;
      drsValue = v ? 1 : 0;
      drsOpen = drsValue;
      if (btnDrs) btnDrs.classList.toggle('on', state.drs);
      if (W.drs && W.drs.pivot) W.drs.pivot.rotation.x = -W.drs.max * drsValue;
      rebuildStreamlines();
      updateXSlice();
      updateZSlice();
      updateTelemetry();
    },
    setSlices: function (sx, sz, xPos, zPos) {
      state.sliceX = !!sx;
      state.sliceZ = !!sz;
      if (xPos !== undefined) state.sliceXPos = xPos;
      if (zPos !== undefined) state.sliceZPos = zPos;
      updateXSlice();
      updateZSlice();
    },
    setView: function (t, p, d, tx, ty, tz) {
      goal = null;
      theta = t; phi = p; dist = d;
      if (tx !== undefined) target.set(tx, ty, tz);
      applyCamera();
    }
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
