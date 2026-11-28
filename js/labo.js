/* Labo virtuel — missions guidées façon jeu : une histoire, une assistante (Dr Nour),
   des manipulations à faire soi-même sur la paillasse, des mesures, des questions,
   des points, des étoiles et un badge. Tout est calculé ici, sans site externe. */
(function () {
  'use strict';
  let T = fr => fr;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fx = (x, d = 2) => Number(x).toFixed(d).replace('.', ',');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const num = s => { const v = parseFloat(String(s).trim().replace(/\s/g, '').replace(',', '.').replace(/[×x]10\^?/i, 'e')); return isFinite(v) ? v : NaN; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const mix = (c1, c2, k) => { k = clamp(k, 0, 1); const a = c1.match(/\w\w/g).map(h => parseInt(h, 16)), b = c2.match(/\w\w/g).map(h => parseInt(h, 16)); return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * k).toString(16).padStart(2, '0')).join(''); };
  let AC;
  function beep(k) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
      const f = { ok: [660, 990, .25], ko: [240, 150, .3], tick: [1800, 1500, .03], win: [523, 1046, .6], pour: [500, 420, .12], click: [900, 700, .05] }[k] || [500, 500, .2];
      o.type = k === 'tick' ? 'square' : 'sine';
      o.frequency.setValueAtTime(f[0], n); o.frequency.linearRampToValueAtTime(f[1], n + f[2]);
      g.gain.setValueAtTime(k === 'tick' ? .03 : .08, n); g.gain.exponentialRampToValueAtTime(.001, n + f[2] + .05);
      o.connect(g).connect(AC.destination); o.start(n); o.stop(n + f[2] + .1);
    } catch (e) { /* pas de son */ }
  }
  const mem = {
    get(k) { try { return JSON.parse(localStorage.getItem('labo-' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('labo-' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const M = {};
  let cur = null;

  /* ================= moteur ================= */
  function close() {
    if (!cur) return;
    try { cur.scene && cur.scene.destroy && cur.scene.destroy(); } catch (e) { /* ignore */ }
    cur.ov.remove(); document.body.classList.remove('lb-open');
    document.removeEventListener('keydown', cur.key);
    const cb = cur.onClose; cur = null; if (cb) cb();
  }
  function open(id, onClose) {
    const m = M[id]; if (!m) return;
    close();
    const S = {}, fired = new Set();
    let i = -1, score = 0, waiting = null, done = false;
    const max = m.steps.reduce((a, s) => a + (s.quiz || s.input ? 20 : s.task ? (s.pts || 10) : 0), 0);
    const ov = document.createElement('div');
    ov.className = 'lb-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', m.titre);
    ov.innerHTML = `<header class="lb-top"><span class="lb-tag">🧪 ${T('Labo virtuel', 'المختبر الافتراضي')}</span><b class="lb-tt">${m.icon} ${m.titre}</b>
        <div class="lb-prog" aria-hidden="true"><i></i></div><span class="lb-stp"></span><span class="lb-score">⭐ <b>0</b> pts</span>
        <button type="button" class="lb-x" aria-label="${T('Quitter la mission', 'الخروج من المهمة')}">✕</button></header>
      <div class="lb-main"><div class="lb-scene" dir="ltr" lang="fr"></div>
        <aside class="lb-side" dir="ltr" lang="fr"><div class="lb-bot"><div class="lb-av" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#e0f2fe"/><path d="M14 58c2-12 10-17 18-17s16 5 18 17" fill="#fff" stroke="#94a3b8"/><path d="M28 42l4 7 4-7" fill="#38bdf8"/><circle cx="32" cy="27" r="12" fill="#c68b59"/><path d="M19 26c0-10 6-15 13-15s13 5 13 15c-3-5-8-7-13-7s-10 2-13 7z" fill="#3f2a1d"/><circle cx="27.5" cy="28" r="1.6" fill="#1e293b"/><circle cx="36.5" cy="28" r="1.6" fill="#1e293b"/><path d="M28 33q4 3 8 0" stroke="#7c2d12" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="23" y="24.5" width="8" height="6" rx="2.5" fill="none" stroke="#0f172a" stroke-width="1.2"/><rect x="33" y="24.5" width="8" height="6" rx="2.5" fill="none" stroke="#0f172a" stroke-width="1.2"/><path d="M31 27h2" stroke="#0f172a" stroke-width="1.2"/></svg></div>
          <div><small>Dr Nour · ${T('ton assistante de labo', 'مساعدتك في المختبر')}</small><div class="lb-bub"></div></div></div>
          <div class="lb-act"></div>
          <details class="lb-nb" open><summary>📓 ${T('Cahier de labo', 'دفتر المختبر')}</summary><table><tbody></tbody></table></details></aside></div>
      <div class="lb-toast" role="status" aria-live="polite"></div>`;
    document.body.appendChild(ov); document.body.classList.add('lb-open');
    const bub = $('.lb-bub', ov), act = $('.lb-act', ov), nb = $('.lb-nb tbody', ov), sceneEl = $('.lb-scene', ov);
    const tx = x => typeof x === 'function' ? x(S) : x;
    let toastT;
    const toast = (msg, kind) => { const e = $('.lb-toast', ov); e.className = 'lb-toast on ' + (kind || ''); e.innerHTML = msg; clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), kind === 'bad' ? 4200 : 3000); };
    const add = d => {
      score = Math.max(0, score + d); $('.lb-score b', ov).textContent = score;
      if (d) { const p = document.createElement('span'); p.className = 'lb-pop ' + (d > 0 ? 'up' : 'down'); p.textContent = (d > 0 ? '+' : '') + d; $('.lb-score', ov).appendChild(p); setTimeout(() => p.remove(), 1200); }
    };
    const hl = () => $$('[data-for]', sceneEl).forEach(e => e.classList.toggle('lb-hl', !!waiting && e.dataset.for.split(' ').includes(waiting)));
    const api = {
      S, fx, beep, rnd, pick, clamp, gauss, mix,
      emit(ev) {
        fired.add(ev);
        if (done || !waiting || waiting !== ev) return;
        const st = m.steps[i]; waiting = null; hl();
        add(st.pts || 10); beep('ok');
        act.innerHTML = `<div class="lb-good">✔ ${tx(st.ok) || T('Bravo, objectif atteint !', 'أحسنت، تم الهدف !')}</div><button type="button" class="lb-btn lb-next">${T('Continuer', 'متابعة')} ›</button>`;
        $('.lb-next', act).addEventListener('click', next); $('.lb-next', act).focus({ preventScroll: true });
      },
      wait: () => waiting,
      note(k, v) {
        let r = $$('tr', nb).find(x => x.dataset.k === k);
        if (!r) { r = document.createElement('tr'); r.dataset.k = k; r.innerHTML = '<th></th><td></td>'; nb.appendChild(r); }
        r.firstChild.textContent = k; r.lastChild.textContent = v; r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash');
      },
      warn(msg, pen) { if (pen) add(-pen); beep('ko'); toast('⚠️ ' + msg + (pen ? ` <b>(−${pen})</b>` : ''), 'bad'); },
      info(msg) { toast(msg, 'info'); },
    };
    function prog() {
      const n = m.steps.length;
      $('.lb-prog i', ov).style.width = (100 * Math.max(0, i) / n) + '%';
      $('.lb-stp', ov).textContent = T('Étape', 'المرحلة') + ' ' + Math.min(i + 1, n) + ' / ' + n;
    }
    function next() {
      i++; prog();
      const st = m.steps[i];
      if (!st) return finish();
      waiting = null; hl();
      act.innerHTML = '';
      if (st.say) {
        bub.innerHTML = tx(st.say);
        act.innerHTML = `<button type="button" class="lb-btn lb-next">${tx(st.btn) || T('Continuer', 'متابعة')} ›</button>`;
        $('.lb-next', act).addEventListener('click', next);
      } else if (st.task) {
        bub.innerHTML = tx(st.bubble) || T('À toi de manipuler sur la paillasse !', 'دورك الآن : نفّذ على طاولة المختبر !');
        act.innerHTML = `<div class="lb-goal"><span>🎯 ${T('Objectif', 'الهدف')}</span>${tx(st.task)}</div>${st.hint ? `<button type="button" class="lb-hint">💡 ${T('Indice', 'تلميح')}</button><p class="lb-hintx" hidden>${tx(st.hint)}</p>` : ''}`;
        const hb = $('.lb-hint', act); if (hb) hb.addEventListener('click', () => { hb.hidden = true; $('.lb-hintx', act).hidden = false; });
        waiting = st.wait; hl();
        if (fired.has(st.wait)) setTimeout(() => api.emit(st.wait), 400);
      } else if (st.quiz) {
        bub.innerHTML = tx(st.quiz);
        const a = tx(st.a) || 0, opts = tx(st.opts).map((o, j) => [o, j]).sort(() => Math.random() - .5);
        let tries = 0;
        act.innerHTML = `<div class="lb-q">${opts.map(([o, j]) => `<button type="button" data-j="${j}">${o}</button>`).join('')}</div><div class="lb-fb"></div>`;
        $$('.lb-q button', act).forEach(b => b.addEventListener('click', () => {
          if (+b.dataset.j === a) {
            $$('.lb-q button', act).forEach(x => { x.disabled = true; }); b.classList.add('ok');
            const p = tries ? 8 : 20; add(p); beep('ok');
            $('.lb-fb', act).innerHTML = `<p class="lb-good">✔ ${tries ? T('Oui, c’est ça.', 'نعم، هذا هو.') : T('Excellent, du premier coup !', 'ممتاز، من أول محاولة !')}</p>${st.why ? `<p class="lb-why">${tx(st.why)}</p>` : ''}<button type="button" class="lb-btn lb-next">${T('Continuer', 'متابعة')} ›</button>`;
            $('.lb-next', act).addEventListener('click', next);
          } else { tries++; b.disabled = true; b.classList.add('ko'); beep('ko'); $('.lb-fb', act).innerHTML = `<p class="lb-bad">✘ ${T('Non… réfléchis encore !', 'لا… فكّر مرة أخرى !')}</p>`; }
        }));
      } else if (st.input) {
        bub.innerHTML = tx(st.input);
        let tries = 0;
        act.innerHTML = `<form class="lb-in"><input inputmode="decimal" autocomplete="off" aria-label="${T('Ta réponse', 'جوابك')}" placeholder="?"><span>${st.unit || ''}</span><button class="lb-btn">${T('Valider', 'تحقق')}</button></form>${st.help ? `<p class="lb-help">${tx(st.help)}</p>` : ''}<div class="lb-fb"></div>`;
        const f = $('form', act), inp = $('input', f); inp.focus({ preventScroll: true });
        f.addEventListener('submit', ev => {
          ev.preventDefault();
          const v = num(inp.value); if (isNaN(v)) { inp.focus(); return; }
          const want = tx(st.ans), tol = Math.max(st.abs || 0, Math.abs(want) * (st.tol || .03));
          const fin = (ok, p) => {
            f.querySelectorAll('input, button').forEach(x => { x.disabled = true; });
            if (p) add(p);
            if (st.note) api.note(tx(st.note), fx(ok ? v : want, st.nd != null ? st.nd : 2) + ' ' + (st.unit || ''));
            $('.lb-fb', act).innerHTML = (ok ? `<p class="lb-good">✔ ${T('Juste !', 'صحيح !')}</p>` : `<p class="lb-bad">${T('La bonne valeur était', 'القيمة الصحيحة هي')} ≈ <b>${fx(want, st.nd != null ? st.nd : 2)} ${st.unit || ''}</b></p>`)
              + (st.why ? `<p class="lb-why">${tx(st.why)}</p>` : '') + `<button type="button" class="lb-btn lb-next">${T('Continuer', 'متابعة')} ›</button>`;
            $('.lb-next', act).addEventListener('click', next); $('.lb-next', act).focus({ preventScroll: true });
          };
          if (Math.abs(v - want) <= tol) { beep('ok'); fin(true, [20, 12, 6][tries]); return; }
          tries++; beep('ko');
          if (tries >= 3) { fin(false, 0); return; }
          const ratio = want ? v / want : 0;
          const tip = Math.abs(ratio - 1000) < 50 || Math.abs(ratio - .001) < .0001 ? T('Attention aux unités (facteur 1000) !', 'انتبه للوحدات (عامل 1000) !')
            : ratio < 0 ? T('Attention au signe !', 'انتبه للإشارة !') : v > want ? T('C’est trop grand.', 'القيمة كبيرة جدا.') : T('C’est trop petit.', 'القيمة صغيرة جدا.');
          $('.lb-fb', act).innerHTML = `<p class="lb-bad">✘ ${tip} ${T('Encore', 'بقيت')} ${3 - tries} ${T('essai(s).', 'محاولة.')}</p>`;
          inp.select();
        });
      }
    }
    function finish() {
      done = true; waiting = null; hl(); prog();
      const r = max ? score / max : 1, st = r >= .85 ? 3 : r >= .6 ? 2 : 1;
      const best = mem.get(m.id) || { s: 0, st: 0 };
      if (score > best.s) mem.set(m.id, { s: score, st: Math.max(st, best.st) });
      beep('win');
      bub.innerHTML = tx(m.fin) || T('Mission accomplie !', 'تمت المهمة !');
      act.innerHTML = `<div class="lb-end"><div class="lb-stars">${[1, 2, 3].map(k => `<span class="${k <= st ? 'on' : ''}">★</span>`).join('')}</div>
        <p><b>${score}</b> / ${max} pts</p><p class="lb-badge">🏅 ${T('Badge obtenu', 'وسام')} : <b>${m.badge}</b></p>
        <div class="lb-endb"><button type="button" class="lb-btn lb-again">↺ ${T('Rejouer', 'أعد اللعب')}</button><button type="button" class="lb-btn ghost lb-quit">${T('Fermer', 'إغلاق')}</button></div></div>`;
      $('.lb-again', act).addEventListener('click', () => open(id, onClose));
      $('.lb-quit', act).addEventListener('click', close);
      const c = document.createElement('div'); c.className = 'lb-confetti';
      c.innerHTML = Array.from({ length: 60 }, () => `<i style="left:${rnd(0, 100)}%;background:${pick(['#f59e0b', '#22c55e', '#3b82f6', '#ec4899', '#a855f7'])};animation-delay:${rnd(0, .8)}s;animation-duration:${rnd(1.6, 3)}s"></i>`).join('');
      ov.appendChild(c); setTimeout(() => c.remove(), 4000);
    }
    const key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    $('.lb-x', ov).addEventListener('click', close);
    cur = { ov, key, onClose, scene: null, S, step: () => m.steps[i] };
    cur.scene = m.scene(sceneEl, api);
    next();
  }

  /* petits outils de scène */
  const ctl = (html) => `<div class="lb-ctl">${html}</div>`;
  const B = (id, label, f, extra = '') => `<button type="button" class="lb-c" data-b="${id}"${f ? ` data-for="${f}"` : ''}${extra}>${label}</button>`;
  const G = (title, html) => `<div class="lb-g"><small>${title}</small><div>${html}</div></div>`;
  const on = (root, h) => root.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b && !b.disabled && h[b.dataset.b]) { beep('click'); h[b.dataset.b](b); } });
  function svgX(svg, ev) { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
  function loop(fn) { let id, last = performance.now(), live = true; const f = n => { if (!live) return; const dt = Math.min(.05, (n - last) / 1000); last = n; fn(dt); id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => { live = false; cancelAnimationFrame(id); }; }

  /* ================= 1. Préparer une solution (TC) ================= */
  M.solution = {
    id: 'solution', ch: ['tcc-concentration', 'tcc-mole'], icon: '⚗️', duree: '10 min',
    titre: 'La solution bleue du TP', badge: 'Préparateur de précision',
    resume: 'Calcule, pèse, dissous et ajuste au trait de jauge : prépare 100,0 mL de sulfate de cuivre à 0,100 mol/L sans rien gaspiller.',
    scene(root, api) {
      const S = api.S;
      S.tared = false; S.mass = 0; S.weighed = false; S.trans = false; S.lvl = 0; S.diss = false; S.stop = false; S.capsule = 1.23;
      root.innerHTML = `<svg class="lb-svg" viewBox="0 0 760 420" role="img" aria-label="Paillasse : balance, fiole jaugée">
        <defs><clipPath id="sol-cl"><path d="M547 120h26v120a72 72 0 1 1-26 0z"/></clipPath><clipPath id="sol-zc"><circle cx="680" cy="110" r="62"/></clipPath>
          <linearGradient id="sol-gl" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
        <rect x="0" y="372" width="760" height="48" fill="var(--lb-bench)"/>
        <g class="lb-bal" data-for="tare pese"><rect x="50" y="300" width="220" height="72" rx="10" fill="#334155"/><rect x="70" y="318" width="110" height="36" rx="5" fill="#0b1220"/>
          <text id="sol-d" x="172" y="344" text-anchor="end" font-family="monospace" font-size="22" fill="#4ade80">0,00 g</text>
          <rect x="195" y="324" width="58" height="26" rx="6" fill="#f59e0b" class="lb-hot" data-b="tare" data-for="tare"/><text x="224" y="342" text-anchor="middle" font-size="12" font-weight="700" fill="#111" pointer-events="none">TARE</text>
          <rect x="85" y="286" width="150" height="12" rx="4" fill="#94a3b8"/><path d="M110 286q50-22 100 0z" fill="#e2e8f0" stroke="#64748b"/>
          <g id="sol-pile"></g></g>
        <g><rect x="300" y="300" width="56" height="72" rx="8" fill="#dbeafe" stroke="#64748b"/><rect x="304" y="290" width="48" height="14" rx="3" fill="#475569"/>
          <rect x="304" y="325" width="48" height="26" fill="#fff"/><text x="328" y="342" text-anchor="middle" font-size="10" font-weight="700" fill="#1e3a8a">CuSO₄</text>
          <circle cx="316" cy="362" r="3" fill="#2563eb"/><circle cx="330" cy="365" r="3" fill="#1d4ed8"/><circle cx="342" cy="361" r="3" fill="#2563eb"/></g>
        <g><path d="M400 300h40l6 72h-52z" fill="#e0f2fe" stroke="#64748b"/><path d="M420 300v-22q0-8 10-12l30-12" fill="none" stroke="#64748b" stroke-width="5"/><text x="420" y="345" text-anchor="middle" font-size="10" fill="#0369a1">eau dist.</text></g>
        <g id="sol-fiole" class="lb-rot"><path d="M547 104h26v16" fill="none" stroke="#94a3b8"/>
          <rect x="545" y="96" width="30" height="16" rx="4" fill="#fbbf24" id="sol-stop" opacity="0"/>
          <g clip-path="url(#sol-cl)"><rect id="sol-liq" x="480" y="372" width="160" height="0" fill="#7dd3fc"/><g id="sol-cry"></g></g>
          <path d="M547 120h26v120a72 72 0 1 1-26 0z" fill="url(#sol-gl)" stroke="#64748b" stroke-width="2.5"/>
          <path d="M542 178h36" stroke="#ef4444" stroke-width="2"/><text x="582" y="182" font-size="10" fill="#ef4444">trait de jauge</text>
          <text x="560" y="330" text-anchor="middle" font-size="12" font-weight="700" fill="#334155">100 mL</text></g>
        <g id="sol-zoom" opacity="0"><circle cx="680" cy="110" r="64" fill="#fff" stroke="#0ea5e9" stroke-width="4"/>
          <g clip-path="url(#sol-zc)"><rect x="640" y="40" width="80" height="150" fill="#f8fafc"/><path id="sol-men" d="" fill="#7dd3fc"/>
            <rect x="640" y="40" width="80" height="150" fill="none" stroke="#94a3b8" stroke-width="3"/><path d="M618 110h124" stroke="#ef4444" stroke-width="2.5"/></g>
          <text x="680" y="36" text-anchor="middle" font-size="11" fill="#0369a1">loupe : col de la fiole</text></g>
        <text id="sol-v" x="560" y="400" text-anchor="middle" font-size="13" fill="var(--lb-ink)"></text>
      </svg>` + ctl(G('Balance', B('tare', 'TARE', 'tare') + B('p50', '+0,50 g', 'pese') + B('p10', '+0,10 g', 'pese') + B('p01', '+0,01 g', 'pese') + B('m01', '−0,01 g', 'pese') + B('val', '✔ Valider la pesée', 'pese'))
        + G('Fiole jaugée', B('verse', 'Verser + rincer la capsule', 'transfert') + B('moit', 'Eau : à moitié', 'moitie') + B('agit', '🔄 Agiter', 'agite') + B('piss', 'Pissette (≈ 5 mL)', 'jauge') + B('gtt', 'Goutte (0,1 mL)', 'jauge') + B('homog', 'Boucher et retourner', 'homog')));
      const d = $('#sol-d', root), liq = $('#sol-liq', root);
      const yOf = v => v <= 90 ? 372 - v / 90 * 132 : 240 - (v - 90) / 10 * 62;
      function draw() {
        d.textContent = fx(S.tared ? S.mass : S.mass + S.capsule) + ' g';
        const n = Math.round(Math.min(S.mass, 2.5) / .05);
        $('#sol-pile', root).innerHTML = S.trans ? '' : Array.from({ length: n }, (_, k) => `<circle cx="${160 + ((k * 37) % 23) - 11}" cy="${281 - Math.floor(k / 6) * 3}" r="3" fill="${k % 2 ? '#2563eb' : '#1d4ed8'}"/>`).join('');
        $('#sol-cry', root).innerHTML = S.trans && !S.diss ? Array.from({ length: 30 }, (_, k) => `<circle cx="${528 + (k * 13) % 64}" cy="${366 - (k % 3) * 4}" r="3" fill="#1d4ed8"/>`).join('') : '';
        const y = yOf(S.lvl); liq.setAttribute('y', y); liq.setAttribute('height', 372 - y + 4);
        const c = S.diss && S.lvl ? (S.weighed ? S.mass : 0) / 159.6 / (S.lvl / 1000) : 0;
        liq.setAttribute('fill', S.lvl ? api.mix('cfeffd', '1d6fe0', clamp(c / .2, 0, 1)) : 'none');
        $('#sol-stop', root).setAttribute('opacity', S.stop ? 1 : 0);
        const z = $('#sol-zoom', root); z.setAttribute('opacity', S.lvl >= 92 ? 1 : 0);
        const my = 110 - (S.lvl - 100) * 60;
        $('#sol-men', root).setAttribute('d', `M640 200V${my - 8}Q680 ${my + 10} 720 ${my - 8}V200z`);
        $('#sol-men', root).setAttribute('fill', liq.getAttribute('fill'));
        $('#sol-v', root).textContent = S.lvl ? (S.lvl >= 92 ? 'Volume ≈ ' + fx(S.lvl, 1) + ' mL' : 'Fiole remplie environ à ' + Math.round(S.lvl) + ' %') : '';
      }
      const reset = () => { S.mass = 0; S.weighed = false; S.trans = false; S.lvl = 0; S.diss = false; S.stop = false; S.tared = false; api.info('🔁 Nouvelle préparation : tare, pèse, verse, dissous puis ajuste au trait.'); };
      const add = x => { if (!S.tared) return api.warn('Tare d’abord la balance avec la capsule vide !', 2); if (S.weighed) return api.info('La pesée est déjà validée.'); S.mass = Math.max(0, Math.round((S.mass + x) * 100) / 100); draw(); };
      on(root, {
        tare() { if (S.weighed) return api.info('Pesée déjà validée.'); S.tared = true; S.mass = 0; draw(); api.emit('tare'); },
        p50: () => add(.5), p10: () => add(.1), p01: () => add(.01), m01: () => add(-.01),
        val() {
          if (!S.tared) return api.warn('Tare d’abord la balance.', 1);
          if (Math.abs(S.mass - 1.60) < .005) { S.weighed = true; api.note('Masse pesée', '1,60 g'); api.emit('pese'); }
          else api.warn(`La balance indique ${fx(S.mass)} g : il faut exactement 1,60 g.`, 1);
        },
        verse() { if (!S.weighed) return api.warn('Valide d’abord une pesée de 1,60 g.'); if (S.trans) return; S.trans = true; api.beep('pour'); draw(); api.emit('transfert'); },
        moit() { if (!S.trans) return api.warn('Verse d’abord le solide dans la fiole.'); if (S.lvl >= 50) return api.info('La fiole est déjà à moitié pleine.'); S.lvl = 50; api.beep('pour'); draw(); api.emit('moitie'); },
        agit() {
          if (!S.lvl) return api.warn('Il faut de l’eau pour dissoudre le solide.');
          const f = $('#sol-fiole', root); f.classList.remove('shake'); void f.getBoundingClientRect(); f.classList.add('shake');
          setTimeout(() => { S.diss = true; draw(); api.emit('agite'); }, 900);
        },
        piss() {
          if (!S.diss) return api.warn('Dissous complètement le solide avant de compléter (agite !).', 1);
          if (S.stop) return;
          S.lvl = Math.round((S.lvl + api.rnd(4.3, 5.4)) * 10) / 10; api.beep('pour'); draw(); chk();
        },
        gtt() {
          if (!S.diss) return api.warn('Dissous d’abord le solide.');
          if (S.lvl < 80) return api.info('Au goutte à goutte, ce serait très long : utilise d’abord la pissette.');
          S.lvl = Math.round((S.lvl + .1) * 10) / 10; api.beep('tick'); draw(); chk();
        },
        homog() {
          if (Math.abs(S.lvl - 100) > .051) return api.warn('Ajuste d’abord exactement au trait de jauge.');
          S.stop = true; draw(); const f = $('#sol-fiole', root); f.classList.add('flip');
          setTimeout(() => { f.classList.remove('flip'); api.note('Solution', 'C = 0,100 mol/L · V = 100,0 mL'); api.emit('homog'); }, 1700);
        },
      });
      function chk() {
        if (S.lvl > 100.051) { api.warn('Trait de jauge dépassé : la solution est trop diluée, il faut tout recommencer !', 5); setTimeout(() => { reset(); draw(); }, 1600); return; }
        if (Math.abs(S.lvl - 100) <= .051) { api.info('🎯 Le bas du ménisque est tangent au trait de jauge !'); api.emit('jauge'); }
      }
      draw();
      return {};
    },
    steps: [
      { say: 'Bienvenue au labo ! Je suis Dr Nour. Pour la séance de TP de demain, le technicien a besoin de <b>100,0 mL de solution de sulfate de cuivre</b> (CuSO₄) de concentration <b>C = 0,100 mol/L</b>. C’est toi qui la prépares… sans gaspiller !<br><small>Donnée : M(CuSO₄) = 159,6 g/mol.</small>', btn: 'C’est parti' },
      { input: 'Première étape : le calcul. Quelle quantité de matière <b>n</b> de CuSO₄ faut-il dissoudre ?', unit: 'mol', ans: .01, tol: .02, nd: 4, note: 'n(CuSO₄)', help: 'Tu peux écrire 0,01 ou 1e-2.', why: 'n = C·V = 0,100 × 0,1000 = 1,00×10⁻² mol (le volume en litres !).' },
      { input: 'Quelle masse <b>m</b> de CuSO₄ faut-il peser ?', unit: 'g', ans: 1.596, abs: .02, note: 'm à peser', why: 'm = n·M = 1,00×10⁻² × 159,6 ≈ 1,60 g.' },
      { task: 'La capsule est sur la balance : appuie sur <b>TARE</b> pour remettre l’affichage à zéro.', wait: 'tare', hint: 'Le bouton orange TARE est sur la balance (ou dans la barre « Balance »).' },
      { task: 'Avec la spatule, prélève exactement <b>1,60 g</b> de cristaux bleus, puis valide la pesée.', wait: 'pese', pts: 15, hint: 'Approche-toi avec +0,50 g et +0,10 g, puis termine avec +0,01 g. Tu as dépassé ? « −0,01 g ».' },
      { quiz: 'Quelle verrerie permet d’obtenir un volume de 100,0 mL <b>précis</b> ?', opts: ['La fiole jaugée', 'Le bécher', 'L’éprouvette graduée', 'L’erlenmeyer'], a: 0, why: 'La fiole jaugée est étalonnée pour UN seul volume, très précis, repéré par le trait de jauge.' },
      { task: 'Verse les cristaux dans la fiole jaugée avec l’entonnoir et rince la capsule à l’eau distillée.', wait: 'transfert', hint: 'Bouton « Verser + rincer la capsule ». Rincer permet de ne perdre aucun cristal.' },
      { task: 'Remplis la fiole <b>environ à moitié</b> avec de l’eau distillée.', wait: 'moitie' },
      { quiz: 'Pourquoi n’ajoute-t-on que la moitié de l’eau avant d’agiter ?', opts: ['Pour bien dissoudre tout le solide avant d’ajuster le volume', 'Pour que la solution finale soit plus concentrée', 'Parce que le sulfate de cuivre réagit avec trop d’eau', 'Pour économiser l’eau distillée'], a: 0, why: 'Avec une fiole à moitié vide, on peut agiter efficacement. Et le volume se règle seulement quand tout est dissous.' },
      { task: 'Agite doucement jusqu’à <b>dissolution complète</b> des cristaux.', wait: 'agite', ok: 'Tous les cristaux ont disparu : la solution est homogène et bleue.' },
      { task: 'Complète avec la pissette, puis <b>goutte à goutte</b> jusqu’au trait de jauge. On ne peut pas retirer d’eau !', wait: 'jauge', pts: 25, hint: 'Regarde la loupe : le bas du ménisque doit être tangent au trait rouge. Au-dessus de 95 mL, passe au goutte à goutte.', ok: 'Parfait : 100,0 mL exactement !' },
      { task: 'Bouche la fiole et retourne-la plusieurs fois pour <b>homogénéiser</b>.', wait: 'homog' },
      { input: '<b>Bonus dilution :</b> pour préparer 50,0 mL de solution fille à 0,0100 mol/L à partir de ta solution, quel volume de solution mère faut-il prélever ?', unit: 'mL', ans: 5, tol: .02, note: 'V₀ à prélever', why: 'La quantité de soluté se conserve : C₀·V₀ = C₁·V₁ ⇒ V₀ = 0,0100 × 50,0 / 0,100 = 5,00 mL, prélevés à la pipette jaugée.' },
    ],
    fin: 'Mission accomplie ! Ta solution est prête pour le TP. Calcul, pesée précise, dissolution, mise au trait : tu as suivi le vrai protocole des chimistes.',
  };

  /* ================= 2. Dosage du vinaigre (1Bac / 2Bac) ================= */
  M.titrage = {
    id: 'titrage', ch: ['1bc-dosages', '2bc-dosage', '2bc-acidebase'], icon: '🧫', duree: '15 min',
    titre: 'Le vinaigre est-il conforme ?', badge: 'Inspecteur qualité',
    resume: 'Burette, pH-mètre et indicateur coloré : dose un vinaigre commercial et découvre s’il respecte son étiquette.',
    scene(root, api) {
      const S = api.S, Va = 10, Vw = 40, Cb = .1, Ka = Math.pow(10, -4.76);
      S.fraude = Math.random() < .4;
      S.C0 = Math.round((S.fraude ? api.rnd(.64, .72) : api.rnd(.8, .86)) * 1000) / 1000;
      S.Ca = S.C0 / 10; S.Veq = S.Ca * Va / Cb;
      S.fill = false; S.lvl = null; S.ind = null; S.stir = false; S.Vb = 0; S.pts = [[0, 0]]; S.vir = null; S.der = false;
      const pH = Vb => {
        const V = Va + Vw + Vb, CA = S.Ca * Va / V, Na = Cb * Vb / V;
        let lo = -14, hi = 0;
        for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2, h = Math.pow(10, mid), f = h + Na - 1e-14 / h - CA * Ka / (Ka + h); if (f > 0) hi = mid; else lo = mid; }
        return -(lo + hi) / 2;
      };
      S.pts = [[0, pH(0)]];
      const col = p => {
        if (S.ind === 'php') return p < 8.2 ? '#eaf4ff' : api.mix('fbcfe8', 'd61f8a', (p - 8.2) / 1.8);
        if (S.ind === 'bbt') return p < 6 ? '#f2dd2c' : p < 7.6 ? api.mix('a8c93a', '2b8a9e', (p - 6) / 1.6) : '#2050c8';
        if (S.ind === 'hel') return p < 3.1 ? '#d7263d' : p < 4.4 ? api.mix('e2522f', 'f2b62e', (p - 3.1) / 1.3) : '#f2c12e';
        return '#eaf4ff';
      };
      const gx = v => 400 + v * 17, gy = p => 396 - p * 24;
      let grid = '';
      for (let v = 0; v <= 20; v += 2) grid += `<path d="M${gx(v)} 60V396" class="lb-grid"/><text x="${gx(v)}" y="412" text-anchor="middle" class="lb-ax">${v}</text>`;
      for (let p = 0; p <= 14; p += 2) grid += `<path d="M400 ${gy(p)}H740" class="lb-grid"/><text x="392" y="${gy(p) + 4}" text-anchor="end" class="lb-ax">${p}</text>`;
      root.innerHTML = `<svg class="lb-svg" viewBox="0 0 760 430" role="img" aria-label="Dosage pH-métrique">
        <rect x="0" y="396" width="370" height="34" fill="var(--lb-bench)"/>
        <rect x="28" y="20" width="8" height="376" fill="#64748b"/><rect x="10" y="388" width="120" height="10" rx="3" fill="#475569"/><path d="M32 70H142" stroke="#64748b" stroke-width="6"/>
        <g data-for="remplir zero virage courbe"><rect x="140" y="30" width="20" height="232" rx="3" fill="#f8fafc" stroke="#64748b" stroke-width="2"/>
          <rect id="ti-liq" x="142" y="40" width="16" height="0" fill="#dbeafe"/>
          ${Array.from({ length: 26 }, (_, k) => `<path d="M140 ${40 + k * 8}h${k % 5 ? 5 : 9}" stroke="#334155"/>${k % 5 ? '' : `<text x="136" y="${44 + k * 8}" text-anchor="end" font-size="9" fill="var(--lb-ink)">${k}</text>`}`).join('')}
          <rect x="138" y="262" width="24" height="10" rx="2" fill="#0f766e"/><path d="M150 272v16" stroke="#64748b" stroke-width="3"/><circle id="ti-drop" cx="150" cy="292" r="3.5" fill="#bfdbfe" opacity="0"/></g>
        <rect x="80" y="372" width="140" height="24" rx="6" fill="#334155"/><circle cx="196" cy="384" r="6" id="ti-led" fill="#475569"/>
        <g><path d="M92 300v70h116v-70" fill="none" stroke="#64748b" stroke-width="2.5"/><rect id="ti-sol" x="94" y="318" width="112" height="51" fill="#eaf4ff"/>
          <circle id="ti-swirl" cx="150" cy="322" r="16" fill="#d61f8a" opacity="0"/><rect id="ti-bar" x="138" y="362" width="24" height="5" rx="2.5" fill="#f8fafc" stroke="#94a3b8"/></g>
        <path d="M188 250v110" stroke="#475569" stroke-width="7" stroke-linecap="round"/><path d="M188 250q30-40 80 0" fill="none" stroke="#475569" stroke-width="2"/>
        <rect x="250" y="250" width="100" height="62" rx="8" fill="#1e293b"/><rect x="258" y="260" width="84" height="30" rx="4" fill="#0b1220"/>
        <text id="ti-ph" x="338" y="281" text-anchor="end" font-family="monospace" font-size="15" fill="#4ade80">pH 0,00</text><text x="300" y="304" text-anchor="middle" font-size="9" fill="#94a3b8">pH-mètre</text>
        <text id="ti-v" x="150" y="16" text-anchor="middle" font-size="12" fill="var(--lb-ink)">burette vide</text>
        <rect x="400" y="60" width="340" height="336" fill="var(--lb-scr)" stroke="var(--lb-line)"/>${grid}
        <text x="570" y="428" text-anchor="middle" class="lb-ax">V_b (mL)</text><text x="414" y="54" class="lb-ax">pH</text>
        <polyline id="ti-der" fill="none" stroke="#a855f7" stroke-width="2" stroke-dasharray="5 3" points=""/>
        <polyline id="ti-cur" fill="none" stroke="#0ea5e9" stroke-width="2.5" points=""/><g id="ti-dots"></g>
      </svg>` + ctl(G('Burette (soude 0,100 mol/L)', B('fill', 'Remplir', 'remplir') + B('zero', 'Ajuster le zéro', 'zero'))
        + G('Indicateur', B('hel', 'Hélianthine', 'indic') + B('bbt', 'BBT', 'indic') + B('php', 'Phénolphtaléine', 'indic'))
        + G('Bécher', B('stir', '🧲 Agitateur', 'agit'))
        + G('Verser', B('v1', '+1 mL', 'virage courbe') + B('v05', '+0,5 mL', 'virage courbe') + B('vg', '+1 goutte', 'virage courbe'))
        + G('Graphe', B('der', 'dpH/dV') + B('raz', '↺ Recommencer')));
      function draw() {
        const p = pH(S.Vb);
        $('#ti-ph', root).textContent = 'pH ' + fx(p);
        const liq = $('#ti-liq', root);
        if (S.fill) { const y = 40 + (S.lvl + S.Vb) * 8; liq.setAttribute('y', y); liq.setAttribute('height', Math.max(0, 262 - y)); } else liq.setAttribute('height', 0);
        $('#ti-v', root).textContent = S.fill ? (S.lvl < 0 ? 'niveau au-dessus du zéro' : 'V_b = ' + fx(S.Vb) + ' mL') : 'burette vide';
        $('#ti-sol', root).setAttribute('fill', col(p));
        $('#ti-led', root).setAttribute('fill', S.stir ? '#22c55e' : '#475569');
        $('#ti-bar', root).classList.toggle('spin', S.stir);
        $('#ti-cur', root).setAttribute('points', S.pts.map(([v, q]) => gx(v) + ',' + gy(q)).join(' '));
        $('#ti-dots', root).innerHTML = S.pts.map(([v, q]) => `<circle cx="${gx(v)}" cy="${gy(q)}" r="2.6" fill="#0284c7"/>`).join('');
        let der = '';
        if (S.der && S.pts.length > 2) {
          const D = []; for (let k = 1; k < S.pts.length; k++) { const [v1, p1] = S.pts[k - 1], [v2, p2] = S.pts[k]; if (v2 > v1) D.push([(v1 + v2) / 2, (p2 - p1) / (v2 - v1)]); }
          const mx = Math.max(...D.map(x => x[1]), 1); der = D.map(([v, d]) => gx(v) + ',' + (396 - d / mx * 300)).join(' ');
        }
        $('#ti-der', root).setAttribute('points', der);
      }
      const pour = dv => {
        if (!S.fill || S.lvl < 0) return api.warn(S.fill ? 'Ajuste d’abord le niveau au zéro.' : 'Remplis d’abord la burette.');
        if (!S.stir) return api.warn('Mets l’agitateur en marche : sinon le mélange n’est pas homogène.', 1);
        if (S.Vb + dv > 25.001) return api.warn('La burette ne contient que 25 mL.');
        const before = pH(S.Vb);
        S.Vb = Math.round((S.Vb + dv) * 100) / 100; S.pts.push([S.Vb, pH(S.Vb)]);
        const dr = $('#ti-drop', root); dr.classList.remove('fall'); void dr.getBoundingClientRect(); dr.classList.add('fall');
        api.beep(dv < .1 ? 'tick' : 'pour');
        if (S.ind === 'php' && before < 8.2 && pH(S.Vb + .3) > 8.2) { const sw = $('#ti-swirl', root); sw.classList.remove('flash'); void sw.getBoundingClientRect(); sw.classList.add('flash'); }
        draw();
        const p = pH(S.Vb);
        if (S.ind === 'php' && p >= 8.6 && S.vir == null) { S.vir = S.Vb; api.note('Virage de la phénolphtaléine', fx(S.Vb) + ' mL'); api.emit('virage'); }
        if (S.Vb - S.Veq > .6 && api.wait() === 'virage' && !S.over) { S.over = true; api.warn('Trop loin ! Le virage est dépassé. Recommence en versant goutte à goutte près de l’équivalence.', 3); }
        if (S.Vb >= 16) api.emit('courbe');
      };
      on(root, {
        fill() { S.fill = true; S.lvl = -1.4; api.beep('pour'); draw(); api.emit('remplir'); },
        zero() { if (!S.fill) return api.warn('Remplis d’abord la burette.'); S.lvl = 0; draw(); api.emit('zero'); },
        hel() { S.ind = 'hel'; draw(); api.warn('Hélianthine : virage entre 3,1 et 4,4. Le saut de pH de ce dosage se situe bien plus haut : elle changerait de couleur trop tôt !', S.pH1 ? 0 : (S.pH1 = 3)); },
        bbt() { S.ind = 'bbt'; draw(); api.warn('BBT : virage entre 6,0 et 7,6. Ici le pH à l’équivalence est voisin de 8,7 : le BBT n’est pas le meilleur choix.', S.pH2 ? 0 : (S.pH2 = 3)); },
        php() { S.ind = 'php'; draw(); api.emit('indic'); },
        stir() { S.stir = !S.stir; draw(); if (S.stir) api.emit('agit'); },
        v1: () => pour(1), v05: () => pour(.5), vg: () => pour(.05),
        der() { S.der = !S.der; draw(); },
        raz() { S.over = false; S.Vb = 0; S.pts = [[0, pH(0)]]; if (S.fill) S.lvl = 0; if (api.wait() === 'virage') S.vir = null; draw(); api.info('Nouveau bécher : Va = 10,0 mL de vinaigre dilué + 40 mL d’eau.'); },
      });
      draw();
      return {};
    },
    steps: [
      { say: '<b>Mission qualité !</b> Une étiquette annonce : « vinaigre à 5° », c’est-à-dire environ <b>50 g d’acide éthanoïque par litre</b>. Vérifions-le !<br>On a dilué le vinaigre 10 fois. Dans le bécher : <b>Va = 10,0 mL</b> de vinaigre dilué (+ 40 mL d’eau pour immerger l’électrode). Solution titrante : soude <b>Cb = 0,100 mol/L</b>.', btn: 'Au travail' },
      { task: 'Rince puis <b>remplis la burette</b> avec la solution de soude.', wait: 'remplir' },
      { task: '<b>Ajuste le zéro</b> : le bas du ménisque doit être sur la graduation 0.', wait: 'zero' },
      { quiz: 'Quelle est l’équation de la réaction support du dosage ?', opts: ['CH₃COOH + HO⁻ → CH₃COO⁻ + H₂O', 'CH₃COOH + H₂O → CH₃COO⁻ + H₃O⁺', 'H₃O⁺ + HO⁻ → 2 H₂O', 'CH₃COO⁻ + H₃O⁺ → CH₃COOH + H₂O'], a: 0, why: 'L’acide dosé (CH₃COOH) réagit avec la base titrante (HO⁻). Cette réaction est rapide, totale et unique : elle convient pour un dosage.' },
      { quiz: 'Le pH à l’équivalence sera voisin de 8,7. Quel indicateur coloré choisir ?', opts: ['Phénolphtaléine (zone 8,2 – 10)', 'BBT (zone 6,0 – 7,6)', 'Hélianthine (zone 3,1 – 4,4)', 'N’importe lequel'], a: 0, why: 'La zone de virage de l’indicateur doit contenir le pH à l’équivalence.' },
      { task: 'Ajoute quelques gouttes du bon <b>indicateur</b> dans le bécher.', wait: 'indic' },
      { task: 'Mets en marche l’<b>agitateur magnétique</b>.', wait: 'agit' },
      { task: 'Verse la soude : vite au début, puis <b>goutte à goutte</b>. Arrête-toi dès que la teinte rose <b>persiste</b> !', wait: 'virage', pts: 25, hint: 'Surveille le pH-mètre : quand le pH dépasse 6, le saut approche. Passe alors à « +1 goutte ».', ok: s => `Virage pour V = ${fx(s.vir)} mL : la solution reste rose. C’est l’équivalence repérée par colorimétrie.` },
      { task: 'Continue à verser jusqu’à <b>16 mL</b> pour tracer toute la courbe pH = f(V<sub>b</sub>).', wait: 'courbe', hint: 'Après l’équivalence, tu peux verser 1 mL à la fois.' },
      { input: 'Repère sur la courbe le volume versé à l’équivalence <b>V<sub>E</sub></b> : milieu du saut de pH, ou pic de la courbe dérivée (bouton « dpH/dV »).', unit: 'mL', ans: s => s.Veq, abs: .35, note: 'V_E', why: 'À l’équivalence, le pH varie brutalement et la dérivée dpH/dV est maximale.' },
      { input: 'Calcule la concentration <b>Ca</b> de la solution diluée.', unit: 'mol/L', ans: s => s.Ca, tol: .05, nd: 4, note: 'Ca (diluée)', why: 'À l’équivalence, les réactifs ont été mélangés dans les proportions stœchiométriques : Ca·Va = Cb·V<sub>E</sub>, donc Ca = Cb·V<sub>E</sub>/Va.' },
      { input: 'Le vinaigre a été dilué 10 fois. Quelle est la concentration <b>C₀</b> du vinaigre commercial ?', unit: 'mol/L', ans: s => s.C0, tol: .05, nd: 3, note: 'C₀ (vinaigre)', why: 'C₀ = 10 × Ca.' },
      { input: 'Concentration massique <b>t = C₀·M</b>, avec M(CH₃COOH) = 60 g/mol ?', unit: 'g/L', ans: s => s.C0 * 60, tol: .05, nd: 1, note: 't (vinaigre)' },
      { quiz: 'L’étiquette annonce environ 50 g/L. Ta conclusion ?', opts: ['Conforme : l’écart est inférieur à 5 %', 'Non conforme : le vinaigre est trop dilué', 'Non conforme : le vinaigre est trop concentré', 'Impossible de conclure'], a: s => s.fraude ? 1 : 0, why: s => `Tu trouves t ≈ ${fx(s.C0 * 60, 0)} g/L, soit un écart de ${fx(Math.abs(s.C0 * 60 - 50) / 50 * 100, 0)} % avec 50 g/L.` + (s.fraude ? ' Ce vinaigre a été coupé avec de l’eau : rapport transmis à la répression des fraudes !' : ' Le fabricant respecte son étiquette.') },
      { quiz: 'Pourquoi le pH à l’équivalence est-il <b>supérieur à 7</b> ?', opts: ['La solution contient l’ion éthanoate CH₃COO⁻, une base faible', 'Il reste de l’acide éthanoïque', 'La soude est en excès', 'L’eau se dissocie'], a: 0, why: 'À l’équivalence, tout l’acide est transformé en sa base conjuguée CH₃COO⁻ : la solution est basique.' },
    ],
    fin: 'Bravo, inspecteur ! Dosage réalisé : équivalence repérée par colorimétrie et par pH-métrie, puis calcul de la concentration et conclusion argumentée.',
  };

  /* ================= 3. Dipôle RC : le flash (2Bac) ================= */
  M.rc = {
    id: 'rc', ch: ['2b-rc'], icon: '📸', duree: '12 min',
    titre: 'Le flash mystère', badge: 'Maître de l’oscilloscope',
    resume: 'Charge et décharge un condensateur dont l’étiquette a disparu : mesure τ à l’oscilloscope et retrouve sa capacité.',
    scene(root, api) {
      const S = api.S, E = 6;
      S.C = api.pick([47, 68, 100, 150]); S.R = 2; S.K = 0; S.uc = 0; S.scope = false; S.tr = []; S.t = 0; S.charged = false; S.dis = false; S.l63 = false; S.cur = .2;
      const tau = () => S.R * 1e3 * S.C * 1e-6;
      const sx = t => 390 + t / 2 * 360, sy = u => 290 - u / 8 * 240;
      let grid = '';
      for (let k = 0; k <= 10; k++) grid += `<path d="M${390 + k * 36} 50V290" class="lb-sgrid"/>`;
      for (let k = 0; k <= 8; k++) grid += `<path d="M390 ${50 + k * 30}H750" class="lb-sgrid"/>`;
      root.innerHTML = `<svg class="lb-svg" viewBox="0 0 760 400" role="img" aria-label="Circuit RC et oscilloscope">
        <g class="lb-wire"><path d="M50 300V250M50 230V90H150"/><path d="M150 150H120V200M120 280V330H50"/><path d="M50 330V300"/><path d="M120 330H330V265M330 245V120H310M250 120H220"/></g>
        <path d="M34 250h32M42 230h16" stroke="var(--lb-ink)" stroke-width="3"/><text x="18" y="245" class="lb-lab">E</text><text x="10" y="262" class="lb-ax">6,0 V</text>
        <circle cx="150" cy="90" r="5" class="lb-node"/><circle cx="150" cy="150" r="5" class="lb-node"/><text x="152" y="78" class="lb-lab">1</text><text x="152" y="170" class="lb-lab">2</text>
        <g data-for="charge decharge rapide" class="lb-hot" data-b="k"><circle cx="220" cy="120" r="5" class="lb-node"/><path id="rc-k" d="M220 120L155 120" stroke="var(--lb-ink)" stroke-width="4" stroke-linecap="round"/><rect x="140" y="70" width="90" height="100" fill="transparent"/><text x="190" y="62" class="lb-lab">K</text></g>
        <circle cx="120" cy="240" r="22" fill="#fef9c3" stroke="var(--lb-ink)" stroke-width="2"/><path d="M105 225l30 30M135 225l-30 30" stroke="var(--lb-ink)" stroke-width="2"/>
        <circle id="rc-glow" cx="120" cy="240" r="60" fill="url(#rc-g)" opacity="0"/><defs><radialGradient id="rc-g"><stop offset="0" stop-color="#fff7ad"/><stop offset="1" stop-color="#fde047" stop-opacity="0"/></radialGradient></defs>
        <text x="148" y="244" class="lb-ax">flash</text>
        <rect x="250" y="110" width="60" height="20" fill="var(--lb-scr)" stroke="var(--lb-ink)" stroke-width="2.5"/><text id="rc-rl" x="280" y="102" text-anchor="middle" class="lb-lab">R = 2 kΩ</text>
        <path d="M310 245h40M310 265h40" stroke="var(--lb-ink)" stroke-width="4"/><text x="262" y="260" class="lb-lab">C = ?</text>
        <g id="rc-probe" opacity="0"><path d="M330 235C350 200 370 210 390 230" stroke="#eab308" stroke-width="3" fill="none"/><path d="M330 330C360 340 380 330 392 310" stroke="#64748b" stroke-width="3" fill="none"/></g>
        <rect x="380" y="40" width="380" height="290" rx="12" fill="#0f172a"/><rect x="390" y="50" width="360" height="240" fill="#052e16"/>${grid}
        <path id="rc-63" d="" stroke="#f472b6" stroke-dasharray="6 4" stroke-width="1.5"/><path id="rc-cur" d="" stroke="#38bdf8" stroke-width="1.5"/>
        <polyline id="rc-tr" fill="none" stroke="#facc15" stroke-width="2.5" points=""/>
        <text x="396" y="310" fill="#cbd5e1" font-size="12">Y1 : 1 V/div · balayage : 0,2 s/div</text><text id="rc-read" x="744" y="310" text-anchor="end" fill="#7dd3fc" font-size="12"></text>
        <text id="rc-u" x="396" y="68" fill="#facc15" font-size="13" font-family="monospace"></text>
      </svg>` + ctl(G('Oscilloscope', B('probe', 'Brancher Y1 aux bornes de C', 'branche') + B('l63', 'Ligne 0,63·E'))
        + G('Résistance R', B('r1', '1 kΩ', 'rapide') + B('r2', '2 kΩ') + B('r5', '5 kΩ'))
        + G('Interrupteur K', B('k1', 'Position 1 (charge)', 'charge rapide') + B('k2', 'Position 2 (flash)', 'decharge'))
        + G('Curseur temps', `<input type="range" min="0" max="2" step="0.005" value="0.2" class="lb-range" aria-label="Curseur de temps">`));
      const rd = $('#rc-read', root);
      function draw() {
        $('#rc-k', root).setAttribute('d', S.K === 1 ? 'M220 120L155 92' : S.K === 2 ? 'M220 120L155 148' : 'M220 120L165 105');
        $('#rc-rl', root).textContent = 'R = ' + S.R + ' kΩ';
        $('#rc-probe', root).setAttribute('opacity', S.scope ? 1 : 0);
        $('#rc-tr', root).setAttribute('points', S.scope ? S.tr.map(([t, u]) => sx(t) + ',' + sy(u)).join(' ') : '');
        $('#rc-63', root).setAttribute('d', S.l63 ? `M390 ${sy(.63 * E)}H750` : '');
        $('#rc-cur', root).setAttribute('d', S.scope ? `M${sx(S.cur)} 50V290` : '');
        let u = null; for (const [t, v] of S.tr) { if (t <= S.cur) u = v; else break; }
        rd.textContent = S.scope && u != null ? `t = ${fx(S.cur * 1000, 0)} ms ; uc = ${fx(u)} V` : '';
        $('#rc-u', root).textContent = S.scope ? 'uc = ' + fx(S.uc) + ' V' : '';
        $$('[data-b^="r"]', root).forEach(b => b.classList.toggle('sel', b.dataset.b === 'r' + S.R));
      }
      const sw = k => {
        if (k === 1 && !S.scope) return api.warn('Branche d’abord l’oscilloscope pour voir la charge !');
        if (S.K === k) return;
        S.K = k; S.t = 0; S.u0 = S.uc; S.tr = [[0, S.uc]]; S.tau = tau();
        if (k === 1) S.charged = false;
        draw();
      };
      const setR = r => { if (S.K === 1 && S.uc < 5.9) return api.warn('On ne change pas R pendant la charge : remets K en position 2 d’abord.'); S.R = r; draw(); };
      on(root, {
        probe() { S.scope = true; draw(); api.emit('branche'); },
        l63() { S.l63 = !S.l63; draw(); },
        r1: () => setR(1), r2: () => setR(2), r5: () => setR(5),
        k() { sw(S.K === 1 ? 2 : 1); }, k1: () => sw(1), k2: () => sw(2),
      });
      $('.lb-range', root).addEventListener('input', e => { S.cur = +e.target.value; draw(); });
      const stop = loop(dt => {
        if (!S.K) return;
        S.t += dt; const tt = S.tau;
        S.uc = S.K === 1 ? E + (S.u0 - E) * Math.exp(-S.t / tt) : S.u0 * Math.exp(-S.t / tt);
        if (S.t <= 2) S.tr.push([S.t, S.uc]);
        const g = $('#rc-glow', root); g.setAttribute('opacity', S.K === 2 ? clamp(Math.pow(S.uc / E, 2) * 1.2, 0, 1) : 0);
        if (S.K === 1 && !S.charged && S.uc > .99 * E) {
          S.charged = true;
          if (S.tau1 == null) { S.tau1 = tt; S.R1 = S.R; api.note('Charge n°1', 'R = ' + S.R + ' kΩ'); api.emit('charge'); }
          else if (S.dis && tt <= S.tau1 / 2 + 1e-9) { api.note('τ nouveau', fx(tt * 1000, 0) + ' ms'); api.emit('rapide'); }
          else if (S.dis) api.info(`Avec R = ${S.R} kΩ, τ = R·C n’est pas divisé par 2. Essaie une autre résistance.`);
        }
        if (S.K === 2 && S.uc < .06 && S.tau1 != null && !S.dis) { S.dis = true; api.emit('decharge'); }
        draw();
      });
      draw();
      return { destroy: stop };
    },
    steps: [
      { say: 'Un flash d’appareil photo <b>stocke de l’énergie</b> dans un condensateur, puis la libère d’un coup dans une lampe. Ce condensateur a perdu son étiquette : à toi de retrouver sa <b>capacité C</b> grâce à l’oscilloscope !<br><small>Générateur : E = 6,0 V.</small>', btn: 'Allumer l’oscilloscope' },
      { task: 'Branche la voie <b>Y1</b> de l’oscilloscope aux bornes du condensateur pour visualiser u<sub>C</sub>(t).', wait: 'branche' },
      { quiz: 'Le condensateur est déchargé. Que vaut u<sub>C</sub> <b>juste après</b> le basculement de K en position 1 ?', opts: ['0 V', '6,0 V', '3,0 V', '3,8 V'], a: 0, why: 'La tension aux bornes d’un condensateur est une fonction continue du temps : elle ne peut pas sauter brusquement.' },
      { task: 'Bascule K en <b>position 1</b> et observe la charge jusqu’au bout.', wait: 'charge', hint: 'Clique sur l’interrupteur K ou sur « Position 1 (charge) ».', ok: 'Belle courbe ! u<sub>C</sub>(t) = E·(1 − e<sup>−t/τ</sup>).' },
      { quiz: 'À l’instant t = τ, la tension u<sub>C</sub> vaut :', opts: ['0,63·E', '0,37·E', 'E/2', 'E'], a: 0, why: 'u<sub>C</sub>(τ) = E·(1 − e<sup>−1</sup>) ≈ 0,63·E ≈ 3,8 V.' },
      { input: 'Avec le <b>curseur</b> (et la ligne 0,63·E), mesure la constante de temps <b>τ</b>.', unit: 'ms', ans: s => s.tau1 * 1000, tol: .08, nd: 0, note: 'τ mesurée', help: 'Déplace le curseur jusqu’à ce que u<sub>C</sub> ≈ 3,78 V et lis t.' },
      { input: s => `Déduis la capacité <b>C</b> du condensateur mystère (R = ${s.R1} kΩ pendant la charge).`, unit: 'µF', ans: s => s.C, tol: .1, nd: 0, note: 'C', why: s => `τ = R·C ⇒ C = τ/R = ${fx(s.tau1, 3)} / ${s.R1 * 1000} ≈ ${s.C} µF.` },
      { input: 'Énergie stockée dans le condensateur chargé : <b>E<sub>e</sub> = ½·C·E²</b> ?', unit: 'mJ', ans: s => .5 * s.C * 1e-6 * 36 * 1000, tol: .06, nd: 2, note: 'Énergie stockée', why: s => `E<sub>e</sub> = ½ × ${s.C}×10⁻⁶ × 6,0² ≈ ${fx(.018 * s.C, 2)} mJ.` },
      { task: 'Déclenche le flash : bascule K en <b>position 2</b> !', wait: 'decharge', ok: 'Flash ! L’énergie du condensateur s’est transformée en lumière et en chaleur. u<sub>C</sub>(t) = E·e<sup>−t/τ</sup>.' },
      { quiz: 'Pour que le flash se recharge <b>deux fois plus vite</b>, il faut :', opts: ['Diviser R par 2', 'Multiplier R par 2', 'Doubler E', 'Doubler C'], a: 0, why: 'La durée de charge dépend de τ = R·C, mais pas de E.' },
      { task: 'Choisis la bonne résistance puis <b>recharge</b> le condensateur. Vérifie que τ est divisé par 2.', wait: 'rapide', pts: 20, hint: 'Si tu as chargé avec 2 kΩ, prends 1 kΩ. K en position 2 d’abord, puis change R, puis K en position 1.' },
    ],
    fin: 'Mission accomplie : tu as identifié le condensateur, calculé son énergie et réglé la recharge du flash. C’est le travail d’un vrai technicien électronicien !',
  };

  /* ================= 4. Lentille convergente : le projecteur (1Bac) ================= */
  M.lentille = {
    id: 'lentille', ch: ['1b-lentille', '1b-instruments'], icon: '🎞️', duree: '10 min',
    titre: 'Le projecteur du club cinéma', badge: 'Opticien de génie',
    resume: 'Déplace lentille et écran sur le banc d’optique, obtiens une image nette et démasque la distance focale.',
    scene(root, api) {
      const S = api.S;
      S.f = api.pick([10, 12.5, 15, 20]); S.xl = 50; S.xs = 95;
      const X = cm => 40 + cm * 6.8, h = 1.5, VY = 22;
      const img = () => { const OA = -S.xl; if (S.xl <= S.f + .01) return null; const OAp = 1 / (1 / S.f + 1 / OA); return { OAp, x: S.xl + OAp, g: OAp / OA }; };
      let ticks = '';
      for (let c = 0; c <= 100; c += 5) ticks += `<path d="M${X(c)} 300v${c % 10 ? 6 : 12}" stroke="var(--lb-ink)"/>${c % 10 ? '' : `<text x="${X(c)}" y="326" text-anchor="middle" class="lb-ax">${c}</text>`}`;
      root.innerHTML = `<svg class="lb-svg" viewBox="0 0 760 360" role="img" aria-label="Banc d’optique">
        <defs><filter id="le-bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur id="le-bs" stdDeviation="0"/></filter></defs>
        <rect x="20" y="290" width="720" height="10" rx="3" fill="#64748b"/>${ticks}<text x="745" y="326" class="lb-ax">cm</text>
        <path d="M30 210H735" stroke="var(--lb-line)" stroke-dasharray="4 4"/>
        <rect x="0" y="182" width="32" height="56" rx="6" fill="#334155"/><circle cx="26" cy="210" r="8" fill="#fde047"/>
        <path d="M${X(0)} 210V${210 - h * VY}" stroke="#f97316" stroke-width="4"/><path d="M${X(0) - 6} ${218 - h * VY}l6-9 6 9" fill="#f97316"/><text x="${X(0) + 4}" y="226" class="lb-lab">A</text><text x="${X(0) + 6}" y="${204 - h * VY}" class="lb-lab">B</text>
        <g id="le-rays" stroke="#fde047" stroke-width="1.5" fill="none" opacity=".85"></g>
        <g id="le-scr" class="lb-drag" data-for="net gamma1"><rect x="-6" y="120" width="12" height="170" rx="2" fill="#e2e8f0" stroke="#64748b"/><g id="le-img" filter="url(#le-bl)"></g><rect x="-14" y="285" width="28" height="10" fill="#475569"/><text x="0" y="112" text-anchor="middle" class="lb-lab">écran</text></g>
        <g id="le-len" class="lb-drag" data-for="lens30 gamma1"><ellipse cx="0" cy="210" rx="9" ry="72" fill="#bae6fd" fill-opacity=".6" stroke="#0284c7" stroke-width="2"/><path d="M0 132l-7 8M0 132l7 8M0 288l-7-8M0 288l7-8" stroke="#0284c7" stroke-width="2"/><rect x="-14" y="285" width="28" height="10" fill="#475569"/><text x="0" y="122" text-anchor="middle" class="lb-lab">L</text></g>
        <text id="le-r1" x="24" y="30" class="lb-read"></text><text id="le-r2" x="24" y="52" class="lb-read"></text>
        <g transform="translate(560 18)"><text x="0" y="14" class="lb-ax">netteté</text><rect x="52" y="3" width="130" height="14" rx="7" fill="var(--lb-line)"/><rect id="le-net" x="52" y="3" width="0" height="14" rx="7" fill="#22c55e"/></g>
      </svg>` + ctl(G('Lentille', B('l-5', '−5') + B('l-1', '−0,5') + B('l1', '+0,5') + B('l5', '+5'))
        + G('Écran', B('s-5', '−5') + B('s-1', '−0,5') + B('s-01', '−0,1') + B('s01', '+0,1') + B('s1', '+0,5') + B('s5', '+5'))
        + `<p class="lb-tip">Tu peux aussi <b>glisser</b> la lentille et l’écran à la souris ou au doigt.</p>`);
      const svg = $('svg', root);
      function draw() {
        S.xl = Math.round(clamp(S.xl, 2, 98) * 10) / 10; S.xs = Math.round(clamp(S.xs, 3, 100) * 10) / 10;
        if (S.xs < S.xl + 1) S.xs = Math.round((S.xl + 1) * 10) / 10;
        $('#le-len', root).setAttribute('transform', `translate(${X(S.xl)} 0)`);
        $('#le-scr', root).setAttribute('transform', `translate(${X(S.xs)} 0)`);
        const I = img(), D = S.xs - S.xl;
        $('#le-r1', root).textContent = `Objet → lentille : ${fx(S.xl, 1)} cm   (OA = −${fx(S.xl, 1)} cm)`;
        $('#le-r2', root).textContent = `Lentille → écran : ${fx(D, 1)} cm`;
        let sharp = 0, html = '';
        if (I && I.OAp > 0) {
          const dz = Math.abs(S.xs - I.x), sizeAtScreen = I.g * h * (D / I.OAp);
          sharp = clamp(1 - dz / 6, 0, 1);
          $('#le-bs', root).setAttribute('stdDeviation', Math.min(14, dz * 1.6));
          const top = 210 - sizeAtScreen * VY;
          html = `<path d="M0 210V${top}" stroke="#f97316" stroke-width="4"/><path d="M-6 ${top + (sizeAtScreen < 0 ? -8 : 8)}l6 ${sizeAtScreen < 0 ? 9 : -9} 6 ${sizeAtScreen < 0 ? -9 : 9}" fill="#f97316"/>`;
          const by = 210 - h * VY, fx2 = X(S.xl + S.f);
          const yAt = (x0, y0, x1, y1, x) => y0 + (y1 - y0) * (x - x0) / (x1 - x0);
          $('#le-rays', root).innerHTML = `<path d="M${X(0)} ${by}H${X(S.xl)}L${X(S.xs)} ${yAt(X(S.xl), by, fx2, 210, X(S.xs))}"/><path d="M${X(0)} ${by}L${X(S.xs)} ${yAt(X(0), by, X(S.xl), 210, X(S.xs))}"/>`;
        } else {
          $('#le-bs', root).setAttribute('stdDeviation', 16);
          html = '<ellipse cx="0" cy="210" rx="5" ry="60" fill="#fde047" opacity=".5"/>';
          $('#le-rays', root).innerHTML = '';
        }
        $('#le-img', root).innerHTML = html;
        $('#le-net', root).setAttribute('width', 130 * sharp);
        S.sharp = I && I.OAp > 0 && Math.abs(S.xs - I.x) <= .45;
        S.g = -D / S.xl;
        if (Math.abs(S.xl - 30) <= .25) api.emit('lens30');
        if (S.sharp && Math.abs(S.xl - 30) <= .3 && !S.netOk) { S.netOk = true; S.OAp = D; api.note('OA′ mesurée (OA = −30 cm)', fx(D, 1) + ' cm'); api.emit('net'); }
        if (S.sharp && Math.abs(S.g + 1) < .07) { if (api.wait() === 'gamma1') api.note('γ = −1 : objet-écran', fx(S.xs, 1) + ' cm'); api.emit('gamma1'); }
      }
      on(root, {
        'l-5': () => { S.xl -= 5; draw(); }, 'l-1': () => { S.xl -= .5; draw(); }, l1: () => { S.xl += .5; draw(); }, l5: () => { S.xl += 5; draw(); },
        's-5': () => { S.xs -= 5; draw(); }, 's-1': () => { S.xs -= .5; draw(); }, 's-01': () => { S.xs -= .1; draw(); }, s01: () => { S.xs += .1; draw(); }, s1: () => { S.xs += .5; draw(); }, s5: () => { S.xs += 5; draw(); },
      });
      let drag = null;
      [['#le-len', 'xl'], ['#le-scr', 'xs']].forEach(([sel, k]) => {
        const g = $(sel, root);
        g.addEventListener('pointerdown', e => { drag = k; g.setPointerCapture(e.pointerId); e.preventDefault(); });
        g.addEventListener('pointermove', e => { if (drag !== k) return; const p = svgX(svg, e); S[k] = (p.x - 40) / 6.8; if (k === 'xl' && S.xs < S.xl + 1) S.xs = S.xl + 1; draw(); });
        g.addEventListener('pointerup', () => { drag = null; });
      });
      draw();
      return {};
    },
    steps: [
      { say: 'Le projecteur du <b>club cinéma</b> du lycée est déréglé ! Sur ce banc d’optique : une lampe éclaire l’objet lumineux AB (placé en 0), puis une <b>lentille convergente mystère</b> et un <b>écran</b>. Obtiens une image nette… et démasque la distance focale f′ de la lentille.', btn: 'Allumer la lampe' },
      { task: 'Place la lentille à <b>30,0 cm</b> de l’objet.', wait: 'lens30', hint: 'Glisse la lentille ou utilise les boutons ±5 et ±0,5 de la barre « Lentille ».' },
      { task: 'Déplace l’écran jusqu’à obtenir une <b>image nette</b>.', wait: 'net', pts: 20, hint: 'Regarde le contour de l’image et la barre « netteté ». Termine avec les boutons ±0,1.', ok: 'Image nette ! Elle est renversée.' },
      { quiz: 'L’image obtenue sur l’écran est :', opts: ['Réelle et renversée', 'Virtuelle et droite', 'Réelle et droite', 'Virtuelle et renversée'], a: 0, why: 'Elle se forme sur un écran : elle est réelle. Et elle est renversée par rapport à l’objet.' },
      { input: s => `Avec OA = −30,0 cm et OA′ = +${fx(s.OAp, 1)} cm (distance lentille-écran), calcule <b>f′</b> grâce à la relation de conjugaison 1/OA′ − 1/OA = 1/f′.`, unit: 'cm', ans: s => 1 / (1 / s.OAp + 1 / 30), tol: .04, nd: 1, note: 'f′ calculée', why: s => `1/f′ = 1/${fx(s.OAp, 1)} + 1/30 ⇒ f′ ≈ ${fx(1 / (1 / s.OAp + 1 / 30), 1)} cm.` },
      { input: 'Calcule le <b>grandissement</b> γ = OA′/OA (attention au signe).', unit: '', ans: s => -s.OAp / 30, tol: .05, nd: 2, note: 'γ', why: 'γ < 0 : l’image est renversée. |γ| > 1 : elle est agrandie ; |γ| < 1 : elle est réduite.' },
      { task: 'Le club veut une image de <b>même taille</b> que l’objet (γ = −1). Trouve les positions de la lentille et de l’écran !', wait: 'gamma1', pts: 25, hint: 'Essaie de placer la lentille à 2f′ de l’objet, puis cherche l’image nette.', ok: 'Image nette, de même taille, renversée : γ = −1.' },
      { quiz: 'Pour γ = −1, la distance objet-écran vaut :', opts: ['4f′', '2f′', 'f′', '3f′'], a: 0, why: 'OA = −2f′ et OA′ = +2f′ : la distance AA′ vaut 4f′. C’est la plus petite distance objet-écran possible pour une image réelle.' },
      { quiz: 'Si l’on place l’objet <b>entre le foyer F et la lentille</b>, que voit-on sur l’écran ?', opts: ['Aucune image nette : l’image est virtuelle (effet loupe)', 'Une image très agrandie et nette', 'Une image droite et réduite', 'Une image identique à l’objet'], a: 0, why: 'Si |OA| < f′, l’image est virtuelle, droite et agrandie. On la voit à travers la lentille (loupe), jamais sur un écran.' },
    ],
    fin: 'Mission accomplie : le projecteur est réglé ! Tu sais maintenant utiliser la relation de conjugaison et le grandissement sur un vrai banc d’optique.',
  };

  /* ================= 5. Datation au carbone 14 (2Bac) ================= */
  M.carbone14 = {
    id: 'carbone14', ch: ['2b-radioactivite', '2b-noyaux'], icon: '🦴', duree: '12 min',
    titre: 'Le secret de la grotte', badge: 'Archéologue nucléaire',
    resume: 'Compteur Geiger en main, mesure l’activité d’un charbon de bois préhistorique et calcule son âge grâce au carbone 14.',
    scene(root, api) {
      const S = api.S, B0 = 12, R0 = 76.5;
      S.age = Math.round(api.rnd(9000, 16000) / 100) * 100;
      S.smp = 0; S.run = false; S.hl = 0;
      S.nuc = Array.from({ length: 100 }, () => 1);
      const rate = () => B0 + (S.smp === 1 ? R0 : S.smp === 2 ? R0 * Math.pow(2, -S.age / 5730) : 0);
      root.innerHTML = `<svg class="lb-svg" viewBox="0 0 760 400" role="img" aria-label="Compteur Geiger et grille de noyaux">
        <rect x="0" y="360" width="400" height="40" fill="var(--lb-bench)"/>
        <rect x="40" y="40" width="280" height="140" rx="16" fill="#facc15" stroke="#a16207" stroke-width="3"/><rect x="60" y="60" width="240" height="70" rx="8" fill="#0b1220"/>
        <text id="c-n" x="290" y="102" text-anchor="end" font-family="monospace" font-size="30" fill="#4ade80">N = 0</text><text id="c-t" x="290" y="122" text-anchor="end" font-family="monospace" font-size="13" fill="#86efac">t = 0,0 min</text>
        <text x="70" y="160" font-size="14" font-weight="800" fill="#713f12">GEIGER-MÜLLER</text><circle id="c-led" cx="290" cy="155" r="8" fill="#7f1d1d"/>
        <path d="M180 180v60" stroke="#334155" stroke-width="5"/><rect x="160" y="240" width="40" height="70" rx="8" fill="#94a3b8" stroke="#475569" stroke-width="2"/>
        <g data-for="ref ech bruit"><rect x="110" y="330" width="140" height="18" rx="6" fill="#cbd5e1"/><g id="c-smp"></g></g>
        <g id="c-ping"></g>
        <text x="430" y="30" class="lb-lab">Simulateur : 100 noyaux de ¹⁴C</text>
        <g id="c-grid" data-for="grille"></g>
        <text id="c-hl" x="430" y="372" class="lb-read" style="font-size:12px"></text><text id="c-hl2" x="430" y="392" class="lb-read" style="font-size:12px"></text>
      </svg>` + ctl(G('Échantillon', B('s0', 'Aucun (bruit de fond)', 'bruit') + B('s1', 'Bois actuel (référence)', 'ref') + B('s2', 'Charbon de la grotte', 'ech'))
        + G('Comptage', B('go', '▶ Compter pendant 10 min', 'bruit ref ech'))
        + G('Grille de noyaux', B('half', '⏩ Une demi-vie de plus', 'grille') + B('greset', '↺')));
      function draw() {
        $('#c-smp', root).innerHTML = S.smp === 1 ? '<rect x="140" y="312" width="80" height="20" rx="4" fill="#a16207"/><text x="180" y="326" text-anchor="middle" font-size="10" fill="#fff">bois actuel</text>'
          : S.smp === 2 ? '<path d="M140 332l10-18 22 4 18-8 30 22z" fill="#1f2937"/><text x="180" y="356" text-anchor="middle" font-size="10" fill="var(--lb-ink)">charbon (grotte)</text>' : '';
        $$('[data-b^="s"]', root).forEach(b => b.classList.toggle('sel', b.dataset.b === 's' + S.smp));
        $('#c-grid', root).innerHTML = S.nuc.map((v, k) => `<circle cx="${450 + (k % 10) * 28}" cy="${60 + Math.floor(k / 10) * 30}" r="10" fill="${v ? '#22c55e' : '#94a3b8'}" class="${v === 2 ? 'boom' : ''}"/>`).join('');
        const n = S.nuc.filter(Boolean).length;
        $('#c-hl', root).textContent = `Demi-vies écoulées : ${S.hl} (${S.hl * 5730} ans)`; $('#c-hl2', root).textContent = `Noyaux de ¹⁴C restants : ${n} / 100`;
      }
      let stop = null;
      const count = () => {
        if (S.run) return;
        S.run = true; const mu = rate() * 10, N = Math.max(0, Math.round(mu + Math.sqrt(mu) * api.gauss())), smp = S.smp;
        let t = 0, shown = 0;
        stop = loop(dt => {
          t = Math.min(10, t + dt * 2.2);
          const target = Math.round(N * t / 10);
          if (target > shown) { if (Math.random() < .6) api.beep('tick'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); p.setAttribute('cx', 180 + api.rnd(-30, 30)); p.setAttribute('cy', 300 + api.rnd(-20, 10)); p.setAttribute('r', 3); p.setAttribute('class', 'lb-ping'); $('#c-ping', root).appendChild(p); setTimeout(() => p.remove(), 500); $('#c-led', root).setAttribute('fill', '#ef4444'); setTimeout(() => $('#c-led', root) && $('#c-led', root).setAttribute('fill', '#7f1d1d'), 60); }
          shown = target;
          $('#c-n', root).textContent = 'N = ' + shown; $('#c-t', root).textContent = 't = ' + fx(t, 1) + ' min';
          if (t >= 10) {
            stop(); stop = null; S.run = false;
            const lab = ['Bruit de fond', 'Référence (bois actuel)', 'Charbon de la grotte'][smp];
            api.note(lab + ' — 10 min', N + ' coups');
            if (smp === 0) { S.Nb = N; api.emit('bruit'); }
            if (smp === 1) { S.Nr = N; if (S.Nb != null) api.emit('ref'); else api.info('Mesure aussi le bruit de fond, sans échantillon.'); }
            if (smp === 2) { S.Ne = N; if (S.Nb != null && S.Nr != null) api.emit('ech'); else api.info('Il faut aussi le bruit de fond et la référence.'); }
          }
        });
      };
      on(root, {
        s0() { if (S.run) return; S.smp = 0; draw(); }, s1() { if (S.run) return; S.smp = 1; draw(); }, s2() { if (S.run) return; S.smp = 2; draw(); },
        go: count,
        half() {
          S.nuc = S.nuc.map(v => v ? (Math.random() < .5 ? 2 : 1) : 0); S.hl++; draw(); api.beep('tick');
          setTimeout(() => { S.nuc = S.nuc.map(v => v === 2 ? 0 : v); draw(); if (S.hl >= 2) api.emit('grille'); }, 700);
        },
        greset() { S.nuc = S.nuc.map(() => 1); S.hl = 0; draw(); },
      });
      draw();
      return { destroy: () => stop && stop() };
    },
    steps: [
      { say: 'Des archéologues ont découvert du <b>charbon de bois</b> dans une grotte de l’Oriental marocain. Quel âge a ce foyer préhistorique ? Le <b>carbone 14</b> va nous le dire !<br>Dans un être vivant, la proportion de ¹⁴C reste constante. Après la mort, elle diminue avec une <b>demi-vie t½ = 5730 ans</b>.', btn: 'Ouvrir le labo' },
      { quiz: 'Le noyau ¹⁴₆C contient :', opts: ['6 protons et 8 neutrons', '6 protons et 14 neutrons', '8 protons et 6 neutrons', '14 protons et 6 neutrons'], a: 0, why: 'Z = 6 protons et N = A − Z = 14 − 6 = 8 neutrons.' },
      { quiz: 'Le carbone 14 est radioactif <b>β⁻</b>. Son équation de désintégration est :', opts: ['¹⁴₆C → ¹⁴₇N + ⁰₋₁e', '¹⁴₆C → ¹⁴₅B + ⁰₁e', '¹⁴₆C → ¹⁰₄Be + ⁴₂He', '¹⁴₆C → ¹³₆C + ¹₀n'], a: 0, why: 'Lois de Soddy : conservation du nombre de masse (14 = 14 + 0) et du nombre de charge (6 = 7 − 1).' },
      { task: 'Sur la grille de 100 noyaux, fais passer <b>deux demi-vies</b> et observe.', wait: 'grille', hint: 'Bouton « Une demi-vie de plus », deux fois.', ok: s => `Il reste ${s.nuc.filter(Boolean).length} noyaux : c’est aléatoire, mais proche de 25 en moyenne.` },
      { quiz: 'Après 2 demi-vies, la fraction <b>moyenne</b> de noyaux restants est :', opts: ['1/4', '1/2', '0', '1/8'], a: 0, why: 'Chaque demi-vie divise le nombre de noyaux par 2 : ½ × ½ = ¼. La désintégration d’un noyau est aléatoire, la loi N = N₀·e<sup>−λt</sup> est statistique.' },
      { task: 'Sans échantillon, lance un comptage de 10 min : c’est le <b>bruit de fond</b> (rayons cosmiques, roches…).', wait: 'bruit' },
      { task: 'Place le <b>bois actuel</b> (même masse de carbone) et lance un comptage.', wait: 'ref' },
      { task: 'Place le <b>charbon de la grotte</b> et lance un comptage.', wait: 'ech', ok: 'Beaucoup moins de coups qu’avec le bois actuel : une partie du ¹⁴C a disparu.' },
      { quiz: 'Pourquoi faut-il soustraire le bruit de fond ?', opts: ['Le compteur détecte aussi des rayonnements qui ne viennent pas de l’échantillon', 'Pour corriger la masse de l’échantillon', 'Parce que le compteur s’use', 'Parce que le ¹⁴C se désintègre pendant la mesure'], a: 0, why: 'Seuls les coups dus au ¹⁴C de l’échantillon nous intéressent : activité nette = activité mesurée − bruit de fond.' },
      { input: 'Activité nette de la référence <b>A₀</b> (en désintégrations par minute) ?', unit: 'min⁻¹', ans: s => (s.Nr - s.Nb) / 10, tol: .02, nd: 1, note: 'A₀ (nette)', why: s => `A₀ = (N<sub>réf</sub> − N<sub>bruit</sub>)/10 = (${s.Nr} − ${s.Nb})/10.` },
      { input: 'Âge du charbon : <b>t = t½ · ln(A₀/A) / ln 2</b>, avec A l’activité nette du charbon ?', unit: 'ans', ans: s => 5730 * Math.log((s.Nr - s.Nb) / Math.max(1, s.Ne - s.Nb)) / Math.LN2, tol: .05, abs: 300, nd: 0, note: 'Âge calculé', why: s => `A = (${s.Ne} − ${s.Nb})/10. t = 5730 × ln(A₀/A)/ln 2 ≈ ${fx(5730 * Math.log((s.Nr - s.Nb) / Math.max(1, s.Ne - s.Nb)) / Math.LN2, 0)} ans (valeur réelle de la simulation : ${s.age} ans).` },
    ],
    fin: 'Mission accomplie ! Tu viens de dater un foyer préhistorique comme les chercheurs l’ont fait pour des grottes marocaines comme Taforalt. Radioactivité, lois de Soddy et décroissance : tout y était.',
  };

  const stars = id => { const b = mem.get(id); return b ? '★'.repeat(b.st) + '☆'.repeat(3 - b.st) + ' · ' + b.s + ' pts' : '☆☆☆'; };
  window.LABO = {
    init(o) { if (o && o.t) T = o.t; },
    list: () => Object.values(M),
    for: ch => Object.values(M).filter(m => m.ch.includes(ch)),
    stars, open, close,
    state: () => cur && { S: cur.S, step: cur.step() },
  };
})();
