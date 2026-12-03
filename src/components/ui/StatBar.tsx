import { StyleSheet, Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { COLORS, FILLS } from '@/constants/theme';

export interface StatBarProps {
  label: string;
  valueMinutes?: number | null;
  maxMinutes?: number;
  style?: ViewStyle;
}

// Label + value row over a % fill track — the course's "Base Stats" primitive.
// Fill color follows the app's TAT bucket logic (green ≤8h · gold ≤48h · red >48h).
function fmtMin(v?: number | null): string {
  if (v === undefined || v === null || v <= 0) return '—';
  const total = Math.round(v);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

function bucketColor(v?: number | null): string {
  if (!v || v <= 0) return COLORS.textFaint;
  if (v <= 480) return COLORS.green;   // ≤8h — Fast
  if (v <= 2880) return COLORS.gold;   // ≤48h — Moderate
  return COLORS.red;                   // >48h — Slow
}

export function StatBar({ label, valueMinutes, maxMinutes, style }: StatBarProps) {
  const v = valueMinutes ?? 0;
  const max = Math.max(v, maxMinutes ?? 0);
  const pct = max > 0 && v > 0 ? Math.min(100, (v / max) * 100) : 0;
  const color = bucketColor(valueMinutes ?? undefined);
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, { color }]}>{fmtMin(valueMinutes)}</Text>
      </View>
      <View style={styles.track}>
        {v > 0 && max > 0 ? <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, paddingVertical: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 10, color: COLORS.textSubtext, fontWeight: '700' },
  value: { fontSize: 13, fontWeight: '800' },
  track: { height: 6, borderRadius: 3, backgroundColor: FILLS.tatCellFill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
