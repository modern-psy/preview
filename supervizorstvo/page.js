/* Лендинг «Супервизорская практика в психологическом консультировании и психотерапии»: анимации блоков, вопросы и ответы,
   номер посетителя Метрики в заявке, дата старта и часы из CMS. Устроено как на странице «Спортивная психология».
   Цены берёт сам блок цены (генератор /pricing), этот скрипт их не трогает. */

/* ---------- Дата старта и часы из CMS ----------
   С 17.12.2026 курс есть в CMS (адрес supervizorstvo). Если курса в каталоге не окажется или API не ответит,
   скрипт тихо ничего не меняет: на странице остаются тексты разметки (14 апреля, 252 часа).
   Данные берутся из каталога Public API (/api/public/catalog): часы курса и дата старта ближайшего потока.
   Куда ставить, задают метки data-cms в разметке:
     start-date — крупная цифра старта в первом экране: «14 апреля»;
     enrollment-start — заголовок второй формы: «Занятия начнутся 14 апреля»;
     hours-num — число часов: крупная цифра в первом экране и «в объёме 252 академических часов» в блоке диплома;
     hours-word — подпись под крупной цифрой: «академических часа»;
     hours — «252 академических часа» в строке программы.
   Можно менять: тексты меток в index.html (это запасной вариант). Адрес курса SLUG менять только вместе с блоком цены. */
(() => {
  const API = 'https://modern-psy-asp-prod-8ceb.twc1.net';
  const SLUG = 'supervizorstvo'; /* адрес курса в CMS, тот же у блока цены */
  const put = (key, text) => document.querySelectorAll(`[data-cms="${key}"]`).forEach(node => { node.textContent = text; node.dataset.cmsState = 'ready'; });
  const dayMonth = iso => {
    const date = new Date(iso + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime())) return '';
    /* «14 апреля» с неразрывным пробелом между числом и месяцем */
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date).replace(' ', '\u00a0');
  };
  const hoursWord = hours => {
    const last = hours % 10, lastTwo = hours % 100;
    return last === 1 && lastTwo !== 11 ? 'академический час'
      : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'академических часа' : 'академических часов';
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  fetch(API + '/api/public/catalog', { headers: { Accept: 'application/json' }, signal: controller.signal })
    .then(response => { if (!response.ok) throw new Error('HTTP ' + response.status); return response.json(); })
    .then(data => {
      const card = (data.cards || []).find(item => item.slug === SLUG);
      if (!card) return; /* курса нет в каталоге: остаются тексты разметки */
      if (Number.isInteger(card.hours) && card.hours > 0) {
        put('hours-num', String(card.hours));
        put('hours-word', hoursWord(card.hours));
        put('hours', card.hours + '\u00a0' + hoursWord(card.hours));
      }
      /* Прошедшая дата (старый поток) не показывается: остаётся дата из разметки */
      const upcoming = card.startDate && new Date(card.startDate + 'T23:59:59Z') >= new Date();
      const start = upcoming ? dayMonth(card.startDate) : '';
      if (start) {
        put('start-date', start);
        put('enrollment-start', 'Занятия начнутся ' + start);
      }
    })
    .catch(error => console.warn('[supervizorstvo] CMS не ответила, остался текст страницы', error))
    .finally(() => clearTimeout(timer));
})();

/* ---------- Преподаватель: орбита вокруг фото стоит, пока блок не на экране ----------
   Орбита — SVG-анимация: на паузе за экраном и при «уменьшить движение». */
(() => {
  const root = document.querySelector('[data-staff]');
  if (!root) return;
  const svgs = [...root.querySelectorAll('.supv-staff_orbit')];
  const setSmil = run => svgs.forEach(svg => {
    if (typeof svg.pauseAnimations !== 'function') return;
    if (run) svg.unpauseAnimations(); else svg.pauseAnimations();
  });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setSmil(false); return; }
  if (!('IntersectionObserver' in window)) return;
  setSmil(false);
  new IntersectionObserver(entries => setSmil(entries[0].isIntersecting), {threshold: 0.15}).observe(root);
})();

/* ---------- «Как будет проходить обучение» : анимации карточек и схемы итоговой работы ----------
   CSS-анимации встают на паузу классом is-offscreen, анимации внутри SVG (орбита, лента форматов) —
   через pauseAnimations(). Кольцо 80 % заполняется один раз, когда блок появляется на экране (is-visible).
   При «уменьшить движение» SVG-анимации сразу на паузе, лента стоит, плашки разложены по дуге. */
