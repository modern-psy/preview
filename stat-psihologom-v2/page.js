/* Лендинг автовебинара «А что, если стать психологом?»: вопросы, видеоотзывы и форма регистрации.
   Разделы независимы, каждый сам проверяет, есть ли на странице его блок. */

/* ---------- 1 · Вопросы: открыт один вопрос за раз (как на /webinar-ptsd) ---------- */
(() => {
  "use strict";
  document.querySelectorAll("[data-faq]").forEach((list) => {
    const items = [...list.querySelectorAll("[data-faq-item]")];
    items.forEach((item) => {
      item.addEventListener("toggle", () => {
        if (!item.open) return;
        items.forEach((other) => { if (other !== item && other.open) other.open = false; });
      });
    });
  });
})();

/* ---------- 2 · Видеоотзывы: до нажатия на странице только обложки ----------
   По нажатию на месте обложки появляется плеер: ролик Kinescope (data-video-kin) или файл mp4 (data-video-src).
   Для Safari: mp4 запускаем play() прямо в обработчике нажатия, обложку отдаём в poster.
   Когда запускается одно видео, остальные mp4 ставятся на паузу. */
(() => {
  "use strict";
  const row = document.querySelector("[data-videos]");
  if (!row) return;
  const players = [];

  row.querySelectorAll(".vd-media").forEach((box) => {
    const btn = box.querySelector(".vd-play");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const cover = box.querySelector("img");
      const title = btn.getAttribute("aria-label") || "Видеоотзыв";
      const kin = box.getAttribute("data-video-kin");
      const src = box.getAttribute("data-video-src");
      let media;
      if (kin) {
        media = document.createElement("iframe");
        media.src = "https://kinescope.io/embed/" + encodeURIComponent(kin) + "?autoplay=1";
        media.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media";
        media.setAttribute("allowfullscreen", "");
        media.title = title;
      } else if (src) {
        media = document.createElement("video");
        media.src = src;
        media.controls = true;
        media.playsInline = true;
        media.preload = "auto";
        if (cover) media.poster = cover.currentSrc || cover.src;
        media.setAttribute("aria-label", title);
        players.forEach((p) => { if (!p.paused) p.pause(); });
        players.push(media);
        media.addEventListener("play", () => players.forEach((p) => { if (p !== media && !p.paused) p.pause(); }));
      } else {
        return;
      }
      btn.remove();
      if (cover) cover.remove();
      box.appendChild(media);
      if (media.tagName === "VIDEO") {
        const run = media.play();
        if (run && run.catch) run.catch(() => {});
      }
      media.focus({ preventScroll: true });
    });
  });
})();

/* ---------- 3 · Регистрация на автовебинар (ГетКурс) ----------
   На странице две одинаковые формы: в первом экране и в конце. Каждая — блок [data-signup].
   Проверяем поля, добавляем метки UTM из адреса страницы и отправляем форму в ГетКурс обычной отправкой формы:
   ГетКурс сам создаёт пользователя и переводит его в комнату вебинара.
   Адрес обработчика — атрибут data-gc-action на блоке формы (см. комментарий в index.html).
   Пока он пустой (превью), заявка никуда не уходит: показываем экран «Готово» с пометкой. */
(() => {
  "use strict";
  const MESSAGES = {
    name: "Напишите, как к вам обращаться",
    email: "Проверьте почту: на неё придёт ссылка на вебинар",
    phone: "Проверьте номер: от 10 до 15 цифр. Или оставьте поле пустым",
    consent: "Без согласия мы не можем вас зарегистрировать",
  };
  const RULES = {
    name: (el) => el.value.trim().length >= 2,
    email: (el) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim()),
    phone: (el) => {
      const v = el.value.trim();
      if (!v) return true;
      const digits = v.replace(/\D/g, "");
      return /^[+\d\s()\-]+$/.test(v) && digits.length >= 10 && digits.length <= 15;
    },
    consent: (el) => el.checked,
  };
  const params = new URLSearchParams(window.location.search);
  const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "yclid", "gclid"];

  document.querySelectorAll("[data-signup]").forEach((root) => {
    const form = root.querySelector("[data-signup-form]");
    const success = root.querySelector("[data-signup-success]");
    const submit = root.querySelector("[data-signup-submit]");
    if (!form || !success || !submit) return;
    const action = (root.getAttribute("data-gc-action") || "").trim();
    const inputs = [...form.querySelectorAll("[data-field]")];

    const showError = (input, text) => {
      const field = input.closest("[data-signup-field]");
      const box = field && field.querySelector("[data-signup-error]");
      if (field) field.setAttribute("data-state", text ? "invalid" : "idle");
      input.setAttribute("aria-invalid", text ? "true" : "false");
      if (box) box.textContent = text || "";
    };
    // ошибка снимается, как только человек начал исправлять поле
    inputs.forEach((input) => {
      input.addEventListener(input.type === "checkbox" ? "change" : "input", () => showError(input, ""));
    });

    // метки UTM и номер рекламного клика — скрытыми полями, чтобы ГетКурс записал источник
    UTM.forEach((key) => {
      const value = params.get(key);
      if (!value) return;
      const el = document.createElement("input");
      el.type = "hidden";
      el.name = "formParams[" + key + "]";
      el.value = value;
      form.appendChild(el);
    });

    // если человек вернулся кнопкой «Назад», браузер может показать страницу с выключенной кнопкой: включаем
    window.addEventListener("pageshow", () => { submit.disabled = false; submit.setAttribute("aria-busy", "false"); });

    form.addEventListener("submit", (event) => {
      let first = null;
      inputs.forEach((input) => {
        const key = input.getAttribute("data-field");
        const ok = RULES[key] ? RULES[key](input) : true;
        showError(input, ok ? "" : MESSAGES[key]);
        if (!ok && !first) first = input;
      });
      if (first) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (action) {
        // на сайте: обычная отправка в ГетКурс, дальше он сам ведёт в комнату вебинара
        form.action = action;
        submit.setAttribute("aria-busy", "true");
        submit.disabled = true;
        return;
      }
      // превью: обработчика ГетКурса ещё нет
      event.preventDefault();
      const note = success.querySelector("[data-signup-success-text]");
      if (note) note.textContent = "Это превью: заявка никуда не ушла. Когда подключим ГетКурс, здесь сразу откроется вебинар.";
      form.hidden = true;
      success.hidden = false;
      success.focus({ preventScroll: true });
      if (window.console) console.info("[превью] регистрация не отправлена: нет data-gc-action");
    });
  });
})();

