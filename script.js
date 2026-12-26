/* ============================================================
   Milk Bag Project — playful little interactions
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ---- Mobile nav toggle ---- */
  const navToggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');

  navToggle?.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });

  // Close menu after clicking a link
  document.querySelectorAll('.nav-links a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      navToggle?.setAttribute('aria-expanded', 'false');
    });
  });

  /* ---- Scroll reveal ---- */
  const revealEls = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  revealEls.forEach(el => revealObserver.observe(el));

  /* ---- Pledge form ---- */
  const form = document.getElementById('pledgeForm');
  const success = document.getElementById('formSuccess');
  const resetBtn = document.getElementById('resetForm');
  const formDetails = document.getElementById('formDetails');
  const vibgyorFields = document.getElementById('vibgyorFields');
  const chooseNote = document.getElementById('chooseNote');
  const outsideNote = document.getElementById('outsideNote');
  const submitBtn = document.getElementById('submitBtn');
  const STORAGE_KEY = 'milkBagProject_submissions';
  const affRadios = form.querySelectorAll('input[name="affiliation"]');

  const getAffiliation = () => form.querySelector('input[name="affiliation"]:checked')?.value || '';

  // Everything stays locked until one of the two choices is made
  const syncFormState = () => {
    const aff = getAffiliation();
    const chosen = !!aff;
    const isVibgyor = aff === 'Vibgyor High';

    formDetails.hidden = !chosen;
    vibgyorFields.hidden = !isVibgyor;
    submitBtn.hidden = !chosen;
    chooseNote.hidden = chosen;
    outsideNote.hidden = !(chosen && !isVibgyor);

    form.querySelectorAll('input, select').forEach(field => {
      if (field.name === 'affiliation') return;
      if (field.name === 'role' || field.id === 'className' || field.id === 'branch') {
        field.disabled = !isVibgyor;
      } else {
        field.disabled = !chosen;
      }
    });

    if (!isVibgyor) {
      form.querySelectorAll('input[name="role"]').forEach(r => (r.checked = false));
      form.querySelector('#className').value = '';
    }
  };
  affRadios.forEach(r => r.addEventListener('change', syncFormState));
  syncFormState();

  // Read / write saved entries (stored in this browser only)
  const getEntries = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
  };
  const saveEntry = (entry) => {
    const entries = getEntries();
    entries.push(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  };

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();

    // A choice is required before submitting
    const aff = getAffiliation();
    if (!aff) {
      chooseNote.hidden = false;
      return;
    }
    const isVibgyor = aff === 'Vibgyor High';

    // Simple validation
    const name = form.querySelector('#name');
    let valid = true;

    if (!name.value.trim()) {
      name.style.borderColor = '#e47ca3';
      valid = false;
    } else {
      name.style.borderColor = '';
    }

    // Vibgyor students/staff must tell us their role, branch & class
    if (isVibgyor) {
      const role = form.querySelector('input[name="role"]:checked');
      const branch = form.querySelector('#branch');
      const className = form.querySelector('#className');
      if (!role || !branch.value.trim() || !className.value.trim()) {
        if (!role) {
          form.querySelector('.radio-row').style.outline = '2px solid #e47ca3';
          form.querySelector('.radio-row').style.borderRadius = '12px';
          valid = false;
        } else {
          form.querySelector('.radio-row').style.outline = '';
        }
        if (!branch.value.trim()) {
          branch.style.borderColor = '#e47ca3';
          valid = false;
        } else {
          branch.style.borderColor = '';
        }
        if (!className.value.trim()) {
          className.style.borderColor = '#e47ca3';
          valid = false;
        } else {
          className.style.borderColor = '';
        }
      } else {
        form.querySelector('.radio-row').style.outline = '';
        branch.style.borderColor = '';
        className.style.borderColor = '';
      }
    }

    // Exact number of bags is required
    const bags = form.querySelector('#bags');
    if (!bags.value || Number(bags.value) < 1) {
      bags.style.borderColor = '#e47ca3';
      valid = false;
    } else {
      bags.style.borderColor = '';
    }

    if (!valid) {
      name.focus();
      return;
    }

    // Save this entry (local backup + push to online database)
    const entry = {
      id: 'MBM-' + Date.now().toString(36).toUpperCase(),
      submittedAt: new Date().toLocaleString(),
      name: name.value.trim(),
      bags: Number(form.querySelector('#bags').value) || 0,
      affiliation: aff,
      role: isVibgyor ? (form.querySelector('input[name="role"]:checked')?.value || '') : '',
      branch: isVibgyor ? form.querySelector('#branch').value.trim() : '',
      className: isVibgyor ? form.querySelector('#className').value.trim() : '',
      pickupType: isVibgyor ? 'Class pickup (Vibgyor High)' : 'Others',
      instagram: '@milkpackproject'
    };
    saveEntry(entry);

    // Push to the online database (runs non-stop on Google's servers)
    const dbResult = submitToDatabase(entry);
    if (!dbResult.ok && dbResult.reason === 'not-configured') {
      console.info('Database not configured yet - entry saved locally only. See DATABASE-SETUP.md');
    }

    form.hidden = true;
    success.hidden = false;
    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  resetBtn?.addEventListener('click', () => {
    form.reset();
    success.hidden = true;
    form.hidden = false;
    form.querySelector('.radio-row').style.outline = '';
    syncFormState();
    form.querySelector('#affVibgyor')?.focus();
  });

  /* ---- Online database (Google Apps Script web app) ---- */
  // Paste your deployed Google Apps Script web app URL here.
  // Setup: see database.gs + DATABASE-SETUP.md in this folder.
  const DATABASE_URL = 'https://script.google.com/macros/s/AKfycbwIc8NIbdQNszM_tGXKLeQUhC-HHthFvYPMgIiiXiPP6B6Q0hngM5oDJAodG7gMWyk4/exec';
  const VIEW_DATA_URL = 'https://docs.google.com/spreadsheets/d/1JPaLoN_qOqOqMe6PvLAObRix219dhitMQXxUs5N7vS4/edit?gid=0#gid=0';

  const viewDataLink = document.getElementById('viewData');
  if (viewDataLink) {
    if (VIEW_DATA_URL && !VIEW_DATA_URL.startsWith('YOUR_')) {
      viewDataLink.href = VIEW_DATA_URL;
    } else {
      viewDataLink.style.display = 'none';
    }
  }

  // In-app browsers (Instagram, WhatsApp, Facebook, etc.) block hidden
  // third-party requests. In those browsers we save by opening the database
  // URL as a normal top-level navigation, which they do allow.
  const isInAppBrowser = /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|Line|Snapchat|TikTok|MicroMessenger/i.test(navigator.userAgent || '');

  // Submit entry to the online database (runs non-stop on Google's servers).
  // Normal browsers use an Image request: no CORS, follows Google's redirect,
  // works from file:// pages and on phones/tablets.
  const submitToDatabase = (entry) => {
    if (!DATABASE_URL || DATABASE_URL.startsWith('YOUR_')) {
      // Database not configured yet - keep it local only
      return { ok: false, reason: 'not-configured' };
    }
    try {
      const params = new URLSearchParams();
      Object.keys(entry).forEach((k) => params.append(k, entry[k] ?? ''));
      params.append('_cb', Date.now()); // cache-bust
      const url = DATABASE_URL + '?' + params.toString();

      if (isInAppBrowser) {
        // A top-level navigation is always allowed in in-app browsers.
        // The database replies with a friendly confirmation page.
        window.location.href = url + '&redirect=1';
        return { ok: true, method: 'in-app-nav' };
      }

      const img = new Image();
      img.src = url;
      return { ok: true, method: 'image' };
    } catch (err) {
      return { ok: false, reason: 'network-error' };
    }
  };

  /* ---- Parallax on gallery images (landonorris-style) ---- */
  const parallaxItems = document.querySelectorAll('.gallery-item');
  if (parallaxItems.length) {
    let ticking = false;
    const updateParallax = () => {
      parallaxItems.forEach(item => {
        const rect = item.getBoundingClientRect();
        const center = rect.top + rect.height / 2 - window.innerHeight / 2;
        const offset = center * -0.06;
        item.style.setProperty('--py', offset.toFixed(1) + 'px');
      });
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) { requestAnimationFrame(updateParallax); ticking = true; }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateParallax();
  }

  /* ---- Swipe / tap cards ---- */
  const swipeStack = document.getElementById('swipeStack');
  const swipeHint = document.querySelector('.swipe-hint');
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (swipeHint) {
    swipeHint.textContent = isTouch ? 'Swipe right to see the next card →' : 'Tap a card to see the next →';
  }
  if (swipeStack) {
    const cards = Array.from(swipeStack.querySelectorAll('.swipe-card'));
    const advance = (card) => {
      card.style.transition = '';
      card.style.transform = 'translateX(120px) rotate(6deg)';
      card.style.opacity = '0.4';
      setTimeout(() => {
        card.style.transition = 'none';
        card.style.transform = '';
        card.style.opacity = '';
        swipeStack.appendChild(card);
        void swipeStack.offsetHeight;
        card.style.transition = '';
      }, 260);
    };
    cards.forEach(card => {
      let startX = 0;
      let dragging = false;
      let didDrag = false;
      const onDown = (e) => {
        if (card !== swipeStack.firstElementChild) return;
        dragging = true;
        didDrag = false;
        startX = e.clientX;
        card.style.transition = 'none';
        try { card.setPointerCapture(e.pointerId); } catch (err) {}
      };
      const onMove = (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 5) didDrag = true;
        const rot = dx * 0.08;
        card.style.transform = 'translateX(' + dx + 'px) rotate(' + rot + 'deg)';
        card.style.opacity = String(Math.max(0.55, 1 - Math.abs(dx) / 500));
      };
      const onUp = (e) => {
        if (!dragging) return;
        dragging = false;
        const dx = e.clientX - startX;
        card.style.transition = '';
        if (didDrag) {
          if (dx > 80) {
            card.style.transform = 'translateX(460px) rotate(18deg)';
            card.style.opacity = '0';
            setTimeout(() => {
              card.style.transition = 'none';
              card.style.transform = '';
              card.style.opacity = '';
              swipeStack.appendChild(card);
              void swipeStack.offsetHeight;
              card.style.transition = '';
            }, 300);
          } else {
            card.style.transform = '';
            card.style.opacity = '';
          }
        } else if (!isTouch) {
          // desktop: tap advances
          advance(card);
        }
      };
      card.addEventListener('pointerdown', onDown);
      card.addEventListener('pointermove', onMove);
      card.addEventListener('pointerup', onUp);
      card.addEventListener('pointercancel', onUp);
    });
  }

  /* ---- Footer year ---- */
  document.getElementById('year').textContent = new Date().getFullYear();
});
