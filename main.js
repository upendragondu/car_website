/**
 * NACTO — Main Scrollytelling & Interaction Engine
 * Plain vanilla JS, zero dependencies.
 */
(function () {
  'use strict';

  const cfg = window.NACTO_CONFIG;
  if (!cfg) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
  const isMobileViewport = () => window.innerWidth < cfg.breakpoints.mobile;

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const padNum = (n, len) => String(n).padStart(len, '0');

  /* ========================================================================
     1. Film Grain Overlay (~8fps offscreen tile shift)
     ======================================================================== */
  function initGrain() {
    if (prefersReducedMotion) return;
    const canvas = document.getElementById('grain-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });

    const tileSize = 128;
    const tile = document.createElement('canvas');
    tile.width = tileSize;
    tile.height = tileSize;
    const tCtx = tile.getContext('2d');
    const imgData = tCtx.createImageData(tileSize, tileSize);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() * 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    tCtx.putImageData(imgData, 0, 0);

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let lastTick = 0;
    function drawGrain(now) {
      if (now - lastTick >= 125) {
        lastTick = now;
        const ox = Math.floor(Math.random() * tileSize);
        const oy = Math.floor(Math.random() * tileSize);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const pattern = ctx.createPattern(tile, 'repeat');
        if (pattern) {
          ctx.save();
          ctx.translate(-ox, -oy);
          ctx.fillStyle = pattern;
          ctx.fillRect(ox, oy, canvas.width + tileSize, canvas.height + tileSize);
          ctx.restore();
        }
      }
      requestAnimationFrame(drawGrain);
    }
    requestAnimationFrame(drawGrain);
  }

  /* ========================================================================
     2. Custom Headlight Cursor (Desktop Fine Pointer Only)
     ======================================================================== */
  function initCursor() {
    if (!hasFinePointer || prefersReducedMotion) return;
    const cursor = document.getElementById('cursor');
    if (!cursor) return;
    const labelEl = cursor.querySelector('.cursor-label');

    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;
    let visible = false;

    window.addEventListener('mousemove', (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        curX = targetX;
        curY = targetY;
        cursor.classList.add('is-visible');
      }

      const target = e.target.closest('a, button, [data-cursor]');
      if (target) {
        let label = target.getAttribute('data-cursor') || 'VIEW';
        if (target.classList.contains('lineup-slide')) {
          label = target.classList.contains('is-open') ? 'CONFIGURE' : 'OPEN';
        }
        labelEl.textContent = label;
        cursor.classList.add('is-bar');
      } else {
        cursor.classList.remove('is-bar');
      }
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
      visible = false;
      cursor.classList.remove('is-visible');
    });

    window.addEventListener('mousedown', () => {
      cursor.classList.add('is-pressed');
      setTimeout(() => cursor.classList.remove('is-pressed'), 120);
    });

    function tick() {
      curX += (targetX - curX) * 0.18;
      curY += (targetY - curY) * 0.18;
      cursor.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ========================================================================
     3. Navigation (Hide on Scroll Down, Show on Scroll Up)
     ======================================================================== */
  function initNav() {
    const nav = document.getElementById('site-nav');
    if (!nav) return;
    let lastY = window.scrollY;

    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (y > 80 && y > lastY) {
        nav.classList.add('is-hidden');
      } else if (y < lastY || y <= 80) {
        nav.classList.remove('is-hidden');
      }
      lastY = y;
    }, { passive: true });
  }

  /* ========================================================================
     4. Line-by-Line Reveal Observer
     ======================================================================== */
  function initRevealObserver() {
    const els = document.querySelectorAll('[data-observe-reveal]');
    if (!els.length) return;

    if (prefersReducedMotion) {
      els.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.25 });

    els.forEach((el) => obs.observe(el));
  }

  /* ========================================================================
     5. Sequence Loader & Canvas Renderer
     ======================================================================== */
  function createSequenceController(sectionCfg, canvasId, progressBarId) {
    const canvas = document.getElementById(canvasId);
    const progressBar = document.getElementById(progressBarId);
    const wrapper = document.getElementById(sectionCfg.sectionId);
    if (!canvas || !wrapper) return null;

    wrapper.style.height = `${sectionCfg.heightVh}vh`;
    const ctx = canvas.getContext('2d', { alpha: false });

    const useMobile = isMobileViewport();
    const basePath = useMobile ? sectionCfg.mobilePath : sectionCfg.desktopPath;
    const count = sectionCfg.frameCount;
    const frames = new Array(count).fill(null);
    const loaded = new Array(count).fill(false);

    let currentFloat = 0;
    let lastDrawn = -1;
    let needsRedraw = true;

    function frameUrl(index) {
      return `${basePath}frame_${padNum(index + 1, 4)}.webp`;
    }

    function loadSingleFrame(index) {
      return new Promise((resolve) => {
        if (index < 0 || index >= count || loaded[index]) {
          resolve();
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.src = frameUrl(index);
        const finalize = () => {
          frames[index] = img;
          loaded[index] = true;
          if (index === 0 || index === Math.round(currentFloat)) {
            needsRedraw = true;
          }
          resolve();
        };
        img.onload = () => {
          if (typeof img.decode === 'function') {
            img.decode().then(finalize).catch(finalize);
          } else {
            finalize();
          }
        };
        img.onerror = resolve;
      });
    }

    function findNearestLoaded(targetIdx) {
      if (loaded[targetIdx] && frames[targetIdx]) return frames[targetIdx];
      for (let offset = 1; offset < count; offset++) {
        const down = targetIdx - offset;
        if (down >= 0 && loaded[down] && frames[down]) return frames[down];
        const up = targetIdx + offset;
        if (up < count && loaded[up] && frames[up]) return frames[up];
      }
      return null;
    }

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      needsRedraw = true;
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    function drawFrame(index) {
      const img = findNearestLoaded(index);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;

      ctx.fillStyle = '#07080A';
      ctx.fillRect(0, 0, cw, ch);

      if (!img || !img.naturalWidth) return;

      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const isPortrait = ch > cw;
      const scale = isPortrait
        ? Math.min(cw / iw, ch / ih)   // contain-fit on portrait
        : Math.max(cw / iw, ch / ih);  // cover-fit on landscape

      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (cw - dw) * 0.5;
      const dy = (ch - dh) * 0.5;

      ctx.drawImage(img, dx, dy, dw, dh);
    }

    function getProgress() {
      const rect = wrapper.getBoundingClientRect();
      const scrollable = wrapper.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return 0;
      return clamp(-rect.top / scrollable, 0, 1);
    }

    function update() {
      const progress = getProgress();
      const target = Math.round(progress * (count - 1));
      currentFloat += (target - currentFloat) * 0.15;
      const rounded = clamp(Math.round(currentFloat), 0, count - 1);

      if (rounded !== lastDrawn || needsRedraw) {
        drawFrame(rounded);
        lastDrawn = rounded;
        needsRedraw = false;
      }

      if (progressBar) {
        progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      return progress;
    }

    return {
      count,
      loadSingleFrame,
      update,
      getBasePath: () => basePath
    };
  }

  /* ========================================================================
     6. Hero Chapters & HUD Updates
     ======================================================================== */
  function updateHeroUI(progress) {
    const heroCanvas = document.getElementById('hero-canvas');
    const chapterEls = document.querySelectorAll('.hero-chapter');
    const hudChapter = document.getElementById('hud-chapter-text');
    const hudSpeed = document.getElementById('hud-speed');
    const hudDistance = document.getElementById('hud-distance');

    // Fade canvas to solid black over last 5%
    if (heroCanvas) {
      const fadeStart = cfg.hero.fadeOutStart;
      if (progress >= fadeStart) {
        const t = (progress - fadeStart) / (1 - fadeStart);
        heroCanvas.style.opacity = String(clamp(1 - t, 0, 1));
      } else {
        heroCanvas.style.opacity = '1';
      }
    }

    // Active chapter
    let activeIndex = 0;
    cfg.hero.chapters.forEach((ch, idx) => {
      const el = chapterEls[idx];
      if (!el) return;
      const inRange = progress >= ch.start && progress <= ch.end;
      el.classList.toggle('is-active', inRange);
      if (progress >= ch.start) activeIndex = idx;
    });

    if (hudChapter) {
      hudChapter.textContent = `${padNum(activeIndex + 1, 2)}/04`;
    }
    if (hudSpeed) {
      const kmh = Math.round(progress * 118);
      hudSpeed.textContent = padNum(kmh, 3);
    }
    if (hudDistance) {
      const km = (progress * 4.2).toFixed(1);
      hudDistance.textContent = km;
    }
  }

  /* ========================================================================
     7. Dismantle Callouts
     ======================================================================== */
  function initDismantleCallouts() {
    const container = document.getElementById('dismantle-callouts');
    if (!container) return;

    cfg.dismantle.callouts.forEach((item) => {
      const el = document.createElement('div');
      el.className = `callout${item.align === 'left' ? ' callout--left' : ''}`;
      el.style.left = `${item.x}%`;
      el.style.top = `${item.y}%`;
      el.innerHTML = `
        <span class="callout-dot" aria-hidden="true"></span>
        <span class="callout-stem" aria-hidden="true"></span>
        <div class="callout-body">
          <span class="callout-label">${item.label}</span>
          <p class="callout-text">${item.text}</p>
        </div>
      `;
      container.appendChild(el);
    });
  }

  function updateDismantleUI(progress) {
    const callouts = document.querySelectorAll('#dismantle-callouts .callout');
    const start = cfg.dismantle.calloutsStart;
    const step = (1 - start) / Math.max(callouts.length, 1);

    callouts.forEach((el, idx) => {
      const threshold = start + idx * (step * 0.7);
      el.classList.toggle('is-visible', progress >= threshold);
    });
  }

  /* ========================================================================
     8. Statement Section (Word-by-Word Scroll Opacity)
     ======================================================================== */
  function initStatement() {
    const quoteEl = document.getElementById('statement-text');
    const section = document.getElementById('statement');
    if (!quoteEl || !section) return;

    const words = quoteEl.textContent.trim().split(/\s+/);
    quoteEl.innerHTML = words
      .map((w) => `<span class="statement-word">${w}</span>`)
      .join(' ');

    if (prefersReducedMotion) return;

    const wordEls = quoteEl.querySelectorAll('.statement-word');

    function updateStatement() {
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      // Progress from when section enters bottom to when it centers
      const raw = (vh * 0.85 - rect.top) / (vh * 0.75);
      const progress = clamp(raw, 0, 1);
      const total = wordEls.length;

      wordEls.forEach((el, idx) => {
        const wordStart = idx / total;
        const wordEnd = (idx + 1.5) / total;
        const local = clamp((progress - wordStart) / (wordEnd - wordStart), 0, 1);
        el.style.opacity = (0.15 + local * 0.85).toFixed(3);
      });
    }

    window.addEventListener('scroll', updateStatement, { passive: true });
    updateStatement();
  }

  /* ========================================================================
     9. Lineup Hover Accordion
     ======================================================================== */
  function initLineup() {
    const container = document.getElementById('lineup-accordion');
    if (!container) return;

    let activeIndex = 0;
    let hoverTimer = null;

    const slides = cfg.lineup.models.map((model, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lineup-slide${idx === 0 ? ' is-open' : ''}`;
      btn.setAttribute('aria-expanded', idx === 0 ? 'true' : 'false');
      btn.dataset.index = String(idx);

      const swatchesHtml = model.swatches
        .map(
          (hex, sIdx) =>
            `<span class="swatch${sIdx === 0 ? ' is-active' : ''}" data-swatch="${sIdx}" style="background-color: ${hex};" title="Finish ${sIdx + 1}"></span>`
        )
        .join('');

      btn.innerHTML = `
        <span class="slide-index">${model.number}</span>
        <span class="slide-vertical-name">${model.name}</span>
        <span class="slide-floor" aria-hidden="true"></span>
        <div class="slide-media">
          <img class="slide-img" src="${model.image}" alt="${model.alt}" loading="lazy" decoding="async">
        </div>
        <div class="slide-open-content">
          <div class="slide-open-top">
            <h3 class="slide-model-title">${model.name}</h3>
          </div>
          <div class="slide-open-bottom">
            <p class="slide-desc slide-reveal">${model.description}</p>
            <div class="slide-specs slide-reveal">
              <div class="spec-cell">
                <span class="spec-label">RANGE</span>
                <span class="spec-value">${model.range}</span>
              </div>
              <div class="spec-cell">
                <span class="spec-label">0–100 KM/H</span>
                <span class="spec-value">${model.accel}</span>
              </div>
              <div class="spec-cell">
                <span class="spec-label">POWER</span>
                <span class="spec-value">${model.power}</span>
              </div>
            </div>
            <div class="slide-actions slide-reveal">
              <div class="swatch-row">${swatchesHtml}</div>
              <span class="slide-configure" data-cursor="CONFIGURE">Configure →</span>
            </div>
          </div>
        </div>
      `;

      container.appendChild(btn);
      return btn;
    });

    function setOpen(nextIndex) {
      if (nextIndex === activeIndex || nextIndex < 0 || nextIndex >= slides.length) return;
      slides[activeIndex].classList.remove('is-open');
      slides[activeIndex].setAttribute('aria-expanded', 'false');
      activeIndex = nextIndex;
      slides[activeIndex].classList.add('is-open');
      slides[activeIndex].setAttribute('aria-expanded', 'true');
    }

    slides.forEach((slide, idx) => {
      slide.addEventListener('mouseenter', () => {
        if (isMobileViewport()) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => setOpen(idx), 80);
      });

      slide.addEventListener('mouseleave', () => {
        clearTimeout(hoverTimer);
      });

      slide.addEventListener('focus', () => {
        setOpen(idx);
      });

      slide.addEventListener('click', (e) => {
        const swatch = e.target.closest('.swatch');
        if (swatch) {
          e.stopPropagation();
          const row = swatch.closest('.swatch-row');
          row.querySelectorAll('.swatch').forEach((s) => s.classList.remove('is-active'));
          swatch.classList.add('is-active');
          return;
        }

        const configure = e.target.closest('.slide-configure');
        if (configure) {
          e.stopPropagation();
          const modelName = cfg.lineup.models[idx].name;
          const feedback = document.getElementById('reserve-feedback');
          if (feedback) {
            feedback.textContent = `SELECTED MODEL: NACTO ${modelName} — PRIVATE ALLOCATION READY`;
          }
          document.getElementById('reserve')?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
          return;
        }

        setOpen(idx);
      });

      slide.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = (idx + 1) % slides.length;
          setOpen(next);
          slides[next].focus();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = (idx - 1 + slides.length) % slides.length;
          setOpen(prev);
          slides[prev].focus();
        }
      });
    });

    // Footer model links select corresponding slide
    document.querySelectorAll('.footer-link[data-model-index]').forEach((link) => {
      link.addEventListener('click', () => {
        const idx = parseInt(link.dataset.modelIndex, 10);
        if (!Number.isNaN(idx)) setOpen(idx);
      });
    });

    // Staggered entrance on scroll
    if (prefersReducedMotion) {
      slides.forEach((s) => s.classList.add('is-inview'));
      return;
    }

    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          slides.forEach((s, idx) => {
            s.style.transitionDelay = `${idx * 0.08}s`;
            s.classList.add('is-inview');
            setTimeout(() => {
              s.style.transitionDelay = '0s';
            }, 900 + idx * 80);
          });
          obs.disconnect();
        }
      });
    }, { threshold: 0.15 });

    obs.observe(container);
  }

  /* ========================================================================
     10. Reserve Button Interaction
     ======================================================================== */
  function initReserve() {
    const btn = document.getElementById('reserve-btn');
    const feedback = document.getElementById('reserve-feedback');
    if (!btn || !feedback) return;

    btn.addEventListener('click', () => {
      feedback.textContent = 'RESERVATION REQUEST REGISTERED — ATELIER CONCIERGE WILL CONTACT YOU.';
    });
  }

  /* ========================================================================
     11. Reduced Motion Static Frame Fallbacks
     ======================================================================== */
  function initReducedMotionFallbacks() {
    const heroGrid = document.getElementById('hero-reduced');
    const dismantleGrid = document.getElementById('dismantle-reduced');
    const baseHero = isMobileViewport() ? cfg.hero.mobilePath : cfg.hero.desktopPath;
    const baseDismantle = isMobileViewport() ? cfg.dismantle.mobilePath : cfg.dismantle.desktopPath;

    if (heroGrid) {
      heroGrid.hidden = false;
      const pcts = [
        { pct: 0, label: '01 — NACTO' },
        { pct: 0.35, label: '02 — BLACKOUT' },
        { pct: 0.65, label: '03 — LIGHT SIGNATURE' },
        { pct: 1, label: '04 — BMW' }
      ];
      heroGrid.innerHTML = pcts.map((item) => {
        const idx = Math.round(item.pct * (cfg.hero.frameCount - 1)) + 1;
        return `
          <div class="reduced-frame-card">
            <img src="${baseHero}frame_${padNum(idx, 4)}.webp" alt="${item.label}" loading="lazy">
            <div class="reduced-frame-caption">${item.label}</div>
          </div>
        `;
      }).join('');
    }

    if (dismantleGrid) {
      dismantleGrid.hidden = false;
      const frames = [
        { idx: 1, label: 'ASSEMBLED MONOCOQUE' },
        { idx: cfg.dismantle.frameCount, label: 'EXPLODED ARCHITECTURE' }
      ];
      dismantleGrid.innerHTML = frames.map((item) => `
        <div class="reduced-frame-card">
          <img src="${baseDismantle}frame_${padNum(item.idx, 4)}.webp" alt="${item.label}" loading="lazy">
          <div class="reduced-frame-caption">${item.label}</div>
        </div>
      `).join('');
    }
  }

  /* ========================================================================
     12. Boot Sequence & Preloader
     ======================================================================== */
  async function boot() {
    initGrain();
    initCursor();
    initNav();
    initRevealObserver();
    initDismantleCallouts();
    initStatement();
    initLineup();
    initReserve();

    const preloader = document.getElementById('preloader');
    const preloaderBar = document.getElementById('preloader-bar');
    const preloaderPercent = document.getElementById('preloader-percent');

    if (prefersReducedMotion) {
      initReducedMotionFallbacks();
      if (preloader) preloader.classList.add('is-done');
      return;
    }

    const heroCtrl = createSequenceController(cfg.hero, 'hero-canvas', 'hero-progress');
    const dismantleCtrl = createSequenceController(cfg.dismantle, 'dismantle-canvas', 'dismantle-progress');

    // Start unified rAF loop immediately
    function renderLoop() {
      if (heroCtrl) {
        const hp = heroCtrl.update();
        updateHeroUI(hp);
      }
      if (dismantleCtrl) {
        const dp = dismantleCtrl.update();
        updateDismantleUI(dp);
      }
      requestAnimationFrame(renderLoop);
    }
    requestAnimationFrame(renderLoop);

    // Load hero frames 1..40 first
    const initialCount = Math.min(cfg.hero.preloadInitialCount, heroCtrl ? heroCtrl.count : 0);
    let loadedInitial = 0;

    if (heroCtrl && initialCount > 0) {
      const initialPromises = [];
      for (let i = 0; i < initialCount; i++) {
        initialPromises.push(
          heroCtrl.loadSingleFrame(i).then(() => {
            loadedInitial++;
            const pct = Math.round((loadedInitial / initialCount) * 100);
            if (preloaderBar) preloaderBar.style.transform = `scaleX(${pct / 100})`;
            if (preloaderPercent) preloaderPercent.textContent = padNum(pct, 3);
          })
        );
      }
      await Promise.all(initialPromises);
    }

    // Exit preloader: brighten line briefly, then fade out
    if (preloader) {
      preloader.classList.add('is-exiting');
      setTimeout(() => {
        preloader.classList.add('is-done');
      }, 180);
    }

    // Background sequential loading: rest of hero, then dismantle
    (async function loadRemainingInOrder() {
      if (heroCtrl) {
        for (let i = initialCount; i < heroCtrl.count; i++) {
          await heroCtrl.loadSingleFrame(i);
        }
      }
      if (dismantleCtrl) {
        for (let i = 0; i < dismantleCtrl.count; i++) {
          await dismantleCtrl.loadSingleFrame(i);
        }
      }
    })();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
