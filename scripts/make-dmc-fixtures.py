"""Generates synthetic DMC test images with known ground truth (tests/fixtures/dmc).

They are NOT real certificates: the board name, student and marks are made up and every image carries a
"SAMPLE - TEST IMAGE" watermark. They imitate the table layouts of Pakistani SSC/HSSC DMCs so the
scanner can be measured against exact expected values.

Run:  python scripts/make-dmc-fixtures.py
"""
import json, math, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

OUT = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'dmc')
os.makedirs(OUT, exist_ok=True)
FONTS = 'C:/Windows/Fonts/'
def font(name, size):
    try: return ImageFont.truetype(FONTS + name, size)
    except OSError: return ImageFont.load_default()

random.seed(7)

INTER = [  # name, max, part1, part2  (total = p1 + p2)
    ('English', 200, 68, 71), ('Urdu', 200, 70, 74), ('Islamiyat', 50, 0, 44), ('Pakistan Studies', 50, 0, 41),
    ('Physics', 200, 81, 88), ('Chemistry', 200, 77, 79), ('Biology', 200, 85, 90),
]
MATRIC = [  # code, name, max, obtained, grade
    ('011', 'English', 150, 121, 'A'), ('012', 'Urdu', 150, 128, 'A+'), ('013', 'Islamiyat', 100, 88, 'A+'),
    ('014', 'Pakistan Studies', 100, 79, 'B'), ('015', 'Mathematics', 150, 133, 'A+'), ('016', 'Physics', 150, 117, 'A'),
    ('017', 'Chemistry', 150, 124, 'A'), ('018', 'Computer Science', 100, 91, 'A+'),
]

def watermark(img):
    d = ImageDraw.Draw(img)
    f = font('arialbd.ttf', 22)
    d.text((img.width - 330, 12), 'SAMPLE - TEST IMAGE', fill=(200, 60, 60), font=f)

