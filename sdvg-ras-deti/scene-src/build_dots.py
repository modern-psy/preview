"""Два кадра (мальчик вскочил, кубики на полу / сидит за столом и строит башню) -> точки для scene-dots.js.
Скрипт по образцу /battle-trauma-ptsd (а там — /sexology), сцена своя: специалист с опросником и ребёнок.
usage: python3 build_dots.py OUT.js restless.png calm.png

room  — столик целиком из первого кадра (рамка TABLE, там его никто не заслоняет): стоит. Во втором кадре линии
        столика вырезаются, чтобы мальчик не тащил с собой куски ножек (правка Дарьи 18.12.2026: двигаются только
        мальчик и его стульчик). Линию пола из кадров вырезаем (FLOOR): сцена без пола;
you   — специалист в кресле с опросником из первого кадра: всё левее PSY_X и носок туфли (рамка SHOE), стоит.
        Светлые блики на ней, которые не прошли проверку на сиреневый, тоже идут к ней и рисуются сиреневым;
child — всё остальное: белые линии мальчика, его стульчика и кубиков из каждого кадра. Кубики сопоставлены
        отдельно от мальчика: с пола (рамка CUBES_A) они собираются в башню на столике (рамка CUBES_B).
        У каждой точки самый короткий путь; затем доля MIX точек меняется целями с соседями (не дальше NEAR
        ближайших), чтобы по дороге фигура перемешивалась, но не улетала через всю сцену.
Ножки и стойки стульчика нарисованы тремя линиями через 5 px (два края и штрих тени): точки скакали между ними,
и линии кривили. Поэтому каждый брусок из BARS заменён двумя прямыми краями (они подогнаны по рисунку), точки
на краях стоят с ровным шагом, как на ножках столика. Штрих тени убран."""
import sys, json, random
import numpy as np
from PIL import Image
from skimage.morphology import skeletonize
from scipy.optimize import linear_sum_assignment
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

out, fa, fb = sys.argv[1], sys.argv[2], sys.argv[3]

FLOOR = (594, 598)            # строки линии пола в кадрах (сама линия — 596–597, по краям сглаживание)
# Бруски стульчика: середина сверху (x, y), середина снизу (x, y), полуширина поиска краёв. Числа сняты с рисунка,
# точные края скрипт подгоняет сам. Сиденье и перекладины спинки — одиночные линии, их не трогаем
BARS = {
    'restless': [                             # стоит справа, наклонён
        ((849.5, 383), (833, 456), 7),        # левая стойка спинки
        ((911.5, 396), (891.5, 476), 7),      # правая стойка спинки
        ((886.5, 493), (884, 567), 7),        # задняя правая ножка
        ((781.5, 471), (762.5, 543), 7),      # передняя левая ножка
        ((828, 490), (816.5, 565), 9),        # передняя правая ножка (книзу уже)
    ],
    'calm': [                                 # стоит за мальчиком, вид сбоку
        ((681.5, 411), (670.5, 511), 7),      # стойка спинки
        ((668.5, 517), (673, 593), 8),        # задние ножки (две рядом — одним бруском)
        ((609.5, 516), (602.5, 593), 7),      # передняя ножка
    ],
}

def unfloor(w):
    """Убирает линию пола: гасит столбцы её длинного отрезка в строках FLOOR (ножки и ступни теряют 2–4 px снизу)."""
    cols = np.zeros(w.shape[1], bool)
    for y in (596, 597):
        row = w[y]; x = 0
        while x < len(row):
            if row[x]:
                e = x
                while e < len(row) and row[e]: e += 1
                if e - x >= 40: cols[x:e] = True
                x = e
            else: x += 1
    w[FLOOR[0]:FLOOR[1] + 1, cols] = False
    return w

def runs(row, x0, x1):
    out, x = [], x0
    while x < x1:
        if row[x]:
            e = x
            while e < x1 and row[e]: e += 1
            out.append((x + e - 1) / 2); x = e
        else: x += 1
    return out

