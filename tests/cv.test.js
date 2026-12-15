import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { parseCvDetails, educationText, tidy } from '../src/lib/cvParse.js';

// OCR-style text of a made-up two-column CV (sidebar first, headings partly lost, icon noise, wrapped lines)
const FAKE = `
 ayesha.khan@example.com
. +92 321 7654321

Q Peshawar, Pakistan

e Python / SQL

* Data Analysis
(Excel, Power BI)
Public Speaking

@ Languages

e English
e Urdu

LJ] Projects

e Smart Attendance
(Final Year Project)
~ Face Recognition App

Ayesha Khan

Software Engineering Student

 ayesha.khan@example.com  +92 321 7654321  Peshawar, Pakistan

& Professional Summary

curious student who enjoys building useful software ,
and working with data

Education

UET Peshawar
BS Software Engineering - 2nd Year

2023 - Present

Intermediate (ICS)                     2021 - 2023

#8 Experience

Intern — Code Lab Peshawar         Jun 2024 - Aug 2024

Helped test web forms
and fixed small bugs.

@ Achievements

* Won 2nd prize in a college coding contest.

wr Interests
a   |   =   |   -
Chess               Reading               Cricket
`;

describe('CV text → builder blocks', () => {
  const r = parseCvDetails(FAKE);
  const d = r.details;

  it('reads personal details from the header and contact lines', () => {
    expect(d.personal).toEqual({ name: 'Ayesha Khan', title: 'Software Engineering Student', email: 'ayesha.khan@example.com', phone: '+92 321 7654321', location: 'Peshawar, Pakistan', linkedin: '' });
  });
  it('joins the summary and tidies wording without changing facts', () => {
    expect(d.summary).toBe('Curious student who enjoys building useful software, and working with data.');
  });
  it('builds education entries with their dates', () => {
    expect(d.education).toEqual([
      { title: 'UET Peshawar', detail: 'BS Software Engineering – 2nd Year', dates: '2023 – Present', description: '' },
      { title: 'Intermediate (ICS)', detail: '', dates: '2021 – 2023', description: '' },
    ]);
    expect(educationText(d.education)).toBe('UET Peshawar, BS Software Engineering – 2nd Year (2023 – Present); Intermediate (ICS) (2021 – 2023)');
  });
  it('splits experience into role, organisation, dates and description', () => {
    expect(d.experience).toEqual([{ title: 'Intern', detail: 'Code Lab Peshawar', dates: 'Jun 2024 – Aug 2024', description: 'Helped test web forms and fixed small bugs.' }]);
  });
  it('rejoins wrapped list items (skills without a readable heading are flagged)', () => {
    expect(r.skills).toEqual(['Python / SQL', 'Data Analysis (Excel, Power BI)', 'Public Speaking']);
    expect(r.uncertain).toContain('skills');
    expect(d.languages).toEqual(['English', 'Urdu']);
    expect(d.projects).toEqual([{ title: 'Smart Attendance', detail: '(Final Year Project) – Face Recognition App' }]);
    expect(r.achievements).toEqual(['Won 2nd prize in a college coding contest.']);
    expect(r.interests).toEqual(['Chess', 'Reading', 'Cricket']);
  });
  it('never invents blocks that are not on the CV', () => {
    expect(d.certifications).toEqual([]);
    expect(r.missing).toEqual(['certifications']);
    expect(parseCvDetails('Hello world').missing).toEqual(['personal', 'summary', 'education', 'experience', 'skills', 'languages', 'projects', 'certifications', 'achievements', 'interests']);
  });
  it('tidy keeps the words', () => {
    expect(tidy('  built   labs ( NAT , RIP )')).toBe('Built labs (NAT, RIP)');
  });
});

// The owner's real sample CV (kept out of git). Only counts are checked here, so no personal data is in this file.
const PRIVATE = 'tests/fixtures/private/sample-cv.ocr.txt';
describe.skipIf(!existsSync(PRIVATE))('owner sample CV (private fixture)', () => {
  it('fills every block that exists on the CV and nothing else', () => {
    const r = parseCvDetails(readFileSync(PRIVATE, 'utf8'));
    const d = r.details;
    expect(Object.values(d.personal).every(Boolean)).toBe(true);
    expect(d.summary.length).toBeGreaterThan(100);
    expect(d.education.map((e) => Boolean(e.dates))).toEqual([true, true, true]);
    expect(d.experience).toHaveLength(1);
    expect(d.projects).toHaveLength(3);
    expect(r.skills).toHaveLength(6);
    expect(d.languages).toHaveLength(3);
    expect(r.achievements).toHaveLength(3);
    expect(r.interests).toHaveLength(4);
    expect(r.missing).toEqual(['certifications']);
  });
});
