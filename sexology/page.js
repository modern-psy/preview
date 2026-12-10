/* Лендинг «Сексология»: поведение блоков. Каждый блок — отдельный кусок, они друг от друга не зависят.
   Части взяты с /teoriya-privyazannosti (боль, «Как устроено обучение», вопросы, Метрика, бегущая строка)
   и /sportivnaya-psihologiya (вкладки преподавателей, блик гранта). Новое — «Когда клиенту нужен сексолог»,
   «Чему вы научитесь» и переключатель программы.
   Общее правило: всё, что крутится бесконечно, стоит на паузе, пока блок не на экране (правила Safari),
   и не двигается при «уменьшить движение». */

const sexoReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Пауза и запуск SVG-анимаций (animateMotion) внутри набора svg */
const sexoSmil = svgs => run => svgs.forEach(svg => {
  if (typeof svg.pauseAnimations !== 'function') return;
  if (run) svg.unpauseAnimations(); else svg.pauseAnimations();
});

/* Следит, на экране ли блок: ставит класс is-offscreen и вызывает onChange(виден ли) */
const sexoWatch = (root, onChange, threshold = 0.15) => {
  if (!('IntersectionObserver' in window)) { onChange(true); return; }
  root.classList.add('is-offscreen');
  onChange(false);
  new IntersectionObserver(entries => {
    const on = entries[0].isIntersecting;
    root.classList.toggle('is-offscreen', !on);
    onChange(on);
  }, {threshold}).observe(root);
};

/* ---------- Боль: рисунки-метафоры в карточках ----------
   CSS-анимации стоят, пока блок за экраном (класс is-offscreen). При «уменьшить движение» их отключает page.css. */
(() => {
  const root = document.querySelector('[data-pain]');
  if (!root || sexoReduced) return;
  sexoWatch(root, () => {}, 0.1);
})();

/* ---------- Когда клиенту нужен сексолог: вкладки ----------
   Нажатие на вкладку показывает карточку запроса, стрелки переключают вкладки с клавиатуры.
   Автолистание: полоска во вкладке заполняется за 7 секунд (CSS), когда она дошла до конца — следующая вкладка.
   Пауза — наведение мышью, фокус внутри блока, блок за экраном. После нажатия на вкладку автолистание выключается.
   На телефоне вкладки лентой: выбранная прокручивается в видимую часть ленты (только лента, страница не двигается). */
(() => {
  const root = document.querySelector('[data-when]');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[data-when-tab]')];
  const panels = [...root.querySelectorAll('[data-when-panel]')];
  if (!tabs.length || tabs.length !== panels.length) return;
  const list = root.querySelector('[role="tablist"]');
  let current = 0;

  const keepInView = tab => {
    if (list.scrollWidth <= list.clientWidth + 1) return;
    const left = tab.offsetLeft - list.offsetLeft - parseFloat(getComputedStyle(list).paddingLeft || 0);
    list.scrollTo({left: Math.max(0, left), behavior: sexoReduced ? 'auto' : 'smooth'});
  };
  const show = (index, focus) => {
    current = index;
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panels[i].classList.toggle('is-active', on);
    });
    keepInView(tabs[index]);
    if (focus) tabs[index].focus();
  };
  const stopAuto = () => root.classList.remove('is-auto');

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => { stopAuto(); show(i, false); });
    tab.addEventListener('keydown', event => {
      const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
      if (!step) return;
      event.preventDefault();
      stopAuto();
      show((i + step + tabs.length) % tabs.length, true);
    });
    // Полоска выбранной вкладки дошла до конца — следующий запрос
    tab.querySelector('.sexo-when_progress')?.addEventListener('animationend', () => {
      if (root.classList.contains('is-auto') && i === current) show((i + 1) % tabs.length, false);
    });
  });

  root.classList.add('is-ready');
  show(0, false);

  // Пауза автолистания: мышь над блоком, фокус внутри, касание ленты пальцем
  const pause = on => root.classList.toggle('is-paused', on);
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    root.addEventListener('mouseenter', () => pause(true));
    root.addEventListener('mouseleave', () => pause(root.contains(document.activeElement)));
  }
  root.addEventListener('focusin', () => pause(true));
  root.addEventListener('focusout', () => setTimeout(() => pause(root.matches(':hover') || root.contains(document.activeElement)), 0));
  list.addEventListener('touchstart', stopAuto, {passive: true});

  const setSmil = sexoSmil([...root.querySelectorAll('.sexo-when_svg')]);
  if (sexoReduced) { setSmil(false); return; }
  root.classList.add('is-auto');
  sexoWatch(root, setSmil, 0.3);
})();

