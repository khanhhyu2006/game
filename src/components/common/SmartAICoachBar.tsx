/**
 * @file SmartAICoachBar.tsx
 * @summary Thanh Trợ Lý AI & Đánh Giá Thế Trận Thông Minh Thời Gian Thực
 * @description Hiển thị thanh tỷ lệ ưu thế (Win-rate Evaluation Bar), nút bấm nhận gợi ý nước đi tối ưu kèm giải thích chiến thuật từ Trợ lý AI.
 */

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { EvaluationResult } from '../../services/smartCoachService';
import { hapticLight, hapticMedium } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

export interface SmartAICoachBarProps {
  /** Kết quả đánh giá thế trận hiện tại */
  evaluation: EvaluationResult;
  /** Callback khi người chơi yêu cầu AI tính toán nước cờ gợi ý */
  onRequestHint?: () => void;
  /** Tên phe người chơi (mặc định: 'Bạn') */
  playerName?: string;
  /** Có đang kích hoạt chế độ AI Thích Ứng không */
  isAdaptiveMode?: boolean;
}

/**
 * @component SmartAICoachBar
 * @summary Thành phần thanh công cụ trí tuệ nhân tạo trên bàn cờ
 */
export const SmartAICoachBar: React.FC<SmartAICoachBarProps> = ({
  evaluation,
  onRequestHint,
  playerName = 'Bạn',
  isAdaptiveMode = false,
}) => {
  const { theme } = useTheme();
  const [showHintDetail, setShowHintDetail] = useState<boolean>(false);

  const handleToggleHint = () => {
    hapticMedium();
    playSfx('click');
    if (!showHintDetail && onRequestHint) {
      onRequestHint();
    }
    setShowHintDetail(!showHintDetail);
  };

  const advPercent = Math.min(100, Math.max(0, evaluation.playerAdvantagePercent));

  return (
    <View style={styles.wrapper}>
      {/* Khối thanh đo lường thế trận chính */}
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {/* Phần bên trái: Nút Trợ Lý AI */}
        <TouchableOpacity
          style={[
            styles.hintButton,
            {
              backgroundColor: showHintDetail ? theme.colors.primary : theme.colors.surfaceAlt,
              borderColor: theme.colors.primary,
            },
          ]}
          onPress={handleToggleHint}
          activeOpacity={0.8}
        >
          <Ionicons
            name={showHintDetail ? 'bulb' : 'bulb-outline'}
            size={16}
            color={showHintDetail ? '#FFF' : theme.colors.primary}
          />
          <Text
            style={[
              styles.hintButtonText,
              { color: showHintDetail ? '#FFF' : theme.colors.primary },
            ]}
          >
            {showHintDetail ? 'Đóng Gợi Ý' : 'Gợi Ý AI'}
          </Text>
        </TouchableOpacity>

        {/* Phần ở giữa: Thanh tỷ lệ ưu thế (Evaluation Bar) */}
        <View style={styles.evalContainer}>
          <View style={styles.evalMetaRow}>
            <Text style={[styles.statusText, { color: evaluation.statusColor }]} numberOfLines={1}>
              {evaluation.statusTitle}
            </Text>
            {isAdaptiveMode && (
              <View style={[styles.adaptiveBadge, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                <Ionicons name="sparkles" size={10} color="#10B981" />
                <Text style={styles.adaptiveBadgeText}>AI Tự Học</Text>
              </View>
            )}
          </View>

          {/* Thanh hiển thị trực quan */}
          <View style={[styles.barTrack, { backgroundColor: theme.colors.surfaceAlt }]}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${advPercent}%`,
                  backgroundColor: evaluation.statusColor,
                },
              ]}
            />
          </View>
        </View>

        {/* Phần bên phải: Tỷ lệ % */}
        <View style={styles.percentBox}>
          <Text style={[styles.percentNumber, { color: theme.colors.text }]}>
            {advPercent}%
          </Text>
        </View>
      </View>

      {/* Hộp thoại gợi ý chiến thuật chi tiết (Hiển thị khi bấm nút) */}
      {showHintDetail && (
        <View
          style={[
            styles.hintCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.primary,
            },
          ]}
        >
          <View style={styles.hintHeader}>
            <View style={[styles.coachAvatar, { backgroundColor: theme.colors.primary }]}>
              <Ionicons name="hardware-chip-outline" size={16} color="#FFF" />
            </View>
            <View style={styles.coachTitleGroup}>
              <Text style={[styles.coachTitle, { color: theme.colors.text }]}>
                Trợ Lý Chiến Thuật AI Coach
              </Text>
              <Text style={[styles.hintMoveBadge, { color: theme.colors.primary }]}>
                Nước tối ưu: {evaluation.hintMoveDescription || 'Đang phân tích...'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                hapticLight();
                setShowHintDetail(false);
              }}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={18} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.hintExplanationText, { color: theme.colors.textSecondary }]}>
            {evaluation.hintExplanation || 'Quan sát thế cờ để chọn thời điểm phản công!'}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 12,
    marginVertical: 6,
    zIndex: 10,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  hintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  hintButtonText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  evalContainer: {
    flex: 1,
  },
  evalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: 'bold',
    flex: 1,
  },
  adaptiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  adaptiveBadgeText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#10B981',
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  percentBox: {
    paddingLeft: 2,
    alignItems: 'flex-end',
  },
  percentNumber: {
    fontSize: 13,
    fontWeight: '900',
  },
  hintCard: {
    marginTop: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  hintHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  coachAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coachTitleGroup: {
    flex: 1,
  },
  coachTitle: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  hintMoveBadge: {
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  hintExplanationText: {
    fontSize: 12,
    lineHeight: 17,
  },
});
