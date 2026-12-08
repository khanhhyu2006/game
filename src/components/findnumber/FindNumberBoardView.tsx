/**
 * @file FindNumberBoardView.tsx
 * @summary Thành phần ma trận số trò chơi Nhanh Mắt Tìm Số (1 - 100)
 * @description Hiển thị lưới số xáo trộn ngẫu nhiên, chỉ báo số mục tiêu lớn phong cách arcade, con dấu tích xanh khi tìm đúng và hiệu ứng băng giá đóng băng 1.5s sinh động khi chạm sai số.
 */

import { GameMotion } from '../common/GameMotion';
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FindNumberState, NumberCell } from '../../types/findnumber';
import { useTheme } from '../../theme/ThemeContext';
import { hapticError, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho bảng Tìm Số */
export interface FindNumberBoardViewProps {
  /** Trạng thái toàn diện ván đua số */
  state: FindNumberState;
  /** Mã người chơi đang cầm thiết bị */
  activePlayerId: string;
  /** Callback khi người chơi bấm vào một ô số */
  onNumberPress: (val: number) => void;
  /** Vô hiệu hóa tương tác (khi ván dừng hoặc đang chờ) */
  disabled?: boolean;
}

/**
 * @component FindNumberBoardView
 * @summary Ma trận số tương tác tìm kiếm tốc độ cao
 * @param {FindNumberBoardViewProps} props - Trạng thái và hàm xử lý khi chạm ô số
 * @returns {JSX.Element}
 */
export const FindNumberBoardView: React.FC<FindNumberBoardViewProps> = ({
  state,
  activePlayerId,
  onNumberPress,
  disabled,
}) => {
  const { theme } = useTheme();

  const isFrozen = !!state.freezeStates[activePlayerId]?.isFrozen;

  /**
   * @function handleCellPress
   * @summary Xử lý khi người chơi bấm vào ô số
   */
  const handleCellPress = (cell: NumberCell) => {
    if (disabled || state.isGameOver || cell.isFound || isFrozen) return;

    if (cell.value === state.currentTargetNumber) {
      hapticSuccess();
      playSfx('bell');
    } else {
      hapticError();
      playSfx('freeze');
    }

    onNumberPress(cell.value);
  };

  const cellSize = state.range === 100 ? 32 : state.range === 70 ? 42 : 54;

  return (
    <View style={styles.container}>
      {/* Biển báo con số mục tiêu lớn cần tìm với hào quang rực rỡ */}
      <View
        style={[
          styles.targetBanner,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.primary,
          },
        ]}
      >
        <Ionicons name="flash" size={18} color="#F59E0B" />
        <Text style={[styles.targetLabel, { color: theme.colors.textSecondary }]}>
          MỤC TIÊU TIẾP THEO:
        </Text>
        <GameMotion variant="reveal" eventKey={state.currentTargetNumber} style={[styles.targetBadge, { backgroundColor: theme.colors.primary }]}>
          <Text style={styles.targetNumberText}>{state.currentTargetNumber}</Text>
        </GameMotion>
      </View>

      {/* Cảnh báo phạt đóng băng nếu người chơi vừa bấm sai */}
      {isFrozen && (
        <View style={styles.freezeAlert}>
          <Ionicons name="snow" size={18} color="#0284C7" />
          <Text style={styles.freezeAlertText}>
            CHẠM SAI CON SỐ! ĐANG BỊ ĐÓNG BĂNG 1.5S!
          </Text>
        </View>
      )}

      {/* Lưới ma trận số */}
      <ScrollView
        contentContainerStyle={styles.scrollGrid}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.gridFrame,
            {
              backgroundColor: theme.colors.surface,
              borderColor: isFrozen ? '#38BDF8' : theme.colors.border,
            },
            isFrozen && styles.frozenGridBorder,
          ]}
        >
          {state.grid.map((cell) => {
            return (
              <TouchableOpacity
                key={`num_${cell.value}`}
                style={[
                  styles.cell,
                  {
                    width: cellSize,
                    height: cellSize,
                    borderColor: theme.colors.gridLine,
                    backgroundColor: cell.isFound
                      ? cell.foundColor || 'rgba(16, 185, 129, 0.25)'
                      : 'transparent',
                    opacity: cell.isFound ? 0.45 : 1,
                  },
                ]}
                accessibilityLabel={`Số ${cell.value}`}
                onPress={() => handleCellPress(cell)}
                activeOpacity={0.7}
                disabled={cell.isFound || isFrozen || disabled}
              >
                {cell.isFound && cell.value === state.currentTargetNumber - 1 && (
                  <GameMotion variant="burst" eventKey={cell.value} style={styles.foundRing} />
                )}
                {/* Con dấu tích hoàn thành khi đã tìm thấy */}
                {cell.isFound ? (
                  <View style={styles.foundStamp}>
                    <Ionicons name="checkmark-sharp" size={cellSize * 0.45} color="#FFF" />
                  </View>
                ) : (
                  <Text
                    style={[
                      styles.cellValue,
                      {
                        color: theme.colors.text,
                        fontSize: state.range === 100 ? 12 : state.range === 70 ? 15 : 18,
                      },
                    ]}
                  >
                    {cell.value}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  foundRing: {
    position: 'absolute', width: '90%', height: '90%', borderRadius: 10, borderWidth: 2, borderColor: '#FDE68A',
  },
  container: {
    alignItems: 'center',
    width: '100%',
    flex: 1,
  },
  targetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
    marginBottom: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  targetLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  targetBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  targetNumberText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '900',
  },
  freezeAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 8,
  },
  freezeAlertText: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: 'bold',
  },
  scrollGrid: {
    paddingBottom: 20,
    alignItems: 'center',
  },
  gridFrame: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 2,
    padding: 4,
    maxWidth: 360,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  frozenGridBorder: {
    borderStyle: 'dashed',
  },
  cell: {
    borderWidth: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cellValue: {
    fontWeight: 'bold',
  },
  foundStamp: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
});


