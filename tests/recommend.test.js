import { describe, it, expect } from 'vitest';
import { computeRecommendations, percent, overallPercent, eligibility, scoreUniversity, yearlyBudget, skillGap, QUESTIONS } from '../src/lib/recommend.js';

const careers = [
  { slug: 'software-engineering', name: 'Software Engineering', field: 'tech', key_subjects: ['Computer Science', 'Mathematics'], program: 'BS Software Engineering', skills: ['Programming', 'Teamwork'], roadmap: [{ skill: 'Programming', topics: [], resources: [] }, { skill: 'Teamwork', topics: [], resources: [] }], opportunities: [] },
  { slug: 'medicine', name: 'Medicine (MBBS)', field: 'medical', key_subjects: ['Biology', 'Chemistry'], program: 'MBBS', skills: ['Biology'], roadmap: [], opportunities: [] },
];
const universities = [
  { id: 'a', short_name: 'A', programs: ['BS Software Engineering'], min_merit: 70, fee_per_year: 200000, city: 'Peshawar', hostel: true },
  { id: 'b', short_name: 'B', programs: ['MBBS'], min_merit: 90, fee_per_year: 100000, city: 'Lahore', hostel: true },
];
const ics = [['English', 150, 200], ['Mathematics', 180, 200], ['Physics', 150, 200], ['Computer Science', 190, 200], ['Urdu', 140, 200]]
  .map(([name, obtained, total]) => ({ name, obtained, total, level: 'inter' }));
const academic = { inter_obtained: 810, inter_total: 1000, subjects: ics };
const allTech = Object.fromEntries(QUESTIONS.filter((q) => !q.spec).map((q) => [q.id, 'tech']));

describe('marks', () => {
  it('calculates percentages to one decimal', () => {
    expect(percent(810, 1000)).toBe(81);
    expect(percent(2, 3)).toBe(66.7);
    expect(percent('', 100)).toBeNull();
  });
  it('uses Intermediate before Matric', () => {
    expect(overallPercent({ matric_obtained: 900, matric_total: 1100, inter_obtained: 810, inter_total: 1000 })).toBe(81);
  });
});

describe('career recommendations', () => {
  const recs = computeRecommendations({ academic, assessment: { answers: allTech, completed: true }, parent: { preferred_fields: ['tech'] }, careers, universities, cv: null });
  const se = recs.find((r) => r.slug === 'software-engineering');
  const mb = recs.find((r) => r.slug === 'medicine');

  it('ranks the career that fits interests, marks and stream first', () => {
    expect(recs[0].slug).toBe('software-engineering');
  });
  it('score equals the documented weighted sum of its factors', () => {
    const sum = se.factors.reduce((s, f) => s + (f.weight * f.score) / 100, 0) + se.cvBonus + se.bonus;
    expect(se.exact).toBeCloseTo(sum, 6);
    expect(se.factors.map((f) => f.weight).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('marks careers without the required subjects as not open and cuts the score', () => {
    expect(mb.streamOk).toBe(false);
    expect(mb.level).toBe('Not open to you');
    expect(mb.improve[0]).toMatch(/Biology/);
  });
  it('explains the matching answers', () => {
    expect(se.matchedAnswers.length).toBe(10);
  });
  it('does not artificially space out scores', () => {
    expect(se.match).toBe(Math.min(100, Math.round(se.exact)));
  });
});

describe('eligibility and university scoring', () => {
  it('classifies merit', () => {
    expect(eligibility({ min_merit: 80 }, 81).key).toBe('ok');
    expect(eligibility({ min_merit: 85 }, 81).key).toBe('close');
    expect(eligibility({ min_merit: 90 }, 81).key).toBe('low');
    expect(eligibility({ min_merit: 90 }, null)).toBeNull();
  });
  it('derives the yearly budget from max fee or monthly budget', () => {
    expect(yearlyBudget({ max_fee: 300000 })).toBe(300000);
    expect(yearlyBudget({ monthly_budget: 'PKR 20,000 – 40,000' })).toBe(480000);
    expect(yearlyBudget({ monthly_budget: 'Above PKR 80,000' })).toBeNull();
  });
  it('scores a perfect-fit university 100', () => {
    const s = scoreUniversity(universities[0], { topProgram: 'BS Software Engineering', percent: 81, parent: { max_fee: 250000, preferred_city: 'Peshawar', hostel_needed: true } });
    expect(s.score).toBe(100);
  });
  it('penalises budget and merit gaps', () => {
    const s = scoreUniversity(universities[1], { topProgram: 'MBBS', percent: 81, parent: { max_fee: 50000, preferred_city: 'Peshawar', hostel_needed: false } });
    expect(s.parts).toEqual({ program: 35, elig: 0, afford: 0, loc: 0, hostel: 5 });
  });
});

describe('skill gap', () => {
  it('counts only progress the student marked (CV skills are hints only)', () => {
    const g = skillGap(careers[0], ['Programming'], [{ career_slug: 'software-engineering', skill: 'Teamwork', status: 'in_progress' }]);
    expect(g.readiness).toBe(25);
    expect(g.rows[0].listed).toBe(true);
    expect(g.rows[0].status).toBe('not_started');
  });
  it('falls back to the skills list when no roadmap exists', () => {
    expect(skillGap(careers[1]).rows.map((r) => r.skill)).toEqual(['Biology']);
  });
});
