// Chat sheet — bottom sheet (~65% of the page) with a chat bubble FAB on the
// home screen. Fully client-side: selection + prompt assembly live in utils/chat,
// history persists locally via use-chat-history. Tapping a cited code deep-links
// into the tests tab filtered to that test.
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { selectTests, buildGroqMessages, callGroqApi, extractCodes, stripMarkdown } from '@/utils/chat';
import { useChatHistory } from '@/hooks/use-chat-history';
import { COLORS, FILLS } from '@/constants/theme';

export interface ChatSheetProps {
  visible: boolean;
  onClose: () => void;
}

// Suggestion pool — a fresh 3 are picked at the onset of each chat session.
const SUGGESTION_POOL = [
  'Who needs HbA1c?',
  'TAT for BDG level?',
  'Tests outsourced to METROPOLIS?',
  'Who needs a CBC?',
  'TAT for Creatinine clearance?',
  'Tests outsourced to LAL Path lab?',
  'Who needs TSH?',
  'TAT for Fasting glucose?',
  'Tests outsourced to other labs?',
  'Who needs a KFT?',
];

function pickSuggestions(count: number) {
  const pool = [...SUGGESTION_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export default function ChatSheet({ visible, onClose }: ChatSheetProps) {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingCodes, setPendingCodes] = useState<string[]>([]);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { messages, addMessage, clear } = useChatHistory();
  // fresh suggestions every time the chatbox opens
  const suggestions = useMemo(() => pickSuggestions(3), [visible]);
  // keyboard-aware sheet height: never taller than the area above the keyboard
  const { height: screenH } = useWindowDimensions();
  const [kbHeight, setKbHeight] = useState(0);
  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => setKbHeight(Math.round(e.endCoordinates?.height ?? 0)));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  // keep the conversation pinned to the newest content (bubble + chips)
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(t);
  }, [messages.length, sending, visible]);

  // subtle entrance: sheet slides up + fades in on open (built-in Animated, no native module)
  const entrance = useRef(new Animated.Value(0)).current;
  const translateY = entrance.interpolate({ inputRange: [0, 1], outputRange: [48, 0] });
  const opacity = entrance.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  useEffect(() => {
    if (!visible) return;
    entrance.setValue(0);
    Animated.timing(entrance, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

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

  function handleClear() {
    if (sending) return; // avoid a late response landing after the clear
    clear();
    setInput('');
    setPendingCodes([]);
  }

  const sheetHeight = Math.max(180, Math.min(screenH * 0.65, screenH - kbHeight));

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={0} style={styles.sheetWrap}>
      <Animated.View style={[styles.sheet, { height: sheetHeight }, { opacity, transform: [{ translateY }] }]}>
        <View style={styles.header}>
          <Image source={require('../../assets/icons/fab_chat.png')} style={styles.headerIcon} />
          <View style={styles.headerText}>
            <Text style={styles.title}>Lab directory assistant</Text>
            <Text style={styles.subtitle}>Ask about any test — answers cite the menu records</Text>
          </View>
          {messages.length > 0 && (
            <Pressable onPress={handleClear} hitSlop={8} accessibilityLabel="Clear chat" style={styles.clearBtn}>
              <Text style={styles.clearGlyph}>Clear</Text>
            </Pressable>
          )}
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close chat" style={styles.closeBtn}>
            <Text style={styles.closeGlyph}>✕</Text>
          </Pressable>
        </View>

        {messages.length === 0 && !sending ? (
          <View style={styles.emptyState}>
            <Text style={styles.hint}>Ask about any test in the menu, e.g.:</Text>
            {suggestions.map((s) => (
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
                  <Text style={[styles.bubbleText, m.role === 'user' ? styles.textUser : styles.textAssistant]}>{m.role === 'assistant' ? stripMarkdown(m.content) : m.content}</Text>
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
            placeholderTextColor={COLORS.slateDim}
            style={styles.input}
            multiline={false}
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={() => send()}
          />
          <Pressable onPress={() => send()} disabled={!input.trim() || sending} style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]} accessibilityLabel="Send message">
            {sending ? (
              <ActivityIndicator size="small" color={COLORS.background} />
            ) : (
              <Text style={styles.sendGlyph}>→</Text>
            )}
          </Pressable>
        </View>
      </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 20 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: FILLS.backdrop },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: FILLS.cyanSoft, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderColor: FILLS.cyanSoft, paddingBottom: 10 },
  headerIcon: { width: 30, height: 30 },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 11, color: COLORS.textSubtext },
  closeBtn: { padding: 6 },
  closeGlyph: { fontSize: 18, color: COLORS.textSubtext },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: FILLS.clearFill, borderWidth: 1, borderColor: FILLS.clearBorder },
  clearGlyph: { fontSize: 11, color: COLORS.clearText, fontWeight: '700' },
  emptyState: { flex: 1, justifyContent: 'center', gap: 10 },
  hint: { fontSize: 13, color: COLORS.textSubtext },
  suggestChip: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: FILLS.chipFill, borderWidth: 1, borderColor: FILLS.chipBorder },
  suggestChipText: { fontSize: 13, color: COLORS.accent, fontWeight: '700' },
  emptyFootnote: { marginTop: 6, fontSize: 11, color: COLORS.slateDim },
  messages: { flex: 1 },
  messagesContent: { gap: 8, paddingVertical: 4 },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  rowLeft: { justifyContent: 'flex-start' },
  rowRight: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '88%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  bubbleUser: { backgroundColor: FILLS.bubbleUserFill, borderWidth: 1, borderColor: FILLS.bubbleUserBorder },
  bubbleAssistant: { backgroundColor: FILLS.glassCard, borderWidth: 1, borderColor: FILLS.assistantBubbleBorder },
  bubbleError: { backgroundColor: FILLS.bubbleErrorFill, borderWidth: 1, borderColor: FILLS.bubbleErrorBorder },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  textUser: { color: COLORS.cyanBright },
  textAssistant: { color: COLORS.text },
  textError: { color: COLORS.roseSoft },
  codeChips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  codeChip: { backgroundColor: FILLS.codeChipFill, borderWidth: 1, borderColor: FILLS.codeChipBorder, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  codeChipStatic: { backgroundColor: FILLS.codeChipStaticFill, borderWidth: 1, borderColor: FILLS.codeChipStaticBorder, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  codeChipText: { fontSize: 11, fontWeight: '800', color: COLORS.gold },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minHeight: 44, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, color: COLORS.text, backgroundColor: FILLS.glassCard, borderWidth: 1, borderColor: FILLS.cyanSoft },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { backgroundColor: FILLS.cyanSoft },
  sendGlyph: { fontSize: 18, color: COLORS.background, fontWeight: '800' },
});
