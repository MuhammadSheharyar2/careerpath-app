import { describe, it, expect } from 'vitest';
import { readDetails, readBoard, parseDmcWords } from '../src/lib/dmcParse.js';
import { rowsToWords, textToRows } from '../src/lib/docRead.js';
import { parseCvDetails } from '../src/lib/cvParse.js';

describe('DMC details: board, father, group, part', () => {
  it('recognises boards from the board line only', () => {
    expect(readBoard('BOARD OF INTERMEDIATE AND SECONDARY EDUCATION, PESHAWAR')).toBe('BISE Peshawar');
    expect(readBoard('Board of Intermediate & Secondary Education Abbottabad')).toBe('BISE Abbottabad');
    expect(readBoard('BISE D.G. Khan')).toBe('BISE Dera Ghazi Khan');
    expect(readBoard('FEDERAL BOARD OF INTERMEDIATE AND SECONDARY EDUCATION ISLAMABAD')).toBe('Federal Board (FBISE), Islamabad');
    expect(readBoard('Board of Secondary Education, Karachi')).toBe('Board of Secondary Education Karachi');
    // a college city elsewhere on the page is not the board
    expect(readBoard('SAMPLE BOARD OF EDUCATION\nGovt College Multan')).toBe(null);
  });
  it('reads father name, group and treats "Part I & II" as the full certificate', () => {
    const d = readDetails("BOARD OF INTERMEDIATE AND SECONDARY EDUCATION, MARDAN\nHigher Secondary School Certificate (Part I & II) Annual Examination 2024\nName: ALI KHAN\nFather's Name: AKBAR KHAN\nRoll No: 123456\nGroup: Pre-Engineering");
    expect(d).toMatchObject({ board: 'BISE Mardan', father_name: 'Akbar Khan', group: 'Pre-Engineering', level: 'inter', exam_type: 'HSSC (Intermediate) · Annual', year: '2024', roll_number: '123456' });
    expect(readDetails('Higher Secondary School Certificate Part-II Examination 2023').exam_type).toMatch(/PART-II/);
    expect(readDetails('This is to certify that Sara Ahmed d/o Ahmed Raza has passed').father_name).toBe('Ahmed Raza');
  });
});

describe('Word / PDF tables → DMC marks', () => {
  it('keeps each subject with its own marks when read from table cells', () => {
    const rows = [
      ['Sr.', 'Subject', 'Max Marks', 'Marks Obtained', 'Grade'],
      ['1', 'English', '200', '139', 'B'], ['2', 'Pakistan Studies (Compulsory)', '50', '41', 'A1'],
      ['3', 'Physics', '200', '169', 'A1'], ['4', 'Computer Science', '200', '181', 'A1'],
      ['', 'Total', '650', '530', 'A'],
    ];
    const r = parseDmcWords(rowsToWords(rows));
    expect(r.subjects.map((s) => `${s.name} ${s.obtained}/${s.total}`)).toEqual(['English 139/200', 'Pakistan Studies 41/50', 'Physics 169/200', 'Computer Science 181/200']);
    expect([r.total_obtained, r.total_max]).toEqual([530, 650]);
  });
  it('splits .doc / text rows on tabs and wide spaces', () => {
    expect(textToRows('1\tEnglish\t200\t139\nUrdu    200   144')).toEqual([['1', 'English', '200', '139'], ['Urdu', '200', '144']]);
  });
});

