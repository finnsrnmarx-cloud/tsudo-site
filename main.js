/* tsudo site: small, dependency-free behaviour.
   By design there are no effects that follow or react to the mouse cursor. */
(() => {
  "use strict";

  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  /* ---------- header: glass on scroll, mobile menu ---------- */
  const header = $("[data-header]");
  const menuBtn = $("[data-menu]");
  const nav = $("#site-nav");
  const setMenu = (open) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
    header.classList.toggle("is-open", open);
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") { setMenu(false); menuBtn.focus(); }
  });

  // Placeholder links (marked TODO for Finn in the HTML) must not jump to the top.
  $$("[data-todo]").forEach((a) => a.addEventListener("click", (e) => e.preventDefault()));

  /* ---------- word splitting for rise + un-blur headlines ---------- */
  function splitWords(el, cls) {
    let i = 0;
    const words = [];
    const walk = (node) => {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          for (const part of child.textContent.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
            const span = document.createElement("span");
            span.className = cls;
            span.style.setProperty("--i", String(i++));
            span.textContent = part;
            words.push(span);
            frag.appendChild(span);
          }
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== "BR") {
          walk(child);
        }
      }
    };
    walk(el);
    return words;
  }

  if (!reduced) {
    $$("[data-split]").forEach((el) => { splitWords(el, "w"); el.classList.add("is-split"); });
  }

  /* ---------- reveal on scroll ---------- */
  $$(".cards, .faq-list, .tiers").forEach((list) => {
    Array.from(list.children).forEach((child, i) => child.style.setProperty("--i", String(i)));
  });
  const revealTargets = $$("[data-reveal], [data-split]").filter((el) => !el.closest(".hero"));
  if ("IntersectionObserver" in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) { entry.target.classList.add("is-in"); io.unobserve(entry.target); }
      }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add("is-in"));
  }

  // Hero headline plays on load.
  const hero = $(".hero");
  const heroTitle = $(".hero-title");
  heroTitle.style.setProperty("--base", "420ms");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    hero.classList.add("is-in");
    heroTitle.classList.add("is-in");
  }));

  /* ---------- statement: words fill from dim to bright with scroll ---------- */
  const fill = $("[data-fill]");
  let fillWords = [];
  let lit = 0;
  if (fill && !reduced) {
    fillWords = splitWords(fill, "fw");
    fillWords.forEach((w) => { if (/^(harness|harness:)$/i.test(w.textContent)) w.classList.add("hi"); });
  }
  function updateFill(vh) {
    if (!fillWords.length) return;
    const r = fill.getBoundingClientRect();
    const ref = Math.min(vh, 1100);
    const p = clamp((vh * 0.82 - r.top) / (r.height + ref * 0.4), 0, 1);
    const n = Math.round(p * fillWords.length);
    if (n === lit) return;
    const [a, b, on] = n > lit ? [lit, n, true] : [n, lit, false];
    for (let i = a; i < b; i++) fillWords[i].classList.toggle("on", on);
    lit = n;
  }

  /* ---------- gentle 3D tilt as product cards enter (scroll-driven) ---------- */
  const tilts = reduced ? [] : $$("[data-tilt]");
  function updateTilts(vh) {
    const ref = Math.min(vh, 1000);
    for (const el of tilts) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) continue;
      const p = clamp((vh - r.top) / (ref * 0.72), 0, 1);
      el.style.setProperty("--tilt", (1 - easeOut(p)).toFixed(3));
    }
  }

  /* ---------- launch film card ---------- */
  const film = $("[data-film]");
  if (film) {
    const has = (k) => film.dataset[k] === "true";
    const loop = $(".film-loop", film);
    const main = $(".film-main", film);
    const play = $("[data-play]", film);
    const status = $(".film-status", film);
    const poster = $(".film-poster", film);
    const label = $(".film-play-label", film);
    const load = (video) => {
      $$("source", video).forEach((s) => { if (s.dataset.src) s.src = s.dataset.src; });
      video.load();
    };

    if (has("hasPoster")) {
      poster.addEventListener("load", () => { poster.hidden = false; }, { once: true });
      poster.src = poster.dataset.poster;
    }

    // data-has-loop lists the loop formats that exist ("webm", "mp4" or both), so a
    // missing format is never requested.
    const loopFormats = (film.dataset.hasLoop || "").split(/\s+/).filter((f) => f === "webm" || f === "mp4");
    if (loopFormats.length && !reduced) {
      $$("source", loop).forEach((s) => { if (!loopFormats.some((f) => s.type === "video/" + f)) s.remove(); });
      const startLoop = () => {
        load(loop);
        loop.addEventListener("canplay", () => {
          loop.classList.add("is-ready");
          loop.play().catch(() => {});
        }, { once: true });
      };
      if ("IntersectionObserver" in window) {
        const vio = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) { vio.disconnect(); startLoop(); }
        }, { rootMargin: "300px 0px" });
        vio.observe(film);
      } else {
        startLoop();
      }
    }

    if (!has("hasFilm")) {
      label.textContent = "Launch film — coming soon";
      play.setAttribute("aria-disabled", "true");
    }

    play.addEventListener("click", () => {
      if (!has("hasFilm")) {
        status.textContent = "The launch film is coming soon.";
        return;
      }
      const fail = () => {
        main.hidden = true;
        film.classList.remove("is-playing");
        status.textContent = "The film couldn’t be loaded.";
      };
      if (has("hasPoster")) main.poster = poster.dataset.poster;
      main.hidden = false;
      film.classList.add("is-playing");
      const sources = $$("source", main);
      if (sources.length) sources[sources.length - 1].addEventListener("error", fail, { once: true });
      load(main);
      if (!loop.paused) loop.pause();
      main.play().catch(() => {});
      main.focus();
    });
  }

  /* ---------- hero: field of drifting dashes that assemble into <ツ> ---------- */
  const field = initField($("[data-field]"), $("[data-mark]"), hero);

  /* ---------- one scroll/resize loop for everything above ---------- */
  let ticking = false;
  function update() {
    ticking = false;
    const vh = window.innerHeight;
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 8);
    updateFill(vh);
    updateTilts(vh);
    if (field) field.setScroll(y);
  }
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  update();

  function initField(canvas, mark, host) {
    if (!canvas || !mark || !host) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) { root.classList.add("no-canvas"); return null; }

    // <ツ> geometry in the brand SVG's units (viewBox 216 360 592 314, round caps, stroke 48).
    const R = 24;
    const bez = (p0, p1, p2, p3, n) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t;
        out.push([
          u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
          u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        ]);
      }
      return out;
    };
    const segs = [
      [[352, 388], [240, 512], [352, 636]],
      [[436, 410], [448, 442]],
      [[516, 398], [528, 430]],
      bez([606, 384], [600, 488], [552, 590], [428, 650], 40),
      [[672, 388], [784, 512], [672, 636]],
    ].map((pts) => {
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return { pts, cum, len: cum[cum.length - 1] };
    });
    const weights = segs.map((s) => s.len + 1.6 * R);
    const wsum = weights.reduce((a, b) => a + b, 0);
    const strokeArea = segs.reduce((a, s) => a + (s.len + 1.57 * R) * 2 * R, 0);

    const at = (seg, s) => {
      const { pts, cum } = seg;
      let i = 0;
      while (i < cum.length - 2 && cum[i + 1] < s) i++;
      const l = cum[i + 1] - cum[i] || 1;
      const t = clamp((s - cum[i]) / l, 0, 1);
      const tx = (pts[i + 1][0] - pts[i][0]) / l, ty = (pts[i + 1][1] - pts[i][1]) / l;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, tx, ty];
    };

    let seed = 20261205;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const glyphTarget = () => {
      for (;;) {
        let r = rand() * wsum, k = 0;
        while (r > weights[k] && k < weights.length - 1) { r -= weights[k]; k++; }
        const seg = segs[k];
        const s = -R + rand() * (seg.len + 2 * R);
        const o = (rand() * 2 - 1) * R * 0.94;
        let x, y, tx, ty;
        if (s < 0 || s > seg.len) {
          const d = s < 0 ? -s : s - seg.len;
          if (d * d + o * o > R * R * 0.88) continue; // outside the round cap
          [x, y, tx, ty] = at(seg, s < 0 ? 0 : seg.len);
          const sign = s < 0 ? -1 : 1;
          x += tx * d * sign; y += ty * d * sign;
        } else {
          [x, y, tx, ty] = at(seg, s);
        }
        // nx/ny = unit normal, used to push the dash off the stroke when the glyph "relaxes".
        return { gx: x - ty * o, gy: y + tx * o, ga: Math.atan2(ty, tx) + (rand() - 0.5) * 0.3, gt: (x - 216) / 592, nx: -ty * Math.sign(o || 1), ny: tx * Math.sign(o || 1) };
      }
    };

    // Colours: brand lavenders plus a few soft accents in the ambient field.
    const COLORS = ["#E4DAFF", "#D6C8FF", "#C9B6FF", "#B7A0FF", "#A58BFF", "#8FB8FF", "#FF9ACB", "#7EE2A8", "#FFC97A"];
    const FIELD_W = [14, 10, 26, 12, 16, 9, 5, 5, 3];
    const fieldW = FIELD_W.reduce((a, b) => a + b, 0);
    const pickFieldColor = () => {
      let r = rand() * fieldW, k = 0;
      while (r > FIELD_W[k]) { r -= FIELD_W[k]; k++; }
      return k;
    };
    const LEVELS = 8;

    const T_MARK = 2.55; // crisp logo fades in under the dashes
    const T_RELAX = 2.75; // then the dashes loosen into a soft aura around it
    const textEls = $$(".hero-title, .hero-sub, .hero-ctas", host);
    let zone = null; // ellipse kept calm behind the headline
    let markOn = false;
    let W = 0, H = 0, dpr = 1, scale = 0, ox = 0, oy = 0;
    let dashLen = 6, dashW = 2;
    let parts = [];
    let t0 = 0, scroll = 0, scat = 0, scatTarget = 0;
    let visible = true, raf = 0, built = false;
    const buckets = Array.from({ length: 2 * COLORS.length * LEVELS }, () => []);

    function makeField(p) {
      p.x0 = rand(); p.y0 = rand();
      const sp = 4 + rand() * 10, dir = rand() * Math.PI * 2;
      p.vx = Math.cos(dir) * sp; p.vy = Math.sin(dir) * sp * 0.7 - 2;
      p.ph = rand() * Math.PI * 2; p.amp = 3 + rand() * 7;
      p.a0 = rand() * Math.PI * 2; p.depth = rand();
      p.len = 3.4 + p.depth * 4.6; p.alpha = 0.22 + p.depth * 0.55;
      return p;
    }

    function build() {
      const nField = clamp(Math.round((W * H) / 3200), 90, 480);
      const glyphPx = strokeArea * scale * scale;
      dashLen = Math.max(3.4, 11.5 * scale);
      dashW = Math.max(1.15, 3.4 * scale);
      const nGlyph = scale > 0 ? clamp(Math.round((glyphPx / (dashLen * dashW)) * 0.85), 240, 900) : 0;
      seed = 20261205;
      parts = [];
      for (let i = 0; i < nField; i++) parts.push(makeField({ g: false, col: pickFieldColor() }));
      for (let i = 0; i < nGlyph; i++) {
        const p = makeField({ g: true });
        Object.assign(p, glyphTarget());
        p.col = Math.min(4, Math.max(0, Math.round(p.gt * 4 + (rand() - 0.5) * 1.2)));
        p.start = 0.25 + rand() * 0.75;
        p.dur = 1.15 + rand() * 0.7;
        p.curl = (rand() - 0.5) * 160;
        const dx = p.gx - 512, dy = p.gy - 517, dl = Math.hypot(dx, dy) || 1;
        const jitter = (rand() - 0.5) * 1.2;
        p.sx = Math.cos(Math.atan2(dy, dx) + jitter); p.sy = Math.sin(Math.atan2(dy, dx) + jitter) - 0.35;
        p.sm = 80 + rand() * 340 + (dl / 300) * 60;
        p.spin = (rand() - 0.5) * 3;
        // Relaxed aura: most dashes drift a little off the stroke, a few go further.
        const far = rand() < 0.22;
        p.rlen = (far ? 18 + rand() * 46 : 3 + rand() * 16) * (scale / 0.48);
        p.rtan = (rand() - 0.5) * 14 * (scale / 0.48);
        p.ralpha = far ? 0.2 + rand() * 0.25 : 0.32 + rand() * 0.3;
        parts.push(p);
      }
      built = true;
    }

    function measure() {
      const hr = host.getBoundingClientRect();
      const mr = mark.getBoundingClientRect();
      const nW = Math.round(hr.width), nH = Math.round(hr.height);
      const nScale = mr.width / 592;
      const resized = nW !== W || nH !== H;
      const rescaled = Math.abs(nScale - scale) > 0.002;
      W = nW; H = nH;
      ox = mr.left - hr.left; oy = mr.top - hr.top; scale = nScale;
      if (textEls.length) {
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const el of textEls) {
          const q = el.getBoundingClientRect();
          l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
        }
        zone = { cx: (l + r) / 2 - hr.left, cy: (t + b) / 2 - hr.top, rx: ((r - l) / 2) * 1.12 + 24, ry: ((b - t) / 2) * 1.2 + 24 };
      }
      if (resized) {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      if (!built || resized || rescaled) {
        const now = (performance.now() - t0) / 1000;
        build();
        if (t0 && now > 3) parts.forEach((p) => { if (p.g) p.start = -10; });
      }
      if (reduced) { setMark(); draw(60); }
    }

    function setMark() {
      if (markOn) return;
      markOn = true;
      host.classList.add("mark-on");
    }

    // 1 outside the text ellipse, fading to ~0.1 inside it.
    function calm(x, y) {
      if (!zone) return 1;
      const d = Math.hypot((x - zone.cx) / zone.rx, (y - zone.cy) / zone.ry);
      return d >= 1.08 ? 1 : clamp((d - 0.7) / 0.38, 0.08, 1);
    }

    function fieldPos(p, t, out) {
      const M = 24;
      let x = p.x0 * W + p.vx * t + Math.sin(t * 0.55 + p.ph) * p.amp;
      let y = p.y0 * H + p.vy * t + Math.cos(t * 0.45 + p.ph * 1.3) * p.amp - scroll * (0.12 + p.depth * 0.38);
      const ww = W + 2 * M, hh = H + 2 * M;
      x = ((((x + M) % ww) + ww) % ww) - M;
      y = ((((y + M) % hh) + hh) % hh) - M;
      out[0] = x; out[1] = y; out[2] = p.a0 + Math.sin(t * 0.35 + p.ph) * 0.6;
    }

    const tmp = [0, 0, 0];
    function draw(t) {
      for (const b of buckets) b.length = 0;
      const sc = easeOut(scat);
      for (const p of parts) {
        let x, y, a, alpha, len;
        if (!p.g) {
          fieldPos(p, t, tmp);
          x = tmp[0]; y = tmp[1]; a = tmp[2]; alpha = p.alpha * calm(x, y); len = p.len;
        } else {
          const hx = ox + (p.gx - 216) * scale, hy = oy + (p.gy - 360) * scale;
          const k = (t - p.start) / p.dur;
          if (k <= 0) {
            fieldPos(p, t, tmp);
            x = tmp[0]; y = tmp[1]; a = tmp[2]; alpha = p.alpha * calm(x, y); len = p.len;
          } else {
            const e = easeInOut(Math.min(k, 1));
            fieldPos(p, Math.max(p.start, 0), tmp);
            const fx = tmp[0], fy = tmp[1];
            const dx = hx - fx, dy = hy - fy, dl = Math.hypot(dx, dy) || 1;
            const bend = Math.sin(e * Math.PI) * p.curl;
            x = fx + dx * e - (dy / dl) * bend;
            y = fy + dy * e + (dx / dl) * bend;
            let da = p.ga - tmp[2];
            da = Math.atan2(Math.sin(da), Math.cos(da));
            a = tmp[2] + da * e;
            alpha = p.alpha + (0.95 - p.alpha) * e;
            len = p.len + (dashLen - p.len) * e;
            if (k < 1) alpha *= Math.max(calm(x, y), e);
            const relax = easeInOut(clamp((t - T_RELAX) / 1.9, 0, 1));
            if (relax > 0) {
              const tnx = -p.ny, tny = p.nx;
              x += (p.nx * p.rlen + tnx * p.rtan) * relax + Math.sin(t * 0.9 + p.ph) * 1.6 * relax;
              y += (p.ny * p.rlen + tny * p.rtan) * relax + Math.cos(t * 0.75 + p.ph * 1.7) * 1.6 * relax;
              a += Math.sin(t * 0.6 + p.ph) * 0.25 * relax;
              alpha += (p.ralpha - alpha) * relax;
            }
            if (sc > 0.001) {
              x += p.sx * p.sm * sc;
              y += p.sy * p.sm * sc;
              a += p.spin * sc;
              alpha *= 1 - 0.6 * sc;
            }
          }
        }
        if (alpha < 0.07 || x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
        const lvl = clamp(Math.round(alpha * LEVELS) - 1, 0, LEVELS - 1);
        const key = ((p.g ? 1 : 0) * COLORS.length + p.col) * LEVELS + lvl;
        const hl = len / 2, cx = Math.cos(a) * hl, cy = Math.sin(a) * hl;
        buckets[key].push(x - cx, y - cy, x + cx, y + cy);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round";
      for (let key = 0; key < buckets.length; key++) {
        const b = buckets[key];
        if (!b.length) continue;
        const lvl = key % LEVELS;
        const col = Math.floor(key / LEVELS) % COLORS.length;
        const isGlyph = key >= COLORS.length * LEVELS;
        ctx.globalAlpha = (lvl + 1) / LEVELS;
        ctx.strokeStyle = COLORS[col];
        ctx.lineWidth = isGlyph ? dashW : 1.6;
        ctx.beginPath();
        for (let i = 0; i < b.length; i += 4) { ctx.moveTo(b[i], b[i + 1]); ctx.lineTo(b[i + 2], b[i + 3]); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      if (!t0) t0 = now;
      scat += (scatTarget - scat) * 0.1;
      const t = (now - t0) / 1000;
      if (t > T_MARK) setMark();
      mark.style.setProperty("--scat", easeOut(scat).toFixed(3));
      draw(t);
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    }
    const start = () => { if (!raf && !reduced) raf = requestAnimationFrame(frame); };

    root.classList.add("canvas-on");
    measure();
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => measure());
      ro.observe(host);
      ro.observe(mark.parentElement);
    } else {
      window.addEventListener("resize", measure);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
      }).observe(host);
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
    start();

    return {
      setScroll(y) {
        if (reduced) return;
        scroll = y;
        scatTarget = clamp(y / Math.max(H * 0.7, 1), 0, 1);
      },
    };
  }
})();
