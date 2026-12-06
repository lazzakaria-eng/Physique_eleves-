/* Cours animé : le résumé de chaque chapitre s’anime (texte qui s’écrit, mots-clés surlignés, schémas qui se dessinent,
   formules qui apparaissent), et un lecteur plein écran déroule le cours étape par étape, comme au tableau. */
'use strict';
window.ANIMCOURS = (() => {
  let X = { t: (a) => a, typeset: () => {} };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SHAPES = 'line, path, polyline, polygon, circle, ellipse, rect';

  /* ---------- schémas SVG : chaque trait se dessine, les surfaces se remplissent, les textes apparaissent ---------- */
  function prepSvg(svg, t0, dur) {
    const els = $$(SHAPES + ', text', svg).filter(e => !e.closest('defs, marker'));
    const n = els.length || 1;
    els.forEach((e, i) => {
      const d = t0 + (i / n) * dur;
      e.style.setProperty('--ad', d.toFixed(2) + 's');
      if (e.tagName === 'text') { e.classList.add('ac-tx'); return; }
      const dashed = e.getAttribute('stroke-dasharray') || (e.style && e.style.strokeDasharray);
      if (!dashed && (e.getAttribute('stroke') || '').toLowerCase() !== 'none') { e.setAttribute('pathLength', '1'); e.classList.add('ac-dr'); }
      else e.classList.add('ac-fd');
    });
    return t0 + dur;
  }

  /* ---------- animation d’une page du résumé (à chaque affichage) ---------- */
  function blocksOf(body) {
    const out = [];
    Array.from(body.children).forEach(el => {
      if (el.matches('ul, ol:not(.rk-parts)')) out.push(...Array.from(el.children));
      else if (el.matches('.formulas')) out.push(...Array.from(el.children));
      else out.push(el);
    });
    return out;
  }
  function enter(page) {
    if (!page || calm()) return;
    const body = $('.rk-body', page); if (!body) return;
    page.classList.remove('ac-on'); void page.offsetWidth;
    let t = 0.15;
    blocksOf(body).forEach(b => {
      b.classList.add('ac-b'); b.style.setProperty('--ad', t.toFixed(2) + 's');
      $$('b, strong', b).forEach((k, i) => { k.classList.add('ac-k'); k.style.setProperty('--ad', (t + 0.45 + i * 0.12).toFixed(2) + 's'); });
      const svg = b.matches('svg') ? b : $('svg', b);
      if (svg && !svg.closest('.sim, .as-scene')) t = prepSvg(svg, t + 0.2, 1.6) + 0.1; else t += 0.13;
      if (t > 4) t = 4;
    });
    page.classList.add('ac-on');
  }
  // mode « tout afficher » : chaque partie s’anime quand elle arrive à l’écran
  function observe(pages) {
    if (!('IntersectionObserver' in window) || calm()) return () => {};
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { enter(e.target); io.unobserve(e.target); } }), { threshold: 0.15 });
    pages.forEach(p => io.observe(p)); return () => io.disconnect();
  }

  /* ---------- lecteur plein écran : le cours s’écrit étape par étape ---------- */
  function wrapWords(el) {
    let n = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(c => {
        if (c.nodeType === 3) {
          if (!c.textContent.trim()) return;
          const f = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(w)); return; } const s = document.createElement('span'); s.className = 'ac-w'; s.style.setProperty('--wi', n++); s.textContent = w; f.appendChild(s); });
          c.replaceWith(f);
        } else if (c.nodeType === 1) {
          if (c.matches('.katex, .katex-display, svg, figure, img, button')) { c.classList.add('ac-w', 'ac-m'); c.style.setProperty('--wi', n); n += 2; }
          else walk(c);
        }
      });
    };
    walk(el); return n;
  }
  function stepsOf(body) {
    const out = [];
    Array.from(body.children).forEach(el => {
      if (el.matches('ul, ol')) { el.classList.add('ac-list'); out.push(...Array.from(el.children)); }
      else if (el.matches('.formulas')) out.push(...Array.from(el.children));
      else if (el.matches('details')) { el.open = true; out.push(el); }
      else out.push(el);
    });
    return out.filter(x => x.textContent.trim() || $('svg, img', x) || x.matches('svg, img'));
  }

  function play(scenes, title) {
    const t = X.t, prevFocus = document.activeElement;
    const ov = document.createElement('div'); ov.className = 'ac-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', t('Cours animé', 'الدرس المتحرك'));
    ov.innerHTML = `<div class="ac-top"><span class="ac-brand">✍️ ${t('Cours animé', 'الدرس المتحرك')}</span><b class="ac-ct"></b>
        <span class="ac-sp"><button type="button" data-s="1.6">🐢</button><button type="button" data-s="1" class="on">▶</button><button type="button" data-s="0.6">🐇</button></span>
        <button type="button" class="ac-fs" aria-label="${t('Plein écran', 'ملء الشاشة')}">⛶</button><button type="button" class="ac-x">✕ ${t('Fermer', 'إغلاق')}</button></div>
      <div class="ac-board"><div class="ac-scene"></div></div>
      <div class="ac-bot"><button type="button" class="ac-pv" aria-label="${t('Étape précédente', 'الخطوة السابقة')}">⏮</button><button type="button" class="ac-pp"></button><button type="button" class="ac-nx" aria-label="${t('Étape suivante', 'الخطوة التالية')}">⏭</button>
        <div class="ac-prog"><i></i></div><span class="ac-dots">${scenes.map((s, j) => `<button type="button" data-j="${j}" title="${s.t.replace(/"/g, '&quot;')}"></button>`).join('')}</span></div>`;
    document.body.appendChild(ov); document.body.classList.add('ac-lock');
    const board = $('.ac-board', ov), sc = $('.ac-scene', ov), pp = $('.ac-pp', ov);
    let si = 0, step = -1, steps = [], auto = true, speed = 1, timer = null;
    const clear = () => { clearTimeout(timer); timer = null; };
    const setPP = () => { pp.textContent = auto ? '⏸ ' + t('Pause', 'إيقاف') : '▶ ' + t('Lecture', 'تشغيل'); pp.classList.toggle('on', auto); };
    function scene(j, toStep) {
      clear(); si = j; const S = scenes[j];
      sc.innerHTML = `<header class="ac-h"><small>${S.k}</small><h2>${S.t}</h2><svg class="ac-ul" viewBox="0 0 300 12" preserveAspectRatio="none"><path d="M2 8 C 60 2, 140 12, 298 5" pathLength="1"/></svg></header><div class="ac-body" dir="ltr" lang="fr">${S.h}</div>`;
      $$('.seeexp, .stepsim, .sim, .fopen, .pdfs, .lb-btn', sc).forEach(e => e.remove());
      X.typeset(sc);
      steps = stepsOf($('.ac-body', sc));
      steps.forEach(s => { s.classList.add('ac-s'); s.__n = wrapWords(s); const svg = s.matches('svg') ? s : $('svg', s); if (svg && !svg.closest('.as-scene')) s.__svg = svg; s.__sc = $('.as-svg', s); if (s.__sc) { // ids uniques : la même scène existe déjà dans la page du cours (sinon flèches / découpes disparaissent)
        const ids = $$('[id]', s.__sc).map(e => { const o = e.id; e.id = o + 'p'; return o; });
        $$('*', s.__sc).forEach(m => Array.from(m.attributes).forEach(a => { if (a.value.includes('url(#')) m.setAttribute(a.name, a.value.replace(/url\(#([^)]+)\)/g, (u, k) => ids.includes(k) ? `url(#${k}p)` : u)); })); } });
      $('.ac-ct', ov).textContent = title + ' · ' + (j + 1) + ' / ' + scenes.length;
      $$('.ac-dots button', ov).forEach((b, k) => { b.classList.toggle('on', k === j); b.classList.toggle('done', k < j); });
      board.scrollTop = 0; step = -1;
      if (toStep !== undefined) { for (let k = 0; k <= toStep && k < steps.length; k++) show(k, true); step = Math.min(toStep, steps.length - 1); prog(); if (auto) timer = setTimeout(next, 900 * speed); }
      else timer = setTimeout(next, (calm() ? 200 : 1300) * speed);
      prog();
    }
    const prog = () => { $('.ac-prog i', ov).style.width = (((si + (steps.length ? (step + 1) / steps.length : 1)) / scenes.length) * 100) + '%'; };
    function show(k, instant) {
      const s = steps[k]; if (!s) return 0;
      steps.forEach((x, m) => x.classList.toggle('cur', m === k));
      s.style.setProperty('--sp', speed); s.classList.add('on');
      if (s.__sc && !instant) { try { s.__sc.setCurrentTime(0); } catch (e) { /* rien */ } } if (instant || calm()) s.classList.add('now');
      let dur = Math.min(9, 0.6 + s.__n * 0.11) * speed;
      if (s.__svg && !instant) dur = Math.max(dur, (prepSvg(s.__svg, 0.3, 2.2 * speed) + 0.6));
      if (s.__sc) dur = Math.max(dur, 6 * speed); // laisser le temps de regarder la scène animée
      if (s.matches('.fm') || $('.katex-display', s)) dur = Math.max(dur, 2.4 * speed);
      // le bloc courant reste visible
      const r = s.getBoundingClientRect(), br = board.getBoundingClientRect();
      if (r.bottom > br.bottom - 40 || r.top < br.top) board.scrollTo({ top: board.scrollTop + r.top - br.top - br.height * 0.25, behavior: instant ? 'auto' : 'smooth' });
      return dur;
    }
    function next() {
      clear();
      if (step + 1 < steps.length) { step++; const d = show(step); prog(); if (auto) timer = setTimeout(next, (d + 1.1 * speed) * 1000); return; }
      if (si + 1 < scenes.length) { if (auto) scene(si + 1); else { scene(si + 1); clear(); } return; }
      auto = false; setPP(); steps.forEach(x => x.classList.remove('cur'));
      sc.insertAdjacentHTML('beforeend', `<div class="ac-end">🎉 ${t('Fin du cours animé !', 'نهاية الدرس المتحرك !')} <button type="button" class="ac-again">↻ ${t('Revoir depuis le début', 'أعد من البداية')}</button></div>`);
      $('.ac-again', sc).addEventListener('click', () => { auto = true; setPP(); scene(0); });
    }
    function prev() { clear(); if (step > 0) scene(si, step - 1); else if (si > 0) scene(si - 1, 999); else scene(0); if (!auto) clear(); }
    const close = () => { clear(); document.removeEventListener('keydown', key); removeEventListener('hashchange', close); ov.remove(); document.body.classList.remove('ac-lock'); try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* rien */ } if (prevFocus && prevFocus.focus) prevFocus.focus(); };
    const key = e => {
      if (e.key === 'Escape') return close();
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); pp.click(); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === 'PageDown') { e.preventDefault(); const a = auto; next(); if (!a) clear(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
    };
    document.addEventListener('keydown', key); addEventListener('hashchange', close); // changer de page ferme le lecteur
    pp.addEventListener('click', () => { auto = !auto; setPP(); if (auto) next(); else clear(); });
    $('.ac-nx', ov).addEventListener('click', () => { const a = auto; next(); if (!a) clear(); });
    $('.ac-pv', ov).addEventListener('click', prev);
    $('.ac-x', ov).addEventListener('click', close);
    $('.ac-fs', ov).addEventListener('click', () => { try { document.fullscreenElement ? document.exitFullscreen() : ov.requestFullscreen(); } catch (e) { /* indisponible */ } });
    $$('.ac-sp button', ov).forEach(b => b.addEventListener('click', () => { speed = +b.dataset.s; $$('.ac-sp button', ov).forEach(x => x.classList.toggle('on', x === b)); }));
    $$('.ac-dots button', ov).forEach(b => b.addEventListener('click', () => scene(+b.dataset.j)));
    board.addEventListener('click', e => { if (e.target.closest('button, a, details, summary')) return; const a = auto; next(); if (!a) clear(); });
    setPP(); scene(0); $('.ac-x', ov).focus();
  }

  return {
    init(ctx) { X = Object.assign(X, ctx); },
    enter, observe, play,
  };
})();
