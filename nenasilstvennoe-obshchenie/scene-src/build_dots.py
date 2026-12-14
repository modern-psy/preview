"""Кадры сцен первого экрана -> точки для scene-dots-data.js (/nenasilstvennoe-obshchenie).

Запуск из apps/preview (нужен Python с Pillow, numpy, scipy, scikit-image):
  python3 nenasilstvennoe-obshchenie/scene-src/build_dots.py nenasilstvennoe-obshchenie/scene-dots-data.js \
          nenasilstvennoe-obshchenie/scene-src/bridge.json nenasilstvennoe-obshchenie/scene-src/pairs.json

Каждая сцена описана своим файлом .json рядом:
  {"key": "bridge", "a": "bridge-a.png", "b": "bridge-b.png", "floor": 614, "drop_floor": true,
   "groups": [{"rects": [[x0, y0, x1, y1], ...], "accent": false, "all": false, "room": [...]}, ...]}
  a, b       — кадр «до» и кадр «после» (пути от файла .json). Все числа — в пикселях кадра шириной 1024 px;
  floor      — высота линии пола: её точки всегда фон, даже внутри рамки фигуры;
  drop_floor — пол не рисовать совсем (у «Моста», правка Дарьи 14.12.2026);
  groups     — рамки фигур, которые меняют позу. Точка едет только внутри своей рамки;
               all: двигаются все точки рамки, даже те, что совпали в обоих кадрах (стена целиком становится мостом);
               accent: во второй позе точки рамки красятся фиолетовым, accent_exclude — места, которые не красить;
               room: части внутри рамки, которые на самом деле обстановка (окно): они остаются фоном.

Как ставятся точки. Линии кадра сводятся к осевой толщиной в пиксель, и точки идут вдоль каждой линии через
равный шаг, как бусины на нитке. Соседние линии (двойной контур ножки стула) получают каждая свой ряд точек.
Раньше точки ставились «не ближе шага друг к другу» по всей картинке, и на близких параллельных линиях выходил
зигзаг (правка Дарьи 14.12.2026: на планшете линии стульев кривые).

Наборы точек одной сцены, от густого к редкому (шаг в пикселях кадра): lg 4,5, md 6,5, sm 9. Скрипт на странице
берёт самый густой набор, у которого точки на экране не ближе заданного шага, и под шаг подгоняет размер точки.
  room  — белые линии вне рамок: стоят, приглушены;
  still — линии внутри рамок, которые совпали в обоих кадрах: стоят, цвета людей;
  you   — сиреневые линии кадра «до» (ведущая): стоят, фиолетовые;
  move  — точки людей в позе «до» и в позе «после», сопоставлены по самому короткому пути, часть точек
          меняется целями с соседями, чтобы фигура перемешивалась по дороге;
  accentFrom — с какого номера в move начинаются точки акцента.

Запись компактная: каждая координата — целое число пикселей кадра, записанное двумя знаками из ABC ниже
(число = номер первого знака × 64 + номер второго), точка — четыре знака подряд. Так файл втрое меньше, чем
списком чисел. Расшифровывает scene-dots.js (функция unpack). Рамка сцены box одна на все наборы."""
import sys, json, os
import numpy as np
from PIL import Image
from skimage.morphology import skeletonize
from scipy.optimize import linear_sum_assignment
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

W = 1024
STEPS = {'lg': 4.5, 'md': 6.5, 'sm': 9.0}
ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
N8 = [(0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)]


def load(path):
    im = Image.open(path).convert('RGB')
    h = round(im.height * W / im.width)
    a = np.asarray(im.resize((W, h), Image.LANCZOS)).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    line = (r + g + b) / 3 > 95
    lilac = line & (b - g > 28) & (r - g > 5)
    return line & ~lilac, lilac


def sample(sk, d):
    """Точки вдоль каждой линии скелета через шаг d. Обход начинается с концов линий, на развилке идёт прямо;
    в конце линии ставится последняя точка. Потом убираются точки ближе 0,6 шага друг к другу (стыки линий и слипшиеся двойные линии)."""
    ys, xs = np.nonzero(sk)
    on = set(zip(ys.tolist(), xs.tolist()))
    deg = {p: sum((p[0] + dy, p[1] + dx) in on for dy, dx in N8) for p in on}
    seen, pts = set(), []
    for start in sorted(on, key=lambda p: (deg[p] != 1, p)):
        if start in seen:
            continue
        seen.add(start)
        cur, step, acc, last = start, None, 0.0, start
        pts.append(cur)
        while True:
            nxt = [(cur[0] + dy, cur[1] + dx, dy, dx) for dy, dx in N8
                   if (cur[0] + dy, cur[1] + dx) in on and (cur[0] + dy, cur[1] + dx) not in seen]
            if not nxt:
                break
            if step:   # прямо, насколько можно
                nxt.sort(key=lambda q: -(q[2] * step[0] + q[3] * step[1]) / (abs(q[2]) + abs(q[3])) ** 0.5)
            y, x, dy, dx = nxt[0]
            cur, step = (y, x), (dy, dx)
            seen.add(cur)
            acc += 1.4142 if dy and dx else 1.0
            if acc >= d:
                pts.append(cur); last = cur; acc = 0.0
        if cur != last and acc >= 0.5 * d:
            pts.append(cur)
    if not pts:
        return np.zeros((0, 2))
    p = np.array([(x, y) for y, x in pts], float)
    tree, taken, keep = cKDTree(p), np.zeros(len(p), bool), []
    for i in range(len(p)):
        if taken[i]:
            continue
        keep.append(i)
        for j in tree.query_ball_point(p[i], 0.6 * d):
            if j != i:
                taken[j] = True
    return p[keep]


