/**
 * @file FolkChatboxModal.tsx
 * @summary Thành phần hộp thoại trò chuyện trực tiếp (Chatbox) giữa các người chơi
 * @description Hỗ trợ gửi tin nhắn văn bản, danh mục câu chat nhanh, huy hiệu quân hàm, phân biệt tin nhắn hai bên và âm thanh gửi nhận.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { ChatMessage, QUICK_CHAT_PRESETS } from '../../types/chat';
import { getChatMessages, sendChatMessage, subscribeChatMessages } from '../../services/chatService';
import { hapticMedium, hapticSelection, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho FolkChatboxModal */
export interface FolkChatboxModalProps {
  /** Có đang mở hộp thoại hay không */
  visible: boolean;
  /** Hàm đóng modal */
  onClose: () => void;
  /** ID người chơi hiện tại */
  myPlayerId: string;
  /** Tên người chơi hiện tại */
  myPlayerName: string;
  /** Màu sắc đại diện người chơi */
  myPlayerColor: string;
  /** Huy hiệu quân hàm người chơi (nếu có) */
  myPlayerBadge?: string;
  /** Có phải trận đấu có bot AI hay không */
  isBotGame?: boolean;
  online?: { messages: ChatMessage[]; send: (text: string) => Promise<boolean> };
}

/**
 * @component FolkChatboxModal
 * @summary Hộp thoại trò chuyện đa người chơi thời gian thực
 */
