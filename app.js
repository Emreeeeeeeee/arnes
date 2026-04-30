/* ===== ARNES — main app ===== */
// Always start the page at the top on (re)load — disable browser scroll restoration.
// This prevents reloads from dropping users in the middle of pinned sections.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.matchMedia('(max-width: 768px)').matches;

  /* ---------- i18n init ---------- */
  let savedLang = 'tr';
  try { savedLang = localStorage.getItem('arnes.lang') || 'tr'; } catch (e) {}

  /* Fit hero headline rows to viewport width (each row sized independently) */
  function fitHeadline() {
    const rows = document.querySelectorAll('.hero-headline .hl-row');
    if (!rows.length) return;
    const maxFs = Math.min(window.innerWidth * 0.105, 160); // visual upper cap
    rows.forEach(row => {
      // measure inner text width by cloning into off-screen span at 100px
      const probe = document.createElement('span');
      const cs = getComputedStyle(row);
      probe.style.cssText = `position:absolute;left:-9999px;top:-9999px;visibility:hidden;white-space:nowrap;font-family:${cs.fontFamily};font-weight:${cs.fontWeight};letter-spacing:${cs.letterSpacing};font-size:100px;`;
      probe.textContent = row.textContent.trim();
      document.body.appendChild(probe);
      const textW = probe.getBoundingClientRect().width;
      probe.remove();
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const avail = row.parentElement.clientWidth - padX - 8; // safety
      const fs = Math.min(maxFs, (avail / textW) * 100);
      row.style.fontSize = Math.max(20, fs) + 'px';
    });
  }

  // Patch applyLang to refit after language change
  const _origApplyLang = window.applyLang;
  window.applyLang = function(lang) {
    _origApplyLang(lang);
    requestAnimationFrame(fitHeadline);
  };

  window.applyLang(savedLang);
  window.addEventListener('resize', () => { requestAnimationFrame(fitHeadline); });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitHeadline);
  } else {
    setTimeout(fitHeadline, 200);
  }
  document.querySelectorAll('.lang-switch button, .lang-mini button').forEach(btn => {
    btn.addEventListener('click', () => {
      window.applyLang(btn.dataset.lang);
      document.querySelectorAll('.lang-mini button').forEach(b => b.classList.toggle('active', b.dataset.lang === btn.dataset.lang));
    });
  });

  /* ---------- Header scroll state ---------- */
  const header = document.getElementById('site-header');
  const setHeader = () => {
    if (window.scrollY > 12) header.classList.add('scrolled');
    else                     header.classList.remove('scrolled');
  };
  setHeader();
  window.addEventListener('scroll', setHeader, { passive: true });

  /* ---------- Hero mousemove parallax (depth-based) ---------- */
  const stage     = document.getElementById('hero-stage');
  const fgCup     = document.getElementById('fg-cup');
  const fgBowl    = document.getElementById('fg-bowl');
  const bgBowl    = document.getElementById('bg-bowl');
  const bgLunch   = document.getElementById('bg-lunch');
  const logoStage = document.getElementById('hero-logo-stage');
  const heroText  = document.getElementById('hero-text');
  const orbits    = ['orbit-1','orbit-2','orbit-3'].map(id => document.getElementById(id));
  let mx = 0, my = 0, ticking = false;

  // CSS variables (--px, --py) compose with the keyframe float animations,
  // so JS parallax doesn't fight the floating motion.
  function setOffset(el, x, y) {
    if (!el) return;
    el.style.setProperty('--px', `${x}px`);
    el.style.setProperty('--py', `${y}px`);
  }
  function applyParallax() {
    ticking = false;
    if (!stage) return;
    setOffset(fgCup,   mx *  28, my *  28);
    setOffset(fgBowl,  mx *  22, my *  22);
    setOffset(bgBowl,  mx *  -8, my *  -8);
    setOffset(bgLunch, mx *   8, my *  -8);
    setOffset(orbits[0], mx *  16, my *  16);
    setOffset(orbits[1], mx *  18, my *  18);
    setOffset(orbits[2], mx *  10, my *  10);
    // Logo stage uses translate + the existing -50%,-50% centering — set transform directly
    if (logoStage) logoStage.style.transform = `translate(calc(-50% + ${mx * -10}px), calc(-50% + ${my * -10}px))`;
    if (heroText)  heroText.style.transform  = `translate(${mx * -6}px, ${my * -6}px)`;
  }

  if (!isMobile && !reduceMotion && stage) {
    stage.addEventListener('mousemove', (e) => {
      const r = stage.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width  - 0.5) * 2;
      my = ((e.clientY - r.top)  / r.height - 0.5) * 2;
      if (!ticking) { ticking = true; requestAnimationFrame(applyParallax); }
    });
    stage.addEventListener('mouseleave', () => { mx = 0; my = 0; applyParallax(); });
  }

  /* ---------- Hero showcase rotator (fade + scale, products overflow card) ---------- */
  const scSlides = document.querySelectorAll('#hero-showcase .sc-slide');
  if (scSlides.length && !reduceMotion) {
    let idx = 0;
    setInterval(() => {
      scSlides[idx].classList.remove('active');
      idx = (idx + 1) % scSlides.length;
      scSlides[idx].classList.add('active');
    }, 3000);
  }

  /* ---------- model-viewer: direct src; CSS disc shows only if load fails ---------- */
  const mv = document.getElementById('hero-model');
  const mvFallback = document.getElementById('mv-fallback');
  if (mv && mvFallback) {
    mv.addEventListener('load', () => { mvFallback.style.display = 'none'; });
    mv.addEventListener('error', () => {
      mv.style.display = 'none';
      mvFallback.style.display = 'flex';
    });
  }

  /* ---------- GSAP / ScrollTrigger setup ---------- */
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    /* Lenis — global smooth scroll, synced with ScrollTrigger via gsap ticker.
       Without this, native wheel scroll fires in coarse jumps that make scrub
       animations skip frames. */
    if (window.Lenis && !reduceMotion) {
      const lenis = new Lenis({
        duration: 1.4,                       // longer settle for a clearer post-wheel "tail"
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 1,
        syncTouch: false,
      });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
      window.lenis = lenis;
    }

    /* Hero scroll-out — heading + logo fade, products drift */
    if (!reduceMotion) {
      const heroST = { trigger: '#top', start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('#hero-text',       { y: -40, opacity: 0.2, scrollTrigger: heroST });
      gsap.to('#hero-logo-stage', { scale: 0.85, opacity: 0.35, scrollTrigger: heroST });
      gsap.to('#fg-cup',          { yPercent: -45, scrollTrigger: heroST });
      gsap.to('#fg-bowl',         { yPercent: -40, scrollTrigger: heroST });
      gsap.to('#bg-bowl',         { yPercent: -25, scrollTrigger: heroST });
      gsap.to('#bg-lunch',        { yPercent: -30, scrollTrigger: heroST });
      gsap.to('.hero-orbit',      { yPercent: -35, opacity: 0.3, scrollTrigger: heroST });
    }

    /* ===== About — per-letter scroll-drawn handwriting on a 3D-tilted plane ===== */
    const aboutSection = document.querySelector('.about-section');
    const aboutPin = document.querySelector('.about-pin');

    // Each path animates over its slice of the pinned-scroll progress.
    const sigSpec = [
      { id: 'sig-a',    start: 0.05, dur: 0.13 },
      { id: 'sig-r',    start: 0.18, dur: 0.10 },
      { id: 'sig-n',    start: 0.28, dur: 0.13 },
      { id: 'sig-e',    start: 0.41, dur: 0.13 },
      { id: 'sig-s',    start: 0.54, dur: 0.13 },
      { id: 'sig-tail', start: 0.68, dur: 0.26 },
    ];

    if (aboutSection && aboutPin && !reduceMotion) {
      // Initialize each path fully hidden. opacity:0 prevents the round-linecap
      // start-point dots that would otherwise show before drawing begins.
      sigSpec.forEach(({ id }) => {
        const el = document.getElementById(id);
        if (!el) return;
        const len = el.getTotalLength();
        gsap.set(el, { strokeDasharray: len, strokeDashoffset: len, opacity: 0 });
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: aboutSection,
          start: 'top top',
          end: '+=180%',          // 180vh of scroll while pinned — room for the full draw
          scrub: 1,
          pin: aboutPin,
          pinSpacing: true,
          anticipatePin: 1,
        }
      });

      sigSpec.forEach(({ id, start, dur }) => {
        const el = document.getElementById(id);
        if (!el) return;
        // Reveal the path right as its draw window begins, then run the dash animation.
        tl.set(el, { opacity: 1 }, start);
        tl.to(el, { strokeDashoffset: 0, duration: dur, ease: 'none' }, start);
      });
    }

    /* ---------- Sustainability scrub ---------- */
    const sustainSection = document.getElementById('sustain');
    const sustainStage = document.getElementById('sustain-stage');
    const video = document.getElementById('sustain-video');
    const scrubScene = document.getElementById('scrub-scene');
    const scrubCup = document.getElementById('scrub-cup');
    const soil = document.getElementById('sustain-soil');
    const t1 = document.getElementById('st-1');
    const t2 = document.getElementById('st-2');
    const t3 = document.getElementById('st-3');

    // Build forest tree silhouettes for fallback scene
    if (scrubScene && !isMobile) {
      const trees = scrubScene.querySelector('#scrub-trees');
      const cnt = 22;
      for (let i = 0; i < cnt; i++) {
        const tree = document.createElement('div');
        tree.className = 'scrub-tree';
        const h = 140 + Math.random() * 260;
        tree.style.height = h + 'px';
        tree.style.left = (i / cnt * 100 + Math.random() * 3) + '%';
        tree.style.opacity = String(0.5 + Math.random() * 0.5);
        tree.style.transform = `scaleX(${0.6 + Math.random() * 0.8})`;
        scrubScene.querySelector('#scrub-trees').appendChild(tree);
      }
    }

    // Detect if real video exists; if not, hide it. HEAD-probe avoids 404 console noise.
    let useVideo = false;
    const sustainOverlay = sustainStage ? sustainStage.querySelector('.sustain-overlay') : null;

    if (video) {
      const vsrc = video.getAttribute('data-src');
      video.addEventListener('loadedmetadata', () => {
        if (video.duration && isFinite(video.duration)) {
          useVideo = true;
          video.style.display = '';
          if (scrubScene) scrubScene.style.display = 'none';
          if (sustainOverlay) sustainOverlay.style.display = 'none';
        }
      });
      if (vsrc) {
        fetch(vsrc, { method: 'HEAD' })
          .then(r => {
            if (r.ok) {
              const src = document.createElement('source');
              src.src = vsrc;
              src.type = vsrc.endsWith('.mp4') ? 'video/mp4' : 'video/webm';
              video.appendChild(src);
              try { video.load(); } catch(e){}
            }
          })
          .catch(() => {});
      }
    }

    // === Sustainability video — 3-phase scroll-triggered timeline ===
    // Phase 1 (scroll 0    → 0.20): scrub video sec 0    → 1.25  (scroll-controlled)
    // Phase 2 (after scroll 0.20):  natural play 1.25   → 3.20   (auto-play, smooth)
    // Phase 3 (after video 3.20):   scrub video sec 3.20 → 6     (scroll-controlled)
    // Phase 2→3 transition is detected by VIDEO TIME — guarantees smooth auto-play.
    const PHASE1_END_PROGRESS = 0.20;
    const PHASE1_END_TIME = 1.25;
    const PHASE2_END_TIME = 3.20;
    let videoPhase = 'p1';
    let phase3Anchor = null;
    let videoEnded = false;            // gates the cup transition
    let cupCatchupActive = false;
    var cupTriggerRef = null;
    let scrubTrigger = null;
    let lastSustainP = 0;
    let phase2Reversed = false;        // once user scrolls back in Phase 2, video stays in scrub mode

    function triggerVideoFlowComplete() {
      videoEnded = true;
    }

    if (video) {
      // Phase 2 → 3 by VIDEO TIME (only when not in reversed scrub state)
      video.addEventListener('timeupdate', () => {
        if (videoPhase === 'p2' && !phase2Reversed && video.currentTime >= PHASE2_END_TIME) {
          videoPhase = 'p3';
          // Only pause + hand to scrub if user is still inside sustain section.
          // If past sustain, let video continue playing naturally to end so the
          // `ended` event eventually fires and unlocks the cup transition.
          if (scrubTrigger && scrubTrigger.isActive) {
            video.pause();
            video.currentTime = PHASE2_END_TIME;
            phase3Anchor = scrubTrigger.progress;
          } else {
            phase3Anchor = 1.0;
            // do NOT pause — let it play through to ended
          }
        }
      });
      video.addEventListener('ended', triggerVideoFlowComplete);
    }

    scrubTrigger = ScrollTrigger.create({
      trigger: sustainSection,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1,
      onUpdate(self) {
        if (!useVideo || !video.duration) return;
        const p = self.progress;

        if (videoPhase === 'p1') {
          // Phase 1 — scrub video 0 → 1.25
          const phase1P = Math.min(1, p / PHASE1_END_PROGRESS);
          video.currentTime = phase1P * PHASE1_END_TIME;
          // Transition forward when scroll passes Phase 1 boundary
          if (p >= PHASE1_END_PROGRESS) {
            videoPhase = 'p2';
            video.currentTime = PHASE1_END_TIME;
            video.play().catch(() => {});
          }
        } else if (videoPhase === 'p2') {
          // Phase 2 — auto-play forward by default. Once user scrolls backward,
          // we flip to "reversed" state which stays in direct scroll-to-time scrub mode
          // (both directions) until the user scrolls back into Phase 1.
          const delta = p - lastSustainP;

          if (p < PHASE1_END_PROGRESS * 0.7) {
            // Scrolled back into Phase 1 zone — full reset
            videoPhase = 'p1';
            phase2Reversed = false;
            videoEnded = false;
            video.pause();
          } else if (phase2Reversed || delta < -0.0003) {
            // Reversed state (or just entered it). Direct scrub mapping in both directions.
            phase2Reversed = true;
            video.pause();
            const span = Math.max(0.05, (phase3Anchor || 0.70) - PHASE1_END_PROGRESS);
            const localP = Math.max(0, Math.min(1, (p - PHASE1_END_PROGRESS) / span));
            const target = PHASE1_END_TIME + localP * (PHASE2_END_TIME - PHASE1_END_TIME);
            video.currentTime = Math.max(PHASE1_END_TIME, Math.min(PHASE2_END_TIME, target));
            // If user scrubs forward to the end of phase 2, hand off to Phase 3
            if (target >= PHASE2_END_TIME - 0.01) {
              videoPhase = 'p3';
              phase2Reversed = false;
              phase3Anchor = scrubTrigger ? scrubTrigger.progress : 0.70;
            }
          } else {
            // Forward / idle, never reversed — keep auto-playing naturally
            if (video.paused && video.currentTime < PHASE2_END_TIME - 0.05) {
              video.play().catch(() => {});
            }
          }
        } else if (videoPhase === 'p3') {
          // Phase 3 — scrub video 3.20 → end
          if (phase3Anchor !== null) {
            const range = Math.max(0.001, 1 - phase3Anchor);
            const phase3P = Math.max(0, Math.min(1, (p - phase3Anchor) / range));
            video.currentTime = PHASE2_END_TIME + phase3P * (video.duration - PHASE2_END_TIME);
            // Phase 3 scrub reached end → fire complete (native `ended` doesn't fire on seek).
            if (phase3P >= 0.99) triggerVideoFlowComplete();
            // Backward: scrolled past anchor → drop into Phase 2 reversed scrub
            if (p < phase3Anchor - 0.05) {
              videoPhase = 'p2';
              phase2Reversed = true;
              videoEnded = false;
              if (video.currentTime > PHASE2_END_TIME) video.currentTime = PHASE2_END_TIME;
              video.pause();
            }
          }
        }
        lastSustainP = p;
      },
      // If the user scrolls past the sustain section before the video has finished,
      // let the video play out naturally — `ended` event will then trigger the cup transition.
      onLeave() {
        if (useVideo && !videoEnded && video.currentTime < video.duration - 0.1 && video.paused) {
          video.play().catch(() => {});
        }
      }
    });

    // Sustain text choreography — one text per phase, with t3 fading in earlier
    const textSpec = [
      { el: t1, fadeIn: [0.04, 0.14], fadeOut: null },
      { el: t2, fadeIn: [0.28, 0.42], fadeOut: null },
      { el: t3, fadeIn: [0.50, 0.62], fadeOut: null },
    ];
    textSpec.forEach(({ el, fadeIn, fadeOut }) => {
      if (!el) return;
      ScrollTrigger.create({
        trigger: sustainSection,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate(self) {
          const p = self.progress;
          let o = 0;
          if (p >= fadeIn[1]) o = 1;
          else if (p > fadeIn[0]) o = (p - fadeIn[0]) / (fadeIn[1] - fadeIn[0]);
          if (fadeOut && p > fadeOut[0]) {
            o = (p >= fadeOut[1]) ? 0 : 1 - (p - fadeOut[0]) / (fadeOut[1] - fadeOut[0]);
          }
          el.style.opacity = String(Math.max(0, Math.min(1, o)));
        }
      });
    });

    // Sustain scrub: scrub:1 gives a 1s catch-up lerp so the video keeps flowing
    // for a beat after the wheel stops, then settles — no abrupt freeze.
    // Section progress drives only fallback effects + final dim — video plays naturally above.
    ScrollTrigger.create({
      trigger: sustainSection,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1,
      onUpdate(self) {
        const p = self.progress;

        // CSS scene fallback — only runs when no real video is loaded
        if (!useVideo && scrubCup) {
          const sink = Math.max(0, (p - 0.5)) * 2;
          const floatY = Math.sin(p * Math.PI * 2) * 12;
          scrubCup.style.transform = `translate(-50%, calc(-50% + ${floatY + sink * 80}px)) scale(${1 - sink * 0.15})`;
          scrubCup.style.opacity = String(1 - sink * 0.6);
          scrubCup.style.filter = `drop-shadow(0 30px 40px rgba(0,0,0,${0.6 - sink*0.4})) brightness(${1 - sink*0.4})`;
          if (soil) {
            const so = Math.max(0, (p - 0.7) / 0.3);
            soil.style.opacity = String(so);
            soil.style.transform = `scale(${1 + so * 1.2})`;
          }
        }

        // Subtle final dim — only the last 15% of scroll, max 10% darker
        if (sustainStage) {
          const dim = Math.max(0, (p - 0.85) / 0.15);
          sustainStage.style.filter = `brightness(${1 - dim * 0.10})`;
        }
      }
    });

    /* === Products — scroll-bound cup-shaped reveal ===
       22-point paper-cup silhouette: gentle top rim with a slight outward lip,
       linear body taper, rounded base. Real paper-cup proportions (~0.66 W:H).
       Polygon collapses at centre, scales outward as scroll progresses. */
    const productsSection = document.getElementById('products');
    if (productsSection) {
      const cupOffsets = [
        // Top rim — curves up to centre peak, with subtle lip detail
        [-0.20, -0.27], [-0.13, -0.29], [-0.05, -0.30], [ 0.00, -0.30],
        [ 0.05, -0.30], [ 0.13, -0.29], [ 0.20, -0.27],
        // Right lip (cup edge curls outward then back inward)
        [ 0.22, -0.25], [ 0.20, -0.22],
        // Right body — gentle linear taper inward
        [ 0.18, -0.10], [ 0.16,  0.05], [ 0.14,  0.18],
        // Right base — curves inward to bottom
        [ 0.12,  0.27], [ 0.07,  0.30], [ 0.00,  0.31],
        // Left base (mirror)
        [-0.07,  0.30], [-0.12,  0.27],
        // Left body
        [-0.14,  0.18], [-0.16,  0.05], [-0.18, -0.10],
        // Left lip
        [-0.20, -0.22], [-0.22, -0.25],
      ];
      const cupClipPath = (progress) => {
        const p = Math.max(0, Math.min(1, progress));
        // Decoupled curves so the cup "rises first, then grows":
        //   cy uses ease-OUT (fast upward shift early, settles into upper area),
        //   f  uses ease-IN  (cup stays small/recognisable longer, then bursts).
        const cyT = 1 - Math.pow(1 - p, 2);   // 0→1, fast at start
        const cy  = 70 - cyT * 60;            // 70% → 10% (strong upward travel)
        const fT  = Math.pow(p, 2.2);         // 0→1, slow at start
        const f   = fT * 4.5;                 // 0 → 4.5 (covers viewport at end)
        const pts = cupOffsets.map(([dx, dy]) =>
          `${(50 + dx * 100 * f).toFixed(2)}% ${(cy + dy * 100 * f).toFixed(2)}%`);
        return `polygon(${pts.join(', ')})`;
      };

      productsSection.style.clipPath = cupClipPath(0);

      cupTriggerRef = ScrollTrigger.create({
        trigger: productsSection,
        start: 'top bottom',
        end: 'top top',
        scrub: 1,
        onUpdate(self) {
          // Direct scroll-bound cup reveal — guarantees products is always visible.
          // The cup polygon grows smoothly as the user scrolls into the products section.
          productsSection.style.clipPath = cupClipPath(self.progress);
        }
      });
    }

    gsap.utils.toArray('#products .product-card').forEach((el, i) => {
      gsap.fromTo(el, { y: 30, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.7, ease: 'power2.out', delay: (i % 4) * 0.08,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });

    /* Contact fields fade — use section as trigger so all elements animate together when section enters viewport */
    const contactSection = document.getElementById('contact');
    if (contactSection) {
      const contactEls = contactSection.querySelectorAll('.field, aside dl > div, h2, button');
      gsap.fromTo(contactEls, { y: 20, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.6, ease: 'power2.out', stagger: 0.04,
        scrollTrigger: { trigger: contactSection, start: 'top 80%', once: true }
      });
    }
  }

  /* ---------- Tweaks panel ---------- */
  const fab = document.getElementById('tweaks-fab');
  const panel = document.getElementById('tweaks-panel');
  const closeBtn = document.getElementById('tweak-close');

  function activate() { panel.classList.add('open'); fab.style.display = 'none'; }
  function deactivate() { panel.classList.remove('open'); fab.style.display = 'flex'; window.parent && window.parent.postMessage({type:'__edit_mode_dismissed'}, '*'); }
  fab.addEventListener('click', activate);
  closeBtn.addEventListener('click', deactivate);

  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === '__activate_edit_mode') { activate(); }
    if (d.type === '__deactivate_edit_mode') { panel.classList.remove('open'); fab.style.display = 'none'; }
  });
  // Announce availability
  try { window.parent.postMessage({type:'__edit_mode_available'}, '*'); } catch(e){}

  /* Tweak handlers */
  const accent = document.getElementById('tw-accent');
  accent.addEventListener('input', (e) => {
    document.documentElement.style.setProperty('--arnes-red', e.target.value);
  });

  const layoutSel = document.getElementById('tw-layout');
  layoutSel.addEventListener('change', (e) => {
    const heroText = document.getElementById('hero-text');
    const logoStage = document.getElementById('hero-logo-stage');
    const fg = document.getElementById('fg-cup');
    if (e.target.value === 'centered') {
      if (heroText) heroText.style.opacity = '0.25';
      if (logoStage) logoStage.style.left = '50%';
      if (fg) fg.style.opacity = '0.4';
    } else {
      if (heroText) heroText.style.opacity = '';
      if (logoStage) logoStage.style.left = '';
      if (fg) fg.style.opacity = '';
    }
  });

  const fontSel = document.getElementById('tw-font');
  fontSel.addEventListener('change', (e) => {
    document.body.style.fontFamily = `${e.target.value}, system-ui, sans-serif`;
    document.querySelectorAll('.display, .display-sm, .stat-num').forEach(el => {
      el.style.fontFamily = `${e.target.value}, system-ui, sans-serif`;
    });
  });

  const darkSel = document.getElementById('tw-dark');
  darkSel.addEventListener('change', (e) => {
    if (e.target.value === 'on') {
      document.body.style.background = '#0e0f10';
      document.body.style.color = '#cfd0d2';
      document.querySelectorAll('.display, .display-sm, .stat-num, .product-card h3, .text-arnes-ink').forEach(el => {
        el.style.color = '#f5f5f5';
      });
      document.querySelectorAll('section, .product-card').forEach(el => {
        if (el.id !== 'sustain') el.style.background = '#0e0f10';
      });
    } else {
      document.body.style.background = '';
      document.body.style.color = '';
      document.querySelectorAll('.display, .display-sm, .stat-num, .product-card h3, .text-arnes-ink').forEach(el => {
        el.style.color = '';
      });
      document.querySelectorAll('section, .product-card').forEach(el => { el.style.background = ''; });
    }
  });

  /* Smooth anchor scroll — defer to Lenis if active so scroll-position stays in sync */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (target) {
        e.preventDefault();
        if (window.lenis && typeof window.lenis.scrollTo === 'function') {
          window.lenis.scrollTo(target, { offset: -60 });
        } else {
          window.scrollTo({ top: target.offsetTop - 60, behavior: 'smooth' });
        }
      }
    });
  });
})();
