/**
 * @file FolkEmoteModal.tsx
 * @summary Hộp thoại chọn biểu cảm và câu chém gió dân gian trong trận đấu
 * @description Cho phép người chơi gửi các câu tương tác hài hước, khiêu khích hoặc tán thưởng đối thủ kèm âm thanh và bong bóng hội thoại bay bổng.
 */

import React from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { hapticMedium, hapticSelection } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/**
 * Danh sách các câu biểu cảm dân gian kinh điển
 */
export const FOLK_EMOTES = [
  { emoji: '🔥', text: 'Nước cờ xuất thần!' },
  { emoji: '☕', text: 'Đi nhanh lên bạn ơi!' },
  { emoji: '😱', text: 'Pha này toang thật rồi!' },
  { emoji: '🎯', text: 'Bắn chuẩn lắm đấy!' },
  { emoji: '😎', text: 'Kỳ thánh hạ sơn!' },
  { emoji: '👏', text: 'Bái phục, bái phục!' },
  { emoji: '⚡', text: 'Coi chừng dính bẫy!' },
  { emoji: '🛡️', text: 'Phòng thủ kiên cố!' },
  { emoji: '😆', text: 'Vui thôi đừng quạu nha!' },
  { emoji: '💥', text: 'Tuyệt kỹ phản đòn!' },
];

/** Thuộc tính cho FolkEmoteModal */
export interface FolkEmoteModalProps {
  /** Có hiển thị modal hay không */
  visible: boolean;
  /** Hàm callback đóng modal */
  onClose: () => void;
  /** Hàm callback khi người chơi bấm chọn một câu biểu cảm */
  onSelectEmote: (emoji: string, text: string) => void;
}

/**
 * @component FolkEmoteModal
 * @summary Bảng chọn biểu cảm dân gian đáy màn hình
 * @param {FolkEmoteModalProps} props - Thuộc tính điều khiển
 * @returns {JSX.Element}
 */
export const FolkEmoteModal: React.FC<FolkEmoteModalProps> = ({
  visible,
  onClose,
  onSelectEmote,
}) => {
  const { theme } = useTheme();

  const handleEmoteClick = (emoji: string, text: string) => {
    hapticMedium();
    playSfx('click');
    onSelectEmote(emoji, text);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={() => {
          hapticSelection();
          onClose();
        }}
      >
        <TouchableOpacity activeOpacity={1} style={[styles.sheetCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          {/* Tiêu đề bảng biểu cảm */}
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderLeft}>
              <Ionicons name="chatbubbles" size={20} color="#F59E0B" />
              <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
                BIỂU CẢM DÂN GIAN
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close-circle" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.sheetSub, { color: theme.colors.textSecondary }]}>
            Chạm vào một câu để gửi bong bóng hội thoại tương tác trong trận!
          </Text>

          {/* Lưới các câu biểu cảm */}
          <ScrollView contentContainerStyle={styles.emotesGrid} showsVerticalScrollIndicator={false}>
            {FOLK_EMOTES.map((item, idx) => (
              <TouchableOpacity
                key={`emote_${idx}`}
                style={[
                  styles.emoteCard,
                  {
                    backgroundColor: theme.colors.surfaceAlt,
                    borderColor: theme.colors.border,
                  },
                ]}
                onPress={() => handleEmoteClick(item.emoji, item.text)}
                activeOpacity={0.7}
              >
                <Text style={styles.emoteEmoji}>{item.emoji}</Text>
                <Text style={[styles.emoteText, { color: theme.colors.text }]}>
                  {item.text}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 2,
    padding: 18,
    maxHeight: '60%',
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  closeBtn: {
    padding: 2,
  },
  sheetSub: {
    fontSize: 12,
    marginBottom: 14,
  },
  emotesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 20,
  },
  emoteCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  emoteEmoji: {
    fontSize: 20,
  },
  emoteText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
});
