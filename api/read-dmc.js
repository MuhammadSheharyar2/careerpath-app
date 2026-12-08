// Vercel serverless function: POST /api/read-dmc
// Reads marks from a photo of a DMC (Detailed Marks Certificate) with Claude's vision model.
// Needs the ANTHROPIC_API_KEY environment variable in Vercel (Settings → Environment Variables).
// Only signed-in CareerPath users can call it, so strangers can't spend your API credits.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://leesomgbzsvppkgqwvfo.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_m5JKj2mgVwrXPXLD0AWQgA_8k5Yl71I';
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const SUBJECT_NAMES = 'English, Urdu, Islamiyat, Pakistan Studies, Mathematics, Physics, Chemistry, Biology, Computer Science';

const DmcSchema = z.object({
  is_marks_certificate: z.boolean(),
  level: z.enum(['matric', 'inter', 'unknown']),
  total_obtained: z.number().nullable(),
  total_max: z.number().nullable(),
  subjects: z.array(z.object({ name: z.string(), obtained: z.number(), total: z.number() })),
});

const PROMPT = `This image should be a Pakistani DMC (Detailed Marks Certificate / result card) for Matric (SSC, 9th-10th) or Intermediate (HSSC, 11th-12th / FSc / ICS / ICom / FA).
Read it and return:
- is_marks_certificate: false if the image is not a marks certificate or is unreadable.
- level: "matric" for SSC / Secondary School, "inter" for HSSC / Higher Secondary, otherwise "unknown".
- total_obtained and total_max: the grand total marks obtained and the maximum total (e.g. 1012 and 1100). Use null if not printed.
- subjects: one entry per subject with the marks obtained and the maximum marks for that subject. When a subject is split into parts or years (Part I + Part II, theory + practical, 9th + 10th), add them up into one entry.
Use these exact subject names when the subject matches one of them: ${SUBJECT_NAMES}. Keep other subjects with their printed name in Title Case.
Do not guess numbers you cannot read; leave that subject out instead.`;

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
  const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  if (!token || !who.ok) return res.status(401).json({ error: 'Please log in again.' });

  // 2. Validate the image
  const { image, media_type: mediaType } = req.body || {};
  if (typeof image !== 'string' || !MEDIA_TYPES.includes(mediaType)) {
    return res.status(400).json({ error: 'Send a JPG or PNG photo of the DMC.' });
  }
  if (image.length > 6_000_000) return res.status(413).json({ error: 'Photo is too large. Try again with a smaller photo.' });

  // 3. Ask Claude to read the marks
  try {
    const client = new Anthropic();
    const response = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(DmcSchema) },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
          { type: 'text', text: PROMPT },
        ],
      }],
    });

    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      return res.status(422).json({ error: 'Could not read this photo. Please type the marks instead.' });
    }
    return res.status(200).json({ source: 'ai', ...response.parsed_output });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'Too many scans right now. Try again in a minute.' });
    if (err instanceof Anthropic.AuthenticationError) return res.status(503).json({ code: 'not_configured', error: 'The AI key is invalid.' });
    if (err instanceof Anthropic.APIError) return res.status(502).json({ error: 'The AI service had a problem. Try again.' });
    return res.status(500).json({ error: 'Something went wrong while reading the photo.' });
  }
}
