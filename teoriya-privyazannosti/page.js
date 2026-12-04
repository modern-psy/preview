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
       hours-num и hours-word — крупная цифра часов в первом экране и подпись под ней: «110», «академ. часов»
         (сокращение, чтобы три цифры на телефоне встали в одну строку; правка Дарьи 04.12.2026);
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
        put('hours-word', hoursWord(card.hours).replace('академических', 'академ.').replace('академический', 'академ.'));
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

/* ---------- Первый экран: сцена «Прошлое за спиной» ----------
   Девочка тянется к взрослому, за ней пунктиром стоит она же взрослая. Мужчина проигрывает сценарии по кругу:
   отвернулся → обернулся, постоял и снова отвернулся → обернулся, подошёл и взял её за руку → отпустил и отвернулся.
   Как дети и взрослые встречают недоступность, непостоянство и надёжность: основной сюжет курса.
   Скрипт только переставляет класс is-on между пятью картинками-позами, переход — прозрачностью в page.css (раздел 1).
   Сценарии и длительности поз — в списке STEPS ниже, в миллисекундах; поменять порядок или время можно прямо там.
   Пока первый экран не на экране или вкладка свёрнута, смена поз стоит (правила Safari).
   При «уменьшить движение» — одна неподвижная поза «держит за руку». */
(() => {
  const scene = document.querySelector('[data-scene]');
  if (!scene) return;
  /* Проба сцены из точек (?scene=dots): позы рисует scene-dots.js, векторные слои спрятаны */
  if (new URLSearchParams(location.search).get('scene') === 'dots') return;
  const card = scene.closest('.attach-hero_card') || scene;
  const poses = {};
  scene.querySelectorAll('[data-pose]').forEach(el => { poses[el.dataset.pose] = el; });
  const show = name => { Object.keys(poses).forEach(key => poses[key].classList.toggle('is-on', key === name)); };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { show('hold'); return; }

  const STEPS = [
    ['away', 3200],                                   /* отвернулся */
    ['turn', 450], ['face', 1700], ['turn', 450],     /* обернулся, постоял и… */
    ['away', 3000],                                   /* …снова отвернулся */
    ['turn', 450], ['face', 650], ['reach', 450],     /* обернулся и протянул руку */
    ['hold', 3400],                                   /* держит за руку */
    ['reach', 450], ['face', 900], ['turn', 450]      /* отпустил и отворачивается: круг сначала */
  ];
  let step = 0, timer = 0, running = false, visible = false, started = false;
  const next = () => {
    const [name, ms] = STEPS[step];
    show(name);
    step = (step + 1) % STEPS.length;
    timer = setTimeout(next, ms);
  };
  const start = () => {
    if (running || !visible || document.hidden) return;
    running = true;
    if (started) { timer = setTimeout(next, 600); return; }      /* после паузы продолжаем с того же места */
    started = true; step = 1;                                    /* первая поза уже видна из разметки */
    timer = setTimeout(next, STEPS[0][1]);
  };
  const stop = () => { running = false; clearTimeout(timer); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? start() : stop(); }, { threshold: 0.05 }).observe(card);
  } else { visible = true; start(); }
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
})();
