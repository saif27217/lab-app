import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { ScrollView } from 'react-native';
import { Text } from 'react-native';
import { TextInput } from 'react-native';
import { View } from 'react-native';
import { Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';

import {
  searchTests,
  browseTests,
  browseLetter,
  letterGroups,
  letterFor,
  highlightSegments,
  badgeFor,
  vendorFor,
  badgeColor,
  badgeBg,
  badgeBorderColor,
  worstTatMinutes,
  tatBucket,
  LAB_TEST_RECORDS,
  Test,
} from '@/utils/lab-search';
import { LAB_TESTS } from '@/utils/labTests';

const MAX_ROWS = 60;

function bulletsOf(value: string): string[] {
  return value
    .split(/\.\s+(?=[A-Z0-9(])|\n+/)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter((s) => s.length > 0);
}

function rowSegments(t: Test, q: string) {
  return highlightSegments(t.name, q).map((seg, i) => (
    <Text key={i} style={seg.hit ? styles.hit : styles.dim}>
      {seg.part}
    </Text>
  ));
}

function fmtMin(v: number | undefined): string {
  if (v === undefined || v === null) return '—';
  const total = Math.round(v);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

function tatCells(t: Test) {
  return [
    { label: 'SRA/SCA', value: t.sra_sca_tat },
    { label: 'Dept', value: t.dept_tat },
    { label: 'Approval', value: t.appr_tat },
  ];
}

function tatIcon(t: Test): string {
  const b = tatBucket(t);
  return b === 'Fast' ? '⚡' : b === 'Moderate' ? '⏳' : '❗';
}

function tatLabel(t: Test): string {
  const b = tatBucket(t);
  return b === 'Fast' ? 'fast TAT' : b === 'Moderate' ? 'moderate TAT' : 'long TAT';
}

function tatColor(t: Test): string {
  const b = tatBucket(t);
  return b === 'Fast' ? '#4ADE80' : b === 'Moderate' ? '#FBBF24' : '#FF7B8C';
}

function tatBandText(t: Test): string {
  const b = tatBucket(t);
  const band = b === 'Fast' ? 'fast ≤8h' : b === 'Moderate' ? 'moderate ≤48h' : 'slow >48h';
  return `${band} · worst ${fmtMin(worstTatMinutes(t))}`;
}

// Critical handling and interpretation are always visible; reference data trails.
function criticalLines(t: Test) {
  const notes: { icon: string; label: string; value: string }[] = [];
  if (t.pre_analytical) notes.push({ icon: '⚠️', label: 'CRITICAL HANDLING', value: t.pre_analytical });
  if (t.interpretation) notes.push({ icon: '🧫', label: 'INTERPRETATION / LIMITS', value: t.interpretation });
  return notes;
}

function secondaryLines(t: Test) {
  const notes: { icon: string; label: string; value: string }[] = [];
  if (t.ref_ranges) notes.push({ icon: '📐', label: 'Reference ranges', value: t.ref_ranges });
  if (t.refs) notes.push({ icon: '🔗', label: 'References / sources', value: t.refs });
  return notes;
}

export default function TestsScreen() {
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState('');
  const [letterSel, setLetterSel] = useState('');
  const [recents, setRecents] = useState<string[]>([]);
  const [favNames, setFavNames] = useState<string[]>([]);

  const browsing = !query;
  const matches = query ? searchTests(query) : browseTests();
  const shown = query ? matches.slice(0, MAX_ROWS) : matches;
  const openTest = openKey ? LAB_TEST_RECORDS.find((t) => t.name === openKey) : null;

  function onText(v: string) {
    setQuery(v);
    setLetterSel('');
    const trimmed = v.trim();
    if (!trimmed) return;
    // onChangeText fires per keystroke: drop any earlier recent that is a
    // prefix of this value, so "z→zi→zin→zinc" leaves one entry.
    setRecents([trimmed, ...recents.filter((r) => r !== trimmed && !trimmed.startsWith(r))].slice(0, 5));
  }

  function toggleFav(name: string) {
    setFavNames(favNames.includes(name) ? favNames.filter((n) => n !== name) : [...favNames, name]);
  }

  const railLetters = browsing ? Array.from(new Set(matches.map((t) => letterFor(t)))) : [];
  const azTests = browsing && letterSel ? browseLetter(letterSel) : [];
  const favTests = favNames.length ? browseTests().filter((t) => favNames.includes(t.name)) : [];
  const azGroups = letterGroups()
    .map((g) => ({ ...g, tests: g.tests.filter((t) => !favNames.includes(t.name)) }))
    .filter((g) => g.tests.length);
  const groups = browsing
    ? letterSel ? [{ letter: letterSel, tests: azTests }] : (favTests.length ? [{ letter: '★', tests: favTests }] : []).concat(azGroups)
    : [{ letter: '', tests: shown }];

  return (
    <LinearGradient style={styles.fill} colors={['#070D1A', '#10384C', '#070D1A']}>
      <SafeAreaView style={styles.container}>
        <Text style={styles.header}>{"\u2697\uFE0F Lab tests — "}{LAB_TESTS.length} on file</Text>

        <View style={styles.searchBox}>
          <TextInput
            style={styles.input}
            multiline={false}
            autoCorrect={false}
            onChangeText={onText}
          />
        </View>

        <Text style={styles.matchLine}>
          {query
            ? `${matches.length} match${matches.length === 1 ? '' : 'es'}${matches.length > MAX_ROWS ? ` · showing first ${MAX_ROWS}, scroll for more` : ' · scroll for more'}`
            : letterSel
              ? `Browsing ${letterSel} · ${azTests.length} of ${matches.length}`
              : `Full menu · ${matches.length} tests · ${matches.filter((t) => t.proc_type === 'Local').length} in-house · ${matches.filter((t) => t.proc_type === 'OutSource').length} outsourced${favNames.length ? ` · ${favNames.length} pinned` : ''}`}
        </Text>

        <ScrollView horizontal style={styles.railScroll} showsHorizontalScrollIndicator={false}>
          {browsing
            ? railLetters.map((l) => (
                <Pressable
                  key={l}
                  accessibilityLabel={`Browse tests starting with ${l}`}
                  onPress={() => {
                    setLetterSel(l);
                  }}
                  style={styles.railChip}
                >
                  <Text style={styles.railChipText}>{l}</Text>
                </Pressable>
              ))
            : recents.length
              ? recents.map((r) => (
                  <Pressable
                    key={r}
                    accessibilityLabel={`Search again for ${r}`}
                    onPress={() => {
                      setQuery(r);
                    }}
                    style={styles.railChip}
                  >
                    <Text style={styles.railChipText} numberOfLines={1}>{`\u21A6 ${r}`}</Text>
                  </Pressable>
                ))
              : <Text style={styles.railChipText}>{'search mode'}</Text>}
        </ScrollView>

        <ScrollView
          style={styles.resultsScroll}
          stickyHeaderIndices={letterSel ? [0] : []}
        >
          {letterSel ? (
            <Text key="sticky" style={styles.azHeader}>
              {`${letterSel} · ${azTests.length} test${azTests.length === 1 ? '' : 's'}`}
            </Text>
          ) : null}
          {groups.map((g) => (
            <View key={g.letter || 'all'} style={styles.groupWrap}>
              {g.letter && !letterSel ? <Text style={styles.groupHeader}>{g.letter === '\u2605' ? `\u2B50 Pinned \u00B7 ${g.tests.length}` : `\u{1F537} ${g.letter} \u00B7 ${g.tests.length}`}</Text> : null}
              {g.tests.map((t) => (
                <Pressable
                  key={t.code || t.name}
                  accessibilityLabel={`${badgeFor(t)} ${t.name}. Open details`}
                  accessibilityHint="Shows the full test details card"
                  onPress={() => {
                    setOpenKey(t.name);
                  }}
                  style={styles.pressRow}
                >
                  <Text style={styles.row}>
                    {rowSegments(t, query)}
                    <Text style={[styles.badge, { color: badgeColor(t) }]}>
                      {`  ${badgeFor(t)}${t.proc_type === 'OutSource' ? ` · ${vendorFor(t)}` : ''}`}
                    </Text>
                    <Text style={[styles.badge, { color: tatColor(t) }]}>{` ${tatIcon(t)} ${tatLabel(t)}`}</Text>
                  </Text>
                  <Text style={styles.tatBand}>{tatBandText(t)}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Catalog: {LAB_TESTS.length} tests · tap a row for details · TAT {'⚡ ≤8h · ⏳ ≤48h · ❗ >48h'}
          </Text>
        </View>

        {openTest ? (
          <View key="sheet" style={styles.cardSheet}>
            <ScrollView style={styles.cardScroll}>
              <Text style={styles.cardTitle}>{`${favNames.includes(openTest.name) ? '\u2B50 ' : ''}${openTest.name}`}</Text>
              {favNames.includes(openTest.name) ? (
                <Text style={styles.pinTag}>{'\u2B50 pinned \u2014 tap \u2605 to unpin'}</Text>
              ) : null}
              <View style={styles.pillRow}>
                <View style={[styles.pill, { backgroundColor: badgeBg(openTest), borderColor: badgeBorderColor(openTest) }]}>
                  <Text style={[styles.pillText, { color: badgeColor(openTest) }]}>{badgeFor(openTest)}</Text>
                </View>
                {vendorFor(openTest) ? (
                  <View style={[styles.pill, { backgroundColor: 'rgba(103,232,249,0.10)', borderColor: 'rgba(103,232,249,0.5)' }]}>
                    <Text style={styles.pillText}>{`Vendor · ${vendorFor(openTest)}`}</Text>
                  </View>
                ) : null}
                {openTest.dept ? (
                  <View style={[styles.pill, { backgroundColor: 'rgba(45,190,207,0.12)', borderColor: 'rgba(45,190,207,0.55)' }]}>
                    <Text style={styles.pillText}>{`Dept · ${openTest.dept}`}</Text>
                  </View>
                ) : null}
                {openTest.mode ? (
                  <View style={[styles.pill, { backgroundColor: 'rgba(139,92,246,0.12)', borderColor: 'rgba(139,92,246,0.5)' }]}>
                    <Text style={styles.pillText}>{`Mode · ${openTest.mode}`}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.tatRow}>
                {tatCells(openTest).map((c, k) => (
                  <View key={k} style={styles.tatCell}>
                    <Text style={styles.tatValue}>{fmtMin(c.value)}</Text>
                    <Text style={styles.tatLabel}>{c.label}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.tatBand}>{tatBandText(openTest)}</Text>
              {criticalLines(openTest).map((n, k) => [
                  <Text key={`h${k}`} style={styles.criticalLabel}>
                    {`${n.icon} ${n.label}`}
                  </Text>,
                  ...bulletsOf(n.value).map((b, j) => (
                    <Text key={`b${k}-${j}`} style={styles.noteBullet}>
                      {`\u2022 ${b}`}
                    </Text>
                  )),
                ])}
              <Text style={styles.cardMore}>
                {'\u2023 Detail below — scroll for reference ranges and sources'}
              </Text>
              {secondaryLines(openTest).map((n, k) => [
                  <Text key={`h2-${k}`} style={styles.noteLabel}>
                    {`${n.icon} ${n.label}`}
                  </Text>,
                  ...bulletsOf(n.value).map((b, j) => (
                    <Text key={`b2-${k}-${j}`} style={styles.noteBullet}>
                      {`\u2022 ${b}`}
                    </Text>
                  )),
                ])}
              <Text style={styles.cardHint}>
                Scroll the card to read · ✕ closes · tap another row to swap
              </Text>
            </ScrollView>
            <Pressable
              accessibilityLabel="Close details card"
              onPress={() => setOpenKey('')}
              style={styles.closeBtn}
            >
              <Text style={styles.closeText}>{'\u2715'}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={`Pin ${openTest.name} to the top of the list`}
              accessibilityHint="Toggles the pinned state for this test"
              onPress={() => {
                toggleFav(openTest.name);
              }}
              style={styles.pinBtn}
            >
              <Text style={styles.pinText}>{'\u2B50'}</Text>
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#070D1A' },
  container: { flex: 1, padding: 16, gap: 10, backgroundColor: '#070D1A' },
  header: { fontSize: 20, fontWeight: '700', color: '#E8F4FF' },
  searchBox: {
    padding: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(103,232,249,0.07)',
    borderColor: 'rgba(103,232,249,0.55)',
    borderWidth: 1,
  },
  input: { fontSize: 17, color: '#E8F4FF', padding: 4 },
  matchLine: { fontSize: 14, color: '#67E8F9' },
  resultsScroll: { flex: 1, gap: 6 },
  groupWrap: { gap: 6 },
  groupHeader: { fontSize: 14, fontWeight: '800', color: '#67E8F9' },
  pressRow: { padding: 8, borderRadius: 10 },
  row: { fontSize: 15, color: '#B9CFE8' },
  badge: { fontSize: 11, fontWeight: '700' },
  hit: { fontWeight: '800', color: '#67E8F9' },
  dim: { color: '#B9CFE8' },
  footer: { padding: 10, borderRadius: 12 },
  footerText: { fontSize: 12, color: '#5F7A92' },
  cardSheet: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 132,
    bottom: 10,
    zIndex: 5,
    borderRadius: 18,
    backgroundColor: 'rgba(13,30,48,0.97)',
    borderColor: 'rgba(103,232,249,0.45)',
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  cardScroll: { flex: 1, gap: 6 },
  cardTitle: { fontSize: 19, fontWeight: '800', color: '#E8F4FF' },
  pillRow: { flexWrap: 'wrap', flexDirection: 'row', gap: 6 },
  pill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  pillText: { fontSize: 11, fontWeight: '700', color: '#C9DCF0' },
  tatRow: { flexWrap: 'wrap', flexDirection: 'row', gap: 8 },
  tatCell: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(103,232,249,0.08)',
  },
  tatValue: { fontSize: 15, fontWeight: '800', color: '#67E8F9' },
  tatLabel: { fontSize: 10, color: '#8FB8CC' },
  noteLabel: { fontSize: 13, fontWeight: '800', color: '#8FB8CC' },
  criticalLabel: { fontSize: 13, fontWeight: '900', color: '#FBBF24' },
  cardMore: { fontSize: 12, fontWeight: '700', color: '#8FB8CC' },
  tatBand: { fontSize: 11, color: '#8FB8CC' },
  noteBullet: { fontSize: 13, color: '#C9DCF0', lineHeight: 18, marginLeft: 4 },
  cardHint: { fontSize: 11, color: '#5F7A92' },
  railScroll: { flex: 0, height: 56, marginTop: 4, marginBottom: 4 },
  railChip: { minWidth: 44, minHeight: 44, padding: 10, borderRadius: 12, backgroundColor: 'rgba(30,58,92,0.85)', borderColor: 'rgba(103,232,249,0.35)', borderWidth: 1, marginRight: 6 },
  railChipText: { fontSize: 15, fontWeight: '800', color: '#4EE9F9' },
  azHeader: { fontSize: 14, fontWeight: '900', color: '#4EE9F9', alignSelf: 'stretch', paddingVertical: 8, backgroundColor: 'rgba(7,13,26,0.96)' },
  closeBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(20,40,60,0.9)',
    borderColor: 'rgba(255,120,140,0.6)',
    borderWidth: 1,
  },
  closeText: { fontSize: 20, fontWeight: '800', color: '#FF7B8C' },
  pinBtn: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(20,40,60,0.9)',
    borderColor: 'rgba(251,191,36,0.7)',
    borderWidth: 1,
  },
  pinText: { fontSize: 19, fontWeight: '800', color: '#FBBF24' },
  pinTag: { fontSize: 12, fontWeight: '800', color: '#FBBF24' },
});
