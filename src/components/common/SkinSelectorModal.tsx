/**
 * @file SkinSelectorModal.tsx
 * @summary Hộp thoại trực quan cho phép người chơi thay đổi Skin giao diện
 * @description Hiển thị thẻ mẫu 4 phong cách thuần Việt: Giấy ô ly mực tím, Chiếu cói sân đình, Bàn phấn bảng đen và Gỗ mun hoàng gia.
 */

import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { ThemeId } from '../../types/game';
import { hapticSelection, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho hộp thoại chọn Skin */
export interface SkinSelectorModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * @component SkinSelectorModal
 * @summary Hộp thoại đổi chủ đề đồ họa
 * @param {SkinSelectorModalProps} props - Thuộc tính điều khiển ẩn/hiện
 * @returns {JSX.Element}
 */
export const SkinSelectorModal: React.FC<SkinSelectorModalProps> = ({ visible, onClose }) => {
  const { theme, themeId, setThemeId, availableThemes } = useTheme();

  /**
   * @function handleSelectTheme
   * @summary Xử lý khi người chơi chạm chọn một phong cách chủ đề
   * @param {ThemeId} id - Mã định danh chủ đề được chọn
   */
  const handleSelectTheme = (id: ThemeId) => {
    hapticSelection();
    playSfx('click');
    setThemeId(id);
    setTimeout(() => {
      hapticSuccess();
      onClose();
    }, 150);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.modalContent,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="color-palette" size={24} color={theme.colors.primary} />
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                Chủ Đề Giao Diện
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close-circle" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.modalSubtitle, { color: theme.colors.textSecondary }]}>
            Chọn phong cách nghệ thuật dân gian phù hợp với cảm hứng của bạn:
          </Text>

          <View style={styles.themeList}>
            {availableThemes.map((item) => {
              const isSelected = item.id === themeId;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.themeCard,
                    {
                      backgroundColor: item.colors.surface,
                      borderColor: isSelected ? item.colors.primary : item.colors.border,
                      borderWidth: isSelected ? 2.5 : 1,
                    },
                  ]}
                  onPress={() => handleSelectTheme(item.id)}
                  activeOpacity={0.8}
                >
                  <View style={styles.themeInfo}>
                    <View style={styles.nameRow}>
                      <View
                        style={[
                          styles.colorCircle,
                          { backgroundColor: item.colors.primary },
                        ]}
                      />
                      <Text
                        style={[
                          styles.themeName,
                          { color: item.colors.text, fontWeight: isSelected ? 'bold' : '600' },
                        ]}
                      >
                        {item.name}
                      </Text>
                    </View>
                    <Text
                      style={[styles.themeDesc, { color: item.colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {item.description}
                    </Text>
                  </View>

                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color={item.colors.primary}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  modalSubtitle: {
    fontSize: 13,
    marginBottom: 16,
    lineHeight: 18,
  },
  themeList: {
    gap: 12,
  },
  themeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
  },
  themeInfo: {
    flex: 1,
    paddingRight: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  colorCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  themeName: {
    fontSize: 15,
  },
  themeDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
});
