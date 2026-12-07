/* Программа обучения (раздел 4 страницы): вкладки модулей и сцена из точек справа от них.
   Вариант Б, выбран Дарьей 07.12.2026 (черновики вариантов — program-variants.html, на страницу не идут).

   1. Вкладки: щелчок или стрелки, Home и End с клавиатуры, как у вкладок v1. Без скрипта видна первая вкладка.
   2. Сцена в стиле первого экрана: светлые точки — люди и рамки, фиолетовые — нити и отметки.
      Модуль 1 «складывается альянс»: люди сближаются, нити дотягиваются друг до друга, внизу заполняются три этапа.
      Модуль 2 «разрыв и восстановление»: нити с узлами рвутся и снова связываются.
      Итоговое задание: карточка кейса, в ней по очереди появляются три галочки — по трём пунктам задания.
      При смене вкладки точки рассыпаются и собираются в рисунок другого модуля.

   Сцена перерисовывается только во время перехода, пока стоит поза — холст не трогается. Не рисует, когда блок
   за пределами экрана или вкладка браузера скрыта. При «уменьшить движение» — одна поза на модуль, без переходов.
   Анимируется только холст, без фильтров и размытия (правила Safari). Холст встаёт в [data-program-scene].

   ✏️ Можно править: SCENES (сколько секунд стоит каждая поза), MOVE (длительность переходов), DOT (размер и цвет точек).
   ⛔ Не трогать: рамку сцены W × H — под неё сделана пропорция 3:2 в page.css. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- 1. Рисунки сцен ----------
     Сцена — рамка 480 × 320 условных единиц (пропорция 3:2, как .alyans-program_scene в page.css). Каждая поза — два набора точек:
     L — светлые (люди, рамки), V — фиолетовые (нити, узлы, отметки). У точки есть прозрачность: 0 — точка спрятана. */
  const W = 480, H = 320;
  const STEP = { L: 5, V: 3.6 };                      /* шаг между точками по линии */
  const newSet = () => ({ L: { x: [], y: [], a: [] }, V: { x: [], y: [], a: [] } });
  const add = (o, x, y, a = 1) => { o.x.push(x); o.y.push(y); o.a.push(a); };

  function arc(o, cx, cy, r, a0, a1, step, closed, a) {
    const n = Math.max(1, Math.round(Math.abs(a1 - a0) * r / step));
    const last = closed ? n - 1 : n;
    for (let i = 0; i <= last; i++) { const t = a0 + (a1 - a0) * i / n; add(o, cx + r * Math.cos(t), cy + r * Math.sin(t), a); }
  }
  const ring = (o, cx, cy, r, step, a) => arc(o, cx, cy, r, -Math.PI / 2, Math.PI * 1.5, step, true, a);
  function line(o, x0, y0, x1, y1, step, a) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let i = 0; i <= n; i++) add(o, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, a);
  }
  const quadAt = (q, t) => {
    const u = 1 - t;
    return [u * u * q[0] + 2 * u * t * q[2] + t * t * q[4], u * u * q[1] + 2 * u * t * q[3] + t * t * q[5]];
  };
  /* кривая через три точки q = [x0, y0, контроль x, контроль y, x1, y1]; skip — пропустить точки возле узла */
  function quad(o, q, step, skip) {
    let len = 0, prev = quadAt(q, 0);
    for (let k = 1; k <= 24; k++) { const p = quadAt(q, k / 24); len += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i <= n; i++) { const p = quadAt(q, i / n); if (!skip || !skip(p[0], p[1])) add(o, p[0], p[1]); }
  }
  function roundRect(o, x, y, w, h, r, step, a) {
    line(o, x + r, y, x + w - r, y, step, a);
    arc(o, x + w - r, y + r, r, -Math.PI / 2, 0, step, false, a);
    line(o, x + w, y + r + step, x + w, y + h - r, step, a);
    arc(o, x + w - r, y + h - r, r, 0, Math.PI / 2, step, false, a);
    line(o, x + w - r - step, y + h, x + r, y + h, step, a);
    arc(o, x + r, y + h - r, r, Math.PI / 2, Math.PI, step, false, a);
    line(o, x, y + h - r - step, x, y + r, step, a);
    arc(o, x + r, y + r, r, Math.PI, Math.PI * 1.5, step, false, a);
  }

  /* Человек: голова-кольцо и плечи-дуга. Нити выходят из плеч на трёх высотах (углы TH) */
  const HEAD_Y = 92, BODY_Y = 196, HEAD_R = 24, BODY_R = 66;
  const TH = [1.0, 0.6, 0.2];
  function person(o, cx) {
    ring(o, cx, HEAD_Y, HEAD_R, STEP.L);
    arc(o, cx, BODY_Y, BODY_R, Math.PI, Math.PI * 2, STEP.L, false);
  }
  const anchor = (cx, side, k) => [cx + side * BODY_R * Math.cos(TH[k]), BODY_Y - BODY_R * Math.sin(TH[k])];
  function knot(o, x, y) { ring(o, x, y, 5.4, 3, 1); add(o, x, y); }
  /* нить между людьми, с узлом посередине или без */
  function bond(o, ax, bx, k, withKnot) {
    const [x0, y0] = anchor(ax, 1, k), [x1, y1] = anchor(bx, -1, k);
    const q = [x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 + 16, x1, y1];
    const [mx, my] = quadAt(q, 0.5);
    quad(o, q, STEP.V, withKnot ? (x, y) => Math.hypot(x - mx, y - my) < 8.5 : null);
    if (withKnot) knot(o, mx, my);
  }
  /* короткий свободный конец нити: тянется к другому человеку и провисает */
  function looseEnd(o, px, side, k, len) {
    const [x0, y0] = anchor(px, side, k);
    quad(o, [x0, y0, x0 + side * len * 0.6, y0 + 1, x0 + side * len, y0 + len * 0.3], STEP.V);
  }
  /* порванная нить: от каждого человека остаётся половина, она провисает; посередине пустота */
  function broken(o, ax, bx, k) {
    const [x0, y0] = anchor(ax, 1, k), [x1, y1] = anchor(bx, -1, k), len = x1 - x0, dy = 28 + 5 * k;
    quad(o, [x0, y0, x0 + len * 0.26, y0 + 2, x0 + len * 0.35, y0 + dy], STEP.V);
    quad(o, [x1, y1, x1 - len * 0.26, y1 + 2, x1 - len * 0.35, y1 + dy], STEP.V);
  }
  /* три этапа внизу: светлые кольца, заполненные — с фиолетовой серединой (у незаполненных она спрятана) */
  function stages(s, filled) {
    for (let i = 0; i < 3; i++) {
      const x = 210 + 30 * i, y = 266, on = i < filled ? 1 : 0;
      ring(s.L, x, y, 8, 3.8, 1);
      add(s.V, x, y, on); ring(s.V, x, y, 3.6, 2.4, on);
    }
  }

  /* Модуль 1: люди сближаются, нити дотягиваются, этапы заполняются */
  function module1(step) {
    const s = newSet();
    const gap = [140, 132, 124][step];                /* от центра сцены до человека */
    const ax = 240 - gap, bx = 240 + gap;
    person(s.L, ax); person(s.L, bx);
    stages(s, step + 1);
    for (let k = 0; k < 3; k++) {
      const joined = step === 2 || (step === 1 && k === 1);
      if (joined) bond(s.V, ax, bx, k, step === 2);
      else { looseEnd(s.V, ax, 1, k, 22 + 5 * k); looseEnd(s.V, bx, -1, k, 30 - 3 * k); }
    }
    return s;
  }
  /* Модуль 2: связь с узлами ↔ разрыв */
  function module2(rupture) {
    const s = newSet();
    const ax = rupture ? 104 : 116, bx = rupture ? 376 : 364;
    person(s.L, ax); person(s.L, bx);
    for (let k = 0; k < 3; k++) rupture ? broken(s.V, ax, bx, k) : bond(s.V, ax, bx, k, true);
    return s;
  }
  /* Итоговое задание: карточка кейса — пара с нитью, две строки текста, три пункта с галочками */
  function finalTask(checks) {
    const s = newSet();
    roundRect(s.L, 84, 26, 312, 270, 18, 6.5);
    for (const cx of [130, 190]) { ring(s.L, cx, 70, 9, 4.2); arc(s.L, cx, 106, 19, Math.PI, Math.PI * 2, 4.4, false); }
    line(s.L, 236, 70, 356, 70, 5); line(s.L, 236, 92, 318, 92, 5);
    const q = [146, 94, 160, 101, 174, 94];
    quad(s.V, q, 3.6, (x, y) => Math.hypot(x - 160, y - 97.5) < 5); knot(s.V, 160, 97.5);
    const rows = [154, 200, 246], ends = [350, 322, 340];
    rows.forEach((y, i) => {
      roundRect(s.L, 110, y - 10, 20, 20, 5, 4.4);
      line(s.L, 146, y, ends[i], y, 5);
      const on = i < checks ? 1 : 0;
      /* галочка: короткий штрих вниз и длинный вверх */
      const tick = newSet().V;
      line(tick, 114, y, 119, y + 5, 2.4); line(tick, 121.4, y + 2.6, 128, y - 5, 2.4);
      for (let j = 0; j < tick.x.length; j++) add(s.V, tick.x[j], tick.y[j], on);
    });
    return s;
  }

  /* Позы каждого модуля: сколько секунд стоит поза; still — поза для режима «уменьшить движение» */
  const SCENES = [
    { poses: [module1(0), module1(1), module1(2)], hold: [2.2, 2.2, 3.6], still: 2 },
    { poses: [module2(false), module2(true)], hold: [3.2, 2.6], still: 0 },
    { poses: [finalTask(0), finalTask(1), finalTask(2), finalTask(3)], hold: [1.4, 1.1, 1.1, 3.4], still: 3 }
  ];
  const MOVE = { pose: 1.3, loop: 1.8, tab: 1.7, intro: 1.9 };   /* переходы, секунды */
  const SCATTER = { pose: 7, loop: 26, tab: 38 };                /* как далеко разлетаются точки, единиц сцены */
  const DOT = {
    L: { r: [1.35, 0.9], a: 0.9, color: '#e6e5eb' },             /* радиус в px: сцена шире 420 px / уже */
    V: { r: [1.55, 1.05], a: 1, color: '#a993f0' }
  };

  /* Число точек у всех поз одинаковое: недостающие — спрятанные копии настоящих точек.
     При переходе такая точка выплывает из настоящей или растворяется в ней */
  const N = { L: 0, V: 0 };
  SCENES.forEach(sc => sc.poses.forEach(p => { N.L = Math.max(N.L, p.L.x.length); N.V = Math.max(N.V, p.V.x.length); }));
  SCENES.forEach(sc => sc.poses = sc.poses.map(p => {
    const out = {};
    for (const g of ['L', 'V']) {
      const src = p[g], n = src.x.length, x = new Float32Array(N[g]), y = new Float32Array(N[g]), a = new Float32Array(N[g]);
      for (let i = 0; i < N[g]; i++) {
        const j = i < n ? i : Math.floor(rnd(i * 1.7 + (g === 'L' ? 3 : 9)) * n);
        x[i] = src.x[j]; y[i] = src.y[j]; a[i] = i < n ? src.a[j] : 0;
      }
      out[g] = { x, y, a };
    }
    return out;
  }));
  /* у каждой точки свой разлёт, направление, задержка и размер */
  const per = g => Array.from({ length: N[g] }, (_, i) => ({
    dir: rnd(i + (g === 'L' ? 1.3 : 7.9)) * Math.PI * 2,
    far: 0.35 + 0.65 * rnd(i + (g === 'L' ? 5.7 : 2.2)),
    delay: rnd(i + (g === 'L' ? 11.1 : 4.4)) * 0.3,
    size: 0.8 + 0.45 * rnd(i + (g === 'L' ? 3.1 : 8.6))
  }));
  const PER = { L: per('L'), V: per('V') };


  /* ---------- 2. Сцена на холсте ---------- */
  function createScene(host) {
    const cv = document.createElement('canvas');
    host.appendChild(cv);
    const c = cv.getContext('2d');
    if (!c) { cv.remove(); return null; }
    const make = () => ({ L: { x: new Float32Array(N.L), y: new Float32Array(N.L), a: new Float32Array(N.L) },
                          V: { x: new Float32Array(N.V), y: new Float32Array(N.V), a: new Float32Array(N.V) } });
    const cur = make(), from = make();
    let to = null, t0 = 0, dur = 1, spread = 0, raf = 0, timer = 0;
    let mod = 0, pi = 0, started = false, onScreen = false, w = 0, h = 0, dpr = 1;

    const copy = (dst, src) => { for (const g of ['L', 'V']) { dst[g].x.set(src[g].x); dst[g].y.set(src[g].y); dst[g].a.set(src[g].a); } };

    function resize() {
      w = host.clientWidth; h = host.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      draw();
    }
    function draw() {
      if (!w || !h) return;
      const k = w / W;
      c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      c.clearRect(0, 0, W, H);
      const small = w < 420 ? 1 : 0;
      for (const g of ['L', 'V']) {
        const st = DOT[g], p = cur[g], pp = PER[g], r = st.r[small] / k;
        c.fillStyle = st.color;
        c.globalAlpha = st.a;
        c.beginPath();
        for (let i = 0; i < N[g]; i++) {
          if (p.a[i] < 0.995) continue;
          const rr = r * pp[i].size;
          c.moveTo(p.x[i] + rr, p.y[i]); c.arc(p.x[i], p.y[i], rr, 0, Math.PI * 2);
        }
        c.fill();
        for (let i = 0; i < N[g]; i++) {
          const a = p.a[i];
          if (a < 0.01 || a >= 0.995) continue;
          c.globalAlpha = st.a * a;
          c.beginPath(); c.arc(p.x[i], p.y[i], r * pp[i].size, 0, Math.PI * 2); c.fill();
        }
      }
      c.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0;
      const t = clamp01((now - t0) / dur);
      for (const g of ['L', 'V']) {
        const f = from[g], d = to[g], p = cur[g], pp = PER[g];
        for (let i = 0; i < N[g]; i++) {
          const e = ease(clamp01((t - pp[i].delay) / 0.7));
          const bump = Math.sin(Math.PI * e) * spread * pp[i].far;
          p.x[i] = f.x[i] + (d.x[i] - f.x[i]) * e + Math.cos(pp[i].dir) * bump;
          p.y[i] = f.y[i] + (d.y[i] - f.y[i]) * e + Math.sin(pp[i].dir) * bump;
          p.a[i] = f.a[i] + (d.a[i] - f.a[i]) * e;
        }
      }
      draw();
      if (t < 1) raf = requestAnimationFrame(frame);
      else { to = null; schedule(); }
    }
    function go(pose, seconds, sc) {
      copy(from, cur); to = pose; t0 = performance.now(); dur = seconds * 1000; spread = sc;
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function schedule() {
      clearTimeout(timer);
      if (reduce || !onScreen || document.hidden || to) return;
      timer = setTimeout(next, SCENES[mod].hold[pi] * 1000);
    }
    function next() {
      const sc = SCENES[mod], np = (pi + 1) % sc.poses.length, loop = np === 0 && sc.poses.length > 2;
      pi = np;
      go(sc.poses[pi], loop ? MOVE.loop : MOVE.pose, loop ? SCATTER.loop : SCATTER.pose);
    }
    /* первое появление на экране: точки собираются из облака */
    function start() {
      started = true;
      const target = SCENES[mod].poses[pi];
      if (reduce) { copy(cur, target); draw(); return; }
      for (const g of ['L', 'V']) {
        for (let i = 0; i < N[g]; i++) {
          const t = rnd(i + (g === 'L' ? 21.7 : 33.1)) * Math.PI * 2, rr = 40 + 110 * Math.sqrt(rnd(i + 17.3));
          cur[g].x[i] = W / 2 + Math.cos(t) * rr; cur[g].y[i] = H / 2 + Math.sin(t) * rr * 0.7; cur[g].a[i] = 0;
        }
      }
      go(target, MOVE.intro, 10);
    }
    /* выбрали другой модуль: точки рассыпаются и собираются в его сцену */
    function show(m) {
      clearTimeout(timer);
      mod = m; pi = reduce ? SCENES[m].still : 0;
      if (!started) return;
      if (reduce) { copy(cur, SCENES[m].poses[pi]); draw(); return; }
      go(SCENES[m].poses[pi], MOVE.tab, SCATTER.tab);
    }

    pi = reduce ? SCENES[0].still : 0;
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize);
    resize();
    if (reduce || !('IntersectionObserver' in window)) { onScreen = true; start(); }
    else {
      new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        if (!onScreen) { clearTimeout(timer); return; }
        if (!started) start(); else schedule();
      }, { threshold: 0.25 }).observe(host);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else schedule(); });
    return { show };
  }


  /* ---------- 3. Вкладки ---------- */
  document.querySelectorAll('[data-program-tabs]').forEach(root => {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
    const host = root.querySelector('[data-program-scene]');
    const scene = host ? createScene(host) : null;
    let current = Math.max(0, tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'));

    function select(i, focus) {
      if (i === current) { if (focus) tabs[i].focus(); return; }
      tabs.forEach((t, j) => {
        const on = j === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
      });
      const panel = panels[i];
      if (!reduce) {
        panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering');
        panel.addEventListener('animationend', () => panel.classList.remove('is-entering'), { once: true });
      }
      if (focus) tabs[i].focus();
      current = i;
      if (scene) scene.show(i);
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(i, false));
      t.addEventListener('keydown', e => {
        const last = tabs.length - 1;
        const map = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1, ArrowUp: current - 1, Home: 0, End: last };
        if (!(e.key in map)) return;
        e.preventDefault();
        select((map[e.key] + tabs.length) % tabs.length, true);
      });
    });
  });
})();
