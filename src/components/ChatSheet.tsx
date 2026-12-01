// Chat sheet — bottom sheet (~65% of the page) with a chat bubble FAB on the
// home screen. Fully client-side: selection + prompt assembly live in utils/chat,
// history persists locally via use-chat-history. Tapping a cited code deep-links
// into the tests tab filtered to that test.
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { selectTests, buildGroqMessages, callGroqApi, extractCodes } from '@/utils/chat';
import { useChatHistory } from '@/hooks/use-chat-history';

export interface ChatSheetProps {
  visible: boolean;
  onClose: () => void;
}

const BISECTION_MINIMAL = true; // TEMP: ship minimal sheet; flip/remove after bisection

const SUGGESTIONS = [
  'Who needs this test?',
  'TAT for BDG level?',
  'Tests outsourced to METROPOLIS?',
];

export default function ChatSheet({ visible, onClose }: ChatSheetProps) {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingCodes, setPendingCodes] = useState<string[]>([]);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { messages, addMessage } = useChatHistory();

  // keep the conversation pinned to the newest content (bubble + chips)
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(t);
  }, [messages.length, sending, visible]);

  if (!visible) return null;

  async function send(rawText?: string) {
    const question = (rawText ?? input).trim();
    if (!question || sending) return;
    setInput('');
    const tests = selectTests(question, messages);
    addMessage({ role: 'user', content: question });
    setPendingCodes(extractCodes(tests));
    setSending(true);
    try {
      const prompt = buildGroqMessages(messages, question, tests);
      const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
      if (!apiKey) {
        throw new Error('Groq API key not configured — set EXPO_PUBLIC_GROQ_API_KEY in the app build.');
      }
      const answer = await callGroqApi(prompt, apiKey);
      addMessage({ role: 'assistant', content: answer || 'No answer came back from the assistant.', codes: extractCodes(tests) });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Unexpected error';
      const friendly = message.includes('Groq API key')
        ? 'The Groq assistant is not configured — set EXPO_PUBLIC_GROQ_API_KEY in the app build.'
        : 'Could not reach the assistant — check your connection and try again.';
      addMessage({ role: 'assistant', content: friendly });
    } finally {
      setSending(false);
      setPendingCodes([]);
    }
  }

  function openTest(code: string) {
    router.push(`/tests?q=${encodeURIComponent(code)}` as never);
    onClose();
  }

  // TEMP bisection: minimal sheet to test whether the crash is in the sheet's contents.
  // Remove this branch once the bisection result is known.
  if (BISECTION_MINIMAL) {
    return (
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet} accessibilityRole="dialog" accessibilityLabel="Lab directory assistant">
          <View style={styles.header}>
            <Image source={require('../../assets/icons/fab_chat.png')} style={styles.headerIcon} />
            <View style={styles.headerText}>
              <Text style={styles.title}>Lab directory assistant</Text>
              <Text style={styles.subtitle}>Ask about any test — answers cite the menu records</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close chat" style={styles.closeBtn}>
              <Text style={styles.closeGlyph}>✕</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>Bisection: header only — chat content pending</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet} accessibilityRole="dialog" accessibilityLabel="Lab directory assistant">
        <View style={styles.header}>
          <Image source={require('../../assets/icons/fab_chat.png')} style={styles.headerIcon} />
          <View style={styles.headerText}>
            <Text style={styles.title}>Lab directory assistant</Text>
            <Text style={styles.subtitle}>Ask about any test — answers cite the menu records</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close chat" style={styles.closeBtn}>
            <Text style={styles.closeGlyph}>✕</Text>
          </Pressable>
        </View>

        {messages.length === 0 && !sending ? (
          <View style={styles.emptyState}>
            <Text style={styles.hint}>Ask about any test in the menu, e.g.:</Text>
            {SUGGESTIONS.map((s) => (
              <Pressable key={s} onPress={() => send(s)} style={styles.suggestChip}>
                <Text style={styles.suggestChipText}>{s}</Text>
              </Pressable>
            ))}
            <Text style={styles.emptyFootnote}>Answers are drawn from the directory records, not from general knowledge — every reply cites its test code.</Text>
          </View>
        ) : (
          <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={styles.messagesContent}>
            {messages.map((m, i) => (
              <View key={i} style={[styles.bubbleRow, m.role === 'user' ? styles.rowRight : styles.rowLeft]}>
                <View style={[styles.bubble, m.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant]}>
                  <Text style={[styles.bubbleText, m.role === 'user' ? styles.textUser : styles.textAssistant]}>{m.content}</Text>
                  {(m.codes ?? []).length > 0 && (
                    <View style={styles.codeChips}>
                      {(m.codes ?? []).map((code) => (
                        <Pressable key={code} onPress={() => openTest(code)} style={styles.codeChip}>
                          <Text style={styles.codeChipText}>View {code}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            ))}
            {sending && (
              <View style={[styles.bubbleRow, styles.rowLeft]}>
                <View style={[styles.bubble, styles.bubbleAssistant]}>
                  <Text style={[styles.bubbleText, styles.textAssistant]}>Thinking…</Text>
                  {pendingCodes.length > 0 && (
                    <View style={styles.codeChips}>
                      {pendingCodes.map((code) => (
                        <View key={code} style={styles.codeChipStatic}>
                          <Text style={styles.codeChipText}>View {code}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            )}
            </ScrollView>
        )}

        <View style={styles.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask about a test — e.g. T8834, creatinine…"
            placeholderTextColor="#64748B"
            style={styles.input}
            multiline={false}
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={() => send()}
          />
          <Pressable onPress={() => send()} disabled={!input.trim() || sending} style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}>
            <Text style={styles.sendGlyph}>→</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 20 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(4,10,20,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%', backgroundColor: '#0B1626', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: 'rgba(103,232,249,0.25)', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: { width: 30, height: 30 },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '800', color: '#E8F4FF' },
  subtitle: { fontSize: 11, color: '#8FB8CC' },
  closeBtn: { padding: 6 },
  closeGlyph: { fontSize: 18, color: '#8FB8CC' },
  emptyState: { flex: 1, justifyContent: 'center', gap: 10 },
  hint: { fontSize: 13, color: '#8FB8CC' },
  suggestChip: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: 'rgba(103,232,249,0.10)', borderWidth: 1, borderColor: 'rgba(103,232,249,0.35)' },
  suggestChipText: { fontSize: 13, color: '#67E8F9', fontWeight: '700' },
  emptyFootnote: { marginTop: 6, fontSize: 11, color: '#64748B' },
  messages: { flex: 1 },
  messagesContent: { gap: 8, paddingVertical: 4 },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  rowLeft: { justifyContent: 'flex-start' },
  rowRight: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '88%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  bubbleUser: { backgroundColor: 'rgba(103,232,249,0.16)', borderWidth: 1, borderColor: 'rgba(103,232,249,0.4)' },
  bubbleAssistant: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  bubbleError: { backgroundColor: 'rgba(244,63,94,0.10)', borderWidth: 1, borderColor: 'rgba(244,63,94,0.4)' },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  textUser: { color: '#CFFAFE' },
  textAssistant: { color: '#E8F4FF' },
  textError: { color: '#FDA4AF' },
  codeChips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  codeChip: { backgroundColor: 'rgba(251,191,36,0.14)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.5)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  codeChipStatic: { backgroundColor: 'rgba(251,191,36,0.08)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.3)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  codeChipText: { fontSize: 11, fontWeight: '800', color: '#FBBF24' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minHeight: 44, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, color: '#E8F4FF', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(103,232,249,0.25)' },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#67E8F9', alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { backgroundColor: 'rgba(103,232,249,0.25)' },
  sendGlyph: { fontSize: 18, color: '#070D1A', fontWeight: '800' },
});
