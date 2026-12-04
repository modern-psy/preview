/* Анимация первого экрана «Встреча» — в отдельном файле hero-art.js */
import './hero-art.js';

/* Лендинг «IFS: Терапия внутренних семейных систем»: дата старта, время занятий и часы из CMS, вопросы и ответы,
   номер посетителя Метрики в заявке. Цены берёт сам блок цены (генератор /pricing).
   Устроено как на /orkt и /couple-requests. */
(() => {
  /* ---------- Дата старта, время занятий и часы из CMS ----------
     Два запроса к Public API:
     • каталог (/api/public/catalog) — часы курса и режим набора: идёт набор с датой старта или лист ожидания.
       Режим считает сама CMS по тем же правилам, что каталог и расписание: прошедший поток или поток
       со статусом «Лист ожидания» — это лист ожидания;
     • курс (/api/public/course/ifs) — расписание потока («По понедельникам 18:00–21:00. …»).
     Куда ставить, задают метки data-cms в разметке:
       start — начало строки под кнопками первого экрана: «Старт 23 ноября» или «Запись в лист ожидания»
               (после неё в разметке остаётся «, онлайн»);
       enrollment-start — заголовок формы: «Занятия начнутся 23 ноября» или «Запишитесь в лист ожидания»;
       start-date — крупная цифра старта на первом экране: «11 января» (в листе ожидания цифра прячется);
       hours-num и hours-word — крупная цифра часов на первом экране: «70» и «академ. часов»;
       schedule-sentence — «Занятия проходят по понедельникам с 18:00 до 21:00» (для скринридера в схеме программы);
       schedule-time — «18:00–21:00» (время в схеме расписания программы).
     Если API не ответил или поле в CMS пустое, остаётся текст из разметки. */
  const API = 'https://modern-psy-asp-prod-8ceb.twc1.net';
  const SLUG = 'ifs';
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
    /* «1 марта» с неразрывным пробелом между числом и месяцем */
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date).replace(' ', ' ');
  };
  const hoursText = hours => {
    const last = hours % 10, lastTwo = hours % 100;
    /* «академ. часов» сокращённо по всей странице (правка Дарьи 03.12.2026) */
    const word = last === 1 && lastTwo !== 11 ? 'академ.\u00a0час'
      : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'академ.\u00a0часа' : 'академ.\u00a0часов';
    return hours + ' ' + word;
  };

  const catalog = getJson('/api/public/catalog')
    .then(data => {
      const card = (data.cards || []).find(item => item.slug === SLUG);
      if (!card) throw new Error('курса нет в каталоге');
      return card;
    });
  const course = getJson('/api/public/course/' + SLUG);

  /* Режим набора и часы — из карточки каталога */
  catalog
    .then(card => {
      if (Number.isInteger(card.hours) && card.hours > 0) {
        put('hours', hoursText(card.hours));
        /* первый экран: число отдельно, слово отдельно («70» и «академ. часов») */
        const [num, ...word] = hoursText(card.hours).split(' ');
        put('hours-num', num);
        put('hours-word', word.join(' '));
      }
      else console.warn('[ifs] в каталоге нет часов курса, остался текст страницы');
      const start = card.mode !== 'waitlist' && card.startDate ? dayMonth(card.startDate) : '';
      if (start) {
        put('start', 'Старт ' + start);
        put('start-date', start);
        put('enrollment-start', 'Старт потока ' + start);
      } else if (card.mode === 'waitlist') {
        put('start', 'Запись в лист ожидания');
        /* первый экран: даты нет — цифру старта прячем, остаются часы и модули */
        document.querySelectorAll('[data-cms-start-key]').forEach(node => { node.hidden = true; });
        put('enrollment-start', 'Запишитесь в лист ожидания');
      }
    })
    .catch(error => console.warn('[ifs] каталог CMS не загружен, остался текст страницы', error));

  /* Время занятий — из потока, который сейчас продаётся (его дата в каталоге), иначе из ближайшего потока курса */
  Promise.all([course, catalog.catch(() => null)])
    .then(([data, card]) => {
      const streams = data.streams || [];
      const stream = (card && card.startDate && streams.find(item => item.startDate === card.startDate)) || data.nearestStream || streams[0] || {};
      const schedule = (stream.schedule || '').trim();
      if (!schedule) { console.warn('[ifs] в CMS нет расписания потока, осталось время со страницы'); return; }
      /* «По понедельникам 18:00–21:00. Занятия раз в неделю, по понедельникам.» → берём первое предложение
         и пишем, как было на странице: «Занятия проходят раз в неделю по понедельникам с 18:00 до 21:00».
         «раз в неделю» — только если у потока в CMS один день занятий (lessonDays).
         Неразрывный пробел после первого слова. */
      const first = schedule.split(/\.\s/)[0].replace(/\.$/, '');
      const weekly = ''; /* на /ifs как на живой странице: без «раз в неделю» */
      const sentence = first
        .replace(/(\d{1,2}:\d{2})\s*[–—-]\s*(\d{1,2}:\d{2})/, 'с\u00a0$1 до\u00a0$2')
        .replace(/^(\S+)\s/, '$1 ');
      put('schedule-sentence', 'Занятия проходят ' + weekly + sentence.charAt(0).toLowerCase() + sentence.slice(1));
      /* время для схемы расписания в программе: «16:00–19:00» */
      const time = first.match(/(\d{1,2}:\d{2})\s*[–—-]\s*(\d{1,2}:\d{2})/);
      if (time) put('schedule-time', time[1] + '–' + time[2]);
      /* неделя в программе: подсвечиваем дни, названные в расписании («по понедельникам и четвергам») */
      const stems = ['понедельн', 'вторн', 'сред', 'четверг', 'пятниц', 'суббот', 'воскресень'];
      const lower = first.toLowerCase();
      const on = stems.map(stem => lower.includes(stem));
      if (on.some(Boolean)) document.querySelectorAll('[data-ifs-days]').forEach(row => {
        [...row.children].forEach((day, i) => day.classList.toggle('is-active', on[i]));
      });
    })
    .catch(error => console.warn('[ifs] поток из CMS не загружен, остался текст страницы', error));
})();

