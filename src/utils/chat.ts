// Chat assistant core — fully client-side. No backend, no embeddings:
// the bundled LAB_TESTS list is an exact index over 518 names; selection
// reuses the existing token-scoring searcher, and only the selected tests
// are serialized into a compact prompt. See src/components/ChatSheet.tsx.
import { LAB_TESTS } from './labTests.ts';
import {
  searchTests,
  tatBucket,
  worstTatMinutes,
  LAB_TEST_RECORDS,
} from './lab-search.ts';
import type { Test } from './lab-search.ts';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** Test codes the assistant cited/retrieved for this turn (source of truth for deep-linking). */
  codes?: string[];
}

export interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const STOPWORDS = new Set([
  'what', 'is', 'are', 'the', 'a', 'an', 'of', 'for', 'to', 'in', 'on', 'at',
  'about', 'how', 'many', 'much', 'who', 'which', 'when', 'where', 'why',
  'can', 'could', 'you', 'me', 'my', 'our', 'their', 'your', 'do', 'does',
  'did', 'done', 'will', 'would', 'should', 'can\'t', 'won\'t',
  'tat', 'turnaround', 'time', 'interpretation', 'ranges', 'range',
  'refs', 'references', 'test', 'tests', 'it', 'this', 'that', 'these',
  'those', 'please', 'give', 'tell', 'show', 'need', 'needs', 'needed',
  'require', 'requires', 'indicate', 'indication', 'use', 'used', 'uses',
]);

// Per-field word budgets. The top match (i=0) gets the full detail; secondary
// matches get trimmed to keep the whole context token-efficient.
const MAX_INTERP_WORDS = 300;   // top match — full interpretation
const MAX_INTERP_TRIM = 120;    // secondary matches — trimmed interpretation
const MAX_REF_RANGE_WORDS = 80; // ref ranges are structured, short anyway
const MAX_PRE_WORDS = 120;      // procedure detail matters — keep full prep notes
const MAX_REFS_WORDS = 50;
export const TOP_K = 3;
const MAX_PROMPT_EXCHANGES = 3; // send only the last N exchanges to the model
export const PERSIST_EXCHANGES = 5; // keep this many exchanges in memory
const MENU_LINE_CAP = 90; // words for the directory overview line (empty-selection case)

export function capWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(' ') + ' …';
}

export function reduceQuery(question: string): string {
  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOPWORDS.has(w));
  return tokens.join(' ').trim();
}

export function formatTatMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return '—';
  const total = Math.round(minutes);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

export function vendorOf(t: Test): string {
  if (t.proc_type === 'Local' || t.proc_type === 'InHouse') return 'Vijaya Diagnostic Centre';
  if (t.b2b && t.b2b.trim()) return t.b2b;
  return '—';
}

function formatTatParts(vals: Array<[string, number | undefined]>): string {
  return vals.filter(([, v]) => (v ?? 0) > 0).map(([label, v]) => `${label} ${formatTatMinutes(v as number)}`).join(' · ');
}