export const FolkChatboxModal: React.FC<FolkChatboxModalProps> = ({
  visible,
  onClose,
  myPlayerId,
  myPlayerName,
  myPlayerColor,
  myPlayerBadge,
  isBotGame = false,
  online,
}) => {
  const { theme } = useTheme();
  const [messages, setMessages] = useState<ChatMessage[]>(() => getChatMessages());
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const sendingRef = useRef(false);
  const isOnline = !!online;
  const [inputText, setInputText] = useState<string>('');
  const scrollViewRef = useRef<any>(null);

  useEffect(() => {
    if (isOnline) return;
    const unsubscribe = subscribeChatMessages((updated) => {
      setMessages(updated);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    return unsubscribe;
  }, [isOnline]);

  /**
   * @function handleSendMessage
   * @summary Gửi tin nhắn mới từ ô nhập liệu
   */
  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend ?? inputText;
    if (!text.trim() || sendingRef.current) return;

    hapticMedium();
    playSfx('click');

    if (online) {
      sendingRef.current = true;
      setSending(true);
      setSendError('');
      const sent = await online.send(text);
      sendingRef.current = false;
      setSending(false);
      if (!sent) {
        setSendError('Chưa gửi được tin nhắn. Vui lòng thử lại.');
        return;
      }
      if (!textToSend) setInputText('');
      return;
    }
    sendChatMessage(
      myPlayerId,
      myPlayerName,
      myPlayerColor,
      text,
      myPlayerBadge,
      isBotGame
    );

    if (!textToSend) {
      setInputText('');
    }
  };

  /**
   * @function handleQuickChatSelect
   * @summary Xử lý khi chạm vào câu chat nhanh mẫu
   */
  const handleQuickChatSelect = (preset: string) => {
    hapticSuccess();
    handleSendMessage(preset);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.topDismissArea} activeOpacity={1} onPress={onClose} />

        <View style={[styles.chatCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          {/* Thanh tiêu đề hộp thoại */}
          <View style={[styles.chatHeader, { borderBottomColor: theme.colors.border }]}>
            <View style={styles.chatHeaderLeft}>
              <View style={[styles.chatIconBadge, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
                <Ionicons name="chatbubbles" size={18} color="#3B82F6" />
              </View>
              <View>
                <Text style={[styles.chatTitle, { color: theme.colors.text }]}>
                  TRÒ CHUYỆN TRẬN ĐẤU
                </Text>
                <Text style={[styles.chatSub, { color: theme.colors.textSecondary }]}>
                  Trao đổi chiến thuật & tương tác cùng đối thủ
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                hapticSelection();
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel="Đóng chat"
              style={styles.closeBtn}
            >
              <Ionicons name="close-circle" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Vùng danh sách tin nhắn cuộn */}
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.messagesScroll}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          >
            {(online?.messages ?? messages).map((msg) => {
              const isMine = msg.senderId === myPlayerId;

              if (msg.isSystem) {
                return (
                  <View key={msg.id} style={styles.systemMsgWrapper}>
                    <View style={styles.systemMsgCard}>
                      <Ionicons name="shield-checkmark" size={12} color="#D97706" />
                      <Text style={styles.systemMsgText}>{msg.text}</Text>
                    </View>
                  </View>
                );
              }

              return (
                <View
                  key={msg.id}
                  style={[
                    styles.msgRow,
                    isMine ? styles.msgRowRight : styles.msgRowLeft,
                  ]}
                >
                  <View
                    style={[
                      styles.msgBubble,
                      isMine
                        ? [styles.msgBubbleMine, { backgroundColor: theme.colors.primary }]
                        : [styles.msgBubbleOther, { backgroundColor: theme.colors.surfaceAlt }],
                    ]}
                  >
                    {/* Tên người gửi và huy hiệu (với tin của đối thủ) */}
                    {!isMine && (
                      <View style={styles.senderHeaderRow}>
                        <Text style={[styles.senderName, { color: msg.senderColor || '#3B82F6' }]}>
                          {msg.senderName}
                        </Text>
                        {msg.senderBadge && (
                          <Text style={styles.senderBadge}>{msg.senderBadge}</Text>
                        )}
                      </View>
                    )}

                    {/* Nội dung tin nhắn */}
                    <Text
                      style={[
                        styles.msgText,
                        { color: isMine ? '#FFF' : theme.colors.text },
                      ]}
                    >
                      {msg.text}
                    </Text>

                    {/* Dấu thời gian */}
                    <Text
                      style={[
                        styles.msgTime,
                        { color: isMine ? 'rgba(255, 255, 255, 0.7)' : theme.colors.textSecondary },
                      ]}
                    >
                      {msg.timestamp}
                    </Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {/* Thanh cuộn các câu chat nhanh */}
          <View style={[styles.quickChatBar, { borderTopColor: theme.colors.border }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickChatScroll}>
              {QUICK_CHAT_PRESETS.map((preset, idx) => (
                <TouchableOpacity
                  key={`quick_${idx}`}
                  style={[styles.quickChip, { backgroundColor: theme.colors.surfaceAlt, borderColor: theme.colors.border }]}
                  disabled={sending}
                  onPress={() => handleQuickChatSelect(preset)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.quickChipText, { color: theme.colors.text }]}>
                    {preset}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {!!sendError && <Text accessibilityLiveRegion="polite"
            style={{ color: theme.colors.danger, paddingHorizontal: 16 }}>{sendError}</Text>}
          {/* Ô nhập tin nhắn và nút gửi */}
          <View style={[styles.inputRow, { borderTopColor: theme.colors.border }]}>
            <TextInput
              style={[styles.inputField, { backgroundColor: theme.colors.surfaceAlt, color: theme.colors.text, borderColor: theme.colors.border }]}
              placeholder="Nhập tin nhắn..."
              placeholderTextColor={theme.colors.textSecondary}
              accessibilityLabel="Tin nhắn"
              maxLength={500}
              editable={!sending}
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={() => handleSendMessage()}
              returnKeyType="send"
            />

            <TouchableOpacity
              style={[
                styles.sendBtn,
                {
                  backgroundColor: inputText.trim() ? theme.colors.primary : '#9CA3AF',
                },
              ]}
              onPress={() => handleSendMessage()}
              accessibilityRole="button"
              accessibilityLabel="Gửi tin nhắn"
              disabled={sending || !inputText.trim()}
              activeOpacity={0.8}
            >
              <Ionicons name="send" size={16} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  topDismissArea: {
    flex: 1,
  },
  chatCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 2,
    height: '75%',
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  chatHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chatIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  chatSub: {
    fontSize: 11,
  },
  closeBtn: {
    padding: 2,
  },
  messagesScroll: {
    padding: 14,
    gap: 10,
  },
  systemMsgWrapper: {
    alignItems: 'center',
    marginVertical: 4,
  },
  systemMsgCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  systemMsgText: {
    fontSize: 11,
    color: '#D97706',
    fontWeight: '600',
  },
  msgRow: {
    flexDirection: 'row',
    width: '100%',
  },
  msgRowLeft: {
    justifyContent: 'flex-start',
  },
  msgRowRight: {
    justifyContent: 'flex-end',
  },
  msgBubble: {
    maxWidth: '82%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    elevation: 2,
  },
  msgBubbleMine: {
    borderBottomRightRadius: 3,
  },
  msgBubbleOther: {
    borderBottomLeftRadius: 3,
  },
  senderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  senderName: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  senderBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
  },
  msgText: {
    fontSize: 13,
    lineHeight: 18,
  },
  msgTime: {
    fontSize: 9,
    alignSelf: 'flex-end',
    marginTop: 3,
  },
  quickChatBar: {
    borderTopWidth: 1,
    paddingVertical: 8,
  },
  quickChatScroll: {
    paddingHorizontal: 12,
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  inputField: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 13,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