def fit_bar(w, top, bot, hw):
    """Края бруска: в каждой строке берём крайние линии около середины, по ним прямая (выбросы отсеиваются)."""
    (xt, yt), (xb, yb) = top, bot
    Y, L, R = [], [], []
    for y in range(int(yt) + 2, int(yb) - 1):
        c = xt + (xb - xt) * (y - yt) / (yb - yt)
        r = runs(w[y], int(c - hw - 2), int(c + hw + 3))
        if len(r) >= 2: Y.append(y); L.append(r[0]); R.append(r[-1])
    def line(ys, xs):
        ys, xs = np.array(ys, float), np.array(xs, float); keep = np.ones(len(ys), bool)
        for _ in range(3):
            a, b = np.polyfit(ys[keep], xs[keep], 1)
            keep = np.abs(xs - (a * ys + b)) <= 1.5
        return a, b
    return yt, yb, line(Y, L), line(Y, R)

def unbar(w, bars):
    """Гасит в кадре сами бруски (края и штрих тени между ними): вместо них встанут прямые края."""
    for yt, yb, (aL, bL), (aR, bR) in bars:
        for y in range(int(round(yt)), int(round(yb)) + 1):
            w[y, int(aL * y + bL - 2.5):int(aR * y + bR + 3.5)] = False
    return w

def bar_points(bars, d):
    pts = []
    for yt, yb, *edges in bars:
        for a, b in edges:
            n = max(1, round(np.hypot(1, a) * (yb - yt) / d))
            pts += [((a * y + b), y) for y in np.linspace(yt, yb, n + 1)]
    return np.array(pts)

def masks(path, dy=0):
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    if dy:                                   # сдвиг кадра по вертикали, пустая полоса заливается фоном
        a = np.roll(a, dy, 0); a[:dy] = a[dy:dy + 1].mean(1, keepdims=True).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    line = (r + g + b) / 3 > 95
    lilac = line & (b - g > 28) & (r - g > 5)
    return line & ~lilac, lilac

