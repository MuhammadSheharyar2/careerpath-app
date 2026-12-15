// Vercel serverless function: POST /api/scan   { kind: 'dmc' | 'cv' | 'test', file: <base64>, media_type }
// Reads a DMC, a CV or an old test result with Claude's vision model and returns structured data.
// Needs ANTHROPIC_API_KEY in Vercel (Settings → Environment Variables). Only signed-in users can call it.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const SUBJECT_NAMES = 'English, Urdu, Islamiyat, Pakistan Studies, Mathematics, Physics, Chemistry, Biology, Computer Science';

const KINDS = {
  dmc: {
    schema: z.object({
      is_marks_certificate: z.boolean(),
      level: z.enum(['matric', 'inter', 'unknown']),
      details: z.object({
        student_name: z.string().nullable(),
        roll_number: z.string().nullable(),
        registration_number: z.string().nullable(),
        board: z.string().nullable(),
        exam_type: z.string().nullable(),
        year: z.string().nullable(),
        grade: z.string().nullable(),
        result: z.string().nullable(),
        percentage: z.number().nullable(),
      }),
      total_obtained: z.number().nullable(),
      total_max: z.number().nullable(),
      subjects: z.array(z.object({
        name: z.string(),
        obtained: z.number().nullable(),
        total: z.number().nullable(),
        legible: z.boolean(),
      })),
    }),
    prompt: `This should be a Pakistani DMC (Detailed Marks Certificate / result card) for Matric (SSC) or Intermediate (HSSC / FSc / ICS / ICom / FA).
Copy what is printed. Do not calculate, correct or complete anything.
- is_marks_certificate: false if it is not a marks certificate or is unreadable.
- level: "matric" for SSC, "inter" for HSSC, else "unknown".
- details: student name, roll number, registration number, board, examination type (e.g. "HSSC Part-II Annual"), year, grade, result (pass/fail) and printed percentage. null for anything not printed or not clearly readable.
- total_obtained / total_max: the grand total exactly as printed (null if not printed or unclear).
- subjects: one entry per subject row. obtained = the subject's total obtained marks as printed (for Part I + Part II rows use the printed total column); total = the maximum marks printed for that subject.
  Use these exact names when a subject matches: ${SUBJECT_NAMES}. Keep other subjects in Title Case.
  Never use a serial number, subject code, roll number or date as a mark.
  If any digit of a mark is blurred, cut off or uncertain, set that number to null and legible to false. Never guess a digit.
  If a printed obtained mark is higher than its maximum, copy it as printed; do not change it.`,
  },
  cv: {
    schema: z.object({
      is_cv: z.boolean(),
      education: z.string().nullable(),
      skills: z.array(z.string()),
      interests: z.array(z.string()),
      achievements: z.array(z.string()),
      field_signals: z.object({ tech: z.number(), engineering: z.number(), medical: z.number(), business: z.number() }),
    }),
    prompt: `This should be a student's CV / resume. Return:
- is_cv: false if it is not a CV or is unreadable.
- education: one short line with the highest education (e.g. "FSc Pre-Engineering, Islamia College Peshawar"), or null.
- skills: short skill names (e.g. "Python", "Public speaking", "First aid"), at most 15.
- interests: hobbies and interests, at most 10.
- achievements: awards, positions, certificates, competitions, volunteering, each as one short line, at most 10.
- field_signals: for each career field (tech = computer science / IT, engineering, medical, business) a whole number 0-10 for how strongly the CV shows real evidence of ability or interest in that field (0 = none, 10 = very strong).
Do not return names, phone numbers, emails, addresses or ID numbers.`,
  },
  test: {
    schema: z.object({
      is_test_result: z.boolean(),
      tests: z.array(z.object({ test_name: z.string(), test_date: z.string().nullable(), obtained: z.number(), total: z.number() })),
    }),
    prompt: `This should be a result of an earlier test: an entry test (ECAT, MDCAT, NTS NAT, ETEA, NET, SAT, university admission test), a school test, or a mock test.
Return is_test_result (false if not a test result or unreadable) and tests: one entry per test with test_name (short, e.g. "MDCAT 2026" or "Physics class test"), test_date as printed (or null), obtained marks and total marks.
If only a percentage is printed, use obtained = the percentage and total = 100. Never guess unreadable numbers.`,
  },
};

const cors = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
};

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ code: 'not_configured', error: 'AI reading is not set up yet (no ANTHROPIC_API_KEY).' });
  }

  // 1. Only signed-in users
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const who = token
    ? await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } })
    : null;
  if (!who || !who.ok) return res.status(401).json({ error: 'Please log in again.' });

  // 2. Validate the request
  const { kind, file, media_type: mediaType } = req.body || {};
  const job = KINDS[kind];
  if (!job) return res.status(400).json({ error: 'Unknown scan type.' });
  const isPdf = mediaType === 'application/pdf';
  if (typeof file !== 'string' || !(IMAGE_TYPES.includes(mediaType) || isPdf)) {
    return res.status(400).json({ error: 'Send a photo (JPG/PNG) or a PDF.' });
  }
  if (file.length > 6_000_000) return res.status(413).json({ error: 'File is too large (max about 4 MB).' });

  const source = isPdf
    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file } }
    : { type: 'image', source: { type: 'base64', media_type: mediaType, data: file } };

  // 3. Ask Claude to read it
  try {
    const client = new Anthropic();
    const response = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(job.schema) },
      messages: [{ role: 'user', content: [source, { type: 'text', text: job.prompt }] }],
    });
    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      return res.status(422).json({ error: 'Could not read this file. Please type the details instead.' });
    }
    const out = response.parsed_output;
    if (kind === 'dmc') {
      // Server-side check: impossible marks are flagged, never "fixed"
      out.subjects = out.subjects.map((x) => {
        const bad = x.obtained !== null && x.total !== null && (x.obtained < 0 || x.total <= 0 || x.obtained > x.total);
        return bad ? { ...x, legible: false } : x;
      });
    }
    return res.status(200).json({ source: 'ai', ...out });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'Too many scans right now. Try again in a minute.' });
    if (err instanceof Anthropic.AuthenticationError) return res.status(503).json({ code: 'not_configured', error: 'The AI key is invalid.' });
    if (err instanceof Anthropic.APIError) return res.status(502).json({ error: 'The AI service had a problem. Try again.' });
    return res.status(500).json({ error: 'Something went wrong while reading the file.' });
  }
}
