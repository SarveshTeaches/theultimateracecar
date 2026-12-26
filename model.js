/* =========================================================
   W11 — body, sidepods, floor, wings
   Axes:  +Z = nose   +Y = up   +X = right
   Scale: 1 unit = 1 metre
   ========================================================= */
(function () {
  'use strict';
  const W = window.W11, M = W.M, car = W.car;
  if (!car) return;

  const bodyMat = M.body;

  /* ================= MONOCOQUE + ENGINE COVER ================= */
  const bodySections = [
    { z: -2.62, cx: 0, yBot: 0.32, yTop: 0.50, halfW: 0.14, p: 0.72 },
    { z: -2.40, cx: 0, yBot: 0.24, yTop: 0.58, halfW: 0.18, p: 0.66 },
    { z: -2.10, cx: 0, yBot: 0.17, yTop: 0.67, halfW: 0.24, p: 0.62 },
    { z: -1.70, cx: 0, yBot: 0.14, yTop: 0.76, halfW: 0.30, p: 0.60 },
    { z: -1.30, cx: 0, yBot: 0.13, yTop: 0.87, halfW: 0.34, p: 0.60 },
    { z: -0.95, cx: 0, yBot: 0.12, yTop: 0.97, halfW: 0.37, p: 0.58 },
    { z: -0.60, cx: 0, yBot: 0.12, yTop: 0.93, halfW: 0.40, p: 0.58 },
    { z: -0.20, cx: 0, yBot: 0.11, yTop: 0.86, halfW: 0.42, p: 0.58 },
    { z:  0.25, cx: 0, yBot: 0.11, yTop: 0.78, halfW: 0.40, p: 0.58 },
    { z:  0.70, cx: 0, yBot: 0.10, yTop: 0.68, halfW: 0.33, p: 0.60 },
    { z:  1.15, cx: 0, yBot: 0.10, yTop: 0.58, halfW: 0.26, p: 0.60 },
    { z:  1.60, cx: 0, yBot: 0.10, yTop: 0.50, halfW: 0.19, p: 0.60 },
    { z:  2.00, cx: 0, yBot: 0.10, yTop: 0.44, halfW: 0.13, p: 0.62 },
    { z:  2.35, cx: 0, yBot: 0.10, yTop: 0.39, halfW: 0.085, p: 0.66 },
    { z:  2.55, cx: 0, yBot: 0.11, yTop: 0.35, halfW: 0.05, p: 0.72 }
  ];
  W.loft(bodySections, bodyMat, car);

  /* ================= SIDEPODS ================= */
  const sidepodSections = [
    { z:  0.62, cx: 0.46, yBot: 0.26, yTop: 0.62, halfW: 0.12, p: 0.72 },
    { z:  0.38, cx: 0.50, yBot: 0.18, yTop: 0.68, halfW: 0.20, p: 0.62 },
    { z:  0.05, cx: 0.52, yBot: 0.14, yTop: 0.69, halfW: 0.28, p: 0.58 },
    { z: -0.35, cx: 0.50, yBot: 0.12, yTop: 0.67, halfW: 0.27, p: 0.58 },
    { z: -0.75, cx: 0.45, yBot: 0.11, yTop: 0.61, halfW: 0.23, p: 0.60 },
    { z: -1.15, cx: 0.39, yBot: 0.10, yTop: 0.53, halfW: 0.18, p: 0.62 },
    { z: -1.55, cx: 0.32, yBot: 0.09, yTop: 0.45, halfW: 0.13, p: 0.64 },
    { z: -1.85, cx: 0.26, yBot: 0.09, yTop: 0.38, halfW: 0.09, p: 0.68 }
  ];

  const podR = W.loft(sidepodSections, bodyMat, car);
  const podL = podR.clone();
  podL.scale.x = -1;
  car.add(podL);

  // sidepod inlets (dark recess)
  [1, -1].forEach(function (s) {
    const inlet = W.mesh(new THREE.CircleGeometry(1, 28), M.dark, car);
    inlet.scale.set(0.155, 0.20, 1);
    inlet.position.set(s * 0.455, 0.44, 0.628);
    inlet.rotation.z = s * 0.12;
  });

  /* ================= FLOOR ================= */
  (function floor() {
    const pts = [
      [0.00,  2.28], [0.44,  2.24], [0.58,  2.00], [0.62,  1.72], [0.68,  1.30],
      [0.74,  0.60], [0.76, -0.20], [0.72, -1.10], [0.60, -1.60], [0.50, -2.00],
      [0.44, -2.28], [0.00, -2.32],
      [-0.44, -2.28], [-0.50, -2.00], [-0.60, -1.60], [-0.72, -1.10], [-0.76, -0.20],
      [-0.74,  0.60], [-0.68,  1.30], [-0.62,  1.72], [-0.58,  2.00], [-0.44,  2.24]
    ];
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
    const m = W.mesh(geo, M.carbonMatte, car);
    m.rotation.x = Math.PI / 2;
    m.position.y = 0.058;
  })();

  /* ================= DIFFUSER ================= */
  (function diffuser() {
    const d = W.box(0.92, 0.022, 0.58, M.carbon, 0, 0.10, -2.10, car);
    d.rotation.x = 0.26;

    for (let i = -2; i <= 2; i++) {
      const strake = W.box(0.014, 0.13, 0.52, M.carbonMatte, i * 0.17, 0.13, -2.12, car);
      strake.rotation.x = 0.26;
    }
  })();

  /* ================= FRONT WING ================= */
  (function frontWing() {
    for (let i = 0; i < 4; i++) {
      const el = W.box(1.90 - i * 0.035, 0.014, 0.32, M.carbon,
        0, 0.060 + i * 0.030, 2.80 - i * 0.086, car);
      el.rotation.x = -0.08 - i * 0.05;
    }

    // neutral centre section under the nose
    W.box(0.34, 0.014, 0.36, M.carbon, 0, 0.100, 2.60, car);

    [1, -1].forEach(function (s) {
      const ep = W.box(0.020, 0.28, 0.56, M.carbon, s * 0.955, 0.150, 2.63, car);
      ep.rotation.x = -0.04;

      const foot = W.box(0.055, 0.016, 0.56, M.carbon, s * 0.945, 0.032, 2.63, car);
      foot.rotation.z = s * 0.16;

      const tip = W.box(0.022, 0.032, 0.56, M.teal, s * 0.962, 0.288, 2.63, car);
      tip.rotation.x = -0.04;
    });

    // nose-to-wing pylons
    [1, -1].forEach(function (s) {
      W.box(0.03, 0.13, 0.20, M.carbon, s * 0.10, 0.20, 2.46, car);
    });
  })();

  /* ================= REAR WING ================= */
  W.rearWing = { flap: null };

  (function rearWing() {
    const main = W.box(1.05, 0.026, 0.34, M.carbon, 0, 0.855, -2.40, car);
    main.rotation.x = 0.16;

    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, 0.905, -2.50);
    car.add(flapPivot);

    const flap = W.box(1.02, 0.020, 0.22, M.carbon, 0, 0, 0, flapPivot);
    flap.position.z = -0.03;
    flap.rotation.x = 0.34;
    W.rearWing.flap = flapPivot;

    // endplates
    [1, -1].forEach(function (s) {
      const ep = W.box(0.022, 0.34, 0.64, M.teal, s * 0.525, 0.855, -2.44, car);

      const top = W.box(0.024, 0.020, 0.64, M.carbon, s * 0.525, 1.022, -2.44, car);
      top.rotation.z = s * 0.05;

      // PETRONAS decal on outer face
      const tex = W.textDecal('PETRONAS', {
        w: 512, h: 128, color: '#04211e',
        font: 'bold 62px Arial, Helvetica, sans-serif'
      });
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(0.50, 0.125),
        new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, metalness: 0.1 })
      );
      decal.position.set(s * 0.538, 0.87, -2.44);
      decal.rotation.y = s * Math.PI / 2;
      car.add(decal);
    });

    // swan-neck pylons
    [1, -1].forEach(function (s) {
      const p = W.box(0.022, 0.30, 0.14, M.carbon, s * 0.10, 0.72, -2.32, car);
      p.rotation.x = -0.18;
    });

    // beam wing
    const beam = W.box(0.86, 0.018, 0.18, M.carbon, 0, 0.50, -2.30, car);
    beam.rotation.x = 0.22;
  })();

  /* ================= BARGEBOARDS ================= */
  [1, -1].forEach(function (s) {
    const b1 = W.box(0.016, 0.26, 0.42, M.carbon, s * 0.60, 0.20, 1.10, car);
    b1.rotation.z = s * 0.10;
    b1.rotation.y = s * 0.16;

    const b2 = W.box(0.016, 0.20, 0.30, M.carbon, s * 0.68, 0.17, 0.92, car);
    b2.rotation.z = s * 0.14;
    b2.rotation.y = s * 0.10;
  });

  /* ================= FLOOR EDGE FLICK ================= */
  [1, -1].forEach(function (s) {
    const flick = W.box(0.02, 0.10, 0.50, M.carbon, s * 0.745, 0.09, -0.60, car);
    flick.rotation.z = s * 0.22;
  });
})();
