/* Практическая группа «Преодоление социальной тревожности: протокол ACT»:
   вопросы и ответы, кнопка записи внизу экрана на телефоне, номер посетителя Метрики в заявке.
   Курса пока нет в CMS, поэтому дату старта, время и цену скрипт не подставляет: они написаны в разметке.
   Когда курс заведут, сюда добавляется загрузка даты и часов как на /couples-therapy, а блок цены
   заменяется блоком генератора /pricing. */

/* ---------- Вопросы и ответы: открыт один вопрос за раз (как на /couples-therapy) ----------
   Программа встреч (раздел 7) так не устроена: там можно открыть несколько встреч сразу. */
(() => {
  document.querySelectorAll('[data-faq]').forEach(list => {
    if (list.dataset.faqReady) return;
    list.dataset.faqReady = '1';
    const items = [...list.querySelectorAll('[data-faq-item]')];
    items.forEach(item => item.addEventListener('toggle', () => {
      if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
    }));
  });
})();

/* ---------- Кнопка «Записаться» внизу экрана (телефон и узкий планшет, до 767 px) ----------
   На исходной странице кнопка оплаты висела внизу всегда. Здесь она появляется, только когда кнопки
   первого экрана ушли вверх за край, и прячется, как только на экране показалась форма заявки
   (и всё, что ниже неё): две одинаковые кнопки рядом не нужны, а подвал сайта кнопка не закрывает.
   Пока кнопка спрятана, она не получает фокус с клавиатуры и не читается скринридером. */
(() => {
  const dock = document.querySelector('[data-anxiety-dock]');
  const heroButtons = document.querySelector('[data-hero-buttons]');
  const signup = document.getElementById('signup');
  if (!dock || !heroButtons || !signup || dock.dataset.dockReady || !('IntersectionObserver' in window)) return;
  dock.dataset.dockReady = '1';

  const phone = window.matchMedia('(max-width: 47.9375rem)');
  const link = dock.querySelector('a');
  let heroPassed = false;      /* кнопки первого экрана выше края окна */
  let signupReached = false;   /* форма на экране или уже выше */

  const update = () => {
    const show = phone.matches && heroPassed && !signupReached;
    dock.classList.toggle('is-visible', show);
    dock.setAttribute('aria-hidden', show ? 'false' : 'true');
    if (link) link.tabIndex = show ? 0 : -1;
  };

  new IntersectionObserver(([entry]) => {
    heroPassed = !entry.isIntersecting && entry.boundingClientRect.top < 0;
    update();
  }).observe(heroButtons);

  new IntersectionObserver(([entry]) => {
    signupReached = entry.isIntersecting || entry.boundingClientRect.top < 0;
    update();
  }).observe(signup);

  phone.addEventListener('change', update);
  update();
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
