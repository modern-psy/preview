/* ---------- Первый экран: сцена из точек и A/B-тест двух сюжетов ----------
   Движок сцен /teoriya-privyazannosti и /sexology, переделанный под светлую карточку и два сюжета.
   Точки лежат в scene-dots-data.js (window.nvcSceneDots), он подключён раньше этого файла.
   Холст встаёт в элемент [data-nvc-scene] первого экрана.

   A/B-тест (решение Дарьи 14.12.2026). Половина посетителей видит «Стену и мост», половина «Отработку в парах».
   Вариант выбирается случайно при первом заходе и запоминается в браузере (localStorage, ключ AB.KEY):
   при следующих заходах человек видит тот же рисунок. Вариант уходит в Метрику параметром визита
   «A/B-тест → ННО: рисунок первого экрана» (раздел «Параметры визитов»): по нему отчёты и цели делятся на две группы.
   Посмотреть нужный вариант: адрес страницы с ?scene=bridge или ?scene=pairs. Такой просмотр не запоминается
   и в Метрику не уходит.
   Закончить тест: в AB.SHARE_PAIRS поставить 0 (все увидят «Мост») или 1 (все увидят «Пары»).
   Ненужную сцену потом можно убрать из scene-dots-data.js и из пакета Тильды (README, «Рисунок первого экрана»).

   Что на холсте. Неподвижное (флипчарт, стулья, пол) нарисовано точками цвета текста, но приглушено.
   Ведущая в «Парах» фиолетовая и стоит. У людей две позы. Между позами точки рассыпаются, на миг повисают
   облаком и собираются во второй позе. Точка едет только внутри своей фигуры: через всю сцену ничего не летит.
   Во второй позе сцена стоит дольше: это итог. В «Мосте» камни стены во второй позе становятся фиолетовыми.

   Рисунок вписан в рамку целиком и стоит по центру: у сцен разные пропорции, а место под рисунок одно
   (пропорция в page.css, .nvc-hero_scene). Поэтому страница не прыгает, какой бы вариант ни выпал.
   Густота точек. У каждой сцены три набора: lg (шаг 4,5 px кадра), md (6,5), sm (9). Берётся самый густой набор,
   у которого точки на экране не ближе GAP, а радиус точки — доля DOT от этого расстояния (не меньше и не больше R).
   Так линии не слипаются в кривые жгуты на планшете и не рассыпаются на телефоне (правка Дарьи 14.12.2026:
   точки мельче и чаще, линии стульев были кривые).
   Рисует только пока сцена на экране и вкладка открыта, и только во время перехода: пока поза стоит,
   холст не перерисовывается. При «уменьшить движение» — сразу вторая поза. Анимируется только холст,
   без фильтров и размытия (правила Safari).

   ✏️ Можно править: AB (доля «Пар», ключ в браузере), HOLD (сколько секунд стоит каждая поза), MOVE (сколько длится
   переход), SCATTER (как далеко разлетаются точки), COLORS (цвета), GAP, DOT и R (густота и размер точек),
   LABELS (описание рисунка для скринридера). Новые точки — только через scene-src/build_dots.py. */
