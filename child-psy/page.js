/* Лендинг «Детская психология»: два старта и время занятий из CMS, переключатель групп, вопросы и ответы,
   номер посетителя Метрики в заявке. */
(() => {
  /* ---------- Два старта из CMS (правки «старт с нуля», 02.12.2026) ----------
     У курса в CMS (/api/public/course/child-psy) два потока:
     • «с нуля» — поток, в названии которого есть слова «с нуля» (сейчас 9 декабря);
     • «для психологов» — любой другой открытый поток (сейчас 25 марта).
     Открытый поток — со статусом «Идет набор», «Последний шанс» или «Старт в любое время». Так же решает
     блок цены, поэтому первый экран и цена всегда показывают одни и те же старты.

     Куда ставить, задают метки data-cms в разметке:
       start-zero — дата старта с нуля («9 декабря», плитка в первом экране);
       start-date — дата старта для психологов («25 марта», плитка в первом экране);
       enrollment-start — заголовок формы: «Ближайшие старты: 9 декабря с нуля, 25 марта для психологов»,
                          а если старта с нуля нет — «Занятия начнутся 25 марта»;
       schedule — время занятий потока для психологов («По четвергам, 12:00–15:00»).

     Всё, что относится только к старту с нуля, помечено в разметке data-stream="zero": плитка в первом экране,
     часы в фактах, карточка в блоке «Даже без опыта», базовый блок в программе, два вопроса в FAQ.
     Если CMS ответила, а открытого потока «с нуля» в ней нет (ещё не завели или набор закрыли), эти куски
     прячутся. Если CMS не ответила, остаётся текст из разметки целиком.
     Подзаголовок первого экрана («Новая профессия с нуля или…») не прячется: после набора его правят руками. */
  const API = 'https://modern-psy-asp-prod-8ceb.twc1.net';
  const SLUG = 'child-psy';
  const OPEN = ['Идет набор', 'Идёт набор', 'Последний шанс', 'Старт в любое время'];
  const isZero = stream => /с\s+нуля/i.test(stream.label || '');
  const getJson = path => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    return fetch(API + path, { headers: { Accept: 'application/json' }, signal: controller.signal, cache: 'no-store' })
      .then(response => { if (!response.ok) throw new Error('HTTP ' + response.status); return response.json(); })
      .finally(() => clearTimeout(timer));
  };
  const put = (key, text) => document.querySelectorAll(`[data-cms="${key}"]`).forEach(node => { node.textContent = text; node.dataset.cmsState = 'ready'; });
  // «2026-12-09» → «9 декабря» (с неразрывным пробелом)
  const dayMonth = iso => {
    const date = new Date((iso || '') + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime())) return null;
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date).replace(' ', ' ');
  };

  if (document.querySelector('[data-cms], [data-stream]')) {
    getJson('/api/public/course/' + SLUG)
      .then(course => {
        const streams = (course.streams || []).filter(s => s.startDate)
          .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
        const open = streams.filter(s => OPEN.includes(s.status));
        const zero = open.find(isZero) || null;
        const near = course.nearestStream && !isZero(course.nearestStream) ? course.nearestStream : null;
        const psy = open.find(s => !isZero(s)) || near;

        const zeroStart = zero && dayMonth(zero.startDate);
        const psyStart = psy && dayMonth(psy.startDate);
        if (zeroStart) put('start-zero', zeroStart);
        if (psyStart) put('start-date', psyStart);
        if (zeroStart && psyStart) put('enrollment-start', `Ближайшие старты: ${zeroStart} с нуля, ${psyStart} для психологов`);
        else if (psyStart) put('enrollment-start', 'Занятия начнутся ' + psyStart);

        // нет открытого потока «с нуля» — прячем всё, что про него
        document.querySelectorAll('[data-stream="zero"]').forEach(node => { node.hidden = !zero; });

        /* «По четвергам 12:00–15:00» из CMS → «По четвергам, 12:00–15:00»: запятая перед временем, как в макете */
        const schedule = ((psy && psy.schedule) || '').trim().replace(/\s+(\d{1,2}:\d{2})/, ', $1');
        if (schedule) put('schedule', schedule);
      })
      .catch(error => console.warn('[child-psy] потоки из CMS не загружены, остался текст страницы', error));
  }

  /* Плитки стартов ведут на свою карточку в блоке цены (#price-zero, #price-psy). Пока в CMS один поток,
     карточка в блоке цены одна и якорей у неё нет — тогда ведём к началу блока цены. */
  document.querySelectorAll('[data-start-link]').forEach(link => link.addEventListener('click', event => {
    const id = (link.getAttribute('href') || '').slice(1);
    if (!id || document.getElementById(id)) return;
    const price = document.getElementById('price');
    if (!price) return;
    event.preventDefault();
    price.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }));
})();

/* ---------- Блок «Много практики»: переключатель «Малая группа / Большая группа» ----------
   Меняет схему в сцене плитки (атрибут data-mode у сцены, вид задаёт page.css). Без скрипта переключатель
   скрыт и видна малая группа. Сцена — иллюстрация, для скринридера она скрыта; текст плитки не меняется. */
(() => {
  document.querySelectorAll('[data-practice-switch]').forEach(switcher => {
    const tile = switcher.closest('.child-psy-practice_tile');
    const stage = tile && tile.querySelector('[data-practice-stage]');
    if (!stage) return;
    const buttons = switcher.querySelectorAll('button[data-mode]');
    buttons.forEach(button => button.addEventListener('click', () => {
      stage.dataset.mode = button.dataset.mode;
      buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    }));
    switcher.hidden = false;
  });
})();

/* ---------- Вопросы и ответы: открыт один вопрос за раз (как на /neurodivergence) ---------- */
(() => {
  document.querySelectorAll('[data-faq]').forEach(list => {
    const items = [...list.querySelectorAll('[data-faq-item]')];
    items.forEach(item => item.addEventListener('toggle', () => {
      if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
    }));
  });
})();

/* ---------- Номер посетителя Метрики в заявке (как на /neurodivergence) ----------
   Общая форма заявки (request-form.js) передаёт в нативную форму Тильды child-psy имя, телефон, мессенджер,
   form_source и устройство. Добавляем в форму Тильды скрытое поле ym_client_id и кладём в него номер из куки
   _ym_uid; общий скрипт сайта в head тоже заполняет это поле перед отправкой. На превью формы Тильды нет. */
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
