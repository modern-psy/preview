"""Два кадра (ветеран сгорбился с каской в руках / выпрямился и говорит, каска на столике) -> точки для scene-dots.js.
Скрипт по образцу /sexology (sexology/scene-src/build_dots.py), сцена своя (правка Дарьи 17.12.2026: «более буквальная
иллюстрация боевого опыта», образцы — сцены /sexology и /teoriya-privyazannosti).
usage: python3 build_dots.py OUT.js hunched.png upright.png

room — белые линии, которые есть в обоих кадрах (стул, столик, сумка, пол), всё белое левее PSY_X
       и сумка правее BAG_X из первого кадра: стоят;
still — ботинки и голени ветерана: они в обеих позах одинаковые и тоже стоят, но рисуются как сам ветеран,
       ярко, иначе ноги были бы серыми, как обстановка (рамки LEGS);
you  — сиреневая психолог в кресле из первого кадра: стоит. Светлые блики на ней, которые не прошли проверку
       на сиреневый, тоже идут к ней;
vet  — белые линии ветерана, которые есть только в одном из кадров. Каска сопоставлена отдельно от фигуры:
       из рук (рамка HELMET_A) она летит на столик (всё подвижное левее TABLE_X во втором кадре). У каждой точки
       самый короткий путь; затем доля MIX точек меняется целями с соседями (не дальше NEAR ближайших),
       чтобы по дороге фигура перемешивалась, но не улетала через всю сцену."""
import sys, json, random
import numpy as np
from PIL import Image
from skimage.morphology import skeletonize
from scipy.optimize import linear_sum_assignment
from scipy.ndimage import distance_transform_edt, uniform_filter
from scipy.spatial import cKDTree

out, fa, fb = sys.argv[1], sys.argv[2], sys.argv[3]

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

SHIFT_B = 3                   # второй кадр нарисован на 3 px выше первого: сдвигаем его вниз (подобрано по столику и сумке)
wA, lA = masks(fa)
wB, _ = masks(fb, SHIFT_B)
skA, skB, skL = skeletonize(wA), skeletonize(wB), skeletonize(lA)
TOL, WIN, SAME = 1.5, 13, 0.8
# Точка стоит, только если вокруг неё (окно WIN px) не меньше доли SAME линий её кадра есть и в другом кадре.
# Простая проверка «рядом есть линия другого кадра» не годилась: линии ветерана в двух позах пересекаются,
# и куски сгорбленной фигуры оставались серыми следами в позе «выпрямился».
def same(own, other):
    hit = own & (distance_transform_edt(~other) <= TOL)
    return uniform_filter(hit.astype(float), WIN) / np.maximum(uniform_filter(own.astype(float), WIN), 1e-6)
sameA, sameB = same(wA, wB), same(wB, wA)
PSY_X = 400                   # левее — психолог и кресло: стоят, берутся из первого кадра (белое там — блики психолога)
BAG_X, BAG_Y = 765, 495       # правее и ниже — сумка на полу: стоит, из первого кадра
TABLE_X = 540                 # левее во втором кадре подвижное — каска на столике
HELMET_A = (548, 355, 645, 455)   # рамка каски в руках в первом кадре: x0, y0, x1, y1
LEGS = ((538, 440, 616, 593), (657, 440, 713, 593), (645, 470, 713, 593))   # ботинки и голени: x0, y0, x1, y1
MIX, NEAR = 0.45, 8           # доля точек, которые меняются целями, и среди скольких ближайших соседей

def build(d, seed):
    pA = sample(skA, d, seed); pB = sample(skB, d, seed + 1); pL = sample(skL, d, seed + 2)
    fixA = (pA[:, 0] < PSY_X) | ((pA[:, 0] > BAG_X) & (pA[:, 1] > BAG_Y))
    fixB = (pB[:, 0] < PSY_X) | ((pB[:, 0] > BAG_X) & (pB[:, 1] > BAG_Y))
    stayA = np.array([sameA[int(y), int(x)] >= SAME for x, y in pA])
    stayB = np.array([sameB[int(y), int(x)] >= SAME for x, y in pB])
    glint = (pA[:, 0] < PSY_X) & ~stayA                       # блики психолога
    room = pA[(fixA & ~glint) | (~fixA & stayA)]
    legs = np.zeros(len(room), bool)
    for x0, y0, x1, y1 in LEGS:
        legs |= (room[:, 0] >= x0) & (room[:, 0] <= x1) & (room[:, 1] >= y0) & (room[:, 1] <= y1)
    still, room = room[legs], room[~legs]
    you = np.vstack([pL, pA[glint]])
    movA, movB = pA[~fixA & ~stayA], pB[~fixB & ~stayB]
    x0, y0, x1, y1 = HELMET_A
    helA = (movA[:, 0] >= x0) & (movA[:, 0] <= x1) & (movA[:, 1] >= y0) & (movA[:, 1] <= y1)
    helB = movB[:, 0] < TABLE_X
    rng = np.random.default_rng(seed)
    def fill(s, n): return np.vstack([s, s[rng.integers(0, len(s), n - len(s))]]) if n > len(s) else s
    outA, outB = [], []
    for ga, gb in ((movA[helA], movB[helB]), (movA[~helA], movB[~helB])):
        n = max(len(ga), len(gb)); ga, gb = fill(ga, n), fill(gb, n)
        r, c = linear_sum_assignment(((ga[:, None, :] - gb[None, :, :]) ** 2).sum(-1))
        gb2 = np.zeros_like(gb); gb2[r] = gb[c]
        _, nb = cKDTree(gb2).query(gb2, k=min(NEAR + 1, n))
        for i in range(n):
            if rng.random() < MIX:
                j = nb[i][rng.integers(1, nb.shape[1])]
                gb2[[i, j]] = gb2[[j, i]]
        outA.append(ga); outB.append(gb2)
    return room, still, you, np.vstack(outA), np.vstack(outB)

sets = {'lg': build(6.0, 7), 'sm': build(8.5, 11)}
allp = np.vstack([np.vstack(s) for s in sets['lg']])
x0, y0 = allp.min(0) - 6; x1, y1 = allp.max(0) + 6
box = [round(float(x0), 1), round(float(y0), 1), round(float(x1 - x0), 1), round(float(y1 - y0), 1)]
def pts(s): return [[round(float(x), 1), round(float(y), 1)] for x, y in s]
data = {}
for k, (room, still, you, a, b) in sets.items():
    data[k] = {'box': box, 'poses': ['hunched', 'upright'], 'room': pts(room), 'still': pts(still), 'you': pts(you), 'vet': [pts(a), pts(b)]}
    print(k, 'room', len(room), 'still', len(still), 'you', len(you), 'vet', len(a))
print('box', box, 'aspect', round(box[2] / box[3], 4))
head = ('/* Точки сцены первого экрана для scene-dots.js. Файл собран скриптом scene-src/build_dots.py (README лендинга,\n'
        '   «Сцена первого экрана»), руками не править: координаты точек в единицах сцены, наборы lg (планшет и компьютер)\n'
        '   и sm (телефон). Подключён в index.html обычным скриптом с defer перед scene-dots.js. */\n')
open(out, 'w').write(head + 'window.btpSceneDots=' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\n')