(() => {
  const AB = {
    KEY: 'asp-nvc-hero-scene',    /* где браузер помнит вариант посетителя */
    SHARE_PAIRS: 0.5               /* доля посетителей с «Отработкой в парах»: 0.5 — поровну */
  };
  const LABELS = {
    bridge: 'Рисунок: двое отвернулись друг от друга у стены из острых камней, камни ложатся мостом, и люди поворачиваются друг к другу',
    pairs: 'Рисунок: ведущая у флипчарта, пара участников переходит от спора к спокойному разговору'
  };
  const METRIKA_NAMES = { bridge: 'Стена и мост', pairs: 'Отработка в парах' };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOLD = [2.6, 4.4];        /* поза «до» и поза «после», секунды */
  const MOVE = 2.4;               /* переход: рассыпались, повисели облаком, собрались */
  const SCATTER = 0.025;          /* разлёт, доля ширины сцены */
  const GAP = 2.1;                /* точки на экране не ближе, px: меньше — гуще и мельче */
  const DOT = 0.24;               /* радиус точки — доля расстояния между точками */
  const R = [0.55, 0.9];          /* радиус точки в px: не меньше и не больше. У всех точек сцены один */
  const COLORS = {
    room: ['#332f41', 0.32],      /* неподвижное: основной цвет текста, приглушён */
    you: ['#7c5cdb', 1],          /* ведущая: яркий фиолетовый палитры */
    move: ['#332f41', 1],         /* люди, которые меняют позу */
    accent: ['#7c5cdb', 1]        /* мост во второй позе «Моста» */
  };

  const el = document.querySelector('[data-nvc-scene]');
  const scenes = window.nvcSceneDots || {};
  if (!el) return;

  /* ---- Какой вариант показать ---- */
  const SETS = ['lg', 'md', 'sm'];                                   /* от густого к редкому */
  const ready = key => !!(scenes[key] && SETS.some(k => scenes[key][k]));
  const forced = (new URLSearchParams(window.location.search).get('scene') || '').trim();
  let key = '';
  let report = false;
  if (ready(forced)) key = forced;
  else {
    let saved = '';
    try { saved = window.localStorage.getItem(AB.KEY) || ''; } catch (error) { /* браузер не даёт хранить: выберем заново */ }
    if (ready(saved)) key = saved;
    else {
      key = Math.random() < AB.SHARE_PAIRS ? 'pairs' : 'bridge';
      try { window.localStorage.setItem(AB.KEY, key); } catch (error) { /* не запомнили: в следующий раз выпадет заново */ }
    }
    report = true;
  }
  /* Если тест закончили (доля 0 или 1), запомненный раньше вариант уступает: все видят один рисунок */
  if (!ready(forced) && (AB.SHARE_PAIRS <= 0 || AB.SHARE_PAIRS >= 1)) key = AB.SHARE_PAIRS >= 1 ? 'pairs' : 'bridge';
  if (!ready(key)) key = ['bridge', 'pairs'].find(ready) || '';   /* данных одной сцены нет: показываем другую */
  if (!key) return;                                             /* нет ни одной: пусто, страница работает */
  el.dataset.nvcScene = key;
  if (LABELS[key]) el.setAttribute('aria-label', LABELS[key]);

  /* ---- Вариант в Метрику ----
     Номер счётчика берём у загруженной Метрики, а пока она грузится — из её очереди вызовов (ym.a, вызов init).
     Ждём до 20 секунд, потом сдаёмся молча: аналитика не должна ломать страницу. */
  if (report) {
    const counterId = () => {
      try {
        const api = window.Ya && (window.Ya.Metrika2 || window.Ya.Metrika);
        const list = api && typeof api.counters === 'function' ? api.counters() : [];
        if (list && list[0] && list[0].id) return Number(list[0].id);
        const queue = window.ym && window.ym.a;
        const init = queue && Array.prototype.find.call(queue, args => args && args[1] === 'init');
        return init ? Number(init[0]) : 0;
      } catch (error) { return 0; }
    };
    let tries = 0;
    const send = () => {
      const id = counterId();
      if (id && typeof window.ym === 'function') {
        try { window.ym(id, 'params', { 'A/B-тест': { 'ННО: рисунок первого экрана': METRIKA_NAMES[key] } }); } catch (error) { /* молча */ }
        return;
      }
      if (++tries < 40) setTimeout(send, 500);
    };
    send();
  }

  /* ---- Рисование ---- */
  /* Точки записаны строкой: координата — два знака из ABC (номер первого × 64 + номер второго), точка — четыре знака.
     Как собирается — scene-src/build_dots.py */
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const num = {};
  for (let i = 0; i < ABC.length; i++) num[ABC[i]] = i;
  const unpack = s => {
    if (typeof s !== 'string') return s || [];
    const out = [];
    for (let i = 0; i + 3 < s.length; i += 4) out.push([num[s[i]] * 64 + num[s[i + 1]], num[s[i + 2]] * 64 + num[s[i + 3]]]);
    return out;
  };
  const sets = SETS.filter(k => scenes[key][k]).map(k => {
    const raw = scenes[key][k];
    return { step: raw.step || 6, box: raw.box, accentFrom: raw.accentFrom, room: unpack(raw.room), still: unpack(raw.still),
      you: unpack(raw.you), move: [unpack(raw.move[0]), unpack(raw.move[1])] };
  });
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const ease = t => t < 0.5 ? 0.5 * ss(0, 1, t * 2) : 0.5 + 0.5 * ss(0, 1, t * 2 - 1);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',') + ')'; };
  const cycle = HOLD[0] + MOVE + HOLD[1] + MOVE;

  const cv = document.createElement('canvas');
  cv.className = 'nvc-hero_dots';
  cv.setAttribute('aria-hidden', 'true');
  el.appendChild(cv);
  const c = cv.getContext('2d');
  if (!c) { cv.remove(); return; }
  let d = sets[0], r = 1, W = 0, H = 0, sc = 1, ox = 0, oy = 0, time = 0, drawn = '';
  const n = Math.max(...sets.map(set => set.move[0].length));
  const delay = Array.from({ length: n }, (_, i) => rnd(i) * 0.45);
  const dir = Array.from({ length: n }, (_, i) => rnd(i + 7.3) * 6.283);
  const far = Array.from({ length: n }, (_, i) => 0.35 + 0.65 * rnd(i + 5.7));

  /* где мы в цикле: from — поза, из которой идём, p — доля перехода (0 — поза стоит) */
  const state = () => {
    if (reduce) return { from: 1, p: 0 };
    const t = time % cycle;
    if (t < HOLD[0]) return { from: 0, p: 0 };
    if (t < HOLD[0] + MOVE) return { from: 0, p: (t - HOLD[0]) / MOVE };
    if (t < HOLD[0] + MOVE + HOLD[1]) return { from: 1, p: 0 };
    return { from: 1, p: (t - HOLD[0] - MOVE - HOLD[1]) / MOVE };
  };
  const X = x => ox + (x - d.box[0]) * sc, Y = y => oy + (y - d.box[1]) * sc;
  const dots = (pts, look) => {
    if (!pts.length) return;
    c.fillStyle = look[0]; c.globalAlpha = look[1];
    c.beginPath();
    for (const [x, y] of pts) { c.moveTo(X(x) + r, Y(y)); c.arc(X(x), Y(y), r, 0, 6.283); }
    c.fill();
  };
  const draw = () => {
    const { from, p } = state();
    const mark = p === 0 ? 'hold' + from : '';
    if (mark && mark === drawn) return;
    drawn = mark;
    c.clearRect(0, 0, W, H);
    dots(d.room, COLORS.room);
    dots(d.still || [], COLORS.move);          /* неподвижные части фигур (стул, ноги): цвет людей */
    dots(d.you, COLORS.you);
    const A = d.move[from], B = d.move[1 - from], cut = d.accentFrom;
    /* цвет акцента: к позе «после» точки моста наливаются фиолетовым, обратно — гаснут */
    const k = from === 0 ? ss(0.45, 1, p) : 1 - ss(0, 0.55, p);
    const layers = [[0, cut, COLORS.move[0]], [cut, A.length, p === 0 ? (from === 1 ? COLORS.accent[0] : COLORS.move[0]) : mix(COLORS.move[0], COLORS.accent[0], k)]];
    for (const [i0, i1, color] of layers) {
      if (i1 <= i0) continue;
      c.fillStyle = color; c.globalAlpha = 1;
      c.beginPath();
      for (let i = i0; i < i1; i++) {
        let x = A[i][0], y = A[i][1];
        if (p > 0) {
          const q = ease(Math.min(1, Math.max(0, p * 1.45 - delay[i])));
          const off = Math.sin(Math.PI * q) * SCATTER * d.box[2] * far[i];
          x += (B[i][0] - x) * q + Math.cos(dir[i]) * off;
          y += (B[i][1] - y) * q + Math.sin(dir[i]) * off;
        }
        c.moveTo(X(x) + r, Y(y)); c.arc(X(x), Y(y), r, 0, 6.283);
      }
      c.fill();
    }
    c.globalAlpha = 1;
  };
  const resize = () => {
    const rect = cv.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = rect.width; H = rect.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* вписать рисунок целиком и поставить по центру рамки */
    sc = Math.min(W / sets[0].box[2], H / sets[0].box[3]);
    /* самый густой набор, у которого точки на экране не ближе GAP; если такого нет — самый редкий */
    d = sets.find(set => set.step * sc >= GAP) || sets[sets.length - 1];
    r = Math.min(R[1], Math.max(R[0], DOT * d.step * sc));
    ox = (W - d.box[2] * sc) / 2; oy = (H - d.box[3] * sc) / 2;
    drawn = '';
    draw();
  };
  let raf = 0, running = false, visible = false, last = 0;
  const frame = now => {
    if (!running) return;
    time += Math.min(0.05, (now - last) / 1000 || 0); last = now;
    draw();
    raf = requestAnimationFrame(frame);
  };
  const go = () => { if (reduce || running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? go() : stop(); }, { threshold: 0.05 }).observe(el);
  else { visible = true; go(); }
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : go(); });
  resize();
})();