(() => {
  const root = document.querySelector('[data-practice]');
  if (!root) return;
  const svgs = [...root.querySelectorAll('.supv-practice_smil')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const setSmil = run => svgs.forEach(svg => {
    if (typeof svg.pauseAnimations !== 'function') return;
    if (run) svg.unpauseAnimations(); else svg.pauseAnimations();
  });
  // Ширина плашек ленты по настоящей длине надписи: в разметке стоит примерная
  root.querySelectorAll('[data-practice-chip]').forEach(chip => {
    const text = chip.querySelector('text');
    const rect = chip.querySelector('rect');
    try {
      const width = Math.ceil(text.getComputedTextLength()) + 32;
      if (width > 40) { rect.setAttribute('width', width); rect.setAttribute('x', -width / 2); }
    } catch (error) { /* не страшно: останется примерная ширина */ }
  });
  if (reduced) {
    setSmil(false);
    root.classList.add('is-visible');
    return;
  }
  if (!('IntersectionObserver' in window)) { root.classList.add('is-visible'); return; }
  setSmil(false);
  root.classList.add('is-offscreen');
  new IntersectionObserver(entries => {
    const on = entries[0].isIntersecting;
    root.classList.toggle('is-offscreen', !on);
    if (on) root.classList.add('is-visible');
    setSmil(on);
  }, {threshold: 0.15}).observe(root);
})();

/* ---------- Вопросы и ответы: открыт один вопрос за раз (как на других лендингах) ---------- */
(() => {
  document.querySelectorAll('[data-faq]').forEach(list => {
    const items = [...list.querySelectorAll('[data-faq-item]')];
    items.forEach(item => item.addEventListener('toggle', () => {
      if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
    }));
  });
})();

/* ---------- Номер посетителя Метрики в заявке (как на других лендингах) ----------
   Общая форма заявки (request-form.js) передаёт в нативную форму Тильды имя, телефон, мессенджер, form_source
   и устройство. Добавляем в форму Тильды скрытое поле ym_client_id и кладём в него номер из куки _ym_uid;
   общий скрипт сайта в head тоже заполняет это поле перед отправкой. На превью формы Тильды нет. */
(() => {
  const clientId = () => (document.cookie.match(/(?:^|;\s*)_ym_uid=([^;]+)/) || [])[1] || '';
  const addClientIdField = () => {
    const name = document.querySelector('[data-academy-request-form]')?.dataset.tildaFormName;
    const native = name && [...document.querySelectorAll('form.t-form')].find(f => f.querySelector('input[name="tildaspec-formname"]')?.value === name);
    if (!native) return false;
    let input = native.querySelector('input[name="ym_client_id"]');
    if (!input) { input = document.createElement('input'); input.type = 'hidden'; input.name = 'ym_client_id'; native.append(input); }
    if (!input.value) input.value = clientId();
    native.addEventListener('submit', () => { if (!input.value) input.value = clientId(); }, true);
    return true;
  };
  if (!addClientIdField()) {
    const mo = new MutationObserver(() => { if (addClientIdField()) mo.disconnect(); });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => mo.disconnect(), 10000);
  }
})();

/* ---------- Бегущая строка доверия: пауза, пока её не видно ----------
   Правила Safari: бесконечная анимация за экраном тратит кадры и батарею. Класс is-offscreen ставит паузу
   в page.css (раздел 2). Как бегущие ряды на главной. */
(() => {
  const marquees = document.querySelectorAll('[data-supv-marquee]');
  if (!marquees.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
  });
  marquees.forEach(node => io.observe(node));
})();

/* ---------- Первый экран: анимация «Клубок и нить» из точек ----------
   Сюжет в два кадра, оба собраны из одних и тех же точек.
   Кадр 1: двое, терапевт и клиент, между ними спутанный клубок, сложный случай. Клубок слегка шевелится.
   Третий, супервизор, уже стоит над парой, но бледный, полупрозрачный: рисунок сразу занимает всю высоту.
   Кадр 2: точки супервизора по одной загораются светло-фиолетовым, и клубок вытягивается
   в ровную нить с тремя аккуратными узлами. По нити бежит огонёк.
   Потом нить снова спутывается в клубок, а супервизор бледнеет: рисунок не рассыпается, кадры сменяют
   друг друга по кругу (один круг 7,5 секунды, число LOOP). Из россыпи точки слетаются один раз, при загрузке.
   На компьютере рисунок стоит справа от текста (отступ считается по правому краю заголовка, описания, цифр
   и кнопок), под текстом точки почти прозрачные. На планшете и телефоне — полосой над заголовком.
   Цвета берутся из переменных --dot и --dot-accent блока .supv-hero.
   Рисует только пока карточка на экране и вкладка открыта; при «уменьшить движение» — один кадр, второй.
   Анимируется только холст (без фильтров и размытия), правила Safari соблюдены. */
