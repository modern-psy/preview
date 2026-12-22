/* Практическая группа «Поведенческая активация: шаг за шагом»:
   вопросы и ответы, рисунок «Документы» и дорожка из десяти встреч, кнопка записи внизу экрана на телефоне,
   номер посетителя Метрики в заявке, переключатель «Оплатить сразу / Оставить заявку», цена оплаты из блока цены и оплата через корзину Тильды.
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

/* ---------- Схема в «О программе» и рисунок «Документы» в «Об Академии»: ушли с экрана — анимация на паузе ----------
   Ставит класс is-offscreen, стили паузы в page.css, разделы 3 и 12. Без IntersectionObserver анимация просто идёт. */
(() => {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(list => list.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting)));
  document.querySelectorAll('[data-activation-academy-doc], [data-activation-about-chart]').forEach(svg => {
    if (svg.dataset.docReady) return;
    svg.dataset.docReady = '1';
    svg.classList.add('is-offscreen');
    io.observe(svg);
  });
})();

/* ---------- Дорожка из десяти встреч на тёмной плашке: кружки загораются по порядку ----------
   Каждые STEP мс загорается следующий кружок (класс is-lit, вид — page.css, раздел 6). Когда горят все
   десять, держим HOLD мс, гасим все вместе, ждём PAUSE мс и начинаем снова.
   Дорожка ушла с экрана — пауза. «Уменьшить движение» в настройках устройства — все кружки горят сразу.
   ✏️ Можно править: STEP, HOLD и PAUSE (в миллисекундах). */
(() => {
  const STEP = 450;
  const HOLD = 1800;
  const PAUSE = 700;
  const track = document.querySelector('[data-activation-track]');
  if (!track || track.dataset.trackReady) return;
  track.dataset.trackReady = '1';

  const items = [...track.children];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lit = 0;          /* сколько кружков горит */
  let timer = 0;
  let visible = false;

  const paint = () => items.forEach((item, i) => item.classList.toggle('is-lit', i < lit));
  const tick = () => {
    lit = lit < items.length ? lit + 1 : 0;
    paint();
    timer = setTimeout(tick, lit === items.length ? HOLD : lit === 0 ? PAUSE : STEP);
  };
  const stop = () => { clearTimeout(timer); timer = 0; };
  const start = () => {
    if (timer || !visible) return;
    if (reduce.matches) { lit = items.length; paint(); return; }
    timer = setTimeout(tick, STEP);
  };

  reduce.addEventListener('change', () => { stop(); lit = 0; paint(); start(); });
  if (!('IntersectionObserver' in window)) { visible = true; start(); return; }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start(); else stop();
  }).observe(track);
})();

/* ---------- Кнопка «Записаться» внизу экрана (телефон и узкий планшет, до 767 px) ----------
   На исходной странице кнопка оплаты висела внизу всегда. Здесь она появляется, только когда кнопки
   первого экрана ушли вверх за край, и прячется, как только на экране показалась форма заявки
   (и всё, что ниже неё): две одинаковые кнопки рядом не нужны, а подвал сайта кнопка не закрывает.
   Пока кнопка спрятана, она не получает фокус с клавиатуры и не читается скринридером. */