def hssc(rows, override=None, name='AYESHA KHAN'):
    """Layout A: S.No | Subject | Max | Part-I | Part-II | Total, then Grand Total."""
    W, H = 1600, 1150
    img = Image.new('RGB', (W, H), (250, 249, 244))
    d = ImageDraw.Draw(img)
    big, mid, reg, bold = font('arialbd.ttf', 34), font('arialbd.ttf', 26), font('arial.ttf', 25), font('arialbd.ttf', 25)
    d.text((W // 2, 50), 'BOARD OF INTERMEDIATE AND SECONDARY EDUCATION, SAMPLETOWN', fill=(20, 30, 90), font=big, anchor='mm')
    d.text((W // 2, 100), 'Higher Secondary School Certificate (Part-II) Annual Examination 2025', fill=(20, 20, 20), font=mid, anchor='mm')
    d.text((80, 160), f'This is to certify that {name} son of Imran Khan', fill=(20, 20, 20), font=reg)
    d.text((80, 205), 'Roll No: 412345        Registration No: 2023-PSH-77821', fill=(20, 20, 20), font=reg)
    cols = [80, 170, 700, 880, 1060, 1260, 1480]
    heads = ['S.No', 'Subject', 'Max Marks', 'Part-I', 'Part-II', 'Total']
    y = 280
    d.rectangle([cols[0] - 10, y - 12, cols[-1], y + 40], outline=(40, 40, 40), width=2)
    for x, h in zip(cols, heads): d.text((x, y), h, fill=(10, 10, 10), font=bold)
    y += 60
    total_max = total_obt = 0
    truth = []
    for i, (n, mx, p1, p2) in enumerate(rows, 1):
        tot = p1 + p2
        if override and n in override: tot = override[n]
        cells = [str(i), n, str(mx), str(p1) if p1 else '-', str(p2), str(tot)]
        for x, c in zip(cols, cells): d.text((x, y), c, fill=(15, 15, 15), font=reg)
        d.line([cols[0] - 10, y + 40, cols[-1], y + 40], fill=(150, 150, 150), width=1)
        truth.append({'name': n, 'obtained': tot, 'total': mx})
        total_max += mx; total_obt += tot
        y += 56
    y += 10
    d.text((cols[1], y), 'Grand Total', fill=(10, 10, 10), font=bold)
    d.text((cols[2], y), str(total_max), fill=(10, 10, 10), font=bold)
    d.text((cols[5], y), str(total_obt), fill=(10, 10, 10), font=bold)
    d.text((80, y + 80), f'Result: PASS      Grade: A      Percentage: {total_obt / total_max * 100:.2f}%', fill=(20, 20, 20), font=reg)
    watermark(img)
    return img, {'level': 'inter', 'subjects': truth, 'total_obtained': total_obt, 'total_max': total_max}

def ssc(rows):
    """Layout B: Code | Subject | Max Marks | Marks Obtained | Grade (no Part columns)."""
    W, H = 1500, 1150
    img = Image.new('RGB', (W, H), (255, 255, 255))
    d = ImageDraw.Draw(img)
    big, reg, bold = font('timesbd.ttf', 36), font('times.ttf', 27), font('timesbd.ttf', 27)
    d.text((W // 2, 55), 'SAMPLE BOARD OF INTERMEDIATE & SECONDARY EDUCATION', fill=(0, 60, 40), font=big, anchor='mm')
    d.text((W // 2, 105), 'Secondary School Certificate Annual Examination 2024', fill=(0, 0, 0), font=reg, anchor='mm')
    d.text((70, 165), 'Name: BILAL AHMED            Roll No. 228190', fill=(0, 0, 0), font=reg)
    cols = [70, 180, 760, 980, 1250]
    heads = ['Code', 'Subject', 'Max Marks', 'Obtained', 'Grade']
    y = 240
    for x, h in zip(cols, heads): d.text((x, y), h, fill=(0, 0, 0), font=bold)
    d.line([60, y + 42, 1420, y + 42], fill=(0, 0, 0), width=2)
    y += 62
    truth = []; tm = to = 0
    for code, n, mx, ob, g in rows:
        for x, c in zip(cols, [code, n, str(mx), str(ob), g]): d.text((x, y), c, fill=(0, 0, 0), font=reg)
        truth.append({'name': n, 'obtained': ob, 'total': mx}); tm += mx; to += ob
        y += 58
    d.line([60, y, 1420, y], fill=(0, 0, 0), width=2)
    d.text((cols[1], y + 18), 'Total Marks', fill=(0, 0, 0), font=bold)
    d.text((cols[2], y + 18), str(tm), fill=(0, 0, 0), font=bold)
    d.text((cols[3], y + 18), str(to), fill=(0, 0, 0), font=bold)
    watermark(img)
    return img, {'level': 'matric', 'subjects': truth, 'total_obtained': to, 'total_max': tm}

def on_background(img, scale=0.75, tilt=0):
    bg = Image.new('RGB', (int(img.width * 1.25), int(img.height * 1.3)), (92, 64, 44))  # wooden table
    small = img.resize((int(img.width * scale * 1.2), int(img.height * scale * 1.2)))
    if tilt: small = small.rotate(tilt, expand=True, fillcolor=(92, 64, 44))
    bg.paste(small, ((bg.width - small.width) // 2, (bg.height - small.height) // 2))
    return bg

def uneven_light(img, strength=0.55):
    w, h = img.size
    grad = Image.linear_gradient('L').resize((w, h)).rotate(35, expand=False)
    dark = ImageEnhance.Brightness(img).enhance(1 - strength)
    return Image.composite(img, dark, grad)

def glare(img):
    over = Image.new('L', img.size, 0)
    ImageDraw.Draw(over).ellipse([img.width * 0.55, img.height * 0.05, img.width * 0.95, img.height * 0.3], fill=235)
    over = over.filter(ImageFilter.GaussianBlur(40))
    return Image.composite(Image.new('RGB', img.size, (255, 255, 255)), img, over)

def perspective(img, k=0.06):
    w, h = img.size
    # map a slightly trapezoid page (photo taken at an angle)
    coeffs = find_coeffs([(0, 0), (w, 0), (w, h), (0, h)], [(w * k, 0), (w * (1 - k / 2), h * k / 2), (w, h), (0, h * (1 - k / 3))])
    return img.transform((w, h), Image.PERSPECTIVE, coeffs, Image.BICUBIC, fillcolor=(120, 110, 100))

def find_coeffs(pa, pb):
    import numpy as np
    m = []
    for p1, p2 in zip(pa, pb):
        m.append([p1[0], p1[1], 1, 0, 0, 0, -p2[0] * p1[0], -p2[0] * p1[1]])
        m.append([0, 0, 0, p1[0], p1[1], 1, -p2[1] * p1[0], -p2[1] * p1[1]])
    A = np.array(m, dtype=float); B = np.array(pb, dtype=float).reshape(8)
    return list(np.linalg.solve(A, B))

def smudge(img, box):
    region = img.crop(box).filter(ImageFilter.GaussianBlur(4))
    img.paste(region, box[:2]); return img

def save(img, name, truth, note, quality=85):
    img.convert('RGB').save(os.path.join(OUT, name), 'JPEG', quality=quality)
    cases.append({'file': name, 'note': note, **truth})

cases = []
a, ta = hssc(INTER)
save(a, '01-clear-hssc.jpg', ta, 'Clear, straight HSSC (Part I + Part II layout)')
save(a.filter(ImageFilter.GaussianBlur(1.8)), '02-blurry-hssc.jpg', ta, 'Blurry photo (Gaussian blur 1.8 px)')
save(a.resize((640, int(640 * a.height / a.width))), '03-lowres-hssc.jpg', ta, 'Low resolution (640 px wide)', 70)
save(a.rotate(90, expand=True), '04-rotated90-hssc.jpg', ta, 'Rotated 90 degrees')
save(on_background(a, 0.8, tilt=4), '05-tilted-on-table.jpg', ta, 'Tilted 4 degrees, on a dark table')
save(uneven_light(a), '06-dark-uneven-light.jpg', ta, 'Dark / uneven lighting (shadow gradient)')
save(glare(a), '07-glare.jpg', ta, 'Glare patch over the top right')
b, tb = ssc(MATRIC)
save(b, '08-clear-ssc-layout.jpg', tb, 'Different layout: SSC with subject codes and grades')
save(a, '09-compressed.jpg', ta, 'Heavy JPEG compression (quality 12)', 12)
sm, tsm = hssc(INTER)
smudge(sm, (1250, 556, 1340, 600))  # Physics total (row 5) smudged
tsm = json.loads(json.dumps(tsm)); tsm['unclear'] = ['Physics']
save(sm, '10-smudged-physics.jpg', tsm, 'Physics total is smudged (must be flagged, not guessed)')
inv, tinv = hssc([('English', 200, 68, 71), ('Physics', 200, 81, 88), ('Computer Science', 100, 50, 60), ('Mathematics', 200, 90, 95)])
save(inv, '11-invalid-cs-110.jpg', tinv, 'Computer Science 110 / 100 printed (must be flagged invalid)')
save(a.filter(ImageFilter.GaussianBlur(4.5)), '12-very-blurry.jpg', ta, 'Very blurry (must warn: retake photo)')
save(perspective(a), '13-perspective.jpg', ta, 'Photographed at an angle (perspective)')

with open(os.path.join(OUT, 'truth.json'), 'w') as f: json.dump(cases, f, indent=1)
print(len(cases), 'fixtures written to', os.path.abspath(OUT))
