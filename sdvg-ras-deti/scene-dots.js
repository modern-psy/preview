/* ---------- Первый экран: сцена «Кубики на столе» из точек ----------
   Движок сцены /battle-trauma-ptsd (а там — /sexology, /teoriya-privyazannosti и /ifs), сцена своя.
   Холст встаёт в .neurodev-hero_scene, размер и место сцены задаёт page.css (раздел 1).

   Что на холсте. Слева детский специалист в кресле с опросником на коленях — сиреневая («вы»), стоит.
   В середине детский столик, справа мальчик лет семи. У него две позы: вскочил со стульчика, рука вверх,
   кубики раскиданы по полу; сидит за столиком и спокойно строит башню из тех же кубиков.
   Между позами фигура рассыпается на перемешанные точки, они на миг повисают облаком и собираются
   во второй позе; кубики перелетают с пола на столик. Поза «строит башню» стоит дольше: это итог.
   Столик белый, как мальчик, и стоит целиком: двигаются только мальчик, его стульчик и кубики. Пола нет
   (правки Дарьи 18.12.2026: без линии пола, столик белым и неподвижным, ножки и стойки стульчика прямые,
   к туфле специалиста ничего не летит; что для этого сделано при сборке точек — README лендинга).

   Откуда точки. scene-dots-data.js собран скриптом scene-src/build_dots.py из двух сгенерированных рисунков
   (README лендинга, «Сцена первого экрана»): точки стоят по линиям рисунка с ровным шагом, у каждой точки
   мальчика самый короткий путь между позами, перемешивание по дороге тоже заложено при сборке.
   Два набора: lg для планшета и компьютера, sm (точек меньше) для телефона. Координаты в единицах сцены,
   рамка сцены — поле box (пропорция 2.1804, её держит page.css).

   Рисует только пока первый экран на экране и вкладка открыта, и только во время перехода: пока поза стоит,
   холст не перерисовывается. При «уменьшить движение» — одна поза «строит башню». Анимируется только холст,
   без фильтров и размытия (правила Safari).

   ✏️ Можно править: STEPS (поза и сколько секунд она стоит), MOVE (сколько длится переход),
   SCATTER (как далеко точки разлетаются), R и яркость слоёв в DOT. Цвета — переменные --dot и --dot-accent
   у .neurodev-hero в page.css. */
(() => {
  const scene = document.querySelector('[data-scene]');
  if (!scene) return;
  const card = scene.closest('.neurodev-hero_card') || scene;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Сюжет: вскочил, кубики на полу → рассыпался и собрался за столиком → строит башню, стоит подольше → снова вскочил.
     Число — сколько секунд поза стоит; между позами переход MOVE */
  const STEPS = [
    ['restless', 2.8],                                /* вскочил со стульчика, кубики раскиданы */
    ['calm', 4.4]                                     /* сидит за столиком и строит башню */
  ];
  const MOVE = 2.4;                                   /* переход: рассыпался, повисел облаком, собрался; секунды */
  const SCATTER = 0.025;                              /* как далеко разлетаются точки, доля ширины сцены */
  /* радиус точки в px (lg / sm) и непрозрачность. Радиус у всех слоёв один, как на /sexology:
     разный размер точек выглядит пёстро. Столик такой же белый и яркий, как мальчик */
  const R = [0.95, 0.8];
  const cs = getComputedStyle(card);
  const white = 'rgb(' + (cs.getPropertyValue('--dot').trim() || '230, 229, 235') + ')';
  const lilac = cs.getPropertyValue('--dot-accent').trim() || '#a993f0';
  const DOT = {
    room:  { r: R, a: 1, color: white },            /* столик: стоит */
    you:   { r: R, a: 1, color: lilac },            /* специалист */
    child: { r: R, a: 1, color: white }             /* мальчик, его стульчик и кубики: движутся */
  };

  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const cycle = STEPS.reduce((sum, st) => sum + st[1] + MOVE, 0);

  const all = window.neurodevSceneDots;                           /* точки из scene-dots-data.js (подключён раньше) */
  if (!all || !all.lg || !all.sm) return;                    /* нет данных: сцена пустая, страница работает */

  const cv = document.createElement('canvas');
  cv.className = 'neurodev-hero_dots';
  scene.appendChild(cv);
  const c = cv.getContext('2d');
  if (!c) { cv.remove(); return; }
  let d = all.lg, small = 0, W = 0, H = 0, sc = 1, time = 0, drawnKey = '';
  const poseIndex = name => d.poses.indexOf(name);
  const nMax = Math.max(all.lg.child[0].length, all.sm.child[0].length);
  const delay = Array.from({ length: nMax }, (_, i) => rnd(i) * 0.45);
  const dir = Array.from({ length: nMax }, (_, i) => rnd(i + 7.3) * 6.283);
  const far = Array.from({ length: nMax }, (_, i) => 0.35 + 0.65 * rnd(i + 5.7));   /* у каждой точки свой разлёт */
  /* ход точки: разгон, остановка в облаке посередине, снова разгон к новой позе */
  const ease = t => t < 0.5 ? 0.5 * ss(0, 1, t * 2) : 0.5 + 0.5 * ss(0, 1, t * 2 - 1);

  /* где мы в цикле: поза a стоит (p = 0) или перетекает в позу b (p от 0 до 1) */
  const state = () => {
    if (reduce) return { a: poseIndex('calm'), b: poseIndex('calm'), p: 0 };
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
  /* неподвижный слой одним путём: столик, специалист */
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
    const A = d.child[a], B = d.child[b], look = DOT.child, r = look.r[small];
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
      c.moveTo(X(x) + r, Y(y)); c.arc(X(x), Y(y), r, 0, 6.283);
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
