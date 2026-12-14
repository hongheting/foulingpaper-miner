// Chunked LLM extraction.
//
// v1 truncated paper text to the first 12,000 characters, so anything stated
// later in the paper (results, discussion, limitations) never reached the
// model. This module splits the full text into overlapping chunks, extracts
// a partial record from each chunk, and merges the partials:
//   - scalar fields: first non-null value wins (bibliographic data lives in
//     the earliest chunk; later chunks only fill gaps)
//   - array fields: union across chunks, de-duplicated case-insensitively
// A paper that fits in one chunk takes exactly the old single-call path.

import fetch from 'node-fetch';

export const CHUNK_SIZE = 10000; // chars per LLM call
export const CHUNK_OVERLAP = 500; // chars shared between neighbours
export const MAX_CHUNKS = 12; // hard cap: ~114k chars of paper text

const SCALAR_FIELDS = [
  'title', 'year', 'journal', 'doi',
  'binder_resin', 'active_agent', 'agent_loading', 'substrate',
  'application_method', 'test_type', 'immersion_mode', 'duration',
  'test_location', 'conditions_notes', 'fouling_outcome', 'release_rate',
  'adhesion_strength', 'contact_angle', 'limitations', 'one_sentence_summary',
];
const ARRAY_FIELDS = [
  'authors', 'additives', 'organisms', 'key_results', 'relevance_tags',
];

const SYSTEM_PROMPT = `You are a scientific literature extraction assistant for antifouling / biofouling research.
Extract a structured record from the provided paper text using ONLY information explicitly stated in the paper.
If a field is not stated, return null for that field — NEVER invent or infer values.
Return ONLY valid JSON matching the schema below (no markdown, no explanation):
{
  "title": string | null,
  "authors": string[] | null,
  "year": number | null,
  "journal": string | null,
  "doi": string | null,
  "binder_resin": string | null,
  "active_agent": string | null,
  "agent_loading": string | null,
  "additives": string[] | null,
  "substrate": string | null,
  "application_method": string | null,
  "organisms": string[] | null,
  "test_type": "lab" | "field" | "both" | null,
  "immersion_mode": "static" | "dynamic" | null,
  "duration": string | null,
  "test_location": string | null,
  "conditions_notes": string | null,
  "fouling_outcome": string | null,
  "release_rate": string | null,
  "adhesion_strength": string | null,
  "contact_angle": string | null,
  "key_results": string[] | null,
  "limitations": string | null,
  "relevance_tags": string[] | null,
  "one_sentence_summary": string | null
}`;

/**
 * Split text into overlapping chunks, preferring paragraph boundaries near
 * the target cut point so sentences are rarely sliced in half.
 */
export function chunkText(text, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP, maxChunks = MAX_CHUNKS) {
  if (text.length <= size) return [text];
  const chunks = [];
  let start = 0;
  while (start < text.length && chunks.length < maxChunks) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      // Back up to the last paragraph break in the final 20% of the window.
      const floor = start + Math.floor(size * 0.8);
      const para = text.lastIndexOf('\n\n', end);
      const line = text.lastIndexOf('\n', end);
      const cut = para >= floor ? para : line >= floor ? line : -1;
      if (cut > start) end = cut;
    }
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

/** Merge per-chunk partial records into one record. */
export function mergeRecords(partials) {
  const merged = {};
  for (const field of SCALAR_FIELDS) {
    merged[field] = null;
    for (const p of partials) {
      const v = p?.[field];
      if (v !== null && v !== undefined && v !== '') { merged[field] = v; break; }
    }
  }
  for (const field of ARRAY_FIELDS) {
    const seen = new Set();
    const out = [];
    for (const p of partials) {
      const arr = Array.isArray(p?.[field]) ? p[field] : [];
      for (const item of arr) {
        if (typeof item !== 'string' || !item.trim()) continue;
        const key = item.trim().toLowerCase();
        if (!seen.has(key)) { seen.add(key); out.push(item.trim()); }
      }
    }
    merged[field] = out.length ? out : null;
  }
  return merged;
}

async function extractChunk(chunk, filename, index, total, { endpoint, apiKey, model }) {
  const partNote = total > 1
    ? `\nThis is part ${index + 1} of ${total} of the paper text. Extract only what THIS part states; fields covered elsewhere may stay null.`
    : '';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT + partNote },
        { role: 'user', content: `Paper filename: ${filename}\n\n--- PAPER TEXT ---\n${chunk}` },
      ],
      temperature: 0,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`LLM API error ${response.status}: ${body.slice(0, 300)}`);
  }
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from LLM');
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned);
}

/**
 * Extract one structured record from full paper text.
 * Returns { record, meta } where meta reports coverage for the UI / audit:
 * total chars, chars actually sent to the model, and chunk count.
 */
export async function extractRecord(text, filename, llmConfig, onProgress) {
  const chunks = chunkText(text);
  const partials = [];
  for (let i = 0; i < chunks.length; i++) {
    onProgress?.(i + 1, chunks.length);
    partials.push(await extractChunk(chunks[i], filename, i, chunks.length, llmConfig));
  }
  const record = mergeRecords(partials);
  record.source_pdf = filename;
  const covered = chunks.length === 1
    ? text.length
    : Math.min(text.length, (chunks.length - 1) * (CHUNK_SIZE - CHUNK_OVERLAP) + chunks[chunks.length - 1].length);
  return {
    record,
    meta: {
      text_chars: text.length,
      covered_chars: covered,
      chunks: chunks.length,
      truncated: covered < text.length,
    },
  };
}
