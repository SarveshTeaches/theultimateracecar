/* =========================================================
   W11 — wheels, suspension, halo, cockpit, aero details
   ========================================================= */
(function () {
  'use strict';
  const W = window.W11, M = W.M, car = W.car;
  if (!car) return;

  /* ================= WHEELS ================= */
  W.steerPivots = [];

  function makeWheel(width, radius) {
    const g = new THREE.Group();

    const tyre = W.mesh(new THREE.CylinderGeometry(radius, radius, width, 56, 1), M.tyre, g);
    tyre.rotation.z = Math.PI / 2;

    [-1, 1].forEach(function (s) {
      const shoulder = W.mesh(new THREE.TorusGeometry(radius - 0.016, 0.019, 10, 56), M.tyre, g);
      shoulder.rotation.y = Math.PI / 2;
      shoulder.position.x = s * (width / 2 - 0.008);
    });

    const rim = W.mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width * 0.80, 36), M.rim, g);
    rim.rotation.z = Math.PI / 2;

    // 2020-style solid wheel cover
    [-1, 1].forEach(function (s) {
      const cover = W.mesh(new THREE.CylinderGeometry(radius * 0.70, radius * 0.70, 0.012, 36), M.dark, g);
      cover.rotation.z = Math.PI / 2;
      cover.position.x = s * (width / 2 - 0.004);

      const ring = W.mesh(new THREE.TorusGeometry(radius * 0.60, 0.009, 8, 48), M.teal, g);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = s * (width / 2 + 0.002);
    });

    return g;
  }

  function addWheel(x, z, width, radius, steer) {
    const holder = new THREE.Group();
    holder.position.set(x, radius, z);
    car.add(holder);

    const wheel = makeWheel(width, radius);
    holder.add(wheel);

    if (steer) W.steerPivots.push(holder);
    return holder;
  }

  const FRONT_X = 0.78, REAR_X = 0.76;
  addWheel( FRONT_X, 1.78, 0.305, 0.36, true);
  addWheel(-FRONT_X, 1.78, 0.305, 0.36, true);
  addWheel( REAR_X, -1.78, 0.405, 0.36, false);
  addWheel(-REAR_X, -1.78, 0.405, 0.36, false);

  /* ================= SUSPENSION ================= */
  (function suspension() {
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = 0.017;

    [1, -1].forEach(function (s) {
      // front
      W.rod(v(s * 0.16, 0.20, 1.55), v(s * 0.68, 0.30, 1.80), r, M.carbon, car);
      W.rod(v(s * 0.16, 0.20, 2.02), v(s * 0.68, 0.30, 1.76), r, M.carbon, car);
      W.rod(v(s * 0.16, 0.52, 1.60), v(s * 0.68, 0.45, 1.80), r, M.carbon, car);
      W.rod(v(s * 0.16, 0.52, 1.98), v(s * 0.68, 0.45, 1.76), r, M.carbon, car);
      W.rod(v(s * 0.20, 0.38, 1.92), v(s * 0.68, 0.38, 1.70), 0.013, M.carbon, car);
      W.rod(v(s * 0.55, 0.27, 1.86), v(s * 0.22, 0.50, 1.80), 0.015, M.carbon, car);

      // rear
      W.rod(v(s * 0.16, 0.19, -1.55), v(s * 0.66, 0.30, -1.78), r, M.carbon, car);
      W.rod(v(s * 0.16, 0.19, -2.00), v(s * 0.66, 0.30, -1.76), r, M.carbon, car);
      W.rod(v(s * 0.16, 0.50, -1.60), v(s * 0.66, 0.45, -1.78), r, M.carbon, car);
      W.rod(v(s * 0.16, 0.50, -1.96), v(s * 0.66, 0.45, -1.76), r, M.carbon, car);
      W.rod(v(s * 0.10, 0.36, -1.78), v(s * 0.66, 0.36, -1.78), 0.020, M.silver, car);
    });
  })();

  /* ================= HALO ================= */
  (function halo() {
    const pts = [
      new THREE.Vector3(-0.355, 0.815, -0.46),
      new THREE.Vector3(-0.350, 0.915, -0.22),
      new THREE.Vector3(-0.275, 0.995,  0.10),
      new THREE.Vector3(-0.140, 1.030,  0.29),
      new THREE.Vector3( 0.000, 1.038,  0.335),
      new THREE.Vector3( 0.140, 1.030,  0.29),
      new THREE.Vector3( 0.275, 0.995,  0.10),
      new THREE.Vector3( 0.350, 0.915, -0.22),
      new THREE.Vector3( 0.355, 0.815, -0.46)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 90, 0.028, 12, false);
    W.mesh(geo, M.silver, car);

    // central front pillar
    W.rod(new THREE.Vector3(0, 0.775, 0.40), new THREE.Vector3(0, 1.035, 0.335), 0.024, M.silver, car);

    // rear mounting blocks
    [1, -1].forEach(function (s) {
      W.box(0.05, 0.09, 0.12, M.carbon, s * 0.355, 0.78, -0.50, car);
    });
  })();

  /* ================= COCKPIT ================= */
  (function cockpit() {
    const tilt = 0.18;

    const tub = W.mesh(new THREE.CircleGeometry(1, 40), M.dark, car);
    tub.scale.set(0.285, 0.415, 1);
    tub.rotation.x = -Math.PI / 2 + tilt;
    tub.position.set(0, 0.838, 0.02);

    const rim = W.mesh(new THREE.TorusGeometry(1, 0.030, 10, 56), M.carbon, car);
    rim.scale.set(0.285, 0.415, 1);
    rim.rotation.x = -Math.PI / 2 + tilt;
    rim.position.set(0, 0.840, 0.02);

    // headrest
    const rest = W.box(0.30, 0.10, 0.16, M.carbon, 0, 0.855, -0.30, car);
    rest.rotation.x = -0.25;

    // helmet
    const helmet = W.mesh(new THREE.SphereGeometry(0.115, 32, 24), M.white, car);
    helmet.position.set(0, 0.885, 0.03);

    const visor = W.mesh(new THREE.SphereGeometry(0.117, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), M.visor, car);
    visor.position.copy(helmet.position);
    visor.rotation.x = Math.PI / 2;
    visor.scale.set(1, 1, 0.62);

    const stripe = W.mesh(new THREE.TorusGeometry(0.116, 0.012, 8, 40), M.teal, car);
    stripe.position.copy(helmet.position);
    stripe.rotation.x = Math.PI / 2;
    stripe.rotation.z = 0.3;
  })();

  /* ================= AIRBOX / ROLL HOOP ================= */
  (function airbox() {
    const scoop = W.box(0.20, 0.115, 0.16, M.dark, 0, 0.945, -0.78, car);
    scoop.rotation.x = -0.12;

    const lip = W.box(0.225, 0.020, 0.055, M.carbon, 0, 0.995, -0.86, car);
    lip.rotation.x = -0.12;

    // T-cam
    const tcam = W.box(0.085, 0.048, 0.13, M.dark, 0, 1.012, -0.95, car);
    tcam.rotation.x = -0.05;
    W.box(0.020, 0.020, 0.020, M.teal, 0, 1.040, -0.98, car);

    // engine cover fin
    const fin = W.box(0.014, 0.10, 0.75, M.carbon, 0, 0.905, -1.45, car);
    fin.rotation.x = 0.02;
  })();

  /* ================= MIRRORS ================= */
  [1, -1].forEach(function (s) {
    const stalk = W.rod(
      new THREE.Vector3(s * 0.40, 0.760, 0.22),
      new THREE.Vector3(s * 0.52, 0.795, 0.30),
      0.012, M.carbon, car
    );
    const glass = W.box(0.105, 0.048, 0.032, M.dark, s * 0.545, 0.795, 0.315, car);
    glass.rotation.y = s * -0.22;
    glass.rotation.z = s * 0.10;
  });

  /* ================= LIVERY PINSTRIPE ================= */
  (function pinstripe() {
    const edge = [
      [0.574, 0.620, 0.620], [0.690, 0.680, 0.380], [0.786, 0.690, 0.050],
      [0.756, 0.670, -0.350], [0.668, 0.610, -0.750], [0.561, 0.530, -1.150],
      [0.443, 0.450, -1.550], [0.345, 0.380, -1.850]
    ];

    [1, -1].forEach(function (s) {
      const pts = edge.map(function (p) {
        return new THREE.Vector3(s * p[0], p[1] + 0.004, p[2]);
      });
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 80, 0.0105, 8, false);
      W.mesh(geo, M.teal, car);
    });
  })();

  /* ================= NOSE ACCENT ================= */
  (function noseAccent() {
    const cap = W.mesh(new THREE.SphereGeometry(0.052, 24, 16), M.teal, car);
    cap.position.set(0, 0.235, 2.545);
    cap.scale.set(1.0, 0.72, 1.3);

    // silver arrow band on the nose
    const band = W.box(0.075, 0.012, 0.55, M.silver, 0, 0.352, 2.30, car);
    band.rotation.x = 0.055;
  })();

  /* ================= CONTACT SHADOW ================= */
  (function contactShadow() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 4, 128, 128, 126);
    grd.addColorStop(0.00, 'rgba(0,0,0,1.00)');
    grd.addColorStop(0.22, 'rgba(0,0,0,0.88)');
    grd.addColorStop(0.48, 'rgba(0,0,0,0.45)');
    grd.addColorStop(0.75, 'rgba(0,0,0,0.12)');
    grd.addColorStop(1.00, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(c);
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 2.5),
      new THREE.MeshBasicMaterial({
        map: tex, transparent: true, depthWrite: false, opacity: 1
      })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.008, -0.05);
    blob.renderOrder = 2;
    blob.name = 'contactShadow';
    car.add(blob);

    // tighter core right under the chassis
    const blob2 = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 1.9),
      new THREE.MeshBasicMaterial({
        map: tex, transparent: true, depthWrite: false, opacity: 0.75
      })
    );
    blob2.rotation.x = -Math.PI / 2;
    blob2.position.set(0, 0.010, -0.15);
    blob2.renderOrder = 3;
    blob2.name = 'contactShadow';
    car.add(blob2);
  })();
})();
