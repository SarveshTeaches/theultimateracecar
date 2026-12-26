/* =========================================================
   W11-X concept: bare-carbon body, ground-effect venturi
   floor, fighter canopy visor, 2026 three-element active
   rear wing and SF-26 Flick Tail Mode (FTM) exhaust winglet.
   ========================================================= */
(function () {
  'use strict';
  const W = window.W11;
  if (!W || !W.car) return;
  if (!window.W11Parts) return;

  const scene = W.scene, camera = W.camera, renderer = W.renderer, car = W.car;

  /* ---------------- free camera ----------------
     Left-drag orbit (full sphere) · right/middle/shift-drag pan ·
     scroll dolly · WASD/arrows fly · Q/E down/up · Reset home. */
  const target = new THREE.Vector3(0, 0.52, -0.05);
  const HOME = { theta: 1.06, phi: 1.24, dist: 9.3, tx: 0, ty: 0.52, tz: -0.05 };
  let theta = HOME.theta, phi = HOME.phi, dist = HOME.dist;
  let goal = null, dragging = false, panning = false, lastX = 0, lastY = 0;
  const keys = {};

  /* soft fill from below so the underside is readable when orbiting under */
  const underLight = new THREE.PointLight(0xbfd8ff, 0, 10, 2);
  underLight.position.set(0, -1.6, -0.3);
  scene.add(underLight);
  const underDir = new THREE.DirectionalLight(0xdfe9ff, 0);
  underDir.position.set(0.4, -1, 0.35);
  scene.add(underDir);
  scene.add(underDir.target);

  const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _fwd = new THREE.Vector3();

  function applyCamera() {
    phi = Math.max(0.02, Math.min(Math.PI - 0.02, phi));
    dist = Math.max(0.6, Math.min(80, dist));
    camera.position.set(
      target.x + dist * Math.sin(phi) * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();

    const below = camera.position.y < 0.04;
    if (W.ground) W.ground.visible = !below;
    car.traverse(function (o) {
      if (o.name === 'contactShadow') o.visible = !below;
    });
    underLight.intensity = below ? 5.5 : 0;
    underDir.intensity = below ? 1.9 : 0;
  }
  applyCamera();

  function panBy(dx, dy) {
    _right.setFromMatrixColumn(camera.matrixWorld, 0);
    _up.setFromMatrixColumn(camera.matrixWorld, 1);
    const k = dist * 0.0016;
    target.addScaledVector(_right, -dx * k);
    target.addScaledVector(_up, dy * k);
    applyCamera();
  }

  const el = renderer.domElement;
  el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.addEventListener('pointerdown', function (e) {
    dragging = true; goal = null;
    panning = (e.button === 2 || e.button === 1 || e.shiftKey);
    lastX = e.clientX; lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
    el.style.cursor = panning ? 'move' : 'grabbing';
  });
  el.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    if (panning) panBy(dx, dy);
    else {
      theta -= dx * 0.0055;
      phi -= dy * 0.0045;
      applyCamera();
    }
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
    dist *= 1 + Math.sign(e.deltaY) * 0.09;
    applyCamera();
  }, { passive: false });
  el.style.cursor = 'grab';

  window.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) !== -1) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { for (const k in keys) keys[k] = false; });

  function flyStep(dt) {
    const speed = (keys.ShiftLeft || keys.ShiftRight ? 6.5 : 2.6) * dt;
    _fwd.setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(-1);
    _right.setFromMatrixColumn(camera.matrixWorld, 0);
    _up.setFromMatrixColumn(camera.matrixWorld, 1);
    let moved = false;
    if (keys.KeyW) { target.addScaledVector(_fwd, speed); moved = true; }
    if (keys.KeyS) { target.addScaledVector(_fwd, -speed); moved = true; }
    if (keys.KeyA) { target.addScaledVector(_right, -speed); moved = true; }
    if (keys.KeyD) { target.addScaledVector(_right, speed); moved = true; }
    if (keys.KeyE || keys.Space) { target.addScaledVector(_up, speed); moved = true; }
    if (keys.KeyQ) { target.addScaledVector(_up, -speed); moved = true; }
    if (moved) { goal = null; applyCamera(); }
  }

  /* arrow keys turn the car itself: left/right yaw, up/down pitch */
  function turnStep(dt) {
    const yaw = 1.7 * dt;
    const pitch = 1.0 * dt;
    let turned = false;
    if (keys.ArrowLeft) { car.rotation.y += yaw; turned = true; }
    if (keys.ArrowRight) { car.rotation.y -= yaw; turned = true; }
    if (keys.ArrowUp) { car.rotation.x = Math.max(-0.7, car.rotation.x - pitch); turned = true; }
    if (keys.ArrowDown) { car.rotation.x = Math.min(0.7, car.rotation.x + pitch); turned = true; }
    return turned;
  }

  /* =========================================================
     MATERIALS
     ========================================================= */
  const mats = {
    carbon: W11Parts.carbon(),
    matte: W11Parts.matteCarbon(),
    tyre: new THREE.MeshStandardMaterial({
      color: 0x090a0c, metalness: 0.0, roughness: 0.95, envMapIntensity: 0.10
    }),
    metal: new THREE.MeshStandardMaterial({
      color: 0x2a3037, metalness: 0.9, roughness: 0.34, envMapIntensity: 0.5
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x071018, metalness: 0.6, roughness: 0.06,
      transparent: true, opacity: 0.55, envMapIntensity: 1.4
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x0a0c10, metalness: 0.2, roughness: 0.75, envMapIntensity: 0.3
    })
  };

  function chainOf(o) {
    let p = o, names = [];
    while (p && p !== car) { names.push(p.name || ''); p = p.parent; }
    return names.join('|');
  }

  function pickMaterial(chain, origName) {
    const s = chain + '|' + (origName || '');
    if (/TYRE|TREAD/i.test(s)) return mats.tyre;
    if (/WHEEL/i.test(s)) return mats.metal;
    if (/BRAKE/i.test(s)) return mats.metal;
    if (/EXHAUST/i.test(s)) return mats.dark;
    if (/GLASS|WINDOW/i.test(s)) return mats.glass;
    if (/INTERIOR|STEERING|CAB/i.test(s)) return mats.dark;
    return mats.carbon;
  }

  function applyCarbon(on) {
    if (!W.model) return;
    W.model.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      if (!o.userData.origMat) o.userData.origMat = o.material;
      o.material = on ? pickMaterial(chainOf(o), o.userData.origMat.name) : o.userData.origMat;
    });
  }

  /* =========================================================
     GLB SURGERY: strip the 2020 rear wing and split the flat
     underside floor so the carved Venturi tunnels are hollow.
     ========================================================= */
  function stripOldRearWing() {
    if (W.drs && W.drs.pivot) W.drs.pivot.visible = false;
    if (!W.model) return;

    const saved = car.rotation.y;
    car.rotation.y = 0;
    car.updateMatrixWorld(true);

    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

    W.model.traverse(function (mesh) {
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      if (!mesh.geometry || !mesh.geometry.attributes.position || !mesh.geometry.index) return;

      const mn = ((mesh.userData.origMat || mesh.material).name || '');
      if (/wheel|tyre|tread/i.test(mn)) return;

      const wb = new THREE.Box3().setFromObject(mesh);
      if (wb.min.z > -1.98 || wb.max.y < 0.56) return;

      // hide the 2020 endplate rain-light meshes directly
      if (/lights/i.test(mn) && wb.min.y > 0.65 && wb.max.z < -2.65) {
        mesh.visible = false;
        return;
      }

      const pos = mesh.geometry.attributes.position;
      const src = mesh.geometry.index.array;
      const nTri = src.length / 3;
      const keep = [];
      let removed = 0;

      for (let t = 0; t < nTri; t++) {
        a.fromBufferAttribute(pos, src[t * 3]).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, src[t * 3 + 1]).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, src[t * 3 + 2]).applyMatrix4(mesh.matrixWorld);

        const maxZ = Math.max(a.z, b.z, c.z);
        const minY = Math.min(a.y, b.y, c.y);
        const maxX = Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x));

        // 2020 rear wing main plane, endplates, T-wing, swan-neck pylons and upper rear aero
        const inWing = maxZ < -1.99 && minY > 0.56;
        const inEndplateLower = maxZ < -2.28 && minY > 0.44 && maxX > 0.44;
        if (inWing || inEndplateLower) {
          removed++;
          continue;
        }
        keep.push(src[t * 3], src[t * 3 + 1], src[t * 3 + 2]);
      }

      if (removed) {
        mesh.geometry.setIndex(keep);
        mesh.geometry.groups = [];
      }
    });

    car.rotation.y = saved;
    car.updateMatrixWorld(true);
  }

  /* Hide the 2020 GLB front wing meshes so our 2026 Active Front Wing bolts on cleanly */
  function stripOldFrontWing() {
    if (!W.model) return;
    const saved = car.rotation.y;
    car.rotation.y = 0;
    car.updateMatrixWorld(true);
    W.model.traverse(function (mesh) {
      if (!mesh.isMesh) return;
      const mn = ((mesh.userData.origMat || mesh.material).name || '');
      if (/wheel|tyre|tread/i.test(mn)) return;
      const wb = new THREE.Box3().setFromObject(mesh);
      if (wb.min.z > 2.02 && wb.max.y < 0.34) {
        mesh.visible = false;
      }
    });
    car.rotation.y = saved;
    car.updateMatrixWorld(true);
  }

  /* Strip the original 2020 GLB roll-hoop / airbox scoop that sits inside the
     canopy volume now that the air intake is mounted above the canopy roof. */
  function stripOldAirbox() {
    if (!W.model) return;
    const saved = car.rotation.y;
    car.rotation.y = 0;
    car.updateMatrixWorld(true);

    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

    W.model.traverse(function (mesh) {
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      if (!mesh.geometry || !mesh.geometry.attributes.position || !mesh.geometry.index) return;
      const mn = ((mesh.userData.origMat || mesh.material).name || '');
      if (/wheel|tyre|tread/i.test(mn)) return;

      const wb = new THREE.Box3().setFromObject(mesh);
      if (wb.max.y < 0.72 || wb.min.z > -0.02 || wb.max.z < -0.64) return;

      const pos = mesh.geometry.attributes.position;
      const src = mesh.geometry.index.array;
      const nTri = src.length / 3;
      const keep = [];
      let removed = 0;

      for (let t = 0; t < nTri; t++) {
        a.fromBufferAttribute(pos, src[t * 3]).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, src[t * 3 + 1]).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, src[t * 3 + 2]).applyMatrix4(mesh.matrixWorld);

        const minY = Math.min(a.y, b.y, c.y);
        const minZ = Math.min(a.z, b.z, c.z);
        const maxZ = Math.max(a.z, b.z, c.z);
        const maxX = Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x));

        // original airbox scoop & roll-hoop intake sitting inside the canopy
        if (minY > 0.725 && maxZ < -0.03 && minZ > -0.62 && maxX < 0.25) {
          removed++;
          continue;
        }
        keep.push(src[t * 3], src[t * 3 + 1], src[t * 3 + 2]);
      }

      if (removed) {
        mesh.geometry.setIndex(keep);
        mesh.geometry.groups = [];
      }
    });

    car.rotation.y = saved;
    car.updateMatrixWorld(true);
  }

  /* Hide the 2020 GLB front wing meshes so our 2026 Active Front Wing bolts on cleanly */
  function stripOldFrontWing() {
    if (!W.model) return;
    const saved = car.rotation.y;
    car.rotation.y = 0;
    car.updateMatrixWorld(true);
    W.model.traverse(function (mesh) {
      if (!mesh.isMesh) return;
      const mn = ((mesh.userData.origMat || mesh.material).name || '');
      if (/wheel|tyre|tread/i.test(mn)) return;
      const wb = new THREE.Box3().setFromObject(mesh);
      if (wb.min.z > 2.02 && wb.max.y < 0.34) {
        mesh.visible = false;
      }
    });
    car.rotation.y = saved;
    car.updateMatrixWorld(true);
  }

  /* Split the flat GLB underfloor triangles inside the Venturi tunnel zone
     into a separate mesh so they hide when Ground Effect is active (letting
     the sculpted tunnels read cleanly from underneath) and return if off. */
  function splitFlatUnderfloor() {
    if (!W.model) return null;

    const saved = car.rotation.y;
    car.rotation.y = 0;
    car.updateMatrixWorld(true);

    const origFloor = new THREE.Group();
    origFloor.name = 'origFlatFloor';
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

    const targets = [];
    W.model.traverse(function (mesh) {
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      if (!mesh.geometry || !mesh.geometry.attributes.position || !mesh.geometry.index) return;
      const mn = ((mesh.userData.origMat || mesh.material).name || '');
      if (/wheel|tyre|tread/i.test(mn)) return;
      const wb = new THREE.Box3().setFromObject(mesh);
      if (wb.min.y > 0.12) return;
      targets.push(mesh);
    });

    targets.forEach(function (mesh) {
      const pos = mesh.geometry.attributes.position;
      const src = mesh.geometry.index.array;
      const nTri = src.length / 3;
      const take = [], keep = [];

      for (let t = 0; t < nTri; t++) {
        a.fromBufferAttribute(pos, src[t * 3]).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, src[t * 3 + 1]).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, src[t * 3 + 2]).applyMatrix4(mesh.matrixWorld);

        const maxY = Math.max(a.y, b.y, c.y);
        const minZ = Math.min(a.z, b.z, c.z);
        const maxZ = Math.max(a.z, b.z, c.z);
        const maxX = Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x));

        // flat underside + old rear diffuser region covered by our Venturi floor
        const inFloor = maxY < 0.135 && minZ > -2.45 && maxZ < 1.32 && maxX < 0.84;
        if (inFloor) take.push(src[t * 3], src[t * 3 + 1], src[t * 3 + 2]);
        else keep.push(src[t * 3], src[t * 3 + 1], src[t * 3 + 2]);
      }

      if (!take.length) return;
      const ng = new THREE.BufferGeometry();
      for (const k in mesh.geometry.attributes) ng.setAttribute(k, mesh.geometry.attributes[k]);
      ng.setIndex(take);
      mesh.geometry.setIndex(keep);
      mesh.geometry.groups = [];

      const nm = new THREE.Mesh(ng, mesh.material);
      nm.userData.origMat = mesh.userData.origMat;
      nm.castShadow = true;
      nm.receiveShadow = true;
      mesh.updateMatrixWorld(true);
      mesh.matrixWorld.decompose(nm.position, nm.quaternion, nm.scale);
      origFloor.add(nm);
    });

    car.add(origFloor);
    car.rotation.y = saved;
    car.updateMatrixWorld(true);
    return origFloor;
  }

  /* Separate front & rear wheels, nudge slightly outward to clear diffuser,
     create front kingpin pivots for DAS toe-angle actuation, and mount the
     front over-wheel winglets onto those pivots so they steer/toe together. */
  function setupWheelsAndDAS() {
    const OFFSET = 0.045;
    const saved = car.rotation.y;
    car.rotation.y = 0; car.updateMatrixWorld(true);

    const rearPivots = {};
    const frontMeshes = { 1: [], '-1': [] };
    const frontBoxes = { 1: new THREE.Box3(), '-1': new THREE.Box3() };

    [1, -1].forEach(function (s) {
      const p = new THREE.Group();
      p.name = 'rearWheelOffset' + (s > 0 ? 'R' : 'L');
      car.add(p);
      rearPivots[s] = p;
    });

    if (W.model) {
      W.model.traverse(function (o) {
        if (!o.isMesh || !o.parent) return;
        const orig = o.userData.origMat || o.material;
        if (!orig || !/wheel|tyre|tread/i.test(orig.name || '')) return;
        o.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(o);
        const c = box.getCenter(new THREE.Vector3());
        const s = c.x >= 0 ? 1 : -1;
        if (c.z > 0) {
          frontMeshes[s].push(o);
          frontBoxes[s].union(box);
        } else {
          const p = rearPivots[s];
          p.updateMatrixWorld(true);
          const inv = new THREE.Matrix4().copy(p.matrixWorld).invert();
          const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
          m.decompose(o.position, o.quaternion, o.scale);
          p.add(o);
        }
      });
    }

    rearPivots[1].position.x = OFFSET;
    rearPivots[-1].position.x = -OFFSET;

    /* build front kingpin pivots at each front wheel centre */
    const frontPivots = {};
    const frontWinglets = [];
    const spiralRims = [];
    const toeGuides = new THREE.Group();
    toeGuides.name = 'dasToeGuides';
    car.add(toeGuides);

    const laserMat = new THREE.LineBasicMaterial({
      color: 0x00f5dc, transparent: true, opacity: 0.0, depthWrite: false
    });
    const refMat = new THREE.LineBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false
    });

    [1, -1].forEach(function (s) {
      const ctr = frontBoxes[s].isEmpty()
        ? new THREE.Vector3(s * 0.79, 0.296, 1.614)
        : frontBoxes[s].getCenter(new THREE.Vector3());

      const pivot = new THREE.Group();
      pivot.name = 'frontDasPivot' + (s > 0 ? 'R' : 'L');
      pivot.position.set(ctr.x, ctr.y, ctr.z);
      car.add(pivot);
      pivot.updateMatrixWorld(true);

      const inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
      frontMeshes[s].forEach(function (o) {
        o.updateMatrixWorld(true);
        const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        m.decompose(o.position, o.quaternion, o.scale);
        pivot.add(o);
      });

      // apply outward offset after preserving mesh world poses
      pivot.position.x += s * OFFSET;

      // attach front over-wheel wake winglet directly to the steering/DAS upright
      const fw = W11Parts.buildFrontWheelWinglet(s);
      pivot.add(fw);
      frontWinglets.push(fw);

      // mount Selective Tyre Cooling spiral rim cap on the outboard face of each front wheel
      const fRim = W11Parts.buildSpiralRimCap(s, 0.165);
      fRim.position.set(s * 0.168, 0, 0);
      pivot.add(fRim);
      spiralRims.push(fRim);

      // mount Selective Tyre Cooling spiral rim cap on the outboard face of each rear wheel
      const rRim = W11Parts.buildSpiralRimCap(s, 0.168);
      rRim.position.set(s * (0.752 + 0.205), 0.298, -2.068);
      rearPivots[s].add(rRim);
      spiralRims.push(rRim);

      // glowing laser toe-angle guide line attached to wheel pivot (shows live convergence)
      const lg = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -ctr.y + 0.018, -0.35),
        new THREE.Vector3(0, -ctr.y + 0.018, 1.95)
      ]);
      const laser = new THREE.Line(lg, laserMat);
      pivot.add(laser);

      // subtle straight-ahead reference line on the ground
      const rg = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(pivot.position.x, 0.016, ctr.z - 0.35),
        new THREE.Vector3(pivot.position.x, 0.016, ctr.z + 1.95)
      ]);
      toeGuides.add(new THREE.Line(rg, refMat));

      frontPivots[s] = pivot;
    });

    /* isolate the GLB steering wheel (Object_100) for telescopic DAS pull/push */
    let steerWheel = null;
    let steerBasePos = null;
    let steerShaft = null;
    if (W.model) {
      W.model.traverse(function (o) {
        if (!o.isMesh) return;
        const mn = ((o.userData.origMat || o.material).name || '');
        if (o.name === 'Object_100' && /cab/i.test(mn)) steerWheel = o;
      });
    }
    if (steerWheel) {
      const steerGroup = new THREE.Group();
      steerGroup.name = 'dasSteeringColumn';
      car.add(steerGroup);
      steerGroup.updateMatrixWorld(true);
      steerWheel.updateMatrixWorld(true);
      steerWheel.matrixWorld.decompose(steerWheel.position, steerWheel.quaternion, steerWheel.scale);
      steerGroup.add(steerWheel);
      steerBasePos = steerWheel.position.clone();

      // telescopic titanium column shaft anchored in front bulkhead, aligned with STEER_HR shaft axis (+0.273 rad)
      const shaftMat = new THREE.MeshStandardMaterial({
        color: 0x00d2be, metalness: 0.85, roughness: 0.25,
        emissive: 0x003832, emissiveIntensity: 0.7
      });
      steerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 12), shaftMat);
      steerShaft.rotation.x = Math.PI / 2 + 0.273;
      steerShaft.position.set(0, 0.562, 0.608);
      steerGroup.add(steerShaft);
    }

    car.rotation.y = saved; car.updateMatrixWorld(true);
    return {
      rearPivots: rearPivots,
      frontPivots: frontPivots,
      frontWinglets: frontWinglets,
      spiralRims: spiralRims,
      laserMat: laserMat,
      refMat: refMat,
      steerWheel: steerWheel,
      steerBasePos: steerBasePos,
      steerShaft: steerShaft
    };
  }

  /* =========================================================
     BUILD THE CONCEPT
     ========================================================= */
  const state = {
    floor: true, visor: true, winglets: true, das: false,
    carbon: true, tail: false, drs: false,
    vectors: true, porpoise: false, fan: false, awd: true,
    activeSusp: true, torqueVec: true, dfBleed: true, skirts: true, kerbDecouple: true,
    speedKmh: 250
  };
  let floorGroup = null, origFloorGroup = null, visorGroup = null;
  let frontWingGroup = null, rearWingGroup = null, tailGroup = null;
  let rearWingletGroup = null, forceVectorsGroup = null, wheelRig = null;
  let suctionFanGroup = null, frontMgukGroup = null;
  let sideSkirtsGroup = null, activeSuspGroup = null;
  let flick = 0, flickTarget = 0;
  let drs = 0, drsTarget = 0;
  let visorOpen = 0, visorOpenTarget = 0;
  let das = 0, dasTarget = 0;
  let skirtDeploy = 1, skirtTarget = 1;
  let porpoisePhase = 0, totalTime = 0;
  let built = false;

  const TOE_OUT = 1.6 * Math.PI / 180; // -1.6 deg cornering toe-out (front edges point outward)
  const TOE_IN  = 4.2 * Math.PI / 180; // +4.2 deg straight-line DAS toe-in (front edges point inward)

  function applyDas(v) {
    if (!wheelRig) return;
    [1, -1].forEach(function (s) {
      const p = wheelRig.frontPivots[s];
      if (p) p.rotation.y = s * (TOE_OUT - (TOE_OUT + TOE_IN) * v);
    });
    if (wheelRig.laserMat) wheelRig.laserMat.opacity = 0.85 * v;
    if (wheelRig.refMat) wheelRig.refMat.opacity = 0.28 * v;
    if (wheelRig.steerWheel && wheelRig.steerBasePos) {
      // pull steering wheel strictly along the 15.6 deg steering column axis (-Z rearward, +Y upward)
      const pull = 0.085 * v;
      wheelRig.steerWheel.position.set(
        wheelRig.steerBasePos.x,
        wheelRig.steerBasePos.y + pull * Math.sin(0.273),
        wheelRig.steerBasePos.z - pull * Math.cos(0.273)
      );
    }
  }

  function build() {
    if (built) return;
    built = true;

    /* strip the 2020 halo, internal airbox, 2020 front & rear wings, and split the flat underfloor */
    if (W.removeHalo) W.haloRemoved = W.removeHalo();
    stripOldAirbox();
    stripOldFrontWing();
    stripOldRearWing();
    origFloorGroup = splitFlatUnderfloor();

    applyCarbon(state.carbon);
    if (origFloorGroup) {
      origFloorGroup.traverse(function (o) {
        if (!o.isMesh) return;
        o.material = state.carbon ? pickMaterial(chainOf(o), o.userData.origMat && o.userData.origMat.name) : o.userData.origMat;
      });
      origFloorGroup.visible = !state.floor;
    }

    wheelRig = setupWheelsAndDAS();
    W.conceptWheelPivots = wheelRig;

    rearWingletGroup = W11Parts.buildRearWheelWinglets();
    car.add(rearWingletGroup);

    floorGroup = W11Parts.buildFloor();
    car.add(floorGroup);

    visorGroup = W11Parts.buildVisor();
    car.add(visorGroup);

    frontWingGroup = W11Parts.buildFrontWing();
    car.add(frontWingGroup);

    rearWingGroup = W11Parts.buildRearWing();
    car.add(rearWingGroup);

    tailGroup = W11Parts.buildTail();
    car.add(tailGroup);

    suctionFanGroup = W11Parts.buildSuctionFan();
    car.add(suctionFanGroup);

    frontMgukGroup = W11Parts.buildFrontMguk();
    car.add(frontMgukGroup);

    sideSkirtsGroup = W11Parts.buildSideSkirts();
    car.add(sideSkirtsGroup);

    activeSuspGroup = W11Parts.buildActiveSuspension();
    car.add(activeSuspGroup);

    forceVectorsGroup = W11Parts.buildForceVectors();
    forceVectorsGroup.visible = state.vectors;
    car.add(forceVectorsGroup);

    applyDas(0);
    updatePhysics();

    /* subtle teal underglow so the venturi tunnels read */
    const glow = new THREE.PointLight(0x00d2be, 0.25, 3.6, 2);
    glow.position.set(0, 0.05, -0.85);
    car.add(glow);

    updateChips();
  }

  /* =========================================================
     UI
     ========================================================= */
  const chipFloor = document.getElementById('chipFloor');
  const chipSkirts = document.getElementById('chipSkirts');
  const chipSusp = document.getElementById('chipSusp');
  const chipVisor = document.getElementById('chipVisor');
  const chipTail = document.getElementById('chipTail');
  const chipWing = document.getElementById('chipWing');
  const chipDas = document.getElementById('chipDas');

  function setChip(el, label, value, on) {
    if (!el) return;
    el.innerHTML = '<b>' + label + '</b> ' + value;
    el.classList.toggle('teal', !!on);
  }

  /* Time-stepped 0-360 km/h longitudinal acceleration integrator:
     Combines traction-limited launch (AWD vs RWD + static suction fan + aero downforce)
     with power- and drag-limited high-speed acceleration. */
  function simulateLaunch(powerKw, cd, cl, driveFrac, staticDfN, gripBoost) {
    const mass = 798, rho = 1.225, A = 1.48, g0 = 9.81;
    const mu = 1.62 * (gripBoost || 1.0);
    const P = powerKw * 1000 * 0.90; // drivetrain efficiency
    const dt = 0.05, tMax = 14.0;
    const pts = [];
    let v = 0.5, t100 = null, t200 = null, t300 = null;
    for (let t = 0; t <= tMax + 1e-6; t += dt) {
      const vKmh = v * 3.6;
      if (t100 === null && vKmh >= 100) t100 = t;
      if (t200 === null && vKmh >= 200) t200 = t;
      if (t300 === null && vKmh >= 300) t300 = t;
      if (Math.round(t / dt) % 2 === 0) pts.push([t, vKmh]);

      const q = 0.5 * rho * v * v;
      const fDrag = q * A * cd + 160; // aero drag + rolling resistance
      const fDown = q * A * cl + staticDfN;
      // traction-limited force on driven tyres (includes longitudinal weight transfer)
      const fTraction = mu * (mass * g0 + fDown) * driveFrac;
      const fPower = P / Math.max(8, v);
      const fNet = Math.min(fTraction, fPower) - fDrag;
      v = Math.max(0.5, v + (fNet / mass) * dt);
    }
    return { pts: pts, t100: t100 || 3.0, t200: t200 || 6.0, t300: t300 || 12.0 };
  }

  function updatePhysics(stallDrop) {
    const vMs = state.speedKmh / 3.6;
    const rho = 1.225, A = 1.48, mass = 798, mu = 1.65;
    const q = 0.5 * rho * vMs * vMs;

    // baseline 2020 W11 (Z-mode vs DRS, 746 kW RWD)
    const w11Cl = state.drs ? 3.24 : 3.86;
    const w11Cd = state.drs ? 0.88 : 1.04;
    const w11PowerKw = 746;

    // W11-X concept active aerodynamic coefficients
    let clFront = 1.65;
    let clRear  = 2.21;
    let cd = 1.04;

    if (state.floor) {
      // Active Suspension locks floor at exact 35 mm peak-suction clearance, eliminating porpoising stall!
      const floorDrop = state.activeSusp ? (stallDrop || 0) * 0.08 : (stallDrop || 0);
      const suspGain = state.activeSusp ? 1.08 : 1.0;
      clFront += 0.22 * suspGain * (1 - floorDrop);
      clRear  += 0.30 * suspGain * (1 - floorDrop);
      cd += 0.04;
      if (state.skirts) {
        // Active Carbon-Ceramic Side-Skirts seal Venturi edges (+18% tunnel suction, near-zero drag)
        clFront += 0.22 * (1 - floorDrop);
        clRear  += 0.42 * (1 - floorDrop);
        cd += 0.008;
      }
    }
    if (state.visor) {
      clRear += 0.13;
      cd -= 0.06;
    }
    if (state.winglets) {
      clFront += 0.06;
      clRear  += 0.07;
      cd -= 0.02;
    }
    if (state.tail) {
      clRear += 0.16;
      cd += 0.02;
    }
    if (state.drs) {
      // 2026 synced active front + rear X-mode + closed spiral rims + active rear-squat diffuser stall!
      clFront *= 0.72;
      clRear  *= 0.66;
      cd -= 0.35;
    } else if (state.dfBleed && state.speedKmh > 340) {
      // Speed-Sensitive Downforce Bleed (> 340 km/h): progressively flattens flaps to protect tyres & floor
      const bleedFrac = Math.min(0.32, ((state.speedKmh - 340) / 140) * 0.32);
      clFront *= (1 - bleedFrac);
      clRear  *= (1 - bleedFrac);
      cd -= bleedFrac * 0.38;
    }
    if (state.das) {
      cd -= 0.012;
    }

    const staticFanKn = state.fan ? 2.8 : 0.0; // instant 0 km/h Venturi suction fan
    const cl = clFront + clRear;
    const dfFrontKn = (q * A * clFront) / 1000 + staticFanKn * 0.35;
    const dfRearKn  = (q * A * clRear) / 1000 + staticFanKn * 0.65;
    const dfKn = dfFrontKn + dfRearKn;
    const w11DfKn = (q * A * w11Cl) / 1000;
    const dragKn = (q * A * cd) / 1000;

    const ld = (dfKn / Math.max(0.05, dragKn));
    const balPct = (dfFrontKn / Math.max(0.1, dfKn)) * 100;
    const dfGainPct = ((dfKn - w11DfKn) / Math.max(0.1, w11DfKn)) * 100;
    const dragDeltaPct = ((cd - w11Cd) / w11Cd) * 100;

    // power-limited top speed: 350 kW MGU-K override adds +230 kW over 2020 120 kW MGU-K
    const xPowerKw = state.awd ? 976 : 746;
    const vTopKmh = 328 * Math.pow((xPowerKw / w11PowerKw) * (1.04 / Math.max(0.45, cd)), 1 / 3);
    // Dual-Motor Front Torque Vectoring + Kerb-Compliant Heave/Roll Decoupling boost cornering grip
    const effMu = mu * (state.awd && state.torqueVec ? 1.055 : 1.0) * (state.kerbDecouple ? 1.035 : 1.0);
    const cornerG = ((mass * 9.81 + dfKn * 1000) * effMu) / (mass * 9.81);

    // 0-350 km/h launch & acceleration comparison
    const launchW11 = simulateLaunch(w11PowerKw, w11Cd, w11Cl, 0.58, 0, 1.0);
    const launchX = simulateLaunch(xPowerKw, cd, cl, state.awd ? 0.96 : 0.58, staticFanKn * 1000, state.awd && state.torqueVec ? 1.09 : 1.06);

    const rideStr = state.activeSusp ? '35mm locked' : (state.kerbDecouple ? 'kerb-decoupled' : 'passive');
    const bleedTag = (!state.drs && state.dfBleed && state.speedKmh > 340) ? ' · BLEED' : '';

    const set = function (id, txt) { const n = document.getElementById(id); if (n) n.textContent = txt; };
    set('labSpeedVal', state.speedKmh + ' km/h' + bleedTag);
    set('labDF', dfKn.toFixed(1) + ' kN');
    set('labDFGain', (dfGainPct >= 0 ? '+' : '') + dfGainPct.toFixed(1) + '% vs W11');
    set('labDrag', dragKn.toFixed(2) + ' kN');
    set('labDragGain', (dragDeltaPct >= 0 ? '+' : '') + dragDeltaPct.toFixed(1) + '% vs W11');
    set('labLD', ld.toFixed(2));
    set('labTop', Math.round(vTopKmh) + ' km/h');
    set('labG', cornerG.toFixed(2) + ' G');
    set('labBal', balPct.toFixed(0) + '% F · ' + rideStr);
    set('labLaunch', launchX.t100.toFixed(2) + ' s');
    set('labLaunchGain', '-' + Math.max(0, launchW11.t100 - launchX.t100).toFixed(2) + 's vs W11');

    if (forceVectorsGroup && forceVectorsGroup.userData.updateForces) {
      forceVectorsGroup.userData.updateForces(dfFrontKn, dfRearKn, dragKn);
    }

    lastAero = {
      cl: cl, cd: cd, w11Cl: w11Cl, w11Cd: w11Cd,
      dfKn: dfKn, w11DfKn: w11DfKn, dragKn: dragKn,
      w11DragKn: (q * A * w11Cd) / 1000,
      ld: ld, w11Ld: w11Cl / w11Cd,
      vTopKmh: vTopKmh, w11TopKmh: 328 * Math.pow(1.04 / w11Cd, 1 / 3),
      cornerG: cornerG, w11CornerG: ((mass * 9.81 + w11DfKn * 1000) * mu) / (mass * 9.81),
      qA: (q * A) / 1000,
      staticFanKn: staticFanKn,
      launchX: launchX,
      launchW11: launchW11
    };
    if (chartsOpen) drawCharts();
  }

  /* =========================================================
     LIVE COMPARISON CHARTS (W11-X vs 2020 W11)
     ========================================================= */
  let chartsOpen = false;
  let lastAero = null;

  function prepCanvas(id) {
    const c = document.getElementById(id);
    if (!c) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth || 440, h = c.clientHeight || 195;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h };
  }

  function drawSpeedCurve(id, coeffX, coeffW11, maxY, unit, colorX) {
    const p = prepCanvas(id);
    if (!p) return;
    const g = p.g, w = p.w, h = p.h;
    const pad = { l: 42, r: 16, t: 12, b: 26 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    const rho = 1.225, A = 1.48;
    const vMin = 100, vMax = 380;

    // gridlines
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.lineWidth = 1;
    g.font = '10px ui-monospace, Consolas, monospace';
    g.fillStyle = '#7b8fa6';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + ph * (1 - i / 4);
      g.beginPath(); g.moveTo(pad.l, y); g.lineTo(pad.l + pw, y); g.stroke();
      g.textAlign = 'right';
      g.fillText((maxY * i / 4).toFixed(0), pad.l - 6, y + 3);
    }
    [100, 170, 240, 310, 380].forEach(function (v) {
      const x = pad.l + ((v - vMin) / (vMax - vMin)) * pw;
      g.beginPath(); g.moveTo(x, pad.t); g.lineTo(x, pad.t + ph); g.stroke();
      g.textAlign = 'center';
      g.fillText(v + '', x, h - 8);
    });

    function yOf(vKmh, cVal) {
      const vMs = vKmh / 3.6;
      const kn = (0.5 * rho * vMs * vMs * A * cVal) / 1000;
      return pad.t + ph * (1 - Math.min(1, kn / maxY));
    }

    // 2020 W11 dashed baseline curve
    g.save();
    g.strokeStyle = '#7c90a8';
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath();
    for (let v = vMin; v <= vMax; v += 5) {
      const x = pad.l + ((v - vMin) / (vMax - vMin)) * pw;
      const y = yOf(v, coeffW11);
      if (v === vMin) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    g.restore();

    // W11-X shaded fill + solid curve
    const grad = g.createLinearGradient(0, pad.t, 0, pad.t + ph);
    grad.addColorStop(0, colorX === '#00d2be' ? 'rgba(0,210,190,0.28)' : 'rgba(255,107,61,0.25)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.beginPath();
    for (let v = vMin; v <= vMax; v += 5) {
      const x = pad.l + ((v - vMin) / (vMax - vMin)) * pw;
      const y = yOf(v, coeffX);
      if (v === vMin) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.lineTo(pad.l + pw, pad.t + ph);
    g.lineTo(pad.l, pad.t + ph);
    g.closePath();
    g.fillStyle = grad;
    g.fill();

    g.strokeStyle = colorX;
    g.lineWidth = 2.5;
    g.beginPath();
    for (let v = vMin; v <= vMax; v += 5) {
      const x = pad.l + ((v - vMin) / (vMax - vMin)) * pw;
      const y = yOf(v, coeffX);
      if (v === vMin) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();

    // live vertical marker at current simulated speed
    const vx = pad.l + ((state.speedKmh - vMin) / (vMax - vMin)) * pw;
    const yX = yOf(state.speedKmh, coeffX);
    const yW = yOf(state.speedKmh, coeffW11);
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(vx, pad.t); g.lineTo(vx, pad.t + ph); g.stroke();

    g.fillStyle = '#7c90a8';
    g.beginPath(); g.arc(vx, yW, 3.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = colorX;
    g.beginPath(); g.arc(vx, yX, 4.5, 0, Math.PI * 2); g.fill();

    const valX = (0.5 * rho * Math.pow(state.speedKmh / 3.6, 2) * A * coeffX) / 1000;
    g.fillStyle = '#eef6ff';
    g.textAlign = state.speedKmh > 300 ? 'right' : 'left';
    g.fillText(valX.toFixed(1) + ' ' + unit, vx + (state.speedKmh > 300 ? -8 : 8), Math.max(pad.t + 12, yX - 6));
  }

  function drawBreakdown() {
    const p = prepCanvas('chartBreakdown');
    if (!p || !lastAero) return;
    const g = p.g, w = p.w, h = p.h;
    const qA = lastAero.qA;
    const scale = state.drs ? 0.70 : 1.0;

    const items = [
      { lbl: 'W11 Base',       val: 3.86 * scale * qA, col: '#6d829c' },
      { lbl: '+Venturi Floor', val: (state.floor ? 0.52 * (state.activeSusp ? 1.08 : 1) : 0) * scale * qA, col: '#00d2be' },
      { lbl: '+Active Skirts', val: (state.floor && state.skirts ? 0.64 : 0) * scale * qA, col: '#14b8a6' },
      { lbl: '+Canopy & Duct', val: (state.visor ? 0.13 : 0) * scale * qA, col: '#2dd4bf' },
      { lbl: '+Flick Tail',    val: (state.tail ? 0.16 : 0) * scale * qA, col: '#38bdf8' },
      { lbl: '+Tyre Winglets', val: (state.winglets ? 0.13 : 0) * scale * qA, col: '#818cf8' }
    ];
    const maxVal = Math.max(1, items[0].val * 1.15);
    const padL = 104, padR = 54, rowH = (h - 16) / items.length;

    g.font = '10.5px ui-monospace, Consolas, monospace';
    items.forEach(function (it, i) {
      const y = 10 + i * rowH;
      const bw = Math.max(2, ((w - padL - padR) * it.val) / maxVal);
      g.fillStyle = '#9db1c7';
      g.textAlign = 'right';
      g.fillText(it.lbl, padL - 10, y + rowH * 0.58);

      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(padL, y + 6, w - padL - padR, rowH - 14);

      g.fillStyle = it.col;
      g.fillRect(padL, y + 6, bw, rowH - 14);

      g.fillStyle = '#e8f2fc';
      g.textAlign = 'left';
      g.fillText(it.val.toFixed(2) + ' kN', padL + bw + 7, y + rowH * 0.58);
    });
  }

  function drawMetricsBar() {
    const p = prepCanvas('chartMetrics');
    if (!p || !lastAero) return;
    const g = p.g, w = p.w, h = p.h;
    const rows = [
      { lbl: 'Downforce (kN)', w11: lastAero.w11DfKn, x: lastAero.dfKn, max: Math.max(lastAero.dfKn, lastAero.w11DfKn) * 1.18, fmt: v => v.toFixed(1) },
      { lbl: 'L/D Efficiency', w11: lastAero.w11Ld,   x: lastAero.ld,   max: 6.5, fmt: v => v.toFixed(2) },
      { lbl: 'Top Speed km/h', w11: lastAero.w11TopKmh, x: lastAero.vTopKmh, max: 400, fmt: v => Math.round(v) + '' },
      { lbl: 'Corner Grip (G)', w11: lastAero.w11CornerG, x: lastAero.cornerG, max: Math.max(8, lastAero.cornerG * 1.15), fmt: v => v.toFixed(2) }
    ];
    const padL = 108, padR = 50, rowH = (h - 14) / rows.length;
    g.font = '10px ui-monospace, Consolas, monospace';

    rows.forEach(function (r, i) {
      const y = 8 + i * rowH;
      const maxW = w - padL - padR;
      g.fillStyle = '#9db1c7';
      g.textAlign = 'right';
      g.fillText(r.lbl, padL - 10, y + rowH * 0.56);

      // W11-X top bar (teal)
      const wX = Math.max(3, (r.x / r.max) * maxW);
      g.fillStyle = '#00d2be';
      g.fillRect(padL, y + 5, wX, 11);
      g.fillStyle = '#6ff0e2';
      g.textAlign = 'left';
      g.fillText(r.fmt(r.x), padL + wX + 6, y + 14);

      // 2020 W11 bottom bar (slate)
      const wW = Math.max(3, (r.w11 / r.max) * maxW);
      g.fillStyle = '#6d829c';
      g.fillRect(padL, y + 20, wW, 9);
      g.fillStyle = '#8fa3b8';
      g.fillText(r.fmt(r.w11), padL + wW + 6, y + 28);
    });
  }

  function drawLaunchChart() {
    const p = prepCanvas('chartLaunch');
    if (!p || !lastAero || !lastAero.launchX) return;
    const g = p.g, w = p.w, h = p.h;
    const pad = { l: 42, r: 18, t: 12, b: 26 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    const tMax = 14, vMax = 410;

    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.lineWidth = 1;
    g.font = '10px ui-monospace, Consolas, monospace';
    g.fillStyle = '#7b8fa6';
    [0, 100, 200, 300, 400].forEach(function (v) {
      const y = pad.t + ph * (1 - v / vMax);
      g.beginPath(); g.moveTo(pad.l, y); g.lineTo(pad.l + pw, y); g.stroke();
      g.textAlign = 'right';
      g.fillText(v + '', pad.l - 6, y + 3);
    });
    [0, 2, 4, 6, 8, 10, 12, 14].forEach(function (t) {
      const x = pad.l + (t / tMax) * pw;
      g.beginPath(); g.moveTo(x, pad.t); g.lineTo(x, pad.t + ph); g.stroke();
      g.textAlign = 'center';
      g.fillText(t + 's', x, h - 8);
    });

    function plot(pts, stroke, dashed) {
      g.save();
      g.strokeStyle = stroke;
      g.lineWidth = dashed ? 2 : 2.6;
      if (dashed) g.setLineDash([5, 4]);
      g.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = pad.l + (pts[i][0] / tMax) * pw;
        const y = pad.t + ph * (1 - Math.min(1, pts[i][1] / vMax));
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.restore();
    }

    plot(lastAero.launchW11.pts, '#7c90a8', true);
    plot(lastAero.launchX.pts, '#00d2be', false);

    // callout markers for 0-100 km/h
    const y100 = pad.t + ph * (1 - 100 / vMax);
    const xX = pad.l + (lastAero.launchX.t100 / tMax) * pw;
    const xW = pad.l + (lastAero.launchW11.t100 / tMax) * pw;
    g.fillStyle = '#7c90a8'; g.beginPath(); g.arc(xW, y100, 3.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#00d2be'; g.beginPath(); g.arc(xX, y100, 4.5, 0, Math.PI * 2); g.fill();

    g.fillStyle = '#eef6ff';
    g.textAlign = 'left';
    g.fillText('0–100: ' + lastAero.launchX.t100.toFixed(2) + 's vs ' + lastAero.launchW11.t100.toFixed(2) + 's', xW + 10, y100 + 3);
  }

  function drawCharts() {
    if (!lastAero) return;
    drawSpeedCurve('chartDownforce', lastAero.cl, lastAero.w11Cl, 52, 'kN', '#00d2be');
    drawSpeedCurve('chartDrag', lastAero.cd, lastAero.w11Cd, 14, 'kN', '#ff6b3d');
    drawBreakdown();
    drawMetricsBar();
    drawLaunchChart();
  }

  function updateChips() {
    setChip(chipFloor, 'Venturi floor', state.floor ? 'on' : 'off', state.floor);
    setChip(chipSkirts, 'Side skirts', (state.floor && state.skirts) ? 'sealed (+18%)' : 'retracted', state.floor && state.skirts);
    setChip(chipSusp, 'Active susp', state.activeSusp ? '35mm locked' : 'passive', state.activeSusp);
    setChip(chipVisor, 'Canopy', state.visor ? 'closed' : 'open', state.visor);
    setChip(chipTail, 'Flick tail', state.tail ? 'FTM active' : 'neutral', state.tail);
    setChip(chipWing, 'Active aero', state.drs ? 'X-mode (F+R+Rims)' : ((state.dfBleed && state.speedKmh > 340) ? 'Z-mode (bleed)' : 'Z-mode'), state.drs || (state.dfBleed && state.speedKmh > 340));
    setChip(chipDas, 'DAS', state.das ? 'pulled (toe-in)' : 'toe-out', state.das);
    updatePhysics();
  }

  function bind(id, fn) {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', fn);
  }

  bind('btnFloor', function () {
    state.floor = !state.floor;
    if (floorGroup) floorGroup.visible = state.floor;
    if (origFloorGroup) origFloorGroup.visible = !state.floor;
    this.classList.toggle('on', state.floor);
    updateChips();
  });

  bind('btnVisor', function () {
    state.visor = !state.visor;
    visorOpenTarget = state.visor ? 0 : 1;
    this.classList.toggle('on', state.visor);
    updateChips();
  });

  bind('btnTail', function () {
    state.tail = !state.tail;
    flickTarget = state.tail ? 1 : 0;
    this.classList.toggle('on', state.tail);
    updateChips();
  });

  bind('btnDrs', function () {
    state.drs = !state.drs;
    drsTarget = state.drs ? 1 : 0;
    this.classList.toggle('on', state.drs);
    updateChips();
  });

  bind('btnWinglets', function () {
    state.winglets = !state.winglets;
    if (rearWingletGroup) rearWingletGroup.visible = state.winglets;
    if (wheelRig && wheelRig.frontWinglets) {
      wheelRig.frontWinglets.forEach(function (w) { w.visible = state.winglets; });
    }
    this.classList.toggle('on', state.winglets);
    updatePhysics();
  });

  bind('btnVectors', function () {
    state.vectors = !state.vectors;
    if (forceVectorsGroup) forceVectorsGroup.visible = state.vectors;
    this.classList.toggle('on', state.vectors);
  });

  bind('btnPorpoise', function () {
    state.porpoise = !state.porpoise;
    this.classList.toggle('on', state.porpoise);
    if (!state.porpoise) {
      car.position.y = 0;
      car.rotation.x = 0;
      updatePhysics(0);
    }
  });

  bind('btnFan', function () {
    state.fan = !state.fan;
    this.classList.toggle('on', state.fan);
    updatePhysics();
  });

  bind('btnAwd', function () {
    state.awd = !state.awd;
    this.classList.toggle('on', state.awd);
    updatePhysics();
  });

  bind('btnSkirts', function () {
    state.skirts = !state.skirts;
    skirtTarget = state.skirts ? 1 : 0;
    this.classList.toggle('on', state.skirts);
    updateChips();
  });

  bind('btnActiveSusp', function () {
    state.activeSusp = !state.activeSusp;
    this.classList.toggle('on', state.activeSusp);
    updateChips();
  });

  bind('btnKerb', function () {
    state.kerbDecouple = !state.kerbDecouple;
    this.classList.toggle('on', state.kerbDecouple);
    updatePhysics();
  });

  bind('btnTorqueVec', function () {
    state.torqueVec = !state.torqueVec;
    this.classList.toggle('on', state.torqueVec);
    updatePhysics();
  });

  bind('btnBleed', function () {
    state.dfBleed = !state.dfBleed;
    this.classList.toggle('on', state.dfBleed);
    updateChips();
  });

  const labSpeed = document.getElementById('labSpeed');
  if (labSpeed) {
    labSpeed.addEventListener('input', function () {
      state.speedKmh = +this.value;
      updateChips();
    });
  }

  bind('btnDas', function () {
    state.das = !state.das;
    dasTarget = state.das ? 1 : 0;
    this.classList.toggle('on', state.das);
    updateChips();
  });

  const chartsModal = document.getElementById('chartsModal');
  function setChartsOpen(v) {
    chartsOpen = !!v;
    if (chartsModal) chartsModal.classList.toggle('open', chartsOpen);
    const b = document.getElementById('btnCharts');
    if (b) b.classList.toggle('on', chartsOpen);
    if (chartsOpen) setTimeout(drawCharts, 20);
  }
  bind('btnCharts', function () { setChartsOpen(!chartsOpen); });
  bind('btnCloseCharts', function () { setChartsOpen(false); });
  if (chartsModal) {
    chartsModal.addEventListener('click', function (e) {
      if (e.target === chartsModal) setChartsOpen(false);
    });
    if (/[?&]charts=1/.test(location.search)) setTimeout(function () { setChartsOpen(true); }, 900);
  }

  bind('btnReset', function () {
    goal = { theta: HOME.theta, phi: HOME.phi, dist: HOME.dist, tx: HOME.tx, ty: HOME.ty, tz: HOME.tz };
    car.rotation.y = 0;
    car.rotation.x = 0;
    flickTarget = 0;
    drsTarget = 0;
    visorOpenTarget = 0;
    dasTarget = 0;
    state.tail = false;
    state.drs = false;
    state.das = false;
    state.visor = true;
    const t = document.getElementById('btnTail');
    if (t) t.classList.remove('on');
    const d = document.getElementById('btnDrs');
    if (d) d.classList.remove('on');
    const ds = document.getElementById('btnDas');
    if (ds) ds.classList.remove('on');
    const v = document.getElementById('btnVisor');
    if (v) v.classList.add('on');
    ['presetQuali', 'presetMonza', 'presetLaunch'].forEach(function (pid) {
      const p = document.getElementById(pid);
      if (p) p.classList.remove('on');
    });
    updateChips();
  });

  function applyDrivePreset(presetId, cfg) {
    function setBool(key, btnId, val) {
      if (typeof val !== 'boolean') return;
      state[key] = val;
      const el = document.getElementById(btnId);
      if (el) el.classList.toggle('on', val);
    }
    setBool('floor', 'btnFloor', cfg.floor);
    if (floorGroup) floorGroup.visible = state.floor;
    if (origFloorGroup) origFloorGroup.visible = !state.floor;

    setBool('skirts', 'btnSkirts', cfg.skirts);
    skirtTarget = state.skirts ? 1 : 0;

    setBool('activeSusp', 'btnActiveSusp', cfg.activeSusp);
    setBool('dfBleed', 'btnBleed', cfg.dfBleed);
    setBool('awd', 'btnAwd', cfg.awd);
    setBool('fan', 'btnFan', cfg.fan);

    setBool('tail', 'btnTail', cfg.tail);
    flickTarget = state.tail ? 1 : 0;

    setBool('drs', 'btnDrs', cfg.drs);
    drsTarget = state.drs ? 1 : 0;

    setBool('das', 'btnDas', cfg.das);
    dasTarget = state.das ? 1 : 0;

    if (typeof cfg.speedKmh === 'number') {
      state.speedKmh = cfg.speedKmh;
      if (labSpeed) labSpeed.value = String(cfg.speedKmh);
    }

    ['presetQuali', 'presetMonza', 'presetLaunch'].forEach(function (pid) {
      const p = document.getElementById(pid);
      if (p) p.classList.toggle('on', pid === presetId);
    });
    updateChips();
  }

  bind('presetQuali', function () {
    applyDrivePreset('presetQuali', {
      speedKmh: 260, floor: true, skirts: true, activeSusp: true,
      dfBleed: true, awd: true, fan: true, tail: true, drs: false, das: false
    });
  });

  bind('presetMonza', function () {
    applyDrivePreset('presetMonza', {
      speedKmh: 420, floor: true, skirts: true, activeSusp: true,
      dfBleed: true, awd: true, fan: false, tail: false, drs: true, das: false
    });
  });

  bind('presetLaunch', function () {
    applyDrivePreset('presetLaunch', {
      speedKmh: 100, floor: true, skirts: true, activeSusp: true,
      dfBleed: false, awd: true, fan: true, tail: true, drs: false, das: true
    });
  });

  bind('btnToggleChanges', function () {
    const ch = document.getElementById('changes');
    if (!ch) return;
    const collapsed = ch.classList.toggle('collapsed');
    this.textContent = collapsed ? 'Show' : 'Hide';
  });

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

    if (goal) {
      const k = Math.min(1, dt * 4.2);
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
          target.distanceTo(new THREE.Vector3(goal.tx, goal.ty, goal.tz)) < 0.02) {
        goal = null;
      }
    } else if (!dragging) {
      flyStep(dt);
    }
    turnStep(dt);

    flick += (flickTarget - flick) * Math.min(1, dt * 6.0);
    drs += (drsTarget - drs) * Math.min(1, dt * 4.8);
    visorOpen += (visorOpenTarget - visorOpen) * Math.min(1, dt * 4.5);
    das += (dasTarget - das) * Math.min(1, dt * 5.8);
    skirtDeploy += ((state.floor && state.skirts ? 1 : 0) - skirtDeploy) * Math.min(1, dt * 6.5);

    applyDas(das);

    // Speed-Sensitive Downforce Bleed (> 340 km/h): partially opens flaps automatically even in Z-mode
    const autoBleed = (!state.drs && state.dfBleed && state.speedKmh > 340)
      ? Math.min(0.42, ((state.speedKmh - 340) / 140) * 0.42) : 0;
    const wingMode = Math.max(drs, autoBleed);

    if (frontWingGroup && frontWingGroup.userData.setMode) {
      frontWingGroup.userData.setMode(wingMode);
    }
    if (rearWingGroup && rearWingGroup.userData.setMode) {
      rearWingGroup.userData.setMode(wingMode);
    }
    if (sideSkirtsGroup && sideSkirtsGroup.userData.setDeploy) {
      sideSkirtsGroup.visible = state.floor;
      sideSkirtsGroup.userData.setDeploy(skirtDeploy);
    }
    if (wheelRig && wheelRig.spiralRims) {
      // snap all 4 Selective Tyre Cooling rims CLOSED in X-mode for straight-line aero!
      for (let i = 0; i < wheelRig.spiralRims.length; i++) {
        wheelRig.spiralRims[i].userData.setClosed(drs);
      }
    }
    if (state.porpoise && state.floor) {
      const amp = Math.max(0.25, (state.speedKmh - 140) / 200);
      // Active Suspension cancels ~92% of porpoising bounce to keep floor locked at 35 mm!
      const damp = state.activeSusp ? 0.08 : (state.kerbDecouple ? 0.65 : 1.0);
      porpoisePhase += dt * (28 + amp * 10);
      const s = Math.sin(porpoisePhase);
      car.position.y = Math.max(-0.028, (-0.012 + 0.022 * amp * s) * damp);
      car.rotation.x = 0.018 * amp * Math.cos(porpoisePhase) * damp;
      const stall = s < -0.3 ? Math.min(1, (-0.3 - s) / 0.7) * 0.55 : 0;
      updatePhysics(stall);
    } else {
      // Active rear-squat in X-mode: drops rear ride height to stall diffuser drag on straights
      car.position.y += (-0.018 * drs - car.position.y) * Math.min(1, dt * 6);
      if (!keys.ArrowUp && !keys.ArrowDown) {
        car.rotation.x += (-0.015 * drs - car.rotation.x) * Math.min(1, dt * 6);
      }
    }
    totalTime += dt;
    if (suctionFanGroup && suctionFanGroup.userData.update) {
      suctionFanGroup.userData.update(dt, state.fan);
    }
    if (frontMgukGroup && frontMgukGroup.userData.setActive) {
      frontMgukGroup.userData.setActive(state.awd, totalTime, state.torqueVec);
    }
    if (activeSuspGroup && activeSuspGroup.userData.update) {
      activeSuspGroup.userData.update(totalTime, state.activeSusp, state.kerbDecouple, state.porpoise);
    }
    if (tailGroup && tailGroup.userData.setFlick) {
      tailGroup.userData.setFlick(flick);
      if (tailGroup.userData.update) tailGroup.userData.update(dt);
    }
    if (floorGroup && floorGroup.visible && floorGroup.userData.update) {
      floorGroup.userData.update(dt);
    }
    if (visorGroup && visorGroup.userData.hinge) {
      visorGroup.userData.hinge.rotation.x = -0.72 * visorOpen;
    }
    if (visorGroup && visorGroup.userData.update) {
      visorGroup.userData.update(dt);
    }

    renderer.render(scene, camera);
  }

  animate();

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (chartsOpen) drawCharts();
  });

  /* debug + offscreen capture */
  W.concept = {
    state: state,
    setFlick: function (v) {
      flickTarget = v; flick = v; state.tail = !!v;
      if (tailGroup && tailGroup.userData.setFlick) {
        tailGroup.userData.setFlick(v);
        // step plume a bit so screenshots capture the deflected jet
        if (tailGroup.userData.update) {
          for (let i = 0; i < 30; i++) tailGroup.userData.update(0.025);
        }
      }
      updateChips();
    },
    setDrs: function (v) {
      drsTarget = v; drs = v; state.drs = !!v;
      if (rearWingGroup && rearWingGroup.userData.setMode) rearWingGroup.userData.setMode(v);
      const d = document.getElementById('btnDrs');
      if (d) d.classList.toggle('on', state.drs);
      updateChips();
    },
    setVisorOpen: function (v) {
      visorOpenTarget = v; visorOpen = v; state.visor = !v;
      if (visorGroup && visorGroup.userData.hinge) visorGroup.userData.hinge.rotation.x = -0.72 * v;
      updateChips();
    },
    setDas: function (v) {
      dasTarget = v; das = v; state.das = !!v;
      applyDas(v);
      const b = document.getElementById('btnDas');
      if (b) b.classList.toggle('on', state.das);
      updateChips();
    },
    setView: function (t, p, d, ty) {
      goal = null;
      theta = t; phi = p; dist = d;
      if (ty !== undefined) target.y = ty;
      applyCamera();
    },
    setCarbon: applyCarbon,
    setTarget: function (x, y, z) { goal = null; target.set(x, y, z); applyCamera(); },
    turn: turnStep,
    cam: function () {
      return { target: target.toArray().map(v => +v.toFixed(2)), pos: camera.position.toArray().map(v => +v.toFixed(2)), theta: +theta.toFixed(2), phi: +phi.toFixed(2), dist: +dist.toFixed(2) };
    },
    parts: function () { return { floorGroup: floorGroup, origFloorGroup: origFloorGroup, visorGroup: visorGroup, rearWingGroup: rearWingGroup, tailGroup: tailGroup }; }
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
