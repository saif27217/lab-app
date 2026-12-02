import { LAB_TESTS, LAB_TEST_RECORDS as RAW_TESTS } from './labTests.ts';
import { COLORS, FILLS } from '../constants/theme.ts';

// Typed catalogue loaded from the JSON emitted by scripts/extract_test_menu.py.
// Kept as data so the searchable name list (LAB_TESTS) and the rich records stay in sync.
export interface Test {
  code: string;
  name: string;
  dept?: string;
  proc_type: string;      // Local | OutSource | Branch Transfer
  mode?: string;          // Routine | Scheduled
  b2b?: string;           // vendor for outsourced tests
  sra_sca_tat?: number;
  sra_sca_stat?: number;
  dept_tat?: number;
  dept_stat?: number;
  appr_tat?: number;
  appr_stat?: number;
  tat?: string;
  stat?: string;
  interpretation?: string;
  pre_analytical?: string;
  ref_ranges?: string;
  refs?: string;
}

export const LAB_TEST_RECORDS: readonly Test[] = RAW_TESTS;

// ---------- badges / two-hue system (rose = in-house, cyan = outsourced) ----------
export function badgeFor(t: Test): string {
  if (t.proc_type === 'Local') return 'In-house';
  if (t.proc_type === 'OutSource') return 'Outsourced';
  return 'Branch';
}

export function badgeColor(t: Test): string {
  return t.proc_type === 'Local' ? COLORS.badgeLocal : COLORS.badgeOutsourced;
}

export function badgeBg(t: Test): string {
  return t.proc_type === 'Local' ? FILLS.badgeLocalFill : FILLS.badgeOutsourcedFill;
}

export function badgeBorderColor(t: Test): string {
  return t.proc_type === 'Local' ? FILLS.badgeLocalBorder : FILLS.badgeOutsourcedBorder;
}

// Vendor pill (restored from f10ef3c: the pre-redesign UI shows "Vendor · …").
export function vendorFor(t: Test): string {
  if (t.proc_type === 'Local') return 'Vijaya Diagnostic Centre';
  return t.b2b || '';
}

// ---------- TAT buckets ----------
export function worstTatMinutes(t: Test): number {
  const vals = [t.sra_sca_tat, t.dept_tat, t.appr_tat].filter((v) => (v ?? 0) > 0);
  return vals.length ? Math.max(...vals.map((v) => v ?? 0)) : 0;
}

export function tatBucket(t: Test): 'Fast' | 'Moderate' | 'Slow' {
  const m = worstTatMinutes(t);
  if (m && m <= 480) return 'Fast'; // <= 8h
  if (m && m <= 2880) return 'Moderate'; // <= 48h
  return 'Slow';
}

// ---------- filters ----------
export interface Filters {
  scope?: 'In-house' | 'Outsourced' | 'Branch';
  dept?: string;
  tat?: 'Fast' | 'Moderate' | 'Slow';
}

export function passesFilters(t: Test, f: Filters | null): boolean {
  if (!f) return true;
  if (f.scope && badgeFor(t) !== f.scope) return false;
  if (f.dept && t.dept !== f.dept) return false;
  if (f.tat && tatBucket(t) !== f.tat) return false;
  return true;
}

// ---------- aliases: abbreviations live in the data ----------
// "GLYCATED HEMOGLOBIN (HbA1c)" → alias "hba1c"; initials too ("glycated hemoglobin" → "gh").
function buildAliases(t: Test): string[] {
  const out: string[] = [];
  const paren = t.name.match(/\(([^)]{1,12})\)/g);
  if (paren) {
    for (const p of paren) {
      const inner = p.slice(1, -1).toLowerCase();
      if (/^[a-z0-9-]+$/.test(inner)) out.push(inner);
    }
  }
  const words = t.name.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  const initials = words.map((w) => w[0]).join('');
  if (initials.length > 1) out.push(initials);
  return out;
}

const ALIAS_INDEX: Map<string, string[]> = (() => {
  const m = new Map<string, string[]>();
  for (const t of LAB_TEST_RECORDS) m.set(t.code, buildAliases(t));
  return m;
})();

const SYNONYMS: ReadonlyMap<string, string[]> = new Map([
  ['hb', ['hemoglobin', 'hbg', 'hba']],
  ['hbg', ['hemoglobin', 'hb']],
  ['hct', ['calcitonin', 'procalcitonin']],
  ['calcitonin', ['hct']],
  ['kft', ['ketone', 'fructose', 'ketone body']],
  ['fructose', ['kft', 'ketone']],
  ['ketone', ['kft', 'fructose']],
  ['bun', ['urea', 'nitrogen']],
  ['una', ['urea']],
  ['urea', ['bun', 'una']],
  ['pct', ['procalcitonin']],
  ['crp', ['reactive', 'protein']],
  ['shbg', ['binding', 'globulin']],
  ['hiaa', ['indole']],
  ['tg', ['thyr', 'thyroglobulin']],
  ['atg', ['thyr', 'thyroglobulin']],
  ['sh', ['sex', 'hormone']],
]);

