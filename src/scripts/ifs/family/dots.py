"""Line drawing (white + lilac lines on dark) -> evenly spaced dots, matched between poses.
usage: python3 -I dots.py OUT.json SPACING pose1.png pose2.png ...
Output: {"w":..,"h":..,"ground":y|null,"groups":{"w":[[[x,y]...] per pose], "v":[...]}} in source px of a common crop."""
import sys, json, random
import numpy as np
from PIL import Image
from skimage.morphology import skeletonize
from scipy.optimize import linear_sum_assignment

out, spacing, files = sys.argv[1], float(sys.argv[2]), sys.argv[3:]
random.seed(7); np.random.seed(7)

def masks(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bright = (r + g + b) / 3
    line = bright > 95
    lilac = line & (b - g > 28) & (r - g > 5)
    white = line & ~lilac
    # ground: rows where white spans most of the width
    rows = white.sum(1); ground = None
    W = a.shape[1]
    long_rows = np.where(rows > W * 0.35)[0]
    if len(long_rows):
        ground = int(np.median(long_rows))
        white[max(0, ground - 4):ground + 5, :] = False
    return white, lilac, ground

def sample(mask, d):
    sk = skeletonize(mask)
    ys, xs = np.nonzero(sk)
    idx = list(range(len(xs))); random.shuffle(idx)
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

def match(sets):
    """equalise counts (duplicate random points) and order every pose to the first by optimal assignment, chained"""
    n = max(len(s) for s in sets)
    eq = []
    for s in sets:
        if len(s) == 0: s = np.zeros((1, 2))
        extra = s[np.random.randint(0, len(s), n - len(s))] if n > len(s) else np.zeros((0, 2))
        eq.append(np.vstack([s, extra]))
    ordered = [eq[0]]
    for s in eq[1:]:
        prev = ordered[-1]
        cost = ((prev[:, None, :] - s[None, :, :]) ** 2).sum(-1)
        r, c = linear_sum_assignment(cost)
        nxt = np.zeros_like(s); nxt[r] = s[c]; ordered.append(nxt)
    return ordered

W_, L_, G_ = [], [], []
for f in files:
    w, l, g = masks(f); W_.append(sample(w, spacing)); L_.append(sample(l, spacing)); G_.append(g)
# выровнять позы по линии земли
gr0 = [g for g in G_ if g is not None]
gm = float(np.median(gr0)) if gr0 else None
if gm is not None:
    for i, g in enumerate(G_):
        if g is None: continue
        for arr in (W_[i], L_[i]):
            if len(arr): arr[:, 1] += gm - g
    G_ = [gm if g is not None else None for g in G_]
allp = np.vstack([p for p in W_ + L_ if len(p)])
x0, y0 = allp.min(0) - spacing; x1, y1 = allp.max(0) + spacing
gr = [g for g in G_ if g is not None]
ground = float(np.median(gr)) if gr else None
if ground is not None: y1 = max(y1, ground + 2)
def norm(sets): return [[[round(float(x - x0), 1), round(float(y - y0), 1)] for x, y in s] for s in sets]
data = {"w": round(float(x1 - x0), 1), "h": round(float(y1 - y0), 1),
        "ground": None if ground is None else round(ground - float(y0), 1),
        "groups": {"w": norm(match(W_)), "v": norm(match(L_))}}
json.dump(data, open(out, 'w'), separators=(',', ':'))
print(out, 'white', [len(s) for s in W_], 'lilac', [len(s) for s in L_], 'size', data['w'], data['h'], 'ground', data['ground'])
