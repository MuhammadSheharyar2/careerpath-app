import { describe, it, expect } from 'vitest';
import { checkRow, validateRows, summarize, percentOf, documentMismatch, confLevel } from '../src/lib/marks.js';
import { parseDmcWords, readMarks, fixDigits, readDetails } from '../src/lib/dmcParse.js';
import { estimateSkew, adaptiveThreshold, blurScore, assessQuality, looksSideways } from '../src/lib/imageProc.js';

// ---- helpers: fake OCR words laid out like a table ----
const W = (text, x, y, conf = 95) => ({ text, conf, x0: x, x1: x + text.length * 10, y0: y, y1: y + 20 });
const line = (y, cells, conf) => cells.map(([t, x]) => W(t, x, y, conf));

describe('marks validation', () => {
  it('flags obtained > total as invalid and keeps it out of the percentage', () => {
    const rows = [
      { name: 'Mathematics', obtained: '85', total: '100' },
      { name: 'Physics', obtained: '72', total: '100' },
      { name: 'Computer Science', obtained: '110', total: '100' },
      { name: 'English', obtained: '65', total: '75' },
    ];
    const s = summarize(rows);
    expect(s.rows[2].status).toBe('invalid');
    expect(s.obtained).toBe(222);
    expect(s.total).toBe(275);
    expect(s.percent).toBe(80.73);
    expect(s.excluded.map((e) => e.name)).toEqual(['Computer Science']);
  });
  it('treats an empty mark as missing, not zero; an explicit 0 is valid', () => {
    expect(checkRow({ name: 'Urdu', obtained: '', total: '100' }).status).toBe('missing');
    expect(checkRow({ name: 'Urdu', obtained: '0', total: '100' }).status).toBe('valid');
    const s = summarize([{ name: 'A', obtained: '', total: '100' }, { name: 'B', obtained: '50', total: '100' }]);
    expect(s.total).toBe(100); // the missing row's 100 is not counted
  });
  it('rejects negative, zero-total, missing-total and duplicates', () => {
    expect(checkRow({ name: 'X', obtained: '-1', total: '100' }).status).toBe('invalid');
    expect(checkRow({ name: 'X', obtained: '5', total: '0' }).status).toBe('invalid');
    expect(checkRow({ name: 'X', obtained: '5', total: '' }).status).toBe('incomplete');
    const v = validateRows([{ name: 'Physics', obtained: '1', total: '2' }, { name: 'physics ', obtained: '1', total: '2' }]);
    expect(v[1].status).toBe('invalid');
  });
  it('leaves unconfirmed uncertain rows out when confirmation is required', () => {
    const s = summarize([{ name: 'A', obtained: '50', total: '100', needsCheck: true }, { name: 'B', obtained: '40', total: '50' }], { requireConfirmed: true });
    expect(s.used).toBe(1);
    expect(s.percent).toBe(80);
  });
  it('percent and mismatch helpers', () => {
    expect(percentOf(945, 1100)).toBe(85.91);
    expect(percentOf(110, 100)).toBeNull();
    expect(documentMismatch({ used: 2, obtained: 150, total: 200 }, 160, 200)).toMatch(/160/);
    expect(confLevel(90)).toBe('high'); expect(confLevel(70)).toBe('medium'); expect(confLevel(40)).toBe('low'); expect(confLevel(null)).toBe('unknown');
  });
});

