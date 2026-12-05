/* Scènes animées des cours (Tronc commun ; 1re et 2e Bac : anim-scenes-bac.js) : un petit dessin qui bouge en tête de la partie concernée
   (corps qui tombe, Lune en orbite, électrons dans un circuit, molécules qui se forment…).
   Pur SVG animé (SMIL) : rien à charger, fonctionne aussi dans le « cours animé ». */
'use strict';
window.ANIMSC = (() => {
  const C = { r: '#dc2626', b: '#2563eb', g: '#16a34a', o: '#d97706', k: '#334155', v: '#7c3aed' };
  let uid = 0;
  // cadre SVG + flèches de couleur (identifiants uniques)
  function S(w, h, body) {
    const id = 'as' + (++uid);
    const defs = Object.entries(C).map(([k, c]) => `<marker id="${id}${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('');
    return `<svg class="as-svg" viewBox="0 0 ${w} ${h}" role="img" font-family="Arial, sans-serif" font-size="13"><defs>${defs}</defs>${body(id)}</svg>`;
  }
  const A = (id, k, x1, y1, x2, y2, lab, dx = 6, dy = -4, w = 3) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C[k]}" stroke-width="${w}" stroke-linecap="round" marker-end="url(#${id}${k})"/>${lab ? `<text x="${x2 + dx}" y="${y2 + dy}" fill="${C[k]}" font-weight="bold">${lab}</text>` : ''}`;
  const T = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${s}</text>`;
  const loop = (attr, values, dur, extra = '') => `<animate attributeName="${attr}" values="${values}" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
  const move = (values, dur, extra = '') => `<animateTransform attributeName="transform" type="translate" values="${values}" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
  const rot = (values, dur, extra = '') => `<animateTransform attributeName="transform" type="rotate" values="${values}" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
  const along = (path, dur, begin = 0) => `<animateMotion path="${path}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>`;
  // particules qui suivent un chemin, réparties régulièrement
  const flow = (path, n, dur, r, fill) => Array.from({ length: n }, (_, i) => `<circle r="${r}" fill="${fill}">${along(path, dur, -(dur * i / n).toFixed(2))}</circle>`).join('');
  // particules qui s’agitent au hasard dans une boîte
  const agit = (n, x0, y0, w, h, r, fills, dur = 3) => Array.from({ length: n }, (_, i) => {
    const p = () => `${(x0 + Math.random() * w).toFixed(0)},${(y0 + Math.random() * h).toFixed(0)}`; const pts = [p(), p(), p(), p()];
    return `<circle r="${r}" fill="${fills[i % fills.length]}"><animateMotion path="M${pts.join(' L')} Z" dur="${(dur + Math.random() * 2).toFixed(1)}s" repeatCount="indefinite"/></circle>`;
  }).join('');
  const atom = (x, y, r, fill, lab, col = '#fff') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="rgba(0,0,0,.25)"/>${lab ? `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle" fill="${col}" font-weight="bold" font-size="${Math.max(10, Math.min(r * .8, 3 * r / lab.length)).toFixed(1)}">${lab}</text>` : ''}`;
  const beaker = (x, y, w, h, level, liq = '#bfdbfe') => `<rect x="${x}" y="${y + h - level}" width="${w}" height="${level}" fill="${liq}" opacity=".8"/><path d="M${x} ${y} V${y + h} H${x + w} V${y}" fill="none" stroke="${C.k}" stroke-width="3"/>`;
  const groundline = (y, x1 = 20, x2 = 460) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#94a3b8" stroke-width="3"/>`;

  /* ---------- les scènes ---------- */
  const L = [];
  const add = (ch, re, fr, ar, svg) => L.push({ ch, re, fr, ar, svg });

  // ===== Gravitation
  add('tc-gravitation', /gravitation universelle/, 'La Terre attire la Lune et la Lune attire la Terre : même droite d’action, sens opposés.', 'الأرض تجذب القمر والقمر يجذب الأرض : نفس خط التأثير ومنحيان متعاكسان.', () => S(480, 230, id => `
    ${atom(240, 115, 42, '#2563eb', 'Terre')}<circle cx="240" cy="115" r="150" fill="none" stroke="#cbd5e1" stroke-dasharray="4 6"/>
    <g>${rot('0 240 115;360 240 115', 14)}${atom(390, 115, 16, '#94a3b8', 'L', '#111')}${A(id, 'r', 372, 115, 322, 115, 'F', -6, -8)}${A(id, 'r', 284, 115, 334, 115)}</g>`));
  add('tc-gravitation', /poids/i, 'Le poids attire la pomme vers le centre de la Terre : elle tombe de plus en plus vite.', 'الوزن يجذب التفاحة نحو مركز الأرض : تسقط بسرعة متزايدة.', () => S(480, 240, id => `
    <rect x="70" y="120" width="22" height="100" fill="#92400e"/><circle cx="81" cy="95" r="60" fill="#16a34a"/>${groundline(220)}
    ${[0, 4, 16, 36, 64, 100].map((d, i) => `<circle cx="200" cy="${60 + d * 1.5}" r="11" fill="#ef4444" opacity=".18"/>`).join('')}
    <g>${move('0 0;0 150;0 150', 2.6, 'keyTimes="0;.55;1" calcMode="spline" keySplines=".55 0 1 1;0 0 1 1"')}<circle cx="200" cy="60" r="12" fill="#ef4444"/><path d="M200 48 q4 -10 10 -10" stroke="#166534" stroke-width="3" fill="none"/>${A(id, 'b', 200, 74, 200, 112, 'P', 8, 0)}</g>
    ${T(260, 120, 'P = m·g', 'fill="#2563eb" font-weight="bold" font-size="16"')}${T(260, 142, 'les écarts grandissent :', 'fill="#475569"')}${T(260, 160, 'la vitesse augmente', 'fill="#475569"')}`));
  add('tc-gravitation', /altitude/, 'Plus on s’éloigne de la Terre, plus g diminue : la flèche du poids raccourcit.', 'كلما ابتعدنا عن الأرض نقصت g : سهم الوزن يقصر.', () => S(480, 220, id => `
    ${atom(70, 110, 55, '#2563eb', 'Terre')}
    <g>${move('0 0;250 0;0 0', 6)}<rect x="140" y="98" width="30" height="24" rx="4" fill="#64748b"/><rect x="118" y="104" width="18" height="12" fill="#60a5fa"/><rect x="174" y="104" width="18" height="12" fill="#60a5fa"/>
      <line x1="140" y1="110" x2="100" y2="110" stroke="#dc2626" stroke-width="3" marker-end="url(#${id}r)">${loop('x2', '100;128;100', 6)}</line></g>
    ${T(250, 200, 'g = G·M / (R + h)²', 'fill="#334155" font-weight="bold" font-size="15"')}`));

  // ===== Mouvement
  add('tc-mouvement', /Relativité/, 'Le voyageur est immobile par rapport au train, mais en mouvement par rapport à l’arbre.', 'المسافر ساكن بالنسبة للقطار ومتحرك بالنسبة للشجرة.', () => S(480, 200, () => `
    ${groundline(170)}<rect x="400" y="110" width="10" height="60" fill="#92400e"/><circle cx="405" cy="95" r="26" fill="#22c55e"/>
    <g>${move('-160 0;300 0', 6)}<rect x="40" y="100" width="160" height="60" rx="10" fill="#2563eb"/><rect x="55" y="112" width="30" height="22" fill="#e0f2fe"/><rect x="95" y="112" width="30" height="22" fill="#e0f2fe"/><rect x="135" y="112" width="30" height="22" fill="#e0f2fe"/>
      <circle cx="105" cy="120" r="6" fill="#f59e0b"/><circle cx="70" cy="162" r="9" fill="#111"/><circle cx="170" cy="162" r="9" fill="#111"/></g>`));
  add('tc-mouvement', /trajectoire/i, 'La valve d’une roue : un cercle par rapport au vélo, des arches (cycloïde) par rapport à la route.', 'صمام العجلة : دائرة بالنسبة للدراجة، وأقواس بالنسبة للطريق.', () => {
    const r = 30, y0 = 170; let d = ''; for (let th = 0; th <= 4 * Math.PI + .01; th += .1) { const x = 40 + r * (th - Math.sin(th)), y = y0 - r * (1 - Math.cos(th)); d += (d ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
    const dist = (4 * Math.PI * r).toFixed(1);
    return S(480, 200, () => `${groundline(y0 + 1)}<path d="${d}" fill="none" stroke="#dc2626" stroke-width="3" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">${loop('stroke-dashoffset', '1;0;0', 6, 'keyTimes="0;.8;1"')}</path>
      <g>${move(`0 0;${dist} 0;${dist} 0`, 6, 'keyTimes="0;.8;1"')}<g>${rot(`0 40 ${y0 - r};720 40 ${y0 - r};720 40 ${y0 - r}`, 6, 'keyTimes="0;.8;1"')}<circle cx="40" cy="${y0 - r}" r="${r}" fill="none" stroke="#334155" stroke-width="4"/><line x1="40" y1="${y0 - r}" x2="40" y2="${y0}" stroke="#94a3b8"/><circle cx="40" cy="${y0}" r="5" fill="#dc2626"/></g></g>`);
  });
  add('tc-mouvement', /Nature du mouvement|rectiligne uniforme/, 'Chronophotographie : écarts égaux = uniforme ; écarts qui grandissent = accéléré ; qui diminuent = ralenti.', 'تصوير متتابع : مسافات متساوية = منتظم، تتزايد = متسارع، تتناقص = متباطئ.', () => S(480, 210, () => {
    const row = (y, xs, lab, col) => `${T(10, y + 5, lab, `fill="${col}" font-weight="bold"`)}${xs.map((x, i) => `<circle cx="${x}" cy="${y}" r="7" fill="${col}" opacity="0">${loop('opacity', '0;0;1;1;0', 6, `keyTimes="0;${(i / 7 * .7).toFixed(2)};${(i / 7 * .7 + .02).toFixed(2)};.95;1"`)}</circle>`).join('')}`;
    return row(45, [120, 165, 210, 255, 300, 345, 390], 'uniforme', '#2563eb') + row(105, [120, 128, 145, 172, 210, 258, 316], 'accéléré', '#dc2626') + row(165, [120, 178, 226, 264, 292, 310, 318], 'ralenti', '#16a34a');
  }));
  add('tc-mouvement', /circulaire uniforme/, 'Mouvement circulaire uniforme : la vitesse garde la même valeur mais change sans cesse de direction (tangente au cercle).', 'حركة دائرية منتظمة : قيمة السرعة ثابتة واتجاهها يتغير باستمرار (مماس للدائرة).', () => S(480, 220, id => `
    <circle cx="240" cy="110" r="80" fill="none" stroke="#94a3b8" stroke-width="3"/><circle cx="240" cy="110" r="4" fill="#334155"/>
    <g>${rot('0 240 110;360 240 110', 5)}<line x1="240" y1="110" x2="320" y2="110" stroke="#cbd5e1" stroke-dasharray="4 4"/><circle cx="320" cy="110" r="9" fill="#2563eb"/>${A(id, 'r', 320, 110, 320, 50, 'v', 6, 4)}</g>`));
  add('tc-mouvement', /vitesse/, 'Vitesse moyenne : v = d / Δt. Même distance en moins de temps → plus rapide.', 'السرعة المتوسطة : v = d / Δt. نفس المسافة في وقت أقل ← أسرع.', () => S(480, 190, () => `
    ${groundline(80)}${groundline(160)}<line x1="60" y1="20" x2="60" y2="170" stroke="#16a34a" stroke-width="3"/><line x1="420" y1="20" x2="420" y2="170" stroke="#dc2626" stroke-width="3"/>
    <g>${move('0 0;360 0;360 0', 6, 'keyTimes="0;.45;1"')}<rect x="30" y="56" width="50" height="20" rx="6" fill="#dc2626"/></g>${T(200, 40, 'rapide : 2,7 s', 'fill="#dc2626" font-weight="bold"')}
    <g>${move('0 0;360 0', 6)}<rect x="30" y="136" width="50" height="20" rx="6" fill="#2563eb"/></g>${T(200, 120, 'lente : 6 s', 'fill="#2563eb" font-weight="bold"')}`));

  // ===== Principe d’inertie
  add('tc-inertie', /centre d’inertie/, 'Une clé lancée tourne sur elle-même, mais son centre d’inertie G avance en ligne droite.', 'مفتاح مقذوف يدور حول نفسه، لكن مركز قصوره G يتحرك في خط مستقيم.', () => S(480, 200, () => `
    <line x1="40" y1="110" x2="440" y2="110" stroke="#dc2626" stroke-dasharray="5 5"/>
    <g>${move('0 0;360 0', 5)}<g>${rot('0 60 110;-720 60 110', 5)}<rect x="30" y="104" width="70" height="12" rx="6" fill="#64748b"/><circle cx="30" cy="110" r="14" fill="none" stroke="#64748b" stroke-width="8"/><circle cx="60" cy="110" r="5" fill="#dc2626"/></g></g>
    ${T(160, 170, 'G : mouvement rectiligne uniforme', 'fill="#dc2626" font-weight="bold"')}`));
  add('tc-inertie', /principe d’inertie|Système isolé|Conséquences/, 'Autoporteur pseudo-isolé : P et R se compensent, il avance en ligne droite à vitesse constante.', 'حامل ذاتي شبه معزول : P و R تتعاوضان، فيتحرك مستقيميا بسرعة ثابتة.', () => S(480, 200, id => `
    ${groundline(140)}${[0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="${70 + i * 55}" cy="150" r="3" fill="#2563eb" opacity="0">${loop('opacity', '0;0;1;1', 6, `keyTimes="0;${(i / 7 * .95).toFixed(2)};${(i / 7 * .95 + .01).toFixed(2)};1"`)}</circle>`).join('')}
    <g>${move('0 0;330 0', 6)}<ellipse cx="70" cy="125" rx="34" ry="14" fill="#2563eb"/><ellipse cx="70" cy="139" rx="26" ry="3" fill="#93c5fd"/>${A(id, 'r', 70, 128, 70, 178, 'P', 6, 0)}${A(id, 'g', 70, 118, 70, 70, 'R', 6, 6)}</g>`));

  // ===== Actions mécaniques
  add('tc-actions', /Effets et classement/, 'Action de contact (la main pousse la caisse) et action à distance (l’aimant attire le clou).', 'تأثير تماسي (اليد تدفع الصندوق) وتأثير عن بعد (المغناطيس يجذب المسمار).', () => S(480, 200, id => `
    ${groundline(110, 20, 220)}<g>${move('0 0;60 0;60 0;0 0', 4)}<rect x="60" y="60" width="60" height="50" fill="#d97706"/><path d="M40 85 h18" stroke="#f2c9a0" stroke-width="12" stroke-linecap="round"/>${A(id, 'r', 30, 85, 56, 85)}</g>${T(60, 140, 'contact', 'fill="#334155" font-weight="bold"')}
    <path d="M330 50 v60 h20 v-40 h30 v40 h20 v-60 z" fill="#dc2626"/><rect x="330" y="96" width="20" height="14" fill="#94a3b8"/><rect x="380" y="96" width="20" height="14" fill="#94a3b8"/>
    <g>${move('0 0;0 -48;0 -48;0 0', 4, 'keyTimes="0;.35;.8;1"')}<path d="M365 170 v-26 l-5 -5 h10 l-5 5" stroke="#334155" stroke-width="4" fill="#334155"/></g>${T(320, 190, 'à distance', 'fill="#334155" font-weight="bold"')}`));
  const spring = (lab) => () => S(480, 240, id => `
    <rect x="180" y="10" width="120" height="10" fill="#64748b"/>
    <g transform="translate(240 20)"><g>${'<animateTransform attributeName="transform" type="scale" values="1 1;1 1.45;1 1" dur="3s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .6 1;.4 0 .6 1"/>'}<path d="M0 0 v8 l14 6 l-28 12 l28 12 l-28 12 l28 12 l-28 12 l14 6 v8" fill="none" stroke="#334155" stroke-width="3"/></g></g>
    <g>${move('0 0;0 40;0 0', 3, 'calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .6 1;.4 0 .6 1"')}<rect x="215" y="108" width="50" height="40" rx="4" fill="#2563eb"/>${A(id, 'r', 240, 128, 240, 190, 'P', 6, 0)}${A(id, 'g', 240, 112, 240, 70, lab, 6, 8)}</g>`);
  add('tc-actions', /ressort/, 'Plus on tire le ressort, plus sa tension est grande : T = k·Δl.', 'كلما مددنا النابض زاد توتره : T = k·Δl.', spring('T'));
  add('tc-actions', /Réaction|frottement/, 'Sans frottement, R est perpendiculaire au support ; avec frottement, R penche vers l’arrière.', 'بدون احتكاك R عمودية على السطح، ومع الاحتكاك تميل نحو الخلف.', () => S(480, 200, id => `
    ${groundline(140)}<g>${move('0 0;250 0;250 0', 5, 'keyTimes="0;.85;1" calcMode="spline" keySplines="0 0 .4 1;0 0 1 1"')}<rect x="60" y="90" width="70" height="50" fill="#d97706"/>${A(id, 'b', 95, 115, 95, 185, 'P', 6, -2)}${A(id, 'g', 95, 140, 70, 60, 'R', -18, 4)}${A(id, 'r', 70, 136, 30, 136, 'f', -6, -6)}</g>`));
  add('tc-actions', /pressantes|pression/, 'Les molécules d’un gaz frappent sans cesse les parois : c’est la force pressante.', 'جزيئات الغاز تصطدم باستمرار بالجدران : إنها القوة الضاغطة.', () => S(480, 220, id => `
    <rect x="120" y="30" width="240" height="170" fill="#f1f5f9" stroke="#334155" stroke-width="4"/>${agit(24, 130, 70, 220, 120, 5, ['#2563eb', '#7c3aed'], 1.6)}
    <rect x="124" y="34" width="232" height="18" fill="#94a3b8"/>${A(id, 'r', 240, 52, 240, 20, 'F', 8, 8)}`));

  // ===== Équilibre (deux et trois forces)
  add('tc-2forces', /Condition|suspendu/, 'Solide suspendu : après quelques oscillations, il s’immobilise quand T et P se compensent.', 'جسم معلق : بعد بعض التذبذبات يسكن عندما تتعاوض T و P.', () => S(480, 240, id => `
    <rect x="160" y="10" width="160" height="10" fill="#64748b"/>
    <g>${rot('22 240 20;-16 240 20;10 240 20;-6 240 20;2 240 20;0 240 20;0 240 20', 6)}<line x1="240" y1="20" x2="240" y2="150" stroke="#334155" stroke-width="2"/><circle cx="240" cy="165" r="18" fill="#2563eb"/>
      ${A(id, 'g', 240, 145, 240, 95, 'T', 8, 10)}${A(id, 'r', 240, 183, 240, 233, 'P', 8, -4)}</g>`));
  add('tc-2forces', /ressort/, 'À l’équilibre, la tension du ressort compense le poids : T = P.', 'عند التوازن، توتر النابض يعاوض الوزن : T = P.', spring('T'));
  add('tc-2forces', /Archimède/, 'Plus le corps s’enfonce dans l’eau, plus la poussée d’Archimède F est grande.', 'كلما انغمر الجسم في الماء زادت دافعة أرخميدس F.', () => S(480, 240, id => `
    <rect x="150" y="120" width="180" height="100" fill="#93c5fd" opacity=".8">${loop('y', '130;112;130', 5)}${loop('height', '90;108;90', 5)}</rect><path d="M150 60 V220 H330 V60" fill="none" stroke="#334155" stroke-width="3"/>
    <line x1="240" y1="0" x2="240" y2="80" stroke="#334155" stroke-width="2">${loop('y2', '80;140;80', 5)}</line>
    <g>${move('0 0;0 60;0 0', 5)}<rect x="215" y="80" width="50" height="40" fill="#d97706"/>${A(id, 'g', 240, 120, 240, 70, 'F', 8, 10)}</g>`));
  add('tc-3forces', /Conditions|polygonale/, 'Trois forces en équilibre : mises bout à bout, elles forment un triangle fermé.', 'ثلاث قوى في توازن : إذا وضعناها متتابعة كونت مثلثا مغلقا.', () => S(480, 230, id => `
    <circle cx="140" cy="120" r="8" fill="#334155"/>${A(id, 'r', 140, 120, 80, 50, 'F₁', -24, 0)}${A(id, 'b', 140, 120, 220, 60, 'F₂', 6, 0)}${A(id, 'g', 140, 120, 120, 210, 'F₃', 6, 0)}
    <g opacity="0">${loop('opacity', '0;0;1;1', 6, 'keyTimes="0;.3;.4;1"')}<g>${move('0 0;0 0;220 0;220 0', 6, 'keyTimes="0;.35;.6;1"')}${A(id, 'r', 140, 120, 80, 50)}</g><g>${move('0 0;0 0;160 -70;160 -70', 6, 'keyTimes="0;.35;.6;1"')}${A(id, 'b', 140, 120, 220, 60)}</g><g>${move('0 0;0 0;240 -60;240 -60', 6, 'keyTimes="0;.35;.6;1"')}${A(id, 'g', 140, 120, 120, 210)}</g></g>
    ${T(300, 220, 'F₁ + F₂ + F₃ = 0', 'fill="#334155" font-weight="bold" font-size="15"')}`));
  add('tc-3forces', /incliné/, 'Sur un plan incliné, le poids P, la réaction R et la tension T se compensent.', 'على مستوى مائل، يتعاوض الوزن P ورد الفعل R والتوتر T.', () => S(480, 230, id => `
    <path d="M40 210 L420 210 L420 60 Z" fill="#e2e8f0" stroke="#334155" stroke-width="2"/><line x1="420" y1="60" x2="460" y2="40" stroke="#334155"/>
    <g transform="rotate(-21.5 260 150)"><rect x="235" y="120" width="50" height="30" fill="#2563eb"/><line x1="285" y1="135" x2="400" y2="135" stroke="#334155" stroke-width="2"/></g>
    ${A(id, 'r', 262, 128, 262, 195, 'P', 6, 0)}${A(id, 'g', 262, 128, 238, 68, 'R', -20, 10)}${A(id, 'b', 262, 128, 322, 104, 'T', 6, 0)}
    <circle cx="262" cy="128" r="5" fill="#f59e0b">${loop('r', '4;9;4', 1.6)}</circle>`));

  // ===== Moment d’une force
  add('tc-moment', /rotation|Moment d’une force|Théorème/, 'Plus la force est loin de l’axe (bras de levier d grand), plus la porte tourne facilement : M = F·d.', 'كلما ابتعدت القوة عن المحور (ذراع d كبير) دار الباب بسهولة : M = F·d.', () => S(480, 220, id => `
    ${T(50, 30, 'vue de dessus', 'fill="#64748b"')}<circle cx="80" cy="120" r="8" fill="#334155"/>
    <g>${rot('0 80 120;-55 80 120;-55 80 120;0 80 120', 5, 'keyTimes="0;.45;.75;1"')}<rect x="80" y="112" width="300" height="16" fill="#d97706"/>${A(id, 'r', 360, 170, 360, 130, 'F', 8, 20)}
      <line x1="80" y1="145" x2="360" y2="145" stroke="#2563eb" stroke-dasharray="4 3"/>${T(210, 162, 'd', 'fill="#2563eb" font-weight="bold"')}</g>`));
  add('tc-moment', /Couple/, 'Un couple : deux forces opposées, de droites d’action différentes, font tourner le volant.', 'المزدوجة : قوتان متعاكستان بخطي تأثير مختلفين تديران المقود.', () => S(480, 220, id => `
    <g>${rot('0 240 110;360 240 110', 6)}<circle cx="240" cy="110" r="80" fill="none" stroke="#334155" stroke-width="10"/><line x1="160" y1="110" x2="320" y2="110" stroke="#334155" stroke-width="6"/><circle cx="240" cy="110" r="12" fill="#334155"/>
      ${A(id, 'r', 320, 110, 320, 50, 'F', 6, 4)}${A(id, 'r', 160, 110, 160, 170, 'F′', 6, 4)}</g>`));

  // ===== Électricité
  const circuit = (extra, lamp = true) => S(480, 230, id => `
    <path d="M60 40 H420 V190 H60 Z" fill="none" stroke="#334155" stroke-width="4"/>
    <rect x="45" y="95" width="30" height="40" fill="#fff"/><line x1="50" y1="105" x2="70" y2="105" stroke="#334155" stroke-width="4"/><line x1="54" y1="125" x2="66" y2="125" stroke="#334155" stroke-width="6"/>${T(20, 110, '+', 'font-weight="bold" font-size="18"')}${T(20, 132, '−', 'font-weight="bold" font-size="18"')}
    ${lamp ? `<circle cx="240" cy="40" r="22" fill="#fde047">${loop('opacity', '.65;1;.65', 1.4)}</circle><circle cx="240" cy="40" r="22" fill="none" stroke="#334155" stroke-width="3"/><path d="M225 25 L255 55 M255 25 L225 55" stroke="#334155" stroke-width="2"/>` : ''}
    ${extra(id)}`);
  add('tc-courant', /Nature et sens/, 'Les électrons (bleu) circulent de la borne − vers la borne + ; le sens conventionnel du courant (rouge) est l’inverse.', 'الإلكترونات (أزرق) تتحرك من القطب − نحو القطب + ، والمنحى الاصطلاحي للتيار (أحمر) عكس ذلك.', () => circuit(id => `
    ${flow('M60 190 H420 V40 H60 Z', 14, 8, 5, '#2563eb')}${A(id, 'r', 300, 205, 360, 205, 'I', 6, 4)}${A(id, 'r', 440, 160, 440, 100)}${T(150, 215, 'e⁻', 'fill="#2563eb" font-weight="bold"')}`));
  add('tc-courant', /Quantité|intensité|Mesure/, 'L’ampèremètre se branche en série : tout le courant le traverse. I = Q / Δt.', 'الأمبيرمتر يركب على التوالي : يمر عبره كل التيار. I = Q / Δt.', () => circuit(id => `
    ${flow('M60 190 H420 V40 H60 Z', 14, 8, 5, '#2563eb')}<circle cx="300" cy="190" r="22" fill="#fff" stroke="#334155" stroke-width="3"/>${T(300, 196, 'A', 'text-anchor="middle" font-weight="bold" font-size="18"')}`));
  add('tc-courant', /nœuds|Lois des intensités/, 'Loi des nœuds : le courant qui arrive se partage, I = I₁ + I₂.', 'قانون العقد : التيار الوارد ينقسم، I = I₁ + I₂.', () => S(480, 220, id => `
    <path d="M30 110 H200 M200 110 L330 50 H460 M200 110 L330 170 H460" fill="none" stroke="#334155" stroke-width="4"/><circle cx="200" cy="110" r="7" fill="#334155"/>
    ${flow('M30 110 H200 L330 50 H460', 8, 4, 5, '#dc2626')}${flow('M30 110 H200 L330 170 H460', 6, 4, 5, '#dc2626')}
    ${T(90, 95, 'I', 'fill="#dc2626" font-weight="bold" font-size="16"')}${T(380, 38, 'I₁', 'fill="#dc2626" font-weight="bold" font-size="16"')}${T(380, 196, 'I₂', 'fill="#dc2626" font-weight="bold" font-size="16"')}`));
  add('tc-tension', /Tension et potentiel|voltmètre|Lois des tensions/, 'Le voltmètre se branche en dérivation, aux bornes du dipôle : il mesure la tension U.', 'الفولطمتر يركب على التوازي بين مربطي ثنائي القطب : يقيس التوتر U.', () => circuit(id => `
    <path d="M200 40 V-0 M280 40 V0" stroke="none"/><path d="M215 40 V110 H225 M265 40 V110 H255" fill="none" stroke="#7c3aed" stroke-width="3"/>
    <circle cx="240" cy="110" r="22" fill="#fff" stroke="#7c3aed" stroke-width="3"/>${T(240, 116, 'V', 'text-anchor="middle" font-weight="bold" font-size="18" fill="#7c3aed"')}
    <line x1="240" y1="118" x2="232" y2="96" stroke="#dc2626" stroke-width="2">${loop('x2', '226;250;246;250', 3)}</line>${flow('M60 190 H420 V40 H60 Z', 12, 8, 4, '#2563eb')}`));
  add('tc-tension', /oscilloscope|variables/, 'À l’oscilloscope, une tension alternative sinusoïdale défile : on lit sa période T et sa valeur maximale Um.', 'على راسم التذبذب يمر توتر متناوب جيبي : نقرأ دوره T وقيمته القصوى Um.', () => {
    let d = 'M0 100'; for (let x = 0; x <= 800; x += 5) d += ` L${x} ${(100 - 60 * Math.sin(x / 200 * 2 * Math.PI)).toFixed(1)}`;
    return S(480, 210, () => `<rect x="40" y="20" width="400" height="170" rx="10" fill="#052e16"/><g stroke="#14532d">${[1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="${40 + i * 50}" y1="20" x2="${40 + i * 50}" y2="190"/>`).join('')}${[1, 2, 3].map(i => `<line x1="40" y1="${20 + i * 42.5}" x2="440" y2="${20 + i * 42.5}"/>`).join('')}</g>
      <svg x="40" y="5" width="400" height="200" viewBox="0 0 400 200"><g>${move('0 0;-200 0', 2)}<path d="${d}" fill="none" stroke="#4ade80" stroke-width="3"/></g></svg>`);
  });
  add('tc-association', /série/, 'En série, le même courant traverse les deux conducteurs : Re = R₁ + R₂.', 'على التوالي، نفس التيار يمر في الموصلين : Re = R₁ + R₂.', () => circuit(id => `
    <rect x="150" y="176" width="60" height="28" fill="#fff" stroke="#334155" stroke-width="3"/>${T(180, 196, 'R₁', 'text-anchor="middle" font-weight="bold"')}<rect x="280" y="176" width="60" height="28" fill="#fff" stroke="#334155" stroke-width="3"/>${T(310, 196, 'R₂', 'text-anchor="middle" font-weight="bold"')}
    ${flow('M60 40 H420 V190 H60 Z', 14, 8, 4, '#dc2626')}`, false));
  add('tc-association', /dérivation|diviseur/, 'En dérivation, le courant se partage entre les branches : 1/Re = 1/R₁ + 1/R₂.', 'على التوازي، ينقسم التيار بين الفروع : 1/Re = 1/R₁ + 1/R₂.', () => S(480, 230, () => `
    <path d="M40 115 H140 M140 60 V170 M140 60 H340 M140 170 H340 M340 60 V170 M340 115 H440" fill="none" stroke="#334155" stroke-width="4"/>
    <rect x="210" y="46" width="60" height="28" fill="#fff" stroke="#334155" stroke-width="3"/>${T(240, 66, 'R₁', 'text-anchor="middle" font-weight="bold"')}<rect x="210" y="156" width="60" height="28" fill="#fff" stroke="#334155" stroke-width="3"/>${T(240, 176, 'R₂', 'text-anchor="middle" font-weight="bold"')}
    ${flow('M40 115 H140 V60 H340 V115 H440', 7, 4, 4, '#dc2626')}${flow('M40 115 H140 V170 H340 V115 H440', 7, 4, 4, '#dc2626')}`));
  const graph = (curve, lab, note) => S(480, 230, () => `
    <line x1="60" y1="200" x2="440" y2="200" stroke="#334155" stroke-width="2"/><line x1="60" y1="200" x2="60" y2="20" stroke="#334155" stroke-width="2"/>${T(440, 218, 'I', 'font-weight="bold"')}${T(40, 26, 'U', 'font-weight="bold"')}
    <path d="${curve}" fill="none" stroke="#dc2626" stroke-width="4" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">${loop('stroke-dashoffset', '1;0;0', 5, 'keyTimes="0;.7;1"')}</path>
    <circle r="7" fill="#2563eb"><animateMotion path="${curve}" dur="5s" keyPoints="0;1;1" keyTimes="0;.7;1" calcMode="linear" repeatCount="indefinite"/></circle>${T(250, 40, lab, 'fill="#dc2626" font-weight="bold" font-size="15"')}${note ? T(250, 60, note, 'fill="#475569"') : ''}`);
  add('tc-passifs', /Tracer|linéaires/, 'Conducteur ohmique : la caractéristique est une droite qui passe par l’origine, U = R·I.', 'الموصل الأومي : المميزة مستقيم يمر من الأصل، U = R·I.', () => graph('M60 200 L400 40', 'U = R·I', 'dipôle linéaire'));
  add('tc-passifs', /diode/, 'La diode : presque aucun courant en dessous du seuil, puis le courant monte très vite.', 'الصمام الثنائي : لا يمر تقريبا أي تيار تحت العتبة، ثم يرتفع التيار بسرعة.', () => S(480, 230, () => {
    const c = 'M60 200 L250 198 Q300 190 320 120 L340 30';
    return `<line x1="60" y1="200" x2="440" y2="200" stroke="#334155" stroke-width="2"/><line x1="60" y1="200" x2="60" y2="20" stroke="#334155" stroke-width="2"/>${T(436, 218, 'U', 'font-weight="bold"')}${T(44, 26, 'I', 'font-weight="bold"')}
      <path d="${c}" fill="none" stroke="#dc2626" stroke-width="4" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">${loop('stroke-dashoffset', '1;0;0', 5, 'keyTimes="0;.7;1"')}</path>
      <line x1="270" y1="200" x2="270" y2="30" stroke="#7c3aed" stroke-dasharray="4 4"/>${T(250, 220, 'Us (seuil)', 'fill="#7c3aed"')}<circle r="7" fill="#2563eb"><animateMotion path="${c}" dur="5s" keyPoints="0;1;1" keyTimes="0;.7;1" calcMode="linear" repeatCount="indefinite"/></circle>`;
  }));
  add('tc-actif', /générateur|Pouillet|fonctionnement|Association/, 'Générateur : plus il débite de courant, plus sa tension baisse, U = E − r·I.', 'المولد : كلما زاد التيار نقص التوتر بين مربطيه، U = E − r·I.', () => graph('M60 50 L400 160', 'U = E − r·I', 'E : tension à vide'));
  add('tc-actif', /Récepteur/, 'Récepteur actif (moteur, électrolyseur) : U = E′ + r′·I, la droite monte.', 'مستقبل نشيط (محرك، محلل كهربائي) : U = E′ + r′·I ، المستقيم يصعد.', () => graph('M60 140 L400 40', 'U = E′ + r′·I', 'E′ : force contre-électromotrice'));
  add('tc-transistor', /effet transistor|Description|saturation|Applications/, 'Effet transistor : un petit courant de base IB commande un grand courant de collecteur IC = β·IB.', 'مفعول الترانزستور : تيار قاعدة صغير IB يتحكم في تيار مجمع كبير IC = β·IB.', () => S(480, 230, () => `
    <circle cx="240" cy="120" r="40" fill="#fff" stroke="#334155" stroke-width="3"/><line x1="225" y1="95" x2="225" y2="145" stroke="#334155" stroke-width="5"/>
    <path d="M140 120 H225 M225 108 L265 80 V30 H420 M225 132 L265 160 V210 H420" fill="none" stroke="#334155" stroke-width="3"/>${T(150, 110, 'B', 'font-weight="bold"')}${T(275, 50, 'C', 'font-weight="bold"')}${T(275, 200, 'E', 'font-weight="bold"')}
    <circle cx="380" cy="30" r="16" fill="#fde047">${loop('opacity', '.3;1;1;.3', 3, 'keyTimes="0;.2;.8;1"')}</circle>
    ${flow('M140 120 H225 L265 160 V210 H420', 3, 3, 3, '#2563eb')}${flow('M420 30 H265 V80 L225 108 L265 160 V210 H420', 14, 3, 4, '#dc2626')}
    ${T(130, 145, 'IB petit', 'fill="#2563eb" font-weight="bold"')}${T(330, 70, 'IC grand', 'fill="#dc2626" font-weight="bold"')}`));
  add('tc-aop', /Description|Régimes|amplificateur/i, 'Amplificateur inverseur : un petit signal d’entrée devient un grand signal de sortie, inversé.', 'المضخم العاكس : إشارة دخل صغيرة تصبح إشارة خرج كبيرة ومعكوسة.', () => {
    const wave = (a, sgn) => { let d = 'M0 50'; for (let x = 0; x <= 260; x += 4) d += ` L${x} ${(50 - sgn * a * Math.sin(x / 65 * 2 * Math.PI)).toFixed(1)}`; return d; };
    return S(480, 220, () => `<path d="M200 60 L200 160 L300 110 Z" fill="#e0e7ff" stroke="#334155" stroke-width="3"/>${T(208, 92, '−', 'font-weight="bold" font-size="18"')}${T(208, 140, '+', 'font-weight="bold" font-size="18"')}
      <svg x="20" y="60" width="160" height="100" viewBox="0 0 130 100"><g>${move('0 0;-65 0', 1.6)}<path d="${wave(14, 1)}" fill="none" stroke="#2563eb" stroke-width="3"/></g></svg>
      <svg x="310" y="60" width="160" height="100" viewBox="0 0 130 100"><g>${move('0 0;-65 0', 1.6)}<path d="${wave(42, -1)}" fill="none" stroke="#dc2626" stroke-width="3"/></g></svg>
      ${T(60, 200, 'entrée : petite', 'fill="#2563eb" font-weight="bold"')}${T(330, 200, 'sortie : grande, inversée', 'fill="#dc2626" font-weight="bold"')}`);
  });

  // ===== Chimie
  add('tcc-atome', /Constitution|Dimensions/, 'L’atome : un noyau minuscule (protons + neutrons) et des électrons qui se déplacent tout autour.', 'الذرة : نواة صغيرة جدا (بروتونات + نوترونات) وإلكترونات تتحرك حولها.', () => S(480, 240, () => `
    <ellipse cx="240" cy="120" rx="150" ry="50" fill="none" stroke="#cbd5e1"/><ellipse cx="240" cy="120" rx="150" ry="50" fill="none" stroke="#cbd5e1" transform="rotate(60 240 120)"/><ellipse cx="240" cy="120" rx="150" ry="50" fill="none" stroke="#cbd5e1" transform="rotate(-60 240 120)"/>
    <g>${rot('0 240 120;8 240 120;-8 240 120;0 240 120', .6)}${[[-7, -6, 'r'], [6, -7, 'k'], [-6, 6, 'k'], [7, 6, 'r'], [0, 0, 'r'], [0, -11, 'k'], [-11, 0, 'r']].map(([x, y, c]) => `<circle cx="${240 + x}" cy="${120 + y}" r="7" fill="${c === 'r' ? '#dc2626' : '#94a3b8'}" stroke="#fff"/>`).join('')}</g>
    ${[0, 60, -60].map((a, i) => `<g transform="rotate(${a} 240 120)"><circle r="6" fill="#2563eb">${along('M390 120 A150 50 0 1 1 90 120 A150 50 0 1 1 390 120', 2.4 + i * .6, -i * .7)}</circle></g>`).join('')}
    ${T(20, 225, '● proton', 'fill="#dc2626" font-weight="bold"')}${T(110, 225, '● neutron', 'fill="#64748b" font-weight="bold"')}${T(210, 225, '● électron', 'fill="#2563eb" font-weight="bold"')}`));
  add('tcc-atome', /Répartition/, 'Répartition électronique du sodium : (K)²(L)⁸(M)¹ — les couches se remplissent l’une après l’autre.', 'التوزيع الإلكتروني للصوديوم : (K)²(L)⁸(M)¹ — تمتلئ الطبقات واحدة بعد الأخرى.', () => S(480, 240, () => {
    const sh = [[40, 2], [70, 8], [100, 1]]; let k = 0, total = 11;
    return `${atom(240, 120, 20, '#dc2626', 'Na')}${sh.map(([r]) => `<circle cx="240" cy="120" r="${r}" fill="none" stroke="#cbd5e1" stroke-width="2"/>`).join('')}
      ${sh.map(([r, n]) => Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI - Math.PI / 2, i = k++; return `<circle cx="${(240 + r * Math.cos(a)).toFixed(1)}" cy="${(120 + r * Math.sin(a)).toFixed(1)}" r="6" fill="#2563eb" opacity="0">${loop('opacity', `0;0;1;1`, 8, `keyTimes="0;${(i / total * .8).toFixed(2)};${(i / total * .8 + .02).toFixed(2)};1"`)}</circle>`; }).join('')).join('')}
      ${T(370, 60, 'K : 2', 'fill="#2563eb" font-weight="bold"')}${T(370, 85, 'L : 8', 'fill="#2563eb" font-weight="bold"')}${T(370, 110, 'M : 1', 'fill="#2563eb" font-weight="bold"')}`;
  }));
  add('tcc-atome', /isotopes|ions/, 'Un atome qui perd un électron devient un ion positif (cation) : Na → Na⁺ + e⁻.', 'ذرة تفقد إلكترونا تصبح أيونا موجبا (كاتيون) : Na → Na⁺ + e⁻.', () => S(480, 200, () => `
    ${atom(160, 100, 26, '#dc2626', 'Na')}<circle cx="160" cy="100" r="60" fill="none" stroke="#cbd5e1" stroke-width="2"/>
    <circle cx="220" cy="100" r="7" fill="#2563eb">${loop('cx', '220;220;420;420', 5, 'keyTimes="0;.3;.7;1"')}</circle>
    <text x="160" y="40" text-anchor="middle" font-weight="bold" font-size="18" fill="#dc2626" opacity="0">Na⁺${loop('opacity', '0;0;1;1', 5, 'keyTimes="0;.6;.7;1"')}</text>${T(400, 130, 'e⁻', 'fill="#2563eb" font-weight="bold" font-size="16"')}`));
  add('tcc-molecules', /duet|Liaison|Lewis/, 'Deux atomes d’hydrogène mettent en commun leurs électrons : une liaison covalente se forme (H₂).', 'ذرتا هيدروجين تتقاسمان إلكترونيهما : تتكون رابطة تساهمية (H₂).', () => S(480, 200, () => `
    <g>${move('0 0;70 0;70 0;0 0', 6, 'keyTimes="0;.4;.85;1"')}${atom(130, 100, 30, '#e2e8f0', 'H', '#111')}<circle cx="160" cy="100" r="5" fill="#2563eb"/></g>
    <g>${move('0 0;-70 0;-70 0;0 0', 6, 'keyTimes="0;.4;.85;1"')}${atom(350, 100, 30, '#e2e8f0', 'H', '#111')}<circle cx="320" cy="100" r="5" fill="#dc2626"/></g>
    <text x="240" y="170" text-anchor="middle" font-weight="bold" font-size="18" fill="#16a34a" opacity="0">H — H${loop('opacity', '0;0;1;1;0', 6, 'keyTimes="0;.42;.5;.85;1"')}</text>`));
  add('tcc-molecules', /Géométrie|Formules/, 'La molécule d’eau H₂O se forme : l’oxygène au centre, deux hydrogènes, forme coudée (≈ 104°).', 'تتكون جزيئة الماء H₂O : الأكسجين في الوسط وذرتا هيدروجين، شكل منكسر (≈ 104°).', () => S(480, 220, () => `
    ${atom(240, 100, 34, '#dc2626', 'O')}
    <g>${move('-120 -60;0 0;0 0;-120 -60', 7, 'keyTimes="0;.35;.85;1"')}${atom(195, 145, 22, '#e2e8f0', 'H', '#111')}</g>
    <g>${move('120 -60;0 0;0 0;120 -60', 7, 'keyTimes="0;.35;.85;1"')}${atom(285, 145, 22, '#e2e8f0', 'H', '#111')}</g>
    <path d="M225 140 Q240 150 255 140" fill="none" stroke="#7c3aed" stroke-width="2" opacity="0">${loop('opacity', '0;0;1;1;0', 7, 'keyTimes="0;.38;.45;.85;1"')}</path>`));
  add('tcc-classification', /Principe|Familles/, 'Les éléments sont rangés par numéro atomique Z croissant ; une colonne = une famille (ici les gaz nobles).', 'العناصر مرتبة حسب العدد الذري Z ؛ كل عمود = عائلة (هنا الغازات النادرة).', () => {
    const E = [['H', 0, 0], ['He', 0, 7], ['Li', 1, 0], ['Be', 1, 1], ['B', 1, 2], ['C', 1, 3], ['N', 1, 4], ['O', 1, 5], ['F', 1, 6], ['Ne', 1, 7], ['Na', 2, 0], ['Mg', 2, 1], ['Al', 2, 2], ['Si', 2, 3], ['P', 2, 4], ['S', 2, 5], ['Cl', 2, 6], ['Ar', 2, 7]];
    return S(480, 200, () => `${E.map(([s, r, c], i) => `<g opacity="0">${loop('opacity', '0;0;1;1', 9, `keyTimes="0;${(i / 18 * .6).toFixed(2)};${(i / 18 * .6 + .02).toFixed(2)};1"`)}<rect x="${20 + c * 56}" y="${20 + r * 56}" width="50" height="50" rx="6" fill="${c === 7 ? '#ede9fe' : c === 0 ? '#fee2e2' : '#e0f2fe'}" stroke="#334155"/>${T(45 + c * 56, 50 + r * 56, s, 'text-anchor="middle" font-weight="bold" font-size="16"')}<text x="${24 + c * 56}" y="${32 + r * 56}" font-size="10">${i + 1}</text></g>`).join('')}
      <rect x="414" y="14" width="62" height="174" rx="8" fill="none" stroke="#7c3aed" stroke-width="4" opacity="0">${loop('opacity', '0;0;1;.4;1', 9, 'keyTimes="0;.7;.75;.85;1"')}</rect>`);
  });
  add('tcc-mole', /mole|Avogadro|Masse molaire|Volume molaire/i, 'Une mole = un « paquet » de 6,02×10²³ entités. On compte la matière par paquets, comme les œufs par douzaines.', 'المول = « حزمة » من 6,02×10²³ كيان. نعد المادة بالحزم، كما نعد البيض بالدزينة.', () => S(480, 220, () => `
    ${agit(16, 30, 40, 150, 140, 6, ['#2563eb', '#16a34a', '#d97706'], 2)}
    ${Array.from({ length: 12 }, (_, i) => `<circle r="6" fill="#7c3aed"><animateMotion path="M${(60 + i * 10)} ${60 + (i % 4) * 30} L${330 + (i % 4) * 22} ${120 + Math.floor(i / 4) * 22}" dur="4s" begin="${(i * .12).toFixed(2)}s" fill="freeze" repeatCount="indefinite"/></circle>`).join('')}
    <rect x="310" y="96" width="110" height="80" rx="10" fill="none" stroke="#7c3aed" stroke-width="4"/>${T(318, 196, '1 mol = 6,02×10²³', 'fill="#7c3aed" font-weight="bold"')}
    ${T(260, 60, 'N = n × NA', 'fill="#334155" font-weight="bold" font-size="16"')}`));
  add('tcc-concentration', /Concentrations|dissolution/, 'Dissolution : le solide se disperse dans l’eau, les particules de soluté se répartissent partout.', 'الإذابة : الجسم الصلب ينتشر في الماء، وتتوزع دقائق المذاب في كل مكان.', () => S(480, 230, () => `
    ${beaker(160, 30, 160, 180, 140)}
    <rect x="225" y="20" width="30" height="20" fill="#2563eb">${loop('y', '20;150;150;20', 8, 'keyTimes="0;.25;.99;1"')}${loop('opacity', '1;1;0;0;1', 8, 'keyTimes="0;.25;.5;.99;1"')}</rect>
    ${Array.from({ length: 22 }, (_, i) => { const x = 175 + Math.random() * 130, y = 80 + Math.random() * 120; return `<circle cx="240" cy="160" r="4" fill="#2563eb" opacity="0">${loop('cx', `240;240;${x.toFixed(0)};${x.toFixed(0)}`, 8, 'keyTimes="0;.3;.8;1"')}${loop('cy', `160;160;${y.toFixed(0)};${y.toFixed(0)}`, 8, 'keyTimes="0;.3;.8;1"')}${loop('opacity', '0;0;1;1;0', 8, 'keyTimes="0;.28;.35;.98;1"')}</circle>`; }).join('')}
    ${T(340, 90, 'C = n / V', 'fill="#334155" font-weight="bold" font-size="16"')}`));
  add('tcc-concentration', /Dilution/, 'Dilution : on ajoute de l’eau, la quantité de soluté ne change pas mais la solution est moins concentrée.', 'التخفيف : نضيف الماء، كمية المذاب لا تتغير لكن المحلول يصبح أقل تركيزا.', () => S(480, 230, () => `
    <rect x="161" y="110" width="158" height="100" fill="#3b82f6" opacity=".75">${loop('y', '150;60;60;150', 8, 'keyTimes="0;.5;.9;1"')}${loop('height', '60;150;150;60', 8, 'keyTimes="0;.5;.9;1"')}${loop('opacity', '.85;.35;.35;.85', 8, 'keyTimes="0;.5;.9;1"')}</rect>
    <path d="M160 30 V210 H320 V30" fill="none" stroke="#334155" stroke-width="3"/>
    <path d="M300 0 Q330 0 330 20" stroke="#60a5fa" stroke-width="6" fill="none"/><line x1="320" y1="20" x2="300" y2="200" stroke="#93c5fd" stroke-width="5" stroke-dasharray="6 8">${loop('stroke-dashoffset', '0;-28', .6)}${loop('opacity', '1;1;0;0', 8, 'keyTimes="0;.5;.52;1"')}</line>
    ${T(340, 120, 'C₀·V₀ = C·V', 'fill="#334155" font-weight="bold" font-size="16"')}`));
  add('tcc-especes', /Corps pur/, 'Corps pur : une seule sorte de molécules. Mélange : plusieurs sortes de molécules.', 'جسم خالص : نوع واحد من الجزيئات. خليط : عدة أنواع من الجزيئات.', () => S(480, 220, () => `
    <rect x="30" y="30" width="190" height="160" rx="12" fill="#f8fafc" stroke="#334155" stroke-width="3"/>${agit(14, 45, 45, 160, 130, 8, ['#2563eb'], 3)}${T(80, 212, 'corps pur', 'font-weight="bold" fill="#2563eb"')}
    <rect x="260" y="30" width="190" height="160" rx="12" fill="#f8fafc" stroke="#334155" stroke-width="3"/>${agit(14, 275, 45, 160, 130, 8, ['#2563eb', '#dc2626', '#16a34a'], 3)}${T(320, 212, 'mélange', 'font-weight="bold" fill="#dc2626"')}`));
  add('tcc-especes', /Tests/, 'Test au sulfate de cuivre anhydre : blanc, il devient bleu au contact de l’eau.', 'كشف بكبريتات النحاس اللامائية : بيضاء، تصبح زرقاء عند ملامسة الماء.', () => S(480, 220, () => `
    <ellipse cx="240" cy="170" rx="110" ry="22" fill="#e2e8f0" stroke="#334155" stroke-width="2"/><ellipse cx="240" cy="164" rx="80" ry="14" fill="#f8fafc">${loop('fill', '#f8fafc;#f8fafc;#3b82f6;#3b82f6;#f8fafc', 6, 'keyTimes="0;.45;.6;.95;1"')}</ellipse>
    <path d="M240 20 v40 q0 14 -10 20 h20 q-10 -6 -10 -20" fill="#94a3b8"/><circle cx="240" cy="90" r="6" fill="#60a5fa">${loop('cy', '86;160;160', 6, 'keyTimes="0;.45;1"')}${loop('opacity', '1;1;0;0', 6, 'keyTimes="0;.45;.46;1"')}</circle>
    ${T(340, 120, 'présence d’eau', 'fill="#2563eb" font-weight="bold"')}`));
  add('tcc-extraction', /hydrodistillation/, 'Hydrodistillation : l’eau bout, la vapeur entraîne l’huile essentielle, puis se condense dans le réfrigérant.', 'التقطير المائي : يغلي الماء، يحمل البخار الزيت العطري ثم يتكاثف في المبرد.', () => S(480, 230, () => `
    <circle cx="120" cy="160" r="55" fill="#bfdbfe" stroke="#334155" stroke-width="3"/><rect x="108" y="60" width="24" height="50" fill="#fff" stroke="#334155" stroke-width="3"/><path d="M120 60 L400 110" stroke="#334155" stroke-width="14" stroke-linecap="round"/><path d="M120 60 L400 110" stroke="#e0f2fe" stroke-width="8"/>
    <path d="M90 225 q15 -20 30 0 q15 -20 30 0" fill="#f97316">${loop('opacity', '.6;1;.6', .5)}</path>
    ${Array.from({ length: 6 }, (_, i) => `<circle r="${3 + i % 3}" fill="#fff" stroke="#60a5fa"><animateMotion path="M${100 + i * 8} 195 L${112 + i * 3} 130" dur="1.4s" begin="${(-i * .23).toFixed(2)}s" repeatCount="indefinite"/></circle>`).join('')}
    ${flow('M120 70 L398 110', 6, 3, 3, '#94a3b8')}<rect x="390" y="150" width="50" height="60" fill="none" stroke="#334155" stroke-width="3"/><circle cx="405" cy="120" r="4" fill="#facc15">${loop('cy', '115;190', 1.2)}</circle>
    <rect x="391" y="180" width="48" height="10" fill="#facc15"/><rect x="391" y="190" width="48" height="19" fill="#bfdbfe"/>`));
  add('tcc-extraction', /solvant|décantation/, 'Ampoule à décanter : après agitation, les deux liquides non miscibles se séparent en deux couches.', 'أنبوب التصفيق : بعد الرج، يفترق السائلان غير القابلين للامتزاج في طبقتين.', () => S(480, 240, () => `
    <path d="M200 30 h80 v20 q40 60 0 120 l-25 20 v40 h-30 v-40 l-25 -20 q-40 -60 0 -120 z" fill="#f8fafc" stroke="#334155" stroke-width="3"/>
    ${Array.from({ length: 14 }, (_, i) => { const x = 200 + (i * 37) % 80, y0 = 80 + (i * 23) % 100; return `<circle cx="${x}" r="7" fill="#facc15">${loop('cy', `${y0};${70 + (i % 3) * 12};${70 + (i % 3) * 12};${y0}`, 6, 'keyTimes="0;.55;.95;1"')}</circle>`; }).join('')}
    <rect x="178" y="120" width="124" height="50" fill="#60a5fa" opacity="0">${loop('opacity', '0;0;.7;.7;0', 6, 'keyTimes="0;.4;.6;.95;1"')}</rect>
    ${T(320, 80, 'phase organique', 'fill="#ca8a04" font-weight="bold"')}${T(320, 150, 'phase aqueuse', 'fill="#2563eb" font-weight="bold"')}`));
  add('tcc-extraction', /chromatographie|CCM/, 'CCM : l’éluant monte sur la plaque et entraîne chaque espèce à une hauteur différente.', 'التحليل الكروماتوغرافي : يصعد المُزيح على الصفيحة ويحمل كل نوع إلى ارتفاع مختلف.', () => S(480, 240, () => `
    <rect x="180" y="20" width="120" height="200" fill="#f8fafc" stroke="#334155" stroke-width="3"/><rect x="181" y="200" width="118" height="19" fill="#bfdbfe"><animate attributeName="y" values="200;40;40" keyTimes="0;.8;1" dur="7s" repeatCount="indefinite"/><animate attributeName="height" values="19;179;179" keyTimes="0;.8;1" dur="7s" repeatCount="indefinite"/></rect>
    <line x1="180" y1="195" x2="300" y2="195" stroke="#334155" stroke-dasharray="3 3"/>
    <circle cx="215" r="7" fill="#dc2626">${loop('cy', '195;90;90', 7, 'keyTimes="0;.8;1"')}</circle><circle cx="265" r="7" fill="#16a34a">${loop('cy', '195;150;150', 7, 'keyTimes="0;.8;1"')}</circle>
    ${T(320, 100, 'A monte haut', 'fill="#dc2626" font-weight="bold"')}${T(320, 160, 'B monte peu', 'fill="#16a34a" font-weight="bold"')}`));
  add('tcc-synthese', /reflux/, 'Chauffage à reflux : on chauffe pour accélérer la réaction ; les vapeurs se condensent et retombent dans le ballon.', 'التسخين بالارتداد : نسخن لتسريع التفاعل، والأبخرة تتكاثف وتعود إلى الحوجلة.', () => S(480, 240, () => `
    <circle cx="240" cy="180" r="45" fill="#fde68a" stroke="#334155" stroke-width="3"/><rect x="228" y="20" width="24" height="120" fill="#e0f2fe" stroke="#334155" stroke-width="3"/>${T(262, 60, 'réfrigérant', 'fill="#2563eb" font-weight="bold"')}
    <path d="M210 238 q15 -20 30 0 q15 -20 30 0" fill="#f97316">${loop('opacity', '.6;1;.6', .5)}</path>
    ${Array.from({ length: 5 }, (_, i) => `<circle r="4" fill="#fff" stroke="#d97706"><animateMotion path="M${226 + i * 7} 210 L${236 + i * 2} 60" dur="2.4s" begin="${(-i * .48).toFixed(2)}s" repeatCount="indefinite"/></circle>`).join('')}
    ${Array.from({ length: 3 }, (_, i) => `<circle cx="246" r="4" fill="#60a5fa"><animate attributeName="cy" values="60;170" dur="1.6s" begin="${(-i * .53).toFixed(2)}s" repeatCount="indefinite"/></circle>`).join('')}`));
  add('tcc-transformation', /transformation|équation|Avancement|stœchiométrique/i, 'Transformation chimique : les atomes se réarrangent. C + O₂ → CO₂ (aucun atome ne disparaît).', 'التحول الكيميائي : الذرات تعيد ترتيبها. C + O₂ → CO₂ (لا تختفي أي ذرة).', () => S(480, 220, () => `
    <g>${move('0 0;110 0;110 0;0 0', 7, 'keyTimes="0;.4;.85;1"')}${atom(100, 100, 26, '#334155', 'C')}</g>
    <g>${move('0 0;0 0;0 0;0 0', 7)}<g>${'<animateTransform attributeName="transform" type="translate" values="0 0;-70 0;-70 0;0 0" keyTimes="0;.4;.85;1" dur="7s" repeatCount="indefinite"/>'}${atom(330, 74, 22, '#dc2626', 'O')}</g><g>${'<animateTransform attributeName="transform" type="translate" values="0 0;-50 26;-50 26;0 0" keyTimes="0;.4;.85;1" dur="7s" repeatCount="indefinite"/>'}${atom(360, 100, 22, '#dc2626', 'O')}</g></g>
    <text x="240" y="190" text-anchor="middle" font-weight="bold" font-size="18" fill="#16a34a" opacity="0">CO₂ formé !${loop('opacity', '0;0;1;1;0', 7, 'keyTimes="0;.42;.5;.85;1"')}</text>${T(30, 30, 'C + O₂ → CO₂', 'fill="#334155" font-weight="bold" font-size="16"')}`));

  /* ---------- insertion dans les cours ---------- */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const fig = (s, lang) => `<figure class="as-scene"><div class="as-box">${s.svg()}<button type="button" class="as-rep" aria-label="Rejouer l’animation" title="Rejouer">↻</button></div><figcaption><span>🎬 ${esc(s.fr)}</span><span class="cu-ar" dir="rtl" lang="ar">${esc(s.ar)}</span></figcaption></figure>`;
  // scènes d’une partie (titre) ; chaque scène n’est utilisée qu’une fois par chapitre
  function forSection(ch, titre, used) {
    return L.filter(s => s.ch === ch && !used.has(s) && s.re.test(titre)).slice(0, 1).map(s => { used.add(s); return fig(s); }).join('');
  }
  function sections(ch, secs) {
    const used = new Set();
    return secs.map(x => forSection(ch, x.titre || '', used));
  }
  const has = ch => L.some(s => s.ch === ch);
  // bouton « rejouer » et pause des animations si l’élève préfère moins de mouvement
  document.addEventListener('click', e => { const b = e.target.closest('.as-rep'); if (!b) return; const svg = b.parentNode.querySelector('svg'); try { svg.setCurrentTime(0); svg.unpauseAnimations(); } catch (er) { /* rien */ } });
  function calm(root) { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return; (root || document).querySelectorAll('.as-svg').forEach(s => { try { s.pauseAnimations(); } catch (e) { /* rien */ } }); }
  // add + outils : les scènes de 1re et 2e Bac sont dans js/anim-scenes-bac.js
  const H = { C, S, A, T, loop, move, rot, along, flow, agit, atom, beaker, groundline, circuit };
  return { sections, has, calm, add, H, count: () => L.length };
})();
