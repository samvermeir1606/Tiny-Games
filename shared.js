/* Tiny Arcade shared helpers: synthesized sound, header, start screen, particles */
const Arcade = (() => {
  const TAU = Math.PI * 2;
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  const ROOT = document.currentScript ? new URL('.', document.currentScript.src).href : './';

  /* ---------------- preferences (set in the ⚙️ parent corner on the menu) ----------------
     cb: colour-blind mode (colours also get a symbol), big: bigger buttons, calm: fewer effects,
     vibrate: short buzz on hits, quiet: "stille plek" (restaurant) mode: sound locked off and only
     games that work without sound are shown in the menu. cb/big/calm each add a class to <html>: ar-cb, ar-big, ar-calm. */
  const PREFS = { cb: false, big: false, calm: false, vibrate: true, quiet: false };
  const prefs = {};
  Object.keys(PREFS).forEach((k) => { const v = ls.get('ar-pref-' + k); prefs[k] = v == null ? PREFS[k] : v === '1'; });
  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches && ls.get('ar-pref-calm') == null) prefs.calm = true; } catch (e) {}
  function applyPrefs() { ['cb', 'big', 'calm'].forEach((k) => document.documentElement.classList.toggle('ar-' + k, !!prefs[k])); }
  function setPref(k, v) {
    prefs[k] = !!v; ls.set('ar-pref-' + k, v ? '1' : '0'); applyPrefs();
    if (k === 'quiet') applyMute(); // quiet mode forces the sound off; turning it off restores the child's own choice
  }
  applyPrefs();
  function buzz(ms = 15) { if (prefs.vibrate && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }

  // remember recently played pages for the menu
  (() => {
    const m = location.pathname.match(/games\/([\w-]+\.html)$/); if (!m) return;
    let list = []; try { list = JSON.parse(ls.get('ar-recent') || '[]'); } catch (e) {}
    list = ['games/' + m[1], ...list.filter((x) => x !== 'games/' + m[1])].slice(0, 8);
    ls.set('ar-recent', JSON.stringify(list));
  })();
  let ctx, master, noiseBuf, muted = ls.get('ar-mute') === '1' || prefs.quiet;

  /* ---------------- audio engine ---------------- */
  function silentWav() { // silent clip: makes iPhones play Web Audio even with the silent switch on
    const n = 800, sr = 8000, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }
  function wake() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 8;
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85;
      master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      try { navigator.audioSession.type = 'playback'; } catch (e) {}
      try { const a = new Audio(silentWav()); a.loop = true; a.play().catch(() => {}); } catch (e) {}
    }
    if (ctx.state !== 'running') ctx.resume();
    return true;
  }
  const now = () => { wake(); return ctx.currentTime; };
  const hz = (semis, base = 261.63) => base * Math.pow(2, semis / 12);
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(type, f0, f1, t, dur, peak) {
    if (muted || !wake()) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.004, peak, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.06);
  }
  function noise(t, dur, peak, type, freq, q) {
    if (muted || !wake()) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    const g = ctx.createGain(); env(g, t, 0.002, peak, dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.06);
  }
  // configurable voice: pitch curve -> optional filters -> envelope (used for animal sounds)
  function voc(o) {
    if (muted || !wake()) return;
    const t = ctx.currentTime + (o.delay || 0), end = t + o.dur;
    const os = ctx.createOscillator(); os.type = o.type || 'sawtooth';
    os.frequency.setValueAtTime(o.pts[0][1], t);
    o.pts.slice(1).forEach(([dt, f]) => os.frequency.linearRampToValueAtTime(f, t + dt));
    let node = os;
    if (o.pk) { const f = ctx.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = o.pk[0]; f.Q.value = o.pk[1]; f.gain.value = o.pk[2]; node.connect(f); node = f; }
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
    if (o.am) {
      const a = ctx.createGain(); a.gain.value = 1 - o.am[1] / 2;
      const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.am[0]; lg.gain.value = o.am[1] / 2;
      l.connect(lg); lg.connect(a.gain); l.start(t); l.stop(end + 0.05); node.connect(a); node = a;
    }
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1];
      l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(end + 0.05);
    }
    const g = ctx.createGain(), att = Math.min(0.03, o.dur / 4);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.peak, t + att);
    g.gain.setValueAtTime(o.peak, t + o.dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, end);
    node.connect(g); g.connect(master); os.start(t); os.stop(end + 0.05);
  }

  const sfx = {
    tap() { const t = now(); osc('sine', 660, 880, t, 0.08, 0.4); },
    pop(r = 40) { const t = now(); osc('sine', 900 - r * 6 + Math.random() * 200, 200, t, 0.12, 0.6); noise(t, 0.05, 0.35, 'highpass', 2500); },
    flip() { const t = now(); noise(t, 0.04, 0.4, 'bandpass', 1800, 2); osc('triangle', 500, 350, t, 0.06, 0.3); },
    match() { const t = now(); [0, 4, 7].forEach((s, i) => osc('triangle', hz(s, 523.25), 0, t + i * 0.08, 0.35, 0.4)); },
    wrong() { const t = now(); osc('sine', 280, 180, t, 0.3, 0.4); },
    ding() { const t = now(); osc('sine', 880, 0, t, 0.25, 0.5); osc('sine', 1320, 0, t + 0.1, 0.5, 0.5); },
    win() { const t = now(); [0, 4, 7, 12, 16, 19].forEach((s, i) => osc('triangle', hz(s, 523.25), 0, t + i * 0.1, 0.5, 0.4)); },
    whack() { const t = now(); osc('sine', 220, 45, t, 0.22, 1); noise(t, 0.08, 0.5, 'lowpass', 900); },
    miss() { const t = now(); noise(t, 0.07, 0.3, 'lowpass', 500); },
    drop() { const t = now(); osc('sine', 700, 250, t, 0.12, 0.4); },
    place() { const t = now(); osc('triangle', 600, 1000, t, 0.12, 0.4); },
    step(i = 0) { const t = now(); osc('sine', hz([0, 2, 4, 7, 9][i % 5], 392), 0, t, 0.12, 0.25); },
    boing() { const t = now(); osc('sine', 200, 600, t, 0.25, 0.5); },
  };
  const BUZZ = { whack: 25, wrong: [30, 40, 30], win: [20, 60, 20, 60, 40], match: 20, pop: 10, drop: 15, ding: 15 };
  function play(name, ...args) { if (BUZZ[name]) buzz(BUZZ[name]); if (muted || !wake()) return; const f = sfx[name]; if (f) f(...args); }

  function applyMute() {
    muted = prefs.quiet || ls.get('ar-mute') === '1';
    if (master) master.gain.value = muted ? 0 : 0.85;
    if (muted && window.speechSynthesis) speechSynthesis.cancel();
  }
  function setMuted(m) {
    if (prefs.quiet) return; // locked off in quiet-place mode
    muted = m; ls.set('ar-mute', m ? '1' : '0');
    if (master) master.gain.value = m ? 0 : 0.85;
    if (m && window.speechSynthesis) speechSynthesis.cancel();
  }
  function bindMute(b) {
    const paint = () => { b.textContent = prefs.quiet ? '🤫' : muted ? '🔇' : '🔊'; };
    paint();
    b.addEventListener('click', () => {
      if (prefs.quiet) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; } // parent locked the sound off
      setMuted(!muted); paint(); if (!muted) play('tap');
    });
  }
  function say(text) {
    if (muted || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); const vs = speechSynthesis.getVoices(), v = vs.find((x) => x.lang === 'nl-BE') || vs.find((x) => x.lang.toLowerCase().startsWith('nl')); if (v) u.voice = v; u.lang = v ? v.lang : 'nl-NL'; u.rate = 0.9; speechSynthesis.speak(u); } catch (e) {}
  }

  /* ---------------- ui helpers ---------------- */
  function header(title, opts = {}) {
    const bar = document.createElement('div'); bar.className = 'topbar';
    bar.innerHTML = `<button class="ib" data-ar="home" aria-label="Naar het menu">🏠</button><h1>${title}</h1>${opts.extra || ''}<button class="ib" data-ar="mute" aria-label="Geluid"></button>`;
    bar.querySelector('[data-ar=home]').addEventListener('click', () => { location.href = ROOT + 'index.html'; });
    bindMute(bar.querySelector('[data-ar=mute]'));
    const app = document.getElementById('app'); app.insertBefore(bar, app.firstChild);
    return bar;
  }
  /* ---------------- difficulty levels ----------------
     Games pass { key, levels: ['easy text', 'medium text', 'hard text'] } to start()/levelButton().
     The last choice is remembered per game, so each child can just tap their own animal. */
  const LEVELS = [
    { e: '🐣', n: 'Makkelijk', c: 'easy' },
    { e: '🐰', n: 'Gemiddeld', c: 'mid' },
    { e: '🦁', n: 'Moeilijk', c: 'hard' },
  ];
  const painters = [];
  function getLevel(key) { const v = ls.get('ar-lvl-' + key); return v == null ? null : Math.max(0, Math.min(2, +v || 0)); }
  function levelButtons(o, onPick) {
    const last = getLevel(o.key), box = document.createElement('div'); box.className = 'lvls';
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button'); b.className = `lvl ${L.c}${i === last ? ' last' : ''}`;
      b.innerHTML = `<i>${L.e}</i><span><b>${L.n}</b>${o.levels && o.levels[i] ? `<small>${o.levels[i]}</small>` : ''}</span>`;
      b.addEventListener('click', () => { wake(); play('tap'); ls.set('ar-lvl-' + o.key, i); painters.forEach((p) => p()); onPick(i); });
      box.appendChild(b);
    });
    return box;
  }
  function pickLevel(o, cb) {
    const el = document.createElement('div'); el.className = 'overlay soft';
    el.innerHTML = '<button class="ib homebtn" aria-label="Terug">✖</button><div><h1>Kies je niveau</h1><p></p></div>';
    el.querySelector('p').replaceWith(levelButtons(o, (i) => { el.remove(); cb(i); }));
    el.querySelector('.homebtn').addEventListener('click', () => { play('tap'); el.remove(); });
    document.body.appendChild(el);
  }
  // header button showing the current level; tap it to switch level mid-game
  function levelButton(bar, o, cb) {
    const b = document.createElement('button'); b.className = 'ib'; b.setAttribute('aria-label', 'Niveau');
    const paint = () => { const l = getLevel(o.key); b.textContent = LEVELS[l == null ? 0 : l].e; };
    painters.push(paint); paint();
    b.addEventListener('click', () => { play('tap'); pickLevel(o, cb); });
    bar.insertBefore(b, bar.querySelector('[data-ar=mute]'));
    return b;
  }

  function start(o, cb) {
    const el = document.createElement('div'); el.className = 'overlay';
    el.innerHTML = `<button class="ib homebtn" aria-label="Naar het menu">🏠</button><div><div class="big">${o.emoji}</div><h1>${o.title}</h1><p>${o.hint || ''}</p>${o.levels ? '' : `<button class="btn" id="arGo">${o.button || 'Laten we spelen!'}</button>`}</div>`;
    document.body.appendChild(el);
    el.querySelector('.homebtn').addEventListener('click', () => { location.href = ROOT + 'index.html'; });
    if (o.levels) el.querySelector('p').after(levelButtons(o, (i) => { el.remove(); if (cb) cb(i); }));
    else el.querySelector('#arGo').addEventListener('click', () => { wake(); el.remove(); if (cb) cb(); });
  }
  function burst(x, y, list = ['⭐', '✨', '🎵', '💖', '🌈'], n = 6) {
    if (prefs.calm) n = Math.min(n, 2);
    if (document.querySelectorAll('.fxp').length > 50) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span'); s.className = 'fxp'; s.textContent = list[(Math.random() * list.length) | 0];
      const a = Math.random() * TAU, d = 40 + Math.random() * 70;
      s.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 30}px`;
      s.addEventListener('animationend', () => s.remove()); document.body.appendChild(s);
    }
  }
  function confetti(n = 36) {
    if (prefs.calm) n = Math.min(n, 8);
    const list = ['🎉', '⭐', '✨', '💖', '🌈', '🎈', '🎊'];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span'); s.className = 'conf'; s.textContent = list[(Math.random() * list.length) | 0];
      s.style.cssText = `left:${Math.random() * 100}vw;--d:${1.6 + Math.random() * 1.6}s;--dx:${(Math.random() - 0.5) * 120}px;animation-delay:${Math.random() * 0.5}s`;
      s.addEventListener('animationend', () => s.remove()); document.body.appendChild(s);
    }
  }
  const rand = (a) => a[(Math.random() * a.length) | 0];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  ['gesturestart', 'contextmenu', 'dblclick'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume(); });
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register(ROOT + 'sw.js').catch(() => {}));

  return { ls, ROOT, wake, now, hz, osc, noise, voc, play, header, bindMute, start, getLevel, pickLevel, levelButton, prefs, setPref, buzz, burst, confetti, say, rand, shuffle, get muted() { return muted; } };
})();
