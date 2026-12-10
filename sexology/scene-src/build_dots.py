"""Два кадра (пара отвернулась / пара вместе) -> точки для scene-dots.js лендинга «Сексология».
usage: python3 build_dots.py OUT.js apart.png together.png
room  — белые линии, которые есть в обоих кадрах (диван, столик, пол, совпадающие куски пары): стоят;
you   — сиреневая психолог с креслом из первого кадра: стоит;
pair  — белые линии, которые есть только в одном из кадров: точки сопоставлены и перетекают."""
import sys, json, random
import numpy as np
from PIL import Image
from skimage.morphology import skeletonize
from scipy.optimize import linear_sum_assignment
from scipy.ndimage import distance_transform_edt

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

def build(d, seed):
    pA = sample(skA, d, seed); pB = sample(skB, d, seed + 1); pL = sample(skL, d, seed + 2)
    stayA = np.array([distB[int(y), int(x)] <= TOL for x, y in pA])
    stayB = np.array([distA[int(y), int(x)] <= TOL for x, y in pB])
    room, movA, movB = pA[stayA], pA[~stayA], pB[~stayB]
    n = max(len(movA), len(movB)); rng = np.random.default_rng(seed)
    def fill(s): return np.vstack([s, s[rng.integers(0, len(s), n - len(s))]]) if n > len(s) else s
    movA, movB = fill(movA), fill(movB)
    cost = ((movA[:, None, :] - movB[None, :, :]) ** 2).sum(-1)
    r, c = linear_sum_assignment(cost)
    movB2 = np.zeros_like(movB); movB2[r] = movB[c]
    return room, pL, movA, movB2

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
