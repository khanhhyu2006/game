/**
 * @file CoTuongBoardView.tsx
 * @summary Thành phần hiển thị bàn cờ Tướng 9x10 chuẩn mực và quân cờ Hán-Việt 3D
 * @description Vẽ đầy đủ 10 đường ngang, 9 đường dọc ngắt qua Sông Sở Hà - Hán Giới, hai Cửu Cung chéo chữ X, điểm mốc Pháo/Tốt, gợi ý nước đi, highlight nước vừa đi và cảnh báo Chiếu Tướng.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { XiangqiCoord, XiangqiPiece, XiangqiState } from '../../types/cotuong';
import { PIECE_LABELS, XIANGQI_COLS, XIANGQI_ROWS } from '../../engine/cotuong/CoTuongEngine';
import { useTheme } from '../../theme/ThemeContext';

export interface CoTuongBoardViewProps {
  /** Trạng thái toàn ván Cờ Tướng */
  state: XiangqiState;
  /** Tọa độ quân đang chọn */
  selectedCoord: XiangqiCoord | null;
  /** Danh sách tọa độ đích hợp lệ */
  validDestinations: XiangqiCoord[];
  /** Callback khi chạm vào một giao điểm */
  onPointPress: (coord: XiangqiCoord) => void;
  /** Vô hiệu hóa tương tác (lượt AI hoặc đã hết ván) */
  disabled?: boolean;
  /** Xoay ngược bàn cờ (khi cầm quân Đen ở trận Online) */
  flipBoard?: boolean;
}

/** Các tọa độ giao điểm có dấu mốc chữ thập chuẩn của bàn Cờ Tướng (Pháo & Tốt) */
const CROSSHAIR_POINTS: { row: number; col: number; left: boolean; right: boolean }[] = [
  { row: 2, col: 1, left: true, right: true },
  { row: 2, col: 7, left: true, right: true },
  { row: 3, col: 0, left: false, right: true },
  { row: 3, col: 2, left: true, right: true },
  { row: 3, col: 4, left: true, right: true },
  { row: 3, col: 6, left: true, right: true },
  { row: 3, col: 8, left: true, right: false },
  { row: 6, col: 0, left: false, right: true },
  { row: 6, col: 2, left: true, right: true },
  { row: 6, col: 4, left: true, right: true },
  { row: 6, col: 6, left: true, right: true },
  { row: 6, col: 8, left: true, right: false },
  { row: 7, col: 1, left: true, right: true },
  { row: 7, col: 7, left: true, right: true },
];

