/* Лендинг «Военная травма и ПТСР: работа с ветеранами и их близкими»: дата старта и часы из CMS, преподаватели
   вкладками, вопросы и ответы, бегущая строка, номер посетителя Метрики в заявке.
   Устроено как на страницах «Спортивная психология» и «Супервизорство». Сцену первого экрана рисует scene-dots.js.
   Блок цены этот скрипт НЕ трогает: у блока свой скрипт внутри. */

/* ---------- Дата старта и часы из CMS ----------
   Каталог Public API (/api/public/catalog) отдаёт часы курса и дату ближайшего потока.
   Куда ставить, задают метки data-cms в разметке:
     start-date — крупная цифра старта в первом экране: «23 августа»;
     hours-num и hours-word — крупная цифра часов в первом экране и подпись под ней: «196», «академических часов»;
     hours — «196 академических часов» (строка программы).
   Заголовок формы («Занятия начнутся …») меняется вместе с датой.
   Дату ставим, только если у потока в CMS она есть и ещё не прошла. Сейчас (17.12.2026) курс в CMS в листе
   ожидания без даты, поэтому остаётся дата со старой страницы: 23 августа 2027.
   Если API не ответил или поле в CMS пустое, остаётся текст из разметки. */
(() => {
  const API = 'https://modern-psy-asp-prod-8ceb.twc1.net';
  const SLUG = 'battle-trauma-ptsd';
  const LOG = '[battle-trauma-ptsd]';
  const put = (key, text) => document.querySelectorAll(`[data-cms="${key}"]`).forEach(node => { node.textContent = text; node.dataset.cmsState = 'ready'; });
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
      if (!card) throw new Error('курса нет в каталоге');
      if (Number.isInteger(card.hours) && card.hours > 0) {
        put('hours', card.hours + '\u00a0' + hoursWord(card.hours));
        put('hours-num', String(card.hours));
        put('hours-word', hoursWord(card.hours));
      }
      const date = card.startDate ? new Date(card.startDate + 'T23:59:59Z') : null;
      if (date && Number.isFinite(date.getTime()) && date >= new Date()) {
        const parts = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatToParts(date);
        const get = type => (parts.find(p => p.type === type) || {}).value || '';
        put('start-date', get('day') + '\u00a0' + get('month'));
        const heading = document.getElementById('signup-form-heading');
        if (heading) heading.textContent = 'Занятия начнутся ' + get('day') + '\u00a0' + get('month') + ' ' + get('year');
      }
    })
    .catch(error => console.warn(LOG + ' каталог CMS не загружен, остался текст страницы', error))
    .finally(() => clearTimeout(timer));
})();

/* ---------- Преподаватели: вкладки ----------
   Нажатие на вкладку показывает панель преподавателя, стрелки влево и вправо переключают вкладки с клавиатуры.
   Орбита вокруг фото — SVG-анимация: на паузе, пока блок не на экране, и при «уменьшить движение». */
(() => {
  const root = document.querySelector('[data-staff]');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[data-staff-tab]')];
  const panels = [...root.querySelectorAll('[data-staff-panel]')];
  if (!tabs.length || tabs.length !== panels.length) return;
  const show = (index, focus) => {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
    });
    if (focus) tabs[index].focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => show(i, false));
    tab.addEventListener('keydown', event => {
      const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
      if (!step) return;
      event.preventDefault();
      show((i + step + tabs.length) % tabs.length, true);
    });
  });
  show(0, false);

  const svgs = [...root.querySelectorAll('.btp-staff_orbit')];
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
   в page.css (раздел 2). */
(() => {
  const marquees = document.querySelectorAll('[data-btp-marquee]');
  if (!marquees.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
  });
  marquees.forEach(node => io.observe(node));
})();
