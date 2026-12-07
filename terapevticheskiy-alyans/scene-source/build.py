# Сцена «Разрыв и восстановление» из точек для первого экрана /terapevticheskiy-alyans (07.12.2026).
# Руки: контурный рисунок line-art.png (Higgsfield gpt_image_2_6 по иллюстрации курса alyans_hero_9589eb71ba.webp)
# -> точки по скелету линий, как scene-dots на /teoriya-privyazannosti.
# Нити: считаются здесь по точкам крепления на пальцах. Две позы:
#   bond    — нити натянуты между руками, на каждой узел (связь восстановлена);
#   rupture — руки чуть разошлись, нити порваны посередине, концы с бахромой.
# Запуск из этой папки: python3 build.py /tmp/alyans-scene 30 ../scene-dots-data.js
#   OUT_DIR — куда положить scene-dots.json и картинки-превью поз; 30 — поворот рисунка; третий аргумент — файл данных
#   для страницы. Нужны Python 3 с numpy, Pillow, scikit-image и scipy. После сборки — пересобрать пакет Тильды.
# Пропорция рамки (box) должна совпасть с aspect-ratio у .alyans-hero_scene в page.css: скрипт её печатает.
import sys, json, os, math
import numpy as np
from PIL import Image, ImageDraw
from skimage.morphology import skeletonize
from scipy.optimize import linear_sum_assignment
from scipy import ndimage as ndi

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
ANG = float(sys.argv[2]) if len(sys.argv) > 2 else 30.0   # поворот по часовой, градусы: ось рук становится пологой
rng = np.random.default_rng(7)

ink = 1 - np.asarray(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'line-art.png')).convert('L')).astype(float) / 255
lines = ink > 0.45
lab, n = ndi.label(ndi.binary_dilation(lines, iterations=6))
sizes = np.bincount(lab.ravel()); sizes[0] = 0
big = np.argsort(-sizes)[:2]
cy = [ndi.center_of_mass(lab == k)[0] for k in big]
low_id, up_id = (big[0], big[1]) if cy[0] > cy[1] else (big[1], big[0])
H, W = lines.shape

# центры кулаков и затухание предплечий: дальше R0 точки редеют, дальше R1 их нет
HANDS = {
    'low': dict(id=low_id, c=(335, 700), R0=170, R1=290),
    'up':  dict(id=up_id,  c=(690, 300), R0=170, R1=290),
}
# точки крепления нитей: пары (низ, верх) в координатах рисунка 1024
PAIRS = [((300, 624), (600, 262)), ((341, 655), (634, 312)), ((383, 690), (673, 352)), ((424, 734), (716, 392))]
MIN_STROKE = 150   # площадь штриха в пикселях рисунка: меньше — морщинка, выкидываем
APART = 34          # на сколько каждая рука отходит по оси в позе «разрыв»
KNOT_T = [0.44, 0.58, 0.38, 0.52]   # где на нити узел (доля длины от нижней руки)
BREAK_T = [0.47, 0.55, 0.43, 0.51]  # где нить порвана


