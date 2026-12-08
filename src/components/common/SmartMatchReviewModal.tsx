/**
 * @file SmartMatchReviewModal.tsx
 * @summary Hộp Thoại Báo Cáo Phân Tích Ván Đấu & Độ Chuẩn Xác Của Trợ Lý AI
 * @description Hiển thị chi tiết độ chuẩn xác (Accuracy %), số nước cờ bước ngoặt (Brilliant Moves), lỗi sai sót (Blunders) và lời khuyên huấn luyện viên thông minh sau trận.
 */

import React from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { MatchAnalysisReport } from '../../services/smartCoachService';
import { hapticLight } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

export interface SmartMatchReviewModalProps {
  /** Có đang mở modal hay không */
  visible: boolean;
  /** Callback đóng modal */
  onClose: () => void;
  /** Báo cáo phân tích ván đấu */
  report: MatchAnalysisReport;
  /** Tên trò chơi */
  gameTitle?: string;
  /** Người thắng cuộc */
  winnerName?: string;
}

/**
 * @component SmartMatchReviewModal
 * @summary Modal phân tích trận đấu AI thông minh
 */
export const SmartMatchReviewModal: React.FC<SmartMatchReviewModalProps> = ({
  visible,
  onClose,
  report,
  gameTitle = 'Ván Đấu',
  winnerName,
}) => {
  const { theme } = useTheme();

  const handleClose = () => {
    hapticLight();
    playSfx('click');
    onClose();
  };

  const getAccuracyColor = (acc: number): string => {
    if (acc >= 90) return '#10B981';
    if (acc >= 80) return '#3B82F6';
    if (acc >= 70) return '#F59E0B';
    return '#EF4444';
  };

  const accColor = getAccuracyColor(report.accuracyPercent);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          {/* Tiêu đề Modal */}
          <View style={styles.headerRow}>
            <View style={[styles.headerIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="analytics" size={20} color="#10B981" />
            </View>
            <View style={styles.headerTitles}>
              <Text style={[styles.title, { color: theme.colors.text }]}>
                Phân Tích Trận Đấu AI
              </Text>
              <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
                {gameTitle} {winnerName ? `• ${winnerName}` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Vòng tròn độ chuẩn xác (Accuracy) */}
            <View style={styles.accuracySection}>
              <View style={[styles.accuracyCircle, { borderColor: accColor }]}>
                <Text style={[styles.accuracyNumber, { color: accColor }]}>
                  {report.accuracyPercent}%
                </Text>
                <Text style={[styles.accuracyLabel, { color: theme.colors.textSecondary }]}>
                  Chuẩn Xác
                </Text>
              </View>

              <View style={[styles.gradeBadge, { backgroundColor: `${accColor}18` }]}>
                <Ionicons name="ribbon" size={14} color={accColor} />
                <Text style={[styles.gradeText, { color: accColor }]}>
                  Cấp Độ: {report.gradeLabel}
                </Text>
              </View>
            </View>

            {/* Thống kê nước cờ */}
            <View style={styles.statsGrid}>
              <View style={[styles.statBox, { backgroundColor: theme.colors.surfaceAlt }]}>
                <View style={styles.statIconRow}>
                  <Ionicons name="sparkles" size={16} color="#10B981" />
                  <Text style={[styles.statValue, { color: '#10B981' }]}>
                    {report.brilliantMoves}
                  </Text>
                </View>
                <Text style={[styles.statTitle, { color: theme.colors.textSecondary }]}>
                  Nước Xuất Sắc
                </Text>
              </View>

              <View style={[styles.statBox, { backgroundColor: theme.colors.surfaceAlt }]}>
                <View style={styles.statIconRow}>
                  <Ionicons name="checkmark-done" size={16} color="#3B82F6" />
                  <Text style={[styles.statValue, { color: '#3B82F6' }]}>
                    {report.greatMoves}
                  </Text>
                </View>
                <Text style={[styles.statTitle, { color: theme.colors.textSecondary }]}>
                  Nước Chuẩn Mực
                </Text>
              </View>

              <View style={[styles.statBox, { backgroundColor: theme.colors.surfaceAlt }]}>
                <View style={styles.statIconRow}>
                  <Ionicons name="alert-circle" size={16} color="#EF4444" />
                  <Text style={[styles.statValue, { color: '#EF4444' }]}>
                    {report.mistakes}
                  </Text>
                </View>
                <Text style={[styles.statTitle, { color: theme.colors.textSecondary }]}>
                  Lỗi Sơ Hở
                </Text>
              </View>
            </View>

            {/* Nhận xét từ AI Coach */}
            <View
              style={[
                styles.coachCard,
                {
                  backgroundColor: theme.colors.surfaceAlt,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View style={styles.coachHeader}>
                <Ionicons name="hardware-chip-outline" size={16} color={theme.colors.primary} />
                <Text style={[styles.coachHeaderTitle, { color: theme.colors.primary }]}>
                  Lời Khuyên Huấn Luyện Viên:
                </Text>
              </View>
              <Text style={[styles.coachAdviceText, { color: theme.colors.text }]}>
                {report.coachAdvice}
              </Text>
            </View>
          </ScrollView>

          {/* Nút đóng */}
          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: theme.colors.primary }]}
            onPress={handleClose}
          >
            <Text style={styles.confirmBtnText}>HOÀN TẤT XEM ĐÁNH GIÁ</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 18,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  headerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  closeBtn: {
    padding: 4,
  },
  scrollBody: {
    gap: 14,
  },
  accuracySection: {
    alignItems: 'center',
    marginVertical: 4,
  },
  accuracyCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accuracyNumber: {
    fontSize: 26,
    fontWeight: '900',
  },
  accuracyLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  gradeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 10,
  },
  gradeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  statIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
  },
  statTitle: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  coachCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  coachHeaderTitle: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  coachAdviceText: {
    fontSize: 12,
    lineHeight: 18,
  },
  confirmBtn: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
