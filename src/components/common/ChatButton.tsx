/**
 * @file ChatButton.tsx
 * @summary Nút kích hoạt hộp thoại trò chuyện kèm chỉ báo tin nhắn mới
 * @description Hiển thị trên thanh điều khiển trận đấu hoặc phòng chờ, tự động đếm tin nhắn mới chưa đọc.
 */

import React, { useState, useEffect } from 'react';
import { TouchableOpacity, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { subscribeChatMessages } from '../../services/chatService';
import { hapticMedium } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

export interface ChatButtonProps {
  onPress: () => void;
  isChatOpen: boolean;
  borderColor?: string;
  roomUnread?: number;
}

/**
 * @component ChatButton
 * @summary Nút mở hộp thoại trò chuyện có chỉ báo chấm đỏ tin nhắn mới
 */
export const ChatButton: React.FC<ChatButtonProps> = ({
  onPress,
  isChatOpen,
  borderColor = '#3B82F6',
  roomUnread,
}) => {
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [totalSeen, setTotalSeen] = useState<number>(0);

  useEffect(() => {
    if (roomUnread !== undefined) return;
    const unsubscribe = subscribeChatMessages((messages) => {
      if (isChatOpen) {
        setTotalSeen(messages.length);
        setUnreadCount(0);
      } else {
        const diff = Math.max(0, messages.length - totalSeen);
        setUnreadCount(diff);
      }
    });

    return unsubscribe;
  }, [isChatOpen, totalSeen, roomUnread]);

  const count = roomUnread ?? unreadCount;

  const handlePress = () => {
    hapticMedium();
    playSfx('click');
    setUnreadCount(0);
    onPress();
  };

  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={count && !isChatOpen ? "Chat, có tin nhắn mới" : "Chat"}
      style={[
        styles.chatBtn,
        {
          borderColor,
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
        },
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <Ionicons name="chatbubble-ellipses" size={16} color={borderColor} />
      <Text style={[styles.chatBtnText, { color: borderColor }]}>Chat</Text>

      {/* Chấm đỏ thông báo tin nhắn chưa đọc */}
      {count > 0 && !isChatOpen && (
        <View style={styles.unreadBadge}>
          <Text style={styles.unreadBadgeText}>
            {count > 9 ? '9+' : count}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    position: 'relative',
  },
  chatBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  unreadBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: '#FFF',
  },
  unreadBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
  },
});

