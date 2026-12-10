/* ---------- Первый экран: сцена «Консультация пары» из точек ----------
   Движок сцены /teoriya-privyazannosti (а там — по образцу /ifs), упрощён под эту сцену.
   Холст встаёт в .sexo-hero_scene, размер и место сцены задаёт page.css (раздел 1).

   Что на холсте. Кабинет (кресло психолога, столик, диван) нарисован мелкими точками,
   приглушён и стоит. Психолог в кресле — сиреневый («вы»), тоже стоит. У пары на диване две позы:
   сидят, отвернувшись друг от друга, и сидят, повернувшись друг к другу и держась за руки. Между позами
   пара рассыпается на перемешанные точки, они на миг повисают облаком и собираются во второй позе.
   В позе «вместе» сцена стоит дольше: это итог.

   Откуда точки. scene-dots-data.js собран скриптом из двух сгенерированных рисунков (README лендинга,
   «Сцена первого экрана»): точки стоят по линиям рисунка с ровным шагом. То, что совпадает в обеих позах
   (кабинет, психолог), — неподвижный слой; пара сопоставлена между позами (каждая точка знает, куда ей ехать,
   путь самый короткий). Часть точек меняется целями местами (MIX), поэтому по дороге пара перемешивается,
   а не просто сдвигается.
   Два набора: lg для планшета и компьютера, sm (точек меньше) для телефона. Координаты в единицах сцены,
   рамка сцены — поле box (пропорция 2.3457, её держит page.css).

   Рисует только пока первый экран на экране и вкладка открыта, и только во время перехода: пока поза стоит,
   холст не перерисовывается. При «уменьшить движение» — одна поза «вместе». Анимируется только холст,
   без фильтров и размытия (правила Safari).

   ✏️ Можно править: STEPS (поза и сколько секунд она стоит), MOVE (сколько длится переход),
   SCATTER (как далеко точки разлетаются), MIX (сколько точек перемешивается), DOT (размер и яркость точек). */