export const CoTuongBoardView: React.FC<CoTuongBoardViewProps> = ({
  state,
  selectedCoord,
  validDestinations,
  onPointPress,
  disabled = false,
  flipBoard = false,
}) => {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();

  const maxBoardWidth = Math.min(width - 20, 410);
  const padding = Math.max(18, Math.round(maxBoardWidth * 0.055));
  const cellSize = Math.floor((maxBoardWidth - padding * 2) / 8);
  const playableW = cellSize * 8;
  const playableH = cellSize * 9;
  const boardW = playableW + padding * 2;
  const boardH = playableH + padding * 2;
  const pieceSize = Math.floor(cellSize * 0.88);
  const hitSize = cellSize;

  const lineColor = theme.colors.gridLine || '#785A3A';
  const boardWoodBg = theme.id === 'chalk' ? '#1E293B' : theme.id === 'wood' ? '#3E2723' : '#F3DFC1';
  const boardFrameBg = theme.id === 'chalk' ? '#0F172A' : '#5D3A1A';

  const toDisplay = (row: number, col: number) => ({
    dRow: flipBoard ? XIANGQI_ROWS - 1 - row : row,
    dCol: flipBoard ? XIANGQI_COLS - 1 - col : col,
  });

  const isSameCoord = (a: XiangqiCoord | null, r: number, c: number) =>
    !!a && a.row === r && a.col === c;

  const isValidDest = (r: number, c: number) =>
    validDestinations.some((d) => d.row === r && d.col === c);

  const palaceDiagLen = Math.sqrt(2) * (cellSize * 2);

  const renderPalaceDiagonals = (topRowIndex: number) => (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: padding + topRowIndex * cellSize,
        left: padding + 3 * cellSize,
        width: cellSize * 2,
        height: cellSize * 2,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: cellSize - 0.6,
          left: cellSize - palaceDiagLen / 2,
          width: palaceDiagLen,
          height: 1.2,
          backgroundColor: lineColor,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: cellSize - 0.6,
          left: cellSize - palaceDiagLen / 2,
          width: palaceDiagLen,
          height: 1.2,
          backgroundColor: lineColor,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );

  const renderCrosshair = (pt: { row: number; col: number; left: boolean; right: boolean }) => {
    const x = padding + pt.col * cellSize;
    const y = padding + pt.row * cellSize;
    const offset = 3;
    const tick = 5;

    const corners: { top: number; left: number; bt?: number; bb?: number; bl?: number; br?: number }[] = [];
    if (pt.left) {
      corners.push({ top: y - offset - tick, left: x - offset - tick, bb: 1, br: 1 });
      corners.push({ top: y + offset, left: x - offset - tick, bt: 1, br: 1 });
    }
    if (pt.right) {
      corners.push({ top: y - offset - tick, left: x + offset, bb: 1, bl: 1 });
      corners.push({ top: y + offset, left: x + offset, bt: 1, bl: 1 });
    }

    return (
      <React.Fragment key={`ch_${pt.row}_${pt.col}`}>
        {corners.map((c, idx) => (
          <View
            key={idx}
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: c.top,
              left: c.left,
              width: tick,
              height: tick,
              borderColor: lineColor,
              borderTopWidth: c.bt || 0,
              borderBottomWidth: c.bb || 0,
              borderLeftWidth: c.bl || 0,
              borderRightWidth: c.br || 0,
            }}
          />
        ))}
      </React.Fragment>
    );
  };

  const renderPiece = (piece: XiangqiPiece, isSelected: boolean, isThreatenedGeneral: boolean) => {
    const info = PIECE_LABELS[piece.type];
    const isRed = piece.side === 'red';
    const textColor = isRed ? '#B91C1C' : '#111827';
    const discBg = isRed ? '#FFFBEB' : '#F3F4F6';
    const ringColor = isRed ? '#DC2626' : '#374151';
    const hanSize = Math.max(14, Math.round(pieceSize * 0.48));
    const viSize = Math.max(7, Math.round(pieceSize * 0.21));

    return (
      <View
        style={[
          styles.pieceDisc,
          {
            width: pieceSize,
            height: pieceSize,
            borderRadius: pieceSize / 2,
            backgroundColor: discBg,
            borderColor: isThreatenedGeneral ? '#EF4444' : isSelected ? '#F59E0B' : ringColor,
            borderWidth: isSelected || isThreatenedGeneral ? 2.5 : 1.8,
            transform: [{ scale: isSelected ? 1.1 : 1 }],
          },
        ]}
      >
        <View
          style={[
            styles.pieceInnerRing,
            {
              width: pieceSize - 6,
              height: pieceSize - 6,
              borderRadius: (pieceSize - 6) / 2,
              borderColor: isRed ? 'rgba(220, 38, 38, 0.45)' : 'rgba(55, 65, 81, 0.4)',
            },
          ]}
        >
          <Text
            style={[
              styles.pieceHanText,
              { color: textColor, fontSize: hanSize, lineHeight: hanSize + 2 },
            ]}
          >
            {isRed ? info.hanRed : info.hanBlack}
          </Text>
          <Text
            style={[
              styles.pieceViText,
              { color: textColor, fontSize: viSize, lineHeight: viSize + 1 },
            ]}
          >
            {info.vi}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.wrapper}>
      <View style={[styles.outerFrame, { backgroundColor: boardFrameBg }]}>
        <View
          style={[
            styles.boardCanvas,
            {
              width: boardW,
              height: boardH,
              backgroundColor: boardWoodBg,
              borderColor: lineColor,
            },
          ]}
        >
          {/* Viền khung ngoài kép quanh vùng chơi */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: padding - 4,
              left: padding - 4,
              width: playableW + 8,
              height: playableH + 8,
              borderWidth: 2,
              borderColor: lineColor,
            }}
          />

          {/* 10 đường kẻ ngang */}
          {Array.from({ length: XIANGQI_ROWS }, (_, r) => (
            <View
              key={`h_${r}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: padding + r * cellSize,
                left: padding,
                width: playableW,
                height: 1.2,
                backgroundColor: lineColor,
              }}
            />
          ))}

          {/* 9 đường kẻ dọc (cột 0 và 8 nối liền; cột 1..7 ngắt qua Sông giữa hàng 4 và 5) */}
          {Array.from({ length: XIANGQI_COLS }, (_, c) => {
            if (c === 0 || c === 8) {
              return (
                <View
                  key={`v_${c}`}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: padding,
                    left: padding + c * cellSize,
                    width: 1.2,
                    height: playableH,
                    backgroundColor: lineColor,
                  }}
                />
              );
            }
            return (
              <React.Fragment key={`v_${c}`}>
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: padding,
                    left: padding + c * cellSize,
                    width: 1.2,
                    height: 4 * cellSize,
                    backgroundColor: lineColor,
                  }}
                />
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: padding + 5 * cellSize,
                    left: padding + c * cellSize,
                    width: 1.2,
                    height: 4 * cellSize,
                    backgroundColor: lineColor,
                  }}
                />
              </React.Fragment>
            );
          })}

          {/* Hai Cửu Cung (trên & dưới) */}
          {renderPalaceDiagonals(0)}
          {renderPalaceDiagonals(7)}

          {/* Dấu mốc vị trí Pháo & Tốt */}
          {CROSSHAIR_POINTS.map(renderCrosshair)}

          {/* Dải Sông Sở Hà - Hán Giới */}
          <View
            pointerEvents="none"
            style={[
              styles.riverBand,
              {
                top: padding + 4 * cellSize + 1,
                left: padding + 1,
                width: playableW - 2,
                height: cellSize - 2,
              },
            ]}
          >
            <Text style={[styles.riverText, { color: lineColor, fontSize: Math.max(11, Math.round(cellSize * 0.36)) }]}>
              {flipBoard ? 'HÁN GIỚI' : 'SỞ HÀ'}
            </Text>
            <Text style={[styles.riverText, { color: lineColor, fontSize: Math.max(11, Math.round(cellSize * 0.36)) }]}>
              {flipBoard ? 'SỞ HÀ' : 'HÁN GIỚI'}
            </Text>
          </View>

          {/* Các giao điểm tương tác & quân cờ */}
          {Array.from({ length: XIANGQI_ROWS }, (_, r) =>
            Array.from({ length: XIANGQI_COLS }, (_, c) => {
              const { dRow, dCol } = toDisplay(r, c);
              const piece = state.board[r][c];
              const isSelected = isSameCoord(selectedCoord, r, c);
              const isDest = isValidDest(r, c);
              const isLastFrom = !!state.lastMove && isSameCoord(state.lastMove.from, r, c);
              const isLastTo = !!state.lastMove && isSameCoord(state.lastMove.to, r, c);
              const isThreatenedGeneral =
                state.isCheck &&
                !!piece &&
                piece.type === 'general' &&
                piece.side === state.currentTurn;

              return (
                <TouchableOpacity
                  key={`pt_${r}_${c}`}
                  disabled={disabled}
                  activeOpacity={0.78}
                  onPress={() => onPointPress({ row: r, col: c })}
                  style={[
                    styles.hitTarget,
                    {
                      width: hitSize,
                      height: hitSize,
                      top: padding + dRow * cellSize - hitSize / 2,
                      left: padding + dCol * cellSize - hitSize / 2,
                    },
                  ]}
                >
                  {/* Đánh dấu điểm xuất phát nước đi vừa rồi */}
                  {isLastFrom && !piece && (
                    <View
                      style={[
                        styles.lastFromDot,
                        { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.22)' },
                      ]}
                    />
                  )}

                  {/* Đánh dấu điểm đến nước đi vừa rồi */}
                  {isLastTo && (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.lastToRing,
                        {
                          width: pieceSize + 6,
                          height: pieceSize + 6,
                          borderRadius: (pieceSize + 6) / 2,
                        },
                      ]}
                    />
                  )}

                  {/* Quân cờ */}
                  {piece && renderPiece(piece, isSelected, isThreatenedGeneral)}

                  {/* Chấm xanh gợi ý ô trống hợp lệ */}
                  {isDest && !piece && <View style={styles.validEmptyDot} />}

                  {/* Vòng đỏ gợi ý ăn quân địch */}
                  {isDest && !!piece && (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.captureTargetRing,
                        {
                          width: pieceSize + 6,
                          height: pieceSize + 6,
                          borderRadius: (pieceSize + 6) / 2,
                        },
                      ]}
                    />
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
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  outerFrame: {
    padding: 5,
    borderRadius: 14,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  boardCanvas: {
    borderRadius: 10,
    borderWidth: 1.5,
    position: 'relative',
  },
  riverBand: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  riverText: {
    fontWeight: '900',
    letterSpacing: 3,
    opacity: 0.72,
  },
  hitTarget: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  pieceDisc: {
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 2.5,
  },
  pieceInnerRing: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceHanText: {
    fontWeight: '900',
    includeFontPadding: false,
  },
  pieceViText: {
    fontWeight: '800',
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  validEmptyDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 3,
  },
  captureTargetRing: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: '#EF4444',
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
  },
  lastFromDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  lastToRing: {
    position: 'absolute',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#F59E0B',
  },
});
