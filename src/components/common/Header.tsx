/**
 * @file Header.tsx
 * @summary Thanh tiêu đề điều hướng đa năng tích hợp bộ chuyển Theme và âm thanh
 * @description Hiển thị nút quay lại, tiêu đề màn hình, nút bật/tắt âm thanh nhanh và nút mở hộp thoại chọn Skin giao diện.
 */

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { hapticLight } from '../../services/hapticsService';
import { isMuted, playSfx, subscribeMuted, toggleMuted } from '../../services/audioService';
import { safeGoBack } from '../../utils/navigation';
import { SkinSelectorModal } from './SkinSelectorModal';
import { GameArtwork } from './GameArtwork';
import { GameType } from '../../types/game';

/** Thuộc tính truyền vào cho thành phần Header */
export interface HeaderProps {
  /** Tiêu đề chính hiển thị trên thanh */
  title: string;
  /** Phụ đề nhỏ bên dưới tiêu đề chính */
  subtitle?: string;
  /** Có hiển thị nút quay lại hay không (mặc định true) */
  showBack?: boolean;
  /** Tùy chọn hàm gọi lại khi bấm quay lại (nếu cần xử lý riêng) */
  onBackPress?: () => void;
  /** Bí danh tương đương cho onBackPress */
  onBack?: () => void;
  /** Thành phần tùy biến gắn thêm ở góc phải */
  rightElement?: React.ReactNode;
  /** Hình nhận diện trò chơi cho các màn hình liên quan */
  gameType?: GameType;
}

/**
 * @component Header
 * @summary Thanh tiêu đề phía trên màn hình trò chơi
 * @param {HeaderProps} props - Các thuộc tính cấu hình
 * @returns {JSX.Element}
 */
export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  showBack = true,
  onBackPress,
  onBack,
  rightElement,
  gameType,
}) => {
  const { theme } = useTheme();
  const [muted, setMutedState] = useState(isMuted);
  useEffect(() => subscribeMuted(setMutedState), []);
  const [isSkinModalVisible, setSkinModalVisible] = useState(false);

  /**
   * @function handleToggleSound
   * @summary Chuyển đổi trạng thái âm thanh và tạo phản hồi xúc giác
   */
  const handleToggleSound = () => {
    hapticLight();
    const newMuted = toggleMuted();
    if (!newMuted) playSfx('click');
  };

  /**
   * @function handleBack
   * @summary Xử lý quay về màn hình trước đó
   */
  const handleBack = () => {
    hapticLight();
    playSfx('click');
    const backFn = onBack || onBackPress;
    if (backFn) {
      backFn();
    } else {
      safeGoBack('/');
    }
  };

  return (
    <>
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}
      >
        <View style={styles.leftGroup}>
          {showBack && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              onPress={handleBack}
              style={[styles.iconButton, { backgroundColor: theme.colors.surfaceAlt }]}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
            </TouchableOpacity>
          )}

          {gameType && <GameArtwork gameType={gameType} size={36} style={styles.gameArtwork} />}

          <View style={styles.titleContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]} numberOfLines={1}>
              {title}
            </Text>
            {subtitle && (
              <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.rightGroup}>
          {rightElement}

          {/* Nút bật/tắt âm thanh */}
          <TouchableOpacity
            accessibilityRole="button" accessibilityLabel={muted ? "Bật âm thanh" : "Tắt âm thanh"}
            onPress={handleToggleSound}
            style={[styles.iconButton, { backgroundColor: theme.colors.surfaceAlt }]}
            activeOpacity={0.7}
          >
            <Ionicons
              name={muted ? 'volume-mute' : 'volume-high'}
              size={20}
              color={muted ? theme.colors.textSecondary : theme.colors.primary}
            />
          </TouchableOpacity>

          {/* Nút chọn Skin chủ đề */}
          <TouchableOpacity
            onPress={() => {
              hapticLight();
              setSkinModalVisible(true);
            }}
            style={[styles.iconButton, { backgroundColor: theme.colors.surfaceAlt }]}
            activeOpacity={0.7}
          >
            <Ionicons name="color-palette" size={20} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <SkinSelectorModal
        visible={isSkinModalVisible}
        onClose={() => setSkinModalVisible(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  titleContainer: {
    marginLeft: 12,
    flex: 1,
  },
  gameArtwork: {
    borderRadius: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});


