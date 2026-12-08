/**
 * @file PenaltyWheelModal.tsx
 * @summary Vòng Quay Hình Phạt Dân Gian cho chế độ Party & nhóm bạn chơi chung máy (Pass & Play)
 * @description Vòng quay may mắn với hoạt họa xoay giảm tốc chân thực, kim chỉ, âm thanh gõ nhịp và kho thử thách thực tế vui nhộn dành cho người thua cuộc.
 */

import React, { useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Animated,
  Easing,
  TextInput,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { hapticHeavy, hapticMedium, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thử thách hình phạt */
export interface PenaltyChallenge {
  id: string;
  emoji: string;
  title: string;
  color: string;
}

/** Danh sách các hình phạt mặc định mang đậm nét tiệc tùng dân gian */
export const DEFAULT_PENALTIES: PenaltyChallenge[] = [
  { id: '1', emoji: '🥤', title: 'Uống cạn 1 ngụm nước', color: '#3B82F6' },
  { id: '2', emoji: '🎭', title: 'Quẹt 1 vệt son / nhọ nồi lên trán', color: '#EF4444' },
  { id: '3', emoji: '🎤', title: 'Hát 1 câu ca dao hoặc tục ngữ', color: '#F59E0B' },
  { id: '4', emoji: '🤸', title: 'Thụt dầu 5 cái tại chỗ', color: '#10B981' },
  { id: '5', emoji: '🧋', title: 'Bao chầu nước / trà đá ván này', color: '#8B5CF6' },
  { id: '6', emoji: '💃', title: 'Múa quạt dân gian 10 giây', color: '#EC4899' },
  { id: '7', emoji: '🤐', title: 'Im lặng hoàn toàn ván tiếp theo', color: '#6B7280' },
  { id: '8', emoji: '🍀', title: 'May Mắn Thoát Nạn! Miễn Phạt!', color: '#059669' },
];

/** Thuộc tính cho PenaltyWheelModal */
export interface PenaltyWheelModalProps {
  visible: boolean;
  onClose: () => void;
  loserName?: string;
}

/**
 * @component PenaltyWheelModal
 * @summary Vòng quay may mắn chọn hình phạt cho người thua cuộc
 */
export const PenaltyWheelModal: React.FC<PenaltyWheelModalProps> = ({
  visible,
  onClose,
  loserName = 'Người Thua Cuộc',
}) => {
  const { theme } = useTheme();

  const [penalties, setPenalties] = useState<PenaltyChallenge[]>(DEFAULT_PENALTIES);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [selectedPenalty, setSelectedPenalty] = useState<PenaltyChallenge | null>(null);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');

  // Giá trị hoạt họa góc xoay
  const [spinAnim] = useState(() => new Animated.Value(0));
  const currentRotation = useRef(0);

  /**
   * @function handleSpinWheel
   * @summary Kích hoạt vòng quay hình phạt với thuật toán giảm tốc mượt mà
   */
  const handleSpinWheel = () => {
    if (isSpinning || penalties.length === 0) return;

    hapticHeavy();
    playSfx('cannon');
    setIsSpinning(true);
    setSelectedPenalty(null);

    // Chọn ngẫu nhiên một ô trúng thưởng
    const randomIndex = Math.floor(Math.random() * penalties.length);
    const segmentAngle = 360 / penalties.length;

    // Quay tối thiểu 5 vòng (1800 độ) + góc của ô trúng thưởng
    const extraSpins = 360 * 6;
    const targetAngle = extraSpins + (penalties.length - 1 - randomIndex) * segmentAngle + segmentAngle / 2;
    const finalRotation = currentRotation.current + targetAngle;

    Animated.timing(spinAnim, {
      toValue: finalRotation,
      duration: 4200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      currentRotation.current = finalRotation % 360;
      setIsSpinning(false);
      setSelectedPenalty(penalties[randomIndex]);
      hapticSuccess();
      playSfx('bell');
    });
  };

  /**
   * @function handleAddCustomPenalty
   * @summary Thêm một hình phạt tùy biến mới do nhóm bạn tự đặt ra
   */
  const handleAddCustomPenalty = () => {
    if (!newTitle.trim()) return;

    hapticMedium();
    playSfx('click');

    const newItem: PenaltyChallenge = {
      id: `custom_${Date.now()}`,
      emoji: '⚡',
      title: newTitle.trim(),
      color: '#D97706',
    };

    setPenalties((prev) => [...prev, newItem]);
    setNewTitle('');
    setShowAddForm(false);
  };

  const spinInterpolate = useMemo(
    () =>
      spinAnim.interpolate({
        inputRange: [0, 360],
        outputRange: ['0deg', '360deg'],
      }),
    [spinAnim]
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.wheelCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          {/* Tiêu đề modal */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleGroup}>
              <Text style={styles.wheelEmoji}>🎡</Text>
              <View>
                <Text style={[styles.wheelTitle, { color: theme.colors.text }]}>
                  VÒNG QUAY HÌNH PHẠT
                </Text>
                <Text style={[styles.wheelSub, { color: theme.colors.textSecondary }]}>
                  Dành riêng cho: <Text style={{ color: '#EF4444', fontWeight: 'bold' }}>{loserName}</Text>
                </Text>
              </View>
            </View>

            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close-circle" size={26} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Vùng Vòng Quay Trực Quan */}
          <View style={styles.wheelStage}>
            {/* Kim chỉ vị trí mũi tên cố định phía trên */}
            <View style={styles.pointerContainer}>
              <Ionicons name="caret-down" size={32} color="#EF4444" />
            </View>

            {/* Đĩa xoay hình tròn hoạt họa */}
            <Animated.View
              style={[
                styles.wheelDisc,
                {
                  transform: [{ rotate: spinInterpolate }],
                  borderColor: theme.colors.primary,
                },
              ]}
            >
              {penalties.map((item, idx) => {
                const angle = (360 / penalties.length) * idx;
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.sliceContainer,
                      {
                        transform: [{ rotate: `${angle}deg` }],
                      },
                    ]}
                  >
                    <View style={[styles.sliceMarker, { backgroundColor: item.color }]}>
                      <Text style={styles.sliceEmoji}>{item.emoji}</Text>
                    </View>
                  </View>
                );
              })}

              {/* Tâm trục vòng quay */}
              <View style={styles.wheelHub}>
                <Ionicons name="sparkles" size={18} color="#FFF" />
              </View>
            </Animated.View>
          </View>

          {/* Hộp hiển thị kết quả hình phạt trúng thưởng */}
          {selectedPenalty && (
            <View style={[styles.resultBox, { borderColor: selectedPenalty.color }]}>
              <Text style={styles.resultEmoji}>{selectedPenalty.emoji}</Text>
              <View style={styles.resultTextGroup}>
                <Text style={styles.resultTag}>HÌNH PHẠT CỦA BẠN:</Text>
                <Text style={[styles.resultTitle, { color: theme.colors.text }]}>
                  {selectedPenalty.title}
                </Text>
              </View>
            </View>
          )}

          {/* Nút bấm quay vòng */}
          <TouchableOpacity
            style={[
              styles.spinMainBtn,
              {
                backgroundColor: isSpinning ? '#9CA3AF' : '#DC2626',
              },
            ]}
            onPress={handleSpinWheel}
            disabled={isSpinning}
            activeOpacity={0.8}
          >
            <Ionicons name="reload" size={20} color="#FFF" />
            <Text style={styles.spinMainBtnText}>
              {isSpinning ? 'ĐANG QUAY HỒI HỘP...' : 'QUAY HÌNH PHẠT NGAY!'}
            </Text>
          </TouchableOpacity>

          {/* Nút mở rộng: Tùy biến hình phạt */}
          <View style={styles.customBar}>
            <TouchableOpacity
              style={styles.customToggleBtn}
              onPress={() => setShowAddForm(!showAddForm)}
            >
              <Ionicons name={showAddForm ? 'chevron-up' : 'add-circle-outline'} size={16} color={theme.colors.primary} />
              <Text style={[styles.customToggleText, { color: theme.colors.primary }]}>
                {showAddForm ? 'Đóng tạo hình phạt' : '+ Thêm hình phạt của nhóm bạn'}
              </Text>
            </TouchableOpacity>

            {showAddForm && (
              <View style={styles.addFormRow}>
                <TextInput
                  style={[styles.customInput, { backgroundColor: theme.colors.surfaceAlt, color: theme.colors.text, borderColor: theme.colors.border }]}
                  placeholder="Ví dụ: Bị phạt thụt dầu 10 cái..."
                  placeholderTextColor={theme.colors.textSecondary}
                  value={newTitle}
                  onChangeText={setNewTitle}
                />
                <TouchableOpacity
                  style={[styles.addBtn, { backgroundColor: theme.colors.primary }]}
                  onPress={handleAddCustomPenalty}
                >
                  <Text style={styles.addBtnText}>Thêm</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Danh sách các hình phạt trên vòng */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.penaltyChipsRow}>
            {penalties.map((p) => (
              <View key={p.id} style={[styles.penaltyChip, { borderColor: p.color }]}>
                <Text style={styles.chipEmoji}>{p.emoji}</Text>
                <Text style={[styles.chipTitle, { color: theme.colors.text }]} numberOfLines={1}>
                  {p.title}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  wheelCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 2,
    padding: 16,
    elevation: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wheelEmoji: {
    fontSize: 28,
  },
  wheelTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  wheelSub: {
    fontSize: 11,
  },
  closeBtn: {
    padding: 2,
  },
  wheelStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
    position: 'relative',
    height: 220,
  },
  pointerContainer: {
    position: 'absolute',
    top: 0,
    zIndex: 50,
  },
  wheelDisc: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 5,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  sliceContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 8,
  },
  sliceMarker: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFF',
  },
  sliceEmoji: {
    fontSize: 13,
  },
  wheelHub: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EF4444',
    borderWidth: 3,
    borderColor: '#FDE047',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
    elevation: 6,
  },
  resultBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 2,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    marginBottom: 10,
  },
  resultEmoji: {
    fontSize: 26,
  },
  resultTextGroup: {
    flex: 1,
  },
  resultTag: {
    fontSize: 9,
    fontWeight: '900',
    color: '#EF4444',
    letterSpacing: 0.5,
  },
  resultTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 2,
  },
  spinMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 16,
    elevation: 4,
    marginBottom: 10,
  },
  spinMainBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  customBar: {
    marginBottom: 8,
  },
  customToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  customToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  addFormRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  customInput: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
  },
  addBtn: {
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
  },
  addBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  penaltyChipsRow: {
    gap: 6,
    paddingVertical: 4,
  },
  penaltyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: 160,
  },
  chipEmoji: {
    fontSize: 11,
  },
  chipTitle: {
    fontSize: 10,
    fontWeight: '600',
  },
});
