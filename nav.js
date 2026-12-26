/* Shared page navigation — injected on every page */
(function () {
  'use strict';

  const pages = [
    ['index.html', 'W11'],
    ['aero.html', 'Airflow'],
    ['pressure.html', 'Pressure'],
    ['concept.html', 'Concept'],
    ['rim.html', 'Rim']
  ];

  const cur = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  const style = document.createElement('style');
  style.textContent = `
    .pagenav {
      position: fixed; top: 22px; left: 50%; transform: translateX(-50%);
      display: flex; gap: 4px; padding: 5px; border-radius: 13px; z-index: 60;
      background: rgba(9, 14, 21, 0.66);
      border: 1px solid rgba(255, 255, 255, 0.09);
      backdrop-filter: blur(14px) saturate(140%);
      -webkit-backdrop-filter: blur(14px) saturate(140%);
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
      user-select: none;
    }
    .pagenav a {
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      color: #93a5bb; text-decoration: none; padding: 9px 15px; border-radius: 9px;
      transition: all 0.16s ease; white-space: nowrap;
    }
    .pagenav a:hover { color: #fff; background: rgba(255, 255, 255, 0.07); }
    .pagenav a.active {
      color: #04120f; background: #00d2be;
      box-shadow: 0 0 18px rgba(0, 210, 190, 0.4);
    }
    .pagenav .nav-sep {
      width: 1px; margin: 5px 3px; background: rgba(255, 255, 255, 0.12);
    }
    .pagenav .nav-hud {
      appearance: none; border: 1px solid transparent; background: transparent;
      cursor: pointer; font: inherit; font-size: 10.5px; font-weight: 700;
      letter-spacing: 0.08em; text-transform: uppercase; color: #93a5bb;
      padding: 9px 12px; border-radius: 9px; transition: all 0.16s ease; white-space: nowrap;
    }
    .pagenav .nav-hud:hover { color: #fff; background: rgba(255, 255, 255, 0.07); }
    .pagenav .nav-hud.hud-off {
      color: #00d2be; background: rgba(0, 210, 190, 0.12);
      border-color: rgba(0, 210, 190, 0.35);
    }
    body.hud-hidden .panel,
    body.hud-hidden #labels {
      opacity: 0 !important;
      pointer-events: none !important;
    }
    .panel { transition: opacity 0.22s ease; }
    @media (max-width: 820px) {
      .pagenav { top: auto; bottom: 16px; }
      .pagenav a, .pagenav .nav-hud { padding: 8px 10px; font-size: 9.5px; }
    }
  `;
  document.head.appendChild(style);

  const nav = document.createElement('nav');
  nav.className = 'pagenav';

  pages.forEach(function (p) {
    const a = document.createElement('a');
    a.href = p[0];
    a.textContent = p[1];
    if (p[0] === cur) a.className = 'active';
    nav.appendChild(a);
  });

  const sep = document.createElement('span');
  sep.className = 'nav-sep';
  nav.appendChild(sep);

  const hudBtn = document.createElement('button');
  hudBtn.type = 'button';
  hudBtn.className = 'nav-hud';
  hudBtn.title = 'Toggle HUD panels (H)';
  hudBtn.textContent = 'HUD';
  function setHudHidden(hidden) {
    document.body.classList.toggle('hud-hidden', hidden);
    hudBtn.classList.toggle('hud-off', hidden);
    hudBtn.textContent = hidden ? 'Show HUD' : 'HUD';
  }
  hudBtn.addEventListener('click', function () {
    setHudHidden(!document.body.classList.contains('hud-hidden'));
  });
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'h' || e.key === 'H') {
      setHudHidden(!document.body.classList.contains('hud-hidden'));
    }
  });
  nav.appendChild(hudBtn);

  document.body.appendChild(nav);
})();
