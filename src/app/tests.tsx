import { LinearGradient } from 'expo-linear-gradient';
import { setStringAsync as clipboardSet } from 'expo-clipboard';
import { Animated, PanResponder } from 'react-native';
import { ScrollView } from 'react-native';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native';
import { TextInput } from 'react-native';
import { View } from 'react-native';
import { Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRef, useState } from 'react';

import {
  searchTests,
  suggestTests,
  browseTests,
  browseLetter,
  letterGroups,
  highlightSegments,
  badgeFor,
  vendorFor,
  badgeColor,
  badgeBg,
  badgeBorderColor,
  worstTatMinutes,
  tatBucket,
  Filters,
  Test,
  LAB_TEST_RECORDS,
} from '@/utils/lab-search';
import { LAB_TESTS } from '@/utils/labTests';

// Search caps at 60 rows, with a visible "refine to narrow" line.
const MAX_ROWS = 60;

// Sheet snap offsets (px of translateY). Peek keeps only the title band visible.
const SNAP_TY = [660, 320, 0];
const SNAP_LABEL = ['peek', 'half', 'full'];

function bulletsOf(value: string): string[] {
  return value
    .split(/\.\s+(?=[A-Z0-9(])|\n+/)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter((s) => s.length > 0);
}

function fmtMin(v: number | undefined): string {
  if (v === undefined || v === null) return '—';
  const total = Math.round(v);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

function tatIconFor(t: Test): string {
  const b = tatBucket(t);
  return b === 'Fast' ? '⚡' : b === 'Moderate' ? '◔' : '◕';
}

function tatColorFor(t: Test): string {
  const b = tatBucket(t);
  return b === 'Fast' ? '#4ADE80' : b === 'Moderate' ? '#FBBF24' : '#FF7B8C';
}

function tatLabelFor(t: Test): string {
  const b = tatBucket(t);
  return b === 'Fast' ? 'fast TAT' : b === 'Moderate' ? 'moderate TAT' : 'long TAT';
}

function tatRawLine(t: Test): string {
  const worst = worstTatMinutes(t);
  return `raw: worst ${fmtMin(worst)} · appr ${fmtMin(t.appr_tat)} · dept ${fmtMin(t.dept_tat)}`;
}

export default function TestsScreen() {
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState('');
  const [scope, setScope] = useState('');
  const [tat, setTat] = useState('');
  const [letterSel, setLetterSel] = useState('');
  const [favNames, setFavNames] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);

  const tyAnim = useRef(new Animated.Value(SNAP_TY[0])).current;
  const snapRef = useRef(0);
  const dragAnchor = useRef<{ y: number } | null>(null);

  function setSnap(n: number) {
    if (n === snapRef.current) return;
    snapRef.current = n;
    Animated.timing(tyAnim, { toValue: SNAP_TY[n], duration: 180 }).start();
  }

  function openCard(name: string) {
    setOpenKey(name);
    snapRef.current = 0;
    dragAnchor.current = null;
    tyAnim.setValue(SNAP_TY[0]);
  }

  function toggleFav(name: string) {
    setFavNames(favNames.includes(name) ? favNames.filter((f) => f !== name) : [...favNames, name]);
  }

  function onText(v: string) {
    setQuery(v);
    if (v) {
      setRecents([v, ...recents.filter((r) => r !== v)].slice(0, 5));
    }
    setLetterSel('');
  }

  const dragProps = PanResponder.create({
    onPan: true,
    onStart: () => { dragAnchor.current = null; },
    onPanThresholdReached: ([dx, dy]: number[]) => {
      if (!dragAnchor.current) { dragAnchor.current = { y: dy }; return; }
      const delta = dy - dragAnchor.current.y;
      if (delta < -70) { dragAnchor.current = null; setSnap(snapRef.current + 1); }
      else if (delta > 70) { dragAnchor.current = null; setSnap(snapRef.current - 1); }
    },
    onEnd: () => { dragAnchor.current = null; },
  }).props;

  const filters: Filters = {
    scope: scope ? scope as 'In-house' | 'Outsourced' : undefined,
    tat: tat ? tat as 'Fast' | 'Moderate' | 'Slow' : undefined,
  };

  const browsing = !query;
  const matches = query ? searchTests(query, filters) : browseTests(filters);
  const shown = query ? matches.slice(0, MAX_ROWS) : matches;

  // Open card survives query changes: resolve from the full catalog, not `shown`.
  const openTest = openKey ? LAB_TEST_RECORDS.find((t) => t.name === openKey) : null;

  const browseLetters = browsing
    ? Array.from(new Set(matches.map((t) => (t.name || '?').toUpperCase().charAt(0)))).sort()
    : [];
  const groups = browsing
    ? (letterSel
        ? [{ letter: letterSel, tests: browseLetter(letterSel, filters) }]
        : letterGroups(matches, filters))
    : [];

  const favTests = favNames
    .map((n) => LAB_TEST_RECORDS.find((t) => t.name === n))
    .filter((t) => t !== undefined);

  const noResults = query && matches.length === 0;
  const suggestions = noResults ? suggestTests(query).slice(0, 3) : [];

  return (
    <LinearGradient style={{ flex: 1, backgroundColor: '#070D1A' }} colors={['#070D1A', '#10384C', '#070D1A']}>
      <SafeAreaView style={{ flex: 1, padding: 16, gap: 10, backgroundColor: 'transparent' }}>
        <Text style={{ fontSize: 20, fontWeight: '700', color: '#E8F4FF' }}>
          {'⚗️ Lab tests — '}{LAB_TESTS.length} on file
        </Text>

        {/* Search box + filter chips */}
        <View style={{ padding: 12, borderRadius: 18, backgroundColor: 'rgba(103,232,249,0.07)', borderColor: 'rgba(103,232,249,0.55)', borderWidth: 1 }}>
          <TextInput
            style={{ fontSize: 17, color: '#E8F4FF', padding: 6, minHeight: 44 }}
            multiline={false}
            autoCorrect={false}
            onChangeText={onText}
          />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pressable
            accessibilityLabel={scope ? 'Showing in-house tests only. Tap to clear' : 'Filter to in-house tests'}
            onPress={() => { setScope(scope ? '' : 'In-house'); }}
            animationDuration={160}
            style={{ paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, minWidth: 96, minHeight: 44, backgroundColor: scope ? 'rgba(244,114,182,0.16)' : 'rgba(244,114,182,0.06)', borderColor: scope ? 'rgba(244,114,182,0.7)' : 'rgba(244,114,182,0.35)' }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: scope ? '#E8F4FF' : '#8FB8CC' }}>
              {scope ? '● In-house only · tap to clear' : '○ In-house'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityLabel={scope === 'Outsourced' ? 'Showing outsourced tests only. Tap to clear' : 'Filter to outsourced tests'}
            onPress={() => { setScope(scope === 'Outsourced' ? '' : 'Outsourced'); }}
            animationDuration={160}
            style={{ paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, minWidth: 96, minHeight: 44, backgroundColor: scope === 'Outsourced' ? 'rgba(103,232,249,0.16)' : 'rgba(103,232,249,0.06)', borderColor: scope === 'Outsourced' ? 'rgba(103,232,249,0.7)' : 'rgba(103,232,249,0.35)' }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: scope === 'Outsourced' ? '#E8F4FF' : '#8FB8CC' }}>
              {scope === 'Outsourced' ? '● Outsourced only · tap to clear' : '○ Outsourced'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityLabel={tat ? `Filter TAT ${tat}. Tap to clear` : 'Filter to fast TAT tests'}
            onPress={() => { setTat(tat ? '' : 'Fast'); }}
            animationDuration={160}
            style={{ paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, minWidth: 96, minHeight: 44, backgroundColor: tat ? 'rgba(74,222,128,0.16)' : 'rgba(74,222,128,0.06)', borderColor: tat ? 'rgba(74,222,128,0.7)' : 'rgba(74,222,128,0.35)' }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: tat ? '#E8F4FF' : '#8FB8CC' }}>
              {tat ? `● TAT ${tat} · tap to clear` : '○ TAT fast'}
            </Text>
          </Pressable>
        </View>

        {/* Recent queries strip */}
        {recents.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {recents.map((r) => (
              <Pressable
                key={`rc-${r}`}
                accessibilityLabel={`Search again for ${r}`}
                onPress={() => { setQuery(r); }}
                animationDuration={160}
                style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, minHeight: 44, borderColor: 'rgba(103,232,249,0.35)', backgroundColor: 'rgba(103,232,249,0.05)' }}
              >
                <Text style={{ fontSize: 13, color: '#8FB8CC' }}>{r}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* Pinned favourites strip */}
        {favTests.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {favTests.map((t) => (
              <Pressable
                key={`fav-${(t as Test).name}`}
                accessibilityLabel={`Open details for ${t.name}. Already pinned`}
                onPress={() => { openCard(t.name); }}
                animationDuration={160}
                style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, minHeight: 44, borderColor: 'rgba(251,191,36,0.5)', backgroundColor: 'rgba(251,191,36,0.08)' }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#FBBF24' }}>{`★ ${t.name}`}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: '#67E8F9' }}>
          {noResults
            ? 'No matches for that search.'
            : query
              ? `${matches.length} match${matches.length === 1 ? '' : 'es'}${matches.length > MAX_ROWS ? ` · showing first ${MAX_ROWS}, refine to narrow` : ' · scroll for more'}`
              : `Full menu · ${matches.length} tests · tap a letter below to narrow`}
        </Text>

        {/* A-Z jump rail (browse mode) — count per letter, tap to narrow */}
        {browsing ? (
          <ScrollView
            key="rail"
            horizontal
            style={{ height: 52, flexDirection: 'row', gap: 6 }}
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              key="all-chip"
              accessibilityLabel="Show the whole menu"
              onPress={() => { setLetterSel(''); }}
              style={{ paddingVertical: 10, paddingHorizontal: 8, borderRadius: 10, minWidth: 56, minHeight: 44, backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(143,184,204,0.3)', borderWidth: 1 }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#8FB8CC' }}>ALL</Text>
            </Pressable>
            {browseLetters.map((L) => (
              <Pressable
                key={`lch-${L}`}
                accessibilityLabel={`Browse ${L} · ${browseLetter(L, filters).length} tests`}
                onPress={() => { setLetterSel(L); }}
                style={{ paddingVertical: 10, paddingHorizontal: 8, borderRadius: 10, minWidth: 56, minHeight: 44, backgroundColor: letterSel === L ? 'rgba(103,232,249,0.16)' : 'rgba(255,255,255,0.04)', borderColor: letterSel === L ? 'rgba(103,232,249,0.7)' : 'rgba(143,184,204,0.3)', borderWidth: 1 }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: letterSel === L ? '#E8F4FF' : '#8FB8CC' }}>
                  {`${L} · ${browseLetter(L, filters).length}`}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {/* Results / letter groups (sticky header via ScrollView header prop) */}
        <ScrollView
          key="results"
          style={{ flex: 1, gap: 6 }}
          header={
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#67E8F9' }}>
              {letterSel ? `🔷 ${letterSel} — ${browseLetter(letterSel, filters).length} tests` : ''}
            </Text>
          }
        >
          {noResults ? (
            <View style={{ padding: 10, borderRadius: 12, backgroundColor: 'rgba(255,120,140,0.08)', borderColor: 'rgba(255,120,140,0.35)', borderWidth: 1 }}>
              <Text style={{ fontSize: 13, color: '#FFB3BF' }}>
                {suggestions.length
                  ? `Did you mean: ${suggestions.map((s) => s.name).join(' · ')}`
                  : 'Try a synonym (hb, hbg, kft, bun), an abbreviation, or a shorter word.'}
              </Text>
            </View>
          ) : browsing && !letterSel ? (
            <View style={{ marginBottom: 8 }}>
              {browseLetters.map((L) => (
                <Pressable
                  key={`jump-${L}`}
                  accessibilityLabel={`Open ${L} section`}
                  onPress={() => { setLetterSel(L); }}
                  style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, minHeight: 44 }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#9FBBD4' }}>{`${L} · ${browseLetter(L, filters).length}`}</Text>
                </Pressable>
              ))}
            </View>
          ) : browsing ? (
            groups.map((g) => (
              <View key={g.letter || 'all'} style={{ gap: 6, marginBottom: 10 }}>
                <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, fontWeight: '800', color: '#67E8F9' }}>
                  {`${g.letter || 'ALL'} · ${g.tests.length} tests`}
                </Text>
                {g.tests.map((t) => (
                  <Pressable
                    key={t.code || t.name}
                    accessibilityLabel={`${badgeFor(t)} ${t.name}. Open details`}
                    accessibilityHint="Shows the full test details card"
                    onPress={() => { openCard(t.name); }}
                    animationDuration={160}
                    style={{ padding: 8, borderRadius: 10, minHeight: 44 }}
                  >
                    <Text style={{ fontSize: 15, color: '#B9CFE8' }}>
                      {highlightSegments(t.name, query).map((seg, i) => (
                        <Text key={i} style={seg.hit ? { fontWeight: '800', color: '#67E8F9' } : { color: '#B9CFE8' }}>
                          {seg.part}
                        </Text>
                      ))}
                      <Text style={{ fontSize: 11, fontWeight: '700', color: badgeColor(t) }}>
                        {`  ${badgeFor(t)}${t.proc_type === 'OutSource' ? ` · ${vendorFor(t)}` : ''}`}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: tatColorFor(t) }}>{` ${tatIconFor(t)} ${tatLabelFor(t)}`}</Text>
                    </Text>
                    <Text style={{ fontSize: 11, color: '#5F7A92' }}>{tatRawLine(t)}</Text>
                  </Pressable>
                ))}
              </View>
            ))
          ) : (
            shown.map((t) => (
              <Pressable
                key={t.code || t.name}
                accessibilityLabel={`${badgeFor(t)} ${t.name}. Open details`}
                accessibilityHint="Shows the full test details card"
                onPress={() => { openCard(t.name); }}
                animationDuration={160}
                style={{ padding: 8, borderRadius: 10, minHeight: 44 }}
              >
                <Text style={{ fontSize: 15, color: '#B9CFE8' }}>
                  {highlightSegments(t.name, query).map((seg, i) => (
                    <Text key={i} style={seg.hit ? { fontWeight: '800', color: '#67E8F9' } : { color: '#B9CFE8' }}>
                      {seg.part}
                    </Text>
                  ))}
                  <Text style={{ fontSize: 11, fontWeight: '700', color: badgeColor(t) }}>
                    {`  ${badgeFor(t)}${t.proc_type === 'OutSource' ? ` · ${vendorFor(t)}` : ''}`}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: tatColorFor(t) }}>{` ${tatIconFor(t)} ${tatLabelFor(t)}`}</Text>
                </Text>
                <Text style={{ fontSize: 11, color: '#5F7A92' }}>{tatRawLine(t)}</Text>
              </Pressable>
            ))
          )}
        </ScrollView>

        <View style={{ padding: 10, borderRadius: 12 }}>
          <Text style={{ fontSize: 12, color: '#5F7A92' }}>
            Catalog: {LAB_TESTS.length} tests · drag the card handle up/down to open
          </Text>
        </View>

        {/* Detail-card bottom sheet with peek / half / full snap points */}
        {openTest ? (
          <View
            key="sheet"
            style={{
              position: 'absolute',
              left: 12,
              right: 12,
              top: 96,
              bottom: 8,
              zIndex: 5,
              borderRadius: 18,
              backgroundColor: 'rgba(13,30,48,0.97)',
              borderColor: 'rgba(103,232,249,0.45)',
              borderWidth: 1,
              overflow: 'hidden',
            }}
          >
            <View style={{ flex: 1, padding: 14, gap: 8, transform: [{ translateY: tyAnim }] }}>
              <ScrollView
                style={{ flex: 1, gap: 6, padding: 14 }}
                header={
                  <Text style={{ fontSize: 19, fontWeight: '800', color: '#E8F4FF' }}>
                    {openTest.name}
                  </Text>
                }
              >
                <View style={{ flexWrap: 'wrap', flexDirection: 'row', gap: 6 }}>
                  <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 9, borderWidth: 1, backgroundColor: badgeBg(openTest), borderColor: badgeBorderColor(openTest) }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: badgeColor(openTest) }}>{badgeFor(openTest)}</Text>
                  </View>
                  {vendorFor(openTest) ? (
                    <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 9, borderWidth: 1, backgroundColor: 'rgba(103,232,249,0.10)', borderColor: 'rgba(103,232,249,0.5)' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#C9DCF0' }}>{`Vendor · ${vendorFor(openTest)}`}</Text>
                    </View>
                  ) : null}
                  {openTest.dept ? (
                    <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 9, borderWidth: 1, backgroundColor: 'rgba(45,190,207,0.12)', borderColor: 'rgba(45,190,207,0.55)' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#C9DCF0' }}>{`Dept · ${openTest.dept}`}</Text>
                    </View>
                  ) : null}
                  {openTest.mode ? (
                    <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 9, borderWidth: 1, backgroundColor: 'rgba(139,92,246,0.12)', borderColor: 'rgba(139,92,246,0.5)' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#C9DCF0' }}>{`Mode · ${openTest.mode}`}</Text>
                    </View>
                  ) : null}
                </View>
                <View style={{ flexWrap: 'wrap', flexDirection: 'row', gap: 8 }}>
                  {[
                    { label: 'SRA/SCA', value: openTest.sra_sca_tat },
                    { label: 'Dept', value: openTest.dept_tat },
                    { label: 'Approval', value: openTest.appr_tat },
                  ].map((c, k) => (
                    <View key={k} style={{ flexDirection: 'row', gap: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(103,232,249,0.08)' }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: '#67E8F9' }}>{fmtMin(c.value)}</Text>
                      <Text style={{ fontSize: 10, color: '#8FB8CC' }}>{c.label}</Text>
                    </View>
                  ))}
                </View>
                <Text style={{ fontSize: 11, color: '#5F7A92' }}>{`TAT raw: worst ${fmtMin(worstTatMinutes(openTest))} · appr ${fmtMin(openTest.appr_tat)} · dept ${fmtMin(openTest.dept_tat)}`}</Text>
                {openTest.pre_analytical ? (
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: '#FBBF24' }}>{'⚠️ CRITICAL HANDLING'}</Text>
                    {bulletsOf(openTest.pre_analytical).map((b, j) => (
                      <Text key={j} style={{ fontSize: 13, color: '#C9DCF0', lineHeight: 18 }}>
                        {`• ${b}`}
                      </Text>
                    ))}
                  </View>
                ) : null}
                {openTest.interpretation ? (
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: '#FBBF24' }}>{'🧫 INTERPRETATION / LIMITS'}</Text>
                    {bulletsOf(openTest.interpretation).map((b, j) => (
                      <Text key={j} style={{ fontSize: 13, color: '#C9DCF0', lineHeight: 18 }}>
                        {`• ${b}`}
                      </Text>
                    ))}
                  </View>
                ) : null}
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#5F7A92' }}>{'▾ More detail (scroll or pull full)'}</Text>
                {openTest.ref_ranges ? (
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#8FB8CC' }}>{'📐 REFERENCE RANGES'}</Text>
                    {bulletsOf(openTest.ref_ranges).map((b, j) => (
                      <Text key={j} style={{ fontSize: 13, color: '#C9DCF0', lineHeight: 18 }}>{`• ${b}`}</Text>
                    ))}
                  </View>
                ) : null}
                {openTest.refs ? (
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#8FB8CC' }}>{'🔗 SOURCES'}</Text>
                    {bulletsOf(openTest.refs).map((b, j) => (
                      <Text key={j} style={{ fontSize: 13, color: '#C9DCF0', lineHeight: 18 }}>{`• ${b}`}</Text>
                    ))}
                  </View>
                ) : null}
                <Text style={{ fontSize: 11, color: '#5F7A92' }}>
                  {`Snap: ${SNAP_LABEL[snapRef.current]} · ✕ closes · ★ pins`}
                </Text>
              </ScrollView>
              <View
                key="handle"
                accessibilityRole="button"
                accessibilityLabel={`Pull the card ${snapRef.current < 2 ? 'open' : 'fully open'}`}
                {...dragProps}
                style={{ position: 'absolute', alignSelf: 'center', bottom: 6, width: 160, height: 44, borderRadius: 12, backgroundColor: 'rgba(103,232,249,0.10)', borderColor: 'rgba(103,232,249,0.5)', borderWidth: 1 }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#8FB8CC', textAlign: 'center' }}>{'≡ drag up / down'}</Text>
              </View>
            </View>
            <Pressable
              accessibilityLabel="Close details card"
              onPress={() => { setOpenKey(''); tyAnim.setValue(SNAP_TY[0]); snapRef.current = 0; dragAnchor.current = null; }}
              animationDuration={160}
              style={{ position: 'absolute', top: 4, right: 4, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(20,40,60,0.9)', borderColor: 'rgba(255,120,140,0.6)', borderWidth: 1 }}
            >
              <Text style={{ fontSize: 20, fontWeight: '800', color: '#FF7B8C' }}>{'✕'}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={favNames.includes(openTest.name) ? `Unpin ${openTest.name}` : `Pin ${openTest.name} to favorites`}
              onPress={() => toggleFav(openTest.name)}
              animationDuration={160}
              style={{ position: 'absolute', top: 4, left: 4, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(20,40,60,0.9)', borderColor: 'rgba(251,191,36,0.6)', borderWidth: 1 }}
            >
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#FBBF24' }}>{favNames.includes(openTest.name) ? '★ pinned' : '☆ pin'}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={`Copy ${openTest.name} details to clipboard`}
              onPress={() => { clipboardSet(`${openTest.name} · ${openTest.code || ''} · TAT worst ${fmtMin(worstTatMinutes(openTest))}`); }}
              animationDuration={140}
              style={{ position: 'absolute', top: 4, left: 52, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(20,40,60,0.9)', borderColor: 'rgba(103,232,249,0.6)', borderWidth: 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#67E8F9' }}>{'⧉ copy'}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={`Copy link to ${openTest.name}`}
              onPress={() => { clipboardSet(`https://lab.vijaya/tests?q=${encodeURIComponent(openTest.name)}`); }}
              animationDuration={140}
              style={{ position: 'absolute', top: 4, left: 100, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(20,40,60,0.9)', borderColor: 'rgba(244,113,153,0.6)', borderWidth: 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#F47199' }}>{'🔗 link'}</Text>
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </LinearGradient>
  );
}