export function summarizeTest(t: Test, maxInterpWords = MAX_INTERP_WORDS): string {
  const worst = worstTatMinutes(t);
  const bucket = tatBucket(t);
  const routineParts = formatTatParts([['SRA/SCA', t.sra_sca_tat], ['dept', t.dept_tat], ['approval', t.appr_tat]]);
  const statParts = formatTatParts([['SRA/SCA', t.sra_sca_stat], ['dept', t.dept_stat], ['approval', t.appr_stat]]);
  const lines = [
    `CODE: ${t.code}`,
    `NAME: ${t.name}`,
    t.dept ? `DEPT: ${t.dept}` : '',
    `TYPE: ${t.proc_type === 'Local' ? 'In-house' : t.proc_type === 'OutSource' ? `Outsourced · ${vendorOf(t)}` : t.proc_type}${t.mode ? ` · ${t.mode}` : ''}`,
    worst > 0 ? `TAT: ${bucket} (worst case ${formatTatMinutes(worst)})` : `TAT: ${bucket} (not listed)`,
    routineParts ? `TAT ROUTINE: ${routineParts}` : '',
    statParts ? `TAT STAT: ${statParts}` : '',
    t.refs ? `SOURCES: ${capWords(t.refs, MAX_REFS_WORDS)}` : '',
    t.ref_ranges ? `REF RANGES: ${capWords(t.ref_ranges, MAX_REF_RANGE_WORDS)}` : '',
    t.interpretation ? `INTERPRETATION: ${capWords(t.interpretation, maxInterpWords)}` : '',
    t.pre_analytical ? `PRE-ANALYTICAL (how it is done): ${capWords(t.pre_analytical, MAX_PRE_WORDS)}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

export function menuOverviewLine(): string {
  const total = LAB_TESTS.length;
  const local = LAB_TEST_RECORDS.filter((t) => t.proc_type === 'Local' || t.proc_type === 'InHouse').length;
  const outsourced = LAB_TEST_RECORDS.filter((t) => t.proc_type === 'OutSource').length;
  const vendors = [...new Set(LAB_TEST_RECORDS.filter((t) => t.proc_type === 'OutSource' && t.b2b).map((t) => t.b2b as string))];
  return `Directory overview: ${total} tests · ${local} in-house / ${outsourced} outsourced (${vendors.join(', ') || 'none listed'})`;
}

export function selectTests(question: string, history?: ChatMessage[]): Test[] {
  const reduced = reduceQuery(question);
  if (reduced) {
    // Primary: name/code match. Gate on a real substring hit (rejects fuzzy
    // artifacts like 'france' -> 'heavy metals profile'), then order by the
    // existing token-scoring searcher.
    const tokens = reduced.split(/\s+/).filter(Boolean);
    const gated = new Set(
      LAB_TEST_RECORDS.filter((t) => {
        const hay = `${t.name} ${t.code}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      }).map((t) => t.code),
    );
    if (gated.size > 0) {
      const order = new Map(searchTests(reduced, null, TOP_K * 3).map((t, i) => [t.code, i] as const));
      const ranked = LAB_TEST_RECORDS.filter((t) => gated.has(t.code) && order.has(t.code))
        .sort((a, b) => (order.get(a.code) ?? 0) - (order.get(b.code) ?? 0));
      if (ranked.length > 0) return ranked.slice(0, TOP_K);
    }
    // Secondary: partner-lab / proc_type mention (e.g. "outsourced to METROPOLIS").
    const byVendor = LAB_TEST_RECORDS.filter((t) => {
      const hay = `${t.b2b ?? ''} ${t.proc_type ?? ''}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    }).slice(0, TOP_K);
    if (byVendor.length > 0) return byVendor;
  }
  // Follow-up (e.g. "who needs it?"): reuse the last retrieved tests from history.
  if (history && history.length > 0) {
    for (let i = history.length - 1; i >= 0; i -= 1) {
      const codes = history[i]?.codes ?? [];
      if (codes.length > 0) {
        const recs = codes
          .map((c) => LAB_TEST_RECORDS.find((t) => t.code === c))
          .filter((t): t is Test => Boolean(t));
        if (recs.length > 0) return recs.slice(0, TOP_K);
      }
    }
  }
  return [];
}

export function buildSystemMessage(tests: Test[]): string {
  const context = tests.length > 0 ? tests.map((t, i) => summarizeTest(t, i === 0 ? MAX_INTERP_WORDS : MAX_INTERP_TRIM)).join('\n\n---\n\n') : '(none — no relevant test was found in the directory for this question)';
  const overview = menuOverviewLine();
  return [
    'You are a clinical directory assistant for Vijaya Diagnostic Centre\'s lab test menu. Answer questions about the centre\'s tests using ONLY the TEST CONTEXT and directory overview below, which were retrieved for your question.',
    'Rules:',
    '- Cite test code(s) in every answer.',
    '- Never invent reference ranges, TAT or interpretation beyond the record — if something isn\'t in context, say it is not available.',
    '- When asked about clinical indication / who needs the test, give WHO is indicated and WHY — from the interpretation.',
    '- Be concise and formal; clinician-to-clinician tone. No marketing language, no hedging beyond the record.',
    '- If no relevant test was found, say so honestly and offer the directory overview or suggest a search.',
    '',
    `DIRECTORY: ${overview}`,
    'TEST CONTEXT (retrieved for this question):',
    context,
  ].join('\n');
}

export function buildGroqMessages(
  history: ChatMessage[],
  question: string,
  tests: Test[],
): GroqMessage[] {
  const messages: GroqMessage[] = [{ role: 'system', content: buildSystemMessage(tests) }];
  const recent = history.slice(-2 * MAX_PROMPT_EXCHANGES); // keep last 3 exchanges (user+assistant pairs)
  for (const m of recent) {
    if (m.role === 'user' || m.role === 'assistant') {
      messages.push({ role: m.role, content: m.content });
    }
  }
  messages.push({ role: 'user', content: question.trim() });
  return messages;
}

export function extractCodes(tests: Test[]): string[] {
  return tests.map((t) => t.code);
}

export interface GroqChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export async function callGroqApi(
  messages: GroqMessage[],
  apiKey: string,
): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-20b',
      messages,
      // reasoning model: hidden thinking counts toward the budget — keep room for a full answer
      max_tokens: 1600,
      temperature: 0.2,
    }),
  });
  if (!res.ok) {
    throw new Error(`Groq API error ${res.status}: ${await res.text().catch(() => '')}`);
  }
  const data = (await res.json()) as GroqChatResponse;
  return data?.choices?.[0]?.message?.content ?? '';
}

// Strip AI-looking markdown emphasis from assistant answers so bubbles render as plain text.
export function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[ \t]*[-*+]\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/^\s*[-–—]\s+/gm, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