function dist(a: string, b: string): number {
  // classic Levenshtein, capped at 3 by callers
  const m = a.length;
  const n = b.length;
  if (m > n) return dist(b, a);
  let prev = int32arr(n + 1);
  let cur = int32arr(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    cur[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = cur;
    cur = tmp;
  }
  return prev[n];
}

function int32arr(n: number): Int32Array {
  return new Int32Array(n);
}

function synonymsOf(qtok: string): string[] {
  const direct = SYNONYMS.get(qtok);
  const expanded: string[] = [];
  if (direct) {
    for (const s of direct) {
      expanded.push(s);
      const back = SYNONYMS.get(s);
      if (back) expanded.push(...back);
    }
  }
  return [...new Set(expanded)];
}

// ---------- search ----------
export function searchTests(
  query: string,
  filters: Filters | null = null,
  limit: number = 200,
): Test[] {
  const q = query.trim().toLowerCase();
  const tokens = q.length ? q.split(/\s+/) : [];
  if (!q) return browseTests(filters).slice(0, limit);

  const scored: [number, Test][] = [];
  for (const t of LAB_TEST_RECORDS) {
    if (!passesFilters(t, filters)) continue;
    const s = scoreTest(t, tokens, false);
    if (s !== null) {
      scored.push([s, t]);
      continue;
    }
    const l = scoreTest(t, tokens, true);
    if (l !== null) scored.push([l + 40, t]);
  }
  scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name));
  return scored.slice(0, limit).map(([, t]) => t);
}

function nameTokens(t: Test): string[] {
  return t.name.toLowerCase().replace(/[^a-z0-9-]+/g, ' ').split(/\s+/).filter((w) => w.length > 0);
}

function scoreTest(t: Test, tokens: string[], allowPartial: boolean): number | null {
  const words = nameTokens(t);
  const aliases = ALIAS_INDEX.get(t.code) ?? [];
  const code = t.code.toLowerCase();
  const nameLower = t.name.toLowerCase();
  let total = 0;
  let matched = 0;
  for (const tok of tokens) {
    let best: number | null = null;
    const tryTok = (tok2: string, penalty: number) => {
      let s: number | null = null;
      if (words.some((w) => w.startsWith(tok2))) s = 0;
      else if (aliases.some((a) => a.startsWith(tok2))) s = 1;
      else if (code.startsWith(tok2)) s = 2;
      else if (nameLower.includes(tok2)) s = 3;
      else if (aliases.some((a) => a.includes(tok2))) s = 4;
      else {
        for (const w of words) {
          const d = dist(tok2, w.length > 12 ? w.slice(0, 12) : w);
          if (d <= 1) {
            if (s === null || s > 5) s = 5;
          } else if (d <= 2 && w.length >= 5 && tok2.length >= 4) {
            if (s === null || s > 7) s = 7;
          }
        }
      }
      if (s !== null) {
        const candidate = s + penalty;
        if (best === null || candidate < best) best = candidate;
      }
    };
    tryTok(tok, 0);
    for (const syn of synonymsOf(tok)) tryTok(syn, 2);
    if (best !== null) {
      matched += 1;
      total += best;
    }
  }
  if (matched === tokens.length) return total;
  if (allowPartial && matched > 0) return total + (tokens.length - matched) * 12;
  return null;
}

export function suggestTests(query: string, limit: number = 4): Test[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: [number, Test][] = [];
  for (const t of LAB_TEST_RECORDS) {
    const s = scoreTest(t, [q], true);
    if (s !== null) scored.push([s, t]);
  }
  scored.sort((a, b) => a[0] - b[0]);
  return scored.slice(0, limit).map(([, t]) => t);
}

// ---------- browse helpers ----------
export function browseTests(filters: Filters | null = null): Test[] {
  return [...LAB_TEST_RECORDS]
    .filter((t) => passesFilters(t, filters))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function letterFor(t: Test): string {
  const c = t.name.charAt(0).toUpperCase();
  return c >= 'A' && c <= 'Z' ? c : '#';
}

export function letterGroups(filters: Filters | null = null): { letter: string; tests: Test[] }[] {
  const map = new Map<string, Test[]>();
  for (const t of browseTests(filters)) {
    const l = letterFor(t);
    if (!map.has(l)) map.set(l, []);
    map.get(l)!.push(t);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([letter, tests]) => ({ letter, tests }));
}

export function browseLetter(letter: string, filters: Filters | null = null): Test[] {
  return browseTests(filters).filter((t) => letterFor(t) === letter);
}

export function highlightSegments(text: string, query: string): { part: string; hit: boolean }[] {
  const q = query.trim();
  if (!q) return [{ part: text, hit: false }];
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return [{ part: text, hit: false }];
  return [
    ...(idx > 0 ? [{ part: text.slice(0, idx), hit: false }] : []),
    { part: text.slice(idx, idx + q.length), hit: true },
    ...(idx + q.length < text.length ? [{ part: text.slice(idx + q.length), hit: false }] : []),
  ];
}
