"""Trim rendered sprites and pack them into atlases plus a manifest.
   python3 pack.py <jobs.json> <render dir> <out dir> [tile]"""
import json, os, sys
from PIL import Image

jobs_file, rdir, out = sys.argv[1:4]
tile = int(sys.argv[4]) if len(sys.argv) > 4 else 64
SIZE = 2048
jobs = json.load(open(jobs_file))
meta = json.load(open(os.path.join(rdir, 'meta.json')))
items = []
for j in jobs:
    m = meta[j['as']]
    im = Image.open(os.path.join(rdir, j['as'] + '.png')).convert('RGBA')
    lab = None
    if m.get('label'):
        lab = Image.open(os.path.join(rdir, j['as'] + '.label.png')).convert('RGBA')
    bb = im.getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox() or (0, 0, 1, 1)
    im = im.crop(bb)
    if lab:
        lab = lab.crop(bb)
    items.append((j['key'], im, lab, m, bb))
items.sort(key=lambda t: (-t[1].height, -t[1].width))
atlases, labels, sprites = [], [], {}
cur = None
x = y = row = 0
PAD = 2
for key, im, lab, m, bb in items:
    w, h = im.size
    if cur is None or x + w > SIZE:
        x, y, row = 0, y + row + PAD, 0
    if cur is None or y + h > SIZE:
        cur = Image.new('RGBA', (SIZE, SIZE)); atlases.append(cur)
        labels.append(Image.new('RGBA', (SIZE, SIZE)))
        x = y = row = 0
    cur.paste(im, (x, y))
    if lab:
        labels[-1].paste(lab, (x, y))
    sprites[key] = {
        'a': len(atlases) - 1, 'x': x, 'y': y, 'w': w, 'h': h,
        'ax': round(m['ax'] - bb[0], 2), 'ay': round(m['ay'] - bb[1], 2),
        's': m['scale'],
        'fx0': round(m['fx0'], 3), 'fx1': round(m['fx1'], 3), 'fy0': round(m['fy0'], 3), 'fy1': round(m['fy1'], 3),
        'hz': round(m['hz'], 3), 'z0': round(m['z0'], 3),
        **({'l': True} if lab else {}),
    }
    x += w + PAD
    row = max(row, h)
os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if f.endswith('.png') or f.endswith('.webp') or f == 'manifest.json':
        os.remove(os.path.join(out, f))
names, lnames = [], []
for i, (a, l) in enumerate(zip(atlases, labels)):
    used = a.getbbox()
    if used:  # shrink the last sheet to what it holds
        a = a.crop((0, 0, SIZE, used[3])); l = l.crop((0, 0, SIZE, used[3]))
    # colours as high-quality WebP (alpha kept lossless): a third of the PNG size
    n = f'atlas{i}.webp'; a.save(os.path.join(out, n), quality=90, method=6); names.append(n)
    ln = f'labels{i}.png'
    # labels only need one bit: red where a roof is
    Image.merge('LA', (l.getchannel('R'), l.getchannel('A'))).save(os.path.join(out, ln), optimize=True); lnames.append(ln)
json.dump({'tile': tile, 'atlases': names, 'labels': lnames, 'sprites': sprites}, open(os.path.join(out, 'manifest.json'), 'w'), separators=(',', ':'))
total = sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out))
print(f'{len(sprites)} sprites in {len(names)} atlases, {total/1e6:.2f} MB')
