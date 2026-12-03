import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { COLORS } from '@/constants/theme';

export interface SearchInputProps {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}

// Icon-left field + trailing clear button (appears only when a value is present).
// Same dark glass box as the tests tab — callers pass their own outer styles.
export function SearchInput({ value, onChangeText, placeholder, style }: SearchInputProps) {
  return (
    <View style={[styles.row, style]}>
      <Text accessible={false} importantForAccessibility="no-hide-descendants" style={styles.icon}>🔍</Text>
      <TextInput
        style={styles.input}
        multiline={false}
        autoCorrect={false}
        placeholder={placeholder}
        placeholderTextColor={COLORS.slateDim}
        value={value}
        onChangeText={onChangeText}
      />
      {value.length > 0 && (
        <Pressable accessibilityLabel="Clear search" onPress={() => onChangeText('')} hitSlop={10} style={styles.clearBtn}>
          <Text style={styles.clearGlyph}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { fontSize: 15, opacity: 0.85 },
  input: { flex: 1, fontSize: 17, color: COLORS.text, paddingVertical: 4 },
  clearBtn: { paddingHorizontal: 6, paddingVertical: 2 },
  clearGlyph: { fontSize: 15, color: COLORS.slateDim },
});
