"""Fronts, spines and backs of the volumes on the reading shelf.

    python -P pipeline/manga_jackets.py <folder with the full-size scans> [one book]

Fronts, and the backs of all but three books, are the publishers' own scans. The spine of Delicious in Dungeon is straightened
from a product photo. No picture of the other spines was found, so they are set from the lettering and colours of the same
book's cover. Orb, Smoking Behind the Supermarket and Oshi no Ko have no published back: theirs is laid out from the front in the same way.
"""
import os, sys, textwrap
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC, OUT, K, TALL = sys.argv[1], 'public/content/covers', 10, 1040  # K: working pixels per mm
# trim size and thickness in mm
BOOKS = {'one-piece': (126.4, 191, 17), 'vagabond': (133, 191, 22), 'smoking-behind-the-supermarket': (147, 210, 15), 'frieren': (127, 191, 16), 'orb': (149.5, 210, 25),
         'monster': (146.5, 210, 30), 'vinland-saga': (150, 204.5, 35), 'insomniacs-after-school': (147, 210, 15), 'delicious-in-dungeon': (146.3, 210, 16), 'oshi-no-ko': (127, 191, 20)}
FILE = {'one-piece': 'one-piece', 'vagabond': 'vagabond-r', 'smoking-behind-the-supermarket': 'smoking', 'frieren': 'frieren', 'orb': 'orb2', 'monster': 'monster', 'vinland-saga': 'vinland',
        'insomniacs-after-school': 'insomnia', 'delicious-in-dungeon': 'dungeon', 'oshi-no-ko': 'oshi'}
scan = lambda b, side='MAIN': Image.open(f'{SRC}/{FILE[b]}_{side}.jpg').convert('RGB')
part = lambda im, x0, y0, x1, y1: im.crop(tuple(int(v / 100 * s) for v, s in zip((x0, y0, x1, y1), im.size * 2)))
rgb = lambda im: np.asarray(im.convert('RGB')).astype(float)
ramp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)

def lift(im, alpha, color=None, least=0.0):
    """cut lettering out of a cover: `alpha` turns pixels into coverage"""
    a = rgb(im); m = alpha(a)
    if least:  # drop specks smaller than this share of the crop
        lab, n = ndimage.label(m > 0.2); size = ndimage.sum(m > 0.2, lab, range(n + 1)); m = m * (size >= least * m.size)[lab]
    out = np.dstack([a if color is None else np.ones_like(a) * color, m * 255]).astype('uint8')
    out = Image.fromarray(out, 'RGBA'); box = Image.fromarray((m > 0.35).astype('uint8') * 255).getbbox()
    return out.crop(box)
dark = lambda lo=60, hi=130: lambda a: 1 - ramp(a.max(2), lo, hi)
light = lambda lo=170, hi=225: lambda a: ramp(a.min(2), lo, hi)
red = lambda a: ramp(a[..., 0] - np.maximum(a[..., 1], a[..., 2]), 28, 70)

def paper(im, w, h, soft=0):
    out = im.resize((w, h), Image.LANCZOS)
    return out.filter(ImageFilter.GaussianBlur(soft)) if soft else out
def put(base, art, y, length, width, x=None, turn=True):
    """centre `art` across the strip with its start `y` mm from the head; returns where it ends"""
    if turn: art = art.rotate(-90, expand=True, resample=Image.BICUBIC)
    k = min(length * K / art.height, width * K / art.width); art = art.resize((max(1, round(art.width * k)), max(1, round(art.height * k))), Image.LANCZOS)
    cx = base.width / 2 if x is None else x * K
    base.paste(art, (round(cx - art.width / 2), round(y * K)), art)
    return y + art.height / K