/* ---------- 4 · Видео ведущего в первом экране ----------
   Видео идёт без звука по кругу (так браузеры разрешают автозапуск). Кнопка «Со звуком» включает звук
   и запускает ролик с начала; повторное нажатие снова выключает звук.
   Если в системе отключено движение, видео не крутится само: стоит обложка, звук и запуск — по кнопке.
   Когда первый экран уходит с экрана, видео ставится на паузу (меньше нагрузка в Safari). */
(() => {
  "use strict";
  const video = document.querySelector("[data-hero-video]");
  const btn = document.querySelector("[data-hero-sound]");
  if (!video) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const play = () => { const r = video.play(); if (r && r.catch) r.catch(() => {}); };
  if (reduce) { video.removeAttribute("autoplay"); video.pause(); }

  if (btn) {
    const label = btn.querySelector("[data-hero-sound-label]");
    btn.addEventListener("click", () => {
      const on = video.muted;
      video.muted = !on;
      btn.setAttribute("aria-pressed", String(on));
      if (label) label.textContent = on ? "Без звука" : "Со звуком";
      if (on) { video.currentTime = 0; play(); }
    });
  }

  if ("IntersectionObserver" in window && !reduce) {
    new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) play(); else video.pause(); });
    }, { threshold: 0.15 }).observe(video);
  }
})();

/* ---------- 5 · Мысли-облачка в первом экране: пауза, когда блок не виден ----------
   Сама анимация — в page.css (раздел «Мысли-облачка»). Здесь только ставим её на паузу за пределами экрана,
   чтобы телефон не тратил силы на то, чего не видно (правило Safari). */
(() => {
  "use strict";
  const box = document.querySelector(".th");
  if (!box || !("IntersectionObserver" in window)) return;
  new IntersectionObserver((entries) => {
    entries.forEach((e) => box.classList.toggle("is-paused", !e.isIntersecting));
  }, { threshold: 0 }).observe(box);
})();

/* ---------- 6 · Тёмный фон первого экрана уходит в серый при прокрутке ----------
   Пока низ первого экрана ниже середины окна, фон тёмный. Когда низ поднимается с 45 % до 25 % высоты окна (переход короткий, чтобы не было долгой «мутной» середины),
   тёмный слой плавно становится прозрачным. На середине пути шапка и первый экран переключаются на тёмный текст.
   Меняется только прозрачность слоя (быстро и в Safari). Без скрипта страница светлая: слой прячет <noscript> в index.html. */
(() => {
  "use strict";
  const layer = document.querySelector("[data-backdrop]");
  const hero = document.getElementById("hero");
  const page = document.querySelector(".ps-page");
  if (!layer || !hero || !page) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight || 1;
    const bottom = hero.getBoundingClientRect().bottom;
    const p = Math.min(1, Math.max(0, (vh * 0.45 - bottom) / (vh * 0.2)));
    layer.style.opacity = String(1 - p);
    page.classList.toggle("is-light-hero", p >= 0.5);
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();
})();

/* ---------- 7 · «Давно думаете…»: сообщения в телефоне появляются по прокрутке ----------
   Блок с телефоном лежит в высокой обёртке [data-notes], телефон внутри прилипает к экрану. По тому, насколько
   обёртка пролистана, считаем шаг: 0–5 — шесть сообщений-сомнений, 6 — ответ Академии. Показываем сообщения
   до текущего и сдвигаем ленту вверх, чтобы последнее стояло внизу экрана телефона. Двигается только transform.
   Анимация проигрывается один раз: когда человек долистал блок до конца (пришёл ответ Академии и плашка поехала
   дальше), запас прокрутки убираем, плашка становится обычным статичным блоком в конечном состоянии. Листать страницу
   обратно наверх уже не придётся «через» анимацию. После перезагрузки страницы — снова один раз.
   Чтобы при этом ничего не прыгнуло на экране, после удаления запаса возвращаем прокрутку на ту же точку.
   Если в системе отключено движение, ничего не включаем: все сообщения видны сразу, ленту можно прокрутить. */
