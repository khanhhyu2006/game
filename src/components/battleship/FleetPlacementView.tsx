/**
 * @file FleetPlacementView.tsx
 * @summary Giao diện dàn quân bí mật tương tác trực quan cho trò chơi Bắn Thuyền
 * @description Cho phép người chơi tự do chạm đặt từng tàu chiến, xoay ngang/dọc 90 độ, gỡ tàu, tự động xếp ngẫu nhiên và kiểm tra hợp lệ 10 tàu trước khi vào trận.
 */

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Ship, ShipOrientation, ShipType } from '../../types/battleship';
import { useTheme } from '../../theme/ThemeContext';
import {
  TOTAL_FLEET_COUNT,
  autoPlaceFleet,
  getRemainingShipsToPlace,
  isFleetComplete,
  placeShipOnGrid,
  removeShipAtCell,
  rotateShipAtCell,
} from '../../engine/battleship/BattleshipEngine';
import { hapticError, hapticLight, hapticMedium, hapticSelection, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho thành phần dàn quân FleetPlacementView */
export interface FleetPlacementViewProps {
  initialFleet: Ship[];
  boardSize?: number;
  onFleetReady: (fleet: Ship[]) => void;
  playerName?: string;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

/**
 * @component FleetPlacementView
 * @summary Màn hình dàn quân tương tác đặt tàu trước khi bước vào trận hải chiến
 * @param {FleetPlacementViewProps} props - Thuộc tính cấu hình và callback khi hoàn tất xếp tàu
 * @returns {JSX.Element}
 */
export const FleetPlacementView: React.FC<FleetPlacementViewProps> = ({
  initialFleet,
  boardSize = 10,
  onFleetReady,
  playerName = 'Thuyền Trưởng',
}) => {
  const { theme } = useTheme();

  // Hạm đội người chơi đang xếp
  const [fleet, setFleet] = useState<Ship[]>(initialFleet);
  // Loại tàu đang được chọn để đặt xuống bàn cờ
  const [selectedShipType, setSelectedShipType] = useState<ShipType>('battleship');
  // Hướng đặt tàu hiện tại (Ngang hoặc Dọc)
  const [orientation, setOrientation] = useState<ShipOrientation>('horizontal');
  // Thông báo phản hồi thao tác
  const [feedbackMessage, setFeedbackMessage] = useState<string>(
    'Chạm chọn loại tàu trong bến rồi chạm vào ô trên bản đồ để đặt!'
  );
  // Ô đang được chọn trên lưới (nếu có tàu để tùy chọn Xoay hoặc Gỡ)
  const [selectedCellCoord, setSelectedCellCoord] = useState<{ row: number; col: number } | null>(
    null
  );

  const remaining = getRemainingShipsToPlace(fleet);
  const isComplete = isFleetComplete(fleet);

  // Tìm tàu chiếm giữ ô chỉ định
  const getShipAt = (r: number, c: number): Ship | undefined => {
    return fleet.find((s) => s.positions.some((p) => p.row === r && p.col === c));
  };

  /**
   * @function handleToggleOrientation
   * @summary Chuyển đổi qua lại giữa hướng Ngang và Dọc
   */
  const handleToggleOrientation = () => {
    hapticSelection();
    playSfx('click');
    setOrientation((prev) => (prev === 'horizontal' ? 'vertical' : 'horizontal'));
  };

  /**
   * @function handleCellPress
   * @summary Xử lý khi người chơi chạm vào một ô trên bản đồ hải đồ
   */
  const handleCellPress = (row: number, col: number) => {
    const existingShip = getShipAt(row, col);

    if (existingShip) {
      // Đã có tàu tại ô này -> Mở tùy chọn Xoay / Gỡ
      hapticLight();
      playSfx('click');
      setSelectedCellCoord({ row, col });
      setFeedbackMessage(`Đã chọn ${existingShip.name}. Bạn có thể Xoay 90° hoặc Gỡ bỏ!`);
      return;
    }

    // Ô trống -> Thử đặt loại tàu đang chọn
    setSelectedCellCoord(null);
    const result = placeShipOnGrid(fleet, selectedShipType, row, col, orientation, boardSize);

    if (result.success) {
      hapticMedium();
      playSfx('stone');
      setFleet(result.newFleet);
      setFeedbackMessage(`Đã đặt thành công! (${result.newFleet.length}/${TOTAL_FLEET_COUNT} tàu)`);

      // Tự động chuyển sang loại tàu còn lại tiếp theo nếu loại này đã hết
      const nextRemaining = getRemainingShipsToPlace(result.newFleet);
      const curRemaining = nextRemaining.find((r) => r.type === selectedShipType);
      if (curRemaining && curRemaining.remainingCount === 0) {
        const nextType = nextRemaining.find((r) => r.remainingCount > 0);
        if (nextType) {
          setSelectedShipType(nextType.type);
        }
      }
    } else {
      hapticError();
      playSfx('freeze');
      setFeedbackMessage(result.error || 'Vị trí đặt không hợp lệ!');
    }
  };

  /**
   * @function handleRotateSelectedShip
   * @summary Xoay 90 độ con tàu đang được chọn
   */
  const handleRotateSelectedShip = () => {
    if (!selectedCellCoord) return;
    const result = rotateShipAtCell(fleet, selectedCellCoord.row, selectedCellCoord.col, boardSize);
    if (result.success) {
      hapticMedium();
      playSfx('click');
      setFleet(result.newFleet);
      setFeedbackMessage('Đã xoay góc tàu 90 độ thành công!');
    } else {
      hapticError();
      playSfx('freeze');
      setFeedbackMessage(result.error || 'Không thể xoay vị trí này!');
    }
  };

  /**
   * @function handleRemoveSelectedShip
   * @summary Gỡ bỏ con tàu đang chọn trả về hạm đội dự bị
   */
  const handleRemoveSelectedShip = () => {
    if (!selectedCellCoord) return;
    const result = removeShipAtCell(fleet, selectedCellCoord.row, selectedCellCoord.col);
    if (result.success) {
      hapticMedium();
      playSfx('click');
      setFleet(result.newFleet);
      if (result.removedShip) {
        setSelectedShipType(result.removedShip.type);
      }
      setSelectedCellCoord(null);
      setFeedbackMessage(`Đã gỡ bỏ ${result.removedShip?.name || 'tàu'} khỏi bản đồ.`);
    }
  };

  /**
   * @function handleAutoArrange
   * @summary Tự động dàn quân ngẫu nhiên toàn bộ 10 tàu
   */
  const handleAutoArrange = () => {
    hapticSuccess();
    playSfx('click');
    const newFleet = autoPlaceFleet(boardSize);
    setFleet(newFleet);
    setSelectedCellCoord(null);
    setFeedbackMessage(`Đã tự động dàn trận ngẫu nhiên ${TOTAL_FLEET_COUNT} con tàu hợp lệ!`);
  };

  /**
   * @function handleClearBoard
   * @summary Xóa sạch bàn cờ để người chơi xếp lại từ đầu
   */
  const handleClearBoard = () => {
    hapticLight();
    playSfx('click');
    setFleet([]);
    setSelectedCellCoord(null);
    setSelectedShipType('battleship');
    setFeedbackMessage('Đã xóa sạch bàn cờ. Mời bạn tự tay đặt lại từng chiếc tàu!');
  };

  /**
   * @function handleReadyConfirm
   * @summary Xác nhận hoàn tất và bắt đầu vào trận
   */
  const handleReadyConfirm = () => {
    if (!isComplete) {
      hapticError();
      playSfx('freeze');
      setFeedbackMessage(`Bạn phải xếp đủ ${TOTAL_FLEET_COUNT} con tàu mới được vào trận!`);
      return;
    }
    hapticSuccess();
    playSfx('cannon');
    onFleetReady(fleet);
  };

  const selectedOccupyingShip = selectedCellCoord
    ? getShipAt(selectedCellCoord.row, selectedCellCoord.col)
    : null;

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
      {/* Tiêu đề & Hướng dẫn */}
      <View style={styles.headerBox}>
        <View style={styles.playerNameRow}>
          <Ionicons name="boat" size={20} color={theme.colors.primary} />
          <Text style={[styles.playerTitle, { color: theme.colors.text }]}>
            DÀN QUÂN BÍ MẬT: <Text style={{ color: theme.colors.primary }}>{playerName}</Text>
          </Text>
        </View>

        {/* Thông báo tương tác */}
        <View
          style={[
            styles.messageBar,
            {
              backgroundColor: isComplete
                ? 'rgba(16, 185, 129, 0.12)'
                : 'rgba(59, 130, 246, 0.12)',
              borderColor: isComplete ? theme.colors.success : theme.colors.primary,
            },
          ]}
        >
          <Ionicons
            name={isComplete ? 'checkmark-circle' : 'information-circle'}
            size={18}
            color={isComplete ? theme.colors.success : theme.colors.primary}
          />
          <Text
            style={[
              styles.messageText,
              { color: isComplete ? theme.colors.success : theme.colors.text },
            ]}
          >
            {feedbackMessage}
          </Text>
        </View>
      </View>

      {/* Lưới bản đồ dàn quân 10x10 */}
      <View
        style={[
          styles.gridContainer,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {/* Hàng nhãn cột A-J */}
        <View style={styles.labelRow}>
          <View style={styles.cornerSpace} />
          {COL_LABELS.map((lbl) => (
            <Text key={`col_${lbl}`} style={[styles.colLabel, { color: theme.colors.textSecondary }]}>
              {lbl}
            </Text>
          ))}
        </View>

        {/* Các hàng dữ liệu */}
        {Array.from({ length: boardSize }).map((_, r) => (
          <View key={`grid_row_${r}`} style={styles.gridRow}>
            {/* Nhãn hàng 1-10 */}
            <Text style={[styles.rowLabel, { color: theme.colors.textSecondary }]}>
              {r + 1}
            </Text>

            {Array.from({ length: boardSize }).map((_, c) => {
              const ship = getShipAt(r, c);
              const isSelected = selectedCellCoord?.row === r && selectedCellCoord?.col === c;

              return (
                <TouchableOpacity
                  key={`cell_${r}_${c}`}
                  style={[
                    styles.cell,
                    {
                      borderColor: theme.colors.gridLine,
                      backgroundColor: ship
                        ? isSelected
                          ? '#F59E0B' // Tàu đang chọn để xoay
                          : theme.colors.primary // Tàu đã đặt
                        : 'transparent',
                    },
                  ]}
                  accessibilityLabel={`Đặt tàu ô ${r + 1}, ${c + 1}`}
                  onPress={() => handleCellPress(r, c)}
                  activeOpacity={0.7}
                >
                  {ship && (
                    <Ionicons
                      name="shield"
                      size={14}
                      color="#FFF"
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Tùy chọn xử lý tàu đang chạm chọn trên bản đồ */}
      {selectedOccupyingShip && selectedCellCoord && (
        <View
          style={[
            styles.shipActionsCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary },
          ]}
        >
          <Text style={[styles.shipActionsTitle, { color: theme.colors.text }]}>
            Tàu: <Text style={{ color: theme.colors.primary }}>{selectedOccupyingShip.name}</Text> ({selectedOccupyingShip.size} ô)
          </Text>
          <View style={styles.shipActionsRow}>
            <TouchableOpacity
              style={[styles.actionBtnMini, { backgroundColor: theme.colors.primary }]}
              onPress={handleRotateSelectedShip}
            >
              <Ionicons name="refresh" size={16} color="#FFF" />
              <Text style={styles.actionBtnMiniText}>Xoay 90° ({selectedOccupyingShip.orientation === 'horizontal' ? 'Dọc' : 'Ngang'})</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtnMini, { backgroundColor: '#EF4444' }]}
              onPress={handleRemoveSelectedShip}
            >
              <Ionicons name="trash-outline" size={16} color="#FFF" />
              <Text style={styles.actionBtnMiniText}>Gỡ Về Bến</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Bến tàu: Danh mục các loại tàu & Đổi hướng */}
      <View
        style={[
          styles.dockContainer,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}
      >
        <View style={styles.dockHeader}>
          <Text style={[styles.dockTitle, { color: theme.colors.text }]}>
            HẠM ĐỘI DỰ BỊ ({fleet.length}/{TOTAL_FLEET_COUNT} TÀU ĐÃ ĐẶT)
          </Text>

          {/* Nút xoay hướng đặt */}
          <TouchableOpacity
            style={[styles.orientationBtn, { backgroundColor: theme.colors.surfaceAlt }]}
            onPress={handleToggleOrientation}
            activeOpacity={0.7}
          >
            <Ionicons
              name={orientation === 'horizontal' ? 'swap-horizontal' : 'swap-vertical'}
              size={18}
              color={theme.colors.primary}
            />
            <Text style={[styles.orientationText, { color: theme.colors.primary }]}>
              {orientation === 'horizontal' ? 'Ngang (→)' : 'Dọc (↓)'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.shipTypeList}>
          {remaining.map((item) => {
            const isSelected = selectedShipType === item.type;
            const isExhausted = item.remainingCount === 0;

            return (
              <TouchableOpacity
                key={item.type}
                style={[
                  styles.shipTypeCard,
                  {
                    backgroundColor: isSelected
                      ? theme.colors.cellActive
                      : theme.colors.surfaceAlt,
                    borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                    borderWidth: isSelected ? 2 : 1,
                    opacity: isExhausted ? 0.45 : 1,
                  },
                ]}
                onPress={() => {
                  hapticLight();
                  playSfx('click');
                  setSelectedShipType(item.type);
                  setSelectedCellCoord(null);
                  setFeedbackMessage(`Đang chọn ${item.name} (${item.size} ô). Chạm vào ô trên bản đồ để đặt.`);
                }}
                disabled={isExhausted}
                activeOpacity={0.7}
              >
                <View style={styles.shipTypeTop}>
                  <Text
                    style={[
                      styles.shipTypeName,
                      { color: theme.colors.text, fontWeight: isSelected ? 'bold' : '600' },
                    ]}
                  >
                    {item.name} ({item.size} ô)
                  </Text>
                  <Text
                    style={[
                      styles.shipCountBadge,
                      {
                        backgroundColor: isExhausted ? '#9CA3AF' : theme.colors.primary,
                      },
                    ]}
                  >
                    {item.placedCount}/{item.totalCount}
                  </Text>
                </View>

                {/* Vẽ các khối biểu trưng chiều dài tàu */}
                <View style={styles.blocksRow}>
                  {Array.from({ length: item.size }).map((_, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.shipBlock,
                        {
                          backgroundColor: isSelected ? theme.colors.primary : '#6B7280',
                        },
                      ]}
                    />
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Các nút chức năng cuối */}
      <View style={styles.actionButtonsRow}>
        <TouchableOpacity
          style={[styles.utilityBtn, { borderColor: theme.colors.border }]}
          onPress={handleAutoArrange}
        >
          <Ionicons name="shuffle" size={18} color={theme.colors.text} />
          <Text style={[styles.utilityBtnText, { color: theme.colors.text }]}>Tự Động Xếp</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.utilityBtn, { borderColor: theme.colors.border }]}
          onPress={handleClearBoard}
        >
          <Ionicons name="trash-outline" size={18} color={theme.colors.text} />
          <Text style={[styles.utilityBtnText, { color: theme.colors.text }]}>Đặt Lại Hết</Text>
        </TouchableOpacity>
      </View>

      {/* Nút VÀO TRẬN (Chỉ kích hoạt khi đủ 10/10 tàu) */}
      <TouchableOpacity
        style={[
          styles.readyMainBtn,
          {
            backgroundColor: isComplete ? theme.colors.primary : '#9CA3AF',
          },
        ]}
        onPress={handleReadyConfirm}
        disabled={!isComplete}
        activeOpacity={0.85}
      >
        <Ionicons name="flame" size={24} color="#FFF" />
        <Text style={styles.readyMainBtnText}>
          {isComplete ? 'XẾP XONG - VÀO TRẬN KHAI HỎA!' : `CẦN ĐẶT ĐỦ ${TOTAL_FLEET_COUNT} TÀU (${fleet.length}/${TOTAL_FLEET_COUNT})`}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 12,
    alignItems: 'center',
    paddingBottom: 36,
  },
  headerBox: {
    width: '100%',
    maxWidth: 380,
    marginBottom: 8,
  },
  playerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  playerTitle: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  messageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  messageText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    lineHeight: 16,
  },
  gridContainer: {
    padding: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    elevation: 4,
    marginBottom: 12,
  },
  labelRow: {
    flexDirection: 'row',
    marginBottom: 3,
  },
  cornerSpace: {
    width: 20,
  },
  colLabel: {
    width: 25,
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowLabel: {
    width: 20,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: 'bold',
    lineHeight: 25,
  },
  cell: {
    width: 25,
    height: 25,
    borderWidth: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shipActionsCard: {
    width: '100%',
    maxWidth: 380,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  shipActionsTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  shipActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtnMini: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionBtnMiniText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  dockContainer: {
    width: '100%',
    maxWidth: 380,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  dockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dockTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  orientationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  orientationText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  shipTypeList: {
    gap: 8,
  },
  shipTypeCard: {
    padding: 10,
    borderRadius: 10,
  },
  shipTypeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  shipTypeName: {
    fontSize: 13,
  },
  shipCountBadge: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  blocksRow: {
    flexDirection: 'row',
    gap: 4,
  },
  shipBlock: {
    width: 22,
    height: 10,
    borderRadius: 2,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    maxWidth: 380,
    marginBottom: 12,
  },
  utilityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  utilityBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  readyMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 380,
    paddingVertical: 15,
    borderRadius: 16,
    elevation: 4,
  },
  readyMainBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});

