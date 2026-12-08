import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { ChatMessage } from '../types/chat';
import {
  getLocalDeviceId, markMatchPeerLeft, NetworkMessage, newNetworkId, publishMatchLeave, publishRealtimeMessage,
} from '../services/realtimeNetworkService';
import { router } from 'expo-router';
import { playSfx } from '../services/audioService';

const CHAT_LIMIT = 500;
const HISTORY_LIMIT = 100;
const timeLabel = () => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

export function useMatchRoom(key: string | undefined, myName: string, isGuest: boolean) {
  const userId = getLocalDeviceId();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const [peerLeft, setPeerLeft] = useState(false);
  const chatOpen = useRef(false);
  const peerDeparted = useRef(false);
  const leaving = useRef(false);
  const subscriptionGeneration = useRef(0);
  const ids = useRef(new Set<string>());
  const retry = useRef<{ id: string; text: string } | undefined>(undefined);

  useEffect(() => {
    if (!key) return;
    const onPageHide = (event: PageTransitionEvent) => {
      if (!event.persisted && !peerDeparted.current) publishMatchLeave(key, myName);
    };
    const generation = ++subscriptionGeneration.current;
    const publishIfClosed = () => {
      if (subscriptionGeneration.current === generation && !peerDeparted.current) publishMatchLeave(key, myName);
    };
    if (Platform.OS === 'web') globalThis.addEventListener?.('pagehide', onPageHide);
    return () => {
      if (Platform.OS === 'web') globalThis.removeEventListener?.('pagehide', onPageHide);
      // React may set up the same effect again immediately in development.
      queueMicrotask(publishIfClosed);
    };
  }, [key, myName]);

  function append(message: ChatMessage) {
    if (ids.current.has(message.id)) return false;
    ids.current.add(message.id);
    setMessages((items) => [...items.slice(1 - HISTORY_LIMIT), message]);
    return true;
  }

  function receive(event: NetworkMessage): boolean {
    if (peerDeparted.current || leaving.current) return true;
    if (event.type === 'GAME_LEAVE') {
      peerDeparted.current = true;
      if (key) markMatchPeerLeft(key);
      setPeerLeft(true);
      playSfx('bell');
      return true;
    }
    if (event.type !== 'GAME_CHAT' || event.data?.kind !== 'text') return false;
    const { id, text } = event.data;
    if (typeof id !== 'string' || id.length > 64 || typeof text !== 'string' || !text.trim()) return true;
    if (append({
      id, text: text.trim().slice(0, CHAT_LIMIT), senderId: event.senderId,
      senderName: event.senderName.slice(0, 50), senderColor: isGuest ? '#2563EB' : '#DC2626',
      timestamp: timeLabel(),
    })) {
      if (!chatOpen.current) setUnread((count) => count + 1);
      playSfx('bell');
    }
    return true;
  }

  async function send(text: string): Promise<boolean> {
    const trimmed = text.trim().slice(0, CHAT_LIMIT);
    if (!key || !trimmed || peerDeparted.current || leaving.current) return false;
    const pending = retry.current?.text === trimmed ? retry.current : { id: newNetworkId(), text: trimmed };
    retry.current = pending;
    const sent = await publishRealtimeMessage(key, {
      type: 'GAME_CHAT', senderName: myName, data: { kind: 'text', ...pending },
    });
    if (!sent) return false;
    retry.current = undefined;
    append({ ...pending, senderId: userId, senderName: myName,
      senderColor: isGuest ? '#DC2626' : '#2563EB', timestamp: timeLabel() });
    return true;
  }

  function setChatOpen(open: boolean) {
    chatOpen.current = open;
    if (open) setUnread(0);
  }

  function leave() {
    if (leaving.current) return;
    leaving.current = true;
    if (key && !peerDeparted.current) publishMatchLeave(key, myName);
    router.replace('/multiplayer');
  }

  return { userId, myName, messages, unread, peerLeft, receive, send, setChatOpen, leave };
}



