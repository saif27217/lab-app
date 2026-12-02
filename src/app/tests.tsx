import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { ScrollView } from 'react-native';
import { Text } from 'react-native';
import { TextInput } from 'react-native';
import { View } from 'react-native';
import { Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';

import {
  searchTests,
  browseTests,
  letterGroups,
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
import { COLORS, FILLS, SHADOWS } from '@/constants/theme';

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
  return b === 'Fast' ? COLORS.green : b === 'Moderate' ? COLORS.gold : COLORS.red;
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
  // Deep-link from the chat assistant: ?q=T8834 seeds the search query
  const params = useLocalSearchParams();
  useEffect(() => {
    const q = typeof params.q === 'string' ? params.q : '';
    if (q && q !== query) setQuery(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.q]);
  const [openKey, setOpenKey] = useState('');
  const [favNames, setFavNames] = useState<string[]>([]);

  const browsing = !query;
  const matches = query ? searchTests(query) : browseTests();
  const shown = query ? matches.slice(0, MAX_ROWS) : matches;
  const openTest = openKey ? LAB_TEST_RECORDS.find((t) => t.name === openKey) : null;

  function onText(v: string) {
    setQuery(v);
  }

  function toggleFav(name: string) {
    setFavNames(favNames.includes(name) ? favNames.filter((n) => n !== name) : [...favNames, name]);
  }

  const favTests = favNames.length ? browseTests().filter((t) => favNames.includes(t.name)) : [];
  const azGroups = letterGroups()
    .map((g) => ({ ...g, tests: g.tests.filter((t) => !favNames.includes(t.name)) }))
    .filter((g) => g.tests.length);
  const groups = browsing
    ? (favTests.length ? [{ letter: '\u2605', tests: favTests }] : []).concat(azGroups)
    : [{ letter: '', tests: shown }];

  return (
    <LinearGradient style={styles.fill} colors={[COLORS.background, COLORS.backgroundMid, COLORS.background]}>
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
            : `Full menu · ${matches.length} tests · ${matches.filter((t) => t.proc_type === 'Local').length} in-house · ${matches.filter((t) => t.proc_type === 'OutSource').length} outsourced${favNames.length ? ` · ${favNames.length} pinned` : ''}`}
        </Text>

        <ScrollView style={styles.resultsScroll}>
          {groups.map((g) => (
            <View key={g.letter || 'all'} style={styles.groupWrap}>
              {g.letter ? <Text style={styles.groupHeader}>{g.letter === '\u2605' ? `\u2B50 Pinned \u00B7 ${g.tests.length}` : `\u{1F537} ${g.letter} \u00B7 ${g.tests.length}`}</Text> : null}
              {g.tests.map((t) => (
                <Pressable
                  key={t.code || t.name}
                  accessibilityLabel={`${badgeFor(t)} ${t.name}. Open details`}
                  accessibilityHint="Shows the full test details card"
                  onPress={() => {
                    setOpenKey(t.name);
                  }}
                  style={({ pressed }) => [styles.pressRow, { opacity: pressed ? 0.65 : 1 }]}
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
                  <View style={[styles.pill, { backgroundColor: FILLS.chipFill, borderColor: FILLS.vendorPillBorder }]}>
                    <Text style={styles.pillText}>{`Vendor · ${vendorFor(openTest)}`}</Text>
                  </View>
                ) : null}
                {openTest.dept ? (
                  <View style={[styles.pill, { backgroundColor: FILLS.deptPillFill, borderColor: FILLS.deptPillBorder }]}>
                    <Text style={styles.pillText}>{`Dept · ${openTest.dept}`}</Text>
                  </View>
                ) : null}
                {openTest.mode ? (
                  <View style={[styles.pill, { backgroundColor: FILLS.modePillFill, borderColor: FILLS.modePillBorder }]}>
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
              style={({ pressed }) => [styles.closeBtn, { transform: [{ scale: pressed ? 0.85 : 1 }] }]}
            >
              <Text style={styles.closeText}>{'\u2715'}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={`Pin ${openTest.name} to the top of the list`}
              accessibilityHint="Toggles the pinned state for this test"
              onPress={() => {
                toggleFav(openTest.name);
              }}
              style={({ pressed }) => [styles.pinBtn, { transform: [{ scale: pressed ? 0.85 : 1 }] }]}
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
  fill: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, padding: 16, gap: 10, backgroundColor: COLORS.background },
  header: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  searchBox: {
    padding: 12,
    borderRadius: 18,
    backgroundColor: FILLS.searchBoxFill,
    borderColor: FILLS.searchBoxBorder,
    borderWidth: 1,
  },
  input: { fontSize: 17, color: COLORS.text, padding: 4 },
  matchLine: { fontSize: 14, color: COLORS.accent },
  resultsScroll: { flex: 1, gap: 6 },
  groupWrap: { gap: 6 },
  groupHeader: { fontSize: 14, fontWeight: '800', color: COLORS.accent },
  pressRow: { padding: 8, borderRadius: 10 },
  row: { fontSize: 15, color: COLORS.textDim },
  badge: { fontSize: 11, fontWeight: '700' },
  hit: { fontWeight: '800', color: COLORS.accent },
  dim: { color: COLORS.textDim },
  footer: { padding: 10, borderRadius: 12 },
  footerText: { fontSize: 12, color: COLORS.textFaint },
  cardSheet: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 132,
    bottom: 10,
    zIndex: 5,
    borderRadius: 18,
    backgroundColor: COLORS.elevatedSurface,
    borderColor: FILLS.sheetCardBorder,
    borderWidth: 1,
    ...SHADOWS.card,
    padding: 14,
    gap: 8,
  },
  cardScroll: { flex: 1, gap: 6 },
  cardTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  pillRow: { flexWrap: 'wrap', flexDirection: 'row', gap: 6 },
  pill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  pillText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  tatRow: { flexWrap: 'wrap', flexDirection: 'row', gap: 8 },
  tatCell: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: FILLS.tatCellFill,
  },
  tatValue: { fontSize: 15, fontWeight: '800', color: COLORS.accent },
  tatLabel: { fontSize: 10, color: COLORS.textSubtext },
  noteLabel: { fontSize: 13, fontWeight: '800', color: COLORS.textSubtext },
  criticalLabel: { fontSize: 13, fontWeight: '900', color: COLORS.gold },
  cardMore: { fontSize: 12, fontWeight: '700', color: COLORS.textSubtext },
  tatBand: { fontSize: 11, color: COLORS.textSubtext },
  noteBullet: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18, marginLeft: 4 },
  cardHint: { fontSize: 11, color: COLORS.textFaint },
  closeBtn: {
    position: 'absolute',
    top: 6,
    right: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FILLS.closeFill,
    borderColor: FILLS.closeBorder,
    borderWidth: 1,
  },
  closeText: { fontSize: 20, fontWeight: '800', color: COLORS.red, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  pinBtn: {
    position: 'absolute',
    top: 6,
    left: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FILLS.closeFill,
    borderColor: FILLS.pinBorder,
    borderWidth: 1,
  },
  pinText: { fontSize: 19, fontWeight: '800', color: COLORS.gold, textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  pinTag: { fontSize: 12, fontWeight: '800', color: COLORS.gold },
});
