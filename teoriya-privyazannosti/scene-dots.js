/* ---------- Первый экран: сцена «Прошлое за спиной» из точек (проба) ----------
   Включается только по адресу с ?scene=dots: /teoriya-privyazannosti/?scene=dots (идея Дарьи 04.12.2026,
   по образцу анимации на /ifs). Без этого на странице остаётся сцена из векторных слоёв, этот файл ничего не делает.

   Что на холсте. Прихожая (вешалка, полка с ботинками, зеркало, дверь) нарисована мелкими плотными точками,
   приглушена и стоит. Взрослая (тоже приглушена) и девочка (фиолетовая) стоят. У мужчины три позы, как три
   позы на /ifs: отвернулся, смотрит на неё, держит её за руку. Поза стоит, потом точки медленно перетекают
   в следующую (переход 1,8 с, у каждой точки своя задержка), поэтому поворот и протянутая рука получаются
   плавными, без промежуточных кадров (правка Дарьи 04.12.2026: нужна плавность, как на /ifs).
   Сюжет — один разворот: обернулся, дал руку, отпустил и отвернулся (правка Дарьи 04.12.2026: два поворота
   подряд лишние).
   Там, где мужчина закрывает прихожую или взрослую, их точки гаснут, иначе фон просвечивал бы сквозь него.

   Откуда точки. img/scene-dots.json собран скриптом из тех же рисунков, что и векторные слои (README лендинга,
   «Сцена первого экрана»): точки стоят по линиям рисунка с ровным шагом и сопоставлены между позами мужчины
   (каждая точка знает, куда ей ехать, путь самый короткий).
   Два набора: lg для планшета и компьютера, sm (точек меньше) для телефона. Координаты в единицах сцены,
   рамка сцены — поле box.

   Рисует только пока первый экран на экране и вкладка открыта, и только во время перехода: пока поза стоит,
   холст не перерисовывается. При «уменьшить движение» — одна поза «держит за руку». Анимируется только холст,
   без фильтров и размытия (правила Safari).

   ✏️ Можно править: STEPS (поза и сколько секунд она стоит), MOVE (сколько длится переход),
   DOT (размер и яркость точек каждого слоя). */
(() => {
  if (new URLSearchParams(location.search).get('scene') !== 'dots') return;
  const scene = document.querySelector('[data-scene]');
  if (!scene) return;
  const card = scene.closest('.attach-hero_card') || scene;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Сюжет: отвернулся → обернулся → взял за руку → отпустил → снова отвернулся, и круг сначала.
     Число — сколько секунд поза стоит; между позами переход MOVE */
  const STEPS = [
    ['away', 3.0],                                    /* отвернулся */
    ['face', 0.6],                                    /* обернулся… */
    ['hold', 3.6],                                    /* …и взял за руку */
    ['face', 0.6]                                     /* отпустил; дальше отворачивается, круг сначала */
  ];
  const MOVE = 1.8;                                   /* переход между позами, секунды (как на /ifs) */
  /* радиус точки в px (lg / sm) и непрозрачность; у мужчины каждая точка ещё в 0.75–1.3 раза больше или меньше.
     На телефоне точек с 04.12.2026 больше (детальнее, по просьбе Дарьи), поэтому сами точки чуть мельче */
  const DOT = {
    hall:  { r: [0.6, 0.5], a: 0.42, color: '#e6e5eb' },
    adult: { r: [0.85, 0.7], a: 0.6, color: '#e6e5eb' },
    girl:  { r: [1.1, 0.85], a: 1, color: '#a993f0' },
    man:   { r: [1.1, 0.85], a: 1, color: '#e6e5eb' }
  };

  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const cycle = STEPS.reduce((sum, st) => sum + st[1] + MOVE, 0);

  fetch('img/scene-dots.json').then(r => r.json()).then(all => {
    const cv = document.createElement('canvas');
    cv.className = 'attach-hero_dots';
    scene.appendChild(cv);
    const c = cv.getContext('2d');
    if (!c) { cv.remove(); return; }
    let d = all.lg, small = 0, W = 0, H = 0, sc = 1, time = 0, drawnKey = '';
    const poseIndex = name => d.poses.indexOf(name);
    const nMax = Math.max(all.lg.man[0].length, all.sm.man[0].length);
    const delay = Array.from({ length: nMax }, (_, i) => rnd(i) * 0.45);
    const dir = Array.from({ length: nMax }, (_, i) => rnd(i + 7.3) * 6.283);
    const size = Array.from({ length: nMax }, (_, i) => 0.75 + 0.55 * rnd(i + 3.1));

    /* где мы в цикле: поза a стоит (p = 0) или перетекает в позу b (p от 0 до 1) */
    const state = () => {
      if (reduce) return { a: poseIndex('hold'), b: poseIndex('hold'), p: 0 };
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
    /* неподвижный слой: точки, которые видны и в позе a, и в позе b, рисуются одним путём;
       закрытые мужчиной гаснут или проявляются вместе с переходом */
    const drawStatic = (pts, look, a, b, p) => {
      const r = look.r[small];
      c.fillStyle = look.color;
      c.globalAlpha = look.a;
      c.beginPath();
      const partial = [];
      for (const [x, y, bits] of pts) {
        const va = (bits >> a) & 1 ? 0 : 1, vb = (bits >> b) & 1 ? 0 : 1;
        const v = va + (vb - va) * p;
        if (v >= 0.999) { c.moveTo(X(x) + r, Y(y)); c.arc(X(x), Y(y), r, 0, 6.283); }
        else if (v > 0.001) partial.push([x, y, v]);
      }
      c.fill();
      for (const [x, y, v] of partial) {
        c.globalAlpha = look.a * v;
        c.beginPath(); c.arc(X(x), Y(y), r, 0, 6.283); c.fill();
      }
    };

    const draw = () => {
      const { a, b, p } = state();
      const key = p === 0 ? 'hold-' + a : '';
      if (key && key === drawnKey) return;          /* поза стоит и уже нарисована: холст не трогаем */
      drawnKey = key;
      c.clearRect(0, 0, W, H);
      drawStatic(d.hall, DOT.hall, a, b, p);
      drawStatic(d.adult, DOT.adult, a, b, p);
      drawStatic(d.girl, DOT.girl, a, b, p);
      const A = d.man[a], B = d.man[b], look = DOT.man, r = look.r[small];
      c.fillStyle = look.color; c.globalAlpha = look.a;
      c.beginPath();
      for (let i = 0; i < A.length; i++) {
        let x = A[i][0], y = A[i][1];
        if (p > 0) {
          const q = ss(0, 1, p * 1.45 - delay[i]);          /* у каждой точки своя задержка, ход плавный (как на /ifs) */
          const lift = Math.sin(Math.PI * q) * 8 / sc;       /* по дороге точки чуть расходятся в стороны, до 8 px */
          x += (B[i][0] - x) * q + Math.cos(dir[i]) * lift;
          y += (B[i][1] - y) * q + Math.sin(dir[i]) * lift;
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

    scene.classList.add('is-dots');                         /* векторные слои прячутся (page.css, раздел 1) */
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visible ? start() : stop();
    }, { threshold: 0.05 }).observe(card);
    else { visible = true; start(); }
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
    resize();
  }).catch(() => {});                                       /* нет данных: остаётся векторная сцена */
})();
