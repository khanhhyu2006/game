/**
 * @file CoGanhBoardView.tsx
 * @summary Thành phần hiển thị bàn cờ và quân cờ Cờ Gánh Dân Gian Việt Nam
 * @description Vẽ bàn cờ 5x5 truyền thống phong cách sơn mài cao cấp, hiệu ứng bước đi chân thực (vệt di chuyển từ ô cũ tới ô mới), hào quang hạ cánh, huy hiệu bay Gánh 🔥 và Vây 🕸️, đĩa ngọc 3D và điểm đáp gợi ý nước đi bắt mắt.
 */

import { GameMotion } from '../common/GameMotion';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CoGanhCoord, CoGanhState } from '../../types/coganh';
import { useTheme } from '../../theme/ThemeContext';

/**
 * Thuộc tính của thành phần bàn Cờ Gánh
 */
export interface CoGanhBoardViewProps {
  /** Trạng thái toàn ván cờ */
  state: CoGanhState;
  /** Tọa độ quân cờ đang được người chơi chọn để đi */
  selectedCoord: CoGanhCoord | null;
  /** Danh sách các ô hợp lệ có thể bước tới từ quân đang chọn */
  validDestinations: CoGanhCoord[];
  /** Callback khi người chơi chạm vào một giao điểm trên bàn cờ */
  onPointPress: (coord: CoGanhCoord) => void;
  /** Vô hiệu hóa tương tác (khi tới lượt Bot hoặc kết thúc ván) */
  disabled?: boolean;
}

const BOARD_SIZE = 320;
const PADDING = 28;
const PLAYABLE_SIZE = BOARD_SIZE - PADDING * 2;
const STEP = PLAYABLE_SIZE / 4; // 66px
const QUADRANT_SIZE = STEP * 2; // 132px
const DIAG_LENGTH = Math.sqrt(QUADRANT_SIZE * QUADRANT_SIZE * 2); // ~186.7px

/**
 * @component CoGanhBoardView
 * @summary Bàn cờ 5x5 phong cách gỗ sơn mài truyền thống cho Cờ Gánh với hiệu ứng trực quan đỉnh cao
 * @param {CoGanhBoardViewProps} props - Thuộc tính cấu hình và sự kiện chạm
 * @returns {JSX.Element}
 */