def sample(mask, d):
    sk = skeletonize(mask)
    ys, xs = np.nonzero(sk)
    idx = rng.permutation(len(xs)); cell = d / 1.5; grid = {}; pts = []
    for i in idx:
        x, y = xs[i], ys[i]; gx0, gy0 = int(x // cell), int(y // cell); ok = True
        for gx in range(gx0 - 2, gx0 + 3):
            for gy in range(gy0 - 2, gy0 + 3):
                for (px, py) in grid.get((gx, gy), ()):
                    if (px - x) ** 2 + (py - y) ** 2 < d * d: ok = False; break
                if not ok: break
            if not ok: break
        if ok: grid.setdefault((gx0, gy0), []).append((x, y)); pts.append((float(x), float(y)))
    return np.array(pts)


def hand_points(name, d):
    h = HANDS[name]
    m = lines & (lab == h['id'])
    # морщинки на пальцах — короткие отдельные штрихи: на точках они превращаются в мусор, убираем
    sl, sn = ndi.label(m, structure=np.ones((3, 3)))
    ssz = np.bincount(sl.ravel()); ssz[0] = 0
    m = np.isin(sl, np.nonzero(ssz >= MIN_STROKE)[0])
    pts = sample(m, d)
    dist = np.hypot(pts[:, 0] - h['c'][0], pts[:, 1] - h['c'][1])
    keep = np.clip((h['R1'] - dist) / (h['R1'] - h['R0']), 0, 1)
    keep = keep ** 1.6
    return pts[rng.random(len(pts)) < keep]


def polyline(pts, d):
    """точки вдоль ломаной с шагом d"""
    pts = np.asarray(pts, float); out = [pts[0]]; acc = 0.0
    for a, b in zip(pts[:-1], pts[1:]):
        seg = np.hypot(*(b - a)); t = d - acc
        while t <= seg:
            out.append(a + (b - a) * t / seg); t += d
        acc = seg - (t - d)
    return out


def bez(a, c, b, steps=50):
    t = np.linspace(0, 1, steps)[:, None]
    return (1 - t) ** 2 * a + 2 * (1 - t) * t * c + t ** 2 * b


def knot(c, u, v, d):
    """узел: тугое колечко вокруг нити и два коротких хвостика назад"""
    k = np.linspace(0, 2 * np.pi, 36)
    ring = [c + u * 9 * np.cos(t) + v * 6 * np.sin(t) for t in k]
    pts = polyline(ring, d)
    for s_, back in ((-1, -1), (1, 1)):          # хвостики в стороны, один чуть назад, другой чуть вперёд
        tail = [c + v * s_ * 6, c + v * s_ * 19 + u * back * 7]
        pts += polyline(tail, d)
    return pts


def fray(end, dirv, d):
    """бахрома на порванном конце: три волокна разной длины чуть веером, неровно"""
    pts = []
    for ang, L in ((-0.55, 11), (-0.05, 15), (0.45, 9)):
        r = np.array([dirv[0] * math.cos(ang) - dirv[1] * math.sin(ang), dirv[0] * math.sin(ang) + dirv[1] * math.cos(ang)])
        pts += polyline([end, end + r * L], d)
    return pts


def threads(pose, d, A):
    """A — точки крепления уже повернутые: [(низ, верх), ...]; низ экрана — +y"""
    out = []
    for i, (lo, up) in enumerate(A):
        ax = (up - lo) / np.hypot(*(up - lo)); nv = np.array([-ax[1], ax[0]])
        L = np.hypot(*(up - lo)); down = np.array([0.0, 1.0])
        if pose == 'bond':
            sag = 4 + 1.5 * i
            mid = (lo + up) / 2 + down * sag * 2
            p = bez(lo, mid, up, 80)
            out += polyline(p, d)
            t = KNOT_T[i]; c = bez(lo, mid, up, 201)[int(t * 200)]
            out += knot(c, ax, nv, d * 0.75)
        else:
            lo2, up2 = lo - ax * APART, up + ax * APART
            # нижняя половина: выходит из руки по оси и провисает вниз
            e1 = lo2 + ax * L * (0.31 + 0.03 * (i % 2)) + down * (46 + 8 * i)
            c1 = lo2 + ax * L * 0.17
            p1 = bez(lo2, c1, e1, 60)
            # верхняя половина висит с верхней руки ниже
            e2 = up2 - ax * L * (0.30 + 0.03 * ((i + 1) % 2)) + down * (58 + 10 * i)
            c2 = up2 - ax * L * 0.20
            p2 = bez(up2, c2, e2, 60)
            out += polyline(p1, d) + polyline(p2, d)
            for p in (p1, p2):
                dv = p[-1] - p[-4]; dv /= np.hypot(*dv)
                out += fray(p[-1], dv, d * 0.75)
    return np.array(out)


def chain(sets):
    n = max(len(s) for s in sets); eq = []
    for s in sets:
        extra = s[rng.integers(0, len(s), n - len(s))] if n > len(s) else np.zeros((0, 2))
        eq.append(np.vstack([s, extra]))
    out = [eq[0]]
    for s in eq[1:]:
        cost = ((out[-1][:, None, :] - s[None, :, :]) ** 2).sum(-1)
        r, c = linear_sum_assignment(cost); nxt = np.zeros_like(s); nxt[r] = s[c]; out.append(nxt)
    return out


th = math.radians(ANG); C = np.array([W / 2, H / 2])
R = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]])   # по часовой на экране (y вниз)
rot = lambda p: (np.asarray(p) - C) @ R.T + C


def build(d_hand, d_thread):
    low = rot(hand_points('low', d_hand)); up = rot(hand_points('up', d_hand))
    ax = rot(np.array(PAIRS[0][1], float)) - rot(np.array(PAIRS[0][0], float)); ax /= np.hypot(*ax)
    A = [(rot(np.array(a, float)), rot(np.array(b, float))) for a, b in PAIRS]
    th_pts = chain([threads('bond', d_thread, A), threads('rupture', d_thread, A)])
    allp = np.vstack([low, up, th_pts[0], th_pts[1], low - ax * APART, up + ax * APART])
    x0, y0 = allp.min(0) - 12; x1, y1 = allp.max(0) + 12
    r1 = lambda v: round(float(v), 1)
    return {
        'box': [r1(x0), r1(y0), r1(x1 - x0), r1(y1 - y0)],
        'poses': ['bond', 'rupture'],
        'move': [[0, 0, 0, 0], [r1(-ax[0] * APART), r1(-ax[1] * APART), r1(ax[0] * APART), r1(ax[1] * APART)]],
        'low': [[r1(x), r1(y)] for x, y in low],
        'up': [[r1(x), r1(y)] for x, y in up],
        'threads': [[[r1(x), r1(y)] for x, y in p] for p in th_pts],
    }