/* ---------- Вопросы и ответы: открыт один вопрос за раз (как на /orkt) ---------- */
(() => {
  document.querySelectorAll('[data-faq]').forEach(list => {
    const items = [...list.querySelectorAll('[data-faq-item]')];
    items.forEach(item => item.addEventListener('toggle', () => {
      if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
    }));
  });
})();

/* ---------- Номер посетителя Метрики в заявке (как на /orkt) ----------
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

/* ---------- Блоки 2, 3 и 5 по «Стандарту структуры лендинга АСП» (03.12.2026) ----------
   Анимации перенесены с /psychiatry-for-psy (psihiatriya-dlya-psihologov/page.js), классы ifsv-*.
   При «уменьшить движение» карточки и лист переключаются без полёта, лента строки стоит. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const watch = (el, on, off, threshold = 0.35) => {
    if (!('IntersectionObserver' in window)) { on(); return; }
    new IntersectionObserver(entries => entries.forEach(e => e.isIntersecting ? on() : off && off()), { threshold }).observe(el);
  };

  /* Бегущая строка доверия: за экраном лента стоит (правила Safari: не крутить анимацию, которую не видно) */
  document.querySelectorAll('[data-ifs-marquee]').forEach(node => watch(node, () => node.classList.remove('is-offscreen'), () => node.classList.add('is-offscreen'), 0));

  /* «Это про вас, если…»: колода ситуаций. Верхняя карточка data-pos="0", следующие лежат под ней.
     Листают кнопка «Следующая ситуация», полоски, свайп по колоде и стрелки клавиатуры. */
  document.querySelectorAll('[data-ifs-deck]').forEach(deck => {
    const cards = [...deck.querySelectorAll('.ifsv-deck_card')];
    const dots = [...deck.querySelectorAll('.ifsv-deck_dot')];
    const next = deck.querySelector('[data-next]');
    const stack = deck.querySelector('.ifsv-deck_stack');
    const n = cards.length;
    let cur = 0;
    const render = () => {
      cards.forEach((card, i) => {
        const pos = (i - cur + n) % n;
        card.dataset.pos = String(pos);
        if (pos === 0) { card.removeAttribute('aria-hidden'); card.inert = false; }
        else { card.setAttribute('aria-hidden', 'true'); card.inert = true; }
      });
      dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === cur)));
      next.textContent = cur === n - 1 ? 'К первой ситуации' : 'Следующая ситуация';
    };
    const go = (to, dir = 1) => {
      to = (to + n) % n;
      if (to === cur) return;
      const leaving = cards[cur];
      if (!reduce) {
        const cls = dir > 0 ? 'is-out-left' : 'is-out-right';
        leaving.classList.add(cls);
        setTimeout(() => leaving.classList.remove(cls), 460);
      }
      cur = to;
      render();
    };
    next.addEventListener('click', () => go(cur + 1, 1));
    dots.forEach((dot, i) => dot.addEventListener('click', () => go(i, i > cur ? 1 : -1)));
    let x0 = null;
    stack.addEventListener('pointerdown', e => { x0 = e.clientX; });
    stack.addEventListener('pointerup', e => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (dx < -40) go(cur + 1, 1); else if (dx > 40) go(cur - 1, -1);
    });
    stack.addEventListener('pointercancel', () => { x0 = null; });
    deck.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { go(cur + 1, 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(cur - 1, -1); e.preventDefault(); }
    });
    render();
  });

  /* линия «а на сессиях…» дорисовывается при появлении блока */
  document.querySelectorAll('[data-ifs-draw]').forEach(el => {
    if (reduce) return;
    watch(el, () => { el.classList.remove('is-drawing'); void el.offsetWidth; el.classList.add('is-drawing'); }, null, 0.4);
  });

  /* «Такие клиенты уже приходят к вам»: тёмная плашка стоит на экране, пока страницу листают вниз,
     а лист раскрывает причины по одной. Шаг считается по тому, какая доля запаса прокрутки (.ifsv-sheet_run) пройдена:
     причин + 1 равных отрезков, на последнем все причины отмечены и ставится печать.
     Высота листа закрепляется по самому длинному пояснению, чтобы плашка не меняла высоту между шагами.
     Если лист не помещается в экран (маленький телефон, телефон боком), закрепления нет: все пояснения видны. */
  document.querySelectorAll('[data-ifs-sheet]').forEach(box => {
    const panel = box.querySelector('.ifsv-sheet_panel'), sheet = box.querySelector('.ifsv-sheet_paper');
    const lines = [...box.querySelectorAll('.ifsv-sheet_line')], count = box.querySelector('.ifsv-sheet_count');
    let last = -1, raf = 0, width = innerWidth;
    const show = now => {
      lines.forEach((line, i) => {
        line.classList.toggle('is-past', i < now);
        line.classList.toggle('is-now', i === now);
        line.classList.toggle('is-next', i > now);
      });
      count.textContent = (now + 1) + ' из ' + lines.length;
    };
    const update = () => {
      raf = 0;
      if (!box.classList.contains('is-js')) return;
      const r = box.getBoundingClientRect(), top = parseFloat(getComputedStyle(panel).top) || 0;
      const p = Math.min(1, Math.max(0, (top - r.top) / Math.max(1, r.height - panel.offsetHeight)));
      const step = Math.min(lines.length, Math.floor(p * (lines.length + 1)));
      if (step === last) return;
      last = step;
      show(Math.min(step, lines.length - 1));
      box.classList.toggle('is-done', step === lines.length);
    };
    /* шапка сайта, которая стоит сверху при прокрутке: её нижний край считаем верхом экрана,
       чтобы плашка не уходила под шапку (на превью шапка своя, на modern-psy.ru — шапка Тильды) */
    const headerBottom = () => {
      let bottom = 0;
      for (let el of document.elementsFromPoint(innerWidth / 2, 1)) {
        for (; el && el !== document.body; el = el.parentElement) {
          if (box.contains(el)) break;
          const position = getComputedStyle(el).position;
          if (position === 'fixed' || (position === 'sticky' && el.getBoundingClientRect().top <= 1)) { bottom = Math.max(bottom, el.getBoundingClientRect().bottom); break; }
        }
      }
      return Math.min(bottom, innerHeight / 3);
    };
    /* мерим лист без анимаций с каждой раскрытой причиной, берём самый высокий;
       плашку ставим по центру экрана под шапкой, а если она выше, то так, чтобы посередине был лист */
    const place = () => {
      box.classList.add('is-js', 'is-measuring');
      sheet.style.minHeight = '';
      let tallest = 0;
      lines.forEach((line, i) => { show(i); tallest = Math.max(tallest, sheet.offsetHeight); });
      sheet.style.minHeight = tallest + 'px';
      const vh = innerHeight, safe = headerBottom(), room = vh - safe, ph = panel.offsetHeight;
      const sheetTop = sheet.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      const fits = tallest + 32 <= room;
      const top = ph <= room ? safe + (room - ph) / 2 : Math.min(safe, Math.max(vh - ph, safe + (room - tallest) / 2 - sheetTop));
      box.style.setProperty('--sheet-top', Math.round(top) + 'px');
      box.classList.remove('is-measuring');
      if (!fits) {
        box.classList.remove('is-js', 'is-done');
        sheet.style.minHeight = '';
        lines.forEach(line => line.classList.remove('is-past', 'is-now', 'is-next'));
        count.textContent = '';
      }
      last = -1;
      update();
    };
    place();
    if (document.fonts) document.fonts.ready.then(place);
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    /* на телефоне высота окна меняется, когда прячется панель браузера: пересчитываем только при смене ширины */
    addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; place(); });
  });
})();

