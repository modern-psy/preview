/* ---------- Первый экран /ifs: анимация «Встреча» на холсте ----------
   Сцена из точек (выбор Дарьи 03.12.2026, вариант F1): мужчина-защитник заслоняет девочку → отходит в сторону,
   взрослая присела и протягивает руку → девочка стоит и держит взрослую за руку, защитник спокойно рядом.
   Это путь IFS: договориться с защитником и дойти до изгнанника. Девочка — фиолетовая, всё остальное белое.

   Откуда точки. Три позы нарисованы в Higgsfield тонкой линией (копии в family/poses/), скрипт family/dots.py
   ставит точки по линиям рисунка с ровным шагом и сопоставляет их между позами. Результат — family/meeting-*.json:
   lg (шаг 6) для планшета и компьютера, sm (шаг 9, точек меньше) для телефона.
   Пересобрать: python3 family/dots.py family/meeting-lg.json 6 1-before.png 2-meet.png 3-after.png
   (на вход — картинки поз; webp из poses/ тоже подойдут).

   Анимация: поза стоит, потом точки перетекают в следующую позу (у каждой точки своя задержка).
   Свечения нет: на тёмном фоне оно выглядит грязным (правка Дарьи 03.12). Точки мелкие, плотные и разного размера,
   чтобы линии рисунка читались. Рисует только пока карточка на экране и вкладка открыта;
   при «уменьшить движение» — одна поза «держит за руку». Анимируется только холст (без фильтров и размытия),
   правила Safari соблюдены. От 1280 px рисунок стоит над плашкой лекции (она в правом нижнем углу). Здесь же пауза дорожки звука в плашке лекции, пока первый экран за экраном (is-offscreen).

   ✏️ Можно править: HOLDS (сколько секунд стоит каждая поза), MOVE (сколько длится переход), R (размер точек: компьютер, планшет, телефон). */

import meetingLg from './family/meeting-lg.json';
import meetingSm from './family/meeting-sm.json';

const HOLDS = [2.6, 2.6, 3.6];          /* защитник заслоняет, встреча, держит за руку */
const MOVE = 1.8;                       /* переход между позами, секунды */
const R = { lg: 1.15, md: 0.85, sm: 0.7 }; /* средний радиус точки, px; у каждой точки свой множитель 0.7–1.35.
   lg — компьютер, md — планшет (было 1.15), sm — телефон (было 0.95): точки слипались, правка Дарьи 04.12 */

const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

document.querySelectorAll('[data-hero-parts]').forEach(art => {
  const hero = art.closest('.ifsv-hero'), card = art.closest('.ifsv-hero_card'), cv = art.querySelector('canvas');
  const c = cv && cv.getContext ? cv.getContext('2d') : null;
  if (!c || !hero || !card) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, wide = false, textR = 0, white = '#ffffff', violet = '#a993f0';
  let d = meetingLg, sc = 1, ox = 0, oy = 0, rBase = R.lg, time = 0;
  const cycle = HOLDS.reduce((a, h) => a + h + MOVE, 0);
  const n = Math.max(meetingLg.groups.w[0].length + meetingLg.groups.v[0].length, meetingSm.groups.w[0].length + meetingSm.groups.v[0].length);
  const delay = Array.from({ length: n }, (_, i) => rnd(i) * 0.45);
  const dir = Array.from({ length: n }, (_, i) => rnd(i + 7.3) * 6.283);
  const size = Array.from({ length: n }, (_, i) => 0.7 + 0.65 * rnd(i + 3.1));
  const mask = x => wide ? 0.05 + 0.95 * ss(textR - 30, textR + 90, x) : 1;

  const draw = () => {
    c.clearRect(0, 0, W, H);
    /* где мы в цикле: поза k стоит (p = 0) или перетекает в k + 1 (p от 0 до 1) */
    const P = HOLDS.length;
    let t = time % cycle, k = 0, p = 0;
    if (reduce) k = P - 1;
    else {
      for (k = 0; k < P; k++) {
        if (t < HOLDS[k]) { p = 0; break; }
        t -= HOLDS[k];
        if (t < MOVE) { p = t / MOVE; break; }
        t -= MOVE;
      }
      if (k >= P) k = P - 1;
    }
    const k2 = (k + 1) % P;
    /* линия земли из точек */
    if (d.ground != null) {
      const y = oy + d.ground * sc, x0 = ox - d.w * sc * 0.06, x1 = ox + d.w * sc * 1.06;
      c.fillStyle = white;
      for (let x = x0; x <= x1; x += 6) { c.globalAlpha = 0.45 * mask(x); c.beginPath(); c.arc(x, y, rBase * 0.8, 0, 6.283); c.fill(); }
    }
    let i = 0;
    for (const key of ['w', 'v']) {
      const A = d.groups[key][k], B = d.groups[key][k2];
      c.fillStyle = key === 'v' ? violet : white;
      for (let j = 0; j < A.length; j++, i++) {
        let x = A[j][0], y = A[j][1];
        if (p > 0) {
          const q = ss(0, 1, p * 1.45 - delay[i]);           /* у каждой точки своя задержка, ход плавный */
          const lift = Math.sin(Math.PI * q) * 10 / sc;      /* по дороге точки чуть расходятся в стороны */
          x += (B[j][0] - x) * q + Math.cos(dir[i]) * lift;
          y += (B[j][1] - y) * q + Math.sin(dir[i]) * lift;
        }
        const X = ox + x * sc, Y = oy + y * sc;
        c.globalAlpha = (reduce ? 1 : 0.9 + 0.1 * Math.sin(time * 1.6 + dir[i])) * mask(X);
        c.beginPath(); c.arc(X, Y, rBase * size[i], 0, 6.283); c.fill();
      }
    }
    c.globalAlpha = 1;
  };

  const resize = () => {
    const r = cv.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    wide = getComputedStyle(art).position === 'absolute';
    const parts = [...card.querySelectorAll('.ifsv-hero_kicker, .ifsv-hero_title, .ifsv-hero_lead, .ifsv-hero_keys, .ifsv-hero_buttons')];
    textR = Math.max(0, ...parts.map(el => el.getBoundingClientRect().right)) - r.left;
    const small = !wide && W < 600;
    d = small ? meetingSm : meetingLg; rBase = small ? R.sm : wide ? R.lg : R.md;
    const free = W - textR - 48;
    /* от 1280 px в правом нижнем углу стоит плашка лекции: рисунок занимает поле над ней */
    const pr = card.querySelector('.ifsv-hero_promo');
    const promo = wide && pr && getComputedStyle(pr).position === 'absolute' ? pr : null;
    const top = wide ? H * 0.07 : H * 0.05;
    const bottom = promo ? promo.getBoundingClientRect().top - r.top - 28 : wide ? H * 0.93 : H * 0.95;
    const cx = wide ? textR + 24 + free / 2 : W / 2, cy = (top + bottom) / 2;
    const boxW = wide ? free * 0.94 : W * 0.92, boxH = bottom - top;
    sc = Math.min(boxW / d.w, boxH / d.h);
    ox = cx - d.w * sc / 2; oy = cy - d.h * sc / 2;
    const cs = getComputedStyle(hero);
    const dotRGB = cs.getPropertyValue('--dot').trim();
    if (dotRGB) white = 'rgb(' + dotRGB + ')';
    violet = cs.getPropertyValue('--dot-accent').trim() || violet;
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
    hero.classList.toggle('is-offscreen', !visible);
    visible ? start() : stop();
  }, { threshold: 0.05 }).observe(card);
  else { visible = true; start(); }
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  resize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
});
