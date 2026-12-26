/* =========================================================
   W11 — orbit controls, UI, render loop
   ========================================================= */
(function () {
  'use strict';
  const W = window.W11;
  if (!W || !W.car) return;

  const renderer = W.renderer;
  const scene = W.scene;
  const camera = W.camera;
  const car = W.car;

  /* ---------------- orbit camera ---------------- */
  const target = new THREE.Vector3(0, 0.46, 0);
  const HOME = { theta: 1.02, phi: 1.31, dist: 9.4 };
  let theta = HOME.theta, phi = HOME.phi, dist = HOME.dist;

  function applyCamera() {
    phi = Math.max(0.16, Math.min(Math.PI / 2 - 0.015, phi));
    dist = Math.max(3.6, Math.min(22, dist));
    camera.position.set(
      target.x + dist * Math.sin(phi) * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  }

  const el = renderer.domElement;
  let dragging = false, lastX = 0, lastY = 0, spinPaused = 0;

  el.addEventListener('pointerdown', function (e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
    el.style.cursor = 'grabbing';
  });

  el.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    theta -= dx * 0.0055;
    phi -= dy * 0.0045;
    spinPaused = 2.2;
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
  applyCamera();

  /* ---------------- state ---------------- */
  const state = {
    spin: true,
    drs: false,
    steer: true
  };

  /* ---------------- buttons ---------------- */
  const btnSpin = document.getElementById('btnSpin');
  const btnDrs = document.getElementById('btnDrs');
  const btnSteer = document.getElementById('btnSteer');
  const btnReset = document.getElementById('btnReset');

  function setSpin(v) {
    state.spin = v;
    btnSpin.classList.toggle('on', v);
  }
  btnSpin.addEventListener('click', function () { setSpin(!state.spin); });

  btnDrs.addEventListener('click', function () {
    state.drs = !state.drs;
    btnDrs.classList.toggle('on', state.drs);
  });

  btnSteer.addEventListener('click', function () {
    state.steer = !state.steer;
    btnSteer.classList.toggle('on', state.steer);
    if (!state.steer) {
      W.steerPivots.forEach(function (p) { p.rotation.y = 0; });
    }
  });

  btnReset.addEventListener('click', function () {
    theta = HOME.theta; phi = HOME.phi; dist = HOME.dist;
    car.rotation.y = 0;
    spinPaused = 0;
    applyCamera();
  });

  /* ---------------- animation ---------------- */
  const clock = new THREE.Clock();
  let drsValue = 0;
  let loadingHidden = false;

  function hideLoading() {
    if (loadingHidden) return;
    loadingHidden = true;
    const load = document.getElementById('loading');
    if (load) {
      load.classList.add('hide');
      setTimeout(function () { load.remove(); }, 700);
    }
  }
  window.addEventListener('w11:loaded', hideLoading);
  setTimeout(hideLoading, 6000);

  function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (state.spin) {
      if (spinPaused > 0) spinPaused -= dt;
      else car.rotation.y += dt * 0.30;
    }

    // DRS flap
    const drsTarget = state.drs ? 1 : 0;
    drsValue += (drsTarget - drsValue) * Math.min(1, dt * 6);
    if (W.rearWing && W.rearWing.flap) {
      W.rearWing.flap.rotation.x = -0.50 * drsValue;
    }
    if (W.drs && W.drs.pivot) {
      W.drs.pivot.rotation.x = -W.drs.max * drsValue;
    }

    // steering sweep (a nod to the W11's DAS)
    if (state.steer) {
      const a = Math.sin(t * 0.85) * 0.20;
      W.steerPivots.forEach(function (p) { p.rotation.y = a; });
    }

    renderer.render(scene, camera);
  }

  animate();

  /* ---------------- resize ---------------- */
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------------- debug / capture helpers ---------------- */
  W.ui = {
    state: state,
    setDrs: function (v) {
      state.drs = !!v;
      drsValue = v ? 1 : 0;
      btnDrs.classList.toggle('on', state.drs);
      if (W.drs && W.drs.pivot) W.drs.pivot.rotation.x = -W.drs.max * drsValue;
    },
    setView: function (t, p, d, ty) {
      state.spin = false;
      btnSpin.classList.remove('on');
      theta = t; phi = p; dist = d;
      if (ty !== undefined) target.y = ty;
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
