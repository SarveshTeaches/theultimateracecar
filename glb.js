/* =========================================================
   Load the real W11 mesh (glTF), swap it in for the
   procedural placeholder, and split out the DRS flap so it
   can actually open.

   Model: "2020 F1 Mercedes-Benz W11" by OUTPISTON
   CC-BY-NC-SA-4.0 — https://sketchfab.com/outpiston
   ========================================================= */
(function () {
  'use strict';
  const W = window.W11;
  if (!W || !W.car) return;

  if (typeof THREE.GLTFLoader === 'undefined') {
    console.warn('[W11] GLTFLoader unavailable — keeping the procedural model.');
    return;
  }

  const TARGET_LENGTH = 5.63;
  const NOSE_PLUS_Z = true;

  /* ---------- geometry helpers ---------- */

  function components(mesh) {
    const g = mesh.geometry;
    const pos = g.attributes.position;
    const idx = g.index ? g.index.array : null;
    const nTri = (idx ? idx.length : pos.count) / 3;
    const nVert = pos.count;

    const weld = new Int32Array(nVert);
    const map = new Map();
    const v = new THREE.Vector3();
    for (let i = 0; i < nVert; i++) {
      v.fromBufferAttribute(pos, i);
      const k = v.x.toFixed(4) + ',' + v.y.toFixed(4) + ',' + v.z.toFixed(4);
      let id = map.get(k);
      if (id === undefined) { id = i; map.set(k, i); }
      weld[i] = id;
    }

    const parent = new Int32Array(nVert);
    for (let i = 0; i < nVert; i++) parent[i] = i;
    const find = function (a) {
      while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
      return a;
    };
    const uni = function (a, b) { a = find(a); b = find(b); if (a !== b) parent[b] = a; };

    const at = function (t, k) {
      const i = idx ? idx[t * 3 + k] : t * 3 + k;
      return i;
    };

    for (let t = 0; t < nTri; t++) {
      const a = at(t, 0), b = at(t, 1), c = at(t, 2);
      uni(weld[a], weld[b]);
      uni(weld[b], weld[c]);
    }

    return { idx: idx, nTri: nTri, weld: weld, find: find, at: at };
  }

  function extract(mesh, triSet) {
    const g = mesh.geometry;
    const pos = g.attributes.position;
    if (!g.index) {
      const seq = new Uint32Array(pos.count);
      for (let i = 0; i < pos.count; i++) seq[i] = i;
      g.setIndex(new THREE.BufferAttribute(seq, 1));
    }
    const src = g.index.array;
    const take = [], keep = [];
    const nTri = src.length / 3;
    for (let t = 0; t < nTri; t++) {
      const a = src[t * 3], b = src[t * 3 + 1], c = src[t * 3 + 2];
      if (triSet.has(t)) take.push(a, b, c);
      else keep.push(a, b, c);
    }
    if (!take.length) return null;

    const ng = new THREE.BufferGeometry();
    for (const key in g.attributes) ng.setAttribute(key, g.attributes[key]);
    ng.setIndex(take);

    g.setIndex(keep);
    g.groups = [];

    const nm = new THREE.Mesh(ng, mesh.material);
    nm.castShadow = true;
    nm.receiveShadow = true;
    return nm;
  }

  /* ---------- DRS flap split ---------- */

  function splitDrs(root) {
    const parts = [];
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    const v = new THREE.Vector3();

    root.traverse(function (mesh) {
      if (!mesh.isMesh) return;
      if (Array.isArray(mesh.material)) return;
      if (!mesh.geometry || !mesh.geometry.attributes.position) return;

      const wb = new THREE.Box3().setFromObject(mesh);
      // quick reject: the mesh must overlap the upper rear-wing region
      if (wb.max.y < 0.78 || wb.min.y > 1.00 || wb.max.z < -2.64 || wb.min.z > -2.36) return;

      const c = components(mesh);
      const groups = new Map();

      for (let t = 0; t < c.nTri; t++) {
        const a = c.at(t, 0);
        const r = c.find(c.weld[a]);
        let g = groups.get(r);
        if (!g) { g = { tris: [], box: new THREE.Box3() }; groups.set(r, g); }
        g.tris.push(t);
        for (let k = 0; k < 3; k++) {
          const i = c.at(t, k);
          v.fromBufferAttribute(mesh.geometry.attributes.position, i).applyMatrix4(mesh.matrixWorld);
          g.box.expandByPoint(v);
        }
      }

      const take = new Set();
      const flapBox = new THREE.Box3();
      let haveFlap = false;
      groups.forEach(function (g) {
        g.box.getSize(size);
        // wide, thin, upper element at the very back  =>  the DRS flap
        if (size.x > 0.75 && size.y < 0.30 &&
            g.box.min.y > 0.78 && g.box.min.z > -2.62 && g.box.max.z < -2.38) {
          g.tris.forEach(function (t) { take.add(t); });
          if (!haveFlap) { flapBox.copy(g.box); haveFlap = true; }
          else flapBox.union(g.box);
        }
      });

      if (!take.size) return;
      const nm = extract(mesh, take);
      if (!nm) return;
      // true bounds of the extracted triangles (the shared position buffer
      // still holds the whole source mesh, so geometry bounds would lie)
      nm.userData.flapBox = flapBox.clone();

      // keep the same local transform, then let the pivot take over
      nm.position.copy(mesh.position);
      nm.quaternion.copy(mesh.quaternion);
      nm.scale.copy(mesh.scale);
      mesh.parent.add(nm);
      nm.updateMatrixWorld(true);

      parts.push(nm);
    });

    if (!parts.length) return null;

    // combine the *triangle* bounds to find the hinge (leading edge of the flap)
    box.makeEmpty();
    parts.forEach(function (p) {
      p.updateMatrixWorld(true);
      if (p.userData.flapBox) box.union(p.userData.flapBox);
      else box.expandByObject(p);
    });

    const hinge = new THREE.Vector3(0, box.min.y + 0.015, box.max.z - 0.008);

    const pivot = new THREE.Group();
    pivot.position.copy(hinge);
    W.car.add(pivot);
    pivot.updateMatrixWorld(true);

    const inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
    const m = new THREE.Matrix4();

    parts.forEach(function (p) {
      p.updateMatrixWorld(true);
      m.multiplyMatrices(inv, p.matrixWorld);
      m.decompose(p.position, p.quaternion, p.scale);
      pivot.add(p);
    });

    return { pivot: pivot, hinge: hinge, parts: parts.length, box: box.clone() };
  }

  /* ---------- halo removal ----------
     The halo is merged into the chassis/body meshes (no dedicated node),
     so isolate it as connected components sitting in the halo volume and
     delete those triangles from the source index. */

  function removeHalo(root) {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    let removed = 0;

    // Measured from the GLB: the halo hoop is an oval tube centred near
    // (0, ~0.98, -0.35), spanning x +/-0.23, z -0.2..-0.55, y 0.87..1.09.
    // The airbox/roll-hoop (z < -0.6) and cockpit coaming (y < 0.88, z > 0)
    // are deliberately left intact.
    function inHoop(p) {
      return p.y > 0.86 && p.y < 1.15 && Math.abs(p.x) < 0.30 && p.z > -0.60 && p.z < -0.14;
    }
    function inPillar(p) {
      return p.y > 0.68 && p.y < 0.90 && Math.abs(p.x) < 0.09 && p.z > 0.55 && p.z < 0.90;
    }
    // raised oval hoop at the front of the cockpit opening
    function inFront(p) {
      return p.y > 0.74 && p.y < 1.0 && Math.abs(p.x) < 0.36 && p.z > 0.05 && p.z < 0.66;
    }

    root.traverse(function (mesh) {
      if (!mesh.isMesh) return;
      if (Array.isArray(mesh.material)) return;
      if (!mesh.geometry || !mesh.geometry.attributes.position) return;
      if (!mesh.geometry.index) return;

      const wb = new THREE.Box3().setFromObject(mesh);
      if (wb.max.y < 0.74 || wb.min.z > 0.90 || wb.max.z < -0.60) return;

      const pos = mesh.geometry.attributes.position;
      const src = mesh.geometry.index.array;
      const nTri = src.length / 3;
      const keep = [];
      let took = 0;

      for (let t = 0; t < nTri; t++) {
        a.fromBufferAttribute(pos, src[t * 3]).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, src[t * 3 + 1]).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, src[t * 3 + 2]).applyMatrix4(mesh.matrixWorld);
        const hoop = inHoop(a) && inHoop(b) && inHoop(c);
        const pillar = inPillar(a) && inPillar(b) && inPillar(c);
        const front = inFront(a) && inFront(b) && inFront(c);
        if (hoop || pillar || front) { took++; continue; }
        keep.push(src[t * 3], src[t * 3 + 1], src[t * 3 + 2]);
      }

      if (!took) return;
      mesh.geometry.setIndex(keep);
      mesh.geometry.groups = [];
      removed += took;
    });

    return removed;
  }

  W.removeHalo = function () {
    if (!W.model) return 0;
    const saved = W.car.rotation.y;
    W.car.rotation.y = 0;
    W.car.updateMatrixWorld(true);
    let n = 0;
    try { n = removeHalo(W.model); } catch (e) { console.warn('[W11] halo removal failed', e); }
    W.car.rotation.y = saved;
    W.car.updateMatrixWorld(true);
    return n;
  };

  /* ---------- load ---------- */

  const loader = new THREE.GLTFLoader();

  loader.load(
    'assets/w11.glb',
    function (gltf) {
      const model = gltf.scene;
      const pivot = new THREE.Group();
      pivot.add(model);
      W.car.add(pivot);

      const measure = function () {
        pivot.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(pivot);
      };

      let box = measure();
      let size = box.getSize(new THREE.Vector3());

      if (size.x > size.z * 1.05) {
        pivot.rotation.y = Math.PI / 2;
        box = measure(); size = box.getSize(new THREE.Vector3());
      } else if (size.y > size.z * 1.05) {
        pivot.rotation.x = Math.PI / 2;
        box = measure(); size = box.getSize(new THREE.Vector3());
      }

      if (!NOSE_PLUS_Z) {
        pivot.rotation.y += Math.PI;
        box = measure(); size = box.getSize(new THREE.Vector3());
      }

      pivot.scale.multiplyScalar(TARGET_LENGTH / size.z);
      box = measure();

      const c = box.getCenter(new THREE.Vector3());
      pivot.position.x -= c.x;
      pivot.position.z -= c.z;
      pivot.position.y -= box.min.y;

      pivot.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
          if (!m) return;
          if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.85;
          m.needsUpdate = true;
        });
      });

      /* split the DRS flap while the car is axis-aligned */
      const savedRot = W.car.rotation.y;
      W.car.rotation.y = 0;
      W.car.updateMatrixWorld(true);

      let drs = null;
      try {
        drs = splitDrs(pivot);
      } catch (e) {
        console.warn('[W11] DRS split failed', e);
      }

      W.car.rotation.y = savedRot;
      W.car.updateMatrixWorld(true);

      if (drs) {
        W.drs = { pivot: drs.pivot, value: 0, max: 0.45, parts: drs.parts, box: drs.box, hinge: drs.hinge };
      }

      /* hide the procedural placeholder */
      W.car.children.forEach(function (o) {
        if (o === pivot) return;
        if (o === (drs && drs.pivot)) return;
        if (o.name === 'contactShadow') return;
        o.visible = false;
      });

      const steerBtn = document.getElementById('btnSteer');
      if (steerBtn) steerBtn.style.display = 'none';

      W.model = pivot;
      W.modelLoaded = true;
      document.body.classList.add('model-loaded');
      window.dispatchEvent(new CustomEvent('w11:loaded'));
    },
    undefined,
    function (err) {
      console.warn('[W11] Could not load assets/w11.glb — keeping the procedural model.', err);
    }
  );
})();
