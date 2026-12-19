/* ============================================================
   마비노기 듀얼: 에린 아레나 — 전투 이펙트 & 사운드
   ============================================================ */
(function (MD) {
  'use strict';
  const FX = {};
  let canvas, ctx, DPR = 1, W = 0, H = 0;
  let parts = [];
  let running = false;

  FX.init = function () {
    canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    if (!running) { running = true; requestAnimationFrame(loop); }
  };
  function resize() {
    if (!canvas) return;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  FX.centerOf = function (el) {
    if (!el) return { x: W / 2, y: H / 2 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  FX.rectOf = function (el) { return el ? el.getBoundingClientRect() : { left: W / 2, top: H / 2, width: 0, height: 0 }; };

  function spawn(x, y, o) {
    const n = o.count || 12;
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + (Math.random() - .5) * (o.spread || Math.PI * 2) : Math.random() * Math.PI * 2;
      const sp = (o.speed || 5) * (0.35 + Math.random() * 0.9);
      parts.push({
        x: x + (Math.random() - .5) * (o.jitter || 0), y: y + (Math.random() - .5) * (o.jitter || 0),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        life: 0, max: (o.life || 0.7) * (0.6 + Math.random() * 0.7),
        size: (o.size || 3) * (0.5 + Math.random() * 0.9),
        color: Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : (o.color || '#ffd35e'),
        gravity: o.gravity != null ? o.gravity : 0.12,
        drag: o.drag || 0.985, shape: o.shape || 'circle', spin: (Math.random() - .5) * 0.3, rot: Math.random() * 6
      });
    }
  }
  FX.burst = spawn;

  function loop() {
    if (!ctx) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += 1 / 60;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx; p.y += p.vy; p.rot += p.spin;
      const t = p.life / p.max, alpha = Math.max(0, 1 - t * t);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = 8;
      if (p.shape === 'spark') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 1.6, -p.size * .35, p.size * 3.2, p.size * .7);
        ctx.restore();
      } else if (p.shape === 'star') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 2 / 5 - Math.PI / 2;
          ctx.lineTo(Math.cos(a) * p.size * 1.6, Math.sin(a) * p.size * 1.6);
          ctx.lineTo(Math.cos(a + Math.PI / 5) * p.size * .7, Math.sin(a + Math.PI / 5) * p.size * .7);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * .5), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    requestAnimationFrame(loop);
  }

  /* ---------- DOM effects ---------- */
  function dom() { return document.getElementById('fx-dom'); }
  function addEl(el) { const d = dom(); if (d) d.appendChild(el); return el; }

  FX.floatNum = function (x, y, text, cls, extra) {
    const el = document.createElement('div');
    el.className = 'float-num ' + (cls || 'dmg');
    el.textContent = text;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    if (extra) el.style.cssText += extra;
    addEl(el);
    setTimeout(() => el.remove(), 1000);
  };

  FX.ring = function (x, y, color, size, cls) {
    const el = document.createElement('div');
    el.className = 'fx-ring ' + (cls || '');
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || '#ffd35e';
    el.style.setProperty('--rs', (size || 180) + 'px');
    addEl(el);
    setTimeout(() => el.remove(), 650);
  };
  FX.flash = function (x, y, color) {
    const el = document.createElement('div');
    el.className = 'fx-burst'; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || '#fff';
    addEl(el); setTimeout(() => el.remove(), 520);
  };
  FX.slash = function (x1, y1, x2, y2, color) {
    const el = document.createElement('div');
    el.className = 'fx-slash';
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    el.style.left = x1 + 'px'; el.style.top = y1 + 'px'; el.style.width = len + 'px';
    el.style.transform = 'rotate(' + ang + 'rad)';
    el.style.color = color || '#ffb347';
    addEl(el); setTimeout(() => el.remove(), 420);
  };
  FX.beam = function (x1, y1, x2, y2, color) {
    const el = document.createElement('div');
    el.className = 'fx-beam';
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    el.style.left = x1 + 'px'; el.style.top = y1 + 'px'; el.style.width = len + 'px';
    el.style.transform = 'rotate(' + ang + 'rad)';
    el.style.color = color || '#9db6ff';
    addEl(el); setTimeout(() => el.remove(), 480);
  };
  FX.pillar = function (x, y, color, h) {
    const el = document.createElement('div');
    el.className = 'fx-pillar'; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || '#9dffc4';
    el.style.setProperty('--ph', (h || 220) + 'px');
    addEl(el); setTimeout(() => el.remove(), 850);
  };
  FX.banner = function (b1, b2, cls, dur) {
    const el = document.createElement('div');
    el.className = 'fx-banner ' + (cls || '');
    el.innerHTML = '<div class="b1"></div>' + (b2 ? '<div class="b2"></div>' : '');
    el.querySelector('.b1').textContent = b1;
    if (b2) el.querySelector('.b2').textContent = b2;
    addEl(el); setTimeout(() => el.remove(), dur || 1500);
  };
  FX.shake = function (el, cls) {
    const target = el || document.getElementById('app');
    if (!target) return;
    const c = cls || 'screen-shake';
    target.classList.remove(c); void target.offsetWidth; target.classList.add(c);
    setTimeout(() => target.classList.remove(c), 380);
  };
  FX.shakeLane = function (el) {
    if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 340);
  };
  FX.shards = function (x, y, color, n) {
    spawn(x, y, { count: n || 10, color: color || '#ffe9a8', speed: 5, size: 3, life: 0.65, shape: 'spark', gravity: 0.28 });
  };

  /* ---------- 사운드 (WebAudio, AudioContext 있을 때만) ---------- */
  const AU = {};
  let actx = null, muted = false;
  try { muted = localStorage.getItem('md_muted') === '1'; } catch (e) { }
  function ctxAudio() {
    if (muted) return null;
    try {
      if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return null;
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      return actx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, vol, when, slideTo) {
    const a = ctxAudio(); if (!a) return;
    try {
      const t0 = a.currentTime + (when || 0);
      const o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(a.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { }
  }
  function noise(dur, vol) {
    const a = ctxAudio(); if (!a) return;
    try {
      const len = Math.floor(a.sampleRate * dur);
      const buf = a.createBuffer(1, len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource(); src.buffer = buf;
      const g = a.createGain(); g.gain.value = vol || 0.08;
      src.connect(g); g.connect(a.destination); src.start();
    } catch (e) { }
  }
  AU.click = () => tone(620, 0.06, 'triangle', 0.05);
  AU.card = () => { tone(520, 0.08, 'triangle', 0.05); tone(780, 0.1, 'sine', 0.04, 0.05); };
  AU.summon = () => { tone(110, 0.28, 'sawtooth', 0.06, 0, 45); noise(0.2, 0.06); tone(330, 0.18, 'triangle', 0.04, 0.08, 520); };
  AU.hit = () => { noise(0.16, 0.09); tone(160, 0.16, 'square', 0.07, 0, 60); };
  AU.magic = () => { tone(480, 0.22, 'sine', 0.06, 0, 960); tone(720, 0.25, 'triangle', 0.04, 0.05, 1400); };
  AU.heal = () => { tone(520, 0.18, 'sine', 0.05, 0, 780); tone(660, 0.22, 'sine', 0.04, 0.08, 990); };
  AU.discard = () => tone(240, 0.12, 'triangle', 0.05, 0, 120);
  AU.levelup = () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.06, i * 0.07)); noise(0.4, 0.04); };
  AU.win = () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.07, i * 0.1)); };
  AU.lose = () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'sine', 0.06, i * 0.16)); };
  AU.pack = () => { tone(300, 0.3, 'sawtooth', 0.05, 0, 900); noise(0.25, 0.05); };
  AU.reveal = (r) => {
    const base = r === 'primordial' ? 1040 : r === 'hero' ? 880 : r === 'legend' ? 740 : r === 'epic' ? 620 : r === 'rare' ? 520 : 440;
    tone(base, 0.25, 'triangle', 0.06, 0, base * 1.5);
    if (r === 'primordial') [1, 1.25, 1.5, 2, 2.5].forEach((m, i) => tone(base * m * 0.75, 0.55, 'sine', 0.045, i * 0.1));
    else if (r === 'legend' || r === 'hero') [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.4, 'sine', 0.05, i * 0.08));
  };
  AU.setMuted = (m) => { muted = m; try { localStorage.setItem('md_muted', m ? '1' : '0'); } catch (e) { } };
  AU.isMuted = () => muted;
  AU.unlock = () => { const a = ctxAudio(); if (a && a.state === 'suspended') { try { a.resume(); } catch (e) { } } };

  MD.FX = FX; MD.Audio = AU;
})(window.MD);
