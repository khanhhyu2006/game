/**
 * @file OAnQuanBoardView.tsx
 * @summary Thành phần hiển thị bàn cờ Ô Ăn Quan truyền thống Việt Nam
 * @description Vẽ 10 ô Dân chữ nhật và 2 ô Quan hình bán nguyệt phong cách đất nung dân gian, mô phỏng chùm sỏi cuội chân thực trong từng ô, bảng chọn hướng rải sỏi vòng cung trực quan và hiệu ứng nổ điểm khi Ăn sỏi liên hoàn.
 */

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { GameMotion } from '../common/GameMotion';
import { Ionicons } from '@expo/vector-icons';
import { OAnQuanState, SowingDirection } from '../../types/oanquan';
import { useTheme } from '../../theme/ThemeContext';
import { isValidOAnQuanMove } from '../../engine/oanquan/OAnQuanEngine';
import { hapticLight, hapticMedium } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho bàn cờ Ô Ăn Quan */
export interface OAnQuanBoardViewProps {
  /** Trạng thái toàn bộ ván cờ Ô Ăn Quan */
  state: OAnQuanState;
  /** Callback thực thi nước rải sỏi */
  onMakeMove: (holeIndex: number, direction: SowingDirection) => void;
  /** Vô hiệu hóa tương tác (khi máy đang đi hoặc ván kết thúc) */
  disabled?: boolean;
  motionDuration?: number;
}

/** Màu sắc của các viên sỏi cuội mini */
const PEBBLE_COLORS = ['#E2E8F0', '#CBD5E1', '#94A3B8', '#FDE68A', '#A7F3D0', '#BAE6FD'];

/**
 * @component OAnQuanBoardView
 * @summary Bàn cờ Ô Ăn Quan tương tác chạm với mô phỏng sỏi cuội tự nhiên và điều hướng rải sỏi bắt mắt
 * @param {OAnQuanBoardViewProps} props - Trạng thái bàn cờ và hàm kích hoạt nước đi
 * @returns {JSX.Element}
 */
