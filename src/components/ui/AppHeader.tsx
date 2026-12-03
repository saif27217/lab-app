import { StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { COLORS, FILLS } from '@/constants/theme';

export interface AppHeaderProps {
  title: string | ReactNode;
  rightAction?: ReactNode;   // optional right-side slot (e.g. pinned count)
  fontSize?: number;         // default 20 (matches the tests tab header)
}

// Shared screen header — one row, bottom border, SafeAreaView-safe parent.
// Home keeps its gradient hero (already distinctive); use this on plain-title screens.
export function AppHeader({ title, rightAction, fontSize = 20 }: AppHeaderProps) {
  return (
    <View style={styles.header}>
      <Text style={[styles.title, { fontSize }]} numberOfLines={1} ellipsizeMode="tail">
        {title}
      </Text>
      {rightAction ?? null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderBottomWidth: 1, borderColor: FILLS.cyanSoft, paddingBottom: 12 },
  title: { flexShrink: 1, fontWeight: '700', color: COLORS.text },
});