/* ---------- Чему вы научитесь: карточки появляются по очереди ----------
   Класс is-ready прячет карточки, is-visible показывает их, когда плашка попала на экран (один раз). */
(() => {
  const root = document.querySelector('[data-result]');
  if (!root || sexoReduced || !('IntersectionObserver' in window)) return;
  root.classList.add('is-ready');
  const io = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) return;
    root.classList.add('is-visible');
    io.disconnect();
  }, {threshold: 0.1});
  io.observe(root);
})();

/* ---------- Как вы будете учиться: анимации карточек ----------
   CSS-анимации встают на паузу классом is-offscreen, анимации внутри SVG (орбита, лента форматов) —
   через pauseAnimations(). При «уменьшить движение» SVG-анимации сразу на паузе, лента стоит. */
(() => {
  const root = document.querySelector('[data-practice]');
  if (!root) return;
  const setSmil = sexoSmil([...root.querySelectorAll('.sexo-practice_smil')]);
  // Ширина плашек ленты по настоящей длине надписи: в разметке стоит примерная
  root.querySelectorAll('[data-practice-chip]').forEach(chip => {
    const text = chip.querySelector('text');
    const rect = chip.querySelector('rect');
    try {
      const width = Math.ceil(text.getComputedTextLength()) + 32;
      if (width > 40) { rect.setAttribute('width', width); rect.setAttribute('x', -width / 2); }
    } catch (error) { /* не страшно: останется примерная ширина */ }
  });
  if (sexoReduced) { setSmil(false); root.classList.add('is-visible'); return; }
  sexoWatch(root, on => { if (on) root.classList.add('is-visible'); setSmil(on); });
})();

/* ---------- Программа: переключатель «С нуля / Для психологов» ----------
   Меняет data-track у блока программы: при «Для психологов» page.css прячет базовый блок и меняет расписание
   под заголовком. Кнопка «Смотреть путь с нуля» в блоке «Для кого» включает вариант «С нуля». */
(() => {
  const root = document.querySelector('[data-program]');
  if (!root) return;
  const box = root.querySelector('[data-program-switch]');
  const options = [...root.querySelectorAll('[data-program-option]')];
  const set = track => {
    root.dataset.track = track;
    options.forEach(option => option.setAttribute('aria-pressed', String(option.dataset.programOption === track)));
  };
  options.forEach(option => option.addEventListener('click', () => set(option.dataset.programOption)));
  document.querySelectorAll('[data-track-link]').forEach(link => link.addEventListener('click', () => set(link.dataset.trackLink)));
  if (box) box.hidden = false;
  set(root.dataset.track || 'zero');
})();

/* ---------- Преподаватели: вкладки ----------
   Нажатие на вкладку показывает панель преподавателя, стрелки переключают вкладки с клавиатуры.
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
  const setSmil = sexoSmil([...root.querySelectorAll('.sexo-staff_orbit')]);
  if (sexoReduced) { setSmil(false); return; }
  sexoWatch(root, setSmil);
})();

/* ---------- Мини-курс: блик на наклейке гранта стоит, пока блок не на экране ---------- */
(() => {
  const root = document.querySelector('[data-grant]');
  if (!root || sexoReduced) return;
  sexoWatch(root, () => {}, 0);
})();

/* ---------- Вопросы и ответы: открыт один вопрос за раз ---------- */
(() => {
  document.querySelectorAll('[data-faq]').forEach(list => {
    const items = [...list.querySelectorAll('[data-faq-item]')];
    items.forEach(item => item.addEventListener('toggle', () => {
      if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
    }));
  });
})();

/* ---------- Номер посетителя Метрики в заявке (как на /teoriya-privyazannosti) ----------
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
  const marquees = document.querySelectorAll('[data-sexo-marquee]');
  if (!marquees.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
  });
  marquees.forEach(node => io.observe(node));
})();

/* Первый экран: сцена «Консультация пары» из точек — в отдельном файле scene-dots.js */
