// Chat history — in-memory only (no AsyncStorage). Deliberately avoids adding
// a native module to an OTA update: the sheet must open in Expo Go with no
// new native dependencies. History keeps the last 5 exchanges (10 raw messages);
// it is not persisted across restarts. Swap to a storage module only after the
// chat path is proven stable on device.
import { useState } from 'react';
import type { ChatMessage } from '@/utils/chat';
import { PERSIST_EXCHANGES } from '@/utils/chat';

export function useChatHistory() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const addMessage = (m: ChatMessage) => {
    setMessages((prev) => [...prev, m].slice(-PERSIST_EXCHANGES * 2));
  };

  const clear = () => setMessages([]);

  return { messages, addMessage, clear };
}