def inside(p, r):
    rs = r if isinstance(r[0], list) else [r]
    m = np.zeros(len(p), bool)
    for q in rs: m |= (p[:, 0] >= q[0]) & (p[:, 0] < q[2]) & (p[:, 1] >= q[1]) & (p[:, 1] < q[3])
    return m


def scene(cfg_path):
    cfg = json.load(open(cfg_path))
    here = os.path.dirname(os.path.abspath(cfg_path))
    wA, lA = load(os.path.join(here, cfg['a']))
    wB, _ = load(os.path.join(here, cfg['b']))
    skA, skB, skL = skeletonize(wA), skeletonize(wB), skeletonize(lA)
    distA, distB = distance_transform_edt(~wA), distance_transform_edt(~wB)
    TOL = cfg.get('stay_tol', 2.5)
    MIX, NEAR = cfg.get('mix', 0.45), 8
    groups = cfg['groups']
    FLOOR = cfg.get('floor')
    floor = (lambda p: np.abs(p[:, 1] - FLOOR) <= 3) if FLOOR is not None else (lambda p: np.zeros(len(p), bool))

    def build(d, seed):
        pA, pB, pL = sample(skA, d), sample(skB, d), sample(skL, d)
        if cfg.get('drop_floor'):
            pA, pB = pA[~floor(pA)], pB[~floor(pB)]
        stayA = np.array([distB[int(y), int(x)] <= TOL for x, y in pA])
        stayB = np.array([distA[int(y), int(x)] <= TOL for x, y in pB])
        inA = np.zeros(len(pA), bool); inB = np.zeros(len(pB), bool); movedA = np.zeros(len(pA), bool)
        rng = np.random.default_rng(seed)
        outA, outB, acc = [], [], []
        for gr in groups:
            r = gr.get('rects', gr.get('rect'))
            mA = inside(pA, r) & ~inA & ~floor(pA); mB = inside(pB, r) & ~inB & ~floor(pB)
            inA |= mA; inB |= mB
            if not gr.get('all', False):          # совпадающие в обоих кадрах линии внутри рамки стоят
                mA &= ~stayA; mB &= ~stayB
            movedA |= mA
            ga, gb = pA[mA], pB[mB]
            if len(ga) == 0 or len(gb) == 0: continue
            n = max(len(ga), len(gb))
            def fill(s): return np.vstack([s, s[rng.integers(0, len(s), n - len(s))]]) if n > len(s) else s
            ga, gb = fill(ga), fill(gb)
            rr, cc = linear_sum_assignment(((ga[:, None, :] - gb[None, :, :]) ** 2).sum(-1))
            gb2 = np.zeros_like(gb); gb2[rr] = gb[cc]
            _, nb = cKDTree(gb2).query(gb2, k=min(NEAR + 1, n))
            for i in range(n):
                if rng.random() < MIX:
                    j = nb[i][rng.integers(1, nb.shape[1])]
                    gb2[[i, j]] = gb2[[j, i]]
            a = np.full(n, bool(gr.get('accent')))
            if gr.get('accent') and gr.get('accent_exclude'):
                a &= ~inside(gb2, gr['accent_exclude'])
            outA.append(ga); outB.append(gb2); acc.append(a)
        keep = np.zeros(len(pA), bool)
        for gr in groups:
            if gr.get('room'): keep |= inside(pA, gr['room'])
        room = pA[~inA | (keep & ~movedA)]
        still = pA[inA & ~movedA & ~keep]
        A = np.vstack(outA); B = np.vstack(outB); ac = np.concatenate(acc)
        order = np.argsort(ac, kind='stable')               # точки акцента в конце
        return room, pL, A[order], B[order], int((~ac).sum()), still

    sets = {k: build(d, 7 + i * 4) for i, (k, d) in enumerate(STEPS.items())}
    allp = np.vstack([np.vstack(sets['lg'][:4]), sets['lg'][5]])
    x0, y0 = allp.min(0) - 4; x1, y1 = allp.max(0) + 4
    box = [int(round(x0)), int(round(y0)), int(round(x1 - x0)), int(round(y1 - y0))]

    def pack(s):
        out = []
        for x, y in s:
            for v in (int(round(x)), int(round(y))):
                out.append(ABC[v // 64] + ABC[v % 64])
        return ''.join(out)
    data = {}
    for k, (room, you, a, b, nplain, still) in sets.items():
        data[k] = {'step': STEPS[k], 'box': box, 'room': pack(room), 'still': pack(still), 'you': pack(you),
                   'move': [pack(a), pack(b)], 'accentFrom': nplain}
        print(cfg['key'], k, 'шаг', STEPS[k], 'фон', len(room), 'стоит', len(still), 'ведущая', len(you),
              'движется', len(a), 'из них акцент', len(a) - nplain)
    print(cfg['key'], 'рамка', box, 'пропорция', round(box[2] / box[3], 4))
    return cfg['key'], data


out = sys.argv[1]
scenes = dict(scene(path) for path in sys.argv[2:])
head = ('/* Точки сцен первого экрана /nenasilstvennoe-obshchenie: ' + ', '.join(scenes) + '.\n'
        '   Собрано скриптом scene-src/build_dots.py (как — в его начале и в README), руками не править. */\n')
open(out, 'w').write(head + 'window.nvcSceneDots = ' + json.dumps(scenes, separators=(',', ':'), ensure_ascii=False) + ';\n')
for k, v in scenes.items():
    print(k, 'символов', len(json.dumps(v, separators=(',', ':'), ensure_ascii=False)))
print('записано', out, os.path.getsize(out), 'байт')