def sample(sk, d, seed):
    rng = random.Random(seed)
    ys, xs = np.nonzero(sk)
    idx = list(range(len(xs))); rng.shuffle(idx)
    cell = d / 1.5; grid = {}; pts = []
    for i in idx:
        x, y = xs[i], ys[i]; cx, cy = int(x // cell), int(y // cell); ok = True
        for gx in range(cx - 2, cx + 3):
            for gy in range(cy - 2, cy + 3):
                for (px, py) in grid.get((gx, gy), ()):
                    if (px - x) ** 2 + (py - y) ** 2 < d * d: ok = False; break
                if not ok: break
            if not ok: break
        if ok:
            grid.setdefault((cx, cy), []).append((x, y)); pts.append((float(x), float(y)))
    return np.array(pts) if pts else np.zeros((0, 2))

SHIFT_B = 1                   # второй кадр нарисован на 1 px выше первого: сдвигаем его вниз (подобрано по столику и полу)
wA, lA = masks(fa)
wB, _ = masks(fb, SHIFT_B)
wA, wB = unfloor(wA), unfloor(wB)
barsA = [fit_bar(wA, *b) for b in BARS['restless']]
barsB = [fit_bar(wB, *b) for b in BARS['calm']]
for name, bars in (('restless', barsA), ('calm', barsB)):
    for yt, yb, (aL, bL), (aR, bR) in bars:
        print(name, 'брусок y', yt, '-', yb, 'левый край', round(aL * yt + bL, 1), '->', round(aL * yb + bL, 1),
              'правый', round(aR * yt + bR, 1), '->', round(aR * yb + bR, 1))
wA, wB = unbar(wA, barsA), unbar(wB, barsB)
lA[FLOOR[0] + 2:FLOOR[1] + 1] = False   # под туфлями линия пола подкрашена сиреневым: её тоже убираем
PSY_X = 400                   # левее — специалист и кресло: стоят, берутся из первого кадра (белое там — блики)
SHOE = (395, 530, 418, 570)   # носок её туфли заходит правее PSY_X: он тоже её, а не мальчика
TABLE = (405, 440, 552, 597)  # столик в первом кадре: x0, y0, x1, y1 (в рамке ещё носок туфли — его вырезаем ниже)
TABLE_TOL = 2.5               # во втором кадре линии ближе этого к столику первого кадра считаются столиком
table = np.zeros_like(wA); x0, y0, x1, y1 = TABLE
table[y0:y1, x0:x1] = wA[y0:y1, x0:x1]
table[SHOE[1]:SHOE[3], SHOE[0]:SHOE[2]] = False
on_table = distance_transform_edt(~table) <= TABLE_TOL
skA, skB, skL, skT = skeletonize(wA & ~table), skeletonize(wB & ~on_table), skeletonize(lA), skeletonize(table)
CUBES_A = (555, 555, 815, 612)    # кубики на полу в первом кадре: x0, y0, x1, y1
CUBES_B = (484, 360, 522, 456)    # башня из кубиков на столике во втором кадре
MIX, NEAR = 0.45, 8           # доля точек, которые меняются целями, и среди скольких ближайших соседей

def inside(p, box):
    x0, y0, x1, y1 = box
    return (p[:, 0] >= x0) & (p[:, 0] <= x1) & (p[:, 1] >= y0) & (p[:, 1] <= y1)

def near_bars(p, bars):
    """Точки рисунка ближе 0.7 шага к точкам брусков или столика убираем, чтобы на стыках не было комков."""
    if not len(bars): return p
    dist, _ = cKDTree(bars).query(p)
    return p[dist >= 0.7 * D_NOW[0]]

D_NOW = [6.0]

def build(d, seed):
    D_NOW[0] = d
    bA, bB = bar_points(barsA, d), bar_points(barsB, d)
    pA = sample(skA, d, seed); pB = sample(skB, d, seed + 1); pL = sample(skL, d, seed + 2)
    pA = np.vstack([near_bars(pA, bA), bA]); pB = np.vstack([near_bars(pB, bB), bB])
    room = sample(skT, d, seed + 3)                         # столик
    psy = lambda p: (p[:, 0] < PSY_X) | inside(p, SHOE)
    fixA, fixB = psy(pA), psy(pB)                           # во втором кадре специалист не нужен: она из первого
    pL = pL[pL[:, 0] < PSY_X + 40]                          # сиреневое правее специалиста — случайный блик на мальчике
    you = np.vstack([pL, near_bars(pA[fixA], pL)])          # белые блики на ней, без тех, что легли на сиреневое
    movA, movB = near_bars(pA[~fixA], room), near_bars(pB[~fixB], room)
    cubA, cubB = inside(movA, CUBES_A), inside(movB, CUBES_B)
    rng = np.random.default_rng(seed)
    def fill(s, n): return np.vstack([s, s[rng.integers(0, len(s), n - len(s))]]) if n > len(s) else s
    outA, outB = [], []
    for ga, gb in ((movA[cubA], movB[cubB]), (movA[~cubA], movB[~cubB])):
        n = max(len(ga), len(gb)); ga, gb = fill(ga, n), fill(gb, n)
        r, c = linear_sum_assignment(((ga[:, None, :] - gb[None, :, :]) ** 2).sum(-1))
        gb2 = np.zeros_like(gb); gb2[r] = gb[c]
        _, nb = cKDTree(gb2).query(gb2, k=min(NEAR + 1, n))
        for i in range(n):
            if rng.random() < MIX:
                j = nb[i][rng.integers(1, nb.shape[1])]
                gb2[[i, j]] = gb2[[j, i]]
        outA.append(ga); outB.append(gb2)
    return room, you, np.vstack(outA), np.vstack(outB)

sets = {'lg': build(6.0, 7), 'sm': build(8.5, 11)}
# Рамка сцены: та же, что была с линией пола, чтобы без пола сцена не выросла и не сдвинулась (page.css держит пропорцию)
box = [34.0, 172.0, 955.0, 438.0]
allp = np.vstack([np.vstack(s) for s in sets['lg']])
assert (allp.min(0) >= [box[0], box[1]]).all() and (allp.max(0) <= [box[0] + box[2], box[1] + box[3]]).all()
def pts(s): return [[round(float(x), 1), round(float(y), 1)] for x, y in s]
data = {}
for k, (room, you, a, b) in sets.items():
    data[k] = {'box': box, 'poses': ['restless', 'calm'], 'room': pts(room), 'you': pts(you), 'child': [pts(a), pts(b)]}
    print(k, 'room', len(room), 'you', len(you), 'child', len(a))
print('box', box, 'aspect', round(box[2] / box[3], 4))
head = ('/* Точки сцены первого экрана для scene-dots.js. Файл собран скриптом scene-src/build_dots.py (README лендинга,\n'
        '   «Сцена первого экрана»), руками не править: координаты точек в единицах сцены, наборы lg (планшет и компьютер)\n'
        '   и sm (телефон). Подключён в index.html обычным скриптом с defer перед scene-dots.js. */\n')
open(out, 'w').write(head + 'window.neurodevSceneDots=' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\n')