(() => {
  const scene = document.querySelector('[data-scene]');
  if (!scene) return;
  const card = scene.closest('.sexo-hero_card') || scene;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Сюжет: отвернулись → рассыпались и собрались вместе → постояли подольше → снова отвернулись.
     Число — сколько секунд поза стоит; между позами переход MOVE */
  const STEPS = [
    ['apart', 2.8],                                   /* отвернулись друг от друга */
    ['together', 4.4]                                 /* повернулись друг к другу, держатся за руки */
  ];
  const MOVE = 2.4;                                   /* переход: рассыпались, повисели облаком, собрались; секунды */
  const SCATTER = 0.035;                              /* как далеко разлетаются точки, доля ширины сцены */
  const MIX = 0.5;                                    /* доля точек, которые меняются целями: 0 — пара сдвигается, 1 — всё вперемешку */
  /* радиус точки в px (lg / sm) и непрозрачность; у пары каждая точка ещё в 0.75–1.3 раза больше или меньше */
  const DOT = {
    room: { r: [0.65, 0.55], a: 0.42, color: '#e6e5eb' },
    you:  { r: [1.05, 0.85], a: 1, color: '#a993f0' },
    pair: { r: [1.1, 0.85], a: 1, color: '#e6e5eb' }
  };

  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const cycle = STEPS.reduce((sum, st) => sum + st[1] + MOVE, 0);

  const all = window.sexoSceneDots;                          /* точки из scene-dots-data.js (подключён раньше) */
  if (!all || !all.lg || !all.sm) return;                    /* нет данных: сцена пустая, страница работает */

  const cv = document.createElement('canvas');
  cv.className = 'sexo-hero_dots';
  scene.appendChild(cv);
  const c = cv.getContext('2d');
  if (!c) { cv.remove(); return; }
  let d = all.lg, small = 0, W = 0, H = 0, sc = 1, time = 0, drawnKey = '';
  const poseIndex = name => d.poses.indexOf(name);
  const nMax = Math.max(all.lg.pair[0].length, all.sm.pair[0].length);
  const delay = Array.from({ length: nMax }, (_, i) => rnd(i) * 0.45);
  const dir = Array.from({ length: nMax }, (_, i) => rnd(i + 7.3) * 6.283);
  const far = Array.from({ length: nMax }, (_, i) => 0.35 + 0.65 * rnd(i + 5.7));   /* у каждой точки свой разлёт */
  const size = Array.from({ length: nMax }, (_, i) => 0.75 + 0.55 * rnd(i + 3.1));
  /* перемешивание: во второй позе часть точек меняется местами (одинаково при каждом показе).
     Точка i в позе k стоит в pair[k][i], поэтому переход туда и обратно идёт по тем же парам */
  for (const set of [all.lg, all.sm]) {
    const n = set.pair[0].length;
    for (let k = 1; k < set.pair.length; k++) {
      const pose = set.pair[k].slice();
      for (let i = 0; i < n; i++) {
        if (rnd(i + 11.1 + k) < MIX) {
          const j = Math.floor(rnd(i + 19.7 + k) * n);
          [pose[i], pose[j]] = [pose[j], pose[i]];
        }
      }
      set.pair[k] = pose;
    }
  }
  /* ход точки: разгон, остановка в облаке посередине, снова разгон к новой позе */
  const ease = t => t < 0.5 ? 0.5 * ss(0, 1, t * 2) : 0.5 + 0.5 * ss(0, 1, t * 2 - 1);

  /* где мы в цикле: поза a стоит (p = 0) или перетекает в позу b (p от 0 до 1) */
  const state = () => {
    if (reduce) return { a: poseIndex('together'), b: poseIndex('together'), p: 0 };
    let t = time % cycle;
    for (let s = 0; s < STEPS.length; s++) {
      const a = poseIndex(STEPS[s][0]), b = poseIndex(STEPS[(s + 1) % STEPS.length][0]);
      if (t < STEPS[s][1]) return { a, b, p: 0 };
      t -= STEPS[s][1];
      if (t < MOVE) return { a, b, p: t / MOVE };
      t -= MOVE;
    }
    return { a: 0, b: 0, p: 0 };
  };

  const X = x => (x - d.box[0]) * sc, Y = y => (y - d.box[1]) * sc;
  /* неподвижный слой одним путём: кабинет и психолог */
  const drawStatic = (pts, look) => {
    const r = look.r[small];
    c.fillStyle = look.color;
    c.globalAlpha = look.a;
    c.beginPath();
    for (const [x, y] of pts) { c.moveTo(X(x) + r, Y(y)); c.arc(X(x), Y(y), r, 0, 6.283); }
    c.fill();
  };

  const draw = () => {
    const { a, b, p } = state();
    const key = p === 0 ? 'hold-' + a : '';
    if (key && key === drawnKey) return;          /* поза стоит и уже нарисована: холст не трогаем */
    drawnKey = key;
    c.clearRect(0, 0, W, H);
    drawStatic(d.room, DOT.room);
    drawStatic(d.you, DOT.you);
    const A = d.pair[a], B = d.pair[b], look = DOT.pair, r = look.r[small];
    c.fillStyle = look.color; c.globalAlpha = look.a;
    c.beginPath();
    for (let i = 0; i < A.length; i++) {
      let x = A[i][0], y = A[i][1];
      if (p > 0) {
        const q = ease(Math.min(1, Math.max(0, p * 1.45 - delay[i])));   /* у каждой точки своя задержка (как на /ifs) */
        const off = Math.sin(Math.PI * q) * SCATTER * d.box[2] * far[i];  /* посередине пути точка дальше всего от линии */
        x += (B[i][0] - x) * q + Math.cos(dir[i]) * off;
        y += (B[i][1] - y) * q + Math.sin(dir[i]) * off;
      }
      const R = r * size[i];
      c.moveTo(X(x) + R, Y(y)); c.arc(X(x), Y(y), R, 0, 6.283);
    }
    c.fill();
    c.globalAlpha = 1;
  };

  const resize = () => {
    const rect = cv.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = rect.width; H = rect.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    small = W < 400 ? 1 : 0;                              /* телефон: набор sm, точек меньше */
    d = small ? all.sm : all.lg;
    sc = W / d.box[2];
    drawnKey = '';
    draw();
  };

  let raf = 0, running = false, visible = false, last = 0;
  const frame = now => {
    if (!running) return;
    time += Math.min(0.05, (now - last) / 1000 || 0); last = now;
    draw();
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (reduce || running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible ? start() : stop();
  }, { threshold: 0.05 }).observe(card);
  else { visible = true; start(); }
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  resize();
})();