(() => {
  const art = document.querySelector('[data-hero-focus]');
  if (!art) return;
  const hero = art.closest('.supv-hero'), card = art.closest('.supv-hero_card'), cv = art.querySelector('canvas');
  const c = cv && cv.getContext ? cv.getContext('2d') : null;
  if (!c) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rgba = (tri, a) => 'rgba(' + tri + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  const dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };

  const LOOP = 7.5;   /* секунд на один круг: клубок, нить, снова клубок */
  let W = 0, H = 0, wide = false, textR = 0, time = 0, colDot = '230, 229, 235', colEnd = '#a993f0';
  let pts = [], thread = [], step = 6, tx1 = 0, tx2 = 0, ty = 0, tcx = 0, tR = 40, knotR = 8;
  /* на компьютере под текстом точки почти прозрачные */
  const mask = x => wide ? 0.05 + 0.95 * ss(textR - 30, textR + 90, x) : 1;

  /* фигура человека: круглая голова из колец точек и плечи. bx, by — середина основания плеч, s — размер */
  const bust = (bx, by, s, group) => {
    const out = [], hr = 0.3 * s, hy = by - 0.93 * s, sw = 0.62 * s, sh = 0.56 * s;
    out.push({ hx: bx, hy, group });
    for (let r = step; r <= hr + 0.01; r += step) {
      const n = Math.max(6, Math.round(6.283 * r / step));
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r; out.push({ hx: bx + r * Math.cos(a), hy: hy + r * Math.sin(a), group }); }
    }
    for (let y = by; y >= by - sh; y -= step) {
      const half = sw * Math.sqrt(Math.max(0, 1 - Math.pow((by - y) / sh, 2))), n = Math.max(1, Math.round(2 * half / step));
      for (let i = 0; i <= n; i++) out.push({ hx: bx - half + 2 * half * i / n, hy: y, group });
    }
    return out;
  };
  /* клубок: путаная петляющая линия, tt — время, чтобы он шевелился */
  const tangle = (u, tt) => [
    0.62 * Math.sin(6.283 * 2.0 * u + 0.6 + tt * 0.35) + 0.38 * Math.sin(6.283 * 3.7 * u + 1.7 - tt * 0.25),
    0.62 * Math.cos(6.283 * 2.6 * u + 0.2 - tt * 0.3) + 0.38 * Math.sin(6.283 * 4.4 * u + 2.4 + tt * 0.2)
  ];

  const setup = () => {
    const free = W - textR - 48;
    let U, ox, oy, sup, a, b;
    if (wide) {
      U = Math.max(150, Math.min(free * 0.62, H * 0.74));
      ox = textR + 24 + free / 2; oy = H * 0.5;
      sup = { x: ox, y: oy - 0.06 * U, s: 0.35 * U };
      a = { x: ox - 0.56 * U, y: oy + 0.52 * U, s: 0.28 * U };
      b = { x: ox + 0.56 * U, y: oy + 0.52 * U, s: 0.28 * U };
      tR = 0.27 * U;
    } else {
      U = Math.min(W / 2.5, H / 0.98);
      /* рисунок чуть выше середины: клубок нити внизу не должен упираться в край холста и плашку под ним */
      ox = W * 0.5; oy = H * 0.45;
      sup = { x: ox, y: oy + 0.02 * U, s: 0.34 * U };
      a = { x: ox - 0.9 * U, y: oy + 0.44 * U, s: 0.4 * U };
      b = { x: ox + 0.9 * U, y: oy + 0.44 * U, s: 0.4 * U };
      tR = 0.24 * U;
    }
    step = Math.max(4, Math.min(8.5, sup.s / 12));
    pts = [...bust(a.x, a.y, a.s, 0), ...bust(b.x, b.y, b.s, 0), ...bust(sup.x, sup.y, sup.s, 1)];
    const spread = Math.max(W, H) * 0.5;
    const scatter = p => {
      const ang = Math.random() * 6.283, far = (0.35 + 0.65 * Math.random()) * spread;
      p.sx = p.hx + Math.cos(ang) * far; p.sy = p.hy + Math.sin(ang) * far * 0.7;
      p.d = Math.random() * 0.9; p.ph = Math.random() * 6.283;
    };
    pts.forEach(scatter);
    /* нить: от плеча терапевта до плеча клиента */
    tx1 = a.x + 0.62 * a.s + step * 1.6; tx2 = b.x - 0.62 * b.s - step * 1.6; tcx = (tx1 + tx2) / 2;
    ty = a.y - (wide ? 0.42 : 0.3) * a.s; knotR = step * 1.9;
    const n = Math.round(Math.max(90, Math.min(220, tR * 2.6))), perKnot = Math.round(n * 0.2);
    thread = [];
    let ki = 0;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), p = { u, hx: tcx, hy: ty };
      /* три из каждых пяти точек уходят в узлы, остальные встают в ровный пунктир */
      if (i % 5 < 3) {
        const k = ki % 3, j = Math.floor(ki / 3); ki++;
        const rr = knotR * Math.sqrt((j + 0.5) / perKnot), ang = j * 2.39996;
        p.lx = tx1 + (tx2 - tx1) * (0.2 + 0.3 * k) + rr * Math.cos(ang); p.ly = ty + rr * Math.sin(ang); p.knot = true;
      } else { p.lx = tx1 + (tx2 - tx1) * u; p.ly = ty; p.knot = false; }
      scatter(p); thread.push(p);
    }
  };

  const draw = () => {
    c.clearRect(0, 0, W, H);
    /* точки слетаются один раз, при загрузке; дальше кадры просто сменяют друг друга по кругу */
    const t = time % LOOP, out = 0;
    const in1 = reduce ? 1 : ss(0, 1.6, time);
    /* 0 — первый кадр (клубок), 1 — второй (нить и яркий супервизор); переход туда и обратно по секунде с небольшим */
    const in2 = reduce ? 1 : ss(2.6, 3.7, t) * (1 - ss(6.2, 7.3, t));
    /* фигуры */
    for (const p of pts) {
      const k = ss(p.d * 0.45, 0.55 + p.d * 0.45, in1) * (1 - ss(p.d * 0.4, 0.6 + p.d * 0.4, out));
      /* супервизор стоит на месте с первого кадра, но бледный; во втором кадре его точки по одной загораются */
      const lit = p.group ? ss(p.d * 0.6, 0.4 + p.d * 0.6, in2) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      const wob = reduce ? 0 : Math.sin(time * 1.1 + p.ph) * 0.5 * e, drift = reduce ? 0 : (1 - e) * 10;
      const x = p.sx + (p.hx - p.sx) * e + Math.cos(time * 0.4 + p.ph) * drift + wob;
      const y = p.sy + (p.hy - p.sy) * e + Math.sin(time * 0.5 + p.ph) * drift + wob * 0.6;
      const al = (0.16 + 0.74 * e) * mask(x), r = (step * 0.24 + 0.35) * (0.7 + 0.3 * e);
      if (p.group) { c.globalAlpha = al * (0.3 + 0.7 * lit); c.fillStyle = colEnd; dot(x, y, r * (0.8 + 0.2 * lit)); c.globalAlpha = 1; }
      else { c.fillStyle = rgba(colDot, al * 0.92); dot(x, y, r); }
    }
    /* клубок и нить */
    const run = reduce ? 0.5 : (time * 0.3) % 1.3 - 0.15;
    for (const p of thread) {
      const k = ss(p.d * 0.45, 0.55 + p.d * 0.45, in1) * (1 - ss(p.d * 0.4, 0.6 + p.d * 0.4, out));
      const e = 1 - Math.pow(1 - k, 3);
      /* распутывание идёт от краёв нити к середине */
      const edge = 1 - Math.abs(p.u - 0.5) * 2;
      const m = ss(edge * 0.5, 0.5 + edge * 0.5, in2);
      const env = ss(0.02, 0.2, p.u) * (1 - ss(0.8, 0.98, p.u));
      const [sx, sy] = tangle(p.u, reduce ? 0 : time);
      const gx = (tx1 + (tx2 - tx1) * p.u) * (1 - env) + (tcx + tR * sx) * env, gy = ty + tR * sy * env;
      const hx = gx + (p.lx - gx) * m, hy = gy + (p.ly - gy) * m;
      const drift = reduce ? 0 : (1 - e) * 10;
      const x = p.sx + (hx - p.sx) * e + Math.cos(time * 0.4 + p.ph) * drift;
      const y = p.sy + (hy - p.sy) * e + Math.sin(time * 0.5 + p.ph) * drift;
      const mk = mask(x), al = (0.16 + 0.7 * e) * mk;
      c.fillStyle = rgba(colDot, al); dot(x, y, step * 0.2 + 0.3);
      if (m > 0.02) {
        /* узлы становятся светло-фиолетовыми, по пунктиру бежит огонёк */
        const g = p.knot ? 1 : Math.max(0, 1 - Math.abs(p.u - run) * 6);
        if (g > 0.02) { c.globalAlpha = m * e * g * mk; c.fillStyle = colEnd; dot(x, y, step * (p.knot ? 0.22 : 0.3) + 0.3); c.globalAlpha = 1; }
      }
    }
  };

  const resize = () => {
    const r = cv.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    wide = getComputedStyle(art).position === 'absolute';
    const parts = [...card.querySelectorAll('.supv-hero_kicker, .supv-hero_title, .supv-hero_lead, .supv-hero_keys, .supv-hero_buttons')];
    textR = Math.max(0, ...parts.map(el => el.getBoundingClientRect().right)) - r.left;
    const cs = getComputedStyle(hero);
    colDot = cs.getPropertyValue('--dot').trim() || colDot;
    colEnd = cs.getPropertyValue('--dot-accent').trim() || colEnd;
    setup(); draw();
  };

  let raf = 0, running = false, visible = false, last = 0;
  const frame = now => {
    if (!running) return;
    time += Math.min(0.05, (now - last) / 1000 || 0); last = now;
    draw(); raf = requestAnimationFrame(frame);
  };
  const start = () => { if (reduce || running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? start() : stop(); }, { threshold: 0.05 }).observe(card);
  else { visible = true; start(); }
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  resize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
})();