(() => {
  "use strict";
  const root = document.querySelector("[data-notes]");
  if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const stage = root.querySelector(".pn-plate"); // «прилипающая» плашка: по её высоте считаем запас прокрутки
  const view = root.querySelector(".pp-view");
  const feed = root.querySelector(".pp-feed");
  const items = [...root.querySelectorAll(".pp-item")];
  if (!stage || !view || !feed || !items.length) return;
  root.classList.add("is-anim");
  const last = items.length - 1;
  let step = -1;
  let ticking = false;

  const show = (s) => {
    items.forEach((m, i) => m.classList.toggle("is-on", i <= s));
    // если рядом с телефоном есть лента дат [data-notes-when], подсвечиваем дату текущего сообщения
    root.querySelectorAll("[data-notes-when] li").forEach((li, i) => li.classList.toggle("is-on", i <= s));
    const it = items[s];
    // --pp-safe (в пикселях, без единиц): сколько снизу ленты закрыто, если что-то лежит поверх экрана (сейчас не используется)
    let safe = parseFloat(getComputedStyle(view).getPropertyValue("--pp-safe")) || 0;
    // низ телефона может уходить за нижний край плашки (на невысоких экранах): поднимаем ленту на эту часть
    const plate = root.querySelector(".pn-plate");
    if (plate) safe += Math.max(0, view.getBoundingClientRect().bottom - plate.getBoundingClientRect().bottom + 12);
    const shift = it.offsetTop + it.offsetHeight + 14 + safe - view.clientHeight;
    feed.style.transform = "translateY(" + -Math.max(0, shift) + "px)";
  };
  let done = false;
  const finish = () => {
    done = true;
    window.removeEventListener("scroll", onScroll);
    // опорная точка — блок сразу после этого: его положение на экране не должно измениться
    const section = root.closest("section");
    const anchor = (section && section.nextElementSibling) || root;
    const before = anchor.getBoundingClientRect().top;
    root.classList.add("is-done");
    const after = anchor.getBoundingClientRect().top;
    if (Math.abs(after - before) > 1) window.scrollBy(0, after - before);
    show(last);
  };
  const update = () => {
    ticking = false;
    if (done) return;
    const range = root.offsetHeight - stage.offsetHeight;
    const p = range > 0 ? Math.min(1, Math.max(0, -root.getBoundingClientRect().top / range)) : 0;
    const s = Math.min(last, Math.floor(p * (last + 1)));
    if (s !== step) { step = s; show(s); }
    // долистали до конца — дальше блок статичный
    if (p >= 1) finish();
  };
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => { if (done) { show(last); return; } step = -1; onScroll(); });
  update();
})();

/* ---------- 8 · «Навигатор решений»: стрелка компаса шагает по пяти вопросам ----------
   Как в сторис: когда карточка на экране, стрелка доходит до номера 1, потом по очереди до 2…5 (шаг 1,6 с),
   в списке подсвечивается вопрос с тем же номером. На пятом пауза, потом всё сначала. Стрелка крутится всегда вперёд
   (угол копится), поэтому с пятого номера на первый она проходит круг, а не крутится назад.
   Вне экрана — пауза. Если в системе отключено движение, стрелка стоит на первом номере, вопросы все одинаковые. */
(() => {
  "use strict";
  const card = document.querySelector("[data-compass]");
  if (!card) return;
  const needle = card.querySelector(".nv-needle");
  const marks = [...card.querySelectorAll(".nv-mark")];
  const items = [...card.querySelectorAll(".nv-list li")];
  if (!needle || marks.length !== 5) return;
  const set = (i, turns) => {
    needle.style.setProperty("--rot", (turns * 360 + i * 72) + "deg");
    marks.forEach((m, k) => { m.classList.toggle("is-on", k === i); m.classList.toggle("is-seen", k <= i); });
    items.forEach((li, k) => li.classList.toggle("is-on", k === i));
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) { set(0, 0); return; }
  card.classList.add("is-anim");
  needle.style.setProperty("--rot", "-55deg");
  let step = -1, turns = 0, timer = 0, visible = false;
  const tick = () => {
    if (!visible) return;
    step += 1;
    if (step > 4) { step = 0; turns += 1; }
    set(step, turns);
    timer = setTimeout(tick, step === 4 ? 3200 : 1600);
  };
  new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      visible = e.isIntersecting;
      clearTimeout(timer);
      if (visible) timer = setTimeout(tick, step < 0 ? 400 : 1600);
    });
  }, { threshold: 0.35 }).observe(card);
})();
