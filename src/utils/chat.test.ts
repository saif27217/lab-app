import test from 'node:test';
import assert from 'node:assert';
import {
  selectTests,
  reduceQuery,
  capWords,
  summarizeTest,
  buildSystemMessage,
  buildGroqMessages,
  extractCodes,
  menuOverviewLine,
  stripMarkdown,
} from './chat.ts';
import type { ChatMessage } from './chat.ts';
import { LAB_TEST_RECORDS } from './lab-search.ts';

test('reduceQuery strips stopwords and punctuation', () => {
  assert.equal(reduceQuery('Who needs this test?'), '');
  assert.equal(reduceQuery('What is the TAT for Creatinine?'), 'creatinine');
  assert.equal(reduceQuery('Outsourced to METROPOLIS?'), 'outsourced metropolis');
});

test('capWords truncates at the word boundary with an ellipsis', () => {
  const long = Array.from({ length: 200 }, (_, i) => `w${i}`).join(' ');
  const out = capWords(long, 5);
  assert.equal(out.split(' ').length, 6); // 5 words + "…"
  assert.ok(out.endsWith('…'));
});

test('selectTests finds a single test by name token', () => {
  const tests = selectTests('TAT for Creatinine clearance?');
  assert.ok(tests.length >= 1);
  assert.ok(tests[0].name.toLowerCase().includes('creatinine'));
});

test('selectTests falls back to vendor match for partner-lab questions', () => {
  const tests = selectTests('Which tests are outsourced to METROPOLIS?');
  assert.ok(tests.length > 0, 'expected partner-lab matches');
  assert.ok(tests.every((t) => String(t.b2b ?? '').toLowerCase().includes('metropolis')));
});

test('selectTests reuses last retrieved codes for follow-ups ("who needs it?")', () => {
  const history: ChatMessage[] = [
    { role: 'user', content: 'TAT for BDG?' },
    { role: 'assistant', content: 'See T8834.', codes: ['T8834'] },
  ];
  const tests = selectTests('Who needs it?', history);
  assert.ok(tests.length > 0, 'expected follow-up to reuse history');
  assert.equal(tests[0].code, 'T8834');
});

test('selectTests returns [] for off-topic questions with no history (honest empty)', () => {
  const tests = selectTests('What is the capital of France?');
  assert.deepEqual(tests, []);
});

test('summarizeTest includes code, name and a capped interpretation', () => {
  const t = LAB_TEST_RECORDS.find((r) => r.code === 'T8834');
  assert.ok(t, 'fixture test T8834 exists');
  const s = summarizeTest(t!);
  assert.ok(s.includes('CODE: T8834'));
  assert.ok(s.includes(t!.name));
  const words = (s.split('INTERPRETATION: ')[1] ?? '').trim().split(/\s+/);
  assert.ok(words.length <= 181, 'interpretation capped at ~180 words');
});

test('buildSystemMessage carries the rules and the context block', () => {
  const t = LAB_TEST_RECORDS.find((r) => r.code === 'T8834')!;
  const msg = buildSystemMessage([t]);
  assert.ok(msg.includes('cite test code') || msg.toLowerCase().includes('cite'));
  assert.ok(msg.toLowerCase().includes('who needs the test'));
  assert.ok(msg.includes('TEST CONTEXT'));
  assert.ok(msg.includes('T8834'));
});

test('buildSystemMessage states honestly when no test was found', () => {
  const msg = buildSystemMessage([]);
  assert.ok(msg.toLowerCase().includes('no relevant test'));
  assert.ok(msg.toLowerCase().includes('directory overview') || msg.includes('DIRECTORY:'));
});

test('buildGroqMessages keeps system + last 3 exchanges + current question', () => {
  const history: ChatMessage[] = [];
  for (let i = 0; i < 6; i += 1) {
    history.push({ role: 'user', content: `q${i}` });
    history.push({ role: 'assistant', content: `a${i}` });
  }
  const msgs = buildGroqMessages(history, 'current question', []);
  assert.equal(msgs[0].role, 'system');
  // system + last 3 exchanges (6 messages) + current question = 8
  assert.equal(msgs.length, 1 + 6 + 1);
  assert.equal(msgs[msgs.length - 1].content, 'current question');
});

test('extractCodes returns the retrieved test codes in order', () => {
  const tests = LAB_TEST_RECORDS.slice(0, 2);
  assert.deepEqual(extractCodes(tests), tests.map((t) => t.code));
});

test('menuOverviewLine names the total and partner labs', () => {
  const line = menuOverviewLine();
  assert.ok(/518 tests/.test(line));
  assert.ok(/METROPOLIS|LAL Path|AGILUS/i.test(line));
});

test('stripMarkdown removes AI-looking markdown from assistant answers', () => {
  assert.equal(stripMarkdown('**Bold** and *italic* here'), 'Bold and italic here');
  assert.equal(stripMarkdown('## Section\n- first item\n- second item'), 'Section\nfirst item\nsecond item');
  assert.equal(stripMarkdown('Use `creatinine` now — it is a CBC-diff related panel.'), 'Use creatinine now — it is a CBC-diff related panel.');
  assert.equal(stripMarkdown('```json\n{"a":1}\n```'), '');
  assert.equal(stripMarkdown('Plain text stays plain, keep-hyphens intact.'), 'Plain text stays plain, keep-hyphens intact.');
});

test('summarizeTest includes pre-analytical (how it is done) — fixes "how HbA1c is done"', () => {
  const tests = selectTests('how HbA1c is done');
  assert.ok(tests.length > 0, 'HbA1c selected');
  const sys = buildSystemMessage(tests);
  assert.ok(sys.includes('PRE-ANALYTICAL (how it is done):'), 'procedure context present');
  assert.ok(sys.includes('EDTA whole blood'), 'HbA1c sample detail present');
});

test('summarizeTest sends the full record detail to the model (TAT breakdown + sources)', () => {
  const tests = selectTests('how HbA1c is done');
  assert.ok(tests.length > 0, 'HbA1c selected');
  const sys = buildSystemMessage(tests);
  for (const needle of ['TAT ROUTINE:', 'TAT STAT:', 'SOURCES:', 'REF RANGES:', 'PRE-ANALYTICAL (how it is done):']) {
    assert.ok(sys.includes(needle), `prompt missing ${needle}`);
  }
  assert.ok(sys.includes('dept 2h 30m'), 'routine dept TAT present');
});

test('top match gets full interpretation; secondary matches are trimmed (rank-aware budgets)', () => {
  const tests = selectTests('TAT for BDG level?');
  assert.ok(tests.length >= 2, 'two matches expected');
  const top = summarizeTest(tests[0], 300);
  const second = summarizeTest(tests[1], 120);
  assert.ok(top.split(/\s+/).length > second.split(/\s+/).length, 'top match carries more detail');
  // HbA1c interpretation (~230 words) must not be cut off at the top match
  const hb = summarizeTest(selectTests('how HbA1c is done')[0], 300);
  assert.ok(!hb.includes('…\nPRE-ANALYTICAL'), 'top interpretation not truncated');
});