/* ---------- «Расширьте оптику» (#optic): рисунок «Линза» из точек ----------
   Двое, терапевт и клиент, нарисованы бледными точками. По ним туда и обратно медленно едет лупа.
   Под лупой точки тёмные, чёткие и чуть крупнее, а между людьми проявляется фиолетовая нить с тремя узлами:
   то, что видно только взгляду со стороны. Вне лупы точки светлые, чуть меньше и с мягким краем, «не в фокусе».
   Размытие не настоящее (фильтр blur в Safari тормозит и на холсте не работает): мягкая точка
   рисуется один раз в памяти и потом просто штампуется вместо чёткой.
   Цвета берутся из переменных страницы --color-text-primary и --color-accent-primary.
   Рисует только пока блок на экране и вкладка открыта; при «уменьшить движение» — один кадр.
   Анимируется только холст (без фильтров и размытия), правила Safari соблюдены. */
(() => {
  const art = document.querySelector('[data-optic-lens]');
  if (!art) return;
  const cv = art.querySelector('canvas'), c = cv && cv.getContext ? cv.getContext('2d') : null;
  if (!c) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };
  let W = 0, H = 0, time = 0, colInk = '#332f41', colAcc = '#7c5cdb', step = 5, R = 60, pts = [], thread = [], ring = [], soft = null, softR = 8;

  /* фигура человека: круглая голова из колец точек и плечи */
  const bust = (bx, by, s) => {
    const out = [], hr = 0.3 * s, hy = by - 0.93 * s, sw = 0.62 * s, sh = 0.56 * s;
    out.push([bx, hy]);
    for (let r = step; r <= hr + 0.01; r += step) {
      const n = Math.max(6, Math.round(6.283 * r / step));
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r; out.push([bx + r * Math.cos(a), hy + r * Math.sin(a)]); }
    }
    for (let y = by; y >= by - sh; y -= step) {
      const half = sw * Math.sqrt(Math.max(0, 1 - Math.pow((by - y) / sh, 2))), n = Math.max(1, Math.round(2 * half / step));
      for (let i = 0; i <= n; i++) out.push([bx - half + 2 * half * i / n, y]);
    }
    return out;
  };

  /* мягкая точка «не в фокусе»: чуть меньше обычной, с растушёванным краем. Рисуется один раз при изменении размера */
  const makeSoft = () => {
    const base = step * 0.26 + 0.3, dpr = Math.min(2, window.devicePixelRatio || 1);
    softR = base * 1.3;
    soft = document.createElement('canvas');
    soft.width = soft.height = Math.max(4, Math.ceil(softR * 2 * dpr));
    const g = soft.getContext('2d'), m = soft.width / 2;
    /* плотная серединка на треть радиуса, дальше плавно в прозрачность */
    g.fillStyle = colInk;
    for (let i = 10; i >= 1; i--) { g.globalAlpha = i === 1 ? 1 : 0.16; g.beginPath(); g.arc(m, m, m * (0.3 + 0.07 * i), 0, 6.283); g.fill(); }
  };

  const setup = () => {
    const s = H * 0.44, by = H * 0.8, ax = W * 0.2, bx = W * 0.8;
    step = Math.max(3.6, Math.min(6.5, s / 15)); R = H * 0.37;
    pts = [...bust(ax, by, s), ...bust(bx, by, s)];
    /* нить между людьми: ровный пунктир и три узла */
    const x1 = ax + 0.62 * s + step * 1.6, x2 = bx - 0.62 * s - step * 1.6, ty = by - 0.4 * s, n = Math.round((x2 - x1) / (step * 1.15));
    thread = [];
    for (let i = 0; i <= n; i++) thread.push([x1 + (x2 - x1) * i / n, ty, false]);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 14; j++) {
      const rr = step * 1.7 * Math.sqrt((j + 0.5) / 14), a = j * 2.39996;
      thread.push([x1 + (x2 - x1) * (0.2 + 0.3 * k) + rr * Math.cos(a), ty + rr * Math.sin(a), true]);
    }
    /* ободок лупы и ручка */
    ring = [];
    const m = Math.round(6.283 * R / (step * 1.25));
    for (let i = 0; i < m; i++) { const a = i / m * 6.283; ring.push([R * Math.cos(a), R * Math.sin(a)]); }
    for (let d = R + step * 1.2; d <= R * 1.34; d += step * 0.9) ring.push([d * 0.7071, d * 0.7071]);
  };

  const draw = () => {
    c.clearRect(0, 0, W, H);
    const tt = reduce ? -1.05 : time * 0.42;
    const lx = W * 0.5 + (W * 0.5 - R * 1.3) * Math.sin(tt), ly = H * 0.47 + H * 0.05 * Math.sin(tt * 2 + 0.6);
    const base = step * 0.26 + 0.3;
    c.fillStyle = colInk;
    for (const [px, py] of pts) {
      const dx = px - lx, dy = py - ly, k = 1 - ss(R - step * 1.5, R - step * 0.2, Math.hypot(dx, dy));
      /* под лупой точки темнее, крупнее и слегка раздвинуты от её центра */
      if (k < 0.98) { c.globalAlpha = (1 - k) * 0.24; c.drawImage(soft, px - softR, py - softR, softR * 2, softR * 2); }
      if (k > 0.02) { c.globalAlpha = 0.92 * k; dot(px + dx * 0.07 * k, py + dy * 0.07 * k, base * (1 + 0.4 * k)); }
    }
    for (const [px, py, knot] of thread) {
      const dx = px - lx, dy = py - ly, k = 1 - ss(R - step * 1.5, R - step * 0.2, Math.hypot(dx, dy));
      if (k > 0.02) { c.fillStyle = colAcc; c.globalAlpha = k * (knot ? 0.95 : 0.8); dot(px + dx * 0.07 * k, py + dy * 0.07 * k, base * (knot ? 1.05 : 1.2)); }
      else if (!knot) { c.fillStyle = colInk; c.globalAlpha = 0.1; dot(px, py, base * 0.8); }
    }
    c.fillStyle = colAcc; c.globalAlpha = 0.9;
    for (const [rx, ry] of ring) dot(lx + rx, ly + ry, base * 1.05);
    c.globalAlpha = 1;
  };

  const resize = () => {
    const r = cv.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(art);
    colInk = cs.getPropertyValue('--color-text-primary').trim() || colInk;
    colAcc = cs.getPropertyValue('--color-accent-primary').trim() || colAcc;
    setup(); makeSoft(); draw();
  };

  let raf = 0, running = false, visible = false, last = 0;
  const frame = now => {
    if (!running) return;
    time += Math.min(0.05, (now - last) / 1000 || 0); last = now;
    draw(); raf = requestAnimationFrame(frame);
  };
  const start = () => { if (reduce || running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? start() : stop(); }, { threshold: 0.05 }).observe(art);
  else { visible = true; start(); }
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  resize();
})();
