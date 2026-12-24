/* Лендинг «СДВГ и РАС в практике детских специалистов»: дата старта и часы из CMS, преподаватели вкладками,
   вопросы и ответы, бегущая строка, номер посетителя Метрики в заявке.
   Устроено как на страницах «Военная травма и ПТСР» и «Спортивная психология». Сцену первого экрана рисует scene-dots.js.
   Блока цены на странице пока нет (курса нет в CMS); когда он появится, у него будет свой скрипт, этот его НЕ трогает. */

/* ---------- Дата старта и часы из CMS ----------
   Каталог Public API (/api/public/catalog) отдаёт часы курса и дату ближайшего потока.
   Куда ставить, задают метки data-cms в разметке:
     start-date — крупная цифра старта в первом экране: «12 апреля»;
     hours-num и hours-word — крупная цифра часов в первом экране и подпись под ней: «100», «академических часов»;
     hours — «100 академических часов» (строка программы).
   Заголовок формы («Занятия начнутся …») меняется вместе с датой.
   Дату ставим, только если у потока в CMS она есть и ещё не прошла. Сейчас (18.12.2026) курса в CMS нет,
   поэтому остаётся текст из ТЗ: старт 12 апреля, 100 часов. Если API не ответил, тоже остаётся текст из разметки. */
(() => {
  const API = 'https://modern-psy-asp-prod-8ceb.twc1.net';
  const SLUG = 'sdvg-ras-deti';                 /* ⚠️ условный: поправить, когда курс заведут в CMS */
  const LOG = '[sdvg-ras-deti]';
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
      if (!card) return;                         /* курса ещё нет в каталоге: молча оставляем текст страницы */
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

  const svgs = [...root.querySelectorAll('.neurodev-staff_orbit')];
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
  const marquees = document.querySelectorAll('[data-neurodev-marquee]');
  if (!marquees.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
  });
  marquees.forEach(node => io.observe(node));
})();

/* ---------- «Что вы сможете делать»: рисунки практических материалов проявляются один раз ----------
   Ставим is-armed (рисунки спрятаны, page.css), а когда карточки показались на экране — is-visible.
   Если блок уже на экране при загрузке, при «уменьшить движение» или без IntersectionObserver ничего не прячем. */
(() => {
  const root = document.querySelector('[data-results]');
  const cards = root && root.querySelector('.neurodev-result_cards');
  if (!cards || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (cards.getBoundingClientRect().top < window.innerHeight) return;
  root.classList.add('is-armed');
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    root.classList.add('is-visible');
    observer.disconnect();
  }, { threshold: 0.35 });
  observer.observe(cards);
})();

// За пределами экрана и в скрытой вкладке сохраняем текущий кадр.
(() => {
  if (!('IntersectionObserver' in window)) return;
  const visible = new Set();
  const scenes = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      target.classList.toggle('is-visible', isIntersecting && !document.hidden);
    }
  });
  document.querySelectorAll('.neurodev-pain_scene').forEach(scene => scenes.observe(scene));
  document.addEventListener('visibilitychange', () => {
    visible.forEach(scene => scene.classList.toggle('is-visible', !document.hidden));
  });
})();