describe('DMC parser', () => {
  it('fixes letters inside numbers only', () => {
    expect(fixDigits('1OO 8S lO')).toBe('100 85 lO');
    expect(fixDigits('Roll 4l2345')).toBe('Roll 4l2345'); // long numbers are not touched
    expect(fixDigits('BOARD')).toBe('BOARD');
  });

  it('reads an HSSC table with Part I + Part II and ignores serial numbers and codes', () => {
    const words = [
      ...line(0, [['BOARD', 0], ['OF', 60], ['INTERMEDIATE', 90], ['AND', 230], ['SECONDARY', 270], ['EDUCATION,', 380], ['PESHAWAR', 490]]),
      ...line(40, [['Higher', 0], ['Secondary', 70], ['School', 170], ['Certificate', 240], ['Annual', 360], ['Examination', 430], ['2025', 550]]),
      ...line(80, [['Roll', 0], ['No:', 50], ['412345', 100]]),
      ...line(120, [['S.No', 0], ['Subject', 60], ['Max', 300], ['Part-I', 380], ['Part-II', 460], ['Total', 560]]),
      ...line(160, [['1', 0], ['English', 60], ['200', 300], ['68', 380], ['71', 460], ['139', 560]]),
      ...line(200, [['2', 0], ['Urdu', 60], ['200', 300], ['70', 380], ['74', 460], ['144', 560]]),
      ...line(240, [['3', 0], ['Physics', 60], ['200', 300], ['81', 380], ['88', 460], ['169', 560]]),
      ...line(280, [['4', 0], ['Chemistry', 60], ['200', 300], ['77', 380], ['79', 460], ['156', 560]]),
      ...line(320, [['Grand', 0], ['Total', 60], ['800', 300], ['608', 560]]),
    ];
    const r = parseDmcWords(words);
    expect(r.level).toBe('inter');
    expect(r.subjects.map((s) => [s.name, s.obtained, s.total])).toEqual([
      ['English', 139, 200], ['Urdu', 144, 200], ['Physics', 169, 200], ['Chemistry', 156, 200],
    ]);
    expect(r.total_obtained).toBe(608);
    expect(r.details.roll_number).toBe('412345');
    expect(r.details.year).toBe('2025');
    expect(r.details.exam_type).toBe('HSSC (Intermediate) · Annual'); // no Part on the title line -> none guessed
    expect(r.subjects.every((s) => s.confidence === 'high')).toBe(true);
  });

  it('keeps an obtained mark above the total as read (flagged), never swaps in another number', () => {
    const words = [
      ...line(0, [['Computer', 0], ['Science', 90], ['100', 300], ['110', 400]]),
      ...line(40, [['Mathematics', 0], ['100', 300], ['85', 400]]),
    ];
    const r = parseDmcWords(words);
    const cs = r.subjects.find((s) => s.name === 'Computer Science');
    expect(cs.obtained).toBe(110);
    expect(cs.total).toBe(100);
    expect(checkRow(cs).status).toBe('invalid');
  });

  it('marks low-confidence digits as needing a check', () => {
    const r = parseDmcWords([...line(0, [['Physics', 0]], 95), W('100', 300, 0, 92), W('7?', 400, 0, 40)]);
    // "7?" is not a clean number -> no obtained mark invented
    expect(r.subjects[0].obtained).toBeNull();
    expect(r.subjects[0].needsCheck).toBe(true);
    const r2 = parseDmcWords([...line(0, [['Physics', 0]], 95), W('100', 300, 0, 92), W('78', 400, 0, 41)]);
    expect(r2.subjects[0].obtained).toBe(78);
    expect(r2.subjects[0].confidence).toBe('low');
    expect(r2.subjects[0].needsCheck).toBe(true);
  });

  it('does not guess when the layout is ambiguous', () => {
    const m = readMarks([{ value: 68, conf: 95, x0: 0, x1: 10, y0: 0, y1: 20 }, { value: 71, conf: 95, x0: 20, x1: 30, y0: 0, y1: 20 }], null);
    expect(m.obtained).toBeNull();
    expect(m.needsCheck).toBe(true);
    const parts = readMarks([100, 40, 30, 75].map((v, i) => ({ value: v, conf: 95, x0: i * 20, x1: i * 20 + 10, y0: 0, y1: 20 })), null);
    expect(parts.obtained).toBe(75);
    expect(parts.needsCheck).toBe(true); // 40 + 30 != 75
  });

  it('reads student details', () => {
    const d = readDetails('This is to certify that MUHAMMAD ALI KHAN son of Ahmad\nSecondary School Certificate Annual Examination 2024\nRoll No. 123456  Grade: A+  Result: PASS');
    expect(d.student_name).toBe('Muhammad Ali Khan');
    expect(d.level).toBe('matric');
    expect(d.grade).toBe('A+');
    expect(d.result.toLowerCase()).toBe('pass');
    expect(d.year).toBe('2024');
  });
});

describe('image clean-up', () => {
  // draws horizontal "text lines" tilted by `deg`, returns a greyscale image
  const page = (w, h, deg) => {
    const g = new Uint8ClampedArray(w * h).fill(235);
    const t = Math.tan((deg * Math.PI) / 180);
    for (let row = 30; row < h - 30; row += 24) {
      for (let x = 20; x < w - 20; x += 1) {
        if ((x % 14) < 9) for (let k = 0; k < 6; k += 1) { const y = Math.round(row + k + x * t); if (y >= 0 && y < h) g[y * w + x] = 30; }
      }
    }
    return g;
  };
  it('finds the skew angle of tilted text lines', () => {
    const w = 400; const h = 300;
    const bin = adaptiveThreshold(page(w, h, 4), w, h);
    expect(Math.abs(estimateSkew(bin, w, h) - 4)).toBeLessThanOrEqual(0.5);
    const bin0 = adaptiveThreshold(page(w, h, 0), w, h);
    expect(Math.abs(estimateSkew(bin0, w, h))).toBeLessThanOrEqual(0.5);
    expect(looksSideways(bin0, w, h)).toBe(false);
  });
  it('blur score is lower for a smoothed image and the quality check says so', () => {
    const w = 200; const h = 120;
    const sharp = page(w, h, 0);
    const soft = new Uint8ClampedArray(sharp.length);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      let s = 0; let c = 0;
      for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) { const yy = y + dy; const xx = x + dx; if (yy >= 0 && yy < h && xx >= 0 && xx < w) { s += sharp[yy * w + xx]; c += 1; } }
      soft[y * w + x] = s / c;
    }
    expect(blurScore(soft, w, h)).toBeLessThan(blurScore(sharp, w, h) / 4);
    expect(assessQuality({ blur: 10, mean: 200, contrast: 60, glare: 0, width: 1200, height: 900 }).tooBlurry).toBe(true);
    expect(assessQuality({ blur: 900, mean: 200, contrast: 60, glare: 0, width: 1200, height: 900 }).warnings).toEqual([]);
  });
});

