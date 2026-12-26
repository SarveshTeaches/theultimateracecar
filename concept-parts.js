/* =========================================================
   W11-X concept parts: ground-effect venturi floor, fighter
   canopy visor, 2026 three-element active rear wing and the
   SF-26-style "Flick Tail Mode" exhaust winglet.
   All authored in car space (+Z nose, +Y up, 1 unit = 1 m)
   so they bolt onto the loaded GLB.
   ========================================================= */
window.W11Parts = (function () {
  'use strict';

  /* ---------------- carbon weave ---------------- */
  function carbonTexture() {
    const s = 256, n = 16, cell = s / n;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = '#06080b';
    g.fillRect(0, 0, s, s);

    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const over = ((x + y) % 4) < 2;
        const grd = g.createLinearGradient(x * cell, y * cell, (x + 1) * cell, (y + 1) * cell);
        if (over) {
          grd.addColorStop(0, '#0b0e12');
          grd.addColorStop(0.5, '#14191f');
          grd.addColorStop(1, '#080b0e');
        } else {
          grd.addColorStop(0, '#05070a');
          grd.addColorStop(0.5, '#0b0e12');
          grd.addColorStop(1, '#030405');
        }
        g.fillStyle = grd;
        g.fillRect(x * cell, y * cell, cell, cell);

        g.strokeStyle = 'rgba(255,255,255,0.022)';
        g.lineWidth = 1;
        for (let k = 2; k < cell; k += 3) {
          g.beginPath();
          if (over) {
            g.moveTo(x * cell, y * cell + k);
            g.lineTo(x * cell + cell, y * cell + k);
          } else {
            g.moveTo(x * cell + k, y * cell);
            g.lineTo(x * cell + k, y * cell + cell);
          }
          g.stroke();
        }
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(26, 26);
    t.anisotropy = 8;
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  const carbonTex = carbonTexture();

  function carbon() {
    return new THREE.MeshPhysicalMaterial({
      map: carbonTex,
      bumpMap: carbonTex,
      bumpScale: 0.002,
      color: 0xbfc5cc,
      metalness: 0.15,
      roughness: 0.55,
      clearcoat: 0.30,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.30,
      side: THREE.DoubleSide
    });
  }

  function matteCarbon() {
    return new THREE.MeshStandardMaterial({
      map: carbonTex, color: 0x9aa0a8, metalness: 0.15,
      roughness: 0.76, envMapIntensity: 0.28, side: THREE.DoubleSide
    });
  }

  const tealMat = new THREE.MeshStandardMaterial({
    color: 0x00d2be, metalness: 0.4, roughness: 0.3,
    emissive: 0x00594f, emissiveIntensity: 0.9, envMapIntensity: 0.5
  });

  /* ---------------- helpers ---------------- */
  function surface(nu, nv, fn, mat) {
    const pos = [], idx = [], uv = [];
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const p = fn(i / nu, j / nv);
        pos.push(p[0], p[1], p[2]);
        uv.push(i / nu, j / nv);
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = i * (nv + 1) + j;
        const b = a + 1;
        const c = a + nv + 1;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* piecewise-smooth lookup in a table sorted by descending key */
  function table(T, z) {
    if (z >= T[0][0]) return T[0][1];
    for (let i = 0; i < T.length - 1; i++) {
      const a = T[i], b = T[i + 1];
      if (z <= a[0] && z >= b[0]) return lerp(a[1], b[1], smoothstep(a[0], b[0], z));
    }
    return T[T.length - 1][1];
  }

  /* soft round sprite for particle systems */
  let spriteTex = null;
  function sprite() {
    if (spriteTex) return spriteTex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0.0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    spriteTex = new THREE.CanvasTexture(c);
    return spriteTex;
  }

  function particles(n, size) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const mat = new THREE.PointsMaterial({
      size: size, map: sprite(), vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    return pts;
  }

  /* NACA-4 style section, inverted (camber pointing down) for downforce.
     Returns a closed loop of [u, w] in chord units, u = 0 at LE, 1 at TE. */
  function airfoil(m, p, t, n) {
    const up = [], lo = [];
    for (let i = 0; i <= n; i++) {
      const b = (i / n) * Math.PI;
      const x = 0.5 * (1 - Math.cos(b));          // cosine spacing
      const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x +
                          0.2843 * x * x * x - 0.1036 * x * x * x * x);
      let yc = x < p ? (m / (p * p)) * (2 * p * x - x * x)
                     : (m / ((1 - p) * (1 - p))) * ((1 - 2 * p) + 2 * p * x - x * x);
      yc = -yc;
      up.push([x, yc + yt]);
      lo.push([x, yc - yt]);
    }
    const loop = [];
    for (let i = n; i >= 0; i--) loop.push(up[i]);      // TE -> LE over the top
    for (let i = 1; i <= n; i++) loop.push(lo[i]);      // LE -> TE underneath
    return loop;
  }

  /* spanwise wing element. Geometry lives in pivot space: chord runs along
     -Z from the hinge, hinge sits at chord fraction `hinge`. Rotating the
     pivot about +X by a positive angle lifts the trailing edge. */
  function wingElement(o, mat) {
    const loop = airfoil(o.m, o.p, o.t, 22);
    const half = o.span / 2;
    const mesh = surface(28, loop.length - 1, function (u, v) {
      const x = -half + u * o.span;
      const k = x / half;
      const spoon = 1 + (o.spoon || 0) * (1 - k * k);
      const c = o.chord * spoon;
      const pt = loop[Math.round(v * (loop.length - 1))];
      return [x, pt[1] * c, -(pt[0] - o.hinge) * c];
    }, mat);
    return mesh;
  }

  /* extrude a 2D outline drawn in the car's (z, y) plane into a plate of
     thickness `t` that is centred on x = 0 */
  function sidePlate(shape, t, mat, bevel) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: t, bevelEnabled: !!bevel, bevelThickness: bevel || 0,
      bevelSize: bevel || 0, bevelSegments: 2, curveSegments: 18
    });
    geo.rotateY(-Math.PI / 2);           // shape X -> car Z, extrude -> car -X
    geo.translate(t / 2, 0, 0);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /* =========================================================
     GROUND-EFFECT FLOOR
     Two venturi tunnels: tall inlet behind the front wheels,
     a throat under the sidepods, then a long expanding diffuser.
     ========================================================= */
  const FZ0 = 1.30, FZ1 = -2.45;

  const ROOF = [               // tunnel roof height above the ground (m)
    [1.30, 0.205], [1.00, 0.150], [0.55, 0.098], [0.00, 0.076],
    [-0.70, 0.078], [-1.30, 0.112], [-1.80, 0.195], [-2.15, 0.295], [-2.45, 0.395]
  ];
  const KEEL = [[1.30, 0.032], [-1.55, 0.032], [-2.00, 0.090], [-2.45, 0.190]];
  const EDGE = [[1.30, 0.036], [-1.60, 0.036], [-2.45, 0.140]];

  function halfWidth(z) {
    if (z > 1.05) return lerp(0.66, 0.80, smoothstep(1.30, 1.05, z));
    if (z > -1.45) return 0.80;
    if (z > -1.80) return lerp(0.80, 0.60, smoothstep(-1.45, -1.80, z));
    return lerp(0.60, 0.565, smoothstep(-1.80, -2.45, z));
  }
  function tunnelC(z) { return lerp(0.42, 0.335, smoothstep(1.30, -1.20, z)); }
  function tunnelW(z) { return lerp(0.25, 0.200, smoothstep(1.30, -1.60, z)); }
  function roofY(z) { return table(ROOF, z); }

  function underY(x, z) {
    const ax = Math.abs(x), xc = tunnelC(z), tw = tunnelW(z);
    const base = lerp(table(KEEL, z), table(EDGE, z), smoothstep(xc - tw, xc + tw, ax));
    const q = (ax - xc) / tw;
    if (Math.abs(q) >= 1) return base;
    const s = 1 - Math.pow(Math.abs(q), 6);
    return base + (roofY(z) - base) * s;
  }
  function topY(x, z) { return Math.max(0.068, underY(x, z) + 0.016); }

  function buildFloor() {
    const g = new THREE.Group();
    g.name = 'conceptFloor';
    const dark = matteCarbon();
    const skin = carbon();
    const NU = 96, NV = 112;

    const zAt = function (u) { return FZ0 + u * (FZ1 - FZ0); };

    /* underside: the tunnels are carved into this heightfield */
    g.add(surface(NU, NV, function (u, v) {
      const z = zAt(u), x = halfWidth(z) * (2 * v - 1);
      return [x, underY(x, z), z];
    }, skin));

    /* top skin (mostly hidden under the bodywork, bulges over the inlets) */
    g.add(surface(NU, NV, function (u, v) {
      const z = zAt(u), x = halfWidth(z) * (2 * v - 1);
      return [x, topY(x, z), z];
    }, dark));

    /* outer edge band */
    [-1, 1].forEach(function (s) {
      g.add(surface(NU, 1, function (u, v) {
        const z = zAt(u), x = s * halfWidth(z);
        return [x, lerp(underY(x, z), topY(x, z), v), z];
      }, dark));
    });

    /* leading edge and trailing edge faces */
    [FZ0, FZ1].forEach(function (z) {
      g.add(surface(NV, 1, function (u, v) {
        const x = halfWidth(z) * (2 * u - 1);
        return [x, lerp(underY(x, z), topY(x, z), v), z];
      }, dark));
    });

    /* diffuser trailing-edge gurney */
    g.add(surface(NV, 1, function (u, v) {
      const x = halfWidth(FZ1) * (2 * u - 1);
      const y = topY(x, FZ1);
      return [x, y + v * 0.028, FZ1 - v * 0.008];
    }, skin));

    /* tunnel inlet fences: tall turning vanes that split and steer the
       inlet flow, curling outboard to push the tyre wake away */
    [-1, 1].forEach(function (s) {
      for (let k = 0; k < 4; k++) {
        const x0 = 0.205 + k * 0.135;
        const turn = (k - 1.2) * 0.045;
        const zEnd = 0.62 - k * 0.06;
        g.add(surface(26, 1, function (u, v) {
          const z = lerp(FZ0 + 0.02, zEnd, u);
          const x = s * (x0 + turn * smoothstep(FZ0, zEnd, z));
          const yTop = underY(x, z) + 0.006;
          const yBot = lerp(0.040, yTop - 0.012, smoothstep(zEnd + 0.25, zEnd, z));
          return [x, lerp(yBot, yTop, v), z];
        }, dark));
      }
    });

    /* floor-edge wing: small cambered element over the floor edge */
    [-1, 1].forEach(function (s) {
      g.add(surface(22, 8, function (u, v) {
        const z = lerp(1.02, 0.30, u);
        const w = halfWidth(z);
        const x = s * (w - 0.03 + v * 0.10);
        const lift = Math.sin(u * Math.PI);
        const y = 0.080 + 0.018 * lift + 0.055 * v * v;
        return [x, y, z - 0.03 * v];
      }, skin));
      // support strut
      g.add(surface(8, 1, function (u, v) {
        const z = lerp(0.95, 0.40, u);
        const x = s * (halfWidth(z) + 0.035);
        return [x, lerp(0.066, 0.092, v), z];
      }, dark));
    });

    /* floor-edge scroll: upturned lip along the side */
    [-1, 1].forEach(function (s) {
      g.add(surface(40, 3, function (u, v) {
        const z = lerp(0.28, -1.42, u);
        const w = halfWidth(z);
        const curl = v * v;
        return [s * (w + 0.026 * v), 0.068 + 0.040 * curl * (0.6 + 0.4 * Math.sin(u * Math.PI)), z];
      }, skin));
    });

    /* diffuser strakes hanging from the tunnel roof (not to the ground) */
    [-1, 1].forEach(function (s) {
      [-0.45, 0.45].forEach(function (qq) {
        g.add(surface(18, 1, function (u, v) {
          const z = lerp(-1.80, FZ1, u);
          const x = s * (tunnelC(z) + qq * tunnelW(z));
          const y0 = underY(x, z) + 0.004;
          const depth = 0.03 + 0.10 * u;
          return [x, y0 - depth * (1 - v), z];
        }, dark));
      });
    });

    /* wooden plank / skid block on the keel */
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.010, 2.5), dark);
    plank.position.set(0, 0.027, -0.25);
    plank.castShadow = true;
    g.add(plank);

    /* ---- live venturi flow: speed follows continuity (v ~ 1/height) ---- */
    const N = 240;
    const flow = particles(N, 0.055);
    flow.name = 'venturiFlow';
    const P = [];
    for (let i = 0; i < N; i++) {
      P.push({ s: i % 2 ? 1 : -1, z: lerp(FZ0, FZ1, Math.random()), q: (Math.random() * 2 - 1) * 0.72, d: Math.random() });
    }
    const hInlet = roofY(FZ0);
    const vMax = hInlet / roofY(0);
    const pa = flow.geometry.attributes.position.array;
    const ca = flow.geometry.attributes.color.array;
    function updateFlow(dt) {
      for (let i = 0; i < N; i++) {
        const p = P[i];
        const h = roofY(p.z);
        const speed = hInlet / h;                 // relative to the inlet
        p.z -= 0.85 * speed * dt;
        if (p.z < FZ1 - 0.25) { p.z = FZ0 + 0.05; p.q = (Math.random() * 2 - 1) * 0.72; p.d = Math.random(); }
        const z = Math.max(FZ1, p.z);
        const x = p.s * (tunnelC(z) + p.q * tunnelW(z));
        let y = underY(x, z) - 0.010 - p.d * 0.35 * underY(x, z);
        if (p.z < FZ1) y += (FZ1 - p.z) * 0.9;   // exit plume lifts as it leaves
        pa[i * 3] = x; pa[i * 3 + 1] = Math.max(0.012, y); pa[i * 3 + 2] = p.z;
        const k = Math.min(1, (speed - 0.5) / (vMax - 0.5));
        const fade = p.z > FZ0 - 0.15 ? (FZ0 - p.z) / 0.15 : (p.z < FZ1 ? Math.max(0, 1 - (FZ1 - p.z) / 0.25) : 1);
        ca[i * 3] = (0.0 + 0.95 * k * k) * fade;
        ca[i * 3 + 1] = (0.65 + 0.35 * k) * fade;
        ca[i * 3 + 2] = (0.60 + 0.40 * k) * fade;
      }
      flow.geometry.attributes.position.needsUpdate = true;
      flow.geometry.attributes.color.needsUpdate = true;
    }
    updateFlow(0);
    g.add(flow);
    g.userData.update = updateFlow;
    g.userData.flow = flow;

    return g;
  }

  /* =========================================================
     CANOPY VISOR — fighter-style teardrop. Glass from the nose
     to the head, carbon fairing behind it blending into the
     airbox. The glass hinges up from the rear like a jet.
     ========================================================= */
  const CANOPY = [            // z, half-width, sill y, crown y
    [0.84, 0.060, 0.692, 0.700],
    [0.70, 0.165, 0.690, 0.752],
    [0.50, 0.240, 0.705, 0.860],
    [0.25, 0.282, 0.735, 0.960],
    [0.00, 0.295, 0.760, 1.018],
    [-0.22, 0.282, 0.760, 1.040],
    [-0.40, 0.225, 0.745, 1.028],
    [-0.55, 0.150, 0.730, 1.005],
    [-0.64, 0.100, 0.725, 0.990]
  ];
  function canopyAt(z) {
    const C = CANOPY;
    if (z >= C[0][0]) return C[0].slice(1);
    for (let i = 0; i < C.length - 1; i++) {
      const a = C[i], b = C[i + 1];
      if (z <= a[0] && z >= b[0]) {
        // Catmull-Rom through neighbours for a smooth profile
        const p0 = C[Math.max(0, i - 1)], p3 = C[Math.min(C.length - 1, i + 2)];
        const t = (a[0] - z) / (a[0] - b[0]);
        const t2 = t * t, t3 = t2 * t;
        const out = [];
        for (let k = 1; k <= 3; k++) {
          out.push(0.5 * ((2 * a[k]) + (-p0[k] + b[k]) * t +
            (2 * p0[k] - 5 * a[k] + 4 * b[k] - p3[k]) * t2 +
            (-p0[k] + 3 * a[k] - 3 * b[k] + p3[k]) * t3));
        }
        return out;
      }
    }
    return C[C.length - 1].slice(1);
  }
  function canopyPoint(z, v, inflate) {
    const c = canopyAt(z);
    const w = c[0] + (inflate || 0), sill = c[1] - 0.015, crown = c[2] + (inflate || 0);
    const a = (v * 2 - 1) * Math.PI / 2;        // -90deg .. +90deg around
    const sn = Math.sin(a), cs = Math.cos(a);
    const e = 0.78;                              // superellipse exponent: boxy shoulders
    const x = w * Math.sign(sn) * Math.pow(Math.abs(sn), e);
    const y = sill + (crown - sill) * Math.pow(Math.abs(cs), e);
    return [x, y, z];
  }

  const HINGE_Z = -0.22;

  function buildVisor() {
    const g = new THREE.Group();
    g.name = 'conceptVisor';

    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x0d1d26,
      metalness: 0.35,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.58,
      emissive: 0x00211e,
      emissiveIntensity: 0.25,
      envMapIntensity: 1.8,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const frame = new THREE.MeshStandardMaterial({
      color: 0x0b0e12, metalness: 0.6, roughness: 0.32, envMapIntensity: 0.8
    });
    const skin = carbon();

    /* hinge group: glass + frame lift together */
    const crownAtHinge = canopyAt(HINGE_Z)[2];
    const hinge = new THREE.Group();
    hinge.name = 'canopyHinge';
    hinge.position.set(0, crownAtHinge, HINGE_Z);
    g.add(hinge);
    const off = function (p) { return [p[0], p[1] - crownAtHinge, p[2] - HINGE_Z]; };

    const zFront = CANOPY[0][0];
    const glassMesh = surface(56, 40, function (u, v) {
      const z = lerp(zFront, HINGE_Z, u);
      return off(canopyPoint(z, v));
    }, glass);
    glassMesh.renderOrder = 4;
    glassMesh.castShadow = false;
    hinge.add(glassMesh);

    /* sill rails + front bow, all part of the moving frame */
    [-1, 1].forEach(function (s) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const z = lerp(zFront - 0.01, HINGE_Z, i / 24);
        const p = off(canopyPoint(z, s > 0 ? 1 : 0, 0.004));
        pts.push(new THREE.Vector3(p[0], p[1] + 0.004, p[2]));
      }
      const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.011, 8, false), frame);
      rail.castShadow = true;
      hinge.add(rail);
    });

    /* rear arch of the glass (frame hoop at the hinge line) */
    const arch = [];
    for (let i = 0; i <= 28; i++) {
      const p = off(canopyPoint(HINGE_Z, i / 28, 0.006));
      arch.push(new THREE.Vector3(p[0], p[1], p[2]));
    }
    hinge.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch), 56, 0.016, 8, false), frame));

    /* thin teal anti-glare strip down the centreline */
    const spine = [];
    for (let i = 0; i <= 20; i++) {
      const z = lerp(zFront - 0.04, HINGE_Z, i / 20);
      const p = off(canopyPoint(z, 0.5, 0.002));
      spine.push(new THREE.Vector3(p[0], p[1], p[2]));
    }
    hinge.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spine), 40, 0.0045, 6, false), tealMat));

    /* fixed carbon fairing behind the head, blends into the airbox */
    const fairing = surface(20, 32, function (u, v) {
      const z = lerp(HINGE_Z, CANOPY[CANOPY.length - 1][0], u);
      return canopyPoint(z, v, -0.002);
    }, skin);
    g.add(fairing);

    /* solid carbon rear cockpit bulkhead sealing the arch at HINGE_Z (no gap inside canopy) */
    const bulkhead = surface(14, 32, function (u, v) {
      const p = canopyPoint(HINGE_Z - 0.006, v, -0.003);
      const baseY = 0.56;
      const x = p[0] * (1 - 0.14 * u);
      const y = lerp(p[1], baseY, u);
      // slight concave dish backward for cockpit headroom
      const z = p[2] - 0.035 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return [x, y, z];
    }, matteCarbon());
    g.add(bulkhead);

    /* sculpted matte-alcantara driver headrest pad against the bulkhead */
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x0d1015, metalness: 0.05, roughness: 0.92, side: THREE.DoubleSide
    });
    const headrest = surface(12, 20, function (u, v) {
      // u: bottom -> top (y = 0.63..0.85), v: left -> right (x = -0.15..+0.15)
      const q = v * 2 - 1;
      const x = q * 0.155;
      const y = lerp(0.62, 0.86, u);
      // side bolsters wrap slightly forward around the helmet
      const bolster = 0.045 * Math.pow(Math.abs(q), 2.2) * Math.sin(u * Math.PI);
      const crown = 0.022 * Math.sin(u * Math.PI) * (1 - q * q);
      const z = HINGE_Z - 0.012 + bolster + crown;
      return [x, y, z];
    }, padMat);
    g.add(headrest);

    /* subtle teal cockpit roll-pad accent bar across top of headrest */
    const hTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.006, 0.010), tealMat);
    hTrim.position.set(0, 0.858, HINGE_Z - 0.005);
    g.add(hTrim);

    /* ---- overhead F1 roof airbox + self-contained cooling-nozzle engine cover ----
       Takes in air above the canopy, expands into a ribbed passive-cooling plenum
       to drop air temperature (raising density), then converges smoothly into a
       high-speed tail nozzle aimed straight onto the 2026 rear wing — zero extra
       moving components, pure bodywork geometry. */
    const INTAKE = [ // z, halfW, yBot, yTop
      [-0.25, 0.130, 1.026, 1.158],
      [-0.45, 0.168, 0.975, 1.148],
      [-0.85, 0.192, 0.895, 1.105],
      [-1.30, 0.155, 0.818, 1.022],
      [-1.78, 0.102, 0.772, 0.928],
      [-2.12, 0.078, 0.762, 0.870],
      [-2.30, 0.068, 0.762, 0.848]
    ];
    function intakeAt(z) {
      if (z >= INTAKE[0][0]) return INTAKE[0].slice(1);
      for (let i = 0; i < INTAKE.length - 1; i++) {
        const a = INTAKE[i], b = INTAKE[i + 1];
        if (z <= a[0] && z >= b[0]) {
          const t = smoothstep(a[0], b[0], z);
          return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
        }
      }
      return INTAKE[INTAKE.length - 1].slice(1);
    }

    // continuous sculpted carbon engine cover + converging nozzle (with flush cooling flutes in the mid-plenum)
    const shroud = surface(54, 34, function (u, v) {
      const z = lerp(INTAKE[0][0], INTAKE[INTAKE.length - 1][0], u);
      const p = intakeAt(z);
      const a = (v * 2 - 1) * Math.PI / 2;
      const sn = Math.sin(a), cs = Math.cos(a);
      const coolZone = Math.sin(smoothstep(-0.45, -1.45, z) * Math.PI);
      const rib = 0.0045 * coolZone * Math.sin(v * Math.PI * 10) * Math.sin(v * Math.PI);
      const x = (p[0] + rib) * Math.sign(sn) * Math.pow(Math.abs(sn), 0.74);
      const y = p[1] + (p[2] - p[1] + rib) * Math.pow(Math.abs(cs), 0.80);
      return [x, y, z];
    }, skin);
    g.add(shroud);

    // underside belly of the converging nozzle tail so it's closed cleanly above the engine cover
    const nozzleBelly = surface(24, 14, function (u, v) {
      const z = lerp(-1.35, INTAKE[INTAKE.length - 1][0], u);
      const p = intakeAt(z);
      const x = p[0] * (2 * v - 1);
      const arch = 0.014 * (1 - Math.pow(2 * v - 1, 2));
      return [x, p[1] - arch, z];
    }, matteCarbon());
    g.add(nozzleBelly);

    // dark recessed airbox throat inside the front intake mouth
    const throatMat = new THREE.MeshStandardMaterial({
      color: 0x030508, metalness: 0.1, roughness: 0.92, side: THREE.DoubleSide
    });
    const throat = surface(10, 24, function (u, v) {
      const z = lerp(-0.255, -0.44, u);
      const p = intakeAt(z);
      const s = 0.84 * (1 - 0.16 * u);
      const a = (v * 2 - 1) * Math.PI / 2;
      const sn = Math.sin(a), cs = Math.cos(a);
      const x = p[0] * s * Math.sign(sn) * Math.pow(Math.abs(sn), 0.74);
      const y = p[1] + 0.008 + (p[2] - p[1] - 0.014) * s * Math.pow(Math.abs(cs), 0.80);
      return [x, y, z];
    }, throatMat);
    g.add(throat);

    // dark converging rear nozzle exit opening aimed straight at the rear wing
    const exitPlug = new THREE.Mesh(new THREE.CircleGeometry(0.058, 22), throatMat);
    exitPlug.scale.set(1.08, 0.62, 1);
    exitPlug.position.set(0, 0.802, -2.292);
    exitPlug.rotation.y = Math.PI;
    g.add(exitPlug);

    // icy-teal rim highlighting the converging exit nozzle
    const exitLipPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      exitLipPts.push(new THREE.Vector3(Math.cos(a) * 0.066, 0.803 + Math.sin(a) * 0.040, -2.302));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(exitLipPts, true), 40, 0.0038, 6, true), tealMat));

    // sharp intake lip ring + subtle PETRONAS teal inner rim
    const lipPts = [];
    for (let i = 0; i <= 24; i++) {
      const v = i / 24;
      const a = (v * 2 - 1) * Math.PI / 2;
      const sn = Math.sin(a), cs = Math.cos(a);
      const p = INTAKE[0];
      const x = p[1] * Math.sign(sn) * Math.pow(Math.abs(sn), 0.74);
      const y = p[2] + (p[3] - p[2]) * Math.pow(Math.abs(cs), 0.80);
      lipPts.push(new THREE.Vector3(x, y, p[0] + 0.004));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lipPts), 40, 0.0075, 8, false), frame));
    const tealLipPts = lipPts.map(function (pt) { return new THREE.Vector3(pt.x * 0.94, pt.y - 0.003, pt.z - 0.004); });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tealLipPts), 40, 0.0032, 6, false), tealMat));

    // internal Mercedes-style roll-hoop splitter blades inside the intake
    [-0.044, 0.044].forEach(function (x) {
      const split = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.095, 0.11), frame);
      split.position.set(x, 1.084, -0.315);
      split.rotation.z = x > 0 ? 0.16 : -0.16;
      g.add(split);
    });
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.007, 0.08), frame);
    crossBar.position.set(0, 1.076, -0.315);
    g.add(crossBar);

    // F1 broadcast T-cam mounted atop the roof air intake
    const tStem = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.052, 0.042), frame);
    tStem.position.set(0, 1.182, -0.39);
    g.add(tStem);
    const tBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.015, 0.036), frame);
    tBar.position.set(0, 1.208, -0.39);
    g.add(tBar);
    [-1, 1].forEach(function (s) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.017, 0.038), tealMat);
      cap.position.set(s * 0.105, 1.208, -0.39);
      g.add(cap);
    });

    /* ---- live cooling-nozzle airflow visualization ---- */
    const ND = 220;
    const ductFlow = particles(ND, 0.042);
    ductFlow.name = 'engineCoverJet';
    const dpa = ductFlow.geometry.attributes.position.array;
    const dca = ductFlow.geometry.attributes.color.array;
    const DP = [];
    for (let i = 0; i < ND; i++) {
      DP.push({
        z: lerp(0.12, -3.15, Math.random()),
        ox: (Math.random() - 0.5) * 2,
        oy: Math.random()
      });
    }
    function updateDuctFlow(dt) {
      for (let i = 0; i < ND; i++) {
        const p = DP[i];
        let spd = 1.15;
        if (p.z < -0.30 && p.z > -1.35) spd = 0.85;
        else if (p.z <= -1.35 && p.z > -2.30) spd = lerp(0.9, 2.5, smoothstep(-1.35, -2.30, p.z));
        else if (p.z <= -2.30) spd = 2.75;

        p.z -= spd * dt;
        if (p.z < -3.25) {
          p.z = 0.18 + Math.random() * 0.15;
          p.ox = (Math.random() - 0.5) * 2;
          p.oy = Math.random();
        }

        let x, y, alpha = 1;
        if (p.z > -0.25) {
          const f = smoothstep(0.25, -0.25, p.z);
          x = p.ox * lerp(0.16, 0.095, f);
          y = lerp(1.13, 1.09, f) + (p.oy - 0.5) * lerp(0.10, 0.085, f);
          alpha = smoothstep(0.25, 0.0, p.z) * 0.85;
        } else if (p.z >= -2.30) {
          const info = intakeAt(p.z);
          x = p.ox * info[0] * 0.72;
          y = info[2] + 0.012 - (1 - p.oy) * 0.015;
          alpha = 0.38;
        } else {
          const dz = -2.30 - p.z;
          const spread = 0.052 + dz * 0.22;
          x = p.ox * spread;
          y = 0.805 + (p.oy - 0.45) * (0.045 + dz * 0.11) + dz * 0.14;
          alpha = Math.max(0, 1 - dz / 0.95);
        }

        dpa[i * 3] = x; dpa[i * 3 + 1] = y; dpa[i * 3 + 2] = p.z;

        const coolT = smoothstep(-0.10, -2.25, p.z);
        dca[i * 3]     = lerp(1.00, 0.18, coolT) * alpha;
        dca[i * 3 + 1] = lerp(0.62, 0.92, coolT) * alpha;
        dca[i * 3 + 2] = lerp(0.18, 1.00, coolT) * alpha;
      }
      ductFlow.geometry.attributes.position.needsUpdate = true;
      ductFlow.geometry.attributes.color.needsUpdate = true;
    }
    updateDuctFlow(0);
    g.add(ductFlow);

    g.userData.update = updateDuctFlow;
    g.userData.hinge = hinge;
    return g;
  }

  /* =========================================================
     2026 REAR WING — main plane + two active flaps, rounded
     endplates with LED rain lights, twin swan-neck pylons.
     Z-mode (corners): flaps at high incidence.
     X-mode (straights): lower flap flattens, top flap does the
     SF-26 "macarena" flip and ends up inverted.
     ========================================================= */
  const WING = {
    span: 0.986,
    main:  { le: [0.800, -2.400], chord: 0.265, a: 0.10 },
    flap1: { hinge: [0.870, -2.676], chord: 0.150, h: 0.35, a: 0.50, aX: 0.04 },
    flap2: { hinge: [0.968, -2.768], chord: 0.100, h: 0.50, a: 0.85, aX: Math.PI + 0.02 }
  };

  function buildRearWing() {
    const g = new THREE.Group();
    g.name = 'conceptRearWing';
    const skin = carbon();
    const dark = matteCarbon();

    /* main plane (fixed) */
    const main = new THREE.Group();
    main.position.set(0, WING.main.le[0], WING.main.le[1]);
    main.rotation.x = WING.main.a;
    main.add(wingElement({ span: WING.span, chord: WING.main.chord, m: 0.075, p: 0.42, t: 0.12, hinge: 0, spoon: 0.10 }, skin));
    g.add(main);

    /* flap 1 */
    const f1 = new THREE.Group();
    f1.position.set(0, WING.flap1.hinge[0], WING.flap1.hinge[1]);
    f1.rotation.x = WING.flap1.a;
    f1.add(wingElement({ span: WING.span, chord: WING.flap1.chord, m: 0.06, p: 0.40, t: 0.10, hinge: WING.flap1.h }, skin));
    g.add(f1);

    /* flap 2 (macarena) */
    const f2 = new THREE.Group();
    f2.position.set(0, WING.flap2.hinge[0], WING.flap2.hinge[1]);
    f2.rotation.x = WING.flap2.a;
    f2.add(wingElement({ span: WING.span, chord: WING.flap2.chord, m: 0.05, p: 0.40, t: 0.11, hinge: WING.flap2.h }, skin));
    // teal trailing-edge stripe so the flip reads clearly
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(WING.span * 0.92, 0.004, 0.012), tealMat);
    stripe.position.set(0, 0.0, -(1 - WING.flap2.h) * WING.flap2.chord + 0.008);
    f2.add(stripe);
    g.add(f2);

    /* endplates: 2026 rules want rounded corners blending into the planes */
    const ep = new THREE.Shape();
    ep.moveTo(-2.355, 0.600);
    ep.lineTo(-2.345, 0.850);
    ep.quadraticCurveTo(-2.335, 1.040, -2.470, 1.045);
    ep.lineTo(-2.790, 1.045);
    ep.quadraticCurveTo(-2.850, 1.045, -2.850, 0.985);
    ep.lineTo(-2.850, 0.760);
    ep.quadraticCurveTo(-2.850, 0.640, -2.740, 0.620);
    ep.quadraticCurveTo(-2.560, 0.590, -2.355, 0.600);

    // three louvre slots near the top-front (tip-vortex relief)
    for (let k = 0; k < 3; k++) {
      const hole = new THREE.Path();
      const z0 = -2.43 - k * 0.055, y0 = 1.005 - k * 0.006;
      hole.moveTo(z0, y0);
      hole.lineTo(z0 - 0.035, y0 - 0.012);
      hole.lineTo(z0 - 0.035, y0 - 0.020);
      hole.lineTo(z0, y0 - 0.008);
      hole.lineTo(z0, y0);
      ep.holes.push(hole);
    }

    const halfSpan = WING.span / 2;
    [-1, 1].forEach(function (s) {
      const plate = sidePlate(ep, 0.012, skin, 0.003);
      plate.position.x = s * (halfSpan + 0.009);
      g.add(plate);

      // teal leading-edge piping
      const pipe = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * (halfSpan + 0.018), 0.61, -2.353),
        new THREE.Vector3(s * (halfSpan + 0.018), 0.85, -2.343),
        new THREE.Vector3(s * (halfSpan + 0.018), 0.99, -2.372),
        new THREE.Vector3(s * (halfSpan + 0.018), 1.046, -2.470),
        new THREE.Vector3(s * (halfSpan + 0.018), 1.047, -2.780)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(pipe, 40, 0.0045, 6, false), tealMat));

      // LED rain light strip on the trailing edge
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.010, 0.17, 0.008),
        new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2236, emissiveIntensity: 2.2 })
      );
      led.position.set(s * (halfSpan + 0.009), 0.885, -2.856);
      g.add(led);

      // actuator pod on the inner face (keeps the centre of the wing clean)
      const pod = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), dark);
      pod.scale.set(0.018, 0.034, 0.075);
      pod.position.set(s * (halfSpan - 0.010), WING.flap2.hinge[0], WING.flap2.hinge[1] + 0.01);
      pod.castShadow = true;
      g.add(pod);
    });

    /* twin swan-neck pylons: hang the main plane from its top surface */
    [-1, 1].forEach(function (s) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.555, -2.150),
        new THREE.Vector3(0, 0.700, -2.215),
        new THREE.Vector3(0, 0.835, -2.300),
        new THREE.Vector3(0, 0.885, -2.400),
        new THREE.Vector3(0, 0.866, -2.480),
        new THREE.Vector3(0, 0.836, -2.520)
      ]);
      const neck = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.020, 10, false), skin);
      neck.scale.x = 0.42;
      neck.position.x = s * 0.075;
      neck.castShadow = true;
      g.add(neck);
    });

    g.userData.flap1 = f1;
    g.userData.flap2 = f2;
    g.userData.setMode = function (x) {
      // stage it: flap 1 opens first, flap 2 flips through behind it
      const a = smoothstep(0, 0.7, x);
      const b = smoothstep(0.15, 1, x);
      f1.rotation.x = lerp(WING.flap1.a, WING.flap1.aX, a);
      f2.rotation.x = lerp(WING.flap2.a, WING.flap2.aX, b);
    };
    return g;
  }

  /* =========================================================
     FLICK TAIL MODE (FTM) — the Ferrari SF-26 trick.
     A small winglet sits just behind and above the exhaust
     tailpipe. "Flicked" up, it turns the hot exhaust plume
     upward into the low-pressure zone under the rear wing,
     an upwash that also scavenges flow out of the diffuser.
     ========================================================= */
  const EXHAUST = new THREE.Vector3(0, 0.468, -2.302);

  function buildTail() {
    const g = new THREE.Group();
    g.name = 'conceptTail';
    const skin = carbon();
    const dark = matteCarbon();

    /* tailpipe extension + heat-tinted lip so the exit is readable */
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.034, 0.05, 24, 1, true), new THREE.MeshStandardMaterial({
      color: 0x3a2a22, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide,
      emissive: 0x3a1204, emissiveIntensity: 0.6
    }));
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(EXHAUST.x, EXHAUST.y, EXHAUST.z - 0.005);
    g.add(pipe);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
    glow.position.set(EXHAUST.x, EXHAUST.y, EXHAUST.z + 0.012);
    glow.rotation.y = Math.PI;
    g.add(glow);

    /* the winglet: short-span, high-camber, hinged at its leading edge */
    const SPAN = 0.27;
    const pivot = new THREE.Group();
    pivot.name = 'ftmPivot';
    pivot.position.set(0, EXHAUST.y + 0.032, EXHAUST.z - 0.055);
    const blade = wingElement({ span: SPAN, chord: 0.100, m: 0.095, p: 0.45, t: 0.115, hinge: 0, spoon: 0.15 }, skin);
    // flip camber so the winglet's suction side faces the plume (it turns flow UP)
    blade.scale.y = -1;
    pivot.add(blade);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(SPAN * 0.95, 0.0045, 0.010), tealMat);
    lip.position.set(0, 0.007, -0.096);
    pivot.add(lip);
    // mini endplates
    [-1, 1].forEach(function (s) {
      const sh = new THREE.Shape();
      sh.moveTo(0.014, -0.025);
      sh.quadraticCurveTo(0.018, 0.032, -0.035, 0.036);
      sh.lineTo(-0.106, 0.032);
      sh.quadraticCurveTo(-0.112, -0.014, -0.080, -0.025);
      sh.lineTo(0.014, -0.025);
      const plate = sidePlate(sh, 0.007, skin, 0.0015);
      // sidePlate maps shape X -> car Z; shift so it sits in pivot space
      plate.position.set(s * (SPAN / 2 + 0.0035), 0, 0);
      pivot.add(plate);
    });
    g.add(pivot);

    /* mounting: two slim struts down to the crash structure */
    [-1, 1].forEach(function (s) {
      const a = new THREE.Vector3(s * 0.105, 0.352, -2.395);
      const b = new THREE.Vector3(s * 0.105, EXHAUST.y + 0.030, EXHAUST.z - 0.060);
      const dir = new THREE.Vector3().subVectors(b, a);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.009, dir.length(), 0.028), dark);
      strut.position.copy(a).add(b).multiplyScalar(0.5);
      strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      strut.castShadow = true;
      g.add(strut);
    });

    /* ---- exhaust plume ---- */
    const N = 280;
    const plume = particles(N, 0.052);
    plume.name = 'exhaustPlume';
    const pa = plume.geometry.attributes.position.array;
    const ca = plume.geometry.attributes.color.array;
    const P = [];
    function spawn(p, age) {
      const r = Math.sqrt(Math.random()) * 0.02, th = Math.random() * Math.PI * 2;
      p.x = EXHAUST.x + Math.cos(th) * r;
      p.y = EXHAUST.y + Math.sin(th) * r;
      p.z = EXHAUST.z - 0.01;
      p.vx = (Math.random() - 0.5) * 0.18;
      p.vy = (Math.random() - 0.5) * 0.18 + 0.05;
      p.vz = -2.0 - Math.random() * 0.5;
      p.age = age || 0;
      p.life = 0.55 + Math.random() * 0.25;
    }
    for (let i = 0; i < N; i++) { const p = {}; spawn(p, Math.random() * 0.7); P.push(p); }

    let flick = 0;
    const wingUnderside = 0.79;           // main plane underside height
    function updatePlume(dt) {
      // winglet trailing-edge height at the current flick angle
      const ang = pivot.rotation.x;
      const teY = pivot.position.y + 0.085 * Math.sin(ang);
      const teZ = pivot.position.z - 0.085 * Math.cos(ang);
      for (let i = 0; i < N; i++) {
        const p = P[i];
        p.age += dt;
        if (p.age > p.life) spawn(p);
        // deflection by the winglet: flow that passes under the blade is turned
        if (flick > 0.02 && p.z < pivot.position.z && p.z > teZ - 0.04 && Math.abs(p.x) < SPAN / 2) {
          const turn = flick * 26 * dt;
          p.vy += turn * 1.25;
          p.vz *= 1 - 0.9 * flick * dt;
          if (p.y > teY + 0.01) p.vy += turn * 0.4;
        }
        // upwash continues toward the wing's low-pressure underside
        if (flick > 0.02 && p.z < teZ && p.y < wingUnderside) p.vy += flick * 3.2 * dt;
        p.vy += 0.25 * dt;                 // buoyancy of hot gas
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y > wingUnderside - 0.01 && p.z < -2.40) { p.vy *= 0.2; p.vz -= 1.5 * dt; }
        pa[i * 3] = p.x; pa[i * 3 + 1] = p.y; pa[i * 3 + 2] = p.z;
        const t = p.age / p.life;
        const f = (1 - t) * (1 - t) * Math.min(1, p.age * 30);
        ca[i * 3] = f * 1.0;
        ca[i * 3 + 1] = f * (0.42 + 0.35 * (1 - t));
        ca[i * 3 + 2] = f * (0.16 + 0.25 * t);
      }
      plume.geometry.attributes.position.needsUpdate = true;
      plume.geometry.attributes.color.needsUpdate = true;
    }
    g.add(plume);

    g.userData.pivots = [pivot];
    g.userData.setFlick = function (v) {
      flick = v;
      pivot.rotation.x = 0.06 + 0.56 * v;   // ~3.5 deg neutral -> ~35 deg flicked
    };
    g.userData.update = updatePlume;
    g.userData.setFlick(0);
    return g;
  }

  /* =========================================================
     TYRE WINGLETS — best aero wheel furniture from F1 history:
     1) Front over-wheel wake-control brows (2022-2025 ground
        effect era) + inboard brake-duct cascade vanes (2008).
        Returned per-side in wheel-local space so they pivot
        with the front uprights when DAS changes toe angle.
     2) Rear multi-tier brake-duct winglets (W11 / 2022-25)
        sealing the diffuser exit from rear tyre squirt.
     ========================================================= */
  function buildFrontWheelWinglet(s) {
    // authored in front-wheel local space (origin = wheel centre, R = 0.296, halfW = 0.165)
    const g = new THREE.Group();
    g.name = 'frontWheelWinglet' + (s > 0 ? 'R' : 'L');
    const skin = carbon();
    const dark = matteCarbon();
    const R = 0.314;

    /* 1. Sculpted over-wheel brow hugging the inboard-top shoulder of the front tyre */
    const brow = surface(32, 10, function (u, v) {
      // angle from +20 deg ahead of TDC to -62 deg behind TDC
      const ang = lerp(0.35, -1.08, u);
      const flare = 0.012 * Math.sin(u * Math.PI);
      const r = R + flare + 0.010 * (1 - v);
      // inboard edge just inside the tyre shoulder, arching over ~58% of the tread
      const xIn = -s * 0.185;
      const xOut = -s * 0.015;
      const x = lerp(xIn, xOut, v) - s * 0.018 * Math.pow(u, 1.4) * (1 - v);
      const y = r * Math.cos(ang);
      const z = r * Math.sin(ang);
      return [x, y, z];
    }, skin);
    g.add(brow);

    /* turned-down inboard fence along the inner edge of the brow */
    const fence = surface(32, 2, function (u, v) {
      const ang = lerp(0.32, -1.05, u);
      const rOuter = R + 0.012 * Math.sin(u * Math.PI) + 0.010;
      const r = lerp(rOuter, rOuter - 0.055 * (0.55 + 0.45 * Math.sin(u * Math.PI)), v);
      const x = -s * (0.185 + 0.018 * Math.pow(u, 1.4));
      return [x, r * Math.cos(ang), r * Math.sin(ang)];
    }, dark);
    g.add(fence);

    /* PETRONAS teal leading-edge trim on the brow */
    const trimPts = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const ang = lerp(0.35, -1.08, u);
      const r = R + 0.012 * Math.sin(u * Math.PI) + 0.002;
      trimPts.push(new THREE.Vector3(-s * 0.015, r * Math.cos(ang), r * Math.sin(ang)));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 36, 0.004, 6, false), tealMat));

    /* upright mounting stay connecting brow to the inboard brake duct */
    const stay = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.048), dark);
    stay.position.set(-s * 0.188, 0.16, -0.04);
    stay.rotation.x = 0.22;
    stay.castShadow = true;
    g.add(stay);

    /* 2. 2008-style inboard brake-duct / wheel-wake cascade vanes */
    for (let k = 0; k < 2; k++) {
      const y0 = 0.06 - k * 0.095;
      const vane = surface(12, 4, function (u, v) {
        const z = lerp(0.11, -0.18, u);
        const x = -s * (0.188 + v * 0.055 + 0.025 * u);
        const y = y0 + 0.025 * Math.sin(u * Math.PI) + 0.022 * v;
        return [x, y, z];
      }, skin);
      g.add(vane);
    }

    return g;
  }

  function buildRearWheelWinglets() {
    // mounted around the inboard face of the rear tyres (centres at x=±0.797, y=0.298, z=-2.068)
    const g = new THREE.Group();
    g.name = 'rearWheelWinglets';
    const skin = carbon();
    const dark = matteCarbon();

    [-1, 1].forEach(function (s) {
      const side = new THREE.Group();
      side.position.set(s * 0.592, 0.298, -2.068);

      // carbon vertical brake-duct fence hugging the inboard rear tyre wall
      const sh = new THREE.Shape();
      sh.moveTo(0.16, -0.18);
      sh.quadraticCurveTo(0.22, 0.02, 0.14, 0.20);
      sh.lineTo(-0.22, 0.16);
      sh.quadraticCurveTo(-0.27, -0.02, -0.20, -0.18);
      sh.lineTo(0.16, -0.18);
      const backplate = sidePlate(sh, 0.008, dark, 0.0015);
      side.add(backplate);

      // 4-tier stacked rear brake-duct cascade winglets (W11 / ground-effect diffuser sealers)
      for (let k = 0; k < 4; k++) {
        const y0 = 0.115 - k * 0.068;
        const chord = 0.24 - k * 0.015;
        const w = surface(14, 4, function (u, v) {
          const z = lerp(0.06, 0.06 - chord, u);
          const x = -s * (0.004 + v * (0.062 - k * 0.004));
          const y = y0 + 0.026 * u + 0.010 * Math.sin(u * Math.PI) + 0.012 * v;
          return [x, y, z];
        }, skin);
        side.add(w);
      }

      // subtle teal accent edge on top cascade element
      const accent = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.004, 0.008), tealMat);
      accent.position.set(-s * 0.032, 0.145, -0.178);
      side.add(accent);

      g.add(side);
    });

    return g;
  }

  /* =========================================================
     2026 ACTIVE FRONT WING — swept main plane + twin split
     active upper flaps + rounded sculpted endplates & footplates.
     In X-mode, both upper flaps flatten in sync with the rear
     wing to keep the Centre of Pressure (aero balance) steady.
     ========================================================= */
  function buildFrontWing() {
    const g = new THREE.Group();
    g.name = 'conceptFrontWing';
    const skin = carbon();
    const dark = matteCarbon();
    const SPAN = 1.84;

    /* main plane (swept back slightly outboard, subtle central spoon) */
    const main = surface(32, 16, function (u, v) {
      const q = u * 2 - 1; // -1..+1 across span
      const x = q * (SPAN / 2);
      const sweep = 0.14 * Math.abs(q);
      const chord = 0.24 - 0.03 * Math.abs(q);
      const zLe = 2.82 - sweep;
      const z = zLe - v * chord;
      const camber = 0.016 * Math.sin(v * Math.PI);
      const y = 0.068 + 0.018 * Math.pow(q, 2) + v * 0.022 + camber;
      return [x, y, z];
    }, skin);
    g.add(main);

    /* nose-to-wing mounting pylons */
    [-1, 1].forEach(function (s) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.17, 0.24), dark);
      pylon.position.set(s * 0.095, 0.165, 2.52);
      pylon.rotation.x = 0.12;
      pylon.castShadow = true;
      g.add(pylon);
    });

    /* two active upper flaps per side (left & right split around nose) */
    const flapPivots = [];
    [-1, 1].forEach(function (s) {
      for (let f = 0; f < 2; f++) {
        const zHinge = 2.56 - f * 0.16;
        const yHinge = 0.102 + f * 0.044;
        const piv = new THREE.Group();
        piv.position.set(0, yHinge, zHinge);

        const chord = 0.155 - f * 0.015;
        const flapMesh = surface(18, 10, function (u, v) {
          // span from inboard x=0.14 to outboard endplate x=0.90
          const xAbs = lerp(0.14, SPAN / 2 - 0.015, u);
          const x = s * xAbs;
          const q = xAbs / (SPAN / 2);
          const sweep = 0.12 * q;
          const z = -sweep - v * chord;
          const y = 0.014 * Math.sin(v * Math.PI) + v * (0.048 + f * 0.022) * (0.65 + 0.35 * Math.sin(u * Math.PI));
          return [x, y, z];
        }, skin);
        piv.add(flapMesh);

        // teal trailing-edge trim on top active flap so X-mode flattening reads clearly
        if (f === 1) {
          const trimPts = [];
          for (let k = 0; k <= 14; k++) {
            const u = k / 14;
            const xAbs = lerp(0.15, SPAN / 2 - 0.02, u);
            const q = xAbs / (SPAN / 2);
            const y = 0.070 * (0.65 + 0.35 * Math.sin(u * Math.PI));
            trimPts.push(new THREE.Vector3(s * xAbs, y, -0.12 * q - chord + 0.006));
          }
          piv.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 24, 0.0038, 6, false), tealMat));
        }

        // slim hydraulic active-aero actuator pod at mid-span
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.07, 8), dark);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(s * 0.52, 0.018, -0.04);
        piv.add(pod);

        g.add(piv);
        flapPivots.push({ piv: piv, idx: f });
      }

      /* 2026-style rounded sculpted endplate + outer diveplane + footplate */
      const ep = new THREE.Shape();
      ep.moveTo(2.70, 0.062);
      ep.quadraticCurveTo(2.71, 0.255, 2.52, 0.285);
      ep.lineTo(2.22, 0.275);
      ep.quadraticCurveTo(2.14, 0.270, 2.13, 0.195);
      ep.lineTo(2.14, 0.068);
      ep.lineTo(2.70, 0.062);
      const plate = sidePlate(ep, 0.012, skin, 0.003);
      plate.position.x = s * (SPAN / 2 + 0.006);
      g.add(plate);

      // outer footplate & outwash diveplane
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.010, 0.50), dark);
      foot.position.set(s * (SPAN / 2 + 0.025), 0.066, 2.42);
      g.add(foot);

      const dive = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.009, 0.26), skin);
      dive.position.set(s * (SPAN / 2 + 0.024), 0.175, 2.40);
      dive.rotation.x = 0.22;
      dive.rotation.z = -s * 0.18;
      g.add(dive);

      // teal upper edge piping
      const pipe = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * (SPAN / 2 + 0.014), 0.072, 2.695),
        new THREE.Vector3(s * (SPAN / 2 + 0.014), 0.245, 2.635),
        new THREE.Vector3(s * (SPAN / 2 + 0.014), 0.286, 2.520),
        new THREE.Vector3(s * (SPAN / 2 + 0.014), 0.276, 2.220)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(pipe, 28, 0.0038, 6, false), tealMat));
    });

    g.userData.setMode = function (x) {
      // positive rotation.x drops the trailing edge (-Z) downward -> flattens the flap for X-mode!
      for (let i = 0; i < flapPivots.length; i++) {
        const f = flapPivots[i];
        f.piv.rotation.x = (f.idx === 0 ? 0.24 : 0.42) * x;
      }
    };
    return g;
  }

  /* =========================================================
     SELECTIVE TYRE COOLING SPIRAL RIM CAP (mounted on all 4
     wheels of the W11-X, automatically snaps CLOSED in X-mode!)
     ========================================================= */
  function buildSpiralRimCap(side, radius) {
    // authored facing outboard along +X (side=+1) or -X (side=-1)
    const g = new THREE.Group();
    g.name = 'spiralRimCap' + (side > 0 ? 'R' : 'L');
    const R = radius || 0.168;
    const rHub = R * 0.23;
    const SECTORS = 10;
    const TWIST = 0.78;
    const rimMetal = new THREE.MeshStandardMaterial({ color: 0x2c3644, metalness: 0.9, roughness: 0.25 });
    const shutterMat = carbon();

    // base container rotated so its local +Z points strictly outboard (+X or -X)
    const face = new THREE.Group();
    face.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(face);

    // dark backing disc inside wheel barrel
    const back = new THREE.Mesh(
      new THREE.CircleGeometry(R * 0.98, 28),
      new THREE.MeshStandardMaterial({ color: 0x06080c, metalness: 0.3, roughness: 0.85, side: THREE.DoubleSide })
    );
    back.position.z = -0.022;
    face.add(back);

    // outer flange + teal stripe + 2 concentric rings + hub nut
    face.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.009, 8, 40), rimMetal));
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(R * 0.96, 0.0035, 6, 40), tealMat);
    stripe.position.z = 0.006;
    face.add(stripe);
    [R * 0.50, R * 0.75].forEach(function (rr) {
      face.add(new THREE.Mesh(new THREE.TorusGeometry(rr, 0.0045, 6, 36), rimMetal));
    });
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(rHub * 0.65, rHub * 0.75, 0.018, 6), tealMat);
    nut.rotation.x = Math.PI / 2;
    nut.position.z = 0.008;
    face.add(nut);

    // 10 curved spiral turbine spokes + articulated shutter blades
    const shutterPivots = [];
    for (let s = 0; s < SECTORS; s++) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const r = lerp(rHub, R, t);
        const a = (s / SECTORS) * Math.PI * 2 + TWIST * Math.pow(t, 1.25);
        pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.004));
      }
      face.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.0042, 6, false), rimMetal));

      // shutter vane pivoting inward when open, flush when closed (X-mode!)
      const rM = R * 0.62;
      const aM = (s / SECTORS) * Math.PI * 2 + TWIST * Math.pow((rM - rHub) / (R - rHub), 1.25) + Math.PI / SECTORS;
      const piv = new THREE.Group();
      piv.position.set(Math.cos(aM) * rM, Math.sin(aM) * rM, 0.002);
      piv.rotation.z = aM;
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(R * 0.70, (Math.PI * 2 * rM / SECTORS) * 0.78), shutterMat);
      piv.add(blade);
      face.add(piv);
      shutterPivots.push(piv);
    }

    g.userData.setClosed = function (closedFrac) {
      // open (0) = pitched 48 deg inward; closed (1) = flush 0 deg aero seal!
      const ang = -0.84 * (1 - closedFrac);
      for (let i = 0; i < shutterPivots.length; i++) {
        shutterPivots[i].rotation.x = ang;
      }
    };
    g.userData.setClosed(0);
    return g;
  }

  /* =========================================================
     3D PHYSICS FORCE VECTOR ARROWS
     Shows live Front Downforce, Rear Downforce, and Drag
     vectors right on the car — scaling dynamically with speed
     and every active aero toggle.
     ========================================================= */
  function buildForceVectors() {
    const g = new THREE.Group();
    g.name = 'forceVectors';

    function makeArrow(hex) {
      const wrap = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.90 });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 12), mat);
      shaft.position.y = 0.5;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 16), mat);
      head.position.y = 1.11;
      wrap.add(shaft, head);
      return { wrap: wrap, shaft: shaft, head: head };
    }

    // Front Downforce (pointing DOWN onto front axle at z = +1.61)
    const fArrow = makeArrow(0x00e5d1);
    fArrow.wrap.rotation.x = Math.PI;
    g.add(fArrow.wrap);

    // Rear Downforce (pointing DOWN onto rear axle at z = -2.07)
    const rArrow = makeArrow(0x38bdf8);
    rArrow.wrap.rotation.x = Math.PI;
    g.add(rArrow.wrap);

    // Aerodynamic Drag (pointing REARWARD -Z behind rear wing at z = -2.90)
    const dArrow = makeArrow(0xff6b3d);
    dArrow.wrap.rotation.x = -Math.PI / 2;
    g.add(dArrow.wrap);

    function setLen(a, len) {
      const L = Math.max(0.15, len);
      a.shaft.scale.y = L;
      a.shaft.position.y = L * 0.5;
      a.head.position.y = L + 0.11;
    }

    g.userData.updateForces = function (frontKn, rearKn, dragKn) {
      const fLen = 0.28 + frontKn * 0.085;
      const rLen = 0.28 + rearKn * 0.085;
      const dLen = 0.25 + dragKn * 0.16;

      setLen(fArrow, fLen);
      fArrow.wrap.position.set(0, 0.62 + fLen + 0.18, 1.61);

      setLen(rArrow, rLen);
      rArrow.wrap.position.set(0, 1.12 + rLen + 0.18, -2.07);

      setLen(dArrow, dLen);
      dArrow.wrap.position.set(0, 0.88, -2.92);
    };

    return g;
  }

  /* =========================================================
     REAR UNDERFLOOR SUCTION FAN (McMurtry / Brabham BT46B)
     Nestled inside the diffuser exit (z = -2.44, y = 0.22),
     creating instant static Venturi suction at 0 km/h for
     explosive off-the-line traction and low-speed grip.
     ========================================================= */
  function buildSuctionFan() {
    const g = new THREE.Group();
    g.name = 'suctionFan';
    const skin = carbon();
    const dark = matteCarbon();
    const R = 0.145;

    const mount = new THREE.Group();
    mount.position.set(0, 0.225, -2.435);
    g.add(mount);

    // carbon duct shroud ring + glowing teal intake/exit rim
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.05, 0.14, 32, 1, true), skin);
    shroud.rotation.x = Math.PI / 2;
    mount.add(shroud);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(R, 0.008, 8, 36), dark);
    lip.position.z = -0.07;
    mount.add(lip);

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x00d2be, emissive: 0x00f5dc, emissiveIntensity: 0.2, roughness: 0.3
    });
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(R * 0.94, 0.005, 6, 36), glowMat);
    glowRing.position.z = -0.072;
    mount.add(glowRing);

    // spinning 11-blade carbon impeller
    const rotor = new THREE.Group();
    rotor.position.z = -0.02;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 18), dark);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.055, 18), tealMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.z = -0.055;
    rotor.add(cone);

    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const bWrap = new THREE.Group();
      bWrap.rotation.z = a;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.005, R * 0.68, 0.042), skin);
      blade.position.y = R * 0.56;
      blade.rotation.y = 0.52;
      bWrap.add(blade);
      rotor.add(bWrap);
    }
    mount.add(rotor);

    // high-speed suction exhaust plume particles behind the fan
    const NF = 140;
    const plume = particles(NF, 0.048);
    plume.name = 'fanPlume';
    const pa = plume.geometry.attributes.position.array;
    const ca = plume.geometry.attributes.color.array;
    const P = [];
    for (let i = 0; i < NF; i++) {
      P.push({ r: Math.random() * R * 0.85, a: Math.random() * Math.PI * 2, dz: Math.random() * 1.1 });
    }
    plume.visible = false;
    mount.add(plume);

    let spinRate = 1.5;
    g.userData.update = function (dt, active) {
      const targetRate = active ? 28.0 : 1.2;
      spinRate += (targetRate - spinRate) * Math.min(1, dt * 4.5);
      rotor.rotation.z += spinRate * dt;
      glowMat.emissiveIntensity = active ? 1.8 : 0.15;
      plume.visible = active;
      if (!active) return;

      for (let i = 0; i < NF; i++) {
        const p = P[i];
        p.dz += (2.8 + p.dz * 1.2) * dt;
        p.a += 8.0 * dt;
        if (p.dz > 1.15) { p.dz = 0.05; p.r = Math.sqrt(Math.random()) * R * 0.85; p.a = Math.random() * Math.PI * 2; }
        const rad = p.r * (1 + p.dz * 0.45);
        pa[i * 3]     = Math.cos(p.a) * rad;
        pa[i * 3 + 1] = Math.sin(p.a) * rad;
        pa[i * 3 + 2] = -0.08 - p.dz;
        const f = Math.max(0, 1 - p.dz / 1.15);
        ca[i * 3] = 0.10 * f; ca[i * 3 + 1] = 0.92 * f; ca[i * 3 + 2] = 1.0 * f;
      }
      plume.geometry.attributes.position.needsUpdate = true;
      plume.geometry.attributes.color.needsUpdate = true;
    };

    return g;
  }

  /* =========================================================
     FRONT-AXLE AWD MGU-K DRIVE UNITS + HV HARNESS
     Inboard electric motors driving the front wheels off the
     line (AWD launch) + 350 kW high-speed electrical override.
     ========================================================= */
  function buildFrontMguk() {
    const g = new THREE.Group();
    g.name = 'frontMguk';
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, metalness: 0.85, roughness: 0.28 });
    const coilMat = new THREE.MeshStandardMaterial({
      color: 0xff6b2b, emissive: 0xff4d00, emissiveIntensity: 0.25, metalness: 0.5, roughness: 0.35
    });
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x00d2be, emissive: 0x00e5d1, emissiveIntensity: 0.15, metalness: 0.8, roughness: 0.25
    });

    [-1, 1].forEach(function (s) {
      // compact inboard electric motor canister flanking the front bulkhead
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.16, 20), housingMat);
      motor.rotation.z = Math.PI / 2;
      motor.position.set(s * 0.24, 0.285, 1.614);
      g.add(motor);

      // HV copper/orange stator cooling ring
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.009, 8, 24), coilMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(s * 0.24, 0.285, 1.614);
      g.add(ring);

      // front half-shaft delivering AWD electric torque to the front wheel upright
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10), shaftMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(s * 0.50, 0.292, 1.614);
      g.add(shaft);
    });

    const leftArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.005, 8, 20, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x00f5dc, emissive: 0x00f5dc, emissiveIntensity: 0.9 })
    );
    leftArc.rotation.x = Math.PI / 2;
    leftArc.position.set(0.84, 0.04, 1.614);
    g.add(leftArc);

    const rightArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.005, 8, 20, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
    );
    rightArc.rotation.x = Math.PI / 2;
    rightArc.rotation.z = Math.PI;
    rightArc.position.set(-0.84, 0.04, 1.614);
    g.add(rightArc);

    const leftShaft = g.children[2];
    const rightShaft = g.children[5];

    g.userData.setActive = function (on, t, tvOn) {
      const pulse = on ? (1.1 + 0.5 * Math.sin(t * 9)) : 0.15;
      coilMat.emissiveIntensity = on ? pulse : 0.18;
      shaftMat.emissiveIntensity = on ? (0.85 + 0.35 * Math.sin(t * 9 + 1.2)) : 0.08;
      const showTv = !!(on && tvOn);
      leftArc.visible = showTv;
      rightArc.visible = showTv;
      if (showTv) {
        // asymmetric dual-motor torque vectoring pulse (outside wheel receives extra yaw torque)
        const swing = Math.sin(t * 2.6);
        const lBoost = 0.85 + 0.45 * Math.max(0, swing);
        const rBoost = 0.85 + 0.45 * Math.max(0, -swing);
        leftArc.scale.setScalar(lBoost);
        rightArc.scale.setScalar(rBoost);
        leftArc.rotation.z = t * 2.2;
        rightArc.rotation.z = Math.PI - t * 2.2;
        if (leftShaft) leftShaft.scale.y = 0.95 + 0.10 * Math.max(0, swing);
        if (rightShaft) rightShaft.scale.y = 0.95 + 0.10 * Math.max(0, -swing);
      }
    };
    return g;
  }

  /* =========================================================
     ACTIVE SIDE-SKIRTS FOR VENTURI TUNNELS (1978-82 inspired)
     Flexible carbon-ceramic sliding skirts sealing both floor
     edges to the asphalt (~4 mm gap) to boost Venturi suction
     by +18% with near-zero drag penalty.
     ========================================================= */
  function buildSideSkirts() {
    const g = new THREE.Group();
    g.name = 'activeSideSkirts';
    const skin = carbon();
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0xdbe6f2, metalness: 0.45, roughness: 0.30,
      emissive: 0x00d2be, emissiveIntensity: 0.22
    });
    const sealGlowMat = new THREE.MeshBasicMaterial({
      color: 0x00f5dc, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false
    });

    const blades = [];
    [-1, 1].forEach(function (s) {
      const side = new THREE.Group();
      // main flexible carbon sliding skirt curtain along outer floor edge (z = +1.25 .. -1.62)
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.044, 2.84), skin);
      blade.position.set(s * 0.806, 0.025, -0.185);
      blade.castShadow = true;
      side.add(blade);

      // ceramic wear rubbing strip kissing the track surface
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.008, 2.82), ceramicMat);
      strip.position.set(s * 0.806, 0.005, -0.185);
      side.add(strip);

      // subtle teal under-floor vacuum seal ribbon along the contact edge
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 2.78), sealGlowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(s * 0.785, 0.006, -0.185);
      side.add(glow);

      // 4 micro hydraulic guide pins per side keeping skirt vertical over kerbs
      [-1.35, -0.55, 0.25, 1.00].forEach(function (zPin) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.055, 8), tealMat);
        pin.position.set(s * 0.798, 0.052, zPin);
        side.add(pin);
      });

      g.add(side);
      blades.push(side);
    });

    g.userData.setDeploy = function (frac) {
      // frac = 1 -> deployed sealing track; frac = 0 -> retracted 36 mm up into floor edge
      const dy = (1 - frac) * 0.036;
      for (let i = 0; i < blades.length; i++) blades[i].position.y = dy;
      sealGlowMat.opacity = 0.34 * frac;
    };
    g.userData.setDeploy(1);
    return g;
  }

  /* =========================================================
     ACTIVE SUSPENSION + KERB-COMPLIANT HEAVE/ROLL DECOUPLING
     Williams FW14B/FW15C-style hydraulic servo actuators +
     laser ride-height sensors locking Venturi floor at 35 mm
     plus decoupled heave canister & roll torsion bar.
     ========================================================= */
  function buildActiveSuspension() {
    const g = new THREE.Group();
    g.name = 'activeSuspension';
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x202a36, metalness: 0.88, roughness: 0.24 });
    const pistonMat = new THREE.MeshStandardMaterial({
      color: 0x00f5dc, metalness: 0.75, roughness: 0.20, emissive: 0x00d2be, emissiveIntensity: 0.65
    });
    const laserMat = new THREE.MeshBasicMaterial({
      color: 0x00f5dc, transparent: true, opacity: 0.55, depthWrite: false
    });
    const heaveMat = new THREE.MeshStandardMaterial({
      color: 0xff9f43, metalness: 0.8, roughness: 0.25, emissive: 0xff6b2b, emissiveIntensity: 0.45
    });

    const pistons = [];
    // 4 active hydraulic corner actuators (front & rear pushrod rockers)
    [
      { x:  0.22, y: 0.50, z:  1.42, rz:  0.42 },
      { x: -0.22, y: 0.50, z:  1.42, rz: -0.42 },
      { x:  0.24, y: 0.44, z: -1.88, rz:  0.38 },
      { x: -0.24, y: 0.44, z: -1.88, rz: -0.38 }
    ].forEach(function (cfg) {
      const wrap = new THREE.Group();
      wrap.position.set(cfg.x, cfg.y, cfg.z);
      wrap.rotation.z = cfg.rz;

      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 14), bodyMat);
      wrap.add(cyl);

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 12), pistonMat);
      rod.position.y = -0.05;
      wrap.add(rod);
      pistons.push(rod);

      g.add(wrap);
    });

    // Central decoupled heave damper canisters (front & rear) for kerb-compliant roll/heave decoupling
    const heaveGroup = new THREE.Group();
    heaveGroup.name = 'heaveDecouplers';
    [
      { y: 0.52, z:  1.46 },
      { y: 0.46, z: -1.92 }
    ].forEach(function (hc) {
      const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 16), heaveMat);
      canister.rotation.z = Math.PI / 2;
      canister.position.set(0, hc.y, hc.z);
      heaveGroup.add(canister);
    });
    g.add(heaveGroup);

    // 2 laser optical ride-height sensor beams measuring exact 35 mm Venturi floor clearance
    const lasers = [];
    [1.18, -1.55].forEach(function (zPos) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.009, 0.055, 10), laserMat);
      beam.position.set(0, 0.028, zPos);
      g.add(beam);
      lasers.push(beam);
    });

    g.userData.update = function (t, activeOn, kerbOn, porpoiseOn) {
      g.visible = !!(activeOn || kerbOn);
      heaveGroup.visible = !!kerbOn;
      pistonMat.emissiveIntensity = activeOn ? (0.55 + 0.35 * Math.sin(t * 10)) : 0.10;
      laserMat.opacity = activeOn ? (0.45 + 0.25 * Math.sin(t * 14)) : 0.0;
      const stroke = activeOn ? (porpoiseOn ? 0.022 * Math.sin(t * 28) : 0.006 * Math.sin(t * 7)) : 0;
      for (let i = 0; i < pistons.length; i++) {
        pistons[i].position.y = -0.05 + stroke * (i < 2 ? 1 : -1);
      }
    };
    return g;
  }

  return {
    carbon: carbon,
    matteCarbon: matteCarbon,
    buildFloor: buildFloor,
    buildVisor: buildVisor,
    buildFrontWing: buildFrontWing,
    buildRearWing: buildRearWing,
    buildTail: buildTail,
    buildFrontWheelWinglet: buildFrontWheelWinglet,
    buildRearWheelWinglets: buildRearWheelWinglets,
    buildSpiralRimCap: buildSpiralRimCap,
    buildForceVectors: buildForceVectors,
    buildSuctionFan: buildSuctionFan,
    buildFrontMguk: buildFrontMguk,
    buildSideSkirts: buildSideSkirts,
    buildActiveSuspension: buildActiveSuspension,
    exhaust: EXHAUST
  };
})();