describe('CV layouts', () => {
  it('reads a Europass-style CV (labels column, sub-labels, wrapped heading)', () => {
    const text = `PERSONAL INFORMATION Bilal Ahmed
House 12, Street 4, Hayatabad, Peshawar, Pakistan
+92 333 0001122
bilal.ahmed@example.com
WORK EXPERIENCE
Jul 2023 – Present Junior Web Developer
Sample Soft Solutions, Peshawar
• Built and maintained client websites using React and Node.js
EDUCATION AND
TRAINING
2019 – 2023 BS Computer Science
University of Peshawar
PERSONAL SKILLS
Mother tongue(s) Pashto
Other language(s) English, Urdu
Digital skills JavaScript, React, Git`;
    const r = parseCvDetails(text);
    expect(r.details.personal).toMatchObject({ name: 'Bilal Ahmed', email: 'bilal.ahmed@example.com', phone: '+92 333 0001122', location: 'Peshawar, Pakistan' });
    expect(r.details.experience).toEqual([{ title: 'Junior Web Developer', detail: 'Sample Soft Solutions, Peshawar', dates: 'Jul 2023 – Present', description: 'Built and maintained client websites using React and Node.js.' }]);
    expect(r.details.education).toEqual([{ title: 'BS Computer Science', detail: 'University of Peshawar', dates: '2019 – 2023', description: '' }]);
    expect(r.details.languages).toEqual(['Pashto', 'English', 'Urdu']);
    expect(r.skills).toEqual(['JavaScript', 'React', 'Git']);
  });
  it('refuses an unfilled template instead of filling instructions in', () => {
    const tpl = `PERSONAL INFORMATION Replace with First name(s) Surname(s)
Replace with house number, street name, city, postcode, country
Replace with telephone number
State e-mail address
WORK EXPERIENCE
Replace with dates (from - to) Replace with occupation or position held
Replace with employer's name and locality
EDUCATION AND TRAINING
Replace with qualification awarded
Mother tongue(s) Replace with mother tongue(s)`;
    const r = parseCvDetails(tpl);
    expect(r.template).toBe(true);
    expect(r.details.experience).toEqual([]);
  });
  it('"Role – Company" then "City | dates" (Pakistani ATS template)', () => {
    const r = parseCvDetails(`WORK EXPERIENCE
Operations Analyst – PayBridge Fintech
Islamabad, Pakistan  |  Jan 2024 – Present
• Reconciled daily settlements
Junior Coordinator – Crescent Logistics
Lahore, Pakistan  |  Jun 2022 – Dec 2023
• Coordinated dispatch schedules
SKILLS
SQL  •  Excel  •  Power BI`);
    expect(r.details.experience.map((e) => `${e.title} | ${e.detail} | ${e.dates}`)).toEqual([
      'Operations Analyst | PayBridge Fintech · Islamabad, Pakistan | Jan 2024 – Present',
      'Junior Coordinator | Crescent Logistics · Lahore, Pakistan | Jun 2022 – Dec 2023',
    ]);
    expect(r.skills).toEqual(['SQL', 'Excel', 'Power BI']);
  });
});

import { parseCvText, hasKeyword } from '../src/lib/scanParse.js';
describe('CV & Skills: no imaginary skills', () => {
  it('keywords match whole words only', () => {
    const t = 'excellent academic record, volunteered in healthcare';
    expect(['cad', 'excel', 'health'].map((w) => hasKeyword(t, w))).toEqual([false, false, false]);
    expect(parseCvText('Excellent academic record in healthcare.').skills).toEqual([]);
  });
  it('splits technical and soft skills, removes duplicates and languages', () => {
    const r = parseCvDetails(`EDUCATION
BSc A – B
2020 – 2024 | CGPA 3.2
FSc C – D
2018 – 2020
SKILLS
MATLAB, AutoCAD, Teamwork, Communication, Time Management, English, matlab
LANGUAGES
English, Urdu`);
    expect(r.technicalSkills).toEqual(['MATLAB', 'AutoCAD']);
    expect(r.softSkills).toEqual(['Teamwork', 'Communication', 'Time Management']);
    expect(r.details.education.map((e) => e.dates)).toEqual(['2020 – 2024', '2018 – 2020']);
  });
  it('with no Skills section, only tools written in the CV are offered — and flagged', () => {
    const r = parseCvDetails('EXPERIENCE\nIntern – Code Lab\n2024 – Present\n• Built reports in Excel and Python');
    expect(r.skills).toEqual(['Python', 'Excel']);
    expect(r.uncertain).toContain('skills');
  });
});

describe('DMC: noise rows from the photo edge', () => {
  const rows = (extra) => [
    ['Subject', 'Max Marks', 'Marks Obtained'],
    ['English', '200', '139'], ['Urdu', '200', '144'], ['Physics', '200', '169'], ['Chemistry', '200', '156'],
    extra, ['Total', '800', '608'],
  ];
  it('drops an unrecognised row without a total when the subjects already add up to the printed total', () => {
    const r = parseDmcWords(rowsToWords(rows(['Prin Dxq Nnr', '7', '0'])));
    expect(r.subjects.map((s) => s.name)).toEqual(['English', 'Urdu', 'Physics', 'Chemistry']);
  });
  it('keeps (and flags) an unrecognised row with marks when the total does not add up without it', () => {
    const r = parseDmcWords(rowsToWords([...rows(['Health Education', '50', '45']).slice(0, -1), ['Total', '850', '653']]));
    const h = r.subjects.find((s) => s.name === 'Health Education');
    expect(h).toBeTruthy(); expect(h.needsCheck).toBe(true);
  });
});