(() => {
  const dock = document.querySelector('[data-activation-dock]');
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

/* Даты, расписание и описание приходят из курса. Для оплаты используем ту же модель цен, что и генератор. */
async function refreshActivationCourse() {
  const response = await fetch('https://modern-psy-asp-prod-8ceb.twc1.net/api/public/course/behavioral-activation', {
    cache: 'no-store', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('CMS временно недоступна');
  const course = await response.json();
  const model = window.PriceAuto.model(course);
  const open = model.streams[0];
  const stream = course.streams.find(item => open && item.startDate === open.startDate) || course.nearestStream;
  const put = (key, value) => {
    if (value) document.querySelectorAll('[data-cms="' + key + '"]').forEach(node => { node.textContent = value; });
  };
  put('description', course.description);
  if (stream?.startDate) {
    const date = new Date(stream.startDate + 'T12:00:00Z');
    const short = date.toLocaleDateString('ru-RU', {day: 'numeric', month: 'long', timeZone: 'UTC'});
    put('start-date', short);
    put('enrollment-start', 'Старт ' + short + ' ' + date.getUTCFullYear());
  }
  put('schedule', stream?.schedule);
  const price = model.streams.length === 1 && open.items.length === 1 ? open.items[0].price.sale : null;
  const link = document.querySelector('[data-pay-order-link]');
  const button = document.querySelector('[data-pay-submit]');
  if (!Number.isFinite(price) || price <= 0) {
    link.removeAttribute('href');
    button.disabled = true;
    document.getElementById('signup-tab-ask')?.click();
    document.querySelector('[data-pay-caption]').textContent = 'Чтобы уточнить условия участия, оставьте заявку менеджеру.';
    return null;
  }
  link.setAttribute('href', '#order:' + link.dataset.productName + '=' + price);
  document.querySelector('[data-pay-caption]').textContent = 'Участие во всей программе стоит ' + price.toLocaleString('ru-RU') + ' ₽. Заполните поля, и откроется страница оплаты.';
  button.disabled = false;
  return price;
}
refreshActivationCourse().catch(() => {
  document.querySelector('[data-pay-caption]').textContent = 'Не удалось загрузить цену. Обновите страницу или оставьте заявку менеджеру.';
  document.getElementById('signup-tab-ask')?.click();
});

/* ---------- Оплата и заявка: переключатель «Оплатить сразу / Оставить заявку» ----------
   Табы v1 (academy-base/v1.css, раздел «Табы»), перекрашенные под тёмную карточку (page.css, раздел 14).
   Видна форма выбранного таба, вторая спрятана.
   Клавиатура как у обычных табов: стрелки влево и вправо, Home и End. */
(() => {
  const list = document.querySelector('[data-signup-tabs]');
  if (!list || list.dataset.tabsReady) return;
  list.dataset.tabsReady = '1';

  const tabs = [...list.querySelectorAll('[data-signup-tab]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  const select = (index, moveFocus) => {
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (panels[i]) panels[i].hidden = !active;
    });
    if (moveFocus) tabs[index].focus();
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i, false));
    tab.addEventListener('keydown', event => {
      const last = tabs.length - 1;
      const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next, true);
    });
  });
})();

/* ---------- Оплата онлайн через корзину Тильды ----------
   Как на /student-conference (оплата билета с записями). Своей отправки у формы нет. По кнопке скрипт:
     1) проверяет имя, почту и телефон;
     2) кладёт курс в корзину Тильды: «нажимает» скрытую ссылку #order:… (раздел 14 в index.html);
     3) заполняет форму корзины именем, почтой, телефоном, способом оплаты и служебными полями
        («Долями» на этой странице не предлагаем, по умолчанию карта: HIDDEN_METHODS ниже);
     4) отправляет её, и Тильда открывает страницу оплаты. Окно корзины при этом не показывается.
   Если в корзине уже лежат другие товары или через 8 секунд перехода нет, окно корзины показывается
   как есть: человек увидит заказ и подсказку Тильды и закончит оплату там.
   Заявку в amoCRM отправляет сама корзина (вебхук в настройках Тильды), здесь для этого ничего нет.
   На превью корзины нет: форма только проверяет поля и пишет, что на сайте откроется оплата. */
