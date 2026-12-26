/* BEAKLET interactions: ink canvas, variant pills, hotspots, scroll reveals */
(function () {
  'use strict';

  /* env: touch device (no fine pointer hover) + user prefers reduced motion */
  var BK_TOUCH = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;
  var BK_REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bkStrokeJump = null; // set by initLivingHero; lets the intro gate land on a city

  /* backend-tunable config (Appearance → Customize → Beaklet Experience) */
  var BKC = (function (c) {
    return {
      shipThreshold: parseFloat(c.shipThreshold) || 0, // 0 = no free-shipping bar (no shipping rule confirmed yet)
      shipProgress: c.shipProgress || 'Add {remaining} more for free shipping',
      shipDone: c.shipDone || 'You\u2019ve unlocked free shipping',
      miniCart: c.miniCart === undefined ? true : !!c.miniCart,
      gate: c.gate === undefined ? true : !!c.gate,
      toast: c.toast === undefined ? true : !!c.toast,
    };
  })(window.BK_CFG || {});
  function bkINR(n) { return '\u20B9' + Math.max(0, Math.round(n)).toLocaleString('en-IN'); }

  /* ---------- scroll reveals (GSAP ScrollTrigger, falls back to IO) ---------- */
  function initReveals() {
    var selector =
      '.elementor-widget-heading, .elementor-widget-text-editor, .bk-glass, .bk-city-card, .bk-ink, .bk-map, ' +
      '.bkp-card, .bkp-city, .bkp-craft__h, .bkp-culture__h, .bkp-explore h2, .bkp-faq h2, .bkp-specs, .bkp-acc, ' +
      '.bkh-cities__head, .bkh-city-photo, .bkh-special__diagram, .bkh-city, .bkh-quote blockquote, ' +
      '.bkh-story__row, .bkh-map, .bkh-gift, .bkh-final, ' +
      '.bkc-hero__h, .bkc-hero__sub, .bkc-lead, .bkc-big, .bkc-split__l, .bkc-split__r, .bkc-values li, ' +
      '.bkc-cat, .bkc-faqlist details, .bkc-legal__sec, .bkc-contact__block, .bkc-form, .bkc-quote, ' +
      '.bkc-clarity, .bkc-final';
    var targets = document.querySelectorAll(selector);
    if (BK_REDUCED) return; // content stays in its resting (visible) state

    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      targets.forEach(function (el, i) {
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 32 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.9,
            ease: 'power3.out',
            delay: (i % 3) * 0.06,
            scrollTrigger: { trigger: el, start: 'top 88%' },
          }
        );
      });
      return;
    }

    targets.forEach(function (el) { el.classList.add('bk-reveal'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('bk-in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* ---------- "Cities, Written" editorial hero ---------- */
  function initWrittenHero() {
    var hero = document.querySelector('.bkw-hero');
    if (!hero || !window.gsap || BK_REDUCED) return;
    var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo('.bkw-hero__logo', { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: 0.7 })
      // words rise up out of their masks, line by line
      .fromTo('.bkw-l1 .bkw-word', { yPercent: 115 }, { yPercent: 0, duration: 1 }, '-=0.4')
      .fromTo('.bkw-l2 .bkw-word', { yPercent: 115 }, { yPercent: 0, duration: 1 }, '-=0.8')
      // the pen sweeps in across the words
      .fromTo('.bkw-hero__pen', { autoAlpha: 0, x: 120, y: -60, rotate: 62 }, { autoAlpha: 1, x: 0, y: 0, rotate: 38, duration: 1.2, ease: 'power2.out' }, '-=0.75')
      // "in ink" writes itself in, left to right
      .fromTo('.bkw-inink', { clipPath: 'inset(0 100% 0 0)', autoAlpha: 1 }, { clipPath: 'inset(0 -5% 0 0)', duration: 0.9, ease: 'power2.inOut' }, '-=0.5')
      .fromTo('.bkw-hero__sub', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7 }, '-=0.4')
      .fromTo('.bkw-hero__scroll', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, '-=0.2');
    // gentle parallax: ghost + pen drift on scroll (desktop only — jank-free phones)
    if (window.ScrollTrigger && !BK_TOUCH) {
      gsap.to('.bkw-hero__ghost', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.bkw-hero', start: 'top top', end: 'bottom top', scrub: 0.8 } });
      gsap.to('.bkw-hero__pen', { yPercent: 30, rotate: 44, ease: 'none', scrollTrigger: { trigger: '.bkw-hero', start: 'top top', end: 'bottom top', scrub: 0.6 } });
    }
  }

  /* ---------- living scenes hero: full-bleed cities with light + life ---------- */
  var BKLP_SCENES = [
    { key: 'hornbill', name: 'The Hornbill', slug: 'beaklet-hornbill', ink: '#2C45C4',
      cta: 'Explore The Hornbill',
      sub: 'Every journey begins with the one strange sight you can’t ignore.',
      grade: 'linear-gradient(180deg, rgba(255,224,150,0.10) 0%, rgba(0,0,0,0) 36%, rgba(20,32,12,0.32) 100%)',
      back: null,
      front: null,
      focus: { x: 0.80 } },
    { key: 'kyoto', name: 'Kyoto', slug: 'beaklet-kyoto', ink: '#E3B3C0',
      cta: 'Explore Kyoto',
      sub: 'In the pause between temple steps, paper screens, and turning leaves, small details begin to speak.',
      grade: 'linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0) 34%, rgba(40,24,30,0.34) 100%)',
      back: null,
      front: null,
      focus: { x: 0.55 } },
    { key: 'santorini', name: 'Santorini', slug: 'beaklet-santorini', ink: '#2A66C4',
      cta: 'Meet Santorini',
      sub: 'For the thought beginning to take shape.',
      grade: 'linear-gradient(180deg, rgba(0,0,0,0.04) 0%, rgba(0,0,0,0) 34%, rgba(8,20,52,0.34) 100%)',
      back: null,
      front: null,
      focus: { x: 0.74 } },
  ];
  // 9 Dec: the Elementor home hero widget prints its slides; matching keys keep their grade/focus from above
  if (window.BKLP_SCENES_EL) { BKLP_SCENES = window.BKLP_SCENES_EL.map(function (e) { var b = BKLP_SCENES.filter(function (s) { return s.key === e.key; })[0] || {}; return Object.assign({}, b, e); }); }

  function bkWaterGL(scene, wrap, band) {
    var img = wrap.querySelector('.bklp__art');
    var cv = document.createElement('canvas');
    cv.className = 'bklp__water';
    wrap.insertBefore(cv, img.nextSibling);
    var gl = cv.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) { cv.remove(); return; }
    var vs = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*0.5+0.5,0.5-p.y*0.5);gl_Position=vec4(p,0.,1.);}';
    var fs = 'precision mediump float;varying vec2 v;uniform sampler2D T;uniform float t;uniform vec4 b;' +
      'void main(){vec2 uv=v;' +
      'float fy=smoothstep(b.y,b.y+0.05,uv.y)*(1.0-smoothstep(b.z-0.05,b.z,uv.y));' +
      'float fx=1.0-smoothstep(b.w-0.06,b.w,uv.x);' +
      'float d=fy*fx;' +
      'uv.x+=(sin(uv.y*95.0+t*1.7)+0.6*sin(uv.y*43.0-t*1.1))*0.004*d;' +
      'uv.y+=sin(uv.x*70.0+t*0.9)*0.0022*d;' +
      'gl_FragColor=texture2D(T,uv);}';
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
    gl.useProgram(pr);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uT = gl.getUniformLocation(pr, 't');
    var uB = gl.getUniformLocation(pr, 'b');
    gl.uniform4f(uB, 0, band.y0, band.y1, band.x1);
    var tex = gl.createTexture();
    var ready = false;
    function loadTex() {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      ready = true;
    }
    if (img.complete && img.naturalWidth) loadTex();
    else img.addEventListener('load', loadTex);
    function size() {
      var r = wrap.getBoundingClientRect();
      var dpr = Math.min(1.5, window.devicePixelRatio || 1);
      cv.width = Math.max(2, Math.round(r.width * dpr));
      cv.height = Math.max(2, Math.round(r.height * dpr));
      gl.viewport(0, 0, cv.width, cv.height);
    }
    size();
    window.addEventListener('resize', size);
    function frame(t) {
      if (ready && scene.classList.contains('on')) {
        gl.uniform1f(uT, t / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function initLivingHero() {
    var stage = document.getElementById('bklp-stage');
    if (!stage) return;
    var hero = stage.closest('.bklp');
    var scenes = stage.querySelectorAll('.bklp__scene');
    var backCv = document.getElementById('bklp-fx');
    var frontCv = document.getElementById('bklp-fx2');
    var wipe = document.getElementById('bklp-wipe');
    var plate = document.getElementById('bklp-plate');
    var nameEl = document.getElementById('bklp-name');
    var subEl = document.getElementById('bklp-sub');
    var ctaEl = document.getElementById('bklp-cta');
    var chapters = document.getElementById('bklp-chapters');
    var cur = 0, timer = null, busy = false;
    var reduced = BK_REDUCED || !window.gsap;

    /* --- transparent header over the hero, solid after scroll --- */
    document.body.classList.add('bk-hashero');
    var onScroll = function () {
      document.body.classList.toggle('bk-scrolled', window.scrollY > 70);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    /* --- cover-fit each artwrap so % anchors track the IMAGE, not the crop --- */
    function fitCovers() {
      var W = stage.clientWidth, H = stage.clientHeight;
      scenes.forEach(function (sc, i) {
        var wrap = sc.querySelector('.bklp__artwrap');
        var img = wrap.querySelector('.bklp__art');
        var isVid = img.tagName === 'VIDEO';
        var iw = img.naturalWidth || img.videoWidth || 16, ih = img.naturalHeight || img.videoHeight || 9;
        // video scenes: barely any overscan (no Ken Burns zoom), rasters keep 12%
        var s = Math.max(W / iw, H / ih) * (isVid ? 1.04 : 1.12);
        var w = iw * s, h = ih * s;
        var left = (W - w) / 2;
        var focus = BKLP_SCENES[i] && BKLP_SCENES[i].focus;
        if (focus && w > W) left = Math.min(0, Math.max(W - w, W * 0.5 - focus.x * w));
        wrap.style.width = w + 'px';
        wrap.style.height = h + 'px';
        wrap.style.left = left + 'px';
        wrap.style.top = (H - h) / 2 + 'px';
      });
    }
    scenes.forEach(function (sc) {
      var img = sc.querySelector('.bklp__art');
      if (img.tagName === 'VIDEO') img.addEventListener('loadedmetadata', fitCovers);
      else if (!img.complete) img.addEventListener('load', fitCovers);
    });
    /* only the active scene's video plays; each visit replays its arc from 0 */
    var heroMuted = true;
    function syncVideos() {
      scenes.forEach(function (sc, i) {
        var v = sc.querySelector('video.bklp__art');
        if (!v) return;
        v.muted = heroMuted;
        if (i === cur) {
          if (v.paused && v.currentTime > 0.2) { try { v.currentTime = 0; } catch (e) {} }
          var p = v.play();
          if (p && p.catch) p.catch(function () {});
        } else v.pause();
      });
    }
    var muteBtn = document.getElementById('bklp-mute');
    if (muteBtn) {
      if (!stage.querySelector('video.bklp__art')) muteBtn.style.display = 'none';
      muteBtn.addEventListener('click', function () {
        heroMuted = !heroMuted;
        muteBtn.classList.toggle('is-on', !heroMuted);
        muteBtn.setAttribute('aria-pressed', String(!heroMuted));
        muteBtn.setAttribute('aria-label', heroMuted ? 'Hear the city' : 'Mute the city');
        syncVideos();
      });
    }
    fitCovers();
    window.addEventListener('resize', function () { fitCovers(); sizeCanvas(); seed(); });

    /* --- anchored light: glows live inside the artwrap at image coords --- */
    scenes.forEach(function (sc, i) {
      sc.querySelector('.bklp__grade').style.background = BKLP_SCENES[i].grade;
      var wrap = sc.querySelector('.bklp__artwrap');
      (BKLP_SCENES[i].glows || []).forEach(function (g) {
        var el = document.createElement('i');
        el.className = 'bklp__glow';
        el.style.left = g.x + '%';
        el.style.top = g.y + '%';
        el.style.width = g.w + '%';
        el.style.background = 'radial-gradient(circle, ' + g.c + ' 0%, rgba(0,0,0,0) 70%)';
        wrap.appendChild(el);
        if (reduced) return;
        if (g.mode === 'flicker') {
          gsap.to(el, { opacity: 0.55, duration: 0.09, repeat: -1, yoyo: true, ease: 'none' });
        } else {
          gsap.fromTo(el, { opacity: 0.55, scale: 0.92 }, { opacity: 1, scale: 1.06, duration: 2.6 + Math.random() * 1.6, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        }
      });
    });
    hero.style.setProperty('--bklp-ink', BKLP_SCENES[0].ink);

    /* --- per-scene living extras: taxi layer, moving road, breathing water --- */
    scenes.forEach(function (sc, i) {
      var cfg = BKLP_SCENES[i];
      var wrap = sc.querySelector('.bklp__artwrap');

      // video scenes carry their own light and motion — no ray or grade overlays
      if (sc.querySelector('video.bklp__art')) {
        var rays = sc.querySelector('.bklp__rays');
        if (rays) rays.style.display = 'none';
        var grade = sc.querySelector('.bklp__grade');
        if (grade) grade.style.display = 'none';
      }

      // moving road dashes (image-space SVG stretched over the art)
      if (cfg.road) {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 904 565');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('class', 'bklp__roadsvg');
        svg.innerHTML = cfg.road.map(function (r) {
          // asphalt cover hides the baked static markings under the moving dashes
          return '<path d="' + r.d + '" fill="none" stroke="#413f3c" stroke-opacity="0.8" stroke-linecap="round"' +
            ' stroke-width="' + (r.w * 2.1) + '" style="filter:blur(4px)"/>';
        }).join('') + cfg.road.map(function (r, k) {
          return '<path d="' + r.d + '" fill="none" stroke="#e9e5d8" stroke-opacity="0.8" stroke-linecap="round"' +
            ' stroke-width="' + r.w + '" stroke-dasharray="' + r.dash + '" class="bklp__dash bklp__dash--' + k + '"' +
            ' style="animation-duration:' + r.t + 's"/>';
        }).join('');
        wrap.appendChild(svg);
      }

      // taxi as its own breathing layer (duplicate of the art region)
      var taxiSrc = sc.dataset.taxi;
      if (taxiSrc && cfg.taxiBox) {
        var tx = document.createElement('img');
        tx.className = 'bklp__taxi';
        tx.src = taxiSrc;
        tx.alt = '';
        tx.style.left = cfg.taxiBox.x + '%';
        tx.style.top = cfg.taxiBox.y + '%';
        tx.style.width = cfg.taxiBox.w + '%';
        tx.style.height = cfg.taxiBox.h + '%';
        wrap.appendChild(tx);
        if (!reduced) {
          gsap.to(tx, { y: 2.5, rotation: 0.25, duration: 0.55, yoyo: true, repeat: -1, ease: 'sine.inOut' });
        }
      }

      // water: WebGL displacement of the real pixels
      if (cfg.water && !reduced) bkWaterGL(sc, wrap, cfg.water);
    });

    /* --- chapters --- */
    BKLP_SCENES.forEach(function (c, i) {
      var b = document.createElement('button');
      b.className = 'bklp__ch' + (i === 0 ? ' on' : '');
      b.type = 'button';
      b.innerHTML = '<i>0' + (i + 1) + '</i>' + c.name.toUpperCase() + '<span class="bklp__chbar"><span></span></span>';
      b.addEventListener('click', function () {
        restartAuto();
        go(i);
        if (typeof bkTick === 'function') { try { bkTick(); } catch (e) {} }
      });
      chapters.appendChild(b);
    });
    var chBtns = chapters.children;

    function applyMeta(i) {
      var c = BKLP_SCENES[i];
      if (nameEl) nameEl.textContent = c.name;
      if (subEl) subEl.textContent = c.sub;
      ctaEl.innerHTML = c.cta + ' →';
      plate.href = c.href || ('/product/' + c.slug + '/');
      plate.dataset.ink = c.ink;
      hero.style.setProperty('--bklp-ink', c.ink);
      for (var t = 0; t < chBtns.length; t++) chBtns[t].classList.toggle('on', t === i);
    }

    /* --- Ken Burns: slow drift of the oversized wrap --- */
    var kb = null;
    function kenBurns() {
      if (reduced) return;
      if (kb) kb.kill();
      var wrap = scenes[cur].querySelector('.bklp__artwrap');
      gsap.set(wrap, { xPercent: 0, yPercent: 0, scale: 1 });
      if (wrap.querySelector('video.bklp__art')) { kb = null; return; } // footage is alive already
      kb = gsap.fromTo(wrap,
        { xPercent: cur % 2 ? 1.8 : -1.8, yPercent: -0.8, scale: 1.02 },
        { xPercent: cur % 2 ? -1.8 : 1.8, yPercent: 0.8, scale: 1.06, duration: 22, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    }

    /* --- pointer / gyro parallax --- */
    var qx = null, qy = null;
    function bindParallax() {
      if (reduced) return;
      var img = scenes[cur].querySelector('.bklp__artwrap');
      qx = gsap.quickTo(img, 'x', { duration: 1.1, ease: 'power2.out' });
      qy = gsap.quickTo(img, 'y', { duration: 1.1, ease: 'power2.out' });
    }
    stage.addEventListener('pointermove', function (e) {
      if (!qx) return;
      var r = stage.getBoundingClientRect();
      qx(((e.clientX - r.left) / r.width - 0.5) * -30);
      qy(((e.clientY - r.top) / r.height - 0.5) * -18);
    });
    if (BK_TOUCH && window.DeviceOrientationEvent && !reduced) {
      window.addEventListener('deviceorientation', function (e) {
        if (!qx || e.gamma === null) return;
        qx(Math.max(-24, Math.min(24, e.gamma * -1.3)));
        qy(Math.max(-16, Math.min(16, (e.beta - 45) * -0.7)));
      });
    }

    /* --- particles: back (sharp, in-scene) + front (large, blurred, fast) --- */
    var bctx = backCv.getContext('2d'), fctx = frontCv.getContext('2d');
    var bParts = [], fParts = [], raf = null, visible = true, W = 0, H = 0;
    function sizeCanvas() {
      W = stage.clientWidth; H = stage.clientHeight;
      backCv.width = W; backCv.height = H;
      frontCv.width = W; frontCv.height = H;
    }
    sizeCanvas();

    function mk(cfg, isFront) {
      var arr = [];
      if (!cfg) return arr;
      var n = cfg.count || 20;
      for (var i = 0; i < n; i++) {
        var band = cfg.band;
        arr.push({
          x: band ? (band.x0 + Math.random() * (band.x1 - band.x0)) * W : Math.random() * W,
          y: band ? (band.y0 + Math.random() * (band.y1 - band.y0)) * H : Math.random() * H,
          r: cfg.min ? cfg.min + Math.random() * (cfg.max - cfg.min) : (cfg.kind === 'petals' ? 5 + Math.random() * 7 : cfg.kind === 'sparkle' ? 1 + Math.random() * 2.2 : 1 + Math.random() * 2.2),
          sp: (cfg.speed || 1) * (0.4 + Math.random() * 0.9),
          ph: Math.random() * 6.28,
          rot: Math.random() * 6.28,
        });
      }
      return arr;
    }
    function seed() {
      var c = BKLP_SCENES[cur];
      bParts = mk(c.back, false);
      fParts = mk(c.front, true);
    }
    function drawLayer(ctx, parts, cfg, tt, front) {
      ctx.clearRect(0, 0, W, H);
      if (!cfg) return;
      var kind = cfg.kind;
      parts.forEach(function (p) {
        if (kind === 'petals') {
          p.y += p.sp * (front ? 1.6 : 0.8);
          p.x += Math.sin(tt * 1.3 + p.ph) * (front ? 1.1 : 0.5);
          p.rot += front ? 0.02 : 0.012;
          if (p.y > H + 30) { p.y = -30; p.x = Math.random() * W; }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = 'rgba(248, 205, 216, ' + (front ? 0.75 : 0.5 + Math.sin(tt + p.ph) * 0.18) + ')';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.29);
          ctx.fill();
          ctx.restore();
        } else if (kind === 'sparkle') {
          // water glints: fixed-ish positions, twinkling hard
          var a = Math.max(0, Math.sin(tt * (1.6 + p.ph * 0.25) + p.ph * 7));
          ctx.fillStyle = 'rgba(255, 236, 190, ' + (a * a * 0.85) + ')';
          ctx.beginPath();
          ctx.arc(p.x + Math.sin(tt * 0.5 + p.ph) * 3, p.y, p.r, 0, 6.29);
          ctx.fill();
        } else if (kind === 'bokeh') {
          p.y -= p.sp * 0.3;
          p.x += Math.sin(tt * 0.6 + p.ph) * 0.3;
          if (p.y < -40) { p.y = H + 40; p.x = Math.random() * W; }
          ctx.fillStyle = 'rgba(255, 194, 96, ' + (0.08 + Math.abs(Math.sin(tt * 0.8 + p.ph)) * 0.14) + ')';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, 6.29);
          ctx.fill();
        } else {
          p.x += p.sp * (front ? 0.7 : 0.35);
          p.y += Math.sin(tt + p.ph) * 0.14;
          if (p.x > W + 20) { p.x = -20; p.y = Math.random() * H; }
          ctx.fillStyle = 'rgba(238, 210, 138, ' + (front ? 0.35 : 0.12 + Math.abs(Math.sin(tt * 1.5 + p.ph)) * 0.24) + ')';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, 6.29);
          ctx.fill();
        }
      });
    }
    function step(t) {
      raf = null;
      if (!visible) return;
      var c = BKLP_SCENES[cur];
      var tt = t / 1000;
      drawLayer(bctx, bParts, c.back, tt, false);
      drawLayer(fctx, fParts, c.front, tt, true);
      raf = requestAnimationFrame(step);
    }
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting && !document.hidden;
      if (visible && !raf && !reduced) raf = requestAnimationFrame(step);
      if (visible) syncVideos();
      else scenes.forEach(function (sc) { var v = sc.querySelector('video.bklp__art'); if (v) v.pause(); });
    }, { threshold: 0.05 }).observe(stage);
    document.addEventListener('visibilitychange', function () {
      visible = !document.hidden;
      if (visible && !raf && !reduced) raf = requestAnimationFrame(step);
    });

    /* --- switching: ink curtain --- */
    function go(i) {
      if (i === cur || busy) return;
      if (reduced) {
        scenes[cur].classList.remove('on');
        scenes[i].classList.add('on');
        cur = i;
        applyMeta(i);
        seed();
        syncVideos();
        return;
      }
      busy = true;
      var oldSc = scenes[cur], newSc = scenes[i];
      cur = i;
      applyMeta(i);
      fitCovers();
      seed();
      syncVideos();
      newSc.classList.add('on');
      gsap.set(newSc, { autoAlpha: 0, zIndex: 2 });
      gsap.set(oldSc, { zIndex: 1 });
      kenBurns();
      bindParallax();
      // liquid morph: the new city condenses out of a blur while the old one dissolves
      var tl = gsap.timeline({ onComplete: function () {
        oldSc.classList.remove('on');
        gsap.set([oldSc, newSc], { clearProps: 'transform,filter,opacity,visibility,zIndex' });
        busy = false;
      } });
      // ponytail: headline is constant ("Make the world write again."), no per-city swap
      tl.fromTo(newSc, { autoAlpha: 0, scale: 1.07, filter: 'blur(26px) saturate(1.3)' },
          { autoAlpha: 1, scale: 1, filter: 'blur(0px) saturate(1)', duration: 1.2, ease: 'power3.out' }, 0)
        .to(oldSc, { autoAlpha: 0, scale: 0.96, filter: 'blur(16px)', duration: 0.85, ease: 'power2.inOut' }, 0)
        .to(plate, { autoAlpha: 0, y: 10, duration: 0.25, ease: 'power2.in' }, 0)
        .to(plate, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out' }, 0.6);
    }

    function restartAuto() {
      clearInterval(timer);
      timer = setInterval(function () { go((cur + 1) % BKLP_SCENES.length); }, 7500); // ponytail: clips are 8s; leave before the loop point
    }
    var sx = null;
    stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      sx = null;
      if (Math.abs(dx) > 45) {
        restartAuto();
        go((cur + (dx < 0 ? 1 : BKLP_SCENES.length - 1)) % BKLP_SCENES.length);
      }
    }, { passive: true });

    bkStrokeJump = function (key) {
      var idx = -1;
      BKLP_SCENES.forEach(function (c, j) { if (c.key === key) idx = j; });
      if (idx >= 0) { restartAuto(); go(idx); }
    };

    /* --- entrance --- */
    applyMeta(0);
    syncVideos();
    if (!reduced) {
      var intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
      intro.fromTo(stage, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2 }, 0)
        .fromTo(scenes[0].querySelector('.bklp__artwrap'), { scale: 1.08 }, { scale: scenes[0].querySelector('video.bklp__art') ? 1 : 1.02, duration: 2.2, ease: 'power2.out' }, 0)
        .fromTo('.bklp__l1 .bklp__word', { yPercent: 115 }, { yPercent: 0, duration: 1 }, 0.5)
        .fromTo([plate, chapters], { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.12 }, 1.3);
      kenBurns();
      bindParallax();
      seed();
      if (!raf) raf = requestAnimationFrame(step);
    }
    restartAuto();
  }


  /* ---------- hero entrance + parallax (homepage only) ---------- */
  function initHero() {
    initWrittenHero();
  }

  /* ---------- world map route draw-in ---------- */
  function initMap() {
    if (!window.gsap || !window.ScrollTrigger) return;
    var route = document.getElementById('bkh-route');
    if (!route) return;
    var len = route.getTotalLength();
    gsap.set(route, { strokeDasharray: len, strokeDashoffset: len });
    gsap.to(route, {
      strokeDashoffset: 0,
      duration: 1.6,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.bkh-map', start: 'top 75%' },
    });
    gsap.utils.toArray('.bkh-map__pin').forEach(function (pin, i) {
      gsap.fromTo(
        pin,
        { autoAlpha: 0, scale: 0.6 },
        { autoAlpha: 1, scale: 1, duration: 0.5, delay: 0.3 + i * 0.25, scrollTrigger: { trigger: '.bkh-map', start: 'top 75%' } }
      );
    });
  }

  /* ---------- variation select → pills ---------- */
  function initVariantPills() {
    document.querySelectorAll('form.variations_form .variations select').forEach(function (select) {
      if (select.dataset.bkPills) return;
      select.dataset.bkPills = '1';
      var wrap = document.createElement('div');
      wrap.className = 'bk-variant-pills';
      Array.prototype.forEach.call(select.options, function (opt) {
        if (!opt.value) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'bk-variant-pill';
        b.textContent = opt.textContent;
        b.dataset.value = opt.value;
        b.addEventListener('click', function () {
          select.value = opt.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          wrap.querySelectorAll('.bk-variant-pill').forEach(function (p) { p.classList.remove('on'); });
          b.classList.add('on');
        });
        wrap.appendChild(b);
      });
      select.parentNode.appendChild(wrap);
      // preselect first
      var first = wrap.querySelector('.bk-variant-pill');
      if (first && !select.value) first.click();
      else if (select.value) {
        var cur = wrap.querySelector('[data-value="' + select.value + '"]');
        if (cur) cur.classList.add('on');
      }
    });
  }

  /* ---------- ink playground ---------- */
  function initInk() {
    // wire EVERY ink canvas on the page (PDP section, shop hero, homepage)
    document.querySelectorAll('.bk-ink__canvas').forEach(setupInkCanvas);
  }

  function setupInkCanvas(canvas) {
    if (canvas.dataset.bkInk) return;
    canvas.dataset.bkInk = '1';
    // swatch scope: nearest .bk-ink wrapper if present, else no local swatches
    var box = canvas.closest('.bk-ink');
    var paper = canvas.closest('.bk-ink__paper') || canvas.parentElement;
    var placeholder = paper ? paper.querySelector('.bk-ink__placeholder') : null;
    var ctx = canvas.getContext('2d');
    var ink = box ? box.querySelector('.bk-swatch.on') : null;
    var color = ink ? ink.dataset.ink : '#1F7A72';
    if (ink) window.bkInkColor = color;
    var drawing = false, last = null, wrote = false;

    function resize() {
      var r = canvas.getBoundingClientRect();
      var dpr = window.devicePixelRatio || 1;
      var snap = ctx.getImageData ? canvas.toDataURL() : null;
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (snap && wrote) {
        var im = new Image();
        im.onload = function () { ctx.drawImage(im, 0, 0, r.width, r.height); };
        im.src = snap;
      }
    }
    resize();
    canvas._bkResize = resize;
    window.addEventListener('resize', resize);

    function pos(e) {
      var r = canvas.getBoundingClientRect();
      var t = e.touches ? e.touches[0] : e;
      return { x: t.clientX - r.left, y: t.clientY - r.top };
    }
    function start(e) {
      drawing = true;
      last = pos(e);
      if (!wrote) {
        wrote = true;
        canvas.dataset.bkWrote = '1';
        if (placeholder) placeholder.style.opacity = '0';
      }
      scratchStart();
      e.preventDefault();
    }
    function move(e) {
      if (!drawing) return;
      var p = pos(e);
      var dist = Math.hypot(p.x - last.x, p.y - last.y);
      // ink-like variable width: faster stroke = thinner line
      var w = Math.max(1.2, 4.2 - dist * 0.12);
      ctx.strokeStyle = window.bkInkColor || color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      var mx = (last.x + p.x) / 2, my = (last.y + p.y) / 2;
      ctx.quadraticCurveTo(last.x, last.y, mx, my);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      scratchMove(dist);
      last = p;
      e.preventDefault();
    }
    function end() { drawing = false; scratchEnd(); }

    // (pen-scratch speaker removed: sound belongs only with the culture artwork)

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);

    if (box) {
      box.querySelectorAll('.bk-swatch').forEach(function (s) {
        s.addEventListener('click', function () {
          box.querySelectorAll('.bk-swatch').forEach(function (x) { x.classList.remove('on'); });
          s.classList.add('on');
          color = s.dataset.ink;
          // typing read a global nobody set on product pages, so it stayed amber
          window.bkInkColor = color;
          // 4 Nov (client item 10): letters already on the page keep their ink; only what comes next takes the new colour
        });
      });
      var clear = box.querySelector('.bk-ink__clear');
      if (clear) {
        clear.addEventListener('click', function () {
          var r = canvas.getBoundingClientRect();
          ctx.clearRect(0, 0, r.width, r.height);
          wrote = false;
          canvas.dataset.bkWrote = '';
          canvas.dispatchEvent(new Event('bk:inked'));
          if (placeholder) placeholder.style.opacity = '';
        });
      }
    }
  }

  /* ---------- hotspots (tap support for touch) ---------- */
  function initSpots() {
    document.querySelectorAll('.bk-spot').forEach(function (spot) {
      spot.querySelector('.bk-spot__dot').addEventListener('click', function (e) {
        document.querySelectorAll('.bk-spot.tapped').forEach(function (s) {
          if (s !== spot) s.classList.remove('tapped');
        });
        spot.classList.toggle('tapped');
        e.stopPropagation();
      });
    });
    document.addEventListener('click', function () {
      document.querySelectorAll('.bk-spot.tapped').forEach(function (s) { s.classList.remove('tapped'); });
    });
  }

  /* ---------- hand-coded PDP controls ---------- */
  function initPdp() {
    // gallery thumb switching
    var main = document.getElementById('bkp-main-img');
    if (main) {
      document.querySelectorAll('.bkp-thumb').forEach(function (t) {
        t.addEventListener('click', function () {
          document.querySelectorAll('.bkp-thumb').forEach(function (x) { x.classList.remove('on'); });
          t.classList.add('on');
          // ink-blot swap: image floods back in through a drop
          var swap = function () {
            main.src = t.dataset.full;
            main.dataset.zoom = t.dataset.zoom || '';
            main.onload = function () {
              if (window.gsap) {
                gsap.fromTo(main, { clipPath: 'circle(0% at 50% 55%)' }, { clipPath: 'circle(75% at 50% 50%)', duration: 0.7, ease: 'power2.out' });
              } else {
                main.style.opacity = '1';
              }
            };
          };
          if (window.gsap) {
            gsap.to(main, { clipPath: 'circle(0% at 50% 55%)', duration: 0.28, ease: 'power2.in', onComplete: swap });
          } else {
            main.style.opacity = '0';
            setTimeout(swap, 160);
          }
        });
      });
    }
    // variant pills → hidden inputs
    var form = document.querySelector('form.bkp-cart');
    if (form) {
      var vid = form.querySelector('input[name="variation_id"]');
      var attr = form.querySelector('input[name="attribute_pa_variant"]');
      form.querySelectorAll('.bkp-pill').forEach(function (p) {
        p.addEventListener('click', function () {
          form.querySelectorAll('.bkp-pill').forEach(function (x) { x.classList.remove('on'); });
          p.classList.add('on');
          vid.value = p.dataset.vid;
          attr.value = p.dataset.slug;
        });
      });
      // qty stepper
      var qty = form.querySelector('.bkp-qty input');
      form.querySelectorAll('.bkp-qty button').forEach(function (b) {
        b.addEventListener('click', function () {
          qty.value = Math.max(1, (parseInt(qty.value, 10) || 1) + parseInt(b.dataset.d, 10));
        });
      });
      // nib grade toggle (visual)
      form.querySelectorAll('.bkp-nib__opts button').forEach(function (b) {
        b.addEventListener('click', function () {
          form.querySelectorAll('.bkp-nib__opts button').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
        });
      });
    }
  }

  /* ---------- shop hero: ink-blot slideshow + autoplay + ink sync ---------- */
  function initShopHero() {
    var hero = document.querySelector('.bks-hero');
    if (!hero) return;
    var themes = JSON.parse(hero.dataset.themes || '[]');
    if (!themes.length) return;

    var art = hero.querySelector('.bks-hero__art');
    var slides = hero.querySelectorAll('.bks-hero__slide');
    var pens = hero.querySelectorAll('.bks-pen');
    var scriptWord = document.getElementById('bks-script-word');
    var cityEl = document.getElementById('bks-city');
    var current = 0;
    var animating = false;
    var timer = null;
    var AUTOPLAY_MS = 6000;
    var hasGsap = !!window.gsap;

    function slideFor(key) {
      return Array.prototype.find.call(slides, function (s) { return s.dataset.theme === key; });
    }

    function kenBurns(slide) {
      if (!hasGsap) return;
      gsap.killTweensOf(slide, 'scale,xPercent');
      var dir = Math.random() > 0.5 ? 1 : -1;
      gsap.fromTo(slide, { scale: 1.02, xPercent: 0 }, { scale: 1.1, xPercent: dir * 2.2, duration: 9, ease: 'none' });
    }

    /**
     * Ink-blot wipe: incoming slide floods in through an expanding
     * circular mask that starts from the chosen pen pill (or panel edge
     * on autoplay), like an ink drop spreading on paper.
     */
    function apply(idx, originEl) {
      if (animating || idx === current && originEl !== undefined) { /* allow first run */ }
      var t = themes[idx];
      var incoming = slideFor(t.key);
      var outgoing = slideFor(themes[current].key);
      var first = originEl === null && idx === current;

      pens.forEach(function (p) {
        p.classList.toggle('on', p.dataset.theme === t.key);
      });
      if (cityEl) cityEl.textContent = t.city;
      window.bkInkColor = t.ink;

      // "story" — handwritten wipe reveal in the new ink color
      if (scriptWord) {
        scriptWord.style.color = t.ink;
        if (hasGsap) {
          gsap.fromTo(
            scriptWord,
            { clipPath: 'inset(0 100% -20% 0)', y: 4, rotate: -2 },
            { clipPath: 'inset(0 -10% -20% 0)', y: 0, rotate: 0, duration: 0.9, ease: 'power2.out' }
          );
        }
      }

      if (!incoming || incoming === outgoing && !first) { current = idx; return; }

      if (!hasGsap) {
        slides.forEach(function (s) { s.classList.toggle('on', s === incoming); });
        current = idx;
        return;
      }

      // ink-drop origin (viewport coords of pill → % within art box)
      var ox = 82, oy = 78;
      if (originEl && art) {
        var ar = art.getBoundingClientRect();
        var pr = originEl.getBoundingClientRect();
        ox = ((pr.left + pr.width / 2 - ar.left) / ar.width) * 100;
        oy = ((pr.top + pr.height / 2 - ar.top) / ar.height) * 100;
        ox = Math.max(0, Math.min(110, ox));
        oy = Math.max(0, Math.min(110, oy));
      }

      animating = true;
      current = idx;
      incoming.classList.add('on');
      incoming.style.zIndex = 3;
      if (outgoing && outgoing !== incoming) outgoing.style.zIndex = 1;

      gsap.fromTo(
        incoming,
        { clipPath: 'circle(0% at ' + ox + '% ' + oy + '%)' },
        {
          clipPath: 'circle(145% at ' + ox + '% ' + oy + '%)',
          duration: 1.25,
          ease: 'power2.inOut',
          onComplete: function () {
            incoming.style.clipPath = 'none';
            incoming.style.zIndex = '';
            slides.forEach(function (s) {
              if (s !== incoming) { s.classList.remove('on'); s.style.zIndex = ''; }
            });
            animating = false;
          },
        }
      );
      kenBurns(incoming);
    }

    function next() { apply((current + 1) % themes.length); }
    function play() { stop(); timer = setInterval(next, AUTOPLAY_MS); }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    pens.forEach(function (p, i) {
      p.addEventListener('click', function () {
        if (animating) return;
        var idx = themes.findIndex(function (t) { return t.key === p.dataset.theme; });
        if (idx === current) return;
        apply(idx === -1 ? i : idx, p);
        stop();
        setTimeout(play, 15000);
      });
    });

    var canvas = hero.querySelector('.bk-ink__canvas');
    if (canvas) {
      ['mousedown', 'touchstart'].forEach(function (ev) {
        canvas.addEventListener(ev, stop, { passive: true });
      });
      ['mouseup', 'touchend'].forEach(function (ev) {
        canvas.addEventListener(ev, function () { setTimeout(play, 15000); }, { passive: true });
      });
    }

    // first paint: no wipe, just set state + ken burns
    pens.forEach(function (p) { p.classList.toggle('on', p.dataset.theme === themes[0].key); });
    if (cityEl) cityEl.textContent = themes[0].city;
    if (scriptWord) scriptWord.style.color = themes[0].ink;
    window.bkInkColor = themes[0].ink;
    kenBurns(slideFor(themes[0].key));
    play();
  }

  /* ---------- ink trail cursor (hero illustration) ---------- */
  function initInkTrail() {
    if (BK_TOUCH || BK_REDUCED) return; // pointer trail is a mouse-only affordance
    var art = document.querySelector('.bks-hero__art');
    if (!art) return;
    var cv = document.createElement('canvas');
    cv.className = 'bk-trail';
    art.appendChild(cv);
    var ctx = cv.getContext('2d');
    var pts = [];
    var raf = null;

    function size() {
      var r = art.getBoundingClientRect();
      cv.width = r.width;
      cv.height = r.height;
    }
    size();
    window.addEventListener('resize', size);

    art.addEventListener('mousemove', function (e) {
      var r = art.getBoundingClientRect();
      pts.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() });
      if (pts.length > 60) pts.shift();
      if (!raf) raf = requestAnimationFrame(draw);
    });

    function draw() {
      raf = null;
      var now = performance.now();
      pts = pts.filter(function (p) { return now - p.t < 900; });
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length > 1) {
        for (var i = 1; i < pts.length; i++) {
          var a = pts[i - 1], b = pts[i];
          var age = (now - b.t) / 900;
          ctx.strokeStyle = window.bkInkColor || '#2C45C4';
          ctx.globalAlpha = (1 - age) * 0.55;
          ctx.lineWidth = Math.max(0.8, 3.4 * (1 - age));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(draw);
      }
    }
  }

  /* ---------- sketch-in reveal for shop grid card art ---------- */
  function initSketchIn() {
    if (!window.gsap || !window.ScrollTrigger || BK_REDUCED) return;
    document.querySelectorAll('.bks-card__art').forEach(function (el, i) {
      gsap.fromTo(
        el,
        { clipPath: 'polygon(0 0, 18% 0, 4% 100%, 0 100%)', filter: 'grayscale(.9) contrast(.85) sepia(.25)' },
        {
          clipPath: 'polygon(0 0, 118% 0, 104% 100%, 0 100%)',
          filter: 'grayscale(0) contrast(1) sepia(0)',
          duration: 1.1,
          ease: 'power2.out',
          delay: (i % 3) * 0.12,
          scrollTrigger: { trigger: el, start: 'top 88%' },
          onComplete: function () { el.style.clipPath = 'none'; },
        }
      );
    });
  }

  /* ---------- pen-scratch sound (off by default, per-canvas toggle) ---------- */
  var bkAudio = { ctx: null, gain: null, on: false };
  function scratchStart() {
    if (!bkAudio.on) return;
    if (!bkAudio.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      bkAudio.ctx = new AC();
      bkAudio.gain = bkAudio.ctx.createGain();
      bkAudio.gain.gain.value = 0;
      bkAudio.gain.connect(bkAudio.ctx.destination);
      // 4 Nov (client item 22): a recorded nib on paper, looped, instead of filtered noise
      fetch(bkPenBase() + 'audio/pen-write.mp3').then(function (r) { return r.arrayBuffer(); })
        .then(function (ab) { return bkAudio.ctx.decodeAudioData(ab); })
        .then(function (buf) {
          var src = bkAudio.ctx.createBufferSource();
          src.buffer = buf; src.loop = true; src.loopStart = 0.3; src.loopEnd = buf.duration - 0.3;
          src.connect(bkAudio.gain); src.start();
          bkAudio.src = src;
        }).catch(function () {});
    }
    if (bkAudio.ctx.state === 'suspended') bkAudio.ctx.resume();
  }
  function scratchMove(speed) {
    if (!bkAudio.on || !bkAudio.gain) return;
    var v = Math.min(0.85, 0.22 + speed * 0.02);
    bkAudio.gain.gain.setTargetAtTime(v, bkAudio.ctx.currentTime, 0.04);
    // a faster hand scratches a little higher and quicker
    if (bkAudio.src) bkAudio.src.playbackRate.setTargetAtTime(0.92 + Math.min(speed, 24) * 0.012, bkAudio.ctx.currentTime, 0.08);
  }
  function scratchEnd() {
    if (bkAudio.gain) bkAudio.gain.gain.setTargetAtTime(0, bkAudio.ctx.currentTime, 0.05);
  }


  /* ---------- 4 Nov 2026: client modification list 3 ---------- */
  // 16: a back link on every inner page, so nobody reaches for the browser button
  function initBackLink() {
    if (document.body.classList.contains('home') || document.body.classList.contains('woocommerce-checkout') || document.querySelector('.bk-back')) return; // checkout has its own Back to cart link
    var main = document.querySelector('main, #content, .site-content');
    if (!main) return;
    var a = document.createElement('a');
    a.className = 'bk-back';
    a.href = /\/product\//.test(location.pathname) ? '/shop/' : '/';
    a.innerHTML = '<span aria-hidden="true">&larr;</span> Back';
    var ref = document.referrer, here = location.href.replace(/#.*$/, '');
    var same = !!ref && ref.indexOf(location.origin) === 0 && ref.replace(/#.*$/, '') !== here;
    a.addEventListener('click', function (e) { if (same && history.length > 1) { e.preventDefault(); history.back(); } });
    main.insertBefore(a, main.firstChild);
  }

  // 9: the shop sort was a bare <select>; same choices, a styled menu, the select keeps the state
  function initSortMenu() {
    var wrap = document.querySelector('.bks-sortwrap'), sel = wrap && wrap.querySelector('.bks-sort');
    if (!sel) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'bks-sortbtn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    var menu = document.createElement('ul');
    menu.className = 'bks-sortmenu'; menu.setAttribute('role', 'listbox'); menu.hidden = true;
    function label() { btn.innerHTML = '<span>Sort</span><b>' + sel.options[sel.selectedIndex].text + '</b>'; }
    function mark() { [].forEach.call(menu.children, function (li) { li.setAttribute('aria-selected', li.dataset.v === sel.value ? 'true' : 'false'); }); }
    function onDoc(e) { if (!wrap.contains(e.target)) close(); }
    function open() { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); wrap.classList.add('open'); document.addEventListener('click', onDoc); }
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); wrap.classList.remove('open'); document.removeEventListener('click', onDoc); mark(); }
    [].forEach.call(sel.options, function (o) {
      var li = document.createElement('li');
      li.setAttribute('role', 'option'); li.dataset.v = o.value; li.textContent = o.text;
      li.addEventListener('click', function () { sel.value = o.value; sel.dispatchEvent(new Event('change')); label(); close(); });
      menu.appendChild(li);
    });
    btn.addEventListener('click', function () { if (menu.hidden) open(); else close(); });
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    label(); mark();
    wrap.appendChild(btn); wrap.appendChild(menu); wrap.classList.add('bks-sortwrap--menu');
  }

  // 17: the checkout block renders its own empty state (React) with the Woo default button text
  function initEmptyCheckout() {
    var root = document.querySelector('.wp-block-woocommerce-checkout, .wp-block-woocommerce-cart');
    if (!root || !window.MutationObserver) return;
    var fix = function () {
      root.querySelectorAll('a.wp-block-button__link, a.wc-block-components-button').forEach(function (a) {
        if (/browse store/i.test(a.textContent)) { a.textContent = 'Continue exploring'; a.setAttribute('href', '/shop/'); }
      });
    };
    new MutationObserver(fix).observe(root, { childList: true, subtree: true });
    fix();
  }

  // 20: "Ask about nibs" opens a helper that sets the nib, instead of sending people to the contact form
  function initNibHelp() {
    var ask = document.querySelector('.bkp-nib__ask'), panel = document.getElementById('bkp-nibhelp');
    if (!ask || !panel) return;
    var ans = panel.querySelector('.bkp-nibhelp__a');
    ask.addEventListener('click', function () {
      var open = panel.hidden;
      panel.hidden = !open;
      ask.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && window.gsap && !BK_REDUCED) gsap.fromTo(panel, { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: 0.3 });
    });
    panel.querySelectorAll('.bkp-nibhelp__opts button').forEach(function (b) {
      b.addEventListener('click', function () {
        var nib = b.dataset.nib, target = document.querySelector('.bkp-nib__opts button[data-nib="' + nib + '"]');
        if (target) target.click();
        panel.querySelectorAll('.bkp-nibhelp__opts button').forEach(function (x) { x.classList.toggle('on', x === b); });
        ans.textContent = 'Set to ' + (nib === 'EF' ? 'Extra fine' : 'Fine') + '. You can change it above at any time.';
        ans.hidden = false;
      });
    });
  }

  // 8/18: pre-order pens take an email instead of an order
  function initNotify() {
    var f = document.querySelector('.bkp-notify__form');
    if (!f) return;
    var box = f.parentElement, ok = box.querySelector('.bkp-notify__ok'), err = box.querySelector('.bkp-notify__err');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = f.querySelector('button');
      btn.disabled = true; btn.textContent = 'One moment…'; err.hidden = true;
      fetch(f.action, { method: 'POST', body: new FormData(f), credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.success) throw new Error('notify');
          f.hidden = true; ok.hidden = false;
        })
        .catch(function () { btn.disabled = false; btn.textContent = 'Notify me'; err.hidden = false; });
    });
  }

  // 5b: the world map answers back: hover or tap a city and its pen rises with a line and a way in
  function initWorldCards() {
    var world = document.getElementById('bkh-world');
    if (!world) return;
    var cards = world.querySelectorAll('.bkw-card'), pins = world.querySelectorAll('.bkw-city');
    var touch = window.matchMedia('(hover: none)').matches, cur = null;
    function show(k) {
      cur = k;
      cards.forEach(function (c) { c.classList.toggle('on', c.dataset.city === k); });
      pins.forEach(function (p) { p.classList.toggle('on', p.dataset.city === k); });
    }
    pins.forEach(function (p) {
      var k = p.dataset.city;
      p.addEventListener('mouseenter', function () { if (!touch) show(k); });
      p.addEventListener('focus', function () { show(k); });
      p.addEventListener('click', function (e) { if (touch && cur !== k) { e.preventDefault(); show(k); } });
    });
    world.addEventListener('mouseleave', function () { if (!touch) show(null); });
    document.addEventListener('click', function (e) { if (touch && !world.contains(e.target)) show(null); });
    // the arcs draw in from Mumbai when the map scrolls into view
    if (!('IntersectionObserver' in window) || BK_REDUCED) { world.classList.add('is-in'); return; }
    new IntersectionObserver(function (en, io) {
      if (en[0].isIntersecting) { world.classList.add('is-in'); io.disconnect(); }
    }, { threshold: 0.35 }).observe(world);
  }

  /* ---------- ink scroll-progress line (the pen writes your journey) ---------- */
  function initInkProgress() {
    var bar = document.createElement('div');
    bar.className = 'bk-progress';
    var nib = document.createElement('span');
    nib.className = 'bk-progress__nib';
    bar.appendChild(nib);
    document.body.appendChild(bar);
    var main = document.querySelector('main[style*="--bk-page-ink"]');
    var ink = main ? getComputedStyle(main).getPropertyValue('--bk-page-ink').trim() : '#2C45C4';
    bar.style.color = ink || '#2C45C4';
    function upd() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? window.scrollY / max : 0;
      bar.style.setProperty('--p', (p * 100).toFixed(2) + '%'); // nib offset
      bar.style.setProperty('--s', p.toFixed(4));                // fill scale
    }
    window.addEventListener('scroll', upd, { passive: true });
    upd();
  }

  /* ---------- product image zoom on hover (inner magnifier) ---------- */
  function bkInitProductZoom() {
    var stage = document.querySelector('.bkp-hero__stage');
    var img = document.getElementById('bkp-main-img');
    if (!stage || !img || BK_TOUCH) return;
    var ZOOM = 2.1;
    var active = false;
    function enter() {
      if (active) return;
      active = true;
      var z = img.dataset.zoom;
      if (z && img.dataset.zoomed !== z) {
        // show a wait cursor until the original is in, then zoom; never magnify the small copy
        stage.classList.add('bkp-zoom-wait');
        var hi = new Image();
        hi.onload = hi.onerror = function () {
          if (hi.naturalWidth) img.src = z;
          img.dataset.zoomed = z;
          stage.classList.remove('bkp-zoom-wait');
          if (active) { active = false; enter(); }
        };
        hi.src = z;
        return;
      }
      stage.classList.add('bkp-zoomed');
      if (window.gsap) { gsap.killTweensOf(img); gsap.to(img, { scale: ZOOM, duration: 0.25, ease: 'power2.out' }); }
      else { img.style.transform = 'scale(' + ZOOM + ')'; }
    }
    function leave() {
      active = false;
      stage.classList.remove('bkp-zoomed');
      if (window.gsap) { gsap.to(img, { scale: 1, transformOrigin: '50% 50%', duration: 0.3, ease: 'power2.out' }); }
      else { img.style.transformOrigin = '50% 50%'; img.style.transform = 'scale(1)'; }
    }
    stage.addEventListener('mouseenter', enter);
    stage.addEventListener('mouseleave', leave);
    // warm the cache so the first hover is instant
    window.addEventListener('load', function () { setTimeout(function () { if (img.dataset.zoom) (new Image()).src = img.dataset.zoom; }, 1200); });
    stage.addEventListener('mousemove', function (e) {
      if (!active) return;
      var r = stage.getBoundingClientRect();
      var x = ((e.clientX - r.left) / r.width) * 100;
      var y = ((e.clientY - r.top) / r.height) * 100;
      var ox = Math.max(0, Math.min(100, x)) + '% ' + Math.max(0, Math.min(100, y)) + '%';
      if (window.gsap) gsap.set(img, { transformOrigin: ox }); else img.style.transformOrigin = ox;
    });
    // the little zoom badge also toggles a persistent zoom for touch-y trackpads
    var badge = stage.querySelector('.bkp-hero__zoom');
    if (badge) badge.addEventListener('click', function (e) { e.preventDefault(); active ? leave() : enter(); });
  }

  /* ---------- Buy it now: add then straight to checkout ---------- */
  function initBuyNow() {
    var btn = document.querySelector('.bkp-buynow');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var form = document.querySelector('form.bkp-cart');
      var varId = form && form.querySelector('[name="variation_id"]');
      if (varId && varId.value) {
        // variable product: submit natively to keep variation, then WooCommerce redirects
        if (form) { form.action = '/checkout/'; form.submit(); return; }
      }
      btn.disabled = true; btn.textContent = 'One moment…';
      var fd = new FormData();
      fd.append('product_id', btn.dataset.pid);
      var qty = form && form.querySelector('[name="quantity"]');
      fd.append('quantity', qty ? qty.value : 1);
      (function(){var nb=document.getElementById('bk-nib'); if(nb&&nb.value) fd.append('bk_nib', nb.value);})();
      (function(){var gw=document.getElementById('bk-gift-wrap'); if(gw&&gw.checked) fd.append('bk_gift_wrap', '1'); var gn=document.getElementById('bk-gift-note'); if(gn&&gn.value.trim()) fd.append('bk_gift_note', gn.value.trim());})();
      fetch('/?wc-ajax=add_to_cart', { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(function () { window.location.href = '/checkout/'; })
        .catch(function () { window.location.href = '/checkout/'; });
    });
  }

  /* ---------- compare tray (localStorage, up to 3) ---------- */
  function bkCmpGet() { try { return JSON.parse(localStorage.getItem('bkCmp') || '[]'); } catch (e) { return []; } }
  function bkCmpSet(l) { try { localStorage.setItem('bkCmp', JSON.stringify(l.slice(0, 3))); } catch (e) {} document.dispatchEvent(new CustomEvent('bk:cmp')); }
  function bkCmpHas(slug) { return bkCmpGet().indexOf(slug) !== -1; }
  function bkCmpToggle(slug) {
    var l = bkCmpGet(), i = l.indexOf(slug);
    if (i === -1) { if (l.length >= 3) { bkToast('You can compare up to three Beaklets', slug, 'plain'); return false; } l.push(slug); }
    else l.splice(i, 1);
    bkCmpSet(l);
    return i === -1;
  }
  var BK_CMP_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11M4 7l3-3M4 7l3 3"/><path d="M20 17H9M20 17l-3-3M20 17l-3 3"/></svg>';

  function bkOpenCompare() {
    var slugs = bkCmpGet();
    if (!slugs.length) { bkToast('Add Beaklets to compare first', slugs[0], 'plain'); return; }
    // availability, nib and weight rows removed: hardcoded claims, not from product records
    var rows = [
      ['Edition', function (p) { return p.city; }],
      ['Price', bkPriceHtml],
    ];
    var items = slugs.map(function (sl) { var p = null; BK_PRODUCTS.forEach(function (x) { if (x.slug === sl) p = x; }); return p; }).filter(Boolean);
    var old = document.querySelector('.bkcmp'); if (old) old.remove();
    var ov = document.createElement('div');
    ov.className = 'bkcmp';
    ov.innerHTML = '<div class="bkcmp__panel"><button class="bkcmp__close" aria-label="Close">&times;</button>' +
      '<h3>Compare Beaklets</h3><div class="bkcmp__grid" style="grid-template-columns:120px repeat(' + items.length + ',1fr)">' +
      '<div class="bkcmp__cell bkcmp__cell--h"></div>' +
      items.map(function (p) { return '<div class="bkcmp__cell bkcmp__head"><a href="/product/' + p.slug + '/" style="background-image:url(\'' + (p.img ? BK_UPLOADS + p.img : p.cover) + '\')"></a><strong>' + p.name + '</strong><button class="bkcmp__rm" data-slug="' + p.slug + '">Remove</button></div>'; }).join('') +
      rows.map(function (r) {
        return '<div class="bkcmp__cell bkcmp__cell--h">' + r[0] + '</div>' + items.map(function (p) { return '<div class="bkcmp__cell">' + r[1](p) + '</div>'; }).join('');
      }).join('') +
      '</div></div>';
    document.body.appendChild(ov);
    document.body.classList.add('bkcmp-open');
    var close = function () { document.body.classList.remove('bkcmp-open'); ov.remove(); };
    ov.querySelector('.bkcmp__close').addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.querySelectorAll('.bkcmp__rm').forEach(function (b) { b.addEventListener('click', function () { bkCmpToggle(b.dataset.slug); close(); if (bkCmpGet().length) bkOpenCompare(); }); });
  }

  function bkRenderCmpBar() {
    var n = bkCmpGet().length;
    var bar = document.querySelector('.bkcmp-bar');
    if (!n) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'bkcmp-bar';
      document.body.appendChild(bar);
      bar.addEventListener('click', function (e) {
        if (e.target.closest('.bkcmp-bar__view')) bkOpenCompare();
        else if (e.target.closest('.bkcmp-bar__clear')) bkCmpSet([]);
      });
    }
    bar.innerHTML = '<span>' + n + ' Beaklet' + (n > 1 ? 's' : '') + ' to compare</span>' +
      '<button class="bkcmp-bar__view">Compare</button><button class="bkcmp-bar__clear" aria-label="Clear">&times;</button>';
  }

  /* ---------- PDP hero entrance: char stagger + product blot-in + living pen ---------- */
  function initPdpEntrance() {
    var title = document.querySelector('.bkp-title');
    if (!title) return;
    if (BK_REDUCED || !window.gsap) {
      // resting state: photo shown, blueprint hidden, no motion
      var rw = document.getElementById('bkp-wire');
      if (rw) rw.style.display = 'none';
      return;
    }
    // split into chars (anime.js-style typographic entrance)
    title.innerHTML = title.textContent.split(' ').map(function (w) {
      return '<span class="bkp-w">' + w.split('').map(function (c) {
        return '<span class="bkp-c">' + c + '</span>';
      }).join('') + '</span>';
    }).join(' ');

    // price count-up (₹0.00 → real)
    var priceEl = document.querySelector('.bkp-price:not(.bkp-price--pre)'); // 4 Nov: a pre-order page has no number to count to
    var priceTarget = priceEl ? parseFloat(priceEl.textContent.replace(/[^\d.]/g, '')) : 0;
    var counter = { v: 0 };

    var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo('.bkp-eyebrow', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5 })
      .fromTo('.bkp-c', { yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 0.65, stagger: 0.022, ease: 'back.out(1.6)' }, '-=0.2')
      .fromTo('.bkp-sub', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6 }, '-=0.4');
    if (priceEl) {
      tl.to(counter, {
        v: priceTarget, duration: 0.9, ease: 'power2.out',
        onUpdate: function () { priceEl.textContent = bkINR(counter.v); },
      }, '-=0.3');
    }
    tl.fromTo('.bkp-echo', { autoAlpha: 0, scale: 1.06 }, { autoAlpha: 1, scale: 1, duration: 1.1 }, '-=0.9');
    tl.fromTo('#bkp-main-img', { clipPath: 'circle(0% at 50% 60%)' }, { clipPath: 'circle(75% at 50% 50%)', duration: 1.1, ease: 'power2.inOut' }, '-=0.9');
    // e-commerce zoom on hover once the reveal has settled
    bkInitProductZoom();
    // buy column reveals on its OWN quick timeline, never waiting for the gallery
    gsap.set('.bkp-cart, .bkp-acc, .bkp-buynow', { autoAlpha: 0, y: 18 });
    gsap.to('.bkp-cart, .bkp-acc, .bkp-buynow', { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out', delay: 0.7 });

    // barely-there breathing — presence, not advertising motion
    gsap.to('#bkp-main-img', { scale: 1.008, duration: 4.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 4 });
    // echo type drifts slower than the pen (depth) — desktop only
    if (window.ScrollTrigger && !BK_TOUCH) {
      gsap.to('.bkp-echo', {
        yPercent: 26, ease: 'none',
        scrollTrigger: { trigger: '.bkp-hero', start: 'top top', end: 'bottom top', scrub: 0.7 },
      });
    }
    // hotspot dots idle bob
    gsap.utils.toArray('.bk-spot').forEach(function (s, i) {
      gsap.to(s, { y: -5, duration: 1.8 + i * 0.3, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.4 });
    });
    // specs rows write in one line at a time on scroll
    if (window.ScrollTrigger) {
      gsap.utils.toArray('.bkp-specs tr').forEach(function (row, i) {
        gsap.fromTo(row, { autoAlpha: 0, x: -14 }, {
          autoAlpha: 1, x: 0, duration: 0.5, delay: i * 0.06, ease: 'power2.out',
          scrollTrigger: { trigger: row, start: 'top 92%' },
        });
      });
      // culture sketch gentle parallax
      var map = document.querySelector('.bk-map img');
      if (map) {
        gsap.fromTo(map, { yPercent: -4 }, {
          yPercent: 4, ease: 'none',
          scrollTrigger: { trigger: '.bk-map', start: 'top bottom', end: 'bottom top', scrub: 0.8 },
        });
      }
      // heading ink underline draw
      document.querySelectorAll('.bkp-craft__h, .bkp-culture__h').forEach(function (h) {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 220 12');
        svg.setAttribute('class', 'bk-underline');
        svg.innerHTML = '<path d="M4,8 Q60,2 110,7 T216,5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>';
        h.appendChild(svg);
        var path = svg.querySelector('path');
        var len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0, duration: 0.9, ease: 'power2.out',
          scrollTrigger: { trigger: h, start: 'top 82%' },
        });
      });
    }
  }

  /* ---------- explore-cities carousel (PDP): snap track + arrows + live progress ---------- */
  function initExploreCarousel() {
    document.querySelectorAll('.bkx').forEach(bkSetupCarousel);
  }
  function bkSetupCarousel(wrap) {
    if (wrap.dataset.bkx) return;
    wrap.dataset.bkx = '1';
    var track = wrap.querySelector('.bkx-track');
    var prev = wrap.querySelector('.bkx-arrow--prev');
    var next = wrap.querySelector('.bkx-arrow--next');
    var sib = wrap.nextElementSibling;
    var prog = sib && sib.classList.contains('bkx-progress') ? sib.querySelector('span') : null;
    var behavior = BK_REDUCED ? 'auto' : 'smooth';

    function step() {
      var card = track.querySelector('.bkx-card');
      return card ? card.getBoundingClientRect().width + 24 : 320;
    }
    next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: behavior }); });
    prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: behavior }); });

    function upd() {
      var max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max - 2;
      if (prog && track.scrollWidth > 0) {
        var w = (track.clientWidth / track.scrollWidth) * 100;
        prog.style.width = w + '%';
        var travel = w > 0 ? ((100 - w) / w) * 100 : 0; // % of the span's own width
        prog.style.transform = 'translateX(' + (max > 0 ? (track.scrollLeft / max) * travel : 0) + '%)';
      }
    }
    track.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    upd();

    // mouse drag-to-scroll (touch scrolls natively).
    // NOTE: .dragging (which disables card pointer-events) must only engage
    // after real movement, or plain clicks on cards die at pointerdown.
    var down = false, moved = false, sx = 0, sl = 0;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (!moved && Math.abs(e.clientX - sx) > 8) {
        moved = true;
        track.classList.add('dragging');
      }
      if (moved) track.scrollLeft = sl - (e.clientX - sx);
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false;
      track.classList.remove('dragging');
    });
    track.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);
  }

  /* ---------- smooth accordion for <details> (PDP + FAQ page) ---------- */
  function initAccordion() {
    document.querySelectorAll('.bkp-acc details, .bkp-faq details, .bkc-faqlist details').forEach(function (d) {
      var sum = d.querySelector('summary');
      if (!sum || d.dataset.bkAcc) return;
      d.dataset.bkAcc = '1';
      // wrap everything after the summary so height can animate
      var body = document.createElement('div');
      body.className = 'bk-acc-body';
      while (sum.nextSibling) body.appendChild(sum.nextSibling);
      d.appendChild(body);
      var busy = false;
      sum.addEventListener('click', function (e) {
        if (BK_REDUCED || !window.gsap) return; // native toggle
        e.preventDefault();
        if (busy) return;
        busy = true;
        if (d.open) {
          gsap.to(body, {
            height: 0, opacity: 0, duration: 0.32, ease: 'power2.inOut',
            onComplete: function () { d.open = false; gsap.set(body, { clearProps: 'all' }); busy = false; },
          });
        } else {
          d.open = true;
          gsap.fromTo(body, { height: 0, opacity: 0 }, {
            height: 'auto', opacity: 1, duration: 0.42, ease: 'power2.out',
            onComplete: function () { gsap.set(body, { clearProps: 'all' }); busy = false; },
          });
        }
      });
    });
  }

  /* ---------- buttons stay still (client, 1 Dec: no moving add to cart) ----------
     The theme (uploads/uicore-global.js) binds a jQuery mousemove + mouseleave on DOMContentLoaded that pulls every
     submit / Elementor / block button toward the pointer and tilts it. Unbind exactly what it bound, right after it
     binds (setTimeout 0 runs after every DOMContentLoaded listener). CSS block 6 (transform: none) stays as fallback. */
  var BK_UICORE_PULL = ' input[type="button"], input[type="submit"], [type="submit"], .wp-block-button__link,.uicore-mobile-menu-wrapper .uicore-cta-wrapper a,.uicore-left-menu .uicore-cta-wrapper a,.wc-block-components-button:not(.is-link), .elementor-button.elementor-button, .elementor-button:not(.bdt-offcanvas-button), .bdt-button-primary, .bdt-ep-button,button.metform-btn,button.metform-btn:not(.toggle), .bdt-callout a.bdt-callout-button, .tutor-button, .tutor-login-form-wrap input[type="submit"],.woocommerce #respond input#submit,.uicore-woo-page a.button:not(.add_to_cart_button):not(.product_type_grouped):not(.product_type_external):not(.product_type_simple):not(.wc-forward),.uicore-woo-page a.checkout-button.button.alt,.uicore-navbar a.uicore-btn, .bdt-contact-form .elementor-button,.uicore-woo-page a.button.wc-forward, .widget.woocommerce a.button, .woocommerce button.button, .woocommerce div.product form.cart .button, .woocommerce-cart-form .button, .woocommerce #respond input#submit.alt,.woocommerce a.button.alt,.woocommerce button.button.alt,.woocommerce button.button.alt.disabled,.woocommerce input.button.alt,.ui-attract';
  function bkStillButtons() { if (window.jQuery) jQuery(BK_UICORE_PULL).off('mousemove mouseleave'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(bkStillButtons, 0); });
  else setTimeout(bkStillButtons, 0);

  /* ---------- add-to-cart ink splash ---------- */
  function initAtcSplash() {
    var btn = document.querySelector('.bkp-atc');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      var r = btn.getBoundingClientRect();
      var s = document.createElement('span');
      s.className = 'bk-splash';
      s.style.left = (e.clientX - r.left) + 'px';
      s.style.top = (e.clientY - r.top) + 'px';
      btn.appendChild(s);
      setTimeout(function () { s.remove(); }, 700);
    });
  }

  /* ---------- ink studio: Type-it handwriting mode + postcard download ---------- */
  function initInkStudio() {
    var band = document.querySelector('.bkp-inkband');
    if (!band) return;
    var paper = band.querySelector('.bk-ink__paper');
    var canvas = band.querySelector('.bk-ink__canvas');
    var typed = band.querySelector('.bk-typed');
    var input = band.querySelector('.bk-typein');
    var placeholder = band.querySelector('.bk-ink__placeholder');
    var modes = band.querySelectorAll('.bk-mode');
    var save = band.querySelector('.bk-ink__save');
    if (!typed || !input) return;

    var mode = 'draw'; // 28 Oct: drawing first, typing second (Rahul)
    function setMode(m) {
      mode = m;
      modes.forEach(function (b) { b.classList.toggle('on', b.dataset.mode === m); });
      band.classList.toggle('bk-mode-type', m === 'type');
      band.classList.toggle('bk-mode-draw', m === 'draw');
      if (m === 'draw' && canvas && canvas._bkResize) setTimeout(canvas._bkResize, 60);
      if (placeholder) placeholder.style.opacity = '0';
      if (m === 'type') setTimeout(function () { input.focus(); }, 60);
    }
    modes.forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.dataset.mode); });
    });

    // handwriting render: each typed char inks in with a stagger
    var prev = '';
    input.addEventListener('input', function () {
      var val = input.value;
      var color = window.bkInkColor || '#E8A33D';
      if (val.length > prev.length) {
        for (var i = prev.length; i < val.length; i++) {
          var c = document.createElement('span');
          c.textContent = ' ' === val[i] ? ' ' : val[i];
          if (' ' === val[i]) c.style.width = '0.32em';
          c.style.color = color;
          typed.appendChild(c);
          if (window.gsap) {
            gsap.fromTo(c, { autoAlpha: 0, y: 8, rotate: 5, scale: 1.25 }, { autoAlpha: 1, y: 0, rotate: 0, scale: 1, duration: 0.35, ease: 'back.out(2)' });
          }
        }
      } else {
        while (typed.children.length > val.length) typed.removeChild(typed.lastChild);
      }
      prev = val;
    });
    // ink swatch also recolors future typing — nothing to do (reads bkInkColor live)

    // Clear page wipes typed text too; the ink pad's own handler only clears the drawing
    var clearBtn = band.querySelector('.bk-ink__clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      input.value = '';
      input.dispatchEvent(new Event('input'));
    });

    // postcard download: paper + faint city art + typed/drawn content
    function isBlank() { return mode === 'draw' ? !(canvas && canvas.dataset.bkWrote === '1') : !input.value.trim(); }
    function syncSave() {
      if (!save) return;
      var b = isBlank();
      save.classList.toggle('is-blank', b);
      save.setAttribute('aria-disabled', b ? 'true' : 'false');
    }
    input.addEventListener('input', syncSave);
    if (canvas) {
      ['mouseup', 'touchend', 'bk:inked'].forEach(function (ev) { canvas.addEventListener(ev, function () { setTimeout(syncSave, 0); }); });
    }
    modes.forEach(function (b) { b.addEventListener('click', function () { setTimeout(syncSave, 0); }); });
    if (save) {
      save.addEventListener('click', function () {
        if (isBlank()) {
          var need = band.querySelector('.bk-ink__need');
          if (!need) {
            need = document.createElement('p');
            need.className = 'bk-ink__need';
            need.setAttribute('role', 'status');
            save.parentNode.insertBefore(need, save.nextSibling);
          }
          need.textContent = 'Write something first.';
          clearTimeout(need._t);
          need._t = setTimeout(function () { need.textContent = ''; }, 2600);
          if (mode === 'type') input.focus();
          return;
        }
        var W = 1200, H = 675;
        var out = document.createElement('canvas');
        out.width = W; out.height = H;
        var ctx = out.getContext('2d');
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#e8e2d5';
        for (var y = 78; y < H - 40; y += 78) {
          ctx.beginPath(); ctx.moveTo(56, y); ctx.lineTo(W - 56, y); ctx.stroke();
        }
        var art = document.querySelector('.bk-map img');
        var done = function () {
          if (mode === 'draw' && canvas) {
            ctx.drawImage(canvas, 0, 0, W, H);
          } else {
            ctx.font = '64px "WindSong", cursive';
            ctx.fillStyle = window.bkInkColor || '#E8A33D';
            var text = input.value || input.placeholder || 'Write your story…';
            ctx.fillText(text, 70, H / 2, W - 140);
          }
          ctx.font = '600 17px Urbanist, sans-serif';
          ctx.fillStyle = '#8b8e94';
          var city = (document.querySelector('.bk-ink[data-city]') || { dataset: {} }).dataset.city || 'Beaklet';
          ctx.fillText('BEAKLET · a postcard from ' + city.trim(), 70, H - 44);
          var a = document.createElement('a');
          a.download = 'beaklet-postcard.png';
          a.href = out.toDataURL('image/png');
          a.click();
        };
        if (art && art.complete) {
          try {
            ctx.globalAlpha = 0.14;
            var ar = art.naturalWidth / art.naturalHeight;
            var aw = W * 0.5, ah = aw / ar;
            ctx.drawImage(art, W - aw - 40, H - ah - 40, aw, ah);
          } catch (e) { /* cross-origin safe-guard */ }
          ctx.globalAlpha = 1;
        }
        done();
      });
    }

    setMode('draw');
    syncSave();
  }

  /* ---------- Editions-style: section colour drench + chapter rail ---------- */
  function initChapters() {
    var main = document.querySelector('main.bkp');
    if (!main || !window.gsap || !window.ScrollTrigger) return;
    var stops = [
      ['.bkp-hero', '#ffffff'],
      ['.bkp-inkband', '#FFFDF6'],
      ['.bkp-craft', '#FBF3E4'],
      ['.bkp-culture', '#FEFAEF'], // = the map art's paper, so the print has no box around it
      ['.bkp-explore', '#F4F4F6'],
      ['.bkp-faq', '#ffffff'],
    ];
    stops.forEach(function (st) {
      var el = document.querySelector(st[0]);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: 'top 72%',
        end: 'bottom 72%',
        onEnter: function () { gsap.to(main, { backgroundColor: st[1], duration: 1.4, ease: 'sine.inOut' }); },
        onEnterBack: function () { gsap.to(main, { backgroundColor: st[1], duration: 1.4, ease: 'sine.inOut' }); },
      });
    });
  }


  /* ==========================================================================
     Ambient city sound design — layered continuous scenes.
     Each hotspot = a "scene" of stacked layers (ocean bed + crowd murmur +
     event sounds) that fade IN on hover and OUT on leave, so you feel the
     place rather than hear a beep.

     REAL FIELD RECORDINGS: give a hotspot data-audio="<url-to-mp3>" and it
     loops that instead of the synth bed — drop in a licensed Mumbai-crowd
     recording later, no code change. Synth is the zero-file fallback.
     ========================================================================== */
  var bkNoiseBuffer = null;
  function bkCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!bkAudio.ctx) bkAudio.ctx = new AC();
    if (bkAudio.ctx.state === 'suspended') bkAudio.ctx.resume();
    return bkAudio.ctx;
  }
  function bkNoise(ctx) {
    if (!bkNoiseBuffer || bkNoiseBuffer.sampleRate !== ctx.sampleRate) {
      var len = ctx.sampleRate * 3;
      bkNoiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = bkNoiseBuffer.getChannelData(0);
      var last = 0;
      for (var i = 0; i < len; i++) {
        // brownish noise = smoother, more natural than white
        last = (last + (Math.random() * 2 - 1) * 0.02) * 0.995;
        d[i] = last * 3.2;
      }
    }
    return bkNoiseBuffer;
  }

  /**
   * Scene factory. Returns { start, stop }. Layers are described declaratively;
   * a scene stays alive (loops + scheduled one-shots) until stop().
   */
  function bkScene(def) {
    var ctx = null, master = null, nodes = [], timers = [], live = false;

    function bed(color, cutoff, q, vol) {
      var src = ctx.createBufferSource();
      src.buffer = bkNoise(ctx); src.loop = true;
      var f = ctx.createBiquadFilter();
      f.type = color; f.frequency.value = cutoff; f.Q.value = q || 0.6;
      var g = ctx.createGain(); g.gain.value = vol;
      // slow swell so beds breathe
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.08 + Math.random() * 0.06;
      var lg = ctx.createGain(); lg.gain.value = vol * 0.5;
      lfo.connect(lg).connect(g.gain);
      src.connect(f).connect(g).connect(master);
      src.start(); lfo.start();
      nodes.push(src, lfo);
    }
    function honk() {
      var t = ctx.currentTime;
      [392, 494].forEach(function (fr, i) {
        var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0, t + i * 0.02);
        g.gain.linearRampToValueAtTime(0.09, t + i * 0.02 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        o.connect(g).connect(master); o.start(t + i * 0.02); o.stop(t + 0.6);
      });
    }
    function gull() {
      var t = ctx.currentTime;
      var o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(1300, t);
      o.frequency.exponentialRampToValueAtTime(760, t + 0.22);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.4);
    }
    function step() {
      var t = ctx.currentTime;
      var s = ctx.createBufferSource(); s.buffer = bkNoise(ctx);
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 180; f.Q.value = 1.4;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.13);
    }
    function bell() {
      var t = ctx.currentTime;
      [660, 990, 1320].forEach(function (fr, i) {
        var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 / (i + 1), t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
        o.connect(g).connect(master); o.start(t); o.stop(t + 1.7);
      });
    }
    var events = { honk: honk, gull: gull, step: step, bell: bell };
    function schedule(name, everyMin, everyMax) {
      function tick() {
        if (!live) return;
        if (events[name]) events[name]();
        timers.push(setTimeout(tick, (everyMin + Math.random() * (everyMax - everyMin)) * 1000));
      }
      timers.push(setTimeout(tick, (everyMin + Math.random() * (everyMax - everyMin)) * 1000));
    }

    return {
      start: function () {
        if (live || !bkAudio.on) return;
        ctx = bkCtx(); if (!ctx) return;
        live = true;
        master = ctx.createGain(); master.gain.value = 0;
        master.connect(ctx.destination);
        master.gain.linearRampToValueAtTime(def.vol || 0.6, ctx.currentTime + 0.6);
        (def.beds || []).forEach(function (b) { bed(b[0], b[1], b[2], b[3]); });
        (def.events || []).forEach(function (e) { schedule(e[0], e[1], e[2]); });
      },
      stop: function () {
        if (!live) return;
        live = false;
        timers.forEach(clearTimeout); timers = [];
        if (master && ctx) {
          master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
        }
        var n = nodes; nodes = [];
        setTimeout(function () { n.forEach(function (x) { try { x.stop(); } catch (e) {} }); }, 600);
      },
    };
  }

  // scene library — layered "essence of the place"
  var BK_SCENES = {
    // Gateway of India: sea against the wall + busy harbour crowd + gulls
    harbor: { vol: 0.55, beds: [['lowpass', 380, 0.7, 0.16], ['bandpass', 620, 0.9, 0.09]], events: [['gull', 3, 7], ['honk', 6, 12]] },
    // Marine Drive: promenade — waves + strollers' footsteps + distant taxis
    waves:  { vol: 0.55, beds: [['lowpass', 340, 0.7, 0.18], ['bandpass', 520, 0.8, 0.06]], events: [['step', 0.7, 1.8], ['honk', 5, 11]] },
    // Kaali Peeli: traffic rumble + murmur + frequent horns
    horn:   { vol: 0.5,  beds: [['lowpass', 240, 0.8, 0.17], ['bandpass', 700, 0.9, 0.08]], events: [['honk', 1.6, 4], ['step', 1.2, 3]] },
    // Old-town bells + wind
    bells:  { vol: 0.5,  beds: [['lowpass', 500, 0.6, 0.1]], events: [['bell', 4, 9]] },
    // Fortress wind
    wind:   { vol: 0.5,  beds: [['lowpass', 620, 0.5, 0.14], ['highpass', 900, 0.4, 0.05]] },
  };
  /* --- REAL field-recording scenes (layered loops + scheduled one-shots) --- */
  // base url derived from this script's own location
  var BK_AUDIO_BASE = (function () {
    var sc = document.querySelector('script[src*="beaklet.js"]');
    return sc ? sc.src.replace(/beaklet\.js.*$/, 'audio/') : '';
  })();
  // each scene: loops [file, volume], shots [file, minSec, maxSec, volume]
  var BK_REAL = {
    // One cue per landmark. Each scene is its own bed plus its own one-shots, so no
    // two hotspots on the site play the same thing.

    /* --- Cartagena --- */
    bells:       { loops: [['latin.mp3', 0.24]], shots: [['bells.mp3', 22, 42, 0.44]] },
    fortress:    { loops: [['grass-wind.mp3', 0.50], ['cicadas.mp3', 0.10]], shots: [['gull.mp3', 20, 38, 0.16]] },
    river:       { loops: [['river.mp3', 0.50], ['jungle.mp3', 0.16]], shots: [] },
    seawall:     { loops: [['waves-rocks.mp3', 0.50], ['wind.mp3', 0.16]], shots: [['gull.mp3', 16, 32, 0.20]] },
    latin:       { loops: [['latin.mp3', 0.52]], shots: [] },
    marina:      { loops: [['harbor.mp3', 0.50]], shots: [['gull.mp3', 14, 28, 0.24]] },

    /* --- Mumbai --- */
    harbor:      { loops: [['harbor.mp3', 0.58], ['market.mp3', 0.14]], shots: [['gull.mp3', 13, 25, 0.34], ['horn-shot.mp3', 20, 38, 0.14]] },
    waves:       { loops: [['waves.mp3', 0.55], ['market.mp3', 0.15]], shots: [['gull.mp3', 15, 30, 0.26]] },
    horn:        { loops: [['horn-city.mp3', 0.56], ['market.mp3', 0.20]], shots: [['horn-shot.mp3', 6, 13, 0.30]] },

    /* --- Kyoto --- */
    gong:        { loops: [['temple-park.mp3', 0.34]], shots: [['gong.mp3', 24, 44, 0.46]] },
    templewater: { loops: [['temple-park.mp3', 0.50], ['fountain.mp3', 0.20]], shots: [['gong.mp3', 30, 55, 0.30]] },
    bamboo:      { loops: [['bamboo.mp3', 0.56]], shots: [] },

    /* --- Hornbill: a bird, so a forest rather than a city --- */
    forest:      { loops: [['jungle.mp3', 0.50]], shots: [] },
    flight:      { loops: [['jungle.mp3', 0.36]], shots: [['wings.mp3', 9, 19, 0.40]] },

    /* --- Athens --- */
    acropolis:   { loops: [['cicadas.mp3', 0.40], ['grass-wind.mp3', 0.22]], shots: [] },
    owl:         { loops: [['owl.mp3', 0.48]], shots: [] },

    /* --- Santorini --- */
    caldera:     { loops: [['waves-rocks.mp3', 0.42], ['wind.mp3', 0.24]], shots: [['gull.mp3', 17, 33, 0.20]] },
    volcanic:    { loops: [['barren-wind.mp3', 0.52]], shots: [] },
    ruins:       { loops: [['grass-wind.mp3', 0.40], ['cicadas.mp3', 0.16]], shots: [] },

    /* --- Marrakech --- */
    minaret:     { loops: [['market.mp3', 0.20]], shots: [['adhan.mp3', 20, 40, 0.34]] },
    market:      { loops: [['market.mp3', 0.55]], shots: [['horn-shot.mp3', 14, 28, 0.14]] },
    riad:        { loops: [['fountain.mp3', 0.44], ['jungle.mp3', 0.10]], shots: [] },

    /* --- Miami --- */
    oceandrive:  { loops: [['beach-town.mp3', 0.50], ['horn-city.mp3', 0.12]], shots: [] },
    port:        { loops: [['harbor.mp3', 0.42]], shots: [['shiphorn.mp3', 18, 34, 0.36]] },
    wetland:     { loops: [['wetland.mp3', 0.52]], shots: [] },

    /* --- 28 Oct zones: Mumbai train + street food, Kyoto path --- */
    train:       { loops: [['train.mp3', 0.52]], shots: [] },
    street:      { loops: [['crowd.mp3', 0.42], ['market.mp3', 0.18]], shots: [] },
    breeze:      { loops: [['breeze.mp3', 0.50]], shots: [] },

    /* --- generic fallbacks --- */
    wind:        { loops: [['wind.mp3', 0.50], ['cicadas.mp3', 0.12]], shots: [] },
    agora:       { loops: [['market-athens.mp3', 0.52]], shots: [] },
  };

  function bkRealScene(def) {
    var loops = [], timers = [], live = false;
    function fade(a, to, done) {
      var step = to > a.volume ? 0.05 : -0.06;
      var iv = setInterval(function () {
        var v = a.volume + step;
        if ((step > 0 && v >= to) || (step < 0 && v <= to)) { v = to; clearInterval(iv); if (done) done(); }
        a.volume = Math.max(0, Math.min(1, v));
      }, 45);
      return iv;
    }
    return {
      start: function () {
        if (live || !bkAudio.on) return;
        live = true;
        def.loops.forEach(function (L) {
          var a = new Audio(BK_AUDIO_BASE + L[0]);
          a.loop = true; a.volume = 0;
          a.play().catch(function () {});
          fade(a, L[1]);
          loops.push({ a: a, vol: L[1] });
        });
        (def.shots || []).forEach(function (S) {
          function fire() {
            if (!live) return;
            if (S[0] === '__bell') { bkBell(); }
            else { var a = new Audio(BK_AUDIO_BASE + S[0]); a.volume = S[3]; a.play().catch(function () {}); }
            timers.push(setTimeout(fire, (S[1] + Math.random() * (S[2] - S[1])) * 1000));
          }
          timers.push(setTimeout(fire, (S[1] + Math.random() * (S[2] - S[1])) * 1000));
        });
      },
      stop: function () {
        if (!live) return;
        live = false;
        timers.forEach(clearTimeout); timers = [];
        var ls = loops; loops = [];
        ls.forEach(function (o) {
          fade(o.a, 0, function () { o.a.pause(); o.a.currentTime = 0; });
        });
      },
    };
  }

  var bkSceneCache = {};
  function bkSceneFor(kind, el) {
    if (bkSceneCache[kind]) return bkSceneCache[kind];
    // 1. explicit single file override on the element
    var audio = el && el.dataset.audio;
    if (audio) {
      var a = new Audio(audio); a.loop = true; a.volume = 0;
      var scene = {
        start: function () {
          if (!bkAudio.on) return;
          a.play().catch(function () {});
          var v = 0, iv = setInterval(function () { v = Math.min(0.7, v + 0.05); a.volume = v; if (v >= 0.7) clearInterval(iv); }, 40);
          scene._in = iv;
        },
        stop: function () {
          clearInterval(scene._in);
          var v = a.volume, iv = setInterval(function () { v = Math.max(0, v - 0.07); a.volume = v; if (v <= 0) { clearInterval(iv); a.pause(); a.currentTime = 0; } }, 40);
        },
      };
      bkSceneCache[kind] = scene;
      return scene;
    }
    // 2. real layered field-recording scene
    if (BK_REAL[kind] && BK_AUDIO_BASE) { bkSceneCache[kind] = bkRealScene(BK_REAL[kind]); return bkSceneCache[kind]; }
    // 3. synth fallback (bells / wind, or if audio files missing)
    if (BK_SCENES[kind]) { bkSceneCache[kind] = bkScene(BK_SCENES[kind]); return bkSceneCache[kind]; }
    return null;
  }

  function bkBell() {
    if (!bkAudio.on) return;
    var ctx = bkCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    [523.25, 784, 1046].forEach(function (fr, i) {
      var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 / (i + 1), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 2.4);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 2.5);
    });
  }

  function bkTick() {
    if (!bkAudio.on) return;
    var ctx = bkCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    var s = ctx.createBufferSource(); s.buffer = bkNoise(ctx);
    var hf = ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 3200;
    var g = ctx.createGain(); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    s.connect(hf).connect(g).connect(ctx.destination); s.start(t); s.stop(t + 0.09);
  }

  function initAmbient() {
    var targets = document.querySelectorAll('[data-sfx]');
    if (!targets.length) return;
    targets.forEach(function (el) {
      var kind = el.dataset.sfx;
      if (kind === 'tick') {
        el.addEventListener('mouseenter', bkTick);
        return;
      }
      var scene = null;
      el.addEventListener('mouseenter', function () {
        scene = bkSceneFor(kind, el);
        if (scene) scene.start();
      });
      el.addEventListener('mouseleave', function () {
        if (scene) scene.stop();
      });
    });

    // sound toggle lives WITH the culture map, not site-wide
    var cultureMap = document.querySelector('.bk-map');
    if (!cultureMap || cultureMap.querySelector('.bk-map__sound')) return; // the in-frame button owns sound now
    if (!document.querySelector('.bk-audio-toggle')) {
      var wrap = document.createElement('div');
      wrap.className = 'bk-audio';
      wrap.innerHTML =
        '<span class="bk-audio__hint">Turn on sound, then hover the map to hear the city</span>' +
        '<button class="bk-audio-toggle" type="button" aria-label="Toggle sound design"><span class="bk-audio__ico">&#128264;</span></button>';
      document.body.appendChild(wrap);
      var btn = wrap.querySelector('.bk-audio-toggle');
      var ico = wrap.querySelector('.bk-audio__ico');
      var unlocked = false;

      // Sound is ON by default so hovering a hotspot just works. Browsers still gate
      // real playback behind a gesture, so we prime the files on the visitor's FIRST
      // interaction anywhere on the page rather than making them find this button.
      // Anyone who does not want it can mute with the same toggle, and that choice
      // is remembered for the session.
      var muted = false;
      try { muted = sessionStorage.getItem('bkMuted') === '1'; } catch (e) {}
      bkAudio.on = !muted;
      wrap.classList.toggle('on', bkAudio.on);
      ico.innerHTML = bkAudio.on ? '&#128266;' : '&#128264;';
      if (bkAudio.on) {
        var prime = function () {
          unlockAudio();
          bkTick();
          ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
            window.removeEventListener(ev, prime, true);
          });
        };
        ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
          window.addEventListener(ev, prime, { capture: true, passive: true });
        });
      }
      function unlockAudio() {
        // browsers gate HTMLAudio behind a real gesture — prime each file
        // (play muted then pause) inside this trusted click so later hover works
        if (unlocked || !BK_AUDIO_BASE) return;
        unlocked = true;
        ['waves.mp3', 'wind.mp3', 'harbor.mp3', 'horn-city.mp3', 'market.mp3', 'market-athens.mp3', 'cicadas.mp3', 'bells.mp3', 'gong.mp3', 'gull.mp3', 'horn-shot.mp3', 'bamboo.mp3', 'jungle.mp3', 'owl.mp3', 'river.mp3', 'fountain.mp3', 'waves-rocks.mp3', 'barren-wind.mp3', 'shiphorn.mp3', 'wetland.mp3', 'latin.mp3', 'adhan.mp3', 'beach-town.mp3', 'temple-park.mp3', 'grass-wind.mp3', 'wings.mp3'].forEach(function (f) {
          var a = new Audio(BK_AUDIO_BASE + f);
          a.muted = true;
          a.play().then(function () { a.pause(); a.currentTime = 0; a.muted = false; }).catch(function () {});
        });
      }
      btn.addEventListener('click', function () {
        bkAudio.on = !bkAudio.on;
        try { sessionStorage.setItem('bkMuted', bkAudio.on ? '0' : '1'); } catch (e) {}
        ico.innerHTML = bkAudio.on ? '&#128266;' : '&#128264;';
        wrap.classList.toggle('on', bkAudio.on);
        wrap.classList.add('bk-audio--used');
        if (bkAudio.on) { unlockAudio(); bkTick(); }
        else Object.keys(bkSceneCache).forEach(function (k) { try { bkSceneCache[k].stop(); } catch (e) {} });
      });
      // gently pulse the hint until first use
      setTimeout(function () { wrap.classList.add('bk-audio--peek'); }, 1400);

      // only surface the toggle while the culture artwork is actually on screen
      wrap.classList.add('bk-audio--away');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          wrap.classList.toggle('bk-audio--away', !e.isIntersecting);
        });
      }, { rootMargin: '-8% 0px -8% 0px', threshold: 0.15 });
      io.observe(cultureMap);
    }
  }

  /* ---------- PDP culture art: one city soundscape from a button inside the frame (28 Oct) ----------
     The floating pill said "hover the map to hear the city" after the hotspots were removed, so it
     played nothing. Now one tap plays the edition's scene; it stops when the art scrolls away. */
  function initCitySound() {
    var btn = document.querySelector('.bk-map__sound');
    if (!btn) return;
    var label = btn.querySelector('.bk-map__label');
    var zones = document.querySelectorAll('.bk-zone');
    var cur = null, curZone = null, lastPtr = 'mouse';
    var noHover = window.matchMedia('(hover: none)').matches;
    var muted = false;
    try { muted = sessionStorage.getItem('bkMuted') === '1'; } catch (e) {}
    bkAudio.on = !muted;

    // browsers only play sound after a real gesture: prime this page's files on the first one
    var files = [];
    zones.forEach(function (z) {
      var d = BK_REAL[z.dataset.zone];
      if (d) d.loops.concat(d.shots).forEach(function (L) { if (files.indexOf(L[0]) < 0) files.push(L[0]); });
    });
    var primed = false;
    function prime() {
      if (primed || !BK_AUDIO_BASE) return;
      primed = true;
      files.forEach(function (f) {
        var a = new Audio(BK_AUDIO_BASE + f);
        a.muted = true;
        a.play().then(function () { a.pause(); a.currentTime = 0; }).catch(function () {});
      });
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, prime, { capture: true, passive: true, once: true });
    });

    function stop() {
      if (cur) cur.stop();
      cur = null; curZone = null;
      btn.classList.remove('playing');
    }
    function play(z) {
      if (!bkAudio.on || curZone === z) return;
      stop();
      cur = bkSceneFor(z.dataset.zone, z);
      if (!cur) return;
      curZone = z;
      cur.start();
      btn.classList.add('playing');
    }
    function paint() {
      btn.classList.toggle('on', bkAudio.on);
      btn.setAttribute('aria-pressed', bkAudio.on ? 'true' : 'false');
      label.textContent = !bkAudio.on ? btn.dataset.off : (noHover && btn.dataset.tap) || btn.dataset.on;
    }
    // a spot = its zone (sound), its pin and its card; the rest of the art fades back
    var art = btn.closest('.bk-map').querySelector('.bk-map__art');
    var cap = btn.closest('.bk-map').querySelector('.bk-map__cap');
    var lit = null;
    function show(i) {
      if (lit === i) return;
      hide();
      lit = i;
      var pin = art.querySelector('.bk-pin[data-i="' + i + '"]'), card = document.getElementById('bk-spot-' + i);
      if (pin) {
        pin.classList.add('is-on');
        art.style.setProperty('--x', pin.style.getPropertyValue('--x'));
        art.style.setProperty('--y', pin.style.getPropertyValue('--y'));
        art.classList.add('is-lit');
      }
      if (card) { card.classList.add('is-on'); if (cap) cap.innerHTML = card.innerHTML; }
      play(art.querySelector('.bk-zone[data-i="' + i + '"]'));
    }
    function hide() {
      if (lit === null) return;
      art.querySelectorAll('.is-on').forEach(function (el) { el.classList.remove('is-on'); });
      art.classList.remove('is-lit');
      if (cap) cap.innerHTML = '';
      lit = null;
      stop();
    }
    art.addEventListener('pointerover', function (e) {
      if (e.pointerType !== 'mouse') return;
      var el = e.target.closest('[data-i]');
      if (el) show(el.dataset.i); else hide();
    });
    art.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
    art.addEventListener('pointerdown', function (e) { lastPtr = e.pointerType; });
    // touch has no hover: tap a spot to hear and read it, tap again to stop
    art.addEventListener('click', function (e) {
      if (lastPtr === 'mouse') return;
      var el = e.target.closest('[data-i]');
      if (!el || lit === el.dataset.i) hide(); else show(el.dataset.i);
    });
    art.querySelectorAll('.bk-pin').forEach(function (p) {
      p.addEventListener('focus', function () { if (p.matches(':focus-visible')) show(p.dataset.i); });
      p.addEventListener('blur', function () { if (lit === p.dataset.i && lastPtr === 'mouse') hide(); });
    });
    btn.addEventListener('click', function () {
      bkAudio.on = !bkAudio.on;
      try { sessionStorage.setItem('bkMuted', bkAudio.on ? '0' : '1'); } catch (e) {}
      if (!bkAudio.on) stop(); else { prime(); if (lit !== null) play(art.querySelector('.bk-zone[data-i="' + lit + '"]')); }
      paint();
    });
    paint();
    new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) hide();
    }, { threshold: 0.05 }).observe(btn.closest('.bk-map'));
  }

  /* ---------- mobile header: compact bar + slide-in drawer ---------- */
  function initMobileNav() {
    if (document.querySelector('.bkm-bar')) return;
    // find logo + cart from the existing Elementor header
    var hLogo = document.querySelector('.elementor-location-header img');
    var logoSrc = hLogo ? hLogo.getAttribute('src') : '';
    var hLogoW = document.querySelector('.elementor-location-header img.bk-logo--w');
    var logoW = hLogoW ? hLogoW.getAttribute('src') : '';
    var cart = document.querySelector('.elementor-location-header a[href*="cart"]');
    var cartHref = cart ? cart.getAttribute('href') : '/cart/';
    var cartCount = '';
    var cc = document.querySelector('.elementor-location-header .elementor-button-icon-qty'); // count only; the toggle text also holds the subtotal
    if (cc) { var m = cc.textContent.match(/\d+/); if (m) cartCount = m[0]; }

    var links = [
      ['Home', '/'], ['Shop', '/shop/'], ['Wishlist', '/wishlist/'], ['About', '/about/'],
      ['Contact', '/contact/'], ['FAQ', '/faq/'], ['My Account', '/my-account/'],
    ];

    var bar = document.createElement('header');
    bar.className = 'bkm-bar';
    bar.innerHTML =
      '<button class="bkm-burger" aria-label="Menu"><span></span><span></span><span></span></button>' +
      '<a class="bkm-logo" href="/">' + (logoSrc ? '<img class="bk-logo bk-logo--c" src="' + logoSrc + '" alt="Beaklet">' + (logoW ? '<img class="bk-logo bk-logo--w" src="' + logoW + '" alt="" aria-hidden="true">' : '') : 'BEAKLET') + '</a>' +
      '<span class="bkm-acts">' +
        '<a class="bkm-wish" href="/wishlist/" aria-label="Wishlist">' + BK_HEART + '</a>' +
        '<a class="bkm-cart" href="' + cartHref + '" aria-label="Cart">' + BK_BAG + (cartCount && cartCount !== '0' ? '<i>' + cartCount + '</i>' : '') + '</a>' +
      '</span>';

    var drawer = document.createElement('nav');
    drawer.className = 'bkm-drawer';
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML =
      '<button class="bkm-close" aria-label="Close">&times;</button>' +
      '<div class="bkm-brand">' + (logoSrc ? '<img src="' + logoSrc + '" alt="Beaklet">' : 'BEAKLET') + '</div>' +
      '<ul>' + links.map(function (l) {
        return '<li><a href="' + l[1] + '">' + l[0] + '</a></li>';
      }).join('') + '</ul>' +
      '<div class="bkm-drawer__foot"><a href="mailto:official@beaklet.com">official@beaklet.com</a><p>Cities, Written in ink.</p></div>';

    var backdrop = document.createElement('div');
    backdrop.className = 'bkm-backdrop';

    document.body.appendChild(bar);
    document.body.appendChild(drawer);
    document.body.appendChild(backdrop);

    function open() { document.body.classList.add('bkm-open'); drawer.setAttribute('aria-hidden', 'false'); }
    function close() { document.body.classList.remove('bkm-open'); drawer.setAttribute('aria-hidden', 'true'); }
    bar.querySelector('.bkm-burger').addEventListener('click', open);
    drawer.querySelector('.bkm-close').addEventListener('click', close);
    backdrop.addEventListener('click', close);
    drawer.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', close); });
  }

  /* ---------- mobile bottom tab bar (app-like) ---------- */
  function initMobileTabbar() {
    if (document.querySelector('.bkt-bar')) return;
    var path = window.location.pathname;
    var cartCount = '';
    var cc = document.querySelector('.elementor-location-header .elementor-button-icon-qty'); // count only; the toggle text also holds the subtotal
    if (cc) { var m = cc.textContent.match(/\d+/); if (m && m[0] !== '0') cartCount = m[0]; }

    var I = {
      home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
      shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16l-1.2 13H5.2L4 7z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/></svg>',
      cart: '<i class="bk-ico bk-ico--cart" aria-hidden="true"></i>',
      user: '<i class="bk-ico bk-ico--user" aria-hidden="true"></i>',
    };
    I.search = '<i class="bk-ico bk-ico--search" aria-hidden="true"></i>';
    var tabs = [
      { href: '/', label: 'Home', ico: I.home, on: path === '/' || path === '' },
      { href: '/shop/', label: 'Shop', ico: I.shop, on: /^\/(shop|product)\//.test(path) },
      { search: true, label: 'Search', ico: I.search },
      { href: '/cart/', label: 'Cart', ico: I.cart, on: /^\/(cart|checkout)\//.test(path), badge: cartCount },
      { href: '/my-account/', label: 'Account', ico: I.user, on: /^\/my-account\//.test(path) },
    ];
    var bar = document.createElement('nav');
    bar.className = 'bkt-bar';
    bar.setAttribute('aria-label', 'Primary');
    bar.innerHTML = tabs.map(function (t) {
      var inner = '<span class="bkt-ico">' + t.ico + (t.badge ? '<i>' + t.badge + '</i>' : '') + '</span>' +
        '<span class="bkt-lbl">' + t.label + '</span>';
      return t.search
        ? '<button type="button" class="bkt-tab bkt-tab--search">' + inner + '</button>'
        : '<a class="bkt-tab' + (t.on ? ' on' : '') + '" href="' + t.href + '">' + inner + '</a>';
    }).join('');
    document.body.appendChild(bar);
    bar.querySelector('.bkt-tab--search').addEventListener('click', bkOpenSearch);
  }

  /* ---------- floating contact dock (brief draft03 l.158: number + email) ----------
     Desktop: two tabs glued to the right edge at mid-height; the number / address slides out on hover.
     Phone (<= 900px): rests as a slim grip so it covers no text; a tap opens both tabs. */
  function initContactDock() {
    if (document.querySelector('.bk-dock')) return;
    var d = document.createElement('div');
    d.className = 'bk-dock';
    d.innerHTML =
      '<a class="bk-dock__b" href="tel:+918652652512" aria-label="Call Beaklet on +91 86526 52512"><span>+91 86526 52512</span>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></a>' +
      '<a class="bk-dock__b" href="mailto:official@beaklet.com" aria-label="Email Beaklet at official@beaklet.com"><span>official@beaklet.com</span>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/></svg></a>' +
      '<button type="button" class="bk-dock__grip" aria-label="Show phone number and email" aria-expanded="false"><i></i></button>';
    document.body.appendChild(d);
    var grip = d.querySelector('.bk-dock__grip');
    function setOpen(on) { d.classList.toggle('is-open', on); grip.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    grip.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!d.classList.contains('is-open')); });
    document.addEventListener('click', function (e) { if (!d.contains(e.target)) setOpen(false); });
    [].forEach.call(d.querySelectorAll('.bk-dock__b'), function (b) {
      b.addEventListener('click', function () {
        [].forEach.call(d.querySelectorAll('.is-hit'), function (x) { x.classList.remove('is-hit'); });
        b.classList.add('is-hit');
      });
    });
  }

  /* ================== commerce UX layer: wishlist / search / cart toast ================== */

  // 9 Dec: the WooCommerce catalogue (bk_pen_cards() in inc/product-data.php, printed as BK_CFG.products); img and
  // cover are full URLs. Coming-soon pens stay out of search, quick view, compare and wishlist (Romi change 4, 30 Nov).
  var BK_PRODUCTS = ((window.BK_CFG || {}).products || []).filter(function (p) { return !p.pre; });
  var BK_UPLOADS = '';

  /* ---- wishlist store (localStorage) ---- */
  function bkWishGet() {
    try { return JSON.parse(localStorage.getItem('bkWish') || '[]').filter(function (s) { return !!bkProduct(s); }); } catch (e) { return []; }
  }
  function bkWishSet(list) {
    try { localStorage.setItem('bkWish', JSON.stringify(list)); } catch (e) {}
    document.dispatchEvent(new CustomEvent('bk:wish'));
  }
  function bkWishHas(slug) { return bkWishGet().indexOf(slug) !== -1; }
  function bkWishToggle(slug) {
    var l = bkWishGet(), i = l.indexOf(slug);
    if (i === -1) l.push(slug); else l.splice(i, 1);
    bkWishSet(l);
    return i === -1; // true = added
  }
  // coming-soon pens read Pre-order; the rest carry their WooCommerce price (symbol + number, from the server)
  function bkPriceHtml(p) { return p && p.pre ? 'Pre-order' : (p && p.price) || ''; }
  function bkProduct(slug) {
    for (var i = 0; i < BK_PRODUCTS.length; i++) if (BK_PRODUCTS[i].slug === slug) return BK_PRODUCTS[i];
    return null;
  }
  function bkSyncHearts() {
    document.querySelectorAll('.bks-card .bk-wish').forEach(function (b) {
      var sl = bkSlugFromUrl(b.closest('.bks-card').getAttribute('href'));
      b.classList.toggle('on', !!sl && bkWishHas(sl));
    });
    var m = window.location.pathname.match(/\/product\/([^\/]+)/);
    if (m) document.querySelectorAll('.bk-wish--pdp, .bkp-heart').forEach(function (b) {
      var on = bkWishHas(m[1]);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  // PDP share: copy link, WhatsApp, email (+ the phone's own share sheet where there is one)
  function bkSharePop(btn, slug) {
    var old = document.querySelector('.bk-sharepop');
    if (old) { old._close(); return; }
    var u = window.location.href.split('?')[0].split('#')[0];
    var t = document.title;
    var pop = document.createElement('div');
    pop.className = 'bk-sharepop';
    pop.setAttribute('role', 'menu');
    pop.innerHTML =
      '<button type="button" role="menuitem" data-act="copy">Copy link</button>' +
      '<a role="menuitem" href="https://wa.me/?text=' + encodeURIComponent(t + ' ' + u) + '" target="_blank" rel="noopener">WhatsApp</a>' +
      '<a role="menuitem" href="mailto:?subject=' + encodeURIComponent(t) + '&amp;body=' + encodeURIComponent(u) + '">Email</a>' +
      (navigator.share ? '<button type="button" role="menuitem" data-act="more">More options</button>' : '');
    btn.parentNode.appendChild(pop);
    btn.setAttribute('aria-expanded', 'true');
    var close = function () {
      pop.remove();
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', esc);
    };
    var outside = function (e) { if (!pop.contains(e.target) && !btn.contains(e.target)) close(); };
    var esc = function (e) { if (e.key === 'Escape') { close(); btn.focus(); } };
    pop._close = close;
    setTimeout(function () { document.addEventListener('click', outside); document.addEventListener('keydown', esc); }, 0);
    pop.querySelector('[data-act="copy"]').addEventListener('click', function () {
      var ok = function () { bkToast('Link copied', slug, 'plain'); close(); };
      var fallback = function () {
        var ta = document.createElement('textarea');
        ta.value = u; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        ta.remove(); ok();
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(u).then(ok, fallback);
      else fallback();
    });
    var more = pop.querySelector('[data-act="more"]');
    if (more) more.addEventListener('click', function () { close(); navigator.share({ title: t, url: u }).catch(function () {}); });
    pop.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setTimeout(close, 0); }); });
    pop.querySelector('[role="menuitem"]').focus();
  }
  function bkSlugFromUrl(href) {
    var m = (href || '').match(/\/product\/([^\/]+)\//);
    return m ? m[1] : null;
  }

  /* header icon set, served as currentColor masks */
  var BK_HEART = '<i class="bk-ico bk-ico--heart" aria-hidden="true"></i>';
  var BK_BAG = '<i class="bk-ico bk-ico--cart" aria-hidden="true"></i>';

  /* header action cluster: retries because UiCore renders parts of the header late */
  function initHeaderActs(attempt) {
    attempt = attempt || 0;
    var have = document.querySelector('.bk-hacts');
    // with items in the cart the first "cart" link is a product inside the hidden mini-cart
    // dropdown; icons placed there vanish (client report 12 Oct, item 7). Move them back out.
    if (have && !have.closest('.elementor-menu-cart__container')) return;
    if (have) have.remove();
    var headerCart = document.querySelector('.elementor-location-header .elementor-menu-cart__toggle_button') ||
      [].filter.call(document.querySelectorAll(
        '.elementor-location-header a[href*="cart"], .elementor-location-header a[class*="cart"], ' +
        '.elementor-location-header [class*="menu-cart"] a, .elementor-location-header a[href="#"]'
      ), function (a) { return !a.closest('.elementor-menu-cart__container'); })[0];
    var host = headerCart ? headerCart.parentNode : null;
    if (!host && attempt >= 6) {
      // guaranteed fallback: end of the header container
      host = document.querySelector('.elementor-location-header .e-con-inner, .elementor-location-header');
    }
    if (!host) {
      if (attempt < 10) setTimeout(function () { initHeaderActs(attempt + 1); }, 450);
      return;
    }
    var hacts = document.createElement('span');
    hacts.className = 'bk-hacts';
    hacts.innerHTML =
      '<button class="bk-hact bk-hact--search" type="button" aria-label="Search"><i class="bk-ico bk-ico--search" aria-hidden="true"></i></button>' +
      '<a class="bk-hact bk-hact--wish" href="/wishlist/" aria-label="Wishlist">' + BK_HEART + '<i class="bk-wishcount" hidden></i></a>' +
      '<a class="bk-hact" href="/my-account/" aria-label="Account"><i class="bk-ico bk-ico--user" aria-hidden="true"></i></a>';
    if (headerCart) host.insertBefore(hacts, headerCart);
    else host.appendChild(hacts);
    hacts.querySelector('.bk-hact--search').addEventListener('click', bkOpenSearch);
    document.dispatchEvent(new CustomEvent('bk:wish')); // refresh badges into the new node
  }

  /* cart fragment refreshes replace the header cart wrapper and wipe our icons — put them back */
  function bkGuardHeaderActs() {
    var re = function () { setTimeout(function () { initHeaderActs(0); bkSyncCartBadge(); }, 60); };
    if (window.jQuery) {
      jQuery(document.body).on('wc_fragments_refreshed wc_fragments_loaded added_to_cart removed_from_cart', re);
    }
    // back/forward cache restores the old page as it was: re-check icons, counts and hearts
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      initHeaderActs(0);
      document.dispatchEvent(new CustomEvent('bk:wish'));
      bkSyncFragments();
      if (bkMC) bkRefreshMiniCart();
    });
    // another tab changed the wishlist
    window.addEventListener('storage', function (e) { if (e.key === 'bkWish') document.dispatchEvent(new CustomEvent('bk:wish')); });
    setInterval(function () {
      initHeaderActs(0);
      // the qty badge sits inside the wrapper WooCommerce fragments replace, so the
      // zero-state class must be reapplied rather than set once at boot
      bkSyncCartBadge();
    }, 2500);
  }

  function initWishlist() {
    // wishlist count badges (header + mobile top bar), live via bk:wish
    function bkWishBadges() {
      var n = bkWishGet().length;
      document.querySelectorAll('.bk-wishcount').forEach(function (b) {
        b.textContent = n;
        b.hidden = n === 0;
      });
    }
    var mWish = document.querySelector('.bkm-wish');
    if (mWish && !mWish.querySelector('.bk-wishcount')) {
      var mi = document.createElement('i');
      mi.className = 'bk-wishcount';
      mi.hidden = true;
      mWish.appendChild(mi);
    }
    document.addEventListener('bk:wish', bkWishBadges);
    document.addEventListener('bk:wish', bkSyncHearts);
    bkWishBadges();

    // hearts on product cards (shop grid, carousels, home)
    document.querySelectorAll('.bks-card').forEach(function (card) {
      var slug = bkSlugFromUrl(card.getAttribute('href'));
      if (!slug || card.querySelector('.bk-wish')) return;
      var b = document.createElement('button');
      b.className = 'bk-wish' + (bkWishHas(slug) ? ' on' : '');
      b.type = 'button';
      b.setAttribute('aria-label', 'Save for later');
      b.innerHTML = BK_HEART;
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var added = bkWishToggle(slug);
        b.classList.toggle('on', added);
        if (added && window.gsap && !BK_REDUCED) gsap.fromTo(b, { scale: 1.5 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.2, 0.5)' });
        bkToast(added ? 'Saved to your wishlist' : 'Removed from wishlist', slug, added ? 'wish' : 'plain');
      });
      var art = card.querySelector('.bks-card__art') || card;
      art.appendChild(b);
    });

    // PDP: one heart, beside the edition label (client 17 Oct: the second one by Add to cart is gone)
    var m2 = window.location.pathname.match(/\/product\/([^\/]+)/);
    var ic = document.querySelectorAll('.bkp-hero__icons button');
    if (m2 && ic[0]) {
      var slug = m2[1];
      ic[0].addEventListener('click', function () {
        var added = bkWishToggle(slug); // hearts follow via bk:wish
        if (added && window.gsap && !BK_REDUCED) gsap.fromTo(ic[0], { scale: 1.4 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.2, 0.5)' });
        bkToast(added ? 'Saved to your wishlist' : 'Removed from wishlist', slug, added ? 'wish' : 'plain');
      });
      if (ic[1]) ic[1].addEventListener('click', function (e) { e.stopPropagation(); bkSharePop(ic[1], slug); });
      bkSyncHearts();
    }

    // wishlist page render
    var wrap = document.getElementById('bk-wishlist');
    if (wrap) {
      var fan = document.getElementById('bk-wishfan'), cnt = document.getElementById('bk-wishcount-line');
      var render = function () {
        var list = bkWishGet();
        if (cnt) cnt.textContent = list.length ? list.length + (list.length === 1 ? ' Beaklet saved' : ' Beaklets saved') : '';
        if (fan) {
          // postcards of the saved pens, newest in front; topped up with the launch three so the fan is never bare
          var picks = list.slice(-3).reverse();
          ['beaklet-hornbill', 'beaklet-kyoto', 'beaklet-santorini'].forEach(function (s) { if (picks.length < 3 && picks.indexOf(s) === -1) picks.push(s); });
          fan.innerHTML = picks.map(function (s, i) {
            var p = bkProduct(s);
            return p ? '<span class="bkwl-pc bkwl-pc--' + ['c', 'l', 'r'][i] + '" style="background-image:url(\'' + p.cover + '\')"></span>' : '';
          }).join('');
        }
        if (!list.length) {
          wrap.innerHTML =
            '<div class="bkwl-empty">' + BK_HEART +
            '<p>Save a Beaklet here when it catches your eye.</p>' +
            '<a class="bkc-btn" href="/shop/">Explore Beaklets</a></div>';
          return;
        }
        wrap.innerHTML = '<div class="bkwl-grid">' + list.map(function (slug) {
          var p = bkProduct(slug);
          if (!p) return '';
          return '<article class="bkwl-item" data-slug="' + p.slug + '">' +
            '<a class="bkwl-item__art" href="/product/' + p.slug + '/" style="background-image:url(\'' + p.cover + '\')" data-ink="' + p.ink + '" aria-label="' + p.name + '">' +
              (p.img ? '<img src="' + BK_UPLOADS + p.img + '" alt="" loading="lazy">' : '') + '</a>' +
            '<div class="bkwl-item__meta"><a href="/product/' + p.slug + '/" data-ink="' + p.ink + '">' + p.name + '</a><span>' + bkPriceHtml(p) + '</span></div>' +
            '<div class="bkwl-item__row">' +
              '<button class="bkwl-item__cart" type="button">Add to cart</button>' +
              '<button class="bkwl-item__rm" type="button">Remove</button>' +
            '</div></article>';
        }).join('') + '</div>';
        wrap.querySelectorAll('.bkwl-item__cart').forEach(function (b) {
          b.addEventListener('click', function () { bkQuickAdd(b.closest('.bkwl-item').dataset.slug, b); });
        });
        wrap.querySelectorAll('.bkwl-item__rm').forEach(function (rm) {
          rm.addEventListener('click', function () {
            var item = rm.closest('.bkwl-item');
            var done = function () { bkWishToggle(item.dataset.slug); render(); };
            if (window.gsap && !BK_REDUCED) gsap.to(item, { autoAlpha: 0, scale: 0.92, duration: 0.3, onComplete: done });
            else done();
          });
        });
      };
      render();
    }
  }

  /* ---- premium toast (cart / wishlist) ---- */
  var bkToastTimer = null;
  function bkToast(title, slug, kind, actions) {
    if (!BKC.toast) return;
    var p = null;
    for (var i = 0; i < BK_PRODUCTS.length; i++) if (BK_PRODUCTS[i].slug === slug) p = BK_PRODUCTS[i];
    var old = document.querySelector('.bk-toast');
    if (old) old.remove();
    clearTimeout(bkToastTimer);
    var el = document.createElement('div');
    el.className = 'bk-toast bk-toast--' + (kind || 'plain');
    el.style.setProperty('--bk-toast-ink', p ? p.ink : '#2C45C4');
    el.innerHTML =
      '<span class="bk-toast__blot" aria-hidden="true"></span>' +
      '<svg class="bk-toast__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 7"/></svg>' +
      '<div class="bk-toast__txt"><strong>' + title + '</strong>' + (p ? '<span>' + p.name + '</span>' : '') + '</div>' +
      (actions ? '<div class="bk-toast__acts">' + actions + '</div>' : '');
    document.body.appendChild(el);
    var check = el.querySelector('.bk-toast__check path');
    if (window.gsap && !BK_REDUCED) {
      var len = check.getTotalLength();
      gsap.set(check, { strokeDasharray: len, strokeDashoffset: len });
      var t = gsap.timeline();
      t.fromTo(el, { y: 26, autoAlpha: 0, scale: 0.96 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.45, ease: 'back.out(1.6)' })
        .fromTo(el.querySelector('.bk-toast__blot'), { scale: 0 }, { scale: 1, duration: 0.5, ease: 'power2.out' }, '-=0.3')
        .to(check, { strokeDashoffset: 0, duration: 0.4, ease: 'power2.out' }, '-=0.25');
    } else {
      el.style.opacity = 1;
    }
    bkToastTimer = setTimeout(function () {
      if (window.gsap && !BK_REDUCED) gsap.to(el, { y: 16, autoAlpha: 0, duration: 0.4, onComplete: function () { el.remove(); } });
      else el.remove();
    }, actions ? 5200 : 2600);
  }

  function bkBumpCartBadges(n) {
    // top bar badge
    var top = document.querySelector('.bkm-cart');
    if (top) {
      var i = top.querySelector('i:not(.bk-ico)');
      if (!i) { i = document.createElement('i'); top.appendChild(i); }
      i.textContent = n;
      i.hidden = !n; // an empty cart shows no badge
    }
    // tab bar badge (cart tab = 4th)
    var cartTab = document.querySelector('.bkt-tab[href="/cart/"] .bkt-ico');
    if (cartTab) {
      var j = cartTab.querySelector('i:not(.bk-ico)');
      if (!j) { j = document.createElement('i'); cartTab.appendChild(j); }
      j.textContent = n;
      j.hidden = !n; // an empty cart shows no badge
    }
  }

  /* ---- AJAX add to cart + toast ---- */
  function initNibPicker() {
    var wrap = document.querySelector('.bkp-nib__opts');
    var input = document.getElementById('bk-nib');
    if (!wrap || !input) return;
    var cur = document.querySelector('.bkp-nib__cur');
    wrap.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        wrap.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); });
        b.classList.add('on');
        b.setAttribute('aria-checked', 'true');
        input.value = b.dataset.nib || b.textContent.trim();
        if (cur && b.querySelector('b')) cur.textContent = b.querySelector('b').textContent;
      });
    });
  }

  function initAtcAjax() {
    var form = document.querySelector('form.bkp-cart, .bkp form.cart');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      var pid = form.querySelector('[name="add-to-cart"], [name="product_id"]');
      var varId = form.querySelector('[name="variation_id"]');
      if (varId && varId.value) return; // variable product: let WooCommerce handle it natively
      if (!pid || !pid.value) return;
      e.preventDefault();
      var fd = new FormData();
      fd.append('product_id', pid.value);
      var qty = form.querySelector('[name="quantity"]');
      fd.append('quantity', qty ? qty.value : 1);
      var nibIn = document.getElementById('bk-nib');
      if (nibIn && nibIn.value) fd.append('bk_nib', nibIn.value);
      var gw = document.getElementById('bk-gift-wrap');
      if (gw && gw.checked) fd.append('bk_gift_wrap', '1');
      var gn = document.getElementById('bk-gift-note');
      if (gn && gn.value.trim()) fd.append('bk_gift_note', gn.value.trim());
      var btn = form.querySelector('.bkp-atc');
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Adding…'; }
      fetch('/?wc-ajax=add_to_cart', { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
          if (res && res.error) { window.location.href = res.product_url || form.action || window.location.href; return; }
          if (res && res.fragments) bkApplyFragments(res.fragments);
          if (BKC.miniCart && bkMC) {
            bkOpenCart();
          } else {
            var slug = (window.location.pathname.match(/\/product\/([^\/]+)/) || [])[1];
            bkToast('Added to your cart.',slug, 'cart',
              '<a href="/cart/">View cart</a><a href="/checkout/" class="alt">Checkout</a>');
            var cur = document.querySelector('.bkm-cart i:not(.bk-ico), .bkt-tab[href="/cart/"] i:not(.bk-ico)');
            bkBumpCartBadges((cur ? parseInt(cur.textContent, 10) || 0 : 0) + parseInt(qty ? qty.value : 1, 10));
          }
        })
        .catch(function () {
          if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
          form.submit(); // graceful fallback
        });
    });
  }

  // overlays: the page behind must not scroll (client report 12 Oct, item 26). Locking <html> made the
  // page jump to the top here (theme sets overflow-x on html), so stop wheel/touch on the overlay instead;
  // only its own list may scroll, and it does not hand the scroll on to the page.
  function bkTrapScroll(el, inner) {
    var block = function (e) {
      var box = inner && e.target.closest && e.target.closest(inner);
      if (!box || box.scrollHeight <= box.clientHeight) { e.preventDefault(); return; }
      if (e.type === 'wheel') {
        var up = e.deltaY < 0;
        if ((up && box.scrollTop <= 0) || (!up && box.scrollTop + box.clientHeight >= box.scrollHeight - 1)) e.preventDefault();
      }
    };
    el.setAttribute('data-lenis-prevent', ''); // theme smooth scroll leaves the overlay to the handler above
    el.addEventListener('wheel', block, { passive: false });
    el.addEventListener('touchmove', block, { passive: false });
  }
  // the theme's Lenis smooth scroll moves the page in JS and ignores preventDefault, so pause it while any
  // overlay is open (item 26, found again in the 13 Oct retest)
  (function () {
    var OPEN = /\b(bk-search-open|bkmc-open|bkqv-open|bkcmp-open|bkm-open|bks-panel-open|bkg-open)\b/, was = false;
    new MutationObserver(function () {
      var l = window.ui_animate_lenis, now = OPEN.test(document.body.className);
      if (now === was || !l || typeof l.stop !== 'function') return;
      was = now;
      if (now) l.stop(); else l.start();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  })();

  /* ---- search overlay (5th tab + drawer) ---- */
  function bkOpenSearch() {
    var ov = document.querySelector('.bk-search-ov');
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'bk-search-ov';
      ov.innerHTML =
        '<div class="bk-search-ov__panel">' +
          '<div class="bk-search-ov__bar">' +
            '<input type="search" placeholder="Search Beaklets and editions" aria-label="Search">' +
            '<button class="bk-search-ov__close" aria-label="Close">&times;</button>' +
          '</div>' +
          '<div class="bk-search-ov__hits"></div>' +
        '</div>';
      document.body.appendChild(ov);
      bkTrapScroll(ov, '.bk-search-ov__hits');
      var input = ov.querySelector('input');
      var hits = ov.querySelector('.bk-search-ov__hits');
      var renderHits = function (q) {
        q = (q || '').trim().toLowerCase();
        var list = BK_PRODUCTS.filter(function (p) {
          return !p.hidden && (!q || p.name.toLowerCase().indexOf(q) !== -1 || p.city.toLowerCase().indexOf(q) !== -1);
        });
        hits.innerHTML = list.map(function (p) {
          return '<a class="bk-search-hit" href="/product/' + p.slug + '/" data-ink="' + p.ink + '">' +
            '<i style="background:' + p.ink + '"></i><span>' + p.name + '</span><em>' + bkPriceHtml(p) + '</em></a>';
        }).join('') || '<p class="bk-search-none">Nothing here by that name. Try a city or an edition.</p>';
      };
      renderHits('');
      input.addEventListener('input', function () { renderHits(input.value); });
      ov.querySelector('.bk-search-ov__close').addEventListener('click', bkCloseSearch);
      ov.addEventListener('click', function (e) { if (e.target === ov) bkCloseSearch(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') bkCloseSearch(); });
    }
    document.body.classList.add('bk-search-open');
    if (window.gsap && !BK_REDUCED) {
      gsap.fromTo(ov.querySelector('.bk-search-ov__panel'), { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power3.out' });
    }
    setTimeout(function () { ov.querySelector('input').focus(); }, 80);
  }
  function bkCloseSearch() { document.body.classList.remove('bk-search-open'); }

  /* ---------- gift box: follows the cursor in 3D ---------- */
  /* gift box builder: mark chosen rows so the picks read at a glance. The bundle
     plugin owns the totals and the add-to-cart gate, this only reflects its state. */
  function initGiftBoxBuilder() {
    var wrap = document.querySelector('.bkgb .woosb-products');
    if (!wrap) return;
    // mirror the plugin's running total into the sticky bar, so the phone layout can
    // hide the original without touching anything the plugin reads or rewrites
    var form = document.querySelector('.bkgb form.cart');
    // 13 (4 Nov retest): the theme's quick add-to-cart (uicore_ajax_add_to_cart) grabs this button,
    // posts only product_id + quantity, WPC refuses the empty bundle and the button stays in `loading`.
    // Theme binds $('.add_to_cart_button').on('click') directly at ready and hides every
    // .single_add_to_cart_button:not(.uicore-main-add-to-cart). So: drop the bind class (if we run first)
    // and clone the node (if the theme ran first); keep the visibility class. Plain submit carries woosb_qty_*.
    if (form) {
      form.querySelectorAll('.single_add_to_cart_button').forEach(function (b) {
        b.classList.remove('ajax_add_to_cart', 'add_to_cart_button'); // keep uicore-main-add-to-cart: theme CSS hides the button without it
        b.parentNode.replaceChild(b.cloneNode(true), b);
      });
    }
    var mirror = null;
    if (form && !form.querySelector('.bkgb-stickytotal')) {
      mirror = document.createElement('span');
      mirror.className = 'bkgb-stickytotal';
      mirror.innerHTML = '<span>Box total</span><b>0</b>';
      form.insertBefore(mirror, form.firstChild);
    }
    function sync() {
      var picked = 0;
      wrap.querySelectorAll('.woosb-product').forEach(function (row) {
        var q = row.querySelector('input.woosb-qty');
        var on = !!(q && parseFloat(q.value) > 0);
        if (on) picked += parseFloat(q.value);
        row.classList.toggle('bkgb-picked', on);
      });
      var m = document.querySelector('.bkgb-stickytotal');
      var val = document.querySelector('.woosb-total-value');
      if (m) {
        m.querySelector('b').textContent = val ? val.textContent.trim() : '';
        m.querySelector('span').textContent = picked === 1 ? '1 item' : picked + ' items';
      }
    }
    // 8 Dec 2026 (Rahul): adding the box reloaded the page and looked stuck. Post the same form in the
    // background, then slide the cart open like the pen pages do. Any problem falls back to the plain submit.
    if (form && window.fetch && window.FormData && window.DOMParser) {
      form.addEventListener('submit', function (e) {
        var btn = form.querySelector('.single_add_to_cart_button');
        if (!bkMC || (btn && (btn.disabled || btn.classList.contains('woosb-disabled')))) return;
        e.preventDefault();
        var fd = new FormData(form);
        if (btn && btn.name && !fd.has(btn.name)) fd.append(btn.name, btn.value);
        var label = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Adding…'; }
        var undo = function () { if (btn) { btn.disabled = false; btn.textContent = label; } };
        fetch(form.action || window.location.href, { method: 'POST', body: fd, credentials: 'same-origin' })
          .then(function (r) { return r.text(); })
          .then(function (html) {
            undo();
            var doc = new DOMParser().parseFromString(html, 'text/html');
            if (doc.querySelector('.woocommerce-error, .wc-block-components-notice-banner.is-error')) { form.submit(); return; }
            bkSyncFragments();
            bkOpenCart();
          })
          .catch(function () { undo(); form.submit(); });
      });
    }
    wrap.addEventListener('input', sync);
    wrap.addEventListener('change', sync);
    wrap.addEventListener('click', function () { setTimeout(sync, 30); });
    sync();
  }

  function initGiftBox() {
    var art = document.querySelector('.bkh-gift__art');
    var img = art && art.querySelector('img');
    if (!img || BK_TOUCH || BK_REDUCED || !window.gsap) return;
    gsap.set(art, { perspective: 700 });
    var rx = gsap.quickTo(img, 'rotationX', { duration: 0.6, ease: 'power2.out' });
    var ry = gsap.quickTo(img, 'rotationY', { duration: 0.6, ease: 'power2.out' });
    art.addEventListener('mousemove', function (e) {
      var r = art.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 16);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 12);
      art.classList.add('bkh-gift__art--live');
    });
    art.addEventListener('mouseleave', function () { rx(0); ry(0); });
  }

  /* ---------- mini cart: slide-in drawer + free-shipping bar ---------- */
  var bkMC = null;
  function bkApplyFragments(frags) {
    if (!frags) return;
    Object.keys(frags).forEach(function (sel) {
      try {
        document.querySelectorAll(sel).forEach(function (el) { el.outerHTML = frags[sel]; });
      } catch (e) {}
    });
    setTimeout(function () { initHeaderActs(0); bkSyncCartBadge(); }, 60);
  }
  // header count, Elementor mini-cart and our badges after a cart change made outside WooCommerce's forms
  function bkSyncFragments() {
    return fetch('/?wc-ajax=get_refreshed_fragments', { method: 'POST', credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (res) { if (res && res.fragments) bkApplyFragments(res.fragments); })
      .catch(function () {});
  }
  // cart drawer reads and edits the cart through the WooCommerce Store API (quantities need it)
  var bkStoreNonce = '';
  function bkStore(path, body) {
    var o = { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' } };
    if (body) { o.method = 'POST'; o.body = JSON.stringify(body); o.headers.Nonce = bkStoreNonce; }
    return fetch('/wp-json/wc/store/v1/' + path, o).then(function (r) {
      var n = r.headers.get('Nonce');
      if (n) bkStoreNonce = n;
      return r.json().then(function (j) { if (!r.ok) throw j; return j; });
    });
  }
  function bkCartFromStore(c) {
    var unit = Math.pow(10, (c.totals && c.totals.currency_minor_unit) || 0);
    var money = function (v) { return (parseInt(v, 10) || 0) / unit; };
    return {
      items: (c.items || []).map(function (i) {
        var nib = (i.item_data || []).filter(function (d) { return /nib/i.test(d.name || d.key || ''); })[0];
        return {
          key: i.key, name: i.name, href: i.permalink,
          img: i.images && i.images[0] ? i.images[0].thumbnail : '',
          qty: i.quantity, price: money(i.prices.price),
          nib: nib ? (nib.display || nib.value) : '',
          max: i.quantity_limits ? i.quantity_limits.maximum : 99,
          // pens inside a gift box: Woo marks them not editable, they follow the box
          fixed: !!(i.quantity_limits && i.quantity_limits.editable === false),
        };
      }),
      // 8 Dec 2026: prices include GST since 30 Nov, so the cart subtotal adds the items' tax back (matches the item prices and checkout).
      total: c.totals ? money(c.totals.total_items) + money(c.totals.total_items_tax) : 0,
    };
  }
  function bkRenderMiniCart(data) {
    if (!bkMC) return;
    var body = bkMC.querySelector('.bkmc__items');
    var ship = bkMC.querySelector('.bkmc__ship');
    var foot = bkMC.querySelector('.bkmc__foot');
    var n = data.items.reduce(function (a, i) { return a + i.qty; }, 0);
    bkBumpCartBadges(n);
    if (!data.items.length) {
      body.innerHTML = '<div class="bkmc__empty">' +
        '<p>Your cart is empty. Something might catch your eye.</p><a class="bkmc__shop" href="/shop/">Continue exploring</a></div>';
      ship.style.display = 'none';
      foot.style.display = 'none';
      return;
    }
    ship.style.display = BKC.shipThreshold > 0 ? '' : 'none';
    foot.style.display = '';
    // free shipping progress
    var pct = Math.min(100, (data.total / BKC.shipThreshold) * 100);
    var left = BKC.shipThreshold - data.total;
    ship.querySelector('.bkmc__shiptxt').innerHTML = left > 0
      ? BKC.shipProgress.replace('{remaining}', '<strong>' + bkINR(left) + '</strong>')
      : '<strong>' + BKC.shipDone + '</strong>';
    ship.classList.toggle('done', left <= 0);
    if (window.gsap && !BK_REDUCED) gsap.to(ship.querySelector('.bkmc__shipfill'), { width: pct + '%', duration: 0.7, ease: 'power2.out' });
    else ship.querySelector('.bkmc__shipfill').style.width = pct + '%';
    body.innerHTML = data.items.map(function (i) {
      return '<div class="bkmc__item" data-key="' + i.key + '">' +
        (i.img ? '<img src="' + i.img + '" alt="">' : '<span class="bkmc__noimg"></span>') +
        '<div class="bkmc__meta"><a href="' + i.href + '">' + i.name + '</a>' +
          (i.nib ? '<em>' + i.nib + ' nib</em>' : '') +
          '<span>' + bkINR(i.price || 0) + '</span>' +
          (i.fixed ? '<em>Qty ' + i.qty + '</em>' : '<div class="bkmc__qty" role="group" aria-label="Quantity">' +
            '<button type="button" data-d="-1" aria-label="One less"' + (i.qty <= 1 ? ' disabled' : '') + '>&minus;</button>' +
            '<output aria-live="polite">' + i.qty + '</output>' +
            '<button type="button" data-d="1" aria-label="One more"' + (i.qty >= i.max ? ' disabled' : '') + '>+</button>' +
          '</div>') +
        '</div>' +
        (i.fixed ? '' : '<button class="bkmc__rm" type="button" aria-label="Remove ' + i.name + '">Remove</button>') + '</div>';
    }).join('');
    foot.querySelector('.bkmc__total strong').textContent = bkINR(data.total);
    body.querySelectorAll('.bkmc__item').forEach(function (row) {
      var it = data.items.filter(function (x) { return x.key === row.dataset.key; })[0];
      var busy = function () { row.classList.add('is-busy'); row.querySelectorAll('button').forEach(function (b) { b.disabled = true; }); };
      row.querySelectorAll('.bkmc__qty button').forEach(function (b) {
        b.addEventListener('click', function () {
          busy();
          bkCartChange('update-item', { key: it.key, quantity: it.qty + parseInt(b.dataset.d, 10) });
        });
      });
      var rm = row.querySelector('.bkmc__rm');
      if (rm) rm.addEventListener('click', function () { busy(); bkCartChange('remove-item', { key: it.key }); });
    });
  }
  function bkCartChange(path, body) {
    var go = function () { return bkStore('cart/' + path, body); };
    var done = function (c) { bkRenderMiniCart(bkCartFromStore(c)); bkSyncFragments(); return c; };
    // first change of the visit (or an expired nonce) needs a fresh nonce from a cart read
    return (bkStoreNonce ? go() : bkStore('cart').then(go))
      .catch(function () { return bkStore('cart').then(go); })
      .then(done)
      .catch(function () { return bkRefreshMiniCart(); });
  }
  function bkRefreshMiniCart() {
    return bkStore('cart').then(function (c) { bkRenderMiniCart(bkCartFromStore(c)); }).catch(function () {});
  }
  function bkOpenCart() {
    if (!bkMC) return;
    document.body.classList.add('bkmc-open');
    bkRefreshMiniCart();
    if (window.gsap && !BK_REDUCED) {
      gsap.fromTo(bkMC.querySelector('.bkmc__panel'), { xPercent: 100 }, { xPercent: 0, duration: 0.5, ease: 'power3.out' });
      gsap.fromTo(bkMC.querySelector('.bkmc__back'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35 });
    }
  }
  function bkCloseCart() {
    if (!bkMC) return;
    if (window.gsap && !BK_REDUCED) {
      gsap.to(bkMC.querySelector('.bkmc__panel'), { xPercent: 100, duration: 0.4, ease: 'power3.in' });
      gsap.to(bkMC.querySelector('.bkmc__back'), { autoAlpha: 0, duration: 0.3, onComplete: function () {
        document.body.classList.remove('bkmc-open');
      } });
    } else {
      document.body.classList.remove('bkmc-open');
    }
  }
  function initMiniCart() {
    if (!BKC.miniCart || bkMC) return;
    bkMC = document.createElement('div');
    bkMC.className = 'bkmc';
    bkMC.innerHTML =
      '<div class="bkmc__back"></div>' +
      '<aside class="bkmc__panel" role="dialog" aria-label="Cart">' +
        '<header class="bkmc__head"><h3>Your Cart</h3><button class="bkmc__close" aria-label="Close">&times;</button></header>' +
        '<div class="bkmc__ship"><p class="bkmc__shiptxt"></p><span class="bkmc__shiptrack"><span class="bkmc__shipfill"></span></span></div>' +
        '<div class="bkmc__items"></div>' +
        '<footer class="bkmc__foot">' +
          '<p class="bkmc__total">Subtotal <strong></strong></p>' +
          '<a class="bkmc__checkout" href="/checkout/">Checkout</a>' +
          '<a class="bkmc__viewcart" href="/cart/">View cart</a>' +
        '</footer>' +
      '</aside>';
    document.body.appendChild(bkMC);
    bkTrapScroll(bkMC, '.bkmc__items');
    bkMC.querySelector('.bkmc__close').addEventListener('click', bkCloseCart);
    bkMC.querySelector('.bkmc__back').addEventListener('click', bkCloseCart);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('bkmc-open')) bkCloseCart(); });
    // any cart icon opens OUR drawer, not the theme's (capture phase beats UiCore)
    document.addEventListener('click', function (e) {
      var a = e.target.closest(
        '.elementor-location-header a[href*="cart"], .elementor-location-header a[class*="cart"], ' +
        '.elementor-location-header [class*="menu-cart"] a, .elementor-location-header a[href="#"], .bkm-cart'
      );
      if (!a || e.target.closest('.bk-hacts')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      bkOpenCart();
    }, true);
  }

  /* ---------- shop filters: availability / collection / sort ---------- */
  function initShopFilters() {
    var grid = document.querySelector('.bks-grid');
    var panel = document.querySelector('.bks-panel');
    var toolbar = document.querySelector('.bks-toolbar');
    if (!grid || !panel || !toolbar) return;

    var state = { avail: [], coll: [], sort: 'featured' };
    var order = [].slice.call(grid.querySelectorAll('.bks-card'));
    var count = toolbar.querySelector('.bks-fcount');
    var sortSel = toolbar.querySelector('.bks-sort');
    var filterBtn = toolbar.querySelector('.bks-filterbtn');
    var badge = toolbar.querySelector('.bks-filterbtn__n');
    var applyBtn = panel.querySelector('.bks-panel__apply');
    var empty = document.querySelector('.bks-empty');

    function matches(c) {
      var okA = !state.avail.length || state.avail.indexOf(c.dataset.avail) !== -1;
      var okC = !state.coll.length || state.coll.indexOf(c.dataset.coll) !== -1;
      return okA && okC;
    }
    function shownCount() {
      return order.filter(matches).length;
    }
    function apply(animate) {
      var cards = [].slice.call(grid.querySelectorAll('.bks-card'));
      var sorted = order;
      if (state.sort === 'az') sorted = order.slice().sort(function (a, b) { return (a.dataset.name || '').localeCompare(b.dataset.name || ''); });
      else if (state.sort === 'avail') sorted = order.slice().sort(function (a, b) { return (a.dataset.avail === 'stock' ? 0 : 1) - (b.dataset.avail === 'stock' ? 0 : 1); });
      sorted.forEach(function (c) { grid.appendChild(c); });
      var shown = 0;
      cards.forEach(function (c) {
        var ok = matches(c);
        if (ok) shown++;
        if (ok && c.style.display === 'none' && animate && window.gsap && !BK_REDUCED) {
          c.style.display = '';
          gsap.fromTo(c, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
        } else {
          c.style.display = ok ? '' : 'none';
        }
      });
      var noun = shown + ' Beaklet' + (shown === 1 ? '' : 's');
      if (count) count.textContent = noun;
      applyBtn.textContent = 'Show ' + noun;
      if (empty) empty.hidden = shown > 0;
      var active = state.avail.length + state.coll.length;
      if (badge) { badge.textContent = active; badge.hidden = active === 0; }
      if (window.ScrollTrigger) ScrollTrigger.refresh(); // cards moved: re-measure so the sketch-in reveals fire
    }

    // panel open/close
    function openPanel() { document.body.classList.add('bks-panel-open'); panel.setAttribute('aria-hidden', 'false'); }
    function closePanel() { document.body.classList.remove('bks-panel-open'); panel.setAttribute('aria-hidden', 'true'); }
    filterBtn.addEventListener('click', openPanel);
    panel.querySelector('.bks-panel__close').addEventListener('click', closePanel);
    panel.querySelector('.bks-panel__back').addEventListener('click', closePanel);
    applyBtn.addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });

    // accordion sections
    panel.querySelectorAll('.bks-fsec__h').forEach(function (h) {
      h.addEventListener('click', function () {
        var sec = h.closest('.bks-fsec');
        sec.dataset.open = sec.dataset.open === '1' ? '0' : '1';
      });
    });

    // checkbox filters
    panel.querySelectorAll('.bks-check input').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var f = inp.dataset.f, v = inp.value;
        var arr = state[f];
        var i = arr.indexOf(v);
        if (inp.checked && i === -1) arr.push(v);
        if (!inp.checked && i !== -1) arr.splice(i, 1);
        apply(true);
      });
    });

    // clear filters (panel footer + empty-state button)
    function clearAll() {
      state.avail = []; state.coll = [];
      panel.querySelectorAll('.bks-check input').forEach(function (i) { i.checked = false; });
      apply(true);
    }
    panel.querySelector('.bks-panel__clear').addEventListener('click', clearAll);
    if (empty) empty.querySelector('button').addEventListener('click', clearAll);

    // sort
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; apply(true); });

    apply(false);
  }

  /* ---------- quick view: card overlay button + modal ---------- */
  // one add-to-cart path for quick view, wishlist and checkout undo; posts what the PDP form posts
  function bkAddToCart(p, nib, qty, extra) {
    var fd = new FormData();
    fd.append('product_id', p.addId || p.id);
    fd.append('quantity', qty || 1);
    if (nib) fd.append('bk_nib', nib);
    Object.keys(extra || {}).forEach(function (k) { fd.append(k, extra[k]); });
    return fetch('/?wc-ajax=add_to_cart', { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || res.error) throw new Error('add_to_cart');
        if (res.fragments) bkApplyFragments(res.fragments);
        return res;
      });
  }
  // one tap from a card: add with the Extra fine nib, no picker in between (client 17 Oct, items 10 + 14).
  // The nib can still be chosen on the product page; the cart line names the nib.
  function bkQuickAdd(slug, btn) {
    var p = bkProduct(slug);
    if (!p || btn.dataset.busy) return;
    if (p.pre) { window.location.href = '/product/' + p.slug + '/'; return; } // pre-order pens are not added, they are asked about
    var label = btn.textContent;
    btn.dataset.busy = '1';
    btn.textContent = 'Adding\u2026';
    bkAddToCart(p, 'EF', 1).then(function () {
      btn.textContent = 'Added';
      bkAfterAdd(p.slug, 1);
      setTimeout(function () { btn.textContent = label; delete btn.dataset.busy; }, 1800);
    }).catch(function () { window.location.href = '/product/' + p.slug + '/'; });
  }
  function bkAfterAdd(slug, qty) {
    if (BKC.miniCart && bkMC) { bkOpenCart(); return; }
    bkToast('Added to your cart.', slug, 'cart', '<a href="/cart/">View cart</a><a href="/checkout/" class="alt">Checkout</a>');
    var cur = document.querySelector('.bkm-cart i:not(.bk-ico), .bkt-tab[href="/cart/"] i:not(.bk-ico)');
    bkBumpCartBadges((cur ? parseInt(cur.textContent, 10) || 0 : 0) + qty);
  }
  function bkOpenQuickView(slug, opts) {
    opts = opts || {};
    var p = bkProduct(slug);
    if (!p) return;
    if (p.pre) { window.location.href = '/product/' + p.slug + '/'; return; } // pre-order: the page takes an email, not an order
    var old = document.querySelector('.bkqv');
    if (old) old.remove();
    var qv = document.createElement('div');
    qv.className = 'bkqv';
    qv.innerHTML =
      '<div class="bkqv__panel" role="dialog" aria-modal="true" aria-label="' + p.name + '">' +
        '<button class="bkqv__close" aria-label="Close">&times;</button>' +
        '<div class="bkqv__art" style="background-image:url(\'' + p.cover + '\')">' + (p.img ? '<img src="' + BK_UPLOADS + p.img + '" alt="">' : '') + '</div>' +
        '<div class="bkqv__body">' +
          '<h3>' + p.name + '</h3>' +
          '<p class="bkqv__sub">' + p.sub + '</p>' +
          '<p class="bkqv__price">' + bkPriceHtml(p) + '</p>' +
          '<p class="bkqv__label" id="bkqv-nib">Choose your nib</p>' +
          '<div class="bkqv__nibs" role="radiogroup" aria-labelledby="bkqv-nib">' +
            '<button type="button" role="radio" aria-checked="true" class="on" data-nib="EF">Extra fine</button>' +
            '<button type="button" role="radio" aria-checked="false" data-nib="F">Fine</button>' +
          '</div>' +
          '<div class="bkqv__acts">' +
            '<button class="bkqv__atc" type="button">' + (opts.label || 'Add to cart') + '</button>' +
            '<a class="bkqv__full" href="/product/' + p.slug + '/" data-ink="' + p.ink + '">Full details &rarr;</a>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(qv);
    bkTrapScroll(qv, '.bkqv__panel');
    document.body.classList.add('bkqv-open');
    var close = function () {
      document.body.classList.remove('bkqv-open');
      document.removeEventListener('keydown', esc);
      if (window.gsap && !BK_REDUCED) gsap.to(qv, { autoAlpha: 0, duration: 0.25, onComplete: function () { qv.remove(); } });
      else qv.remove();
    };
    var esc = function (e) { if (e.key === 'Escape') close(); };
    qv.querySelector('.bkqv__close').addEventListener('click', close);
    qv.addEventListener('click', function (e) { if (e.target === qv) close(); });
    document.addEventListener('keydown', esc);
    var nib = 'EF';
    var nibs = qv.querySelectorAll('.bkqv__nibs button');
    nibs.forEach(function (b) {
      b.addEventListener('click', function () {
        nib = b.dataset.nib;
        nibs.forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
      });
    });
    var atc = qv.querySelector('.bkqv__atc');
    atc.addEventListener('click', function () {
      atc.disabled = true; atc.textContent = 'Adding…';
      bkAddToCart(p, nib, 1).then(function () {
        close();
        if (opts.onAdded) opts.onAdded();
        bkAfterAdd(p.slug, 1);
      }).catch(function () { window.location.href = '/product/' + p.slug + '/'; });
    });
    nibs[0].focus();
    if (window.gsap && !BK_REDUCED) {
      gsap.fromTo(qv, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 });
      gsap.fromTo(qv.querySelector('.bkqv__panel'), { y: 30, scale: 0.96 }, { y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.4)' });
    }
  }

  function initQuickView() {
    document.querySelectorAll('.bks-card').forEach(function (card) {
      var slug = bkSlugFromUrl(card.getAttribute('href'));
      if (!slug || card.querySelector('.bk-qv')) return;
      var art = card.querySelector('.bks-card__art') || card;
      var acts = document.createElement('span');
      acts.className = 'bk-cardacts';
      var qv = document.createElement('button');
      qv.className = 'bk-cardact bk-qv';
      qv.type = 'button';
      qv.title = 'Quick view';
      qv.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg><em>Quick view</em>';
      qv.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); bkOpenQuickView(slug); });
      var cmp = document.createElement('button');
      cmp.className = 'bk-cardact bk-cmp' + (bkCmpHas(slug) ? ' on' : '');
      cmp.type = 'button';
      cmp.title = 'Compare';
      cmp.innerHTML = BK_CMP_ICO + '<em>Compare</em>';
      cmp.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var added = bkCmpToggle(slug);
        cmp.classList.toggle('on', bkCmpHas(slug));
        if (added) bkToast('Added to compare', slug, 'plain');
        bkRenderCmpBar();
      });
      acts.appendChild(qv);
      acts.appendChild(cmp);
      art.appendChild(acts);
      var bar = card.querySelector('.bks-card__bar');
      var av = card.dataset.avail;
      if (bar && (av === 'stock' || av === 'pre')) {
        bar.setAttribute('role', 'button');
        bar.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          bkQuickAdd(slug, bar);
        });
      }
    });
  }

  /* ---------- checkout: change your mind without leaving (client report 12 Oct, item 19) ---------- */
  // The checkout block's order summary is read-only. Add a "Back to cart" link and, per item,
  // - qty + and Remove, driven through the block's own cart store so totals update in place.
  function initCheckoutEdit() {
    var root = document.querySelector('.wp-block-woocommerce-checkout');
    if (!root) return;
    var back = document.createElement('a');
    back.className = 'bk-backcart';
    back.href = '/cart/';
    back.innerHTML = '&larr; Back to cart';
    root.parentNode.insertBefore(back, root);
    var start = function () {
      var d = window.wp && window.wp.data;
      if (!d || !d.select('wc/store/cart')) return;
      var store = function () { return d.dispatch('wc/store/cart'); };
      var items = function () { return (d.select('wc/store/cart').getCartData() || {}).items || []; };
      var paint = function () {
        var rows = document.querySelectorAll('.wc-block-components-order-summary-item');
        var list = items();
        if (rows.length !== list.length) return;
        rows.forEach(function (row, n) {
          var it = list[n];
          var ctl = row.querySelector('.bk-coctl');
          if (ctl && ctl.dataset.key === it.key && ctl.dataset.qty === String(it.quantity)) return;
          if (ctl) ctl.remove();
          ctl = document.createElement('div');
          ctl.className = 'bk-coctl';
          ctl.dataset.key = it.key;
          ctl.dataset.qty = it.quantity;
          var max = it.quantity_limits ? it.quantity_limits.maximum : 99;
          ctl.innerHTML =
            '<span class="bkmc__qty" role="group" aria-label="Quantity">' +
              '<button type="button" data-d="-1" aria-label="One less"' + (it.quantity <= 1 ? ' disabled' : '') + '>&minus;</button>' +
              '<output>' + it.quantity + '</output>' +
              '<button type="button" data-d="1" aria-label="One more"' + (it.quantity >= max ? ' disabled' : '') + '>+</button>' +
            '</span>' +
            '<button type="button" class="bk-coctl__rm">Remove</button>';
          (row.querySelector('.wc-block-components-order-summary-item__description') || row).appendChild(ctl);
          ctl.querySelectorAll('[data-d]').forEach(function (b) {
            b.addEventListener('click', function () {
              ctl.classList.add('is-busy');
              store().changeCartItemQuantity(it.key, it.quantity + parseInt(b.dataset.d, 10));
            });
          });
          ctl.querySelector('.bk-coctl__rm').addEventListener('click', function () {
            ctl.classList.add('is-busy');
            var nibRow = (it.item_data || []).filter(function (x) { return /nib/i.test(x.name || x.key || ''); })[0];
            var nibVal = nibRow ? (nibRow.value || nibRow.display || '') : '';
            var undo = { p: { id: it.id }, nib: /extra/i.test(nibVal) ? 'EF' : (/fine/i.test(nibVal) ? 'F' : ''), qty: it.quantity, name: it.name };
            Promise.resolve(store().removeItemFromCart(it.key)).then(function () {
              bkToast('Removed from your order', null, 'plain', '<button type="button" class="bk-undo">Undo</button>');
              var u = document.querySelector('.bk-toast .bk-undo');
              if (u) u.addEventListener('click', function () {
                u.disabled = true;
                bkAddToCart(undo.p, undo.nib, undo.qty).then(function () {
                  var m = d.select('wc/store/payment') && d.select('wc/store/payment').getActivePaymentMethod();
                  // re-read the cart into the checkout block (same Store API callback the COD fee uses)
                  if (window.wc && wc.blocksCheckout && wc.blocksCheckout.extensionCartUpdate) {
                    wc.blocksCheckout.extensionCartUpdate({ namespace: 'beaklet-pay', data: { method: m || '' } });
                  } else { window.location.reload(); }
                  var t = document.querySelector('.bk-toast'); if (t) t.remove();
                }).catch(function () { window.location.reload(); });
              });
            });
          });
        });
      };
      var queued = false;
      var schedule = function () { if (queued) return; queued = true; setTimeout(function () { queued = false; paint(); }, 60); };
      new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
      d.subscribe(schedule);
      schedule();
    };
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  }

  /* ---------- every email box: a real address or an inline note (client report 12 Oct, item 23) ---------- */
  // Browsers accept "name@host"; WordPress, WooCommerce and CF7 reject it on the server. Catch it here
  // first so the visitor sees why. The checkout block already validates its own email field.
  function initEmailCheck() {
    var RX = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/;
    var MSG = 'Enter a valid email address, like name@example.com.';
    var skip = function (i) { return !i || i.tagName !== 'INPUT' || i.type !== 'email' || i.closest('.wp-block-woocommerce-checkout, .wp-block-woocommerce-cart'); };
    var check = function (i) {
      var v = i.value.trim();
      var ok = !v || RX.test(v);
      var tip = i.parentNode.querySelector('.bk-email-tip');
      i.classList.toggle('bk-email-bad', !ok);
      i.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (ok) { if (tip) tip.remove(); return true; }
      if (!tip) {
        tip = document.createElement('span');
        tip.className = 'bk-email-tip';
        tip.setAttribute('role', 'alert');
        tip.id = 'bk-et-' + Math.random().toString(36).slice(2, 8);
        tip.textContent = MSG;
        i.insertAdjacentElement('afterend', tip);
        i.setAttribute('aria-describedby', tip.id);
      }
      return false;
    };
    document.addEventListener('blur', function (e) { if (!skip(e.target)) check(e.target); }, true);
    document.addEventListener('input', function (e) { if (!skip(e.target) && e.target.classList.contains('bk-email-bad')) check(e.target); }, true);
    document.addEventListener('submit', function (e) {
      var bad = null;
      [].forEach.call(e.target.querySelectorAll('input[type="email"]'), function (i) { if (!skip(i) && !check(i) && !bad) bad = i; });
      if (bad) { e.preventDefault(); e.stopImmediatePropagation(); bad.focus(); }
    }, true);
  }

  /* ---------- footer: refund & returns link ---------- */
  // The footer phone is still a placeholder ("91 9XXXXXXXXX") but its href is a real,
  // dialable number (tel:+919000000000) that belongs to nobody. Strip the link until a
  // genuine number exists so a visitor cannot call a stranger from our footer.
  function bkNeutralisePlaceholderTel() {
    document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
      var digits = (a.getAttribute('href') || '').replace(/[^0-9]/g, '');
      var placeholder = /X/i.test(a.textContent) || /^(\d)\1{6,}$/.test(digits.slice(-10)) || /0{7,}/.test(digits);
      if (!placeholder) return;
      var span = document.createElement('span');
      span.className = 'bk-tel-placeholder';
      span.textContent = a.textContent;
      a.parentNode.replaceChild(span, a);
    });
  }

  // an empty cart should not shout a badge; the count only appears once it means something
  function bkSyncCartBadge() {
    document.querySelectorAll('.elementor-menu-cart__toggle_button .elementor-button-icon-qty').forEach(function (b) {
      var n = parseInt((b.textContent || '').replace(/[^0-9]/g, ''), 10) || 0;
      b.classList.toggle('bk-qty-zero', n === 0);
    });
    document.querySelectorAll('.bk-wishcount').forEach(function (b) {
      var n = parseInt((b.textContent || '').replace(/[^0-9]/g, ''), 10) || 0;
      if (n === 0) { b.hidden = true; }
    });
  }

  // Checkout block keeps old totals when the payment method changes. Send the method to the
  // 'beaklet-pay' Store API callback (beaklet-brand.php) so the COD fee appears or drops.
  function initPayFee() {
    window.addEventListener('load', function () {
      var d = window.wp && window.wp.data, bc = window.wc && window.wc.blocksCheckout;
      if (!d || !bc || !bc.extensionCartUpdate || !d.select('wc/store/payment')) return;
      var last;
      d.subscribe(function () {
        var m = d.select('wc/store/payment').getActivePaymentMethod();
        if (!m || m === last) return;
        last = m;
        bc.extensionCartUpdate({ namespace: 'beaklet-pay', data: { method: m } });
      });
    });
  }

  function initFooterLinks() {
    bkNeutralisePlaceholderTel();
    var prev = document.querySelector('.elementor-location-footer a[href*="terms"]');
    if (!prev) return;
    [['/refund-and-returns/', 'Refund &amp; Returns'], ['/shipping-policy/', 'Shipping Policy']].forEach(function (l) {
      var have = document.querySelector('.elementor-location-footer a[href*="' + l[0] + '"]');
      if (have) { prev = have; return; }
      var li = prev.closest('li');
      var a = document.createElement('a');
      a.href = l[0];
      // same span as the Elementor items, so it takes the footer link colour
      a.innerHTML = '<span class="elementor-icon-list-text">' + l[1] + '</span>';
      if (li && li.parentNode) {
        var nli = li.cloneNode(false);
        nli.appendChild(a);
        li.parentNode.insertBefore(nli, li.nextSibling);
      } else {
        prev.parentNode.insertBefore(a, prev.nextSibling);
      }
      prev = a;
    });
  }

  /* ---------- shared 3D pen helpers ---------- */
  function bkPenBase() {
    var s = document.querySelector('script[src*="beaklet.js"]');
    return s ? s.src.split('beaklet.js')[0] : '';
  }
  // 4 Nov (client item 12): one baked GLB per edition. Android AR (Scene Viewer) loads the file itself, not our
  // recolour, so every pen showed the same default colours in AR.
  // 11 Nov: pen-v4-<city>.glb = the client's own files (colours painted in the file; bkDressPen finds none of
  // its material names there and leaves them alone). pen-v2.glb stays for the one-ink fallback.
  function bkPenSrc(base, look) {
    var city = look.replace('beaklet-', '').replace('-edition', '');
    // 30 Nov change 3: the client's final v18 files for the launched pens
    if (['hornbill', 'kyoto', 'santorini'].indexOf(city) !== -1) return base + 'models/pen-v5-' + city + '.glb';
    return base + 'models/' + (BK_PEN[look] ? 'pen-v4-' + city + '.glb' : 'pen-v2.glb');
  }
  // 9 Dec: an Elementor widget can point a viewer at the product's own .glb (data-bk-glb on the element or an ancestor)
  function bkGlbFor(el) { var a = el && el.closest('[data-bk-glb]'); return (a && a.getAttribute('data-bk-glb')) || ''; }
  function bkLoadModelViewer(base, cb) {
    if (window.customElements && customElements.get('model-viewer')) { cb(); return; }
    var sc = document.createElement('script');
    sc.type = 'module';
    sc.src = base + 'vendor/model-viewer.min.js';
    sc.onload = cb;
    document.head.appendChild(sc);
  }
  /* edition palettes: hexes from the client colour deck (29 Sep 2026), assigned part by part
     from the deck's pen pictures. chrome = polished metal clip. A part left out keeps the
     model's own finish (silver band and rings, gold and steel nib, black feed). */
  var BK_PEN = {
    'beaklet-hornbill':          { cap: 'F6EAD3', barrel: '000000', clip: 'FFC72C', top: 'FFC72C', end: 'FFB100', grip: 'FFB100' },
    'beaklet-mumbai':            { cap: 'FFD300', barrel: '1A1A1A', clip: '1A1A1A', top: 'FFD300', end: 'FFB100', grip: 'FFB100', band: 'C0C0C0' },
    'beaklet-kyoto':             { cap: 'F6EAD3', barrel: '101820', clip: 'F5DADF', top: 'F5DADF', end: 'F5DADF', grip: 'EAD4D9' }, // 4 Nov: the clip is the deck's pink; silver is only the ring
    'beaklet-athens':            { cap: 'F2F0EB', barrel: '9BA17B', clip: 'A89F91', top: 'F2F0EB', end: 'F2F0EB', grip: 'A37E2C', chrome: 1 },
    'beaklet-marrakech':         { cap: '9F4528', barrel: 'C0A561', clip: 'C0A561', top: '9F4528', end: '9F4528', grip: '4B2A18', trim: 'B77E37' },
    'beaklet-miami':             { cap: 'FCAFC0', barrel: '7FE0D0', clip: 'F6F6F6', top: 'FCAFC0', end: 'FF8DA1', grip: 'FF8DA1', band: 'F6F6F6', chrome: 1 },
    'beaklet-cartagena-edition': { cap: 'FAC651', barrel: '597A7C', clip: '992942', top: 'FAC651', end: '992942', grip: 'D7636D' },
    // 4 Nov: Santorini sampled from the client catalogue photo (deck says IN PROCESS). The barrel mesh has no
    // UVs so it cannot fade; the photo is turquoise above the ring and ivory below it, which is cap + barrel here.
    'beaklet-santorini':         { cap: '46B7B3', barrel: 'FDE7AD', clip: '3C9D99', top: '46B7B3', end: 'EDD9A2', grip: '172628', gripAlpha: 0.55 }
  };
  // material names inside models/pen-v2.glb -> palette part
  var BK_PEN_PART = { 'Primary Colour': 'cap', 'Secondary Colour': 'barrel', 'Clip': 'clip', 'Cap Top': 'top', 'Barrel End': 'end',
    'Grip': 'grip', 'Band': 'band', 'Band Trim': 'trim', 'Nib': 'nib', 'Nib Titanium': 'nib' };
  // look = an edition slug from BK_PEN, or one ink hex (whole body in that ink, brass trim)
  function bkDressPen(mv, look) {
    try {
      var p = BK_PEN[look];
      if (!p) {
        var ink = look || '#2C45C4', brass = 'E6D094'; // brass trim
        p = { cap: ink, barrel: ink, top: ink, end: ink, grip: '616165', clip: brass, band: brass, trim: brass, nib: brass, chrome: 1 };
      }
      mv.model.materials.forEach(function (m) {
        var part = BK_PEN_PART[m.name], hex = p[part], pbr = m.pbrMetallicRoughness;
        if (!part) return;
        var metal = /band|trim|nib/.test(part) || (part === 'clip' && p.chrome);
        if (hex) {
          // hex is sRGB; baseColorFactor wants linear, else colours wash out pastel
          var rgb = [0, 2, 4].map(function (i) { return Math.pow(parseInt(hex.replace('#', '').substr(i, 2), 16) / 255, 2.2); });
          // 4 Nov: the grip is a tinted ink window in every catalogue photo, so it can be see-through
          var a = part === 'grip' ? (p.gripAlpha || 0.55) : 1;
          if (a < 1 && m.setAlphaMode) m.setAlphaMode('BLEND');
          pbr.setBaseColorFactor([rgb[0], rgb[1], rgb[2], a]);
        }
        // finish: [metallic, roughness, clearcoat]. Metal polished, resin body lacquered,
        // grip satin: at 0.34 roughness the grip mirrored the studio light as a hot spot
        var f = metal ? [1, 0.2, 0] : part === 'grip' ? [0, 0.62, 0] : [0, 0.28, 1];
        pbr.setMetallicFactor(f[0]);
        pbr.setRoughnessFactor(f[1]);
        if (m.setClearcoatFactor) { m.setClearcoatFactor(f[2]); m.setClearcoatRoughnessFactor(0.08); }
      });
    } catch (e) {}
  }

  /* ---------- no widows: last two words of every text block share a line ---------- */
  function initNoWidows() {
    document.querySelectorAll('main p, main li, main h1, main h2, main h3, main h4, .bkh-spec2__item span, [data-elementor-type="footer"] p').forEach(function (el) {
      if (el.textContent.trim().split(/\s+/).length < 4) return;
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, last = null;
      while ((n = w.nextNode())) { if (/\S/.test(n.nodeValue)) last = n; }
      if (last) last.nodeValue = last.nodeValue.replace(/\s+(\S+\s*)$/, '\u00a0$1');
    });
  }

  /* ---------- homepage feature section: the pen itself gives the tour ---------- */
  function initSpec3D() {
    var pen = document.querySelector('.bkh-spec2__pen');
    var grid = document.querySelector('.bkh-spec2');
    if (!pen || !grid) return;
    var base = bkPenBase();
    if (!base) return;
    var img = pen.querySelector('img');
    var glb = bkGlbFor(pen);
    // data-bk-tour="off": a 3D file that is not our pen shape, so the six part close-ups would point at nothing
    var tourOff = !!pen.closest('[data-bk-tour="off"]');
    if (tourOff) grid.querySelectorAll('.bkh-spec2__item').forEach(function (it) { it.style.display = 'none'; });

    // callout order in the DOM: beak clip, nib, feed | barrel, grip section, cap
    // pen-v2.glb lies along z: barrel end -0.071m, nib tip +0.071m, cap pulled off in line
    // at +0.074..+0.148m, clip on top (+y) with the beak hooking to +x
    var VIEWS = [
      { target: '0.005m 0.011m 0.118m', orbit: '55deg 55deg 0.13m' },  // beak clip, from its hooked side
      { target: '0m 0.003m 0.055m', orbit: '75deg 45deg 0.085m' },     // nib, engraved face up
      { target: '0m 0m 0.055m', orbit: '-70deg 110deg 0.085m' },       // feed: the fins under the nib
      { target: '0m 0m -0.03m', orbit: '110deg 72deg 0.17m' },         // barrel: side profile down to the end cap
      { target: '0m 0m 0.036m', orbit: '75deg 70deg 0.1m' },           // grip section: between the band and the nib
      { target: '0.003m 0.002m 0.113m', orbit: '35deg 68deg 0.16m' },  // cap and its logo top
    ];
    // 0.42m is the closest framing that never clips the 220mm pen-plus-cap at any auto-rotate angle
    var HOME = { target: 'auto auto auto', orbit: '65deg 76deg 0.3m' }; // 28 Oct: 0.42m left the pen small in the band // 65deg = three-quarter side view; the pen lies along z, so small angles look down its length

    var booted = false, idleTimer = null;
    function boot() {
      if (booted) return;
      booted = true;
      bkLoadModelViewer(base, function () {
        var mv = document.createElement('model-viewer');
        mv.className = 'bkh-spec2__mv';
        mv.setAttribute('src', glb || bkPenSrc(base, 'beaklet-hornbill'));
        mv.setAttribute('camera-controls', '');
        mv.setAttribute('disable-zoom', '');
        // the default minimum radius (2.2x the model's bounding sphere, 0.24m here) would clamp every closeup in VIEWS
        if (!tourOff) mv.setAttribute('min-camera-orbit', 'auto auto 0.06m');
        mv.setAttribute('auto-rotate', '');
        mv.setAttribute('auto-rotate-delay', '0');
        mv.setAttribute('rotation-per-second', '10deg');
        mv.setAttribute('exposure', '1');
        mv.setAttribute('tone-mapping', 'neutral'); // colours match the client hex codes (17 Oct)
        mv.setAttribute('shadow-intensity', '0.55');
        mv.setAttribute('interaction-prompt', 'none');
        mv.setAttribute('camera-orbit', tourOff ? '65deg 76deg auto' : HOME.orbit); // other shapes: model-viewer frames them itself
        if (img && img.src) mv.setAttribute('poster', img.src);
        mv.addEventListener('load', function () {
          if (!glb) bkDressPen(mv, 'beaklet-hornbill'); // the flagship wears The Hornbill palette
          pen.classList.add('bkh-spec2__pen--3d');
          if (img) img.style.display = 'none';
        });
        // hide the flat placeholder the moment the viewer is in the DOM. Waiting for
        // the 'load' event left both visible if that event was slow or missed.
        if (img) img.style.display = 'none';
        pen.classList.add('bkh-spec2__pen--3d');
        pen.insertBefore(mv, pen.firstChild);

        var items = grid.querySelectorAll('.bkh-spec2__item');
        function focusView(i) {
          mv.removeAttribute('auto-rotate');
          mv.cameraTarget = VIEWS[i].target;
          // VIEWS azimuths are for the unturned pen: add however far auto-rotate has spun it,
          // or the same detail is shown from a different side on every tap
          var o = VIEWS[i].orbit.split(' ');
          mv.cameraOrbit = (parseFloat(o[0]) + (mv.turntableRotation || 0) * 180 / Math.PI) + 'deg ' + o[1] + ' ' + o[2];
          items.forEach(function (it, j) { it.classList.toggle('on', j === i); });
          clearTimeout(idleTimer);
          idleTimer = setTimeout(function () {
            items.forEach(function (it) { it.classList.remove('on'); });
            mv.cameraTarget = HOME.target;
            mv.cameraOrbit = HOME.orbit;
            setTimeout(function () { mv.setAttribute('auto-rotate', ''); }, 1200);
          }, 7000);
        }
        if (!tourOff) items.forEach(function (it, i) {
          it.addEventListener('click', function () { focusView(i); });
        });
      });
    }
    new IntersectionObserver(function (en, io) {
      if (en[0].isIntersecting) { io.disconnect(); boot(); }
    }, { rootMargin: '400px' }).observe(pen);
  }

  /* ---------- PDP 3D pen: the live model IS the main product view ---------- */
  function initPen3D() {
    var stage = document.querySelector('.bkp-hero__stage');
    var main = document.querySelector('main.bkp');
    if (!stage || !main || main.hasAttribute('data-no3d')) return;
    var base = bkPenBase();
    if (!base) return;
    var ink = getComputedStyle(main).getPropertyValue('--bk-page-ink').trim() || '#2C45C4';
    // each edition wears its own palette; a product without one falls back to its page ink
    var look = bkSlugFromUrl(window.location.pathname + '/');
    if (!BK_PEN[look]) look = ink;
    var glb = bkGlbFor(stage); // the product's own 3D file wins; it carries its colours, so no recolour

    /* inline viewer replaces the static hero shot once loaded */
    var mainImg = document.getElementById('bkp-main-img');
    bkLoadModelViewer(base, function () {
      var imv = document.createElement('model-viewer');
      imv.className = 'bkp-mv';
      imv.setAttribute('src', glb || bkPenSrc(base, look));
      imv.setAttribute('camera-controls', '');
      imv.setAttribute('disable-zoom', '');
      imv.setAttribute('auto-rotate', '');
      imv.setAttribute('auto-rotate-delay', '2500');
      imv.setAttribute('rotation-per-second', '12deg');
      imv.setAttribute('exposure', '1');
      imv.setAttribute('tone-mapping', 'neutral'); // colours match the client hex codes (17 Oct)
      imv.setAttribute('shadow-intensity', '0.6');
      imv.setAttribute('interaction-prompt', 'none');
      imv.setAttribute('camera-orbit', '65deg 78deg auto');
      imv.addEventListener('load', function () {
        if (!glb) bkDressPen(imv, look);
        stage.classList.add('bk3d-live');
        var w = document.getElementById('bkp-wire');
        if (w) w.style.display = 'none';
      });
      stage.appendChild(imv);
    });

    /* thumbs: a 360 chip up front; picking a photo drops back to stills */
    var thumbs = document.querySelector('.bkp-hero__thumbs');
    if (thumbs) {
      var t3 = document.createElement('button');
      t3.type = 'button';
      t3.className = 'bkp-thumb bkp-thumb--3d on';
      t3.innerHTML = '<span>360&deg;</span>';
      thumbs.insertBefore(t3, thumbs.firstChild);
      t3.addEventListener('click', function () {
        thumbs.querySelectorAll('.bkp-thumb').forEach(function (x) { x.classList.remove('on'); });
        t3.classList.add('on');
        stage.classList.add('bk3d-live');
      });
      thumbs.addEventListener('click', function (e) {
        var t = e.target.closest('.bkp-thumb');
        if (t && t !== t3) { stage.classList.remove('bk3d-live'); t3.classList.remove('on'); }
      });
    }

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bk3d-open';
    btn.textContent = 'Fullscreen · AR';
    stage.appendChild(btn);

    var ov = null;
    function dressModel(mv) {
      if (!glb) bkDressPen(mv, look);
    }
    function boot() {
      var mv = document.createElement('model-viewer');
      mv.setAttribute('src', glb || bkPenSrc(base, look));
      mv.setAttribute('camera-controls', '');
      mv.setAttribute('auto-rotate', '');
      mv.setAttribute('exposure', '1');
      mv.setAttribute('tone-mapping', 'neutral'); // colours match the client hex codes (17 Oct)
      mv.setAttribute('shadow-intensity', '0.7');
      mv.setAttribute('interaction-prompt', 'none');
      mv.setAttribute('ar', '');
      mv.setAttribute('ar-modes', 'webxr scene-viewer quick-look');
      mv.addEventListener('load', function () { dressModel(mv); });
      ov.querySelector('.bk3d__panel').appendChild(mv);
    }
    function close() { document.body.classList.remove('bk3d-on'); }
    btn.addEventListener('click', function () {
      if (!ov) {
        ov = document.createElement('div');
        ov.className = 'bk3d';
        ov.innerHTML = '<div class="bk3d__panel"><button class="bk3d__close" aria-label="Close">&times;</button>' +
          '<div class="bk3d__hint">Drag to spin. Pinch or scroll to zoom.</div></div>';
        document.body.appendChild(ov);
        ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
        ov.querySelector('.bk3d__close').addEventListener('click', close);
        if (window.customElements && customElements.get('model-viewer')) boot();
        else {
          var sc = document.createElement('script');
          sc.type = 'module';
          sc.src = base + 'vendor/model-viewer.min.js';
          sc.onload = boot;
          document.head.appendChild(sc);
        }
      }
      document.body.classList.add('bk3d-on');
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------- "dip your pen" intro gate v2: liquid ink, metal nib, film grain ---------- */
  function initInkGate() {
    if (!BKC.gate) return;
    if (!document.querySelector('.bkw-hero--stroke, .bklp')) return;
    var force = window.location.search.indexOf('gate') !== -1;
    if (!force && sessionStorage.getItem('bkGate')) return;
    if (BK_REDUCED || !window.gsap) return;

    var city = BKLP_SCENES[Math.floor(Math.random() * BKLP_SCENES.length)];
    var INK = city.ink;
    var vw = window.innerWidth, vh = window.innerHeight;

    var ov = document.createElement('div');
    ov.className = 'bkig';
    ov.style.setProperty('--ink', INK);
    ov.innerHTML =
      // gooey filter for liquid merging
      '<svg width="0" height="0" style="position:absolute"><defs>' +
        '<filter id="bkig-goo"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/>' +
        '<feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -11"/></filter>' +
        '<linearGradient id="bkig-metal" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#7c8090"/><stop offset="0.22" stop-color="#e8eaf1"/>' +
          '<stop offset="0.5" stop-color="#b9bdcb"/><stop offset="0.78" stop-color="#e2e4ec"/>' +
          '<stop offset="1" stop-color="#70747f"/></linearGradient>' +
        '<linearGradient id="bkig-glass" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="rgba(255,255,255,.14)"/><stop offset="1" stop-color="rgba(255,255,255,.02)"/></linearGradient>' +
      '</defs></svg>' +
      '<div class="bkig__grain" aria-hidden="true"></div>' +
      '<div class="bkig__dust" aria-hidden="true"></div>' +
      '<span class="bkig__brand">B E A K L E T</span>' +
      '<button class="bkig__skip" type="button">Skip intro</button>' +
      '<div class="bkig__copy">' +
        '<p class="bkig__line">Pick up a Beaklet.</p>' +
        '<p class="bkig__hint"><i></i>Let&rsquo;s see where this goes.<i></i></p>' +
      '</div>' +
      // the well: cut glass + liquid ink (gooey)
      '<div class="bkig__wellwrap">' +
        '<div class="bkig__pool" style="filter:url(#bkig-goo)">' +
          '<span class="bkig__poolcore"></span>' +
        '</div>' +
        '<svg class="bkig__well" viewBox="0 0 220 150" aria-hidden="true">' +
          '<path d="M38,52 Q30,118 74,134 Q110,146 146,134 Q190,118 182,52" fill="url(#bkig-glass)" stroke="rgba(240,240,248,.55)" stroke-width="2"/>' +
          '<path d="M52,60 Q50,106 84,122" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="3" stroke-linecap="round"/>' +
          '<ellipse cx="110" cy="52" rx="72" ry="17" fill="none" stroke="rgba(240,240,248,.75)" stroke-width="2.5"/>' +
          '<ellipse class="bkig__surface" cx="110" cy="54" rx="56" ry="11"/>' +
          '<ellipse class="bkig__gleam" cx="92" cy="51" rx="17" ry="3.5"/>' +
          '<ellipse class="bkig__ring bkig__ring1" cx="110" cy="54" rx="56" ry="11"/>' +
          '<ellipse class="bkig__ring bkig__ring2" cx="110" cy="54" rx="56" ry="11"/>' +
          '<ellipse cx="110" cy="141" rx="58" ry="6" fill="rgba(0,0,0,.45)"/>' +
        '</svg>' +
      '</div>' +
      // the nib: machined metal
      '<div class="bkig__nib">' +
        '<svg viewBox="0 0 90 150" aria-hidden="true">' +
          '<path class="bkig__nibbody" d="M45,146 L21,88 C14,58 21,26 45,5 C69,26 76,58 69,88 Z" fill="url(#bkig-metal)"/>' +
          '<path d="M45,146 L21,88 C14,58 21,26 45,5" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.2"/>' +
          '<path d="M45,146 L69,88 C76,58 69,26 45,5" fill="none" stroke="rgba(20,21,26,.5)" stroke-width="1.2"/>' +
          '<path class="bkig__coat" d="M45,146 L21,88 C14,58 21,26 45,5 C69,26 76,58 69,88 Z"/>' +
          '<line x1="45" y1="146" x2="45" y2="60" stroke="#3a3d47" stroke-width="2.2"/>' +
          '<circle cx="45" cy="54" r="5.5" fill="#3a3d47"/>' +
          '<circle cx="45" cy="54" r="5.5" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/>' +
          '<path d="M31,34 Q45,26 59,34" fill="none" stroke="rgba(70,74,86,.6)" stroke-width="1.4"/>' +
          '<path class="bkig__sheen" d="M45,146 L21,88 C14,58 21,26 45,5 C69,26 76,58 69,88 Z"/>' +
        '</svg>' +
        '<span class="bkig__nibshadow"></span>' +
      '</div>' +
      '<div class="bkig__drips" style="filter:url(#bkig-goo)"></div>' +
      '<canvas class="bkig__flood"></canvas>';
    document.body.appendChild(ov);
    document.body.classList.add('bkg-open');

    var nib = ov.querySelector('.bkig__nib');
    var nibShadow = ov.querySelector('.bkig__nibshadow');
    var wellwrap = ov.querySelector('.bkig__wellwrap');
    var drips = ov.querySelector('.bkig__drips');
    var canvas = ov.querySelector('.bkig__flood');
    var done = false, autoTimer = null, armed = false, moves = 0;
    setTimeout(function () { armed = true; }, 700);

    /* --- entrance choreography --- */
    gsap.set(nib, { x: vw / 2 - 27, y: vh * 0.44, rotation: 0, transformOrigin: '50% 20%' });
    var intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    intro.fromTo(ov, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 })
      .fromTo('.bkig__brand', { autoAlpha: 0, letterSpacing: '1.2em' }, { autoAlpha: 0.55, letterSpacing: '0.6em', duration: 1.4 }, 0.2)
      .fromTo('.bkig__line', { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -5% -20% 0)', duration: 1.5, ease: 'power2.inOut' }, 0.55)
      .fromTo('.bkig__hint', { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 1.6)
      .fromTo(wellwrap, { autoAlpha: 0, y: 34, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1.1, ease: 'back.out(1.4)' }, 0.8)
      .fromTo(nib, { autoAlpha: 0, y: vh * 0.38 }, { autoAlpha: 1, y: vh * 0.44, duration: 1, ease: 'power2.out' }, 1.2)
      .fromTo('.bkig__skip', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 2);
    // liquid idles: surface breathes, gleam wanders
    gsap.to('.bkig__surface', { attr: { ry: 12.5 }, duration: 2.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    gsap.to('.bkig__gleam', { attr: { cx: 126 }, duration: 5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    gsap.to('.bkig__poolcore', { scaleX: 1.06, duration: 2.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    var bob = gsap.to(nib, { y: '+=12', duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2.3 });

    /* --- nib follows pointer with velocity tilt --- */
    var lastX = vw / 2, lastT = performance.now();
    var qx = gsap.quickTo(nib, 'x', { duration: 0.32, ease: 'power2.out' });
    var qy = gsap.quickTo(nib, 'y', { duration: 0.32, ease: 'power2.out' });
    var qr = gsap.quickTo(nib, 'rotation', { duration: 0.5, ease: 'power2.out' });

    function spawnDrip(x, y, big) {
      var d = document.createElement('span');
      d.className = 'bkig__drip';
      var s = big ? 14 + Math.random() * 10 : 6 + Math.random() * 7;
      d.style.width = d.style.height = s + 'px';
      d.style.left = x + 'px'; d.style.top = y + 'px';
      drips.appendChild(d);
      gsap.to(d, {
        x: (Math.random() - 0.5) * (big ? 90 : 46),
        y: -(20 + Math.random() * (big ? 70 : 36)),
        duration: 0.34 + Math.random() * 0.2,
        ease: 'power2.out',
        onComplete: function () {
          gsap.to(d, { y: '+=' + (60 + Math.random() * 50), scaleX: 0.7, duration: 0.5 + Math.random() * 0.3, ease: 'power2.in',
            onComplete: function () { d.remove(); } });
        },
      });
    }

    /* --- the flood: spring-physics liquid wave --- */
    function flood(onCovered) {
      canvas.width = vw; canvas.height = vh;
      canvas.style.display = 'block';
      var ctx = canvas.getContext('2d');
      var N = 72, pts = [], i;
      for (i = 0; i <= N; i++) pts.push({ y: vh + 60, v: 0 });
      var state = { level: vh + 60 };
      var drops = [];
      var t0 = performance.now(), raf;
      function frame() {
        var t = (performance.now() - t0) / 1000;
        var covered = state.level <= -90;
        for (i = 0; i <= N; i++) {
          var p = pts[i];
          var wob = Math.sin(t * 5 + i * 0.5) * 16 + Math.sin(t * 8.3 - i * 0.8) * 8;
          var target = state.level + wob;
          p.v += (target - p.y) * 0.06;
          p.v *= 0.9;
          p.y += p.v;
        }
        // neighbor coupling for liquid cohesion
        for (var pass = 0; pass < 2; pass++) {
          for (i = 1; i < N; i++) pts[i].y += ((pts[i - 1].y + pts[i + 1].y) / 2 - pts[i].y) * 0.28;
        }
        ctx.clearRect(0, 0, vw, vh);
        ctx.beginPath();
        ctx.moveTo(0, vh + 2);
        ctx.lineTo(0, pts[0].y);
        for (i = 1; i <= N; i++) {
          var x0 = ((i - 1) / N) * vw, x1 = (i / N) * vw;
          ctx.quadraticCurveTo(x0, pts[i - 1].y, (x0 + x1) / 2, (pts[i - 1].y + pts[i].y) / 2);
        }
        ctx.lineTo(vw, vh + 2);
        ctx.closePath();
        ctx.fillStyle = INK;
        ctx.fill();
        // glossy meniscus
        ctx.beginPath();
        for (i = 0; i <= N; i++) {
          var x = (i / N) * vw;
          if (i === 0) ctx.moveTo(x, pts[i].y + 3); else ctx.lineTo(x, pts[i].y + 3);
        }
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // splash droplets above the rising edge
        if (!covered && Math.random() < 0.3 && state.level < vh) {
          var sx = Math.random() * vw;
          drops.push({ x: sx, y: state.level + Math.sin(t * 5) * 10, vx: (Math.random() - 0.5) * 3, vy: -(4 + Math.random() * 5), r: 3 + Math.random() * 6 });
        }
        ctx.fillStyle = INK;
        drops.forEach(function (dp) {
          dp.vy += 0.35; dp.x += dp.vx; dp.y += dp.vy;
          ctx.beginPath(); ctx.arc(dp.x, dp.y, dp.r, 0, 7); ctx.fill();
        });
        if (!covered) raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      gsap.to(state, { level: -100, duration: 1.7, ease: 'power2.inOut', onComplete: function () {
        setTimeout(onCovered, 120);
      } });
    }

    function finish(withCity) {
      sessionStorage.setItem('bkGate', '1');
      gsap.to(ov, { yPercent: -100, duration: 0.9, ease: 'power4.inOut', delay: 0.1, onComplete: function () {
        ov.remove();
        document.body.classList.remove('bkg-open');
        if (withCity && bkStrokeJump) bkStrokeJump(city.key);
      } });
    }

    function dip() {
      if (done) return;
      done = true;
      clearTimeout(autoTimer);
      bob.kill();
      var wr = ov.querySelector('.bkig__well').getBoundingClientRect();
      var mouthX = wr.left + wr.width / 2;
      var mouthY = wr.top + wr.height * 0.36;
      var tl = gsap.timeline();
      // anticipation: lift, then plunge
      tl.to(nib, { x: mouthX - 27, y: mouthY - 150, rotation: 0, duration: 0.5, ease: 'power2.inOut' })
        .to(nib, { y: mouthY - 168, duration: 0.22, ease: 'power2.out' })
        .to(nib, { y: mouthY - 118, duration: 0.18, ease: 'power3.in' })
        // splash + rings
        .add(function () {
          for (var i = 0; i < 7; i++) spawnDrip(mouthX + (Math.random() - 0.5) * 40, mouthY, i < 2);
          try { if (typeof bkTick === 'function') bkTick(); } catch (e) {}
        })
        .fromTo('.bkig__ring1', { attr: { rx: 20, ry: 4 }, opacity: 0.9 }, { attr: { rx: 62, ry: 13 }, opacity: 0, duration: 0.8, ease: 'power2.out' }, '<')
        .fromTo('.bkig__ring2', { attr: { rx: 12, ry: 2.5 }, opacity: 0.9 }, { attr: { rx: 54, ry: 11 }, opacity: 0, duration: 0.9, ease: 'power2.out' }, '<0.12')
        .to('.bkig__surface', { attr: { ry: 15 }, duration: 0.16, yoyo: true, repeat: 1 }, '<')
        // hold in the ink — let it drink
        .to({}, { duration: 0.5 })
        // rise, coated, one drip falls back
        .to(nib, { y: mouthY - 190, duration: 0.7, ease: 'power2.out' })
        .to('.bkig__coat', { opacity: 1, duration: 0.5 }, '<')
        .add(function () { spawnDrip(mouthX, mouthY - 30, true); }, '<0.35')
        .to('.bkig__copy', { autoAlpha: 0, y: -10, duration: 0.35 }, '<')
        // the ink rises
        .add(function () { flood(function () { finish(true); }); }, '+=0.15');
    }

    ov.addEventListener('pointermove', function (e) {
      if (done) return;
      moves++;
      if (moves > 2) bob.pause();
      qx(e.clientX - 27);
      qy(e.clientY - 120);
      // physical tilt from horizontal velocity
      var now = performance.now();
      var dt = Math.max(16, now - lastT);
      var velo = (e.clientX - lastX) / dt;
      lastX = e.clientX; lastT = now;
      qr(Math.max(-16, Math.min(16, velo * 26)));
      if (!armed || moves < 3) return;
      var wr = wellwrap.getBoundingClientRect();
      if (e.clientX > wr.left - 8 && e.clientX < wr.right + 8 && e.clientY > wr.top - 20 && e.clientY < wr.bottom + 20) dip();
    });
    wellwrap.addEventListener('click', dip);
    ov.querySelector('.bkig__skip').addEventListener('click', function () {
      if (done) return;
      done = true;
      clearTimeout(autoTimer);
      finish(false);
    });
    autoTimer = setTimeout(dip, force ? 30000 : 7000);
  }

  /* ---------- dotted world map: arcs draw in, cities pulse ---------- */
  function initWorldMap() {
    var world = document.getElementById('bkh-world');
    if (!world) return;
    if (BK_REDUCED || !window.gsap || !window.ScrollTrigger) return;
    gsap.set('.bkw-arc', { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.to('.bkw-arc', {
      strokeDashoffset: 0,
      duration: 1.3,
      stagger: 0.16,
      ease: 'power2.out',
      scrollTrigger: { trigger: world, start: 'top 78%', once: true },
    });
    gsap.fromTo('.bkw-city', { autoAlpha: 0, y: 6 }, {
      autoAlpha: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.1,
      ease: 'power2.out',
      scrollTrigger: { trigger: world, start: 'top 78%', once: true },
    });
  }

  function boot() {
    initReveals();
    initVariantPills();
    initInk();
    initSpots();
    initPdp();
    initLivingHero();
    initWorldMap();
    initInkGate();
    initHero();
    initMap();
    initShopHero();
    initInkTrail();
    initSketchIn();
    initInkProgress();
    initPdpEntrance();
    initAtcSplash();
    initExploreCarousel();
    initAccordion();
    initInkStudio();
    initBackLink();
    initSortMenu();
    initEmptyCheckout();
    initNibHelp();
    initNotify();
    initWorldCards();
    initChapters();
    initAmbient();
    initCitySound();
    initMobileNav();
    initMobileTabbar();
    initContactDock();
    initHeaderActs(0);
    bkGuardHeaderActs();
    initMiniCart();
    initWishlist();
    initAtcAjax();
    initNibPicker();
    initBuyNow();
    initShopFilters();
    initGiftBox();
    initGiftBoxBuilder();
    initQuickView();
    initFooterLinks();
    initPayFee();
    initCheckoutEdit();
    initEmailCheck();
    initNoWidows();
    bkSyncCartBadge();
    initPen3D();
    initSpec3D();
    bkRenderCmpBar();
    document.addEventListener('bk:cmp', bkRenderCmpBar);
  }
  // The header icons must not wait for DOMContentLoaded. This script is enqueued in
  // the footer, so the header markup already exists by the time it runs, and on a
  // heavy page (Elementor + UiCore ship ~30 scripts) DOMContentLoaded can land
  // hundreds of ms later, leaving the header visibly icon-less that whole time.
  // initHeaderActs is idempotent, so boot() calling it again is a no-op.
  try { initHeaderActs(0); } catch (e) {}

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

/* PDP echo word (28 Oct): as big as the stage allows, never cut off. The CSS size (158px, 64px on phones)
   is the cap; long names (MARRAKECH, CARTAGENA) shrink just enough to fit. */
(function () {
  var e = document.querySelector('.bkp-echo');
  if (!e) return;
  var st = e.closest('.bkp-hero__stage');
  function fit() {
    e.style.removeProperty('font-size');
    var avail = st.clientWidth - 48; // 24px each side leaves room for the 1.06 intro scale
    for (var i = 0; i < 2 && e.offsetWidth > avail; i++) {
      e.style.setProperty('font-size', parseFloat(getComputedStyle(e).fontSize) * avail / e.offsetWidth + 'px', 'important');
    }
  }
  fit();
  if (document.fonts) document.fonts.ready.then(fit);
  window.addEventListener('resize', fit);
})();
