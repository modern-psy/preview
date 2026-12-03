/* Лендинг «Современная теория привязанности»: дата старта, часы и время занятий из CMS (когда курс там появится),
   орбита у фото преподавателя, анимации «Как устроено обучение», вопросы и ответы, номер посетителя Метрики в заявке,
   анимация первого экрана. Цены берёт сам блок цены (генератор /pricing). Устроено как на /sportivnaya-psihologiya. */
(() => {
  /* ---------- Дата старта, время занятий и часы из CMS ----------
     03.12.2026 курса в CMS ещё нет: тогда скрипт тихо ничего не меняет, на странице остаются тексты разметки
     (6 апреля, 110 часов, вторник 16:00–19:00). Когда курс заведут, вписать его адрес в CMS в SLUG ниже.
     Два запроса к Public API:
     • каталог (/api/public/catalog) — часы курса и дата старта ближайшего потока;
     • курс (/api/public/course/<SLUG>) — расписание потока («По вторникам 16:00–19:00»). Запрашивается,
       только если курс нашёлся в каталоге, чтобы в консоли не было ошибки 404.
     Куда ставить, задают метки data-cms в разметке:
       start-date — крупная цифра старта в первом экране: «6 апреля»;
       enrollment-start — заголовок формы: «Занятия начнутся 6 апреля»;
       hours-num и hours-word — крупная цифра часов в первом экране и подпись под ней: «110», «академических часов»;
       hours — «110 академических часов» (строка программы);
       schedule-sentence — «Занятия по вторникам с 16:00 до 19:00 по Москве» (строка программы).
     Если API не ответил или поле в CMS пустое, остаётся текст из разметки. */
  const API = 'https://modern-psy-asp-prod-8ceb.twc1.net';
  const SLUG = 'teoriya-privyazannosti'; /* 🟢 условный адрес: заменить на адрес курса в CMS */
  const getJson = path => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    return fetch(API + path, { headers: { Accept: 'application/json' }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('HTTP ' + response.status); return response.json(); })
      .finally(() => clearTimeout(timer));
  };
  const put = (key, text) => document.querySelectorAll(`[data-cms="${key}"]`).forEach(node => { node.textContent = text; node.dataset.cmsState = 'ready'; });
  const dayMonth = iso => {
    const date = new Date(iso + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime())) return '';
    /* «6 апреля» с неразрывным пробелом между числом и месяцем */
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date).replace(' ', ' ');
  };
  const hoursWord = hours => {
    const last = hours % 10, lastTwo = hours % 100;
    return last === 1 && lastTwo !== 11 ? 'академический час'
      : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'академических часа' : 'академических часов';
  };

  getJson('/api/public/catalog')
    .then(data => {
      const card = (data.cards || []).find(item => item.slug === SLUG);
      if (!card) return; /* курса в CMS пока нет — остаются тексты разметки */
      if (Number.isInteger(card.hours) && card.hours > 0) {
        put('hours', card.hours + ' ' + hoursWord(card.hours));
        put('hours-num', String(card.hours));
        put('hours-word', hoursWord(card.hours));
      }
      /* Прошедшая дата (старый поток) не показывается: остаётся дата из разметки */
      const upcoming = card.startDate && new Date(card.startDate + 'T23:59:59Z') >= new Date();
      const start = upcoming ? dayMonth(card.startDate) : '';
      if (start) {
        put('start-date', start);
        put('enrollment-start', 'Занятия начнутся ' + start);
      }
      /* Время занятий — из потока, который сейчас продаётся, иначе из ближайшего потока курса */
      return getJson('/api/public/course/' + SLUG).then(course => {
        const streams = course.streams || [];
        const stream = (card.startDate && streams.find(item => item.startDate === card.startDate)) || course.nearestStream || streams[0] || {};
        const schedule = (stream.schedule || '').trim();
        if (!schedule) return;
        /* «По вторникам 16:00–19:00» → «Занятия по вторникам с 16:00 до 19:00 по Москве» */
        const first = schedule.split(/\.\s/)[0].replace(/\.$/, '');
        const sentence = first
          .replace(/(\d{1,2}:\d{2})\s*[–—-]\s*(\d{1,2}:\d{2})/, 'с $1 до $2')
          .replace(/^(\S+)\s/, '$1 ');
        put('schedule-sentence', 'Занятия ' + sentence.charAt(0).toLowerCase() + sentence.slice(1) + ' по Москве');
      });
    })
    .catch(error => console.warn('[teoriya-privyazannosti] CMS не ответила, остался текст страницы', error));
})();

/* ---------- Преподаватель: орбита вокруг фото ----------
   SVG-анимация (animateMotion) на паузе, пока блок не на экране, и при «уменьшить движение». */