// ---- Multi-part SSC layout (9th/10th theory + practical, marks in words), as on KP board DMCs ----
describe('multi-part SSC layout', () => {
  const xs = [300, 340, 380, 420, 460, 520, 580, 640, 700, 780];
  const row = (y, name, nums, words) => [
    W(name, 40, y),
    ...nums.map((n, i) => (n === null ? null : W(String(n), xs[i], y))).filter(Boolean),
    ...words.split(' ').map((w, i) => W(w, 860 + i * 90, y)),
  ];
  const doc = () => [
    ...line(10, [['BOARD', 100], ['OF', 160], ['INTERMEDIATE', 200], ['&', 330], ['SECONDARY', 350], ['EDUCATION', 460]]),
    ...line(40, [['KHYBER', 100], ['PAKHTUNKHWA,', 170], ['PAKISTAN', 300]]),
    ...line(70, [['SECONDARY', 100], ['SCHOOL', 200], ['CERTIFICATE', 270], ['EXAMINATION', 390]]),
    ...line(100, [['Certified', 40], ['that', 130], ['SARA', 200], ['AHMED', 260]]),
    ...line(125, [['Son/Daughter', 40], ['of', 170], ['AHMED', 200], ['ALI', 260]]),
    ...row(200, 'ENGLISH', [75, 75, null, null, 150, 70, null, 72, null, 142], 'One Hundred Forty-Two'),
    ...row(230, 'MATHS', [75, 75, null, null, 150, 74, null, 74, null, 148], 'One Hundred Forty-Eight'),
    ...row(260, 'PHYSICS', [65, 65, 10, 10, 150, 60, 10, 61, 9, 140], 'One Hundred Forty'),
    // a max-marks cell was lost (65), the obtained parts still add up
    ...row(290, 'BIOLOGY', [65, null, 10, 10, 150, 63, 10, 63, 10, 146], 'One Hundred Forty-Six'),
    ...line(320, [['Total', 300], ['600', 460], ['576-A1', 780], ['Five', 860], ['Hundred', 950], ['Seventy-Six', 1040]]),
  ];

  it('reads the subject total and obtained total, not a part', () => {
    const r = parseDmcWords(doc());
    expect(r.subjects.map((s) => `${s.name} ${s.obtained}/${s.total}`)).toEqual([
      'English 142/150', 'Mathematics 148/150', 'Physics 140/150', 'Biology 146/150',
    ]);
  });
  it('ignores a subject word in the heading and reads SSC, name, grand total and grade', () => {
    const r = parseDmcWords(doc());
    expect(r.subjects.filter((s) => s.name === 'Pakistan Studies')).toHaveLength(0);
    expect(r.level).toBe('matric');
    expect(r.details.student_name).toBe('Sara Ahmed');
    expect([r.total_obtained, r.total_max]).toEqual([576, 600]);
    expect(r.details.grade).toBe('A1');
  });
  it('clears a row only because both printed grand totals match the rows', () => {
    const r = parseDmcWords(doc());
    expect(r.subjects.every((s) => !s.needsCheck)).toBe(true);
    // break the grand maximum: Biology's unconfirmed total must stay flagged
    const broken = doc().map((w) => (w.text === '600' ? { ...w, text: '650' } : w));
    const b = parseDmcWords(broken).subjects.find((s) => s.name === 'Biology');
    expect(b.needsCheck).toBe(true);
  });
  it('flags a row when the number and the marks in words disagree', () => {
    const bad = doc().map((w) => (w.text === 'Forty-Eight' ? { ...w, text: 'Forty-Three' } : w));
    const m = parseDmcWords(bad).subjects.find((s) => s.name === 'Mathematics');
    expect(m.needsCheck).toBe(true);
    expect(m.note).toMatch(/do not match/);
    expect(m.obtained).toBe(148); // never replaced by the words value
  });
});

describe('subjects we do not recognise', () => {
  const xs = [300, 360, 420];
  const r = (y, name, nums) => [...name.split(' ').map((w, i) => W(w, 40 + i * 70, y)), ...nums.map((n, i) => W(String(n), xs[i], y))];
  it('keeps an unknown subject row (flagged) instead of dropping it, but not headings', () => {
    const words = [
      ...line(10, [['Subject', 40], ['Max', 300], ['Total', 420]]),
      ...r(40, 'English', [100, 80]),
      ...r(70, 'Health Education', [50, 45]),
      ...r(100, 'Physics', [100, 77]),
      ...line(130, [['Date', 40], ['12', 300], ['2021', 360]]),
    ];
    const res = parseDmcWords(words);
    expect(res.subjects.map((s) => s.name)).toEqual(['English', 'Health Education', 'Physics']);
    const t = res.subjects[1];
    expect([t.obtained, t.total, t.needsCheck]).toEqual([45, 50, true]);
    expect(t.note).toMatch(/not a subject we recognise/);
  });
});