def preview(data, width, path, pose, dpr=2):
    bx, by, bw, bh = data['box']; S = width / bw * dpr
    im = Image.new('RGB', (int(bw * S) + 1, int(bh * S) + 1), (43, 35, 52)); dr = ImageDraw.Draw(im, 'RGBA')
    def dot(x, y, r, col, a):
        X, Y = (x - bx) * S, (y - by) * S; R_ = r * dpr; dr.ellipse((X - R_, Y - R_, X + R_, Y + R_), fill=col + (int(255 * a),))
    mv = data['move'][pose]
    for x, y in data['low']: dot(x + mv[0], y + mv[1], 0.9, (230, 229, 235), 0.9)
    for x, y in data['up']: dot(x + mv[2], y + mv[3], 0.9, (230, 229, 235), 0.9)
    for x, y in data['threads'][pose]: dot(x, y, 1.05, (169, 147, 240), 1)
    im.save(path)


sets = {'lg': build(6.5, 5), 'sm': build(9.5, 7)}
# одна рамка на оба набора (пропорция сцены в page.css одна): объединение рамок
bx0 = min(d['box'][0] for d in sets.values()); by0 = min(d['box'][1] for d in sets.values())
bx1 = max(d['box'][0] + d['box'][2] for d in sets.values()); by1 = max(d['box'][1] + d['box'][3] for d in sets.values())
for d in sets.values():
    d['box'] = [round(bx0, 1), round(by0, 1), round(bx1 - bx0, 1), round(by1 - by0, 1)]
if len(sys.argv) > 3:
    head = ('/* Точки сцены первого экрана для scene-dots.js. Файл собран скриптом (README лендинга, «Сцена первого экрана»),\n'
            '   руками не править: координаты точек в единицах сцены, наборы lg (планшет и компьютер) и sm (телефон).\n'
            '   Подключён в index.html обычным скриптом с defer перед scene-dots.js. */\n')
    open(sys.argv[3], 'w').write(head + 'window.alyansSceneDots=' + json.dumps(sets, separators=(',', ':')) + ';\n')
json.dump(sets, open(f'{OUT}/scene-dots.json', 'w'), separators=(',', ':'))
for k, d in sets.items():
    print(k, 'box', d['box'], 'aspect', round(d['box'][2] / d['box'][3], 3), 'low', len(d['low']), 'up', len(d['up']), 'threads', len(d['threads'][0]))
preview(sets['lg'], 700, f'{OUT}/prev-lg-bond.png', 0)
preview(sets['lg'], 700, f'{OUT}/prev-lg-rupture.png', 1)
preview(sets['sm'], 300, f'{OUT}/prev-sm-bond.png', 0, dpr=3)
print(os.path.getsize(f'{OUT}/scene-dots.json') // 1024, 'KB')

# кадр посередине перехода (облако), как в scene-dots.js
def mid_preview(data, width, path, p=0.5, dpr=2):
    import math as m
    bx, by, bw, bh = data['box']; S = width / bw * dpr
    im = Image.new('RGB', (int(bw * S) + 1, int(bh * S) + 1), (43, 35, 52)); dr = ImageDraw.Draw(im, 'RGBA')
    def dot(x, y, r, col, a):
        X, Y = (x - bx) * S, (y - by) * S; R_ = r * dpr; dr.ellipse((X - R_, Y - R_, X + R_, Y + R_), fill=col + (int(255 * a),))
    rnd = lambda i: (m.sin(i * 12.9898) * 43758.5453) % 1
    ss = lambda k: k * k * (3 - 2 * k)
    ease = lambda t: 0.5 * ss(min(1, t * 2)) if t < 0.5 else 0.5 + 0.5 * ss(t * 2 - 1)
    A, B = data['threads'][0], data['threads'][1]
    for i in range(len(A)):
        q = ease(min(1, max(0, p * 1.45 - rnd(i) * 0.45)))
        off = m.sin(m.pi * q) * 0.05 * bw * (0.35 + 0.65 * rnd(i + 5.7)); dd = rnd(i + 7.3) * 6.283
        x = A[i][0] + (B[i][0] - A[i][0]) * q + m.cos(dd) * off; y = A[i][1] + (B[i][1] - A[i][1]) * q + m.sin(dd) * off
        dot(x, y, 1.05, (169, 147, 240), 1)
    e = ease(p); mv = [v * e for v in data['move'][1]]
    for x, y in data['low']: dot(x + mv[0], y + mv[1], 0.9, (230, 229, 235), 0.9)
    for x, y in data['up']: dot(x + mv[2], y + mv[3], 0.9, (230, 229, 235), 0.9)
    im.save(path)
mid_preview(sets['lg'], 700, f'{OUT}/prev-lg-mid.png')