export const OAnQuanBoardView: React.FC<OAnQuanBoardViewProps> = ({
  state,
  onMakeMove,
  disabled,
  motionDuration = 170,
}) => {
  const { theme } = useTheme();
  // Ô đang được người chơi chọn để mở popup chọn chiều rải sỏi
  const [activeHoleIndex, setActiveHoleIndex] = useState<number | null>(null);

  /**
   * @function handleHolePress
   * @summary Xử lý khi người chơi chạm vào một ô trên bàn cờ
   */
  const handleHolePress = (index: number) => {
    if (disabled || state.isGameOver || state.isAnimating) return;

    if (isValidOAnQuanMove(state, index, state.currentPlayerIndex)) {
      hapticLight();
      playSfx('stone');
      setActiveHoleIndex(activeHoleIndex === index ? null : index);
    }
  };

  /**
   * @function handleDirectionSelect
   * @summary Xử lý khi người chơi bấm chọn chiều rải sỏi (Thuận hoặc Ngược chiều)
   */
  const handleDirectionSelect = (direction: SowingDirection) => {
    if (activeHoleIndex === null) return;
    hapticMedium();
    playSfx('stone');
    const hole = activeHoleIndex;
    setActiveHoleIndex(null);
    onMakeMove(hole, direction);
  };

  /**
   * @function renderPebblesCluster
   * @summary Vẽ chùm sỏi cuội mini tự nhiên trong lòng ô
   */
  const renderPebblesCluster = (count: number, isMandarinHole: boolean) => {
    if (count <= 0) return null;
    const displayCount = Math.min(count, 5);
    const pebbles = [];

    for (let i = 0; i < displayCount; i++) {
      pebbles.push(
        <View
          key={`pebble_${i}`}
          style={[
            styles.pebbleDot,
            {
              backgroundColor: PEBBLE_COLORS[i % PEBBLE_COLORS.length],
              transform: [{ scale: 0.85 + (i % 3) * 0.1 }],
            },
          ]}
        />
      );
    }

    return (
      <View style={[styles.pebbleCluster, isMandarinHole && styles.pebbleClusterMandarin]}>
        {pebbles}
      </View>
    );
  };

  /**
   * @function renderHoleContent
   * @summary Vẽ quân quan, chùm sỏi và số lượng sỏi trong ô kèm huy hiệu bay khi đang rải sỏi
   */
  const renderHoleContent = (holeIndex: number, isMandarinHole: boolean = false) => {
    const hole = state.holes[holeIndex];
    const isAnimatingThisHole = state.animatingHoleIndex === holeIndex;
    const actionType = state.animatingActionType;

    return (
      <View style={styles.holeContent}>
        {/* Huy hiệu nổ hành động đang diễn ra tại ô này */}
        {isAnimatingThisHole && actionType && (
          <GameMotion variant="stamp" duration={Math.min(motionDuration, 220)}
            eventKey={`${holeIndex}-${state.animatingHandCount}-${actionType}`}
            style={[
              styles.animActionBadge,
              {
                backgroundColor:
                  actionType === 'drop'
                    ? '#F59E0B'
                    : actionType === 'capture'
                    ? '#10B981'
                    : '#3B82F6',
              },
            ]}
          >
            <Ionicons
              name={
                actionType === 'drop'
                  ? 'sparkles'
                  : actionType === 'capture'
                  ? 'trophy'
                  : 'hand-left'
              }
              size={10}
              color="#FFF"
            />
            <Text style={styles.animActionBadgeText}>
              {actionType === 'drop'
                ? '+1'
                : actionType === 'capture'
                ? `+${state.animatingCapturedScore ?? 0}`
                : actionType === 'pickup'
                ? 'BỐC'
                : 'DỪNG'}
            </Text>
          </GameMotion>
        )}

        {/* Khối quân Quan hình ấn triện hoàng kim */}
        {hole.hasMandarinStone && (
          <View style={styles.mandarinBadge}>
            <Ionicons name="ribbon" size={12} color="#FFF" />
            <Text style={styles.mandarinBadgeText}>QUAN</Text>
          </View>
        )}

        {/* Chùm sỏi cuội tự nhiên */}
        {renderPebblesCluster(hole.stoneCount, isMandarinHole)}

        {/* Nhãn số lượng sỏi tổng */}
        <View style={styles.stoneCountRow}>
          <Text
            style={[
              styles.stoneCountText,
              {
                color: isAnimatingThisHole ? '#F59E0B' : theme.colors.text,
                fontSize: isAnimatingThisHole ? 17 : 15,
                fontWeight: isAnimatingThisHole ? '900' : '700',
              },
            ]}
          >
            {hole.stoneCount}
          </Text>
          <Text style={[styles.stoneLabel, { color: theme.colors.textSecondary }]}>sỏi</Text>
        </View>
      </View>
    );
  };

  // Thứ tự hiển thị ô hàng trên (Đội 2): 10, 9, 8, 7, 6 (từ trái qua phải để nối với ô Quan 11 bên trái và ô Quan 5 bên phải)
  const topRowIndices = [10, 9, 8, 7, 6];
  // Thứ tự hiển thị ô hàng dưới (Đội 1): 0, 1, 2, 3, 4 (từ trái qua phải)
  const bottomRowIndices = [0, 1, 2, 3, 4];

  const { width } = useWindowDimensions();
  const [boardSpace, setBoardSpace] = useState<number>();
  const scale = Math.min(1, Math.max(0.52, ((boardSpace ?? width - 24) - 4) / 400));
  const quanWidth = 66 * scale;
  const danWidth = 46 * scale;
  const columnGap = 5 * scale;
  const danSectionWidth = 2 * 4 * scale + 5 * danWidth + 4 * columnGap;
  const centerY = 80 * scale;
  const holeCenter = (index: number) => {
    if (index === 11) return { x: 6 * scale + quanWidth / 2, y: centerY };
    if (index === 5) return { x: 6 * scale + quanWidth * 1.5 + danSectionWidth, y: centerY };
    const col = index < 5 ? index : 10 - index;
    return {
      x: 10 * scale + quanWidth + col * (danWidth + columnGap) + danWidth / 2,
      y: centerY + (index < 5 ? 38 : -38) * scale,
    };
  };
  const dropAt = state.animatingActionType === 'drop' && state.animatingHoleIndex != null
    ? holeCenter(state.animatingHoleIndex) : undefined;
  const dropFrom = state.animatingFromHoleIndex === undefined ? undefined : holeCenter(state.animatingFromHoleIndex);
  const actionKey = `${state.animatingHoleIndex}-${state.animatingHandCount}-${state.animatingActionType}`;
  return (
    <View style={styles.container} onLayout={({ nativeEvent }) => setBoardSpace(nativeEvent.layout.width)}>
      {/* Thanh trạng thái rải sỏi trực quan khi đang hoạt họa */}
      {state.isAnimating && (
        <View
          style={[
            styles.sowingStatusBar,
            {
              backgroundColor: theme.colors.surface,
              borderColor: '#F59E0B',
            },
          ]}
        >
          <View style={styles.handStonesBadge}>
            <Text style={styles.handStonesIcon}>🫳</Text>
            <Text style={styles.handStonesCount}>
              {state.animatingHandCount ?? 0} sỏi trên tay
            </Text>
          </View>
          <Text style={[styles.sowingMessageText, { color: theme.colors.text }]} numberOfLines={1}>
            {state.animatingMessage || 'Đang rải sỏi theo lượt...'}
          </Text>
        </View>
      )}

      {/* Khung bàn cờ hình bầu dục đất nung cổ truyền */}
      <View
        style={[
          styles.boardFrame,
          { padding: 6 * scale },
          {
            backgroundColor: theme.colors.cardBg || theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {/* Ô Quan bên Trái (ô số 11 - Cửa Tây) */}
        <View
          style={[
            styles.mandarinHoleLeft,
            { width: quanWidth, height: 148 * scale },
            {
              backgroundColor:
                state.animatingHoleIndex === 11
                  ? 'rgba(245, 158, 11, 0.2)'
                  : theme.colors.surfaceAlt,
              borderColor:
                state.animatingHoleIndex === 11 ? '#F59E0B' : theme.colors.border,
              borderWidth: state.animatingHoleIndex === 11 ? 2.5 : 1.5,
            },
          ]}
        >
          <Text numberOfLines={1} style={[styles.quanSideTitle, { color: theme.colors.textSecondary, fontSize: 10 * scale }]}>QUAN TÂY</Text>
          {renderHoleContent(11, true)}
        </View>

        {/* 10 Ô Dân ở giữa chia 2 hàng */}
        <View style={[styles.danSection, { paddingHorizontal: 4 * scale, gap: 6 * scale }]}>
          {/* Hàng trên (Người chơi 2: ô 10, 9, 8, 7, 6) */}
          <View style={[styles.danRow, { gap: columnGap }]}>
            {topRowIndices.map((holeIdx) => {
              const isEligible = isValidOAnQuanMove(state, holeIdx, state.currentPlayerIndex);
              const isSelected = activeHoleIndex === holeIdx;
              const isAnimating = state.animatingHoleIndex === holeIdx;

              return (
                <TouchableOpacity
                  key={`hole_${holeIdx}`}
                  style={[
                    styles.danHole,
                    { width: danWidth, height: 70 * scale },
                    {
                      backgroundColor: isAnimating
                        ? 'rgba(245, 158, 11, 0.18)'
                        : isSelected
                        ? 'rgba(59, 130, 246, 0.15)'
                        : isEligible
                        ? theme.colors.surface
                        : theme.colors.surfaceAlt,
                      borderColor: isAnimating
                        ? '#F59E0B'
                        : isSelected
                        ? '#3B82F6'
                        : isEligible
                        ? theme.colors.primary
                        : theme.colors.border,
                      borderWidth: isAnimating ? 2.5 : isSelected ? 2.5 : isEligible ? 1.5 : 1,
                    },
                    isEligible && styles.eligibleGlow,
                  ]}
                  accessibilityLabel={`Ô dân ${holeIdx}`}
                  onPress={() => handleHolePress(holeIdx)}
                  activeOpacity={0.7}
                  disabled={disabled || !isEligible || state.isAnimating}
                >
                  <Text style={[styles.holeNumber, { color: theme.colors.textSecondary }]}>
                    {holeIdx}
                  </Text>
                  {renderHoleContent(holeIdx)}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Hàng dưới (Người chơi 1: ô 0, 1, 2, 3, 4) */}
          <View style={[styles.danRow, { gap: columnGap }]}>
            {bottomRowIndices.map((holeIdx) => {
              const isEligible = isValidOAnQuanMove(state, holeIdx, state.currentPlayerIndex);
              const isSelected = activeHoleIndex === holeIdx;
              const isAnimating = state.animatingHoleIndex === holeIdx;

              return (
                <TouchableOpacity
                  key={`hole_${holeIdx}`}
                  style={[
                    styles.danHole,
                    { width: danWidth, height: 70 * scale },
                    {
                      backgroundColor: isAnimating
                        ? 'rgba(245, 158, 11, 0.18)'
                        : isSelected
                        ? 'rgba(59, 130, 246, 0.15)'
                        : isEligible
                        ? theme.colors.surface
                        : theme.colors.surfaceAlt,
                      borderColor: isAnimating
                        ? '#F59E0B'
                        : isSelected
                        ? '#3B82F6'
                        : isEligible
                        ? theme.colors.primary
                        : theme.colors.border,
                      borderWidth: isAnimating ? 2.5 : isSelected ? 2.5 : isEligible ? 1.5 : 1,
                    },
                    isEligible && styles.eligibleGlow,
                  ]}
                  accessibilityLabel={`Ô dân ${holeIdx}`}
                  onPress={() => handleHolePress(holeIdx)}
                  activeOpacity={0.7}
                  disabled={disabled || !isEligible || state.isAnimating}
                >
                  <Text style={[styles.holeNumber, { color: theme.colors.textSecondary }]}>
                    {holeIdx}
                  </Text>
                  {renderHoleContent(holeIdx)}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Ô Quan bên Phải (ô số 5 - Cửa Đông) */}
        <View
          style={[
            styles.mandarinHoleRight,
            { width: quanWidth, height: 148 * scale },
            {
              backgroundColor:
                state.animatingHoleIndex === 5
                  ? 'rgba(245, 158, 11, 0.2)'
                  : theme.colors.surfaceAlt,
              borderColor:
                state.animatingHoleIndex === 5 ? '#F59E0B' : theme.colors.border,
              borderWidth: state.animatingHoleIndex === 5 ? 2.5 : 1.5,
            },
          ]}
        >
          <Text numberOfLines={1} style={[styles.quanSideTitle, { color: theme.colors.textSecondary, fontSize: 10 * scale }]}>QUAN ĐÔNG</Text>
          {renderHoleContent(5, true)}
        </View>
        {dropAt && dropFrom && (
          <GameMotion variant="pebble" eventKey={actionKey} duration={motionDuration}
            fromX={dropFrom.x - dropAt.x} fromY={dropFrom.y - dropAt.y}
            style={[styles.flyingPebble, { left: dropAt.x - 6, top: dropAt.y - 6 }]} />
        )}
      </View>

      {/* Bộ điều hướng chọn chiều rải sỏi sinh động dạng HUD khi người chơi chạm vào 1 ô */}
      {activeHoleIndex !== null && !state.isAnimating && !disabled && (
        <View
          style={[
            styles.directionPopup,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.primary,
            },
          ]}
        >
          <View style={styles.directionPopupHeader}>
            <Ionicons name="compass-outline" size={16} color={theme.colors.primary} />
            <Text style={[styles.directionPrompt, { color: theme.colors.text }]}>
              CHỌN CHIỀU RẢI SỎI CHO Ô SỐ {activeHoleIndex}:
            </Text>
          </View>

          <View style={styles.directionButtonsRow}>
            {/* Rải ngược chiều kim đồng hồ */}
            <TouchableOpacity
              style={[styles.dirBtn, styles.dirBtnCounter]}
              onPress={() => handleDirectionSelect('counter_clockwise')}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-undo" size={18} color="#FFF" />
              <View>
                <Text style={styles.dirBtnText}>Ngược Chiều</Text>
                <Text style={styles.dirBtnSubText}>⟲ Vòng qua Trái</Text>
              </View>
            </TouchableOpacity>

            {/* Rải thuận chiều kim đồng hồ */}
            <TouchableOpacity
              style={[styles.dirBtn, styles.dirBtnClockwise]}
              accessibilityLabel="Thuận chiều"
              onPress={() => handleDirectionSelect('clockwise')}
              activeOpacity={0.8}
            >
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.dirBtnText}>Thuận Chiều</Text>
                <Text style={styles.dirBtnSubText}>Vòng qua Phải ⟳</Text>
              </View>
              <Ionicons name="arrow-redo" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 10,
    width: '100%',
  },
  sowingStatusBar: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    marginBottom: 10,
    gap: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  handStonesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  handStonesIcon: {
    fontSize: 14,
  },
  handStonesCount: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  sowingMessageText: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  flyingPebble: {
    position: 'absolute', zIndex: 10, width: 12, height: 12, borderRadius: 6,
    backgroundColor: '#FCD34D', borderColor: '#FFF7D6', borderWidth: 1.5,
    shadowColor: '#B45309', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.55, shadowRadius: 4,
    elevation: 4,
  },
  boardFrame: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2.5,
    borderRadius: 50,
    padding: 6,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  mandarinHoleLeft: {
    width: 66,
    height: 148,
    borderTopLeftRadius: 74,
    borderBottomLeftRadius: 74,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  mandarinHoleRight: {
    width: 66,
    height: 148,
    borderTopRightRadius: 74,
    borderBottomRightRadius: 74,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  quanSideTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  danSection: {
    paddingHorizontal: 4,
    gap: 6,
  },
  danRow: {
    flexDirection: 'row',
    gap: 5,
  },
  danHole: {
    width: 46,
    height: 70,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
    position: 'relative',
  },
  eligibleGlow: {
    elevation: 2,
  },
  holeNumber: {
    fontSize: 9,
    fontWeight: '700',
    position: 'absolute',
    top: 3,
    left: 4,
    opacity: 0.6,
  },
  holeContent: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: '100%',
    height: '100%',
  },
  mandarinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D97706',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 3,
    gap: 3,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  mandarinBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pebbleCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
    maxWidth: 36,
    minHeight: 12,
    marginVertical: 2,
  },
  pebbleClusterMandarin: {
    maxWidth: 50,
  },
  pebbleDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 0.5,
    borderColor: '#64748B',
  },
  stoneCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    marginTop: 1,
  },
  stoneCountText: {
    fontSize: 15,
  },
  stoneLabel: {
    fontSize: 9,
    fontWeight: '500',
  },
  animActionBadge: {
    position: 'absolute',
    top: -14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 3,
    zIndex: 50,
    elevation: 6,
  },
  animActionBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
  },
  directionPopup: {
    marginTop: 14,
    padding: 12,
    borderRadius: 16,
    borderWidth: 2,
    width: '92%',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  directionPopupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 8,
  },
  directionPrompt: {
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  directionButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  dirBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 8,
    elevation: 3,
  },
  dirBtnCounter: {
    backgroundColor: '#2563EB',
  },
  dirBtnClockwise: {
    backgroundColor: '#059669',
  },
  dirBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  dirBtnSubText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 10,
  },
});