(() => {
  const form = document.querySelector('[data-pay-form]');
  if (!(form instanceof HTMLFormElement) || form.dataset.payReady) return;
  form.dataset.payReady = '1';

  const IS_SITE = /(^|\.)modern-psy\.ru$/.test(window.location.hostname);
  const WAIT_MS = 8000;              /* сколько ждём перехода на оплату, прежде чем показать окно корзины */
  const SILENT = 'activation-cart-silent'; /* класс на <html>: прячет окно корзины, пока идёт переход (page.css) */
  const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  /* 🟢 Способы оплаты из корзины, которые на этой странице не предлагаем (часть кода способа в Тильде).
     «Долями» в Тильде — custom.dolyame-tilda. Без него остаётся одна карта: выбора над кнопкой нет,
     карта отмечена по умолчанию. Вернуть «Долями» — оставить список пустым [] и удалить правило
     «Долями не показываем» в page.css. */
  const HIDDEN_METHODS = ['dolyame'];

  /* 🟢 Тексты под полями и над кнопкой: менять можно */
  const TEXT = {
    name: 'Напишите, как к вам обращаться',
    email: 'Проверьте почту, например anna@mail.ru',
    emailLatin: 'Почту пишем латиницей: переключите раскладку',
    emailSymbols: 'В почте не бывает пробелов и второй «@»',
    phone: 'Проверьте номер телефона',
    preview: 'Это превью: на сайте отсюда откроется страница оплаты.',
    noCart: 'Не получилось перейти к оплате. Обновите страницу или оставьте заявку менеджеру.',
    others: 'В корзине есть другие покупки. Проверьте заказ в окне корзины.',
    stuck: 'Проверьте данные в окне корзины и нажмите кнопку оплаты там.',
  };

  const orderLink = document.querySelector('[data-pay-order-link]');
  const status = form.querySelector('[data-pay-status]');
  const submit = form.querySelector('[data-pay-submit]');
  const methods = form.querySelector('[data-pay-methods]');
  const methodsOptions = form.querySelector('[data-pay-methods-options]');
  const inputs = {
    name: form.elements.namedItem('name'),
    email: form.elements.namedItem('email'),
    phone: form.elements.namedItem('phone'),
  };
  let busy = false;

  /* ----- Телефон: маска при вводе, в корзину уходит +79001234567 ----- */
  const normalizePhone = value => {
    const raw = String(value || '').trim();
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    if (raw.startsWith('+')) return `+${digits}`;
    if (digits.length === 11 && digits.startsWith('8')) return `+7${digits.slice(1)}`;
    if (digits.length === 10) return `+7${digits}`;
    return `+${digits}`;
  };
  const isPhoneValid = phone => {
    const digits = phone.replace(/\D/g, '');
    return digits.startsWith('7') ? digits.length === 11 : digits.length >= 10 && digits.length <= 15;
  };
  /* Россия и Казахстан: +7 (900) 000-00-00, 8 или 9 в начале сами становятся +7. Другие страны: «+» и до 15 цифр. */
  const formatPhone = raw => {
    const value = String(raw || '');
    const plus = value.trim().startsWith('+');
    let digits = value.replace(/\D/g, '');
    if (!digits) return plus ? '+' : '';
    if (!plus && digits[0] === '8') digits = `7${digits.slice(1)}`;
    else if (!plus && digits[0] === '9') digits = `7${digits}`;
    if (digits[0] !== '7') return `+${digits.slice(0, 15)}`;
    const d = digits.slice(1, 11);
    let out = '+7';
    if (d.length) out += ` (${d.slice(0, 3)}`;
    if (d.length >= 3) out += ')';
    if (d.length > 3) out += ` ${d.slice(3, 6)}`;
    if (d.length > 6) out += `-${d.slice(6, 8)}`;
    if (d.length > 8) out += `-${d.slice(8, 10)}`;
    return out;
  };
  /* Курсор после маски: столько же цифр слева, сколько было до неё */
  const caretAfterDigits = (text, count) => {
    if (count <= 0) return text.startsWith('+') ? 1 : 0;
    let seen = 0;
    for (let i = 0; i < text.length; i += 1) {
      if (/\d/.test(text[i])) seen += 1;
      if (seen === count) return i + 1;
    }
    return text.length;
  };
  const applyMask = (input, digitsBeforeCaret) => {
    const formatted = formatPhone(input.value);
    if (formatted === input.value) return;
    input.value = formatted;
    const pos = digitsBeforeCaret === null ? formatted.length : caretAfterDigits(formatted, digitsBeforeCaret);
    try { input.setSelectionRange(pos, pos); } catch (error) { /* поле не в фокусе */ }
  };
  inputs.phone.addEventListener('input', () => {
    const caret = inputs.phone.selectionStart ?? inputs.phone.value.length;
    const atEnd = caret >= inputs.phone.value.length;
    applyMask(inputs.phone, atEnd ? null : inputs.phone.value.slice(0, caret).replace(/\D/g, '').length);
  });
  /* Backspace сразу за скобкой, пробелом или дефисом стирает цифру перед ними */
  inputs.phone.addEventListener('keydown', event => {
    const input = inputs.phone;
    if (event.key !== 'Backspace' || input.selectionStart !== input.selectionEnd) return;
    const before = input.value.slice(0, input.selectionStart ?? 0);
    if (!before || /\d$/.test(before)) return;
    const lastDigit = before.search(/\d(?=\D*$)/);
    if (lastDigit < 0) return;
    event.preventDefault();
    const digitsLeft = before.slice(0, lastDigit).replace(/\D/g, '').length;
    input.value = input.value.slice(0, lastDigit) + input.value.slice(lastDigit + 1);
    applyMask(input, digitsLeft);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* ----- Проверка полей ----- */
  const setStatus = (message = '', state = 'idle') => {
    status.textContent = message;
    status.dataset.state = state;
  };
  const setError = (input, message = '') => {
    const field = input.closest('[data-pay-field]');
    const error = field?.querySelector('[data-pay-error]');
    input.setAttribute('aria-invalid', String(Boolean(message)));
    if (field) field.dataset.state = message ? 'invalid' : 'idle';
    if (error) error.textContent = message;
  };
  const checks = {
    name: () => (inputs.name.value.trim().length >= 2 ? '' : TEXT.name),
    email: () => (EMAIL.test(inputs.email.value.trim()) ? '' : TEXT.email),
    phone: () => (isPhoneValid(normalizePhone(inputs.phone.value)) ? '' : TEXT.phone),
  };
  const validate = key => {
    const message = checks[key]();
    setError(inputs[key], message);
    return !message;
  };
  Object.entries(inputs).forEach(([key, input]) => {
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') validate(key);
      if (status.dataset.state !== 'idle') setStatus();
    });
    input.addEventListener('blur', () => { if (input.value.trim()) validate(key); });
  });
  /* Почта: только латиница, цифры и . _ % + - @, без пробелов и с одной «@». Лишнее не печатается, под полем пояснение */
  inputs.email.addEventListener('input', () => {
    const before = inputs.email.value;
    let clean = before.replace(/[^A-Za-z0-9._%+\-@]/g, '');
    const at = clean.indexOf('@');
    if (at >= 0) clean = clean.slice(0, at + 1) + clean.slice(at + 1).replace(/@/g, '');
    if (clean === before) return;
    inputs.email.value = clean;
    setError(inputs.email, /[^\x00-\x7F]/.test(before) ? TEXT.emailLatin : TEXT.emailSymbols);
  });

  /* ----- Корзина Тильды ----- */
  const findCartForm = () =>
    document.querySelector('form.t-form[data-formcart="y"]') || document.querySelector('.t706 form');

  /* Способы оплаты — из корзины, кроме скрытых (HIDDEN_METHODS). Первый из оставшихся — способ по умолчанию */
  const isHiddenMethod = radio => HIDDEN_METHODS.some(code => radio.value.includes(code));
  const allowedRadios = cartForm =>
    [...cartForm.querySelectorAll('input[name="paymentsystem"]')].filter(radio => !isHiddenMethod(radio));
  /* Отмечаем способ в корзине: выбранный в нашей форме, а если его нет или он скрыт — первый разрешённый */
  const checkCartMethod = (cartForm, value) => {
    const allowed = allowedRadios(cartForm);
    const radio = allowed.find(item => item.value === value) || allowed[0];
    if (!radio || radio.checked) return;
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
  };

  /* Выбор над кнопкой показываем, только если разрешённых способов два и больше */
  const syncMethods = cartForm => {
    const current = cartForm.querySelector('input[name="paymentsystem"]:checked');
    if (current && isHiddenMethod(current)) checkCartMethod(cartForm, '');
    const radios = allowedRadios(cartForm);
    if (radios.length < 2) { methods.hidden = true; return; }
    methodsOptions.textContent = '';
    radios.forEach((radio, i) => {
      const input = document.createElement('input');
      input.className = 'request-form_choice-input';
      input.type = 'radio';
      input.name = 'paymentsystem';
      input.value = radio.value;
      input.id = `pay-method-${i}`;
      input.checked = radio.checked || (i === 0 && !radios.some(r => r.checked));
      const label = document.createElement('label');
      label.className = 'request-form_choice-option';
      label.htmlFor = input.id;
      label.textContent = radio.closest('label')?.textContent.trim() || radio.value;
      methodsOptions.append(input, label);
    });
    methods.hidden = false;
  };
  /* Корзина появляется на странице чуть позже остального: ждём её до 15 секунд */
  const syncWhenReady = () => {
    const cartForm = findCartForm();
    if (cartForm) syncMethods(cartForm);
    return Boolean(cartForm);
  };
  if (!syncWhenReady()) {
    const observer = new MutationObserver(() => { if (syncWhenReady()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    window.setTimeout(() => observer.disconnect(), 15000);
  }

  /* Кладём значение в поле формы корзины. Если поля с таким именем нет, добавляем скрытое: Тильда отправит и его. */
  const setCartField = (cartForm, name, value) => {
    let input = cartForm.querySelector(`input[name="${name}"]`);
    if (!(input instanceof HTMLInputElement)) {
      input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      cartForm.append(input);
    }
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  /* Телефон с маской Тильды заполняем через саму маску, иначе при отправке она пересчитает номер из пустого поля */
  const setCartPhone = (cartForm, phone) => {
    const group = cartForm.querySelector('.t-input-group_ph');
    if (group && typeof window.t_form_phonemask__setValue === 'function') {
      try {
        window.t_form_phonemask__setValue(group, phone, undefined, { noFocus: true });
        if (cartForm.querySelector('input[name="Phone"]')?.value) return;
      } catch (error) {
        console.warn('[оплата] Маска телефона Тильды не приняла номер.', error);
      }
    }
    setCartField(cartForm, 'Phone', phone);
  };

  /* Ответ Тильды приходит событием: success, error или ничего (тогда timeout) */
  const waitForTilda = cartForm => new Promise(resolve => {
    let done = false;
    const ours = (event, passed) => {
      const f = passed instanceof HTMLFormElement ? passed : event?.detail?.form || event?.target;
      return !(f instanceof HTMLFormElement) || f === cartForm;
    };
    const onSuccess = (event, passed) => { if (ours(event, passed)) finish('success'); };
    const onError = (event, passed) => { if (ours(event, passed)) finish('error'); };
    const timer = window.setTimeout(() => finish('timeout'), WAIT_MS);
    function finish(result) {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      document.removeEventListener('tildaform:aftersuccess', onSuccess);
      document.removeEventListener('tildaform:aftererror', onError);
      if (typeof window.jQuery === 'function') window.jQuery(document).off('.activationPay');
      resolve(result);
    }
    document.addEventListener('tildaform:aftersuccess', onSuccess);
    document.addEventListener('tildaform:aftererror', onError);
    if (typeof window.jQuery === 'function') {
      window.jQuery(document).on('tildaform:aftersuccess.activationPay', onSuccess);
      window.jQuery(document).on('tildaform:aftererror.activationPay', onError);
    }
  });

  /* UTM-метки: из адреса страницы, а если человек ушёл и вернулся — из памяти вкладки */
  const collectUtm = () => {
    const key = 'activation-pay-utm';
    let saved = {};
    try { saved = JSON.parse(window.sessionStorage.getItem(key) || '{}') || {}; } catch (error) { saved = {}; }
    const params = new URLSearchParams(window.location.search);
    const fresh = {};
    UTM.forEach(name => { const value = (params.get(name) || '').trim(); if (value) fresh[name] = value; });
    const result = { ...saved, ...fresh };
    if (Object.keys(fresh).length) {
      try { window.sessionStorage.setItem(key, JSON.stringify(result)); } catch (error) { /* приватный режим */ }
    }
    return result;
  };
  collectUtm();

  const setBusy = value => {
    busy = value;
    submit.disabled = value;
    submit.setAttribute('aria-busy', String(value));
  };
  const showCart = () => {
    document.documentElement.classList.remove(SILENT);
    if (typeof window.tcart__openCart === 'function') window.tcart__openCart();
  };
  const pause = ms => new Promise(resolve => window.setTimeout(resolve, ms));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;

    const invalid = Object.keys(checks).filter(key => !validate(key));
    if (invalid.length) { inputs[invalid[0]].focus(); return; }

    const values = {
      name: inputs.name.value.trim(),
      email: inputs.email.value.trim(),
      phone: normalizePhone(inputs.phone.value),
      method: form.querySelector('input[name="paymentsystem"]:checked')?.value || '',
    };

    const cartForm = findCartForm();
    if (!(cartForm instanceof HTMLFormElement) || !(orderLink instanceof HTMLElement) || !window.tcart) {
      if (!IS_SITE) {
        console.info('[оплата] Корзины Тильды на странице нет. Это превью: на сайте здесь откроется оплата.', values);
        setStatus(TEXT.preview, 'info');
        return;
      }
      console.error('[оплата] На странице нет блока «Корзина»: оплатить онлайн нельзя.');
      setStatus(TEXT.noCart, 'error');
      return;
    }

    const quoted = orderLink.getAttribute('href');
    setBusy(true);
    try {
      const price = await refreshActivationCourse();
      if (!price || quoted !== orderLink.getAttribute('href')) {
        setBusy(false);
        if (!price) form.querySelector('[data-pay-submit]').disabled = true;
        setStatus('Условия участия изменились. Проверьте стоимость перед оплатой.', 'info');
        return;
      }
    } catch {
      setBusy(false);
      setStatus('Не удалось проверить цену. Попробуйте ещё раз.', 'error');
      return;
    }
    setStatus();
    document.documentElement.classList.add(SILENT);

    try {
      /* В корзине — один этот курс */
      const productName = (orderLink.getAttribute('href') || '').replace(/^#order:/, '').split('=')[0].trim();
      const live = () => (window.tcart.products || []).filter(product => product && product.deleted !== 'yes');
      const ours = live().find(product => product.name === productName);
      if (ours && Number(ours.price) !== Number(quoted.split('=').pop())) {
        setBusy(false);
        setStatus('В корзине курс по прежней цене. Удалите его и повторите оплату.', 'info');
        showCart();
        return;
      }
      if (!ours) orderLink.click();
      else ours.quantity = 1;
      if (typeof window.tcart__unlockScroll === 'function') window.tcart__unlockScroll();
      document.body.classList.remove('t706__body_cartwinshowed');

      /* Тильда дорисовывает корзину не сразу */
      await pause(300);

      setCartField(cartForm, 'Name', values.name);
      setCartField(cartForm, 'Email', values.email);
      setCartPhone(cartForm, values.phone);
      checkCartMethod(cartForm, values.method);

      /* Служебное для отдела продаж: откуда заявка, номер посетителя Метрики, UTM-метки */
      setCartField(cartForm, 'form_source', form.dataset.source || '');
      const clientId = (document.cookie.match(/(?:^|;\s*)_ym_uid=([^;]+)/) || [])[1] || '';
      if (clientId) setCartField(cartForm, 'ym_client_id', clientId);
      Object.entries(collectUtm()).forEach(([name, value]) => setCartField(cartForm, name, value));

      /* Лежат другие покупки — не платим за них молча: показываем заказ целиком, поля уже заполнены */
      if (live().some(product => product.name !== productName)) {
        setBusy(false);
        showCart();
        setStatus(TEXT.others, 'error');
        return;
      }

      const answer = waitForTilda(cartForm);
      const cartSubmit = cartForm.querySelector('.t-form__submit button, button[type="submit"]');
      if (cartSubmit instanceof HTMLButtonElement) cartSubmit.click();
      else cartForm.requestSubmit();

      const result = await answer;
      /* success — Тильда уже открывает страницу оплаты, ничего не трогаем */
      if (result === 'success') return;
      console.warn(`[оплата] Тильда не открыла оплату (${result === 'error' ? 'ошибка в форме корзины' : 'нет ответа'}), показываем окно корзины.`);
    } catch (error) {
      console.error('[оплата] Не получилось подготовить оплату.', error);
    }

    setBusy(false);
    showCart();
    setStatus(TEXT.stuck, 'error');
  });
})();
