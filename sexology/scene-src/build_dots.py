"""Два кадра (пара отвернулась / пара вместе) -> точки для scene-dots.js лендинга «Сексология».
usage: python3 build_dots.py OUT.js apart.png together.png
room  — белые линии, которые есть в обоих кадрах (диван, столик, пол), и всё белое левее дивана из первого кадра: стоят;
you   — сиреневая психолог с креслом из первого кадра: стоит. Светлые блики на ней, которые не прошли
        проверку на сиреневый, тоже идут к ней (левее SOFA_X белое ни во что не превращается);
pair  — белые линии на диване, которые есть только в одном из кадров. Мужчина и женщина сопоставлены
        каждый отдельно (граница SPLIT_A / SPLIT_B), у каждой точки самый короткий путь; затем доля MIX точек
        меняется целями с соседями (не дальше NEAR ближайших), чтобы по дороге пара перемешивалась,
        но не улетала через всю сцену.
Правка Дарьи 10.12.2026: точки не должны лететь к психологу."""
import sys, json, random
import numpy as np
from PIL import Image
from skimage.morphology import skeletonize
from scipy.optimize import linear_sum_assignment
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

out, fa, fb = sys.argv[1], sys.argv[2], sys.argv[3]

def masks(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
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

wA, lA = masks(fa)
wB, _ = masks(fb)
skA, skB, skL = skeletonize(wA), skeletonize(wB), skeletonize(lA)
distB = distance_transform_edt(~wB)   # до ближайшей белой линии кадра B
distA = distance_transform_edt(~wA)
TOL = 2.5
SOFA_X = 440            # левее — психолог, кресло и столик: стоят, берутся из первого кадра
THERAPIST_X = 305       # левее — психолог: светлые блики на ней идут в слой you, правее до SOFA_X — столик (room)
SPLIT_A, SPLIT_B = 720, 692   # граница мужчина | женщина в кадре «отвернулись» и в кадре «вместе»
MIX, NEAR = 0.45, 8      # доля точек, которые меняются целями, и среди скольких ближайших соседей

def build(d, seed):
    pA = sample(skA, d, seed); pB = sample(skB, d, seed + 1); pL = sample(skL, d, seed + 2)
    leftA = pA[:, 0] < SOFA_X
    stayA = np.array([distB[int(y), int(x)] <= TOL for x, y in pA])
    stayB = np.array([distA[int(y), int(x)] <= TOL for x, y in pB])
    glint = leftA & (pA[:, 0] < THERAPIST_X) & ~stayA          # блики психолога
    room = pA[(leftA & ~glint) | (~leftA & stayA)]
    you = np.vstack([pL, pA[glint]])
    movA, movB = pA[~leftA & ~stayA], pB[(pB[:, 0] >= SOFA_X) & ~stayB]
    rng = np.random.default_rng(seed)
    def fill(s, n): return np.vstack([s, s[rng.integers(0, len(s), n - len(s))]]) if n > len(s) else s
    outA, outB = [], []
    for ga, gb in ((movA[movA[:, 0] < SPLIT_A], movB[movB[:, 0] < SPLIT_B]),
                   (movA[movA[:, 0] >= SPLIT_A], movB[movB[:, 0] >= SPLIT_B])):
        n = max(len(ga), len(gb)); ga, gb = fill(ga, n), fill(gb, n)
        r, c = linear_sum_assignment(((ga[:, None, :] - gb[None, :, :]) ** 2).sum(-1))
        gb2 = np.zeros_like(gb); gb2[r] = gb[c]
        # перемешивание с соседями: точка меняется целью с одной из NEAR ближайших (по цели) точек своей фигуры
        _, nb = cKDTree(gb2).query(gb2, k=min(NEAR + 1, n))
        for i in range(n):
            if rng.random() < MIX:
                j = nb[i][rng.integers(1, nb.shape[1])]
                gb2[[i, j]] = gb2[[j, i]]
        outA.append(ga); outB.append(gb2)
    return room, you, np.vstack(outA), np.vstack(outB)

sets = {'lg': build(6.0, 7), 'sm': build(8.5, 11)}
allp = np.vstack([np.vstack(s) for s in sets['lg']])
x0, y0 = allp.min(0) - 6; x1, y1 = allp.max(0) + 6
box = [round(float(x0), 1), round(float(y0), 1), round(float(x1 - x0), 1), round(float(y1 - y0), 1)]
def pts(s): return [[round(float(x), 1), round(float(y), 1)] for x, y in s]
data = {}
for k, (room, you, a, b) in sets.items():
    data[k] = {'box': box, 'poses': ['apart', 'together'], 'room': pts(room), 'you': pts(you), 'pair': [pts(a), pts(b)]}
    print(k, 'room', len(room), 'you', len(you), 'pair', len(a))
print('box', box, 'aspect', round(box[2] / box[3], 4))
head = ('/* Точки сцены первого экрана для scene-dots.js. Файл собран скриптом (README лендинга, «Сцена первого экрана»),\n'
        '   руками не править: координаты точек в единицах сцены, наборы lg (планшет и компьютер) и sm (телефон).\n'
        '   Подключён в index.html обычным скриптом с defer перед scene-dots.js. */\n')
open(out, 'w').write(head + 'window.sexoSceneDots=' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\n')