def row(*arts, gap=0.35):
    """lines of a title set one after another"""
    h = max(a.height for a in arts); g = int(h * gap); W = Image.new('RGBA', (sum(a.width for a in arts) + g * (len(arts) - 1), h)); x = 0
    for a in arts: W.paste(a, (x, (h - a.height) // 2)); x += a.width + g
    return W
def text(s, size, color, name='georgia.ttf'):
    f = ImageFont.truetype(f'C:/Windows/Fonts/{name}', int(size * K)); b = f.getbbox(s); im = Image.new('RGBA', (b[2] + 8, b[3] + 8)); ImageDraw.Draw(im).text((2, 2), s, font=f, fill=color); return im.crop(im.getbbox())

def one_piece(w, h, sp):
    f = scan('one-piece'); S = paper(part(f, 0, 27, 12.5, 82), sp, h, 1.2)
    def solid(a):  # everything inside the yellow outline
        m = Image.fromarray(((np.ptp(a, 2) / (a.max(2) + 1) > 0.5) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5)); m = Image.fromarray(np.pad(np.asarray(m), 1)); ImageDraw.floodfill(m, (0, 0), 128)
        return (np.asarray(m)[1:-1, 1:-1] != 128) * 1.0
    d = ImageDraw.Draw(S); d.rectangle((0, h - 95, sp, h), fill='#ee2024')
    y = put(S, text('1', 13, '#a3201c', 'impact.ttf'), 7, 13, 12, turn=False)
    y = put(S, lift(part(f, 9, 3, 93, 25), solid), y + 6, 104, 15.2)
    put(S, lift(part(f, 9, 88.3, 43.5, 94), red), y + 6, 36, 6.4); return S
def vagabond(w, h, sp):
    f, b = scan('vagabond'), scan('vagabond', 'BACK'); S = Image.new('RGB', (sp, h), '#0d0c0d')
    y = put(S, lift(part(b, 20, 8, 82, 24.5), red), 10, 112, 17.5)
    y = put(S, lift(part(f, 40, 91.5, 72, 97.7), dark(70, 125), (236, 232, 224)), y + 10, 44, 6)
    put(S, text('1', 11, '#d23a2a', 'georgiab.ttf'), 173, 12, 12, turn=False); return S
def frieren(w, h, sp):
    f, b = scan('frieren'), scan('frieren', 'BACK'); S = paper(part(b, 0.8, 1, 5.5, 24), sp, h, 4)
    teal = lambda a: ramp(np.minimum(a[..., 1], a[..., 2]) - a[..., 0], 42, 90)
    art = part(b, 62, 32, 78, 78); band = paper(art, sp, int(sp * art.height / art.width)); S.paste(band, (0, h - band.height - 110))
    y = put(S, text('1', 9, '#23314a', 'georgia.ttf'), 7, 10, 10, turn=False)
    y = put(S, lift(part(f, 18, 2, 87.5, 17.4), teal, least=0.006), y + 5, 80, 12); put(S, lift(part(f, 18, 19.6, 85, 24), teal), y + 4, 34, 4)
    put(S, text('VIZ', 3.4, '#c3202f', 'ariblk.ttf'), 184, 5, 9, turn=False); return S
def monster(w, h, sp):
    f, b = scan('monster'), scan('monster', 'BACK'); S = paper(part(b, 30, 24, 60, 41), sp, h, 1)
    y = put(S, lift(part(f, 7, 56, 50.5, 73), dark(38, 74)), 12, 118, 25)
    put(S, text('1', 15, '#a9834f', 'georgia.ttf'), y + 12, 16, 16, turn=False); put(S, text('VIZ SIGNATURE', 2.6, '#e9ddd2', 'ariblk.ttf'), 199, 4, 24, turn=False); return S
def vinland(w, h, sp):
    f, b = scan('vinland-saga'), scan('vinland-saga', 'BACK'); S = paper(part(b, 0.6, 34, 4.8, 58), sp, h, 1)
    strip = part(b, 10, 0, 60, 3.6); S.paste(paper(strip, sp, int(sp * strip.height / strip.width)), (0, 0)); white = light(178, 235)
    put(S, text('1', 15, '#f2f7f8', 'georgiab.ttf'), 14, 16, 16, turn=False)
    y = put(S, row(lift(part(f, 22, 67.5, 81, 80), white), lift(part(f, 31, 80, 71, 91.7), white), gap=0.3), 40, 112, 21)
    put(S, lift(part(f, 35, 4, 67.5, 7), white), y + 9, 34, 6); return S
def insomniacs(w, h, sp):
    f = scan('insomniacs-after-school'); S = paper(part(f, 88, 44, 99, 52), sp, h, 45); k = dark(30, 75)
    d = part(f, 68.5, 32, 79, 39.8); y = put(S, lift(d, lambda a: ((np.indices(a.shape[:2])[0] / a.shape[0] - .5) ** 2 + (np.indices(a.shape[:2])[1] / a.shape[1] - .5) ** 2 < .2) * 1.0), 9, 11, 11, turn=False)
    y = put(S, row(lift(part(f, 45.5, 4, 95.5, 14), k), lift(part(f, 62, 14.5, 84.5, 21.5), k), lift(part(f, 55, 24, 86.5, 32), k), gap=0.28), y + 8, 118, 12.5)
    put(S, text('Makoto Ojiro', 4.2, '#26262b', 'georgiab.ttf'), y + 9, 40, 5); return S
def orb(w, h, sp):
    f = scan('orb'); S = paper(part(f, 82, 60, 92, 68), sp, h, 60); ink = dark(62, 120); d = ImageDraw.Draw(S)
    for i, t in ((9, 5), (18, 2)): d.rectangle((i, i, sp - i, h - i), outline='#241812', width=t)
    y = put(S, lift(part(f, 24, 6, 76, 24), ink, least=0.004), 10, 64, 20)
    y = put(S, lift(part(f, 28, 23.8, 72, 32.6), lambda a: ramp(150 - a[..., 1], 20, 70) * ramp(a[..., 0] - a[..., 1], 14, 34), least=0.0012), y + 5, 54, 14)
    y = put(S, lift(part(f, 63, 77.5, 79, 87), lambda a: 1 - ramp(a.max(2), 120, 185), least=0.012), y + 9, 20, 17, turn=False); put(S, lift(part(f, 67, 90, 85.5, 94), ink), 172, 26, 6); return S
def smoking(w, h, sp):
    f = scan('smoking-behind-the-supermarket'); S = paper(part(f, 56, 12.7, 60, 14.5), sp, h, 60); pink = lambda a: ramp(a[..., 0] - a[..., 1], 45, 95)
    a, b = lift(part(f, 4.8, 86.6, 74, 92.6), pink, (222, 84, 98), least=0.0012), lift(part(f, 12.5, 92, 96, 98.3), pink, (222, 84, 98), least=0.0012)
    y = put(S, text('1', 11, '#de5462', 'arialbd.ttf'), 9, 12, 11, turn=False)
    put(S, a, y + 8, 112, 6.2, x=sp / K * 0.68); put(S, b, y + 8, 132, 6.2, x=sp / K * 0.3); put(S, text('Jinushi', 4.6, '#39405c', 'arial.ttf'), 180, 24, 5); return S
def dungeon(w, h, sp):
    im = scan('delicious-in-dungeon', 'PT02'); q = [(14, 209), (176, 214), (194, 2524), (48, 2488)]; dst = [(0, 0), (sp, 0), (sp, h), (0, h)]; A, B = [], []
    for (x, y), (u, v) in zip(dst, q): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return im.transform((sp, h), Image.PERSPECTIVE, np.linalg.solve(np.array(A, float), np.array(B, float)), Image.BICUBIC)

oshi_ink = lambda a: np.maximum(1 - ramp(a.max(2), 70, 150), ramp(a[..., 0] - a[..., 1], 62, 105) * ramp(a[..., 0], 190, 225))
def oshi(w, h, sp):
    f = scan('oshi-no-ko'); S = Image.new('RGB', (sp, h), '#fdeaf3'); eye = part(f, 33.5, 17.5, 47, 35); e = paper(eye, sp, int(sp * eye.height / eye.width))
    y = put(S, lift(part(f, 5.5, 26.5, 9.4, 32.6), dark(70, 150)), 8, 10, 10, turn=False)
    y = put(S, lift(part(f, 9.5, 55, 90.5, 67), oshi_ink, least=0.0006), y + 6, 92, 15)
    put(S, text('Akasaka × Yokoyari', 3.6, '#1c1622', 'arialbd.ttf'), y + 5, 36, 4); S.paste(e, (0, h - e.height)); ImageDraw.Draw(S).rectangle((0, h - e.height - 8, sp, h - e.height), fill='#ec3f8f'); return S
def oshi_back(w, h):
    f = scan('oshi-no-ko'); B = Image.new('RGB', (w, h), '#fdeaf3'); eyes = part(f, 30, 18.4, 68, 28.4); e = paper(eyes, w, int(w * eyes.height / eyes.width)); y = h - e.height - 160
    B.paste(e, (0, y)); d = ImageDraw.Draw(B); d.rectangle((0, y - 10, w, y), fill='#ec3f8f'); d.rectangle((0, y + e.height, w, h), fill='#ec3f8f')
    put(B, lift(part(f, 9.5, 55, 90.5, 67), oshi_ink, least=0.0006), 24, 24, 92, turn=False)
    note(B, 'A doctor and his favourite idol end up far closer than either expected, and see the side of show business that fans do not.', 62, 5.2, '#1c1622', 'arial.ttf', 34); return B

def note(base, words, y, size, color, name, wide, lead=1.5):
    f = ImageFont.truetype(f'C:/Windows/Fonts/{name}', int(size * K)); d = ImageDraw.Draw(base)
    for l in textwrap.wrap(words, wide): d.text((base.width / 2, y * K), l, font=f, fill=color, anchor='ma'); y += size * lead
def orb_back(w, h):
    f = scan('orb'); B = f.resize((w, h), Image.LANCZOS); fill = Image.new('RGB', (w, h), tuple(int(v) for v in np.median(rgb(part(f, 82, 60, 92, 68)).reshape(-1, 3), 0))); m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m)
    x, y = w * 0.052, h * 0.036; cx, cy = w * 0.15, h * 0.105
    d.polygon([(cx, y), (w - cx, y), (w - cx, cy), (w - x, cy), (w - x, h - cy), (w - cx, h - cy), (w - cx, h - y), (cx, h - y), (cx, h - cy), (x, h - cy), (x, cy), (cx, cy)], fill=255); B.paste(fill, (0, 0), m)
    # the rope crosses the left border on the front, so the left half is the right half mirrored
    B.paste(B.crop((w // 2, 0, w, h)).transpose(Image.FLIP_LEFT_RIGHT).resize((w - w // 2, h)), (0, 0)); ink = dark(62, 120)
    for x in (0, w - int(w * 0.036)): B.paste(fill.crop((0, 0, int(w * 0.036), int(h * 0.8))), (x, int(h * 0.1)))
    globe = part(f, 82.4, 16.8, 92.6, 24.6); put(B, lift(globe, lambda a: ((np.indices(a.shape[:2])[0] / a.shape[0] - .5) ** 2 + (np.indices(a.shape[:2])[1] / a.shape[1] - .5) ** 2 < .245) * 1.0), 122, 34, 34, turn=False)
    put(B, lift(part(f, 24, 6, 76, 24), ink, least=0.004), 34, 30, 62, turn=False); note(B, 'In fifteenth-century Europe, a gifted boy meets a man who has staked his life on a forbidden idea: that the Earth moves.', 78, 5, '#241812', 'georgia.ttf', 38); return B
def smoking_back(w, h):
    f = scan('smoking-behind-the-supermarket'); B = paper(part(f, 56, 12.7, 60, 14.5), w, h, 60); pink = lambda a: ramp(a[..., 0] - a[..., 1], 45, 95)
    floor = part(f, 80, 84.2, 96, 85.8); B.paste(paper(floor, w, int(h * 0.2), 40), (0, h - int(h * 0.2))); ImageDraw.Draw(B).rectangle((0, h - int(h * 0.2) - 14, w, h - int(h * 0.2)), fill='#6d6c7c')
    a, b = lift(part(f, 4.8, 86.6, 74, 92.6), pink, (222, 84, 98), least=0.0012), lift(part(f, 12.5, 92, 96, 98.3), pink, (222, 84, 98), least=0.0012)
    y = put(B, a, 38, 20, 84, turn=False); put(B, b, y + 3, 20, 104, turn=False)
    note(B, 'A tired office worker and a supermarket cashier keep meeting for a cigarette after closing time.', 78, 5.2, '#39405c', 'arial.ttf', 30); return B

SPINE = {'one-piece': one_piece, 'vagabond': vagabond, 'smoking-behind-the-supermarket': smoking, 'frieren': frieren, 'orb': orb, 'monster': monster, 'vinland-saga': vinland, 'insomniacs-after-school': insomniacs, 'delicious-in-dungeon': dungeon, 'oshi-no-ko': oshi}
BACK = {'orb': orb_back, 'smoking-behind-the-supermarket': smoking_back, 'oshi-no-ko': oshi_back}
if __name__ == '__main__':
    for b, (w, h, sp) in BOOKS.items():
        if b not in (sys.argv[2:] or BOOKS): continue
        W, H, S = round(w * K), round(h * K), round(sp * K)
        sides = {'1': scan(b), '1-spine': SPINE[b](W, H, S), '1-back': BACK[b](W, H) if b in BACK else scan(b, 'BACK')}
        for k, im in sides.items():
            wide = sp if k == '1-spine' else w
            im.convert('RGB').resize((max(8, round(TALL * wide / h)), TALL), Image.LANCZOS).save(f'{OUT}/{b}-{k}.webp', quality=84, method=6)
        # all three sides in small: this is all the cabin loads until a book is chosen
        k = 512 / h; strip = Image.new('RGB', (round((2 * w + sp) * k), 512)); x = 0
        for n, wide in (('1', w), ('1-spine', sp), ('1-back', w)): strip.paste(sides[n].convert('RGB').resize((round((x + wide) * k) - round(x * k), 512), Image.LANCZOS), (round(x * k), 0)); x += wide
        strip.save(f'{OUT}/{b}-1-sheet.webp', quality=80, method=6)
        print(b, os.path.getsize(f'{OUT}/{b}-1-sheet.webp') // 1024, 'KB sheet,', sum(os.path.getsize(f'{OUT}/{b}-{k}.webp') for k in sides) // 1024, 'KB')
