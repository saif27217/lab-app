import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet } from 'react-native';
import { Text } from 'react-native';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';

import { LAB_TEST_RECORDS } from '@/utils/lab-search';
import ChatSheet from '@/components/ChatSheet';
import { COLORS, FILLS, SHADOWS } from '@/constants/theme';

export default function HomeScreen() {
  const [chatOpen, setChatOpen] = useState(false);
  const total = LAB_TEST_RECORDS.length;
  const local = LAB_TEST_RECORDS.filter((t) => t.proc_type === 'Local').length;
  const outsourced = LAB_TEST_RECORDS.filter((t) => t.proc_type === 'OutSource').length;
  const branch = total - local - outsourced;
  const vendors = [
    ...new Set(
      LAB_TEST_RECORDS
        .filter((t) => t.proc_type === 'OutSource')
        .map((t) => t.b2b)
        .filter((v) => v),
    ),
  ];
  const routine = LAB_TEST_RECORDS.filter((t) => t.mode === 'Routine').length;

  return (
    <LinearGradient style={styles.fill} colors={[COLORS.background, COLORS.backgroundMid, COLORS.background]}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>
            {'\u{1F9EB} Vijaya Diagnostic Lab'}
          </Text>
          <Text style={styles.subtitle}>
            {`${total} lab tests on menu · ${routine} routine`}
          </Text>
        </View>

        <View style={styles.splitRow}>
          <View style={styles.statCard}>
            <Text style={styles.big}>{local}</Text>
            <Text style={styles.label}>in-house</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.big}>{outsourced}</Text>
            <Text style={styles.label}>outsourced</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.big}>{vendors.length}</Text>
            <Text style={styles.label}>partner labs</Text>
          </View>
        </View>

        <View style={styles.legend}>
          <Text style={styles.legendLine}>
            {'\u2697\uFE0F Lab tests tab: every result carries a badge'}
          </Text>
          <Text style={styles.legendLine}>
            {`In-house = run at Vijaya DC · Outsourced = ${vendors.length} partner labs (${vendors.join(', ')})`}
          </Text>
          <Text style={styles.legendLine}>{branch} branch-transfer tests</Text>
        </View>

        <View style={styles.hint}>
          <Text style={styles.hintText}>
            Search by test name or lab-test code (e.g. T8834) · tap a row for full details
          </Text>
        </View>
      </SafeAreaView>

      <Pressable
        onPress={() => setChatOpen(true)}
        style={({ pressed }) => [styles.fab, { transform: [{ scale: pressed ? 0.9 : 1 }], opacity: pressed ? 0.85 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Open the lab directory assistant"
      >
        <Image source={require('../../assets/icons/fab_chat.png')} style={styles.fabIcon} />
      </Pressable>

      <ChatSheet visible={chatOpen} onClose={() => setChatOpen(false)} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, padding: 20, gap: 14, backgroundColor: COLORS.background },
  header: { gap: 6 },
  title: { fontSize: 28, fontWeight: '700', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSubtext },
  splitRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    padding: 14,
    gap: 4,
    borderRadius: 18,
    backgroundColor: FILLS.searchBoxFill,
    borderColor: FILLS.chipBorder,
    borderWidth: 1,
    ...SHADOWS.card,
  },
  big: { fontSize: 26, fontWeight: '800', color: COLORS.accent },
  label: { fontSize: 12, color: COLORS.textMuted2 },
  legend: {
    padding: 14,
    gap: 6,
    borderRadius: 16,
    backgroundColor: FILLS.legendFill,
    borderColor: FILLS.legendBorder,
    borderWidth: 1,
  },
  legendLine: { fontSize: 13, color: COLORS.legendLine },
  hint: { padding: 12, borderRadius: 14, backgroundColor: FILLS.hintFill, ...SHADOWS.card },
  hintText: { fontSize: 13, color: COLORS.violet },
  fab: { position: 'absolute', right: 16, bottom: 92, width: 54, height: 54, borderRadius: 27, backgroundColor: FILLS.fabGlow, borderWidth: 1, borderColor: FILLS.vendorPillBorder, alignItems: 'center', justifyContent: 'center', zIndex: 10, ...SHADOWS.fab },
  fabIcon: { width: 34, height: 34 },
});