export const CoGanhBoardView: React.FC<CoGanhBoardViewProps> = ({
  state,
  selectedCoord,
  validDestinations,
  onPointPress,
  disabled = false,
}) => {
  const { theme } = useTheme();

  /**
   * @function isCoordEqual
   * @summary Kiểm tra hai tọa độ có trùng nhau hay không
   */
  const isCoordEqual = (a: CoGanhCoord | null, b: CoGanhCoord): boolean => {
    if (!a) return false;
    return a.row === b.row && a.col === b.col;
  };

  /**
   * @function isValidDest
   * @summary Kiểm tra xem tọa độ có nằm trong danh sách nước đi hợp lệ không
   */
  const isValidDest = (coord: CoGanhCoord): boolean => {
    return validDestinations.some((d) => d.row === coord.row && d.col === coord.col);
  };

  // 4 ô phần tư (Quadrants) để vẽ các đường chéo chữ X và hình quả trám
  const quadrants = [
    { top: PADDING, left: PADDING },
    { top: PADDING, left: PADDING + QUADRANT_SIZE },
    { top: PADDING + QUADRANT_SIZE, left: PADDING },
    { top: PADDING + QUADRANT_SIZE, left: PADDING + QUADRANT_SIZE },
  ];

  return (
    <View style={styles.container}>
      {/* Khung bàn cờ chính viền kép sang trọng */}
      <View
        style={[
          styles.boardFrame,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {/* Lớp nền gỗ họa tiết cổ truyền */}
        <View style={[styles.boardWoodBase, { borderColor: theme.colors.primary }]}>
          {/* 1. Các đường kẻ ngang (5 đường) */}
          {[0, 1, 2, 3, 4].map((r) => (
            <View
              key={`h_line_${r}`}
              style={[
                styles.gridLineH,
                {
                  top: PADDING + r * STEP,
                  left: PADDING,
                  width: PLAYABLE_SIZE,
                  backgroundColor: theme.colors.gridLine || '#A88D65',
                },
              ]}
            />
          ))}

          {/* 2. Các đường kẻ dọc (5 đường) */}
          {[0, 1, 2, 3, 4].map((c) => (
            <View
              key={`v_line_${c}`}
              style={[
                styles.gridLineV,
                {
                  left: PADDING + c * STEP,
                  top: PADDING,
                  height: PLAYABLE_SIZE,
                  backgroundColor: theme.colors.gridLine || '#A88D65',
                },
              ]}
            />
          ))}

          {/* 3. Các đường chéo hình quả trám và chữ X trong 4 góc phần tư */}
          {quadrants.map((q, idx) => (
            <View
              key={`quad_${idx}`}
              style={[
                styles.quadrantBox,
                {
                  top: q.top,
                  left: q.left,
                  width: QUADRANT_SIZE,
                  height: QUADRANT_SIZE,
                },
              ]}
            >
              {/* Đường chéo 45 độ */}
              <View
                style={[
                  styles.diagLine,
                  {
                    width: DIAG_LENGTH,
                    backgroundColor: theme.colors.gridLine || '#A88D65',
                    transform: [{ rotate: '45deg' }],
                  },
                ]}
              />
              {/* Đường chéo -45 độ */}
              <View
                style={[
                  styles.diagLine,
                  {
                    width: DIAG_LENGTH,
                    backgroundColor: theme.colors.gridLine || '#A88D65',
                    transform: [{ rotate: '-45deg' }],
                  },
                ]}
              />
            </View>
          ))}

          {/* 4. 25 Giao điểm và quân cờ */}
          {state.board.map((row, r) =>
            row.map((cellPiece, c) => {
              const currentCoord: CoGanhCoord = { row: r, col: c };
              const posX = PADDING + c * STEP;
              const posY = PADDING + r * STEP;

              const isSelected = isCoordEqual(selectedCoord, currentCoord);
              const isTarget = isValidDest(currentCoord);

              // Kiểm tra xem đây có phải là nước đi vừa diễn ra không
              const isLastFrom = state.lastMove && isCoordEqual(state.lastMove.from, currentCoord);
              const isLastTo = state.lastMove && isCoordEqual(state.lastMove.to, currentCoord);
              const isGanhed = state.lastMove?.ganhedCoords.some((coord) => isCoordEqual(coord, currentCoord));
              const isVayed = state.lastMove?.vayCoords.some((coord) => isCoordEqual(coord, currentCoord));

              const isMyPiece = cellPiece === state.currentTurn;
              const canSelect = !disabled && isMyPiece;
              const canMoveHere = !disabled && isTarget;

              const piece = cellPiece && (
                <View style={[styles.piece, cellPiece === 'blue' ? styles.bluePiece : styles.redPiece,
                  isSelected && styles.pieceSelected, (isGanhed || isVayed) && styles.pieceCapturedPulse]}>
                  <View style={styles.pieceSpecular} />
                  <Text style={[styles.pieceSymbol, cellPiece === 'blue' ? styles.blueSymbol : styles.redSymbol]}>
                    {cellPiece === 'blue' ? '☵' : '☲'}
                  </Text>
                  {isSelected && (
                    <View style={styles.selectionRing}>
                      <Ionicons name="sparkles" size={12} color="#FBBF24" />
                    </View>
                  )}
                </View>
              );
              const move = state.lastMove;
              let movingPiece = piece;
              if (isLastTo && move) {
                movingPiece = (
                  <GameMotion variant="slide" eventKey={state.turnCount}
                    fromX={(move.from.col - c) * STEP} fromY={(move.from.row - r) * STEP}>
                    {piece}
                  </GameMotion>
                );
              } else if (isGanhed || isVayed) {
                movingPiece = <GameMotion variant="flip" eventKey={state.turnCount}>{piece}</GameMotion>;
              }
              return (
                <TouchableOpacity
                  key={`point_${r}_${c}`}
                  style={[
                    styles.touchPoint,
                    {
                      left: posX - 24,
                      top: posY - 24,
                    },
                  ]}
                  accessibilityLabel={`Ô ${currentCoord.row + 1}, ${currentCoord.col + 1}`}
                  onPress={() => onPointPress(currentCoord)}
                  disabled={disabled || (!canSelect && !canMoveHere)}
                  activeOpacity={0.7}
                >
                  {/* Điểm giao cắt (nếu ô trống) */}
                  {cellPiece === null ? (
                    isTarget ? (
                      // Điểm đáp gợi ý hợp lệ với vòng hào quang ngọc bích
                      <View style={styles.validTargetContainer}>
                        <View style={styles.validTargetOuterRing} />
                        <View style={styles.validTargetPulse}>
                          <Ionicons name="radio-button-on" size={14} color="#10B981" />
                        </View>
                      </View>
                    ) : isLastFrom ? (
                      // Vết tích ô cờ vừa rời đi (Footprint ghost)
                      <View style={styles.footprintContainer}>
                        <View style={styles.footprintRing} />
                        <Ionicons name="footsteps-outline" size={12} color="#F59E0B" />
                      </View>
                    ) : (
                      // Điểm giao cắt chấm đồng cổ điển
                      <View
                        style={[
                          styles.intersectionPin,
                          { backgroundColor: theme.colors.gridLine || '#A88D65' },
                          (r === 2 && c === 2) && styles.centerHubPin,
                        ]}
                      />
                    )
                  ) : (
                    // Quân cờ phong thủy 3D
                    <View style={styles.pieceAnchor}>
                      {/* Vòng hào quang vàng kim nếu là quân vừa di chuyển đến */}
                      {isLastTo && (
                        <View style={styles.lastMoveHalo} />
                      )}

                      {/* Huy hiệu nổ Gánh 🔥 nổi phía trên quân bị ăn */}
                      {isGanhed && (
                        <View style={styles.floatingGanhBadge}>
                          <Text style={styles.floatingGanhText}>🔥 GÁNH</Text>
                        </View>
                      )}

                      {/* Huy hiệu nổ Vây 🕸️ nổi phía trên quân bị ăn */}
                      {isVayed && (
                        <View style={styles.floatingVayBadge}>
                          <Text style={styles.floatingVayText}>🕸️ VÂY</Text>
                        </View>
                      )}

                      {movingPiece}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  boardFrame: {
    width: BOARD_SIZE + 18,
    height: BOARD_SIZE + 18,
    borderRadius: 22,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  boardWoodBase: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    borderRadius: 16,
    borderWidth: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  gridLineH: {
    position: 'absolute',
    height: 1.8,
    borderRadius: 1,
  },
  gridLineV: {
    position: 'absolute',
    width: 1.8,
    borderRadius: 1,
  },
  quadrantBox: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagLine: {
    position: 'absolute',
    height: 1.4,
    borderRadius: 1,
  },
  touchPoint: {
    position: 'absolute',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  intersectionPin: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  centerHubPin: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: '#D97706',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
  },
  validTargetContainer: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  validTargetOuterRing: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.22)',
    borderWidth: 1.5,
    borderColor: '#10B981',
  },
  validTargetPulse: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footprintContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderStyle: 'dashed',
  },
  footprintRing: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 14,
  },
  pieceAnchor: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  lastMoveHalo: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    zIndex: 1,
  },
  floatingGanhBadge: {
    position: 'absolute',
    top: -18,
    backgroundColor: '#DC2626',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
    zIndex: 30,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
  },
  floatingGanhText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  floatingVayBadge: {
    position: 'absolute',
    top: -18,
    backgroundColor: '#7C3AED',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
    zIndex: 30,
    borderWidth: 1,
    borderColor: '#C4B5FD',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
  },
  floatingVayText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  piece: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    zIndex: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  pieceSpecular: {
    position: 'absolute',
    top: 2,
    left: 6,
    right: 6,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  bluePiece: {
    backgroundColor: '#1E40AF',
    borderWidth: 2.2,
    borderColor: '#60A5FA',
  },
  redPiece: {
    backgroundColor: '#991B1B',
    borderWidth: 2.2,
    borderColor: '#F87171',
  },
  pieceSelected: {
    transform: [{ scale: 1.18 }],
    borderColor: '#F59E0B',
    borderWidth: 3,
    elevation: 10,
  },
  pieceCapturedPulse: {
    borderColor: '#FBBF24',
    borderWidth: 2.5,
  },
  pieceSymbol: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 2,
  },
  blueSymbol: {
    color: '#EFF6FF',
  },
  redSymbol: {
    color: '#FFF1F2',
  },
  selectionRing: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    padding: 1,
  },
});



