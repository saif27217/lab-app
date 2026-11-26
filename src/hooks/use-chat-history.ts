// Chat history persistence — last 5 exchanges (user→assistant pairs), capped
// silently at PERSIST_EXCHANGES * 2 raw messages. Stored locally via AsyncStorage;
// no server, no remote state. Loaded on mount, saved on every change.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { ChatMessage } from '@/utils/chat';
import { PERSIST_EXCHANGES } from '@/utils/chat';

const STORAGE_KEY = 'lab-app:chat-history';

export function useChatHistory() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setMessages(parsed.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').slice(-PERSIST_EXCHANGES * 2));
          }
        }
      } catch {
        // corrupt or missing storage — start fresh, never crash the home screen
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const trimmed = messages.slice(-PERSIST_EXCHANGES * 2);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed)).catch(() => {
      // storage full/denied — history is a nice-to-have, never block the UI
    });
  }, [messages, loaded]);

  const addMessage = (m: ChatMessage) => {
    setMessages((prev) => [...prev, m].slice(-PERSIST_EXCHANGES * 2));
  };

  const clear = () => setMessages([]);

  return { messages, addMessage, clear };
}
