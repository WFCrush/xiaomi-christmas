/* =============================================================
   给小米的圣诞树 · 交互脚本
   ============================================================= */
(function () {
  'use strict';

  const DATA = window.CHRISTMAS_DATA || { meta: { total: 13365, her: 7857, me: 5508, days: 117 }, letters: [], quotes: [] };
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- 日期格式化 ---------- */
  function fmtDate(ts) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ts || '');
    if (!m) return '';
    return `${m[1]} 年 ${+m[2]} 月 ${+m[3]} 日`;
  }
  function fmtTime(ts) {
    const m = /(\d{2}):(\d{2})/.exec(ts || '');
    return m ? `${m[1]}:${m[2]}` : '';
  }

  /* =============================================================
     0 · 夜空星星 & 飘雪
     ============================================================= */
  function initSky() {
    const starCv = $('#stars'), snowCv = $('#snow');
    if (!starCv || !snowCv) return;
    const sctx = starCv.getContext('2d'), nctx = snowCv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    let stars = [], flakes = [];
    let raf = null, last = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      starCv.width = W * dpr; starCv.height = H * dpr;
      snowCv.width = W * dpr; snowCv.height = H * dpr;
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }
    function build() {
      const area = W * H;
      const n = clamp(Math.round(area / 5200), 70, 260);
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        r: rand(0.4, 1.5), a: rand(0.25, 0.9), ph: rand(0, TAU), sp: rand(0.4, 1.4),
        warm: Math.random() < 0.18
      }));
      const fn = clamp(Math.round(area / 26000), 26, 110);
      flakes = Array.from({ length: fn }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        r: rand(0.9, 2.6), sp: rand(0.25, 0.9), drift: rand(-0.18, 0.18),
        a: rand(0.25, 0.75), ph: rand(0, TAU)
      }));
    }
    function draw(t) {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      sctx.clearRect(0, 0, W, H);
      for (const s of stars) {
        const a = reduceMotion ? s.a : s.a * (0.62 + 0.38 * Math.sin(t * 0.001 * s.sp + s.ph));
        sctx.globalAlpha = a;
        sctx.fillStyle = s.warm ? '#ffe3a0' : '#e9edff';
        sctx.beginPath(); sctx.arc(s.x, s.y, s.r, 0, TAU); sctx.fill();
      }
      nctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        if (!reduceMotion) {
          f.y += f.sp * dt * 60 * 0.42;
          f.x += (f.drift + Math.sin(t * 0.0008 + f.ph) * 0.12) * dt * 60 * 0.42;
          if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; }
          if (f.x < -8) f.x = W + 8; else if (f.x > W + 8) f.x = -8;
        }
        nctx.globalAlpha = f.a;
        nctx.fillStyle = '#f5f7ff';
        nctx.beginPath(); nctx.arc(f.x, f.y, f.r, 0, TAU); nctx.fill();
      }
      nctx.globalAlpha = 1; sctx.globalAlpha = 1;
      if (!reduceMotion) raf = requestAnimationFrame(draw);
    }
    function start() {
      resize();
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      last = performance.now();
      if (reduceMotion) { draw(last); } else { raf = requestAnimationFrame(draw); }
    }
    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(start, 180); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
      else if (!raf && !reduceMotion) { last = performance.now(); raf = requestAnimationFrame(draw); }
    });
    start();
  }

  /* =============================================================
     0.5 · 背景音乐（默认开启，右上角可关闭）
     ============================================================= */
  function initMusic() {
    const audio = $('#bgMusic');
    const btn = $('#musicToggle');
    const state = $('#musicState');
    if (!audio || !btn) return;
    let userPaused = false;
    let waitingGesture = false;
    try { userPaused = sessionStorage.getItem('xm-music-off') === '1'; } catch (e) {}

    function paint() {
      const on = !audio.paused && !audio.ended;
      btn.classList.toggle('playing', on);
      btn.classList.toggle('off', !on && !waitingGesture);
      btn.classList.toggle('pending', waitingGesture);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? '关闭背景音乐' : (waitingGesture ? '点击任意处开始播放背景音乐' : '开启背景音乐'));
      if (state) state.textContent = on ? '开' : (waitingGesture ? '待播' : '关');
    }

    function tryPlay() {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { userPaused = false; waitingGesture = false; paint(); }).catch(() => {
          // 浏览器拦截自动播放：保持“待播”状态，等用户第一次交互后补播
          if (!userPaused) { waitingGesture = true; armGesture(); }
          paint();
        });
      }
    }

    function armGesture() {
      const resume = () => {
        document.removeEventListener('pointerdown', resume, true);
        document.removeEventListener('touchstart', resume, true);
        document.removeEventListener('keydown', resume, true);
        if (!userPaused && audio.paused) tryPlay();
      };
      document.addEventListener('pointerdown', resume, true);
      document.addEventListener('touchstart', resume, true);
      document.addEventListener('keydown', resume, true);
    }

    btn.addEventListener('click', () => {
      if (audio.paused) {
        userPaused = false; waitingGesture = false;
        try { sessionStorage.removeItem('xm-music-off'); } catch (e) {}
        tryPlay();
      } else {
        userPaused = true;
        try { sessionStorage.setItem('xm-music-off', '1'); } catch (e) {}
        audio.pause();
        paint();
      }
    });

    audio.addEventListener('play', paint);
    audio.addEventListener('pause', paint);
    audio.addEventListener('ended', paint);
    audio.addEventListener('error', paint);

    // 默认开启：用户本次会话没有手动关过，就立刻尝试播放
    if (!userPaused) {
      tryPlay();
    } else {
      paint();
    }
  }

  /* =============================================================
     1 · 信封打开
     ============================================================= */
  function initEnvelope() {
    const btn = $('#openBtn');
    if (!btn) return;
    let opened = false;
    btn.addEventListener('click', () => {
      if (opened) { $('#tree').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
      opened = true;
      btn.classList.add('open');
      btn.setAttribute('aria-label', '信封已打开，前往圣诞树');
      setTimeout(() => {
        $('#tree').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      }, 1500);
    });
  }

  /* =============================================================
     2 · 导航点 & 滚动出现
     ============================================================= */
  function initScroll() {
    const dots = $$('.dots a');
    const secs = ['top', 'tree', 'letters', 'distance', 'wish'].map(id => document.getElementById(id)).filter(Boolean);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          const id = '#' + e.target.id;
          dots.forEach(a => a.classList.toggle('on', a.getAttribute('href') === id));
        });
      }, { threshold: 0.35, rootMargin: '-10% 0px -20% 0px' });
      secs.forEach(s => io.observe(s));

      const ro = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
      $$('.reveal').forEach(el => ro.observe(el));
    } else {
      $$('.reveal').forEach(el => el.classList.add('in'));
    }
    dots.forEach(a => {
      a.addEventListener('click', (ev) => {
        const t = document.querySelector(a.getAttribute('href'));
        if (t) { ev.preventDefault(); t.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }
      });
    });
  }

  /* =============================================================
     3 · 13 条时间线
     ============================================================= */
  function initLetters() {
    const list = $('#letterList');
    if (!list) return;
    const letters = (DATA.letters || []).slice().sort((a, b) => a.i - b.i);
    const frag = document.createDocumentFragment();
    letters.forEach((L, k) => {
      const li = document.createElement('li');
      li.className = 'reveal ' + (L.w === 'me' ? 'me' : 'her');
      li.style.transitionDelay = (k % 3) * 0.06 + 's';
      const date = document.createElement('span');
      date.className = 'letter-date';
      date.textContent = `${fmtDate(L.d)} · ${fmtTime(L.d)}`;
      const q = document.createElement('p');
      q.className = 'letter-quote';
      q.textContent = `「${L.t}」`;
      const who = document.createElement('span');
      who.className = 'letter-who';
      who.textContent = L.w === 'me' ? '—— 潇' : '—— 小米';
      li.append(date, q, who);
      frag.appendChild(li);
    });
    list.appendChild(frag);
  }

  /* =============================================================
     4 · 消息圣诞树（核心）
     ============================================================= */
  function initTree() {
    const cv = $('#treeCanvas');
    const wrap = cv ? cv.parentElement : null;
    if (!cv || !wrap) return;
    const ctx = cv.getContext('2d');
    const tip = $('#treeTip');
    const hudCount = $('#hudCount');
    const hudDays = $('#hudDays');
    if (hudDays) hudDays.textContent = DATA.meta.days || 117;

    const QUOTES = DATA.quotes || [];
    const TOTAL = DATA.meta.total || 13365;
    const HER = DATA.meta.her || 7857;
    const ME = DATA.meta.me || 5508;
    const P_HER = HER / TOTAL;

    const DECOR_COUNT = 2400;
    const TREE_TOP = 0.10;
    const TREE_BOTTOM = 0.80;
    const TRUNK_BOTTOM = 0.935;
    const GROW_MS = 4200;           // 展开总时长
    const PAUSE_LIT = false;

    let W = 0, H = 0, dpr = 1;
    let particles = [];
    let sparks = [];
    let raf = null;
    let startTime = 0;              // >0 表示动画进行中（或已完成）
    let autoStarted = false;

    let hovered = null;
    let activeQuote = null;
    let hideTimer = null;
    const pointer = { x: -9999, y: -9999 };

    /* ---------- 几何 ---------- */
    function geo() {
      const cx = W / 2;
      const topY = H * TREE_TOP;
      const botY = H * TREE_BOTTOM;
      const treeH = botY - topY;
      const maxHalf = Math.min(W * 0.285, treeH * 0.42);
      return { cx, topY, botY, treeH, maxHalf };
    }

    function pickColor(isHer) {
      if (isHer) {
        return Math.random() < 0.7
          ? { fill: '#f6b3c0', glow: 'rgba(240,166,180,.85)' }
          : { fill: '#ffd9df', glow: 'rgba(255,217,223,.85)' };
      }
      return Math.random() < 0.72
        ? { fill: '#f6d27c', glow: 'rgba(244,199,106,.85)' }
        : { fill: '#fff1c4', glow: 'rgba(255,241,196,.9)' };
    }

    function buildParticles() {
      const g = geo();
      particles = [];
      // 1) quote 粒子：底部最早 -> 顶部最晚，像树在生长
      const qs = QUOTES.slice().sort((a, b) => a.i - b.i);
      const maxI = TOTAL - 1;
      qs.forEach((q, k) => {
        const frac = clamp(q.i / maxI, 0, 1);
        const hf = Math.pow(frac, 0.86);                       // 0 底 .. 1 顶
        const y = lerp(g.botY, g.topY + g.treeH * 0.04, hf);
        const localHalf = Math.max(12, g.maxHalf * Math.pow(1 - hf, 0.92));
        const theta = k * 0.72 + frac * 6.5;
        const radius = localHalf * (0.35 + Math.random() * 0.62);
        const x = g.cx + Math.cos(theta) * radius;
        const yj = y + Math.sin(theta) * radius * 0.16 + rand(-5, 5);
        const col = pickColor(q.w === 'her');
        particles.push({
          kind: 'quote', x, y: yj, r: rand(4.4, 6.0), isHer: q.w === 'her', color: col,
          quote: q, phase: rand(0, TAU), tw: rand(0.6, 1.6),
          appearAt: 0.46 + frac * 0.44, lit: 0
        });
      });

      // 2) 圆锥螺旋装饰粒子
      for (let k = 0; k < DECOR_COUNT; k++) {
        const hf = 1 - Math.pow(Math.random(), 1.5);
        const y = lerp(g.botY, g.topY + g.treeH * 0.02, hf);
        const localHalf = Math.max(6, g.maxHalf * Math.pow(1 - hf, 0.9));
        const theta = Math.random() * TAU;
        const radius = localHalf * Math.pow(Math.random(), 0.62);
        const x = g.cx + Math.cos(theta) * radius;
        const yy = y + Math.sin(theta) * radius * 0.17 + rand(-2.5, 2.5);
        const isHer = Math.random() < P_HER;
        particles.push({
          kind: 'decor', x, y: yy, r: rand(1.15, 2.5), isHer, color: pickColor(isHer),
          phase: rand(0, TAU), tw: rand(0.5, 1.8),
          appearAt: 0.16 + Math.random() * 0.66, lit: 0
        });
      }

      // 3) 底部礼物盒轮廓光点
      const groundY = H * TRUNK_BOTTOM;
      for (let k = 0; k < 90; k++) {
        const side = k % 2 === 0 ? -1 : 1;
        const gx = g.cx + side * rand(14, g.maxHalf * 0.95);
        const gy = groundY - Math.pow(Math.random(), 1.5) * 46;
        const bx = Math.round(gx / 6) * 6, by = Math.round(gy / 6) * 6;
        particles.push({
          kind: 'decor', x: bx, y: by, r: rand(1.2, 2.2), isHer: Math.random() < P_HER,
          color: pickColor(Math.random() < P_HER), phase: rand(0, TAU), tw: rand(0.5, 1.5),
          appearAt: 0.05 + Math.random() * 0.22, lit: 0
        });
      }
      // 4) 地面光点
      for (let k = 0; k < 110; k++) {
        const gx = g.cx + rand(-g.maxHalf * 1.35, g.maxHalf * 1.35);
        const gy = groundY + rand(-6, 14) - Math.abs(gx - g.cx) * 0.02;
        particles.push({
          kind: 'decor', x: gx, y: gy, r: rand(0.8, 1.8), isHer: Math.random() < 0.5,
          color: pickColor(Math.random() < 0.5), phase: rand(0, TAU), tw: rand(0.4, 1.2),
          appearAt: 0.03 + Math.random() * 0.2, lit: 0
        });
      }
    }

    /* ---------- 绘制 ---------- */
    function drawBackdrop() {
      const g = geo();
      const cx = g.cx, cy = lerp(g.topY, g.botY, 0.52);
      const rad = g.treeH * 0.72;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, rad);
      grad.addColorStop(0, 'rgba(244, 199, 106, 0.10)');
      grad.addColorStop(0.38, 'rgba(240, 166, 180, 0.055)');
      grad.addColorStop(1, 'rgba(10, 20, 90, 0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.fill();
      const gy = H * TRUNK_BOTTOM + 4;
      const eg = ctx.createRadialGradient(cx, gy, 4, cx, gy, g.maxHalf * 2.2);
      eg.addColorStop(0, 'rgba(244, 199, 106, 0.16)');
      eg.addColorStop(0.5, 'rgba(240, 166, 180, 0.07)');
      eg.addColorStop(1, 'rgba(5, 12, 60, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.ellipse(cx, gy, g.maxHalf * 2.2, 26, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function drawTrunk() {
      const g = geo();
      const cx = g.cx, botY = g.botY, groundY = H * TRUNK_BOTTOM;
      const trunkW = Math.max(12, g.maxHalf * 0.16);
      ctx.save();
      const tg = ctx.createLinearGradient(0, botY - 4, 0, groundY + 2);
      tg.addColorStop(0, 'rgba(120, 78, 44, .92)');
      tg.addColorStop(1, 'rgba(66, 40, 22, .95)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(cx - trunkW * 0.42, botY - 6);
      ctx.lineTo(cx + trunkW * 0.42, botY - 6);
      ctx.lineTo(cx + trunkW * 0.62, groundY + 2);
      ctx.lineTo(cx - trunkW * 0.62, groundY + 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(244, 199, 106, .55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - trunkW * 0.52, lerp(botY, groundY, 0.55));
      ctx.lineTo(cx + trunkW * 0.52, lerp(botY, groundY, 0.55)); ctx.stroke();
      ctx.strokeStyle = 'rgba(244, 199, 106, .10)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, groundY + 4, g.maxHalf * 1.5, 10, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    function drawTopStar(t, appear) {
      if (appear <= 0) return;
      const g = geo();
      const x = g.cx, y = g.topY + 2;
      const pulse = reduceMotion ? 1 : 0.86 + 0.14 * Math.sin(t * 0.0022);
      const R = clamp(g.treeH * 0.052, 13, 26) * appear * pulse;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(x, y, 1, x, y, R * 3.6);
      halo.addColorStop(0, 'rgba(255, 241, 196, .95)');
      halo.addColorStop(0.25, 'rgba(244, 199, 106, .45)');
      halo.addColorStop(1, 'rgba(244, 199, 106, 0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, R * 3.6, 0, TAU); ctx.fill();
      ctx.translate(x, y);
      if (!reduceMotion) ctx.rotate(Math.sin(t * 0.0006) * 0.12);
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * TAU - Math.PI / 2;
        const rr = k % 2 === 0 ? R : R * 0.3;
        const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    function drawParticle(p, t) {
      if (p.lit <= 0.01) return;
      const twinkle = reduceMotion ? 0.85 : 0.66 + 0.34 * Math.sin(t * 0.0011 * p.tw + p.phase);
      const a = clamp(p.lit * twinkle, 0, 1);
      const hover = hovered === p;
      const r = hover ? p.r * 1.7 : p.r * (p.kind === 'quote' ? 1 + 0.35 * p.lit : 1);
      ctx.globalAlpha = a;
      if (p.kind === 'quote' || hover) {
        const hr = r * (hover ? 6.5 : 4.2);
        const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, hr);
        g2.addColorStop(0, p.color.glow);
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(p.x, p.y, hr, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = p.color.fill;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      if (hover) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 4.5, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawActiveRing(p, t) {
      if (!p || p.lit < 0.35) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pul = reduceMotion ? 0 : (Math.sin(t * 0.006) + 1) * 0.5;
      ctx.strokeStyle = `rgba(255, 241, 196, ${0.35 + pul * 0.4})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2 + 8 + pul * 5, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    function frame(t) {
      raf = null;
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      drawBackdrop();
      drawTrunk();

      const running = startTime > 0;
      const prog = running ? clamp((t - startTime) / GROW_MS, 0, 1) : 0;

      let lit = 0;
      for (const p of particles) {
        let target = 0;
        if (running) target = clamp((prog - p.appearAt) / 0.14, 0, 1);
        p.lit += (target - p.lit) * 0.22;
        if (target >= 1 && p.lit > 0.985) p.lit = 1;
        if (p.lit > 0.45) lit++;
      }
      if (hudCount) {
        const shown = running ? Math.round(TOTAL * Math.pow(prog, 1.12)) : 0;
        const txt = shown.toLocaleString('en-US');
        if (hudCount.textContent !== txt) hudCount.textContent = txt;
      }

      for (const p of particles) drawParticle(p, t);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        if (!reduceMotion) {
          s.age += 0.016;
          s.x += s.vx; s.y += s.vy; s.vy += 0.028; s.vx *= 0.985; s.vy *= 0.985;
        } else s.age += 1;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        const a = clamp(1 - s.age / s.life, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.4 + a * 0.6), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;

      const starAppear = running ? clamp((prog - 0.86) / 0.14, 0, 1) : 0;
      drawTopStar(t, starAppear);
      drawActiveRing(activeQuote, t);

      // 只要展开尚未结束、或还有爆点、或页面可见，就持续请求下一帧（呼吸闪烁）
      const needsLoop = !reduceMotion && (running || sparks.length > 0 || autoStarted);
      if (needsLoop && !document.hidden) raf = requestAnimationFrame(frame);
    }

    function ensureLoop() {
      if (raf || reduceMotion) return;
      raf = requestAnimationFrame(frame);
    }

    /* ---------- 事件与交互 ---------- */
    function toLocal(ev) {
      const rect = cv.getBoundingClientRect();
      const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
      const cy = (ev.touches ? ev.touches[0].clientY : ev.clientY) - rect.top;
      return { x: cx, y: cy };
    }

    function hitTest(x, y) {
      let best = null, bestD = 26 * 26;
      for (const p of particles) {
        if (p.kind !== 'quote' || p.lit < 0.35) continue;
        const dx = p.x - x, dy = p.y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = p; }
      }
      return best;
    }

    function showTip(p) {
      if (!tip) return;
      const q = p.quote;
      tip.innerHTML = '';
      const b = document.createElement('b'); b.className = 'tip-q'; b.textContent = `「${q.t}」`;
      const meta = document.createElement('span'); meta.className = 'tip-meta';
      meta.textContent = `${fmtDate(q.d)} ${fmtTime(q.d)} · ${q.w === 'me' ? '潇' : '小米'}`;
      tip.append(b, meta);
      const pad = 14, tw = 300, th = 92;
      let left = p.x + 18, top = p.y - th - 10;
      if (left + tw > W - pad) left = p.x - tw - 18;
      if (left < pad) left = pad;
      if (top < pad) top = p.y + 18;
      tip.style.left = left + 'px';
      tip.style.top = top + 'px';
      tip.style.maxWidth = Math.min(tw, W - pad * 2) + 'px';
      tip.classList.add('show');
    }
    function hideTip() { if (tip) tip.classList.remove('show'); }
    function scheduleHide(ms) {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { hideTip(); activeQuote = null; }, ms);
    }

    function burst(x, y, color) {
      const n = reduceMotion ? 6 : 16;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = rand(0.6, 2.4);
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, r: rand(1.4, 3.2), life: rand(26, 46), age: 0, color });
      }
    }

    cv.addEventListener('click', (ev) => {
      if (startTime <= 0) return;
      const pt = toLocal(ev);
      const hit = hitTest(pt.x, pt.y);
      if (!hit) return;
      activeQuote = hit;
      showTip(hit);
      burst(hit.x, hit.y, hit.color.fill);
      scheduleHide(6000);
      ensureLoop();
    });

    cv.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'touch') return;
      const pt = toLocal(ev);
      pointer.x = pt.x; pointer.y = pt.y;
      const hit = hitTest(pt.x, pt.y);
      if (hit !== hovered) {
        hovered = hit;
        cv.style.cursor = hit ? 'pointer' : 'crosshair';
        if (hit) { activeQuote = hit; showTip(hit); scheduleHide(3500); }
        else { hideTip(); activeQuote = null; }
      }
    });
    cv.addEventListener('pointerleave', () => {
      if (hovered) { hovered = null; cv.style.cursor = 'crosshair'; }
    });

    /* ---------- 控制 ---------- */
    function begin() {
      if (startTime > 0) return;
      autoStarted = true;
      startTime = performance.now();
      if (reduceMotion) {
        particles.forEach(p => { p.lit = 1; });
        if (hudCount) hudCount.textContent = TOTAL.toLocaleString('en-US');
      }
      ensureLoop();
      if (reduceMotion) frame(performance.now());
    }
    function lightAll() {
      autoStarted = true;
      if (startTime <= 0) startTime = performance.now() - GROW_MS;
      particles.forEach(p => { p.appearAt = 0; });
      startTime = performance.now() - GROW_MS - 16;   // prog = 1
      ensureLoop();
      if (reduceMotion) {
        particles.forEach(p => { p.lit = 1; });
        if (hudCount) hudCount.textContent = TOTAL.toLocaleString('en-US');
        frame(performance.now());
      }
    }
    function replay() {
      hideTip(); activeQuote = null; hovered = null;
      buildParticles();
      if (hudCount) hudCount.textContent = '0';
      startTime = performance.now();
      autoStarted = true;
      ensureLoop();
      if (reduceMotion) {
        particles.forEach(p => { p.lit = 1; });
        if (hudCount) hudCount.textContent = TOTAL.toLocaleString('en-US');
        frame(performance.now());
      }
    }
    const lightBtn = $('#lightAllBtn'), replayBtn = $('#replayBtn');
    if (lightBtn) lightBtn.addEventListener('click', lightAll);
    if (replayBtn) replayBtn.addEventListener('click', replay);

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = wrap.clientWidth; H = wrap.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildParticles();
      frame(performance.now());
      if (reduceMotion && startTime > 0) { particles.forEach(p => { p.lit = 1; }); frame(performance.now()); }
    }

    resize();

    // 首次进入视口自动开始
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        es.forEach(e => {
          if (e.isIntersecting && e.intersectionRatio > 0.25 && !autoStarted) {
            setTimeout(begin, 450);
          }
        });
      }, { threshold: [0.25] });
      io.observe(wrap);
    } else {
      setTimeout(begin, 450);
    }

    let rt = null;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const running = startTime > 0 && (performance.now() - startTime) < GROW_MS;
        resize();
        if (startTime > 0 && !running) { particles.forEach(p => { p.lit = 1; }); frame(performance.now()); }
      }, 200);
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && autoStarted) ensureLoop();
    });
  }

  /* =============================================================
     5 · 许愿树（小 canvas）
     ============================================================= */
  function initWishTree() {
    const cv = $('#wishCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const wrap = cv.parentElement;
    const reduce = reduceMotion;
    let W = 0, H = 0, dpr = 1;
    let stars = [], sparkles = [];
    let raf = null, last = 0, active = true;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = wrap.clientWidth; H = wrap.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }
    function build() {
      stars = [];
      const cx = W / 2, topY = H * 0.11, botY = H * 0.83;
      const treeH = botY - topY, maxHalf = W * 0.30;
      for (let k = 0; k < 64; k++) {
        const hf = Math.pow(Math.random(), 1.1);
        const y = lerp(botY, topY + treeH * 0.04, hf);
        const localHalf = Math.max(6, maxHalf * Math.pow(1 - hf, 0.9));
        const th = Math.random() * TAU, rr = Math.pow(Math.random(), 0.6) * localHalf;
        stars.push({ x: cx + Math.cos(th) * rr, y: y + Math.sin(th) * rr * 0.18, r: rand(1.4, 2.8), ph: rand(0, TAU), sp: rand(0.5, 1.5), kind: 'dot' });
      }
      const wishes = [
        { x: 0.50, y: 0.115, s: 1.5 },
        { x: 0.36, y: 0.40, s: 1.1 },
        { x: 0.64, y: 0.42, s: 1.1 },
        { x: 0.31, y: 0.66, s: 1.0 },
        { x: 0.69, y: 0.67, s: 1.0 }
      ];
      for (const w of wishes) {
        stars.push({ x: W * w.x, y: H * w.y, r: 9 * w.s, ph: rand(0, TAU), sp: rand(0.4, 0.9), kind: 'wish', pop: 0, s: w.s });
      }
      sparkles = [];
    }

    function draw(t) {
      raf = null;
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, H * 0.5, 5, cx, H * 0.5, H * 0.55);
      g.addColorStop(0, 'rgba(244, 199, 106, .13)'); g.addColorStop(1, 'rgba(244, 199, 106, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, H * 0.5, H * 0.55, 0, TAU); ctx.fill();
      ctx.restore();
      for (const s of stars) {
        if (s.kind === 'dot') {
          const a = 0.55 + 0.45 * Math.sin(t * 0.002 * s.sp + s.ph);
          ctx.globalAlpha = 0.55 + 0.35 * a;
          ctx.fillStyle = Math.random() < 0.5 ? '#f6d27c' : '#f6b3c0';
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
        } else {
          if (s.pop > 0) s.pop = Math.max(0, s.pop - dt * 1.6);
          const base = reduce ? 1 : 0.85 + 0.15 * Math.sin(t * 0.0025 * s.sp + s.ph);
          const R = s.r * base * (1 + s.pop * 0.9);
          ctx.globalAlpha = 1;
          const gg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, R * 3.4);
          gg.addColorStop(0, 'rgba(255, 241, 196, .95)'); gg.addColorStop(0.3, 'rgba(244, 199, 106, .45)'); gg.addColorStop(1, 'rgba(244, 199, 106, 0)');
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(s.x, s.y, R * 3.4, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff6d8';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * TAU - Math.PI / 2;
            const rr = k % 2 === 0 ? R : R * 0.3;
            const px = s.x + Math.cos(ang) * rr, py = s.y + Math.sin(ang) * rr;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
        }
      }
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const p = sparkles[i];
        if (!reduce) { p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.vx *= 0.99; p.vy *= 0.99; p.life -= 1; }
        else p.life -= 2;
        if (p.life <= 0) { sparkles.splice(i, 1); continue; }
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!reduce && active && !document.hidden) raf = requestAnimationFrame(draw);
    }

    function ensureLoop() {
      if (raf || reduce || !active || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }

    function onTap(ev) {
      if (ev.type === 'pointerdown' && ev.pointerType === 'mouse') { /* 由 click 处理，避免双触发 */ }
      const rect = cv.getBoundingClientRect();
      const x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
      const y = (ev.touches ? ev.touches[0].clientY : ev.clientY) - rect.top;
      let hit = null, best = 34 * 34;
      for (const s of stars) {
        if (s.kind !== 'wish') continue;
        const d = (s.x - x) ** 2 + (s.y - y) ** 2;
        if (d < best) { best = d; hit = s; }
      }
      if (!hit) return;
      hit.pop = 1;
      const n = reduce ? 10 : 22;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = rand(0.8, 3.2);
        sparkles.push({ x: hit.x, y: hit.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, r: rand(1.2, 2.8), life: 34 + Math.random() * 26, max: 60, color: Math.random() < 0.5 ? '#fff1c4' : '#f6b3c0' });
      }
      if (reduce) draw(performance.now()); else ensureLoop();
    }
    cv.addEventListener('click', onTap);

    function start() {
      resize();
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      if (reduce) draw(performance.now()); else ensureLoop();
    }
    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(start, 200); });
    start();
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        es.forEach(e => { active = e.isIntersecting; if (active) ensureLoop(); else if (raf) { cancelAnimationFrame(raf); raf = null; } });
      }, { threshold: 0.05 });
      io.observe(wrap);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ensureLoop(); });
  }

  /* =============================================================
     6 · 路线图动效
     ============================================================= */
  function initRoute() {
    const svg = $('#routeSvg');
    if (!svg) return;
    const path = $('#journeyPath');
    const spark = $('#spark');
    const cities = $$('.city');
    let len = 0;
    try { len = path.getTotalLength(); } catch (e) { len = 600; }
    const reduce = reduceMotion;

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        es.forEach(e => { if (e.isIntersecting) { cities.forEach(c => c.classList.add('in')); io.disconnect(); } });
      }, { threshold: 0.25 });
      io.observe(svg);
    } else cities.forEach(c => c.classList.add('in'));

    let t0 = 0;
    function tick(t) {
      if (!t0) t0 = t;
      const period = 9000;
      const p = reduce ? 0.62 : ((t - t0) % period) / period;
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const pt = path.getPointAtLength(len * eased);
      spark.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      if (!reduce && !document.hidden) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !reduce) { t0 = 0; requestAnimationFrame(tick); }
    });
  }

  /* =============================================================
     7 · 彩蛋弹窗
     ============================================================= */
  function initModal() {
    const open = $('#secretBtn'), modal = $('#secretModal'), close = $('#secretClose');
    if (!open || !modal) return;
    let lastFocus = null;
    function show() {
      lastFocus = document.activeElement;
      modal.hidden = false;
      requestAnimationFrame(() => modal.classList.add('show'));
      if (close) close.focus();
      document.documentElement.style.overflow = 'hidden';
    }
    function hide() {
      modal.classList.remove('show');
      setTimeout(() => { modal.hidden = true; document.documentElement.style.overflow = ''; if (lastFocus) lastFocus.focus(); }, 260);
    }
    open.addEventListener('click', show);
    if (close) close.addEventListener('click', hide);
    modal.addEventListener('click', (e) => { if (e.target === modal) hide(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) hide();
      if (e.key === 'Tab' && !modal.hidden) {
        const f = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* =============================================================
     启动
     ============================================================= */
  function boot() {
    initSky();
    initMusic();
    initEnvelope();
    initLetters();
    initScroll();
    initTree();
    initWishTree();
    initRoute();
    initModal();
    document.body.classList.add('ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
