import { describe, it, expect } from 'vitest';
import { matchesUniversity, normalize, searchRank } from '../src/lib/search.js';

const fast = { short_name: 'FAST-NUCES', name: 'FAST National University – Peshawar Campus', city: 'Peshawar', aliases: ['FAST', 'FAST NUCES', 'NUCES', 'National University of Computer and Emerging Sciences'] };
const nust = { short_name: 'NUST', name: 'National University of Sciences & Technology', city: 'Islamabad', aliases: [] };

describe('university search', () => {
  it('normalises punctuation, case and &', () => {
    expect(normalize('FAST-NUCES')).toBe('fast nuces');
    expect(normalize('Sciences & Technology')).toBe('sciences and technology');
  });
  it.each(['FAST', 'fast nuces', 'FAST-NUCES', 'fastnuces', 'National University of Computer and Emerging Sciences', 'nuces peshawar'])('finds FAST for "%s"', (q) => {
    expect(matchesUniversity(fast, q)).toBe(true);
  });
  it('matches full names written with "and" instead of "&"', () => {
    expect(matchesUniversity(nust, 'National University of Sciences and Technology')).toBe(true);
  });
  it('does not match unrelated text', () => {
    expect(matchesUniversity(nust, 'medical college')).toBe(false);
  });
  it('ranks exact abbreviation highest', () => {
    expect(searchRank(fast, 'fast')).toBeGreaterThan(searchRank(nust, 'fast'));
  });
});