(() => {
  const root = document.querySelector('[data-staff]');
  if (!root) return;
  const svgs = [...root.querySelectorAll('.attach-staff_orbit')];
  const setSmil = run => svgs.forEach(svg => {
    if (typeof svg.pauseAnimations !== 'function') return;
    if (run) svg.unpauseAnimations(); else svg.pauseAnimations();
  });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setSmil(false); return; }
  if (!('IntersectionObserver' in window)) return;
  setSmil(false);
  root.classList.add('is-offscreen');
  new IntersectionObserver(entries => {
    const on = entries[0].isIntersecting;
    root.classList.toggle('is-offscreen', !on);
    setSmil(on);
  }, {threshold: 0.15}).observe(root);
})();

/* ---------- «Как устроено обучение»: анимации карточек ----------
   CSS-анимации встают на паузу классом is-offscreen, анимации внутри SVG (орбита, лента форматов) —
   через pauseAnimations(). При «уменьшить движение» SVG-анимации сразу на паузе, лента стоит, плашки разложены по дуге. */
(() => {
  const root = document.querySelector('[data-practice]');
  if (!root) return;
  const svgs = [...root.querySelectorAll('.attach-practice_smil')];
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

/* ---------- Боль: рисунки-метафоры в карточках ----------
   Пока блок за экраном, CSS-анимации стоят (класс is-offscreen), точки на петле (animateMotion) тоже.
   При «уменьшить движение» точки сразу на паузе, остальное отключает page.css. */
(() => {
  const root = document.querySelector('[data-pain]');
  if (!root) return;
  const svgs = [...root.querySelectorAll('.attach-pain_smil')];
  const setSmil = run => svgs.forEach(svg => {
    if (typeof svg.pauseAnimations !== 'function') return;
    if (run) svg.unpauseAnimations(); else svg.pauseAnimations();
  });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setSmil(false); return; }
  if (!('IntersectionObserver' in window)) return;
  setSmil(false);
  root.classList.add('is-offscreen');
  new IntersectionObserver(entries => {
    const on = entries[0].isIntersecting;
    root.classList.toggle('is-offscreen', !on);
    setSmil(on);
  }, {threshold: 0.1}).observe(root);
})();

/* ---------- Вопросы и ответы: открыт один вопрос за раз (как на /couples-therapy) ---------- */
(() => {
  document.querySelectorAll('[data-faq]').forEach(list => {
    const items = [...list.querySelectorAll('[data-faq-item]')];
    items.forEach(item => item.addEventListener('toggle', () => {
      if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
    }));
  });
})();

/* ---------- Номер посетителя Метрики в заявке (как на /couples-therapy) ----------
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
  const marquees = document.querySelectorAll('[data-attach-marquee]');
  if (!marquees.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
  });
  marquees.forEach(node => io.observe(node));
})();

/* ---------- Первый экран: анимация «Надёжная база» ----------
   Метафора «круга безопасности» из теории привязанности. В центре — светло-фиолетовая точка, надёжная база.
   Вокруг неё шесть колец из точек в лёгкой перспективе. Белый огонёк со следом уходит от базы исследовать,
   задерживается у края и возвращается; путь туда и обратно разный, получается петля. Когда огонёк вернулся,
   от базы по кольцам расходится мягкая волна. Каждый раз огонёк уходит в другую сторону.
   На компьютере рисунок стоит справа от текста, под текстом точки почти прозрачные; на планшете и телефоне — полосой
   над заголовком. Цвета — переменные --dot и --dot-accent блока .attach-hero.
   Рисует только пока карточка на экране и вкладка открыта; при «уменьшить движение» — один неподвижный кадр.
   Анимируется только холст (без фильтров и размытия), правила Safari соблюдены. */
(() => {
  const art = document.querySelector('[data-hero-art]');
  if (!art) return;
  const hero = art.closest('.attach-hero'), card = art.closest('.attach-hero_card'), cv = art.querySelector('canvas');
  const c = cv && cv.getContext ? cv.getContext('2d') : null;
  if (!c) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rgba = (tri, a) => 'rgba(' + tri + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  const dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };

  let W = 0, H = 0, wide = false, textR = 0, time = 0, colDot = '230, 229, 235', colEnd = '#a993f0';
  let rings = [], cx = 0, cy = 0, sy = 0.6, R = 0;
  const CYCLE = 7.5;      /* секунд на один уход и возвращение */
  const WAVE = 2.4;       /* секунд идёт волна после возвращения */
  const proj = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a) * sy, Math.sin(a)];
  /* на компьютере под текстом точки почти прозрачные */
  const mask = x => wide ? 0.05 + 0.95 * ss(textR - 30, textR + 90, x) : 1;

  /* Где огонёк в момент t: доля пути d (0 — у базы, 1 — у дальнего края) и угол.
     0–0,42 цикла уходит, 0,42–0,56 бродит у края, 0,56–0,88 возвращается, дальше отдыхает у базы. */
  const explorer = t => {
    const n = Math.floor(t / CYCLE), u = t / CYCLE - n;
    const dir = n * 2.39996 + 0.6;            /* золотой угол: каждый раз новая сторона */
    let d, bend;
    if (u < 0.42) { d = ss(0, 0.42, u); bend = 1; }
    else if (u < 0.56) { d = 1 - 0.06 * Math.sin((u - 0.42) / 0.14 * Math.PI); bend = 1 - 2 * ss(0.42, 0.56, u); }
    else if (u < 0.88) { d = 1 - ss(0.56, 0.88, u); bend = -1; }
    else { d = 0; bend = -1; }
    return [d, dir + bend * 0.42 * Math.sin(Math.PI * d)];
  };

  const setup = () => {
    const free = W - textR - 48;
    const size = wide ? Math.min(free * 0.92, H * 1.35, W * 0.5) : Math.min(W * 1.02, H * 2.4);
    cx = wide ? textR + 24 + free / 2 : W * 0.5; cy = H * 0.5;
    R = size * 0.46; sy = wide ? 0.66 : 0.58;
    const gap = wide ? 12 : 10.5;
    rings = [];
    for (let k = 0; k < 6; k++) {
      const r = R * (0.2 + 0.8 * k / 5), n = Math.max(12, Math.round(2 * Math.PI * r / gap)), pts = [];
      for (let i = 0; i < n; i++) pts.push({ a: i * 6.283 / n + k * 0.2, ph: Math.random() * 6.283 });
      rings.push({ r, pts });
    }
  };

  const draw = () => {
    c.clearRect(0, 0, W, H);
    const t = reduce ? CYCLE * 0.47 : time;
    /* волна от последнего возвращения */
    const n = Math.floor(t / CYCLE), ret = (t / CYCLE - n) >= 0.88 ? (n + 0.88) * CYCLE : (n - 1 + 0.88) * CYCLE;
    const since = reduce ? 99 : t - ret;
    const wr = since < WAVE ? R * 1.1 * since / WAVE : -1, wk = since < WAVE ? 1 - since / WAVE : 0;
    const [ed, ea] = explorer(t), er = ed * R * 0.98;
    for (const ring of rings) {
      const near = wr > 0 ? Math.exp(-Math.pow((ring.r - wr) / (R * 0.11), 2)) * wk : 0;
      for (const p of ring.pts) {
        const [x, y, depth] = proj(ring.r, p.a);
        const far = 0.62 + 0.38 * ss(-1, 1, depth);
        const tw = reduce ? 1 : 0.85 + 0.15 * Math.sin(time * 1.1 + p.ph);
        const m = mask(x);
        if (near > 0.25) { c.globalAlpha = near * m; c.fillStyle = colEnd; dot(x, y, (1.8 + 1.6 * near) * far); c.globalAlpha = 1; }
        else { c.fillStyle = rgba(colDot, (0.34 * tw + 0.5 * near) * far * m); dot(x, y, (1.7 + 0.8 * near) * far); }
      }
    }
    /* след огонька: та же траектория чуть раньше по времени */
    {
      for (let k = 18; k >= 1; k--) {
        const [d, a] = explorer(Math.max(0, t - k * 0.045));
        if (d < 0.02) continue;
        const [x, y] = proj(d * R * 0.98, a), v = 1 - k / 19;
        c.fillStyle = rgba('255, 255, 255', 0.5 * v * mask(x)); dot(x, y, 1.6 + 2 * v);
      }
    }
    /* база: дышит, когда огонёк рядом — ярче */
    const [bx, by] = proj(0, 0), breathe = reduce ? 0 : 0.5 + 0.5 * Math.sin(time * 1.6);
    c.fillStyle = colEnd;
    c.globalAlpha = (0.2 + 0.1 * breathe + 0.15 * (1 - ed)) * mask(bx); dot(bx, by, 16 + 3 * breathe);
    c.globalAlpha = mask(bx); dot(bx, by, 7.5);
    /* огонёк */
    if (ed > 0.02) {
      const [x, y] = proj(er, ea), m = mask(x);
      c.fillStyle = '#ffffff';
      c.globalAlpha = 0.18 * m; dot(x, y, 11);
      c.globalAlpha = m; dot(x, y, 5);
    }
    c.globalAlpha = 1;
  };

  const resize = () => {
    const r = cv.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    wide = getComputedStyle(art).position === 'absolute';
    const parts = [...card.querySelectorAll('.attach-hero_kicker, .attach-hero_title, .attach-hero_lead, .attach-hero_keys, .attach-hero_buttons')];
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
