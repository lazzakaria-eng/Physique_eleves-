/* Labo 3D — expériences et phénomènes en trois dimensions (three.js, licence MIT).
   Chaque scène se fait tourner à la souris ou au doigt, se règle avec des curseurs
   et affiche des mesures en direct. Les calculs physiques sont faits ici. */
(function () {
  'use strict';
  let Tr = fr => fr;
  const $ = (s, r = document) => r.querySelector(s);
  const fx = (x, d = 2) => Number(x).toFixed(d).replace('.', ',');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let threeP = null;
  const loadThree = () => threeP || (threeP = new Promise((res, rej) => {
    if (window.THREE) return res();
    const s = document.createElement('script'); s.src = 'assets/three/three.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s);
  }));
  const SIMS = {};
  const key0 = list => list.some(x => x[2] != null);
  let cur = null;

  /* ---------- outils 3D ---------- */
  function kit(T) {
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const mat = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: .45, metalness: .1 }, o));
    const sphere = (r, color, o) => new T.Mesh(new T.SphereGeometry(r, 32, 20), mat(color, o));
    const box = (w, h, d, color, o) => new T.Mesh(new T.BoxGeometry(w, h, d), mat(color, o));
    const cyl = (a, b, r, color, o) => {
      const d = V().subVectors(b, a), L = d.length();
      const m = new T.Mesh(new T.CylinderGeometry(r, r, L, 16), typeof color === 'object' ? color : mat(color, o));
      m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
    };
    const arrow = (color, len = 1) => { const a = new T.ArrowHelper(V(1, 0, 0), V(), len, color, .25 * Math.min(1, len + .3), .14); a.line.material.linewidth = 3; return a; };
    const setArrow = (a, origin, vec, k = 1, min = .05) => {
      const L = vec.length() * k; a.position.copy(origin); a.visible = L > min;
      if (a.visible) { a.setDirection(vec.clone().normalize()); a.setLength(L, Math.min(.35, L * .35), Math.min(.2, L * .22)); }
    };
    const label = (text, color = '#ffffff', h = .4, bg) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
      if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(8, 16, 240, 96, 24); g.fill(); }
      g.font = 'bold 72px system-ui, sans-serif'; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 66);
      const tx = new T.CanvasTexture(c);
      const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); s.scale.set(h * 2, h, 1); s.renderOrder = 10; return s;
    };
    const line = (max, color, o = {}) => {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(max * 3), 3)); g.setDrawRange(0, 0);
      const l = new T.Line(g, new T.LineBasicMaterial(Object.assign({ color }, o))); l.frustumCulled = false; l.n = 0; l.max = max;
      l.push = p => { const a = g.attributes.position; if (l.n >= max) { a.array.copyWithin(0, 3); l.n = max - 1; } a.setXYZ(l.n, p.x, p.y, p.z); l.n++; g.setDrawRange(0, l.n); a.needsUpdate = true; };
      l.clear = () => { l.n = 0; g.setDrawRange(0, 0); };
      l.set = pts => { const a = g.attributes.position; pts.forEach((p, i) => a.setXYZ(i, p.x, p.y, p.z)); l.n = pts.length; g.setDrawRange(0, l.n); a.needsUpdate = true; };
      return l;
    };
    const stars = (n = 800, r = 80) => { const g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, s = Math.sqrt(1 - u * u); a.set([r * s * Math.cos(t), r * u, r * s * Math.sin(t)], i * 3); } g.setAttribute('position', new T.BufferAttribute(a, 3)); return new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: .25 })); };
    return { V, mat, sphere, box, cyl, arrow, setArrow, label, line, stars };
  }

  /* ---------- fenêtre ---------- */
  function close() {
    if (!cur) return;
    cur.live = false; cancelAnimationFrame(cur.raf);
    try { cur.ro.disconnect(); } catch (e) { /* ignore */ }
    try { cur.renderer.dispose(); } catch (e) { /* ignore */ }
    document.removeEventListener('keydown', cur.key);
    cur.ov.remove(); document.body.classList.remove('lb-open'); cur = null;
  }
  async function open(id) {
    const def = SIMS[id]; if (!def) return;
    close();
    const ov = document.createElement('div'); ov.className = 'l3-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', def.titre);
    ov.innerHTML = `<header class="lb-top"><span class="l3-ic">${def.icon}</span><span class="l3-hd"><b class="lb-tt">${def.titre}</b><small>🧊 ${Tr('Labo 3D · expérience interactive', 'المختبر ثلاثي الأبعاد · تجربة تفاعلية')}</small></span><span class="l3-sp"></span>
        <button type="button" class="l3-tb" data-a="play">⏸ <span>${Tr('Pause', 'إيقاف')}</span></button><button type="button" class="l3-tb" data-a="reset">↺ <span>${Tr('Recommencer', 'إعادة')}</span></button>
        <button type="button" class="l3-tb" data-a="view">🎥 <span>${Tr('Vue', 'الزاوية')}</span></button>
        <button type="button" class="lb-x" aria-label="${Tr('Fermer', 'إغلاق')}">✕</button></header>
      <div class="l3-main"><div class="l3-cv"><canvas></canvas><div class="l3-hud" hidden><small></small><b></b></div><p class="l3-help">👆 ${Tr('Glisse pour tourner · molette ou pincement pour zoomer', 'اسحب للدوران · العجلة أو الأصابع للتكبير')}</p><button type="button" class="l3-fs" data-a="fs">🖥️ <span>${Tr('Plein écran', 'ملء الشاشة')}</span></button><div class="l3-msg" hidden></div></div>
        <aside class="l3-side" dir="ltr" lang="fr"><p class="l3-intro">${def.resume}</p><div class="l3-ui"></div></aside></div>`;
    document.body.appendChild(ov); document.body.classList.add('lb-open');
    const key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    $('.lb-x', ov).addEventListener('click', close);
    const st = { ov, key, live: true };
    cur = st;
    try { await loadThree(); } catch (e) { $('.l3-ui', ov).innerHTML = '<p>three.js indisponible.</p>'; return; }
    if (cur !== st) return;
    const T = window.THREE, K = kit(T);
    const canvas = $('canvas', ov), box = $('.l3-cv', ov);
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    st.renderer = renderer;
    const cam = new T.PerspectiveCamera(45, 1, .01, 500);
    const orb = { th: .6, ph: 1.1, r: 10, tg: new T.Vector3(), home: null };
    const placeCam = () => { orb.ph = clamp(orb.ph, .05, 3.09); cam.position.set(orb.tg.x + orb.r * Math.sin(orb.ph) * Math.sin(orb.th), orb.tg.y + orb.r * Math.cos(orb.ph), orb.tg.z + orb.r * Math.sin(orb.ph) * Math.cos(orb.th)); cam.lookAt(orb.tg); };
    const ptr = new Map(); let pinch = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); $('.l3-help', ov).classList.add('off'); });
    canvas.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return;
      const [x0, y0] = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 1) { orb.th -= (e.clientX - x0) * .008; orb.ph -= (e.clientY - y0) * .008; }
      else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) orb.r = clamp(orb.r * pinch / d, orb.min, orb.max); pinch = d; }
      placeCam();
    });
    const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); orb.r = clamp(orb.r * Math.exp(e.deltaY * .001), orb.min, orb.max); placeCam(); }, { passive: false });
    const resize = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    st.ro = new ResizeObserver(resize); st.ro.observe(box);

    let scene, sim, paused = false, msgT;
    const ui = $('.l3-ui', ov), hud = $('.l3-hud', ov);
    const sky = ([a, b]) => { box.style.background = `radial-gradient(120% 80% at 50% 0%, ${a}, ${b})`; };
    function build() {
      scene = new T.Scene();
      sky(def.sky || ['#1e293b', '#0f172a']);
      scene.add(new T.HemisphereLight(0xfff7ed, 0x475569, .85));
      const dl = new T.DirectionalLight(0xffffff, 1.15); dl.position.set(5, 10, 7); scene.add(dl);
      const rim = new T.DirectionalLight(0xbfdbfe, .35); rim.position.set(-6, 4, -8); scene.add(rim);
      if (def.shadow) {
        const sc = dl.shadow.camera, z = def.shadow; dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048);
        sc.left = sc.bottom = -z; sc.right = sc.top = z; sc.near = .5; sc.far = 40; sc.updateProjectionMatrix(); dl.shadow.bias = -.0004; dl.shadow.normalBias = .02;
      }
      ui.innerHTML = ''; hud.hidden = true; delete hud.dataset.on;
      const ctx = {
        T, K, scene, cam,
        sky(top, bottom) { sky([top, bottom]); },
        view(r, th, ph, tg = [0, 0, 0], min = r / 6, max = r * 4) { Object.assign(orb, { r, th, ph, min, max }); orb.tg.set(...tg); orb.home = [r, th, ph, tg.slice()]; placeCam(); },
        info(html) { const d = document.createElement('div'); d.className = 'l3-info'; d.innerHTML = html; ui.appendChild(d); return d; },
        slider(label, min, max, step, val, unit, on, nd) {
          const d = document.createElement('label'); d.className = 'l3-sl';
          const dec = nd != null ? nd : (String(step).split('.')[1] || '').length;
          d.innerHTML = `<span>${label}<b>${fx(val, dec)} ${unit}</b></span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
          const inp = $('input', d), b = $('b', d), o = { v: val };
          const fill = () => inp.style.setProperty('--p', ((o.v - min) / (max - min) * 100) + '%'); fill();
          inp.addEventListener('input', () => { o.v = +inp.value; b.textContent = fx(o.v, dec) + ' ' + unit; fill(); if (on) on(o.v); });
          o.set = v => { inp.value = v; o.v = +inp.value; b.textContent = fx(o.v, dec) + ' ' + unit; fill(); };
          ui.appendChild(d); return o;
        },
        buttons(list, sel) {
          const d = document.createElement('div'); d.className = 'l3-bts' + (list.length === 1 ? ' pri' : key0(list) ? ' seg' : ''); ui.appendChild(d);
          list.forEach(([lab, fn, key]) => {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'lb-c'; b.innerHTML = lab;
            if (key != null && key === sel) b.classList.add('sel');
            b.addEventListener('click', () => { if (key != null) { [...d.children].forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } fn(b); });
            d.appendChild(b);
          });
          return d;
        },
        outs(list) {
          const d = document.createElement('div'); d.className = 'l3-out'; ui.appendChild(d);
          const set = {}, first = !hud.dataset.on; hud.dataset.on = 1;
          list.forEach(([k, lab], i) => {
            const r = document.createElement('div'); r.innerHTML = `<small>${lab}</small><b>—</b>`; d.appendChild(r); const c = $('b', r);
            set[k] = v => {
              c.innerHTML = v;
              if (first && i === 0) { const on = v && v !== '—' && v !== '…'; hud.hidden = !on; if (on) { $('small', hud).innerHTML = lab; $('b', hud).innerHTML = v; } }
            };
          });
          return set;
        },
        bars(list) {
          const d = document.createElement('div'); d.className = 'l3-bars'; ui.appendChild(d);
          d.innerHTML = list.map(([lab, col]) => `<div><span>${lab}</span><i><b style="background:${col}"></b></i><em></em></div>`).join('');
          const rows = [...d.children];
          return (vals, max, fmt) => vals.forEach((v, i) => { $('b', rows[i]).style.width = clamp(v / (max || 1) * 100, 0, 100) + '%'; $('em', rows[i]).textContent = fmt ? fmt(v) : fx(v, 3); });
        },
        plot(title, series, ymin, ymax, span = 10) {
          const w = document.createElement('div'); w.className = 'l3-plot'; w.innerHTML = `<small>${title}</small><canvas width="640" height="220"></canvas>`; ui.appendChild(w);
          const c = $('canvas', w), g = c.getContext('2d'), data = [];
          const draw = () => {
            const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
            g.clearRect(0, 0, 640, 220); g.strokeStyle = dark ? '#334155' : '#cbd5e1'; g.lineWidth = 1;
            for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(0, k * 55); g.lineTo(640, k * 55); g.stroke(); }
            if (!data.length) return;
            const t1 = data[data.length - 1][0], t0 = Math.max(0, t1 - span);
            series.forEach(([, col], j) => {
              g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); let st0 = false;
              data.forEach(p => { if (p[0] < t0) return; const x = (p[0] - t0) / span * 640, y = 220 - (p[j + 1] - ymin) / (ymax - ymin) * 220; if (st0) g.lineTo(x, y); else { g.moveTo(x, y); st0 = true; } });
              g.stroke();
            });
          };
          w.insertAdjacentHTML('beforeend', `<p>${series.map(([n, col]) => `<span style="color:${col}">■ ${n}</span>`).join(' ')}</p>`);
          let last = -1;
          return { add(t, ...v) { if (t - last < .03) return; last = t; data.push([t, ...v]); if (data.length > 2000) data.splice(0, 500); draw(); }, reset() { data.length = 0; last = -1; draw(); } };
        },
        msg(html, ms = 2600) { const m = $('.l3-msg', ov); m.innerHTML = html; m.hidden = false; clearTimeout(msgT); msgT = setTimeout(() => { m.hidden = true; }, ms); },
        rebuild: () => build(),
      };
      sim = def.build(ctx) || {};
      if (def.shadow) scene.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } });
      resize();
    }
    build();
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'play') { paused = !paused; b.innerHTML = paused ? `▶ <span>${Tr('Lecture', 'تشغيل')}</span>` : `⏸ <span>${Tr('Pause', 'إيقاف')}</span>`; }
      if (a === 'reset') build();
      if (a === 'view' && orb.home) { const [r, th, ph, tg] = orb.home; Object.assign(orb, { r, th, ph }); orb.tg.set(...tg); placeCam(); }
      if (a === 'fs') { const f = ov; if (document.fullscreenElement) document.exitFullscreen(); else if (f.requestFullscreen) f.requestFullscreen(); }
    });
    let last = performance.now(), tt = 0;
    const frame = n => {
      if (!st.live) return;
      const dt = Math.min(.04, (n - last) / 1000); last = n;
      if (!paused && sim.step) { tt += dt; sim.step(dt, tt); }
      if (sim.always) sim.always(dt);
      renderer.render(scene, cam);
      st.raf = requestAnimationFrame(frame);
    };
    st.raf = requestAnimationFrame(frame);
  }

  /* =============== 1. Gravitation et satellites =============== */
  SIMS.gravitation = {
    id: 'gravitation', ch: ['tc-gravitation', '2b-satellites'], icon: '🛰️', sky: ['#1b2559', '#020617'],
    titre: 'Satellite autour de la Terre', resume: 'Place un satellite à l’altitude de ton choix, donne-lui une vitesse et observe sa trajectoire. La force de gravitation (rouge) est toujours dirigée vers le centre de la Terre.',
    build(c) {
      const { T, K, scene } = c, R = 6.371e6, GM = 3.986e14;
      scene.add(K.stars());
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
      g.fillStyle = '#1e4fd1'; g.fillRect(0, 0, 512, 256);
      let seed = 7; const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 70; k++) { g.fillStyle = ['#3f9e4d', '#5bb35e', '#c2a35b'][k % 3]; g.beginPath(); g.ellipse(rn() * 512, 40 + rn() * 176, 10 + rn() * 40, 6 + rn() * 22, rn() * 3, 0, 7); g.fill(); }
      g.fillStyle = '#f1f5f9'; g.fillRect(0, 0, 512, 14); g.fillRect(0, 242, 512, 14);
      const earth = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.MeshStandardMaterial({ map: new T.CanvasTexture(cv), roughness: .8 }));
      scene.add(earth);
      scene.add(new T.Mesh(new T.SphereGeometry(1.04, 48, 32), new T.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: .15 })));
      const sat = new T.Group(); sat.add(K.box(.08, .08, .08, 0xe5e7eb, { metalness: .6 })); const pn = K.box(.28, .005, .07, 0x1d4ed8, { metalness: .3 }); sat.add(pn); scene.add(sat);
      const trail = K.line(3000, 0xfacc15); scene.add(trail);
      const aF = K.arrow(0xef4444), aV = K.arrow(0x22c55e); scene.add(aF, aV);
      const fl = K.label('F', '#f87171', .35), vl = K.label('v', '#4ade80', .35); scene.add(fl, vl);
      const s = { p: new T.Vector3(), v: new T.Vector3(), sc: 1, crash: 0 };
      const H = c.slider('Altitude h', 200, 36000, 100, 400, 'km', () => reset());
      const KV = c.slider('Vitesse de lancement', .6, 1.45, .01, 1, '× v circulaire', () => reset());
      c.buttons([['ISS (400 km)', () => { H.set(400); KV.set(1); reset(); }], ['GPS (20 200 km)', () => { H.set(20200); KV.set(1); reset(); }], ['Géostationnaire', () => { H.set(35800); KV.set(1); reset(); }], ['Ellipse', () => { KV.set(1.2); reset(); }]]);
      const O = c.outs([['h', 'Altitude actuelle'], ['g', 'Intensité de pesanteur g'], ['F', 'Force sur 1 000 kg'], ['v', 'Vitesse'], ['vc', 'Vitesse circulaire √(GM/r)'], ['T', 'Période circulaire']]);
      c.info('<b>À retenir :</b> F = G·M<sub>T</sub>·m/(R<sub>T</sub>+h)². Plus le satellite est loin, plus la force est faible et plus il tourne lentement. À la vitesse circulaire, l’orbite est un cercle ; plus vite, une ellipse ; trop lentement… il retombe !');
      function reset() {
        const r = R + H.v * 1e3, vc = Math.sqrt(GM / r);
        s.p.set(r, 0, 0); s.v.set(0, 0, -KV.v * vc); s.sc = 2 * Math.PI * Math.sqrt(r * r * r / GM) / 12; s.crash = 0;
        trail.clear(); c.view(Math.max(4.5, 3.2 * r / R), .3, 1.05, [0, 0, 0], 1.6, 40);
        O.vc(fx(vc / 1000, 2) + ' km/s'); const Tc = 2 * Math.PI * Math.sqrt(r * r * r / GM); O.T(Tc < 7200 ? fx(Tc / 60, 0) + ' min' : fx(Tc / 3600, 1) + ' h');
      }
      reset();
      let acc = 0;
      return {
        step(dt) {
          earth.rotation.y += dt * .1;
          if (s.crash) { s.crash -= dt; if (s.crash <= 0) reset(); return; }
          const n = 40, h = dt * s.sc / n;
          for (let k = 0; k < n; k++) { const r = s.p.length(), a = s.p.clone().multiplyScalar(-GM / (r * r * r)); s.v.addScaledVector(a, h); s.p.addScaledVector(s.v, h); }
          const r = s.p.length();
          if (r < R) { s.crash = 2.2; c.msg('💥 Vitesse trop faible : le satellite retombe sur la Terre !'); return; }
          const P = s.p.clone().divideScalar(R); sat.position.copy(P); sat.lookAt(0, 0, 0);
          acc += dt; if (acc > .03) { trail.push(P); acc = 0; }
          K.setArrow(aF, P, P.clone().negate().normalize(), clamp(9.81 * R * R / (r * r) / 9.81, .15, 1) * 1.2);
          K.setArrow(aV, P, s.v.clone().normalize(), .4 + .9 * s.v.length() / 8000);
          fl.position.copy(P).addScaledVector(P.clone().normalize(), -.6); vl.position.copy(P).addScaledVector(s.v.clone().normalize(), 1);
          const gg = GM / (r * r);
          O.h(fx((r - R) / 1000, 0) + ' km'); O.g(fx(gg, 2) + ' m/s²'); O.F(fx(1000 * gg, 0) + ' N'); O.v(fx(s.v.length() / 1000, 2) + ' km/s');
        },
      };
    },
  };

  /* =============== 2. Table à coussin d'air =============== */
  SIMS.coussin = {
    id: 'coussin', ch: ['tc-inertie', 'tc-mouvement', '2b-newton'], icon: '🥏', sky: ['#ffffff', '#dfe3fb'], shadow: 6,
    titre: 'Table à coussin d’air', resume: 'Lance un autoporteur et enregistre ses positions toutes les τ = 40 ms (chronophotographie). Compare : soufflerie en marche (pseudo-isolé), soufflerie arrêtée (frottements), et deux palets liés (le barycentre G).',
    build(c) {
      const { T, K, scene } = c, U = 10, tau = .04;
      c.view(9, .2, .75, [0, 0, 0], 3, 20);
      const table = K.box(8.4, .2, 5.4, 0x334155); table.position.y = -.1; scene.add(table);
      const top = new T.Mesh(new T.PlaneGeometry(8, 5), new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: .9 })); top.rotation.x = -Math.PI / 2; top.position.y = .002; scene.add(top);
      const gr = new T.GridHelper(8, 16, 0xcbd5e1, 0xe2e8f0); gr.scale.z = 5 / 8; gr.position.y = .004; scene.add(gr);
      const mkP = col => { const g = new T.Group(); const d = new T.Mesh(new T.CylinderGeometry(.35, .35, .14, 40), K.mat(col)); d.position.y = .09; g.add(d); const t = new T.Mesh(new T.CylinderGeometry(.06, .06, .3, 12), K.mat(0x334155)); t.position.y = .3; g.add(t); scene.add(g); return g; };
      const p1 = mkP(0xf97316), p2 = mkP(0x3b82f6); p2.visible = false;
      const rod = new T.Mesh(new T.CylinderGeometry(.04, .04, 1, 10), K.mat(0x94a3b8)); rod.visible = false; scene.add(rod);
      const gMark = K.sphere(.07, 0xef4444); gMark.visible = false; scene.add(gMark);
      const aV = K.arrow(0x16a34a); scene.add(aV);
      const marks = new T.Group(); scene.add(marks);
      const dotG = new T.CylinderGeometry(.045, .045, .01, 12), mO = new T.MeshBasicMaterial({ color: 0xea580c }), mR = new T.MeshBasicMaterial({ color: 0xdc2626 });
      let mode = 'iso';
      const s = { run: false };
      c.buttons([['Soufflerie ON (pseudo-isolé)', () => { mode = 'iso'; reset(); }, 'iso'], ['Soufflerie OFF (frottements)', () => { mode = 'frot'; reset(); }, 'frot'], ['Deux palets liés', () => { mode = 'deux'; reset(); }, 'deux']], 'iso');
      const V0 = c.slider('Vitesse de lancement', .2, 1.2, .05, .6, 'm/s');
      const MR = c.slider('Masses (deux palets) m₂/m₁', 1, 3, .5, 2, '');
      c.buttons([['▶ Lancer', () => launch()]]);
      const O = c.outs([['d', 'Distance entre 2 points (G)'], ['v', 'Vitesse v = d/τ'], ['n', 'Mouvement']]);
      c.info('<b>Principe d’inertie :</b> un corps pseudo-isolé (forces qui se compensent) est soit immobile, soit en mouvement rectiligne uniforme. Avec deux palets liés, seul le <b>centre d’inertie G</b> (points rouges) suit ce mouvement.');
      function reset() { s.run = false; s.t = 0; s.nm = 0; marks.clear(); s.G = new T.Vector3(-3.2, 0, 1.4); s.phi = 0; s.last = null; place(); O.d('—'); O.v('—'); O.n('—'); }
      function launch() { reset(); s.run = true; const ang = -.32; s.vG = new T.Vector3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(V0.v * U); s.w = mode === 'deux' ? 3 : 0; }
      function place() {
        const m1 = 1, m2 = mode === 'deux' ? MR.v : 0, L = 1.3, u = new T.Vector3(Math.cos(s.phi), 0, Math.sin(s.phi));
        const a = s.G.clone().addScaledVector(u, m2 / (m1 + m2) * L), b = s.G.clone().addScaledVector(u, -m1 / (m1 + m2) * L);
        p1.position.copy(a); p2.position.copy(b); p2.visible = rod.visible = gMark.visible = mode === 'deux';
        if (mode === 'deux') { const d = b.clone().sub(a); rod.position.copy(a).addScaledVector(d, .5).setY(.18); rod.scale.y = d.length(); rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); gMark.position.copy(s.G).setY(.3); }
        s.p1 = a;
      }
      const dot = (p, m) => { const d = new T.Mesh(dotG, m); d.position.copy(p).setY(.01); marks.add(d); };
      reset();
      return {
        step(dt) {
          if (!s.run) { aV.visible = false; return; }
          s.t += dt;
          if (mode === 'frot') { const sp = s.vG.length(), dv = 4 * dt; if (sp <= dv) { s.vG.set(0, 0, 0); s.run = false; c.msg('Le palet s’arrête : les frottements ne sont pas compensés.'); } else s.vG.multiplyScalar((sp - dv) / sp); }
          s.G.addScaledVector(s.vG, dt); s.phi += s.w * dt; place();
          K.setArrow(aV, s.G.clone().setY(.45), s.vG, .5);
          while (s.t >= s.nm) {
            const back = s.t - s.nm, G = s.G.clone().addScaledVector(s.vG, -back); s.nm += tau;
            dot(G, mode === 'deux' ? mR : mO);
            if (mode === 'deux') { const ph = s.phi - s.w * back, m2 = MR.v, u = new T.Vector3(Math.cos(ph), 0, Math.sin(ph)); dot(G.clone().addScaledVector(u, m2 / (1 + m2) * 1.3), mO); }
            if (s.last) { const d = G.distanceTo(s.last) / U * 100; O.d(fx(d, 2) + ' cm'); O.v(fx(d / 100 / tau, 2) + ' m/s'); O.n(mode === 'frot' ? 'rectiligne <b>ralenti</b>' : 'rectiligne <b>uniforme</b> (pour G)'); }
            s.last = G;
          }
          if (Math.abs(s.G.x) > 3.7 || Math.abs(s.G.z) > 2.3) { s.run = false; c.msg('Bord de la table atteint. Observe l’enregistrement, puis relance.'); }
        },
      };
    },
  };

  /* =============== 3. Projectile =============== */
  SIMS.projectile = {
    id: 'projectile', ch: ['2b-chute', '2b-plans', '1b-ec'], icon: '🎯', sky: ['#38bdf8', '#e0f7ff'],
    titre: 'Tir de projectile', resume: 'Règle la vitesse et l’angle de tir, choisis la planète, puis tire ! La trajectoire est une parabole ; les points sont pris toutes les 0,1 s.',
    build(c) {
      const { T, K, scene } = c;
      const ground = new T.Mesh(new T.PlaneGeometry(1200, 300), K.mat(0x3d7a1e, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(500, 0, 0); scene.add(ground);
      const gr = new T.GridHelper(1200, 120, 0x2f5214, 0x4a7a22); gr.position.set(500, .01, 0); scene.add(gr);
      for (let x = 10; x <= 600; x += 10) { const l = K.label(String(x), '#ffffff', 1.6); l.position.set(x, .9, 3); l.visible = x <= 100 || x % 50 === 0; scene.add(l); }
      const base = K.box(2, 1, 2, 0x475569); base.position.y = .5; scene.add(base);
      const barrel = new T.Group(); barrel.position.set(0, 1.1, 0); const tube = new T.Mesh(new T.CylinderGeometry(.35, .45, 3.2, 20), K.mat(0x1f2937, { metalness: .5 })); tube.position.y = 1.6; barrel.add(tube); scene.add(barrel);
      const ball = K.sphere(.45, 0xdc2626); scene.add(ball);
      const marks = new T.Group(); scene.add(marks); const dg = new T.SphereGeometry(.22, 10, 8), dm = new T.MeshBasicMaterial({ color: 0xfacc15 });
      const aV = K.arrow(0x16a34a), aX = K.arrow(0x2563eb), aY = K.arrow(0x9333ea); scene.add(aV, aX, aY);
      let g = 9.81;
      const V0 = c.slider('Vitesse initiale v₀', 5, 30, .5, 18, 'm/s', () => prep());
      const A = c.slider('Angle de tir α', 5, 85, 1, 45, '°', () => prep());
      const SP = c.slider('Vitesse de la simulation', .25, 3, .25, 1, '×');
      c.buttons([['🌍 Terre', () => { g = 9.81; prep(); }, 'T'], ['🌙 Lune', () => { g = 1.62; prep(); }, 'L'], ['🔴 Mars', () => { g = 3.71; prep(); }, 'M']], 'T');
      c.buttons([['🎯 Tirer !', () => fire()]]);
      const O = c.outs([['t', 'Temps t'], ['xy', 'Position (x ; y)'], ['v', 'Vitesse v'], ['P', 'Portée théorique v₀²·sin2α/g'], ['H', 'Flèche v₀²·sin²α/(2g)'], ['m', 'Portée mesurée']]);
      c.info('<b>Équations horaires :</b> x = v₀·cosα·t ; y = −½·g·t² + v₀·sinα·t. La composante horizontale de la vitesse (bleu) reste constante ; la composante verticale (violet) diminue puis change de sens. Essaie 30° et 60° : même portée !');
      const s = { run: false };
      function prep() {
        const a = A.v * Math.PI / 180; barrel.rotation.z = -(Math.PI / 2 - a);
        const P = V0.v * V0.v * Math.sin(2 * a) / g, Hh = Math.pow(V0.v * Math.sin(a), 2) / (2 * g);
        O.P(fx(P, 1) + ' m'); O.H(fx(Hh, 1) + ' m');
        c.view(Math.max(25, P * 1.05 + 12), 0, 1.35, [P / 2, Math.max(2, Hh / 2.5), 0], 6, 1500);
        s.run = false; ball.position.set(0, 1.1, 0); marks.clear(); [aV, aX, aY].forEach(x => { x.visible = false; });
      }
      function fire() { prep(); s.run = true; s.t = 0; s.acc = 0; s.a = A.v * Math.PI / 180; O.m('…'); }
      prep();
      return {
        step(dt) {
          if (!s.run) return;
          const h = dt * SP.v; s.t += h; s.acc += h;
          const a = s.a, x = V0.v * Math.cos(a) * s.t, y = 1.1 + V0.v * Math.sin(a) * s.t - .5 * g * s.t * s.t;
          if (y <= .45 && s.t > .05) {
            s.run = false; const tf = (V0.v * Math.sin(a) + Math.sqrt(Math.pow(V0.v * Math.sin(a), 2) + 2 * g * .65)) / g;
            ball.position.set(V0.v * Math.cos(a) * tf, .45, 0); O.m(fx(ball.position.x, 1) + ' m (départ à 1,1 m du sol)'); c.msg('💥 Impact à ' + fx(ball.position.x, 1) + ' m'); return;
          }
          ball.position.set(x, y, 0);
          if (s.acc >= .1) { s.acc = 0; const d = new T.Mesh(dg, dm); d.position.copy(ball.position); marks.add(d); }
          const vx = V0.v * Math.cos(a), vy = V0.v * Math.sin(a) - g * s.t, k = .22;
          K.setArrow(aV, ball.position, new T.Vector3(vx, vy, 0), k); K.setArrow(aX, ball.position, new T.Vector3(vx, 0, 0), k); K.setArrow(aY, ball.position, new T.Vector3(0, vy, 0), k);
          O.t(fx(s.t, 2) + ' s'); O.xy(fx(x, 1) + ' m ; ' + fx(y, 1) + ' m'); O.v(fx(Math.hypot(vx, vy), 1) + ' m/s');
        },
      };
    },
  };

  /* =============== 4. Pendules et oscillateurs =============== */
  SIMS.pendules = {
    id: 'pendules', ch: ['2b-oscillants', '2b-energie', '1b-epp', 'tc-2forces'], icon: '⏱️', sky: ['#ffffff', '#e4e7fb'], shadow: 5,
    titre: 'Pendule simple et pendule élastique', resume: 'Écarte le système de l’équilibre et lâche-le. Observe l’oscillation, la courbe en fonction du temps et les échanges entre énergie cinétique et énergie potentielle.',
    build(c) {
      const { T, K, scene } = c, g = 9.81;
      const floor = K.box(6, .1, 3, 0xcbd5e1); floor.position.y = -.05; scene.add(floor);
      const post = K.box(.12, 3.4, .12, 0x475569); post.position.set(-1.6, 1.7, 0); scene.add(post);
      const beam = K.box(3.6, .12, .12, 0x475569); beam.position.set(0, 3.4, 0); scene.add(beam);
      const thread = K.line(2, 0x111827); scene.add(thread);
      const bob = K.sphere(.13, 0xf59e0b, { metalness: .6 }); scene.add(bob);
      const spring = K.line(400, 0x334155); scene.add(spring);
      const mass = K.box(.32, .26, .32, 0x2563eb); scene.add(mass);
      const ref = K.line(2, 0xef4444); scene.add(ref);
      let mode = 'simple';
      c.buttons([['Pendule simple', () => { mode = 'simple'; reset(); }, 'simple'], ['Pendule élastique', () => { mode = 'ressort'; reset(); }, 'ressort']], 'simple');
      const L = c.slider('Longueur L (pendule simple)', .2, 2.5, .05, 1, 'm', () => reset());
      const A0 = c.slider('Amplitude θ₀', 5, 70, 1, 20, '°', () => reset());
      const KK = c.slider('Raideur k (ressort)', 5, 60, 1, 20, 'N/m', () => reset());
      const M = c.slider('Masse m', .05, .5, .01, .2, 'kg', () => reset());
      const X0 = c.slider('Écart initial x₀ (ressort)', 2, 15, 1, 8, 'cm', () => reset());
      const AM = c.slider('Amortissement', 0, .6, .02, 0, '');
      const O = c.outs([['T0', 'Période propre théorique T₀'], ['Tm', 'Période mesurée'], ['x', 'Élongation']]);
      const bars = c.bars([['Ec', '#22c55e'], ['Ep', '#3b82f6'], ['Em', '#f59e0b']]);
      const plot = c.plot('Élongation en fonction du temps', [['θ(t) ou x(t)', '#2563eb']], -1, 1, 8);
      const s = {};
      const P0 = new T.Vector3(0, 3.34, 0);
      function reset() {
        Object.assign(s, { t: 0, q: mode === 'simple' ? A0.v * Math.PI / 180 : X0.v / 100, w: 0, lastZ: null, zc: [] });
        const isS = mode === 'simple';
        thread.visible = bob.visible = isS; spring.visible = mass.visible = ref.visible = !isS;
        const T0 = isS ? 2 * Math.PI * Math.sqrt(L.v / g) : 2 * Math.PI * Math.sqrt(M.v / KK.v);
        O.T0(fx(T0, 3) + ' s' + (isS ? ' = 2π√(L/g)' : ' = 2π√(m/k)')); O.Tm('…');
        s.E0 = energy().reduce((a, b) => a + b, 0) || 1; plot.reset();
        c.view(isS ? 4 + L.v : 4.2, 0, 1.45, [0, isS ? 3.3 - L.v * .6 : 2.3, 0], 1.5, 12);
      }
      function energy() {
        if (mode === 'simple') return [.5 * M.v * L.v * L.v * s.w * s.w, M.v * g * L.v * (1 - Math.cos(s.q))];
        return [.5 * M.v * s.w * s.w, .5 * KK.v * s.q * s.q];
      }
      reset();
      return {
        step(dt) {
          const n = 20, h = dt / n;
          for (let k = 0; k < n; k++) {
            const acc = mode === 'simple' ? -(g / L.v) * Math.sin(s.q) - AM.v * s.w : -(KK.v / M.v) * s.q - AM.v * s.w;
            s.w += acc * h; s.q += s.w * h; s.t += h;
            if (s.w > 0 && s.wPrev <= 0) { s.zc.push(s.t); if (s.zc.length > 1) O.Tm(fx(s.zc[s.zc.length - 1] - s.zc[s.zc.length - 2], 3) + ' s'); }
            s.wPrev = s.w;
          }
          if (mode === 'simple') {
            const p = new T.Vector3(L.v * Math.sin(s.q), 3.34 - L.v * Math.cos(s.q), 0);
            thread.set([P0, p]); bob.position.copy(p);
            O.x('θ = ' + fx(s.q * 180 / Math.PI, 1) + '°'); plot.add(s.t, s.q / (A0.v * Math.PI / 180));
          } else {
            const le = .55 + M.v * g / KK.v * .6, y = 3.34 - le - s.q * 2.2;
            const pts = []; for (let k = 0; k <= 300; k++) { const u = k / 300, yy = 3.34 + (y + .13 - 3.34) * u; pts.push(new T.Vector3(.1 * Math.cos(u * 18 * 6.283), yy, .1 * Math.sin(u * 18 * 6.283))); }
            spring.set(pts); mass.position.set(0, y, 0); ref.set([new T.Vector3(-.6, 3.34 - le, 0), new T.Vector3(.6, 3.34 - le, 0)]);
            O.x('x = ' + fx(s.q * 100, 1) + ' cm'); plot.add(s.t, s.q / (X0.v / 100));
          }
          const [ec, ep] = energy(); bars([ec, ep, ec + ep], s.E0, v => fx(v * 1000, 1) + ' mJ');
        },
      };
    },
  };

  /* =============== 5. Atome =============== */
  const EL = [['H', 'Hydrogène', 1], ['He', 'Hélium', 4], ['Li', 'Lithium', 7], ['Be', 'Béryllium', 9], ['B', 'Bore', 11], ['C', 'Carbone', 12], ['N', 'Azote', 14], ['O', 'Oxygène', 16], ['F', 'Fluor', 19], ['Ne', 'Néon', 20],
    ['Na', 'Sodium', 23], ['Mg', 'Magnésium', 24], ['Al', 'Aluminium', 27], ['Si', 'Silicium', 28], ['P', 'Phosphore', 31], ['S', 'Soufre', 32], ['Cl', 'Chlore', 35], ['Ar', 'Argon', 40], ['K', 'Potassium', 39], ['Ca', 'Calcium', 40]];
  SIMS.atome = {
    id: 'atome', ch: ['tcc-atome', 'tcc-classification', '2b-noyaux'], icon: '⚛️', sky: ['#2e1065', '#050816'],
    titre: 'L’atome en 3D', resume: 'Choisis le numéro atomique Z : le noyau (protons rouges, neutrons gris) et les électrons sur les couches K, L, M, N apparaissent. Transforme l’atome en ion stable (règles du duet et de l’octet).',
    build(c) {
      const { T, K, scene } = c;
      c.view(10, .5, 1.15, [0, 0, 0], 3, 25);
      scene.add(K.stars(400, 60));
      const nuc = new T.Group(), shells = new T.Group(); scene.add(nuc, shells);
      const pG = new T.SphereGeometry(.15, 16, 12), mP = K.mat(0xef4444), mN = K.mat(0x9ca3af), mE = new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: .8 });
      const eG = new T.SphereGeometry(.11, 14, 10);
      let Z = 6, ion = false; const el = [];
      const ZS = c.slider('Numéro atomique Z', 1, 20, 1, 6, '', v => { Z = v; draw(); });
      c.buttons([['Atome neutre', () => { ion = false; draw(); }, 'a'], ['Ion stable (duet / octet)', () => { ion = true; draw(); }, 'i']], 'a');
      const O = c.outs([['nm', 'Élément'], ['nb', 'Protons · neutrons · électrons'], ['st', 'Structure électronique'], ['ex', 'Couche externe'], ['pl', 'Ligne · colonne (tableau simplifié)'], ['io', 'Ion']]);
      c.info('<b>Remplissage :</b> K (2 électrons max), puis L (8), puis M (8 pour Z ≤ 18). Un atome gagne ou perd des électrons pour avoir la structure du gaz noble le plus proche : <b>duet</b> (2 électrons) ou <b>octet</b> (8 électrons) sur la couche externe.');
      const ionCh = z => { const val = fill(z).slice(-1)[0]; if ([2, 10, 18].includes(z)) return 0; if (z === 6 || z === 14) return 0; if (z === 1) return 1; if (val <= 3) return val; if (val >= 5) return val - 8; return 0; };
      function fill(n) { const cap = [2, 8, 8, 8], out = []; let r = n; for (const k of cap) { if (r <= 0) break; out.push(Math.min(k, r)); r -= Math.min(k, r); } return out; }
      function draw() {
        const [sym, name, A] = EL[Z - 1], N = A - Z, q = ion ? ionCh(Z) : 0, ne = Z - q;
        nuc.clear(); shells.clear(); el.length = 0;
        const tot = A, rN = .16 * Math.cbrt(tot) * 1.25; let seed = Z * 97 + 3; const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const pts = [];
        for (let k = 0; k < tot; k++) { let p, tries = 0; do { const u = rn() * 2 - 1, th = rn() * 6.283, r = rN * Math.cbrt(rn()); p = new T.Vector3(r * Math.sqrt(1 - u * u) * Math.cos(th), r * u, r * Math.sqrt(1 - u * u) * Math.sin(th)); tries++; } while (tries < 30 && pts.some(o => o.distanceTo(p) < .2)); pts.push(p); }
        const kind = Array.from({ length: tot }, (_, k) => k < Z);
        for (let k = tot - 1; k > 0; k--) { const j = Math.floor(rn() * (k + 1)); [kind[k], kind[j]] = [kind[j], kind[k]]; }
        pts.forEach((p, k) => { const m = new T.Mesh(pG, kind[k] ? mP : mN); m.position.copy(p); nuc.add(m); });
        const lay = fill(ne), R = [1.6, 2.6, 3.6, 4.6], tilt = [[.3, 0], [-.5, .4], [.9, -.3], [-.2, 1]];
        lay.forEach((n, j) => {
          const g = new T.Group(); g.rotation.set(tilt[j][0], 0, tilt[j][1]);
          g.add(new T.Mesh(new T.TorusGeometry(R[j], .012, 8, 120), new T.MeshBasicMaterial({ color: 0x64748b })));
          const lb = K.label('KLMN'[j], '#94a3b8', .45); lb.position.set(R[j] + .35, 0, 0); g.add(lb);
          for (let k = 0; k < n; k++) { const e = new T.Mesh(eG, mE); e.userData = { r: R[j], a: k / n * 6.283, w: 1.6 / (j + 1) }; g.add(e); el.push(e); }
          shells.add(g);
        });
        O.nm(`<b>${name}</b> : <sup>${A}</sup><sub>${Z}</sub>${sym}`);
        O.nb(`${Z} · ${N} · ${ne}`);
        O.st(lay.map((n, j) => `(${'KLMN'[j]})<sup>${n}</sup>`).join(''));
        const at = fill(Z); O.ex(`${at.slice(-1)[0]} électron(s) de valence`);
        const val = at.slice(-1)[0]; O.pl(`ligne ${at.length} · colonne ${Z === 2 ? 'VIII' : ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][val - 1]}`);
        const qq = ionCh(Z); O.io(qq === 0 ? (Z === 6 || Z === 14 ? 'ne forme pas d’ion simple' : 'gaz noble : déjà stable') : `${sym}${Math.abs(qq) > 1 ? Math.abs(qq) : ''}${qq > 0 ? '⁺' : '⁻'} (${qq > 0 ? 'perd' : 'gagne'} ${Math.abs(qq)} e⁻)`);
      }
      draw();
      return { always(dt) { nuc.rotation.y += dt * .3; el.forEach(e => { e.userData.a += e.userData.w * dt; e.position.set(e.userData.r * Math.cos(e.userData.a), 0, e.userData.r * Math.sin(e.userData.a)); }); } };
    },
  };

  /* =============== 6. Molécules =============== */
  const CPK = { H: [0xf8fafc, .25, 1.1], C: [0x334155, .38, 1.7], O: [0xef4444, .36, 1.52], N: [0x3b82f6, .37, 1.55], Cl: [0x22c55e, .45, 1.75] };
  function molecules(T) {
    const V = (x, y, z) => new T.Vector3(x, y, z), t = [V(1, 1, 1), V(1, -1, -1), V(-1, 1, -1), V(-1, -1, 1)].map(v => v.normalize());
    const at = (e, p) => ({ e, p }), m = (a, b, d) => a.clone().addScaledVector(b, d);
    const L = {};
    L.H2 = { n: 'Dihydrogène', f: 'H₂', sd: 'H–H', geo: 'linéaire', ang: '—', dnl: 0, a: [at('H', V(-.37, 0, 0)), at('H', V(.37, 0, 0))], b: [[0, 1, 1]] };
    L.Cl2 = { n: 'Dichlore', f: 'Cl₂', sd: 'Cl–Cl', geo: 'linéaire', ang: '—', dnl: 6, a: [at('Cl', V(-1, 0, 0)), at('Cl', V(1, 0, 0))], b: [[0, 1, 1]] };
    L.HCl = { n: 'Chlorure d’hydrogène', f: 'HCl', sd: 'H–Cl', geo: 'linéaire', ang: '—', dnl: 3, a: [at('H', V(-.64, 0, 0)), at('Cl', V(.64, 0, 0))], b: [[0, 1, 1]] };
    L.O2 = { n: 'Dioxygène', f: 'O₂', sd: 'O=O', geo: 'linéaire', ang: '—', dnl: 4, a: [at('O', V(-.6, 0, 0)), at('O', V(.6, 0, 0))], b: [[0, 1, 2]] };
    L.N2 = { n: 'Diazote', f: 'N₂', sd: 'N≡N', geo: 'linéaire', ang: '—', dnl: 2, a: [at('N', V(-.55, 0, 0)), at('N', V(.55, 0, 0))], b: [[0, 1, 3]] };
    L.H2O = { n: 'Eau', f: 'H₂O', sd: 'H–O–H', geo: 'coudée', ang: '≈ 104,5°', dnl: 2, a: [at('O', V(0, 0, 0)), at('H', m(V(0, 0, 0), t[0], .96)), at('H', m(V(0, 0, 0), t[1], .96))], b: [[0, 1, 1], [0, 2, 1]] };
    L.NH3 = { n: 'Ammoniac', f: 'NH₃', sd: 'NH₃', geo: 'pyramidale', ang: '≈ 107°', dnl: 1, a: [at('N', V(0, 0, 0)), ...[0, 1, 2].map(k => at('H', m(V(0, 0, 0), t[k], 1.01)))], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1]] };
    L.CH4 = { n: 'Méthane', f: 'CH₄', sd: 'CH₄', geo: 'tétraédrique', ang: '109,5°', dnl: 0, a: [at('C', V(0, 0, 0)), ...t.map(d => at('H', m(V(0, 0, 0), d, 1.09)))], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]] };
    L.CO2 = { n: 'Dioxyde de carbone', f: 'CO₂', sd: 'O=C=O', geo: 'linéaire', ang: '180°', dnl: 4, a: [at('C', V(0, 0, 0)), at('O', V(-1.16, 0, 0)), at('O', V(1.16, 0, 0))], b: [[0, 1, 2], [0, 2, 2]] };
    const C2 = m(V(0, 0, 0), t[0], 1.54);
    L.C2H6 = { n: 'Éthane', f: 'C₂H₆', sd: 'CH₃–CH₃', geo: 'tétraédrique autour de chaque C', ang: '109,5°', dnl: 0, a: [at('C', V(0, 0, 0)), at('C', C2), ...[1, 2, 3].map(k => at('H', m(V(0, 0, 0), t[k], 1.09))), ...[1, 2, 3].map(k => at('H', m(C2, t[k].clone().negate(), 1.09)))], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1], [1, 5, 1], [1, 6, 1], [1, 7, 1]] };
    L.C2H4 = { n: 'Éthène (éthylène)', f: 'C₂H₄', sd: 'CH₂=CH₂', geo: 'plane', ang: '≈ 120°', dnl: 0, a: [at('C', V(-.67, 0, 0)), at('C', V(.67, 0, 0)), at('H', V(-1.24, .94, 0)), at('H', V(-1.24, -.94, 0)), at('H', V(1.24, .94, 0)), at('H', V(1.24, -.94, 0))], b: [[0, 1, 2], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1]] };
    L.C2H2 = { n: 'Éthyne (acétylène)', f: 'C₂H₂', sd: 'HC≡CH', geo: 'linéaire', ang: '180°', dnl: 0, a: [at('C', V(-.6, 0, 0)), at('C', V(.6, 0, 0)), at('H', V(-1.66, 0, 0)), at('H', V(1.66, 0, 0))], b: [[0, 1, 3], [0, 2, 1], [1, 3, 1]] };
    const O1 = m(V(0, 0, 0), t[0], 1.43);
    L.CH3OH = { n: 'Méthanol', f: 'CH₄O', sd: 'CH₃–OH', geo: 'tétraédrique (C), coudée (O)', ang: '≈ 109°', dnl: 2, a: [at('C', V(0, 0, 0)), at('O', O1), ...[1, 2, 3].map(k => at('H', m(V(0, 0, 0), t[k], 1.09))), at('H', m(O1, t[1].clone().negate(), .96))], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1], [1, 5, 1]] };
    const Oe = m(C2, t[1].clone().negate(), 1.43);
    L.C2H5OH = { n: 'Éthanol', f: 'C₂H₆O', sd: 'CH₃–CH₂–OH', geo: 'tétraédrique (C), coudée (O)', ang: '≈ 109°', dnl: 2, a: [at('C', V(0, 0, 0)), at('C', C2), at('O', Oe), ...[1, 2, 3].map(k => at('H', m(V(0, 0, 0), t[k], 1.09))), at('H', m(C2, t[2].clone().negate(), 1.09)), at('H', m(C2, t[3].clone().negate(), 1.09)), at('H', m(Oe, t[2], .96))], b: [[0, 1, 1], [1, 2, 1], [0, 3, 1], [0, 4, 1], [0, 5, 1], [1, 6, 1], [1, 7, 1], [2, 8, 1]] };
    const u = t[0].clone().negate(), pp = new T.Vector3().crossVectors(u, V(0, 0, 1)).normalize(), d1 = u.clone().multiplyScalar(-.5).addScaledVector(pp, .866), d2 = u.clone().multiplyScalar(-.5).addScaledVector(pp, -.866);
    const Od = m(C2, d1, 1.21), Oh = m(C2, d2, 1.34);
    L.CH3COOH = { n: 'Acide éthanoïque', f: 'C₂H₄O₂', sd: 'CH₃–COOH', geo: 'plane autour du C du groupe carboxyle', ang: '≈ 120°', dnl: 4, a: [at('C', V(0, 0, 0)), at('C', C2), at('O', Od), at('O', Oh), ...[1, 2, 3].map(k => at('H', m(V(0, 0, 0), t[k], 1.09))), at('H', m(Oh, d1, .97))], b: [[0, 1, 1], [1, 2, 2], [1, 3, 1], [0, 4, 1], [0, 5, 1], [0, 6, 1], [3, 7, 1]] };
    return L;
  }
  SIMS.molecules = {
    id: 'molecules', ch: ['tcc-molecules', '1bc-squelettes', '1bc-groupes', '2bc-ester'], icon: '🧬', sky: ['#1e3a5f', '#0b1020'],
    titre: 'Molécules en 3D', resume: 'Fais tourner les molécules pour voir leur géométrie réelle : linéaire, coudée, pyramidale, tétraédrique, plane. Liaisons simples, doubles et triples.',
    build(c) {
      const { T, K, scene } = c;
      c.view(7, .4, 1.2, [0, 0, 0], 2.5, 18);
      const L = molecules(T), grp = new T.Group(); scene.add(grp);
      let key = 'CH4', compact = false;
      const O = c.outs([['n', 'Nom'], ['f', 'Formule brute'], ['sd', 'Formule semi-développée'], ['g', 'Géométrie'], ['a', 'Angle de liaison'], ['d', 'Doublets non liants']]);
      c.buttons(Object.keys(L).map(k => [L[k].f.replace(/₂/g, '<sub>2</sub>').replace(/₃/g, '<sub>3</sub>').replace(/₄/g, '<sub>4</sub>').replace(/₆/g, '<sub>6</sub>') + (['CH3OH', 'C2H5OH', 'CH3COOH'].includes(k) ? ' (' + L[k].sd + ')' : ''), () => { key = k; draw(); }, k]), 'CH4');
      c.buttons([['Boules et bâtonnets', () => { compact = false; draw(); }, 'b'], ['Modèle compact', () => { compact = true; draw(); }, 'c']], 'b');
      c.info('<b>Code couleur :</b> H blanc · C gris foncé · O rouge · N bleu · Cl vert. Les doublets d’électrons (liants et non liants) se repoussent : c’est ce qui donne la forme de la molécule.');
      function draw() {
        grp.clear(); const M = L[key];
        const ctr = M.a.reduce((s, x) => s.add(x.p), new T.Vector3()).divideScalar(M.a.length);
        M.a.forEach(a => { const [col, r, rv] = CPK[a.e]; const s = K.sphere(compact ? rv * .75 : r, col, { roughness: .3 }); s.position.copy(a.p).sub(ctr); grp.add(s); });
        if (!compact) M.b.forEach(([i, j, o]) => {
          const a = M.a[i].p.clone().sub(ctr), b = M.a[j].p.clone().sub(ctr), d = b.clone().sub(a), side = new T.Vector3().crossVectors(d, new T.Vector3(0, 0, 1)); if (side.length() < .01) side.set(0, 1, 0); side.normalize();
          const offs = o === 1 ? [0] : o === 2 ? [-.09, .09] : [-.13, 0, .13];
          offs.forEach(k => grp.add(K.cyl(a.clone().addScaledVector(side, k), b.clone().addScaledVector(side, k), o === 1 ? .08 : .05, 0xcbd5e1)));
        });
        O.n(M.n); O.f(M.f); O.sd(M.sd); O.g(M.geo); O.a(M.ang); O.d(String(M.dnl));
      }
      draw();
      return { always(dt) { grp.rotation.y += dt * .35; } };
    },
  };

  /* =============== 7. Force de Laplace =============== */
  SIMS.laplace = {
    id: 'laplace', ch: ['1b-laplace', '1b-champb-courant', '1b-champb'], icon: '🧲', sky: ['#fffdf7', '#f3e3c3'], shadow: 6,
    titre: 'Rails de Laplace', resume: 'Une tige conductrice posée sur deux rails est parcourue par un courant I dans le champ magnétique B d’un aimant en U. Observe la force de Laplace F = I·ℓ·B et le mouvement de la tige.',
    build(c) {
      const { T, K, scene } = c;
      c.view(8, .7, 1.05, [0, 0, 0], 3, 18);
      const base = K.box(8, .1, 3, 0x94a3b8); base.position.y = -.35; scene.add(base);
      [-.6, .6].forEach(z => { const r = K.box(7, .08, .08, 0xb45309, { metalness: .8, roughness: .3 }); r.position.set(0, 0, z); scene.add(r); });
      const gen = K.box(.6, .5, 1.6, 0x1f2937); gen.position.set(-3.8, .1, 0); scene.add(gen);
      const gp = K.label('+', '#ef4444', .5), gm = K.label('−', '#3b82f6', .5); scene.add(gp, gm);
      const mag = new T.Group(); scene.add(mag);
      const pT = K.box(2.2, .35, 1.8, 0xdc2626), pB = K.box(2.2, .35, 1.8, 0x2563eb), back = K.box(2.2, 2.9, .3, 0x64748b);
      pT.position.y = 1.3; pB.position.y = -1.3; back.position.set(0, 0, -1.25); mag.add(pT, pB, back);
      const lT = K.label('N', '#ffffff', .5), lB = K.label('S', '#ffffff', .5); lT.position.set(0, 1.3, .95); lB.position.set(0, -1.3, .95); mag.add(lT, lB);
      const fieldA = []; for (let x = -.8; x <= .81; x += .4) for (let z = -.6; z <= .61; z += .6) { const a = K.arrow(0x16a34a, 1.6); scene.add(a); fieldA.push([a, x, z]); }
      const rod = new T.Mesh(new T.CylinderGeometry(.06, .06, 1.5, 16), K.mat(0xd4d4d8, { metalness: .9, roughness: .2 })); rod.rotation.x = Math.PI / 2; scene.add(rod);
      const aF = K.arrow(0xdc2626), aI = K.arrow(0xf59e0b); scene.add(aF, aI);
      const lF = K.label('F', '#dc2626', .45), lI = K.label('I', '#d97706', .45), lBk = K.label('B', '#16a34a', .45); scene.add(lF, lI, lBk);
      let sI = 1, sB = 1, on = false;
      const I = c.slider('Intensité du courant I', 0, 10, .5, 5, 'A');
      const B = c.slider('Champ magnétique B', 0, .1, .005, .05, 'T', null, 3);
      c.buttons([['🔌 Fermer / ouvrir l’interrupteur', b => { on = !on; b.classList.toggle('sel', on); }], ['⇄ Inverser le courant', () => { sI = -sI; }], ['⇅ Retourner l’aimant', () => { sB = -sB; }], ['↺ Tige au centre', () => reset()]]);
      const O = c.outs([['F', 'F = I·ℓ·B (ℓ = 10 cm)'], ['d', 'Sens de F'], ['v', 'Vitesse de la tige']]);
      c.info('<b>Force de Laplace :</b> F = I·ℓ·B·sinα (ici α = 90°). Le sens de F se trouve avec la règle de la main droite (ou des trois doigts). Inverse le courant OU le champ : la force change de sens. Inverse les deux : elle ne change pas !');
      const s = { x: 0, v: 0 };
      function reset() { s.x = 0; s.v = 0; }
      c.msg('Ferme l’interrupteur pour faire passer le courant.', 3500);
      return {
        step(dt) {
          const Bv = new T.Vector3(0, -sB, 0), Iv = new T.Vector3(0, 0, sI);
          const inField = Math.abs(s.x) < 1.1, Ion = on ? I.v : 0, Fm = inField ? Ion * .1 * B.v : 0;
          const Fdir = new T.Vector3().crossVectors(Iv, Bv);
          const a = Fm / .02 * Fdir.x - 2 * s.v;
          s.v += a * dt; s.x += s.v * 10 * dt;
          if (Math.abs(s.x) > 3.3) { s.x = Math.sign(s.x) * 3.3; s.v = 0; }
          rod.position.set(s.x, .1, 0);
          pT.material.color.set(sB > 0 ? 0xdc2626 : 0x2563eb); pB.material.color.set(sB > 0 ? 0x2563eb : 0xdc2626);
          lT.position.y = sB > 0 ? 1.3 : -1.3; lB.position.y = sB > 0 ? -1.3 : 1.3;
          fieldA.forEach(([ar, x, z]) => { K.setArrow(ar, new T.Vector3(x, sB > 0 ? .8 : -.8, z), Bv, 1.6 * B.v / .1 + .01, .02); ar.visible = B.v > 0; });
          K.setArrow(aF, new T.Vector3(s.x, .35, 0), Fdir, Fm * 3.5 / .1 + .001, .03);
          K.setArrow(aI, new T.Vector3(s.x, .3, -.55 * sI), Iv, Ion > 0 ? 1.1 : 0, .1);
          lF.position.set(s.x + Fdir.x * (Fm * 35 + .4), .6, 0); lF.visible = aF.visible;
          lI.position.set(s.x + .3, .55, .55 * sI); lI.visible = Ion > 0; lBk.position.set(1.05, 0, .7);
          gp.position.set(-3.8, .55, sI > 0 ? -.6 : .6); gm.position.set(-3.8, .55, sI > 0 ? .6 : -.6);
          O.F(on ? fx(Ion * .1 * B.v * 1000, 1) + ' mN' + (inField ? '' : ' (hors du champ : 0)') : 'circuit ouvert : I = 0');
          O.d(Fm ? (Fdir.x > 0 ? 'vers la droite →' : '← vers la gauche') : '—'); O.v(fx(Math.abs(s.v), 2) + ' m/s');
        },
      };
    },
  };

  /* =============== 8. Cuve à ondes =============== */
  SIMS.ondes = {
    id: 'ondes', ch: ['2b-ondes', '2b-ondes-per', '2b-lumiere'], icon: '🌊', sky: ['#0e3a5c', '#06101f'],
    titre: 'Cuve à ondes', resume: 'La surface de l’eau, vue en relief et au ralenti (×10). Onde circulaire, onde rectiligne, deux sources (interférences) ou fente (diffraction) : règle la fréquence et observe la longueur d’onde.',
    build(c) {
      const { T, K, scene } = c, N = 120, S = 6, v = 5;
      c.view(8.5, .35, .75, [0, 0, 0], 3, 16);
      const geo = new T.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2);
      const col = new Float32Array((N + 1) * (N + 1) * 3); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      const water = new T.Mesh(geo, new T.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x88aaff })); scene.add(water);
      const rim = K.box(S + .3, .5, S + .3, 0x475569); rim.position.y = -.3; scene.add(rim);
      const wallM = K.mat(0x94a3b8); const w1 = K.box(.12, .35, 1, 0), w2 = K.box(.12, .35, 1, 0); w1.material = w2.material = wallM; scene.add(w1, w2);
      const dip = []; for (let k = 0; k < 2; k++) { const d = K.box(.08, .6, .08, 0xf59e0b); scene.add(d); dip.push(d); }
      const bar = K.box(.08, .1, S * .9, 0xf59e0b); scene.add(bar);
      let mode = 'point';
      c.buttons([['Onde circulaire', () => { mode = 'point'; s.t = 1.6; }, 'point'], ['Onde rectiligne', () => { mode = 'plane'; s.t = 1.6; }, 'plane'], ['Deux sources', () => { mode = 'deux'; s.t = 1.6; }, 'deux'], ['Fente (diffraction)', () => { mode = 'fente'; s.t = 1.6; }, 'fente']], 'point');
      const F = c.slider('Fréquence du vibreur N', 5, 25, 1, 12, 'Hz');
      const D = c.slider('Écart entre les deux sources', 3, 12, .5, 6, 'cm', null, 1);
      const A = c.slider('Largeur de la fente a', 1, 12, .5, 3, 'cm', null, 1);
      const O = c.outs([['v', 'Célérité v'], ['l', 'Longueur d’onde λ = v/N'], ['r', 'Observation']]);
      c.info('<b>À observer :</b> λ diminue quand la fréquence augmente (la célérité reste la même). Avec la fente : si a est du même ordre que λ (ou plus petit), l’onde sort circulaire : c’est la <b>diffraction</b>. Avec deux sources : zones calmes et agitées, ce sont des <b>interférences</b>.');
      const s = { t: 1.6 }, pos = geo.attributes.position, amp = .07;
      return {
        step(dt) {
          s.t += dt * .1;
          const f = F.v, w = 2 * Math.PI * f, k = 2 * Math.PI / (v / f), t = s.t, x0 = -2.8, a = A.v / 5, dd = D.v / 5;
          const srcs = mode === 'point' ? [[-1.5, 0]] : mode === 'deux' ? [[-1.8, -dd / 2], [-1.8, dd / 2]] : [];
          const hs = [];
          if (mode === 'fente') { const n = clamp(Math.ceil(a / (v / f) * 4), 3, 14); for (let j = 0; j < n; j++) hs.push(-a / 2 + a * (j + .5) / n); }
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), z = pos.getZ(i); let h = 0;
            if (mode === 'plane') { const d = x - x0; if (d > 0 && d < v * t) h = amp * Math.sin(w * t - k * d); }
            else if (mode === 'fente') {
              if (x < 0) { const d = x - x0; if (d > 0 && d < v * t) h = amp * Math.sin(w * t - k * d); }
              else if (v * t > -x0) { let sum = 0; for (const zz of hs) { const r = Math.hypot(x, z - zz); if (r < v * t + x0) sum += Math.sin(w * t - k * (r - x0)) / Math.sqrt(1 + 2 * r); } h = amp * 1.6 * sum / hs.length; }
            } else { for (const [sx, sz] of srcs) { const r = Math.hypot(x - sx, z - sz); if (r < v * t) h += amp * Math.sin(w * t - k * r) / Math.sqrt(1 + 1.5 * r); } }
            pos.setY(i, h);
            const q = clamp(.5 + h / (amp * 1.6), 0, 1);
            col[i * 3] = .05 + .55 * q * q; col[i * 3 + 1] = .25 + .6 * q; col[i * 3 + 2] = .55 + .45 * q;
          }
          pos.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
          const showW = mode === 'fente'; w1.visible = w2.visible = showW;
          if (showW) { const L1 = (S / 2 - a / 2); w1.scale.z = L1; w2.scale.z = L1; w1.position.set(0, .05, -(a / 2 + L1 / 2)); w2.position.set(0, .05, a / 2 + L1 / 2); }
          dip.forEach((d, j) => { d.visible = !!srcs[j]; if (srcs[j]) d.position.set(srcs[j][0], .3 + .05 * Math.sin(w * t), srcs[j][1]); });
          bar.visible = mode === 'plane' || mode === 'fente'; bar.position.set(x0, .05 + .04 * Math.sin(w * t), 0);
          const lc = v / f * 5;
          O.v('0,25 m/s'); O.l(fx(lc, 2) + ' cm');
          O.r(mode === 'fente' ? (A.v <= lc * 2 ? 'a de l’ordre de λ : <b>diffraction marquée</b>' : 'a ≫ λ : diffraction faible (bords seulement)') : mode === 'deux' ? 'franges d’interférences' : mode === 'plane' ? 'rides parallèles, séparées de λ' : 'cercles concentriques, séparés de λ');
        },
      };
    },
  };

  /* =============== 9. Gaz parfait =============== */
  SIMS.gaz = {
    id: 'gaz', ch: ['1bc-grandeurs', '1b-interne', 'tcc-mole'], icon: '🎈', sky: ['#312e81', '#0f172a'],
    titre: 'Le gaz parfait en 3D', resume: 'Des molécules de gaz s’agitent dans une enceinte fermée par un piston. Leurs chocs sur les parois créent la pression. Change la température, le volume ou la quantité de gaz.',
    build(c) {
      const { T, K, scene } = c, Wd = 4, Nmax = 400;
      c.view(11, .6, 1.2, [0, 2, 0], 4, 25);
      const edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(Wd, Wd, Wd)), new T.LineBasicMaterial({ color: 0x94a3b8 })); edges.position.y = Wd / 2; scene.add(edges);
      const glass = new T.Mesh(new T.BoxGeometry(Wd, Wd, Wd), new T.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: .06, depthWrite: false })); glass.position.y = Wd / 2; scene.add(glass);
      const piston = K.box(Wd, .15, Wd, 0x64748b, { metalness: .6 }); scene.add(piston);
      const shaft = K.box(.2, 3, .2, 0x475569); scene.add(shaft);
      const im = new T.InstancedMesh(new T.SphereGeometry(.07, 10, 8), new T.MeshStandardMaterial({ color: 0xffffff }), Nmax); scene.add(im);
      const P = [], Vv = [], dm = new T.Object3D();
      const gs = () => { let u = 0, w = 0; while (!u) u = Math.random(); while (!w) w = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * w); };
      const sig = T0 => 1.3 * Math.sqrt(T0 / 300);
      const NN = c.slider('Nombre de molécules (quantité n)', 20, Nmax, 10, 150, '', () => setN());
      const TT = c.slider('Température T', 100, 800, 10, 300, 'K', v => { const k = Math.sqrt(v / s.T); Vv.forEach(x => x.multiplyScalar(k)); s.T = v; });
      const VV = c.slider('Volume V', .3, 1, .05, 1, 'L', () => {});
      const O = c.outs([['pm', 'Pression mesurée (chocs)'], ['pt', 'Pression P = nRT/V (modèle)'], ['pv', 'P·V'], ['pvt', 'P·V / (n·T)']]);
      c.info('<b>Équation d’état des gaz parfaits :</b> P·V = n·R·T. À T constante, si V diminue, P augmente (loi de Boyle-Mariotte). Plus T est grande, plus les molécules vont vite et plus les chocs sont violents.');
      const s = { T: 300, imp: 0, tw: 0, Pm: 0 };
      const col = new T.Color();
      function setN() {
        while (P.length < NN.v) { P.push(new T.Vector3((Math.random() - .5) * Wd * .9, Math.random() * s.H * .9 + .05, (Math.random() - .5) * Wd * .9)); Vv.push(new T.Vector3(gs(), gs(), gs()).multiplyScalar(sig(s.T))); }
        P.length = Vv.length = NN.v; im.count = NN.v;
      }
      s.H = Wd; setN();
      const ref = 150 * sig(300) ** 2 / (Wd * Wd * Wd), C0 = 100 / ref;
      return {
        step(dt) {
          const H = Wd * VV.v; s.H += (H - s.H) * Math.min(1, dt * 4);
          piston.position.y = s.H + .075; shaft.position.y = s.H + 1.6;
          const half = Wd / 2 - .07; let imp = 0;
          const n = 3, h = dt / n;
          for (let r = 0; r < n; r++) for (let i = 0; i < P.length; i++) {
            const p = P[i], v = Vv[i]; p.addScaledVector(v, h);
            if (p.x > half) { p.x = 2 * half - p.x; v.x = -Math.abs(v.x); imp += 2 * Math.abs(v.x); } else if (p.x < -half) { p.x = -2 * half - p.x; v.x = Math.abs(v.x); imp += 2 * Math.abs(v.x); }
            if (p.z > half) { p.z = 2 * half - p.z; v.z = -Math.abs(v.z); imp += 2 * Math.abs(v.z); } else if (p.z < -half) { p.z = -2 * half - p.z; v.z = Math.abs(v.z); imp += 2 * Math.abs(v.z); }
            if (p.y < .07) { p.y = .14 - p.y; v.y = Math.abs(v.y); imp += 2 * Math.abs(v.y); } else if (p.y > s.H - .07) { p.y = Math.min(s.H - .07, 2 * (s.H - .07) - p.y); v.y = -Math.abs(v.y); imp += 2 * Math.abs(v.y); }
          }
          const area = 2 * (Wd * Wd) + 4 * Wd * s.H, Pinst = imp / dt / area;
          s.Pm += (Pinst - s.Pm) * Math.min(1, dt * 1.2);
          for (let i = 0; i < P.length; i++) {
            dm.position.copy(P[i]); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix);
            const sp = Vv[i].length() / (sig(300) * 2.2); col.setHSL(clamp(.62 - .62 * sp, 0, .62), .9, .55); im.setColorAt(i, col);
          }
          im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
          const Vol = Wd * Wd * s.H, Pth = C0 * P.length * sig(s.T) ** 2 / Vol;
          O.pm(fx(C0 * s.Pm, 1) + ' kPa'); O.pt(fx(Pth, 1) + ' kPa'); O.pv(fx(Pth * VV.v, 1) + ' kPa·L'); O.pvt(fx(Pth * VV.v / (P.length * s.T) * 1000, 3) + ' (constante)');
        },
      };
    },
  };

  window.LABO3D = {
    init(o) { if (o && o.t) Tr = o.t; },
    list: () => Object.values(SIMS),
    for: ch => Object.values(SIMS).filter(s => s.ch.includes(ch)),
    open, close,
  };
})();
