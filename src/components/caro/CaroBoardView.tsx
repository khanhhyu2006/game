/**
 * @file CaroBoardView.tsx
 * @summary Thành phần hiển thị bàn cờ Caro (Gomoku) trực quan phong cách ngọc thạch 3D
 * @description Hỗ trợ lưới 15x15, 19x19 và 25x25, cuộn 2 chiều mượt mà, quân cờ Ruby (X) và Sapphire (O) dập nổi 3D, vòng hào quang vàng kim chỉ báo nước vừa đánh và vạch sáng 5 quân thắng trận rực rỡ.
 */

import { GameMotion } from '../common/GameMotion';
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CaroState, CaroSymbol } from '../../types/caro';
import { useTheme } from '../../theme/ThemeContext';
import { hapticMedium } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho bàn cờ Caro */
export interface CaroBoardViewProps {
  /** Trạng thái toàn diện của ván cờ Caro */
  state: CaroState;
  /** Callback khi người chơi chạm vào một giao điểm ô cờ */
  onCellPress: (row: number, col: number) => void;
  /** Vô hiệu hóa tương tác (khi bot đang suy nghĩ hoặc hết giờ) */
  disabled?: boolean;
}

/**
 * @component CaroBoardView
 * @summary Bàn cờ Caro tương tác chạm với quân cờ 3D bóng bẩy và chỉ báo nước đi sinh động
 * @param {CaroBoardViewProps} props - Trạng thái và hàm xử lý nhấn ô
 * @returns {JSX.Element}
 */
export const CaroBoardView: React.FC<CaroBoardViewProps> = ({ state, onCellPress, disabled }) => {
  const { theme } = useTheme();
  const size = state.gridSize;

  // Lấy nước vừa đánh gần nhất để đánh dấu hào quang
  const lastMove = state.moveHistory.length > 0 ? state.moveHistory[state.moveHistory.length - 1] : null;

  // Tập hợp các ô thuộc chuỗi thắng để highlight
  const winningSet = new Set<string>();
  if (state.winningLine) {
    for (const c of state.winningLine) {
      winningSet.add(`${c.row}_${c.col}`);
    }
  }

  /**
   * @function handlePress
   * @summary Xử lý khi người chơi bấm vào một ô cờ
   */
  const handlePress = (row: number, col: number) => {
    if (disabled || state.winner || state.isDraw || state.board[row][col] !== null) return;
    hapticMedium();
    playSfx('pen');
    onCellPress(row, col);
  };

  /**
   * @function render3DPiece
   * @summary Vẽ quân cờ 3D đổ bóng ngọc thạch cao cấp (Ruby X, Sapphire O)
   */
  const render3DPiece = (symbol: CaroSymbol, isWinCell: boolean, isLastCell: boolean) => {
    if (!symbol) return null;

    let pieceBg = '#EF4444';
    let pieceBorder = '#B91C1C';
    let symbolChar = '✕';

    if (symbol === 'X') {
      pieceBg = '#DC2626';
      pieceBorder = '#991B1B';
      symbolChar = '✕';
    } else if (symbol === 'O') {
      pieceBg = '#2563EB';
      pieceBorder = '#1D4ED8';
      symbolChar = '◯';
    } else if (symbol === 'TRIANGLE') {
      pieceBg = '#059669';
      pieceBorder = '#047857';
      symbolChar = '▲';
    } else if (symbol === 'SQUARE') {
      pieceBg = '#D97706';
      pieceBorder = '#B45309';
      symbolChar = '■';
    }

    const piece = (
      <View style={styles.pieceContainer}>
        {/* Vòng hào quang vàng kim chỉ báo nước vừa đi */}
        {isLastCell && !isWinCell && (
          <View style={styles.lastMoveHalo} />
        )}

        {/* Khối quân cờ 3D */}
        <View
          style={[
            styles.piece3D,
            {
              backgroundColor: isWinCell ? '#10B981' : pieceBg,
              borderColor: isWinCell ? '#F59E0B' : pieceBorder,
            },
            isWinCell && styles.winningPieceGlow,
          ]}
        >
          {/* Lớp phản chiếu ánh sáng bán nguyệt */}
          <View style={styles.specularShine} />

          {/* Ký tự cờ sắc nét */}
          <Text style={[styles.symbolText, isWinCell && styles.winningSymbolText]}>
            {isWinCell ? '★' : symbolChar}
          </Text>

          {/* Ngôi sao nhỏ huy hoàng trên nước đi vừa đánh */}
          {isLastCell && !isWinCell && (
            <View style={styles.lastMoveStarBadge}>
              <Ionicons name="sparkles" size={8} color="#FBBF24" />
            </View>
          )}
        </View>
      </View>
    );
    return isLastCell || isWinCell
      ? <GameMotion variant={isWinCell ? 'reveal' : 'stamp'} eventKey={lastMove?.timestamp}>{piece}</GameMotion>
      : piece;
  };

  // Kích thước ô cờ linh hoạt: 15 ô ~ 30px, 19 ô ~ 28px, 25 ô ~ 24px
  const cellSize = size === 25 ? 24 : size === 19 ? 28 : 30;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View
          style={[
            styles.boardContainer,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          {state.board.map((row, r) => (
            <View key={`row_${r}`} style={styles.boardRow}>
              {row.map((cell, c) => {
                const key = `${r}_${c}`;
                const isWinningCell = winningSet.has(key);
                const isLast = lastMove ? lastMove.row === r && lastMove.col === c : false;

                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.cell,
                      {
                        width: cellSize,
                        height: cellSize,
                        borderColor: theme.colors.gridLine,
                        backgroundColor: isWinningCell
                          ? 'rgba(16, 185, 129, 0.28)'
                          : isLast
                          ? 'rgba(245, 158, 11, 0.15)'
                          : 'transparent',
                      },
                    ]}
                    accessibilityLabel={`Ô ${r + 1}, ${c + 1}`}
                    onPress={() => handlePress(r, c)}
                    activeOpacity={0.7}
                    disabled={disabled || cell !== null}
                  >
                    {/* Giao điểm dấu thập tâm ô khi ô trống */}
                    {cell === null && (
                      <View style={[styles.centerCrossPoint, { backgroundColor: theme.colors.gridLine || '#A88D65' }]} />
                    )}

                    {/* Quân cờ 3D */}
                    {render3DPiece(cell, isWinningCell, isLast)}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardContainer: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 2,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  boardRow: {
    flexDirection: 'row',
  },
  cell: {
    borderWidth: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerCrossPoint: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    opacity: 0.5,
  },
  pieceContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  piece3D: {
    width: '84%',
    height: '84%',
    borderRadius: 100,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  specularShine: {
    position: 'absolute',
    top: 1,
    left: '15%',
    right: '15%',
    height: '35%',
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  symbolText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '900',
    marginTop: 1,
  },
  winningSymbolText: {
    fontSize: 12,
    color: '#FEF3C7',
  },
  lastMoveHalo: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 100,
    borderWidth: 2,
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.25)',
  },
  lastMoveStarBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 6,
    padding: 1,
  },
  winningPieceGlow: {
    borderWidth: 2,
    transform: [{ scale: 1.1 }],
    elevation: 8,
  },
});


