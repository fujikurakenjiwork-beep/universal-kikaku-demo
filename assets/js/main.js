/* =====================================================================
   UNIVERSAL KIKAKU — main.js（依存: lenis.min.js のみ／無くても動作）
   演出は data-* / js-* / CSS変数 で宣言的に指定し、ここで束ねる。
   ===================================================================== */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isPC = function () { return window.innerWidth >= 1024; };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  if (reduce) doc.classList.add('reduced');

  /* ---------- Smooth scroll (Lenis) ---------- */
  var lenis = null;
  if (!reduce && typeof window.Lenis === 'function' && window.matchMedia('(pointer:fine)').matches) { // タッチ端末はネイティブスクロール
    lenis = new window.Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
    var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  var scrollToEl = function (el) {
    var offset = -72;
    if (lenis) lenis.scrollTo(el, { offset: offset });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: reduce ? 'auto' : 'smooth' });
  };
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var el = document.getElementById(id.slice(1));
      if (!el) return;
      e.preventDefault();
      closeMenu();
      scrollToEl(el);
      el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    });
  });

  /* ---------- Loader（初回のみ・1.2秒以内に開ける） ---------- */
  var loader = $('.loader');
  var heroStarted = false;
  function startHero() {
    if (heroStarted) return; heroStarted = true;
    var hero = $('.hero');
    if (!hero) return;
    hero.classList.add('is-in');
    setTimeout(function () { hero.classList.add('is-registered'); }, reduce ? 0 : 700);
    setTimeout(function () { hero.classList.add('is-live'); }, reduce ? 0 : 3200);
  }
  function openSite() {
    if (loader) loader.classList.add('is-done');
    doc.classList.add('is-ready');
    startHero();
  }
  if (loader && doc.classList.contains('first-visit') && !reduce) {
    setTimeout(openSite, 750);
  } else {
    openSite();
  }

  /* ---------- Header ---------- */
  var header = $('.header');
  var lastY = 0;
  function onHeader() {
    var y = window.scrollY;
    if (!header) return;
    header.classList.toggle('is-scrolled', y > 40);
    var goingDown = y > lastY && y > 640;
    header.classList.toggle('is-hidden', goingDown && !doc.classList.contains('menu-open'));
    lastY = y;
  }

  /* ---------- Mobile menu ---------- */
  var menuBtn = $('.menu-btn');
  var drawer = $('#drawer');
  function openMenu() {
    doc.classList.add('menu-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'メニューを閉じる');
    drawer.removeAttribute('inert');
    drawer.setAttribute('aria-hidden', 'false');
    if (lenis) lenis.stop();
    var first = drawer.querySelector('a');
    if (first) setTimeout(function () { first.focus(); }, 300);
  }
  function closeMenu() {
    if (!doc.classList.contains('menu-open')) return;
    doc.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'メニューを開く');
    drawer.setAttribute('inert', '');
    drawer.setAttribute('aria-hidden', 'true');
    if (lenis) lenis.start();
  }
  if (menuBtn && drawer) {
    drawer.setAttribute('inert', '');
    menuBtn.addEventListener('click', function () { doc.classList.contains('menu-open') ? (closeMenu(), menuBtn.focus()) : openMenu(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenu(); menuBtn.focus(); } });
    $$('a', drawer).forEach(function (a) { a.addEventListener('click', closeMenu); });
    window.addEventListener('resize', function () { if (isPC()) closeMenu(); });
  }

  /* ---------- Split text（文字単位スタッガー） ---------- */
  $$('.js-chars').forEach(function (el) {
    var i = 0;
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split('').forEach(function (ch) {
            if (ch === '\n') return;
            var s = document.createElement('span');
            s.className = 'ch'; s.textContent = ch; s.style.setProperty('--c', i++);
            s.setAttribute('aria-hidden', 'true');
            frag.appendChild(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') { walk(n); }
      });
    };
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ''));
    walk(el);
  });

  /* ---------- Reveal（IntersectionObserver 1本） ---------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  $$('.reveal,.stagger,.js-mask,.js-chars,.js-clip,.js-io').forEach(function (el) {
    if (reduce) { el.classList.add('is-in'); return; }
    io.observe(el);
  });
  // 本の展開は別閾値
  var bookIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { e.target.classList.toggle('is-open', e.isIntersecting); });
  }, { threshold: 0.45 });
  $$('.book-stage').forEach(function (el) { if (reduce) el.classList.add('is-open'); else bookIO.observe(el); });

  /* ---------- 動画の共通処理（WebM → MP4 の順に候補を出す） ---------- */
  function setSources(v, base) {
    if (v.dataset.ready) return; v.dataset.ready = '1';
    [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(function (t) {
      var el = document.createElement('source'); el.src = base + '.' + t[0]; el.type = t[1]; v.appendChild(el);
    });
  }
  function playSafe(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  // 本文中の映像：画面に入ったら読み込んで再生、出たら停止（動き軽減・通信量節約時はポスターのみ）
  var lazyVideos = $$('.lazy-video');
  if (lazyVideos.length && !reduce && !(navigator.connection || {}).saveData) {
    var vio = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { setSources(v, v.dataset.src); if (v.readyState === 0) v.load(); playSafe(v); }
        else if (!v.paused) v.pause();
      });
    }, { rootMargin: '200px 0px' });
    lazyVideos.forEach(function (v) { vio.observe(v); });
  }

  /* ---------- Hero：ブランド映像＋キャンバスの「紙とインク」 ---------- */
  var hero = $('.hero');
  var heroVisible = true;
  if (hero) {
    var video = $('.hero-video', hero);
    var src = video && (window.innerWidth < 768 ? video.dataset.srcSp : video.dataset.srcPc);
    var conn = navigator.connection || {};
    var useVideo = video && src && !reduce && !conn.saveData;
    new IntersectionObserver(function (en) {
      heroVisible = en[0].isIntersecting;
      // 画面外では映像を止めて CPU・電池を節約
      if (useVideo && video.classList.contains('is-playing')) { if (heroVisible) playSafe(video); else video.pause(); }
    }, { threshold: 0 }).observe(hero);
    // 初期表示（LCP）を妨げないよう、load 後のアイドル時に開始
    var afterLoad = function (fn, delay) {
      var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 300); };
      if (document.readyState === 'complete') idle(fn); else window.addEventListener('load', function () { setTimeout(function () { idle(fn); }, delay); });
    };
    if (useVideo) {
      afterLoad(function () {
        setSources(video, src);
        video.addEventListener('playing', function () { video.classList.add('is-playing'); });
        video.load();
        if (heroVisible) playSafe(video);
      }, 300);
    } else {
      // 動き軽減・通信量節約時は、ポスター（静止画）＋キャンバスの静止フレーム
      afterLoad(function () { inkCanvas($('.hero-canvas', hero)); }, 1200);
    }
    // 光の追従（PCのみ・控えめ）
    if (!reduce && window.matchMedia('(pointer:fine)').matches) {
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        hero.style.setProperty('--lx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        hero.style.setProperty('--ly', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    }
  }

  function inkCanvas(cv) {
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var low = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4;
    var W, H, DPR = low ? 0.45 : Math.min(window.devicePixelRatio || 1, 1.5) * 0.6;
    var FRAME = low ? 50 : 33;
    var inks = [
      [0, 174, 239], [236, 0, 140], [255, 222, 0], [24, 24, 24]
    ];
    var drops = [], sheets = [];
    function resize() {
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function spawn(initial) {
      var k = Math.random();
      var col = k < 0.4 ? inks[0] : k < 0.7 ? inks[1] : k < 0.88 ? inks[2] : inks[3];
      var right = Math.random() < 0.85;
      var m = Math.min(W, H);
      drops.push({
        x: right ? rnd(W * 0.52, W * 1.0) : rnd(0, W * 0.3),
        y: right ? rnd(H * 0.02, H * 0.72) : rnd(-H * 0.05, H * 0.2),
        r: 0, R: rnd(m * 0.08, m * (col === inks[3] ? 0.1 : 0.26)),
        life: initial ? rnd(0.2, 0.8) : 0, speed: rnd(0.0008, 0.0015),
        col: col, vx: rnd(-0.06, 0.06), vy: rnd(0.02, 0.08), wob: rnd(0, 6.28),
        alpha: col === inks[3] ? 0.14 : rnd(0.2, 0.34)
      });
    }
    function makeSheets() {
      sheets = [];
      var n = W < 768 ? 3 : 5;
      for (var i = 0; i < n; i++) sheets.push({
        x: rnd(W * 0.45, W * 0.95), y: rnd(-H * 0.2, H * 0.9), w: W < 768 ? rnd(34, 70) : rnd(70, 170), ar: 1.414,
        rot: rnd(-0.6, 0.6), vr: rnd(-0.0016, 0.0016), flip: rnd(0, 6.28), vf: rnd(0.003, 0.007),
        vy: rnd(0.12, 0.28), vx: rnd(-0.12, 0.04)
      });
    }
    resize(); makeSheets();
    for (var i = 0; i < 9; i++) spawn(true);
    var last = 0, stopped = false;
    function frame(t) {
      if (stopped) return;
      requestAnimationFrame(frame);
      if (!heroVisible || document.hidden) return;
      if (t - last < FRAME) return; // PC ~30fps／モバイル ~20fps
      last = t;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#f5f3ee';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'multiply';
      for (var i = drops.length - 1; i >= 0; i--) {
        var d = drops[i];
        d.life += d.speed;
        var e = 1 - Math.pow(1 - Math.min(d.life * 1.6, 1), 3);
        d.r = d.R * e;
        d.x += d.vx; d.y += d.vy; d.wob += 0.004;
        var fade = d.life < 0.7 ? 1 : Math.max(0, 1 - (d.life - 0.7) / 0.3);
        var a = d.alpha * fade;
        var g = ctx.createRadialGradient(d.x, d.y, 0, d.x + Math.cos(d.wob) * d.r * 0.08, d.y + Math.sin(d.wob) * d.r * 0.08, d.r);
        var c = d.col.join(',');
        g.addColorStop(0, 'rgba(' + c + ',' + a + ')');
        g.addColorStop(0.6, 'rgba(' + c + ',' + (a * 0.86) + ')');
        g.addColorStop(0.84, 'rgba(' + c + ',' + (a * 0.3) + ')');
        g.addColorStop(1, 'rgba(' + c + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.2832); ctx.fill();
        if (d.life >= 1) drops.splice(i, 1);
      }
      if (drops.length < 9 && Math.random() < 0.03) spawn(false);
      // 白い紙が舞う
      ctx.globalCompositeOperation = 'source-over';
      sheets.forEach(function (s) {
        s.y += s.vy; s.x += s.vx; s.rot += s.vr; s.flip += s.vf;
        if (s.y > H + 160) { s.y = -200; s.x = rnd(W * 0.35, W * 0.95); }
        var sx = Math.cos(s.flip);
        ctx.save();
        ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.scale(Math.max(0.06, Math.abs(sx)), 1);
        ctx.shadowColor = 'rgba(40,30,20,.16)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 14;
        var shade = 246 - Math.round((1 - Math.abs(sx)) * 26);
        ctx.fillStyle = 'rgb(' + shade + ',' + (shade - 2) + ',' + (shade - 6) + ')';
        ctx.fillRect(-s.w / 2, -s.w * s.ar / 2, s.w, s.w * s.ar);
        ctx.restore();
      });
    }
    requestAnimationFrame(function () { cv.classList.add('is-on'); });
    if (reduce || low) { // 動き軽減・モバイル/低性能端末：1枚だけ描き、動きは CSS のゆっくりしたドリフトに任せる（GPU）
      for (var k2 = 0; k2 < 60; k2++) { drops.forEach(function (d) { d.life = Math.min(d.life + 0.004, 0.65); }); }
      frame(100); stopped = true;
      if (!reduce) cv.classList.add('is-drift');
      return;
    }
    requestAnimationFrame(frame);
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { resize(); makeSheets(); }, 200); });
  }

  /* ---------- Scroll-linked（rAF 1本で束ねる） ---------- */
  var parallax = $$('.js-parallax');
  var brand = $('.brand');
  var brandInk = brand && $('.brand-ink', brand);
  var brandCmyk = brand && $('.brand-cmyk', brand);
  var process = $('.process');
  var outer = process && $('.process-outer', process);
  var track = process && $('.process-track', process);
  var bar = process && $('.process-progress', process);
  var pinOn = false, trackW = 0;

  function setupPin() {
    if (!process || !track) return;
    var want = isPC() && !reduce;
    process.classList.toggle('is-pinned', want);
    pinOn = want;
    if (!want) { track.style.transform = ''; outer && outer.style.removeProperty('--pin-h'); return; }
    trackW = track.scrollWidth;
    var dist = Math.max(0, trackW - window.innerWidth);
    outer.style.setProperty('--pin-h', (window.innerHeight + dist) + 'px');
  }
  setupPin();
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(setupPin, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setupPin);

  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      onHeader();
      var vh = window.innerHeight;
      if (reduce) return;
      // Hero：スクロールで版がずれて色分解（is-live 以降）
      if (hero) {
        var hp = clamp(window.scrollY / (hero.offsetHeight * 0.8), 0, 1);
        hero.style.setProperty('--sp', hp.toFixed(3));
      }
      parallax.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var c = (r.top + r.height / 2 - vh / 2) / vh;
        var sp = parseFloat(el.dataset.speed || '6');
        el.style.transform = 'translate3d(0,' + (-c * sp).toFixed(2) + '%,0)';
      });
      if (brand && brandInk) {
        var br = brand.getBoundingClientRect();
        var p = clamp((vh - br.top) / (vh * 0.9), 0, 1);
        brandInk.style.setProperty('--r', (p * 150).toFixed(1) + '%');
        if (brandCmyk) brandCmyk.style.setProperty('--p', clamp((vh * 0.6 - br.top) / br.height, -0.5, 1).toFixed(3));
      }
      if (pinOn && outer) {
        var or = outer.getBoundingClientRect();
        var total = outer.offsetHeight - vh;
        var pr = clamp(-or.top / Math.max(total, 1), 0, 1);
        var dist = Math.max(0, trackW - window.innerWidth);
        track.style.transform = 'translate3d(' + (-pr * dist).toFixed(1) + 'px,0,0)';
        if (bar) bar.style.setProperty('--pp', pr.toFixed(3));
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Services panels：PCでは伸縮パネル ---------- */
  var panels = $('.svc-panels');
  if (panels && !reduce) {
    var setFlex = function () { panels.classList.toggle('is-flex', isPC()); };
    setFlex(); window.addEventListener('resize', setFlex);
  }

  /* ---------- Magnetic button ---------- */
  if (!reduce && window.matchMedia('(pointer:fine)').matches) {
    $$('.magnetic').forEach(function (btn) {
      var area = btn.parentElement;
      area.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        var dist = Math.hypot(dx, dy);
        if (dist > r.width * 1.1) { btn.style.transform = ''; return; }
        btn.style.transform = 'translate(' + (dx * 0.28).toFixed(1) + 'px,' + (dy * 0.28).toFixed(1) + 'px)';
      });
      area.addEventListener('pointerleave', function () { btn.style.transform = ''; });
      btn.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1), background .6s, color .6s';
    });
  }

  /* ---------- Contact form ---------- */
  var form = $('#contact-form');
  if (form) {
    var params = new URLSearchParams(location.search);
    var t = params.get('type');
    if (t) { var r = form.querySelector('input[name="type"][value="' + t + '"]'); if (r) r.checked = true; }
    var status = $('.form-status', form.parentElement);
    var setErr = function (name, msg) { var e = form.querySelector('[data-err="' + name + '"]'); if (e) e.textContent = msg || ''; };
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ok = true;
      var fd = new FormData(form);
      if (fd.get('company_url')) return; // ハニーポット
      ['name', 'email', 'message'].forEach(function (n) { setErr(n, ''); });
      setErr('type', ''); setErr('agree', '');
      if (!fd.get('type')) { setErr('type', 'ご相談の種類を選択してください。'); ok = false; }
      if (!String(fd.get('name') || '').trim()) { setErr('name', 'お名前を入力してください。'); ok = false; }
      var em = String(fd.get('email') || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { setErr('email', 'メールアドレスの形式をご確認ください。'); ok = false; }
      if (String(fd.get('message') || '').trim().length < 5) { setErr('message', 'ご相談内容を入力してください。'); ok = false; }
      if (!fd.get('agree')) { setErr('agree', 'プライバシーポリシーへの同意が必要です。'); ok = false; }
      if (!ok) { var f = form.querySelector('.err:not(:empty)'); if (f) f.previousElementSibling && f.parentElement.querySelector('input,textarea,select') && f.parentElement.querySelector('input,textarea,select').focus(); return; }
      var endpoint = form.getAttribute('data-endpoint');
      var btn = form.querySelector('[type="submit"]'); btn.disabled = true;
      var done = function (msg) { status.textContent = msg; status.classList.add('is-show'); status.focus(); btn.disabled = false; };
      if (!endpoint) {
        done('【デモ環境】送信先が未設定のため、実際には送信されていません。公開前に送信先（フォーム受信サービスまたはサーバー側プログラム）を設定します。');
        return;
      }
      fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
        .then(function (res) { if (!res.ok) throw new Error(); form.reset(); done('送信しました。内容を確認のうえ、担当者よりご連絡いたします。'); })
        .catch(function () { done('送信に失敗しました。時間をおいて再度お試しいただくか、お電話にてお問い合わせください。'); });
    });
  }
})();
