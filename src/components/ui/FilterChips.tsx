import { Text, View } from 'react-native';
import { StyleSheet } from 'react-native';
import type { ViewStyle } from 'react-native';
import { COLORS } from '@/constants/theme';

export interface ChipItem {
  label: string;
  fill?: string;
  border?: string;
  textColor?: string;
}

// Generic flex-wrap chips row — active pill styling with per-item colors.
// One primitive for the detail card's dept/vendor/mode pills (and any other chip set).
export function FilterChips({ items, style }: { items: ChipItem[]; style?: ViewStyle }) {
  if (items.length === 0) return null;
  return (
    <View style={[styles.row, style]}>
      {items.map((it) => (
        <View key={it.label} style={[styles.chip, { backgroundColor: it.fill, borderColor: it.border }]}>
          <Text style={[styles.text, { color: it.textColor ?? COLORS.textMuted }]}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexWrap: 'wrap', flexDirection: 'row', gap: 6 },
  chip: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 9, borderWidth: 1 },
  text: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
});
