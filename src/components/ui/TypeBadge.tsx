import { Text } from 'react-native';
import type { Test } from '@/utils/lab-search';
import { badgeFor, badgeColor, vendorFor } from '@/utils/lab-search';
import { StyleSheet } from 'react-native';

// Inline proc_type/vendor badge for list rows — one place for the label logic.
// Renders colored text (no pill), matching the dense row design.
export function TypeBadge({ t }: { t: Test }) {
  return (
    <Text style={[styles.inline, { color: badgeColor(t) }]}>
      {`  ${badgeFor(t)}${t.proc_type === 'OutSource' ? ` · ${vendorFor(t)}` : ''}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  inline: { fontSize: 11, fontWeight: '700' },
});
