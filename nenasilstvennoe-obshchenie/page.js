/* Тренинг «Ненасильственное общение: метод Маршалла Розенберга в практике психолога».
   Скрипт взят с /act-social-anxiety (та же раскладка блоков) и дополнен переключением цены 13 января 2027 года.
   Что делает: вопросы и ответы, кнопка записи внизу экрана на телефоне, номер посетителя Метрики в заявке,
   стартовая или новая цена по дате, переключатель «Оплатить сразу / Оставить заявку», цена оплаты из блока цены
   и оплата через корзину Тильды.
   Курса пока нет в CMS, поэтому дату старта, время и обе цены скрипт не подставляет: они написаны в разметке.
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

/* ---------- Рисунок «Документы» в блоке «Об Академии»: ушёл с экрана — анимация на паузе ----------
   Ставит класс is-offscreen, стили паузы в page.css, раздел 12. Без IntersectionObserver анимация просто идёт. */
(() => {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(list => list.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting)));
  document.querySelectorAll('[data-nvc-academy-doc]').forEach(svg => {
    if (svg.dataset.docReady) return;
    svg.dataset.docReady = '1';
    svg.classList.add('is-offscreen');
    io.observe(svg);
  });
})();

/* ---------- Кнопка «Записаться» внизу экрана (телефон и узкий планшет, до 767 px) ----------
   Появляется, только когда кнопки первого экрана ушли вверх за край, и прячется,
   как только на экране показалась карточка оплаты и заявки
   (и всё, что ниже неё): две одинаковые кнопки рядом не нужны, а подвал сайта кнопка не закрывает.
   Пока кнопка спрятана, она не получает фокус с клавиатуры и не читается скринридером. */
(() => {
  const dock = document.querySelector('[data-nvc-dock]');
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

/* ---------- Цена по дате: стартовая до 12 января 2027 года, с 13 января новая ----------
   По ТЗ стартовая цена 7 000 ₽ действует до 12 января 2027 года включительно, с 13 января — 10 000 ₽.
   Обе цены и все тексты про них записаны в index.html: стартовые с data-price-phase="start", новые с
   data-price-phase="late" и атрибутом hidden. С 13 января 00:00 по Москве скрипт прячет стартовые
   (строку о повышении и вопрос «Почему цена повышается» тоже) и показывает новые. Время берётся
   с компьютера посетителя. Без скрипта видна стартовая цена.
   В микроразметке Course цена тоже меняется на новую.
   ⚠️ Цену в кассе (корзина и платёжная система Тильды) скрипт не меняет: сумму к оплате он берёт из видимой
      цены (раздел ниже), но переключение в кассе Тильды на 13 января настраивают отдельно (README).
   Этот раздел должен стоять выше раздела «цена в форме оплаты»: тот берёт уже видимую цену.
   Когда курс заведут в CMS, раздел удалить вместе с блоком цены: даты повышения ведёт генератор /pricing. */
(() => {
  const SWITCH_AT = Date.parse('2027-01-13T00:00:00+03:00');   /* 13 января 2027, 00:00 мск */
  if (Date.now() < SWITCH_AT) return;
  document.querySelectorAll('[data-price-phase="start"]').forEach(el => { el.hidden = true; });
  document.querySelectorAll('[data-price-phase="late"]').forEach(el => { el.hidden = false; });
  const late = document.querySelector('[data-price-phase="late"][data-price-value]');
  if (!late) return;
  document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
    try {
      const data = JSON.parse(script.textContent);
      if (data['@type'] !== 'Course') return;
      (data.hasCourseInstance || []).forEach(instance => {
        if (!instance.offers) return;
        instance.offers.price = String(late.dataset.priceValue);
        delete instance.offers.priceValidUntil;
      });
      script.textContent = JSON.stringify(data, null, 2);
    } catch (error) { /* разметку не трогаем, если она не читается */ }
  });
})();

/* ---------- Оплата и заявка: цена в форме оплаты и в корзине ----------
   Цена берётся из видимой цены блока цены: число в data-price-value (раздел 13 в index.html; цен две,
   скрытая с hidden не считается). Скрипт ставит её в кнопку «Оплатить 7 000 ₽» формы оплаты и в скрытую ссылку
   корзины #order:…=7000, чтобы
   в форме и в заказе Тильды была та же сумма, что в блоке цены. С 13 января это 10 000 ₽. Числа в кнопке и ссылке — запасные, без скрипта.
   Когда курс заведут в CMS и блок цены станет блоком генератора /pricing, цену для оплаты брать из API
   (как даты на /couples-therapy), а не со страницы: ⛔ блок цены из CMS скриптами не трогаем. */
(() => {
  const source = document.querySelector('[data-price-value]:not([hidden])');
  const price = Number(source?.dataset.priceValue);
  if (!Number.isFinite(price) || price <= 0) return;
  /* 7000 → «7 000 ₽»: разряды через узкий неразрывный пробел, перед ₽ неразрывный, как в блоке цены */
  const text = `${String(Math.round(price)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')}\u00a0₽`;
  document.querySelectorAll('[data-pay-price]').forEach(el => { el.textContent = text; });
  const link = document.querySelector('[data-pay-order-link]');
  if (link) link.setAttribute('href', (link.getAttribute('href') || '').replace(/=[^=]*$/, `=${Math.round(price)}`));
})();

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
  const SILENT = 'nvc-cart-silent'; /* класс на <html>: прячет окно корзины, пока идёт переход (page.css) */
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
      if (typeof window.jQuery === 'function') window.jQuery(document).off('.nvcPay');
      resolve(result);
    }
    document.addEventListener('tildaform:aftersuccess', onSuccess);
    document.addEventListener('tildaform:aftererror', onError);
    if (typeof window.jQuery === 'function') {
      window.jQuery(document).on('tildaform:aftersuccess.nvcPay', onSuccess);
      window.jQuery(document).on('tildaform:aftererror.nvcPay', onError);
    }
  });

  /* UTM-метки: из адреса страницы, а если человек ушёл и вернулся — из памяти вкладки */
  const collectUtm = () => {
    const key = 'nvc-pay-utm';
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

    setBusy(true);
    setStatus();
    document.documentElement.classList.add(SILENT);

    try {
      /* В корзине — один этот курс */
      const productName = (orderLink.getAttribute('href') || '').replace(/^#order:/, '').split('=')[0].trim();
      const live = () => (window.tcart.products || []).filter(product => product && product.deleted !== 'yes');
      const ours = live().find(product => product.name === productName);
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
