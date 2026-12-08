/**
 * @file BattleshipBoardView.tsx
 * @summary Thành phần hiển thị hải đồ Bắn Thuyền (Hải Chiến / Battleship)
 * @description Hỗ trợ 2 chế độ hiển thị: Radar Khai Hỏa (Target Radar) và Hạm Đội Phòng Thủ (Defensive Fleet), hồng tâm pháo kích nhấp nháy tại vị trí đạn rơi gần nhất, hiệu ứng ngọn lửa bùng cháy khi bắn trúng, sóng nước loang khi trượt và quy tắc bắn trúng được bắn tiếp.
 */

import { GameMotion } from '../common/GameMotion';
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BattleshipCellStatus, BattleshipState, Ship } from '../../types/battleship';
import { TOTAL_FLEET_COUNT } from '../../engine/battleship/BattleshipEngine';
import { useTheme } from '../../theme/ThemeContext';
import { hapticLight, hapticSelection } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho hải đồ Bắn Thuyền */
export interface BattleshipBoardViewProps {
  /** Toàn bộ trạng thái ván hải chiến */
  state: BattleshipState;
  /** Hàm callback khai hỏa khi người chơi chọn tọa độ bắn */
  onFireShot: (row: number, col: number) => void;
  /** Vô hiệu hóa khai hỏa (khi đến lượt Bot hoặc kết thúc trận) */
  disabled?: boolean;
  viewerIndex?: number;
  /** Tab hải đồ đang hiển thị: 'radar' (tấn công) hoặc 'fleet' (phòng thủ) */
  activeTab?: 'radar' | 'fleet';
  /** Callback khi người chơi chuyển đổi giữa Radar và Hạm đội */
  onTabChange?: (tab: 'radar' | 'fleet') => void;
  /** Trạng thái Bot đang tính toán và nạp pháo kích */
  isAiThinking?: boolean;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

/**
 * @component BattleshipBoardView
 * @summary Hải đồ radar pháo kích đối phương kết hợp góc nhìn hạm đội phòng thủ
 * @param {BattleshipBoardViewProps} props - Thuộc tính cấu hình và xử lý pháo kích
 * @returns {JSX.Element}
 */
export const BattleshipBoardView: React.FC<BattleshipBoardViewProps> = ({
  state,
  onFireShot,
  disabled,
  viewerIndex,
  activeTab: controlledTab,
  onTabChange,
  isAiThinking = false,
}) => {
  const { theme } = useTheme();

  // Tab nội bộ nếu không truyền tab điều khiển từ bên ngoài
  const [internalTab, setInternalTab] = useState<'radar' | 'fleet'>('radar');
  const currentTab = controlledTab ?? internalTab;

  // Xác định người chơi đại diện trên màn hình (PvE: luôn là Player 0; PvP: là người đang cầm máy/lượt bắn)
  const isPve = state.boards.length > 1 && state.boards[1].player.isAI;
  const activeViewerIndex = viewerIndex ?? (isPve ? 0 : state.currentShooterIndex);
  const viewerBoard = state.boards[activeViewerIndex];
  const opponentIndex = (activeViewerIndex + 1) % state.boards.length;
  const opponentBoard = state.boards[opponentIndex];

  const isCurrentShooter = state.currentShooterIndex === activeViewerIndex;
  const canFire = isCurrentShooter && !disabled && !isAiThinking && state.phase === 'battle' && !state.winner;

  // Số lượng tàu địch đã chìm
  const enemySunkCount = opponentBoard.fleet.filter((s) => s.isSunk).length;
  // Số lượng tàu phe ta còn sống
  const mySurvivingCount = viewerBoard.fleet.filter((s) => !s.isSunk).length;

  /**
   * @function handleSwitchTab
   * @summary Chuyển đổi giữa góc nhìn Radar Tấn Công và Hạm Đội Phòng Thủ
   * @param {'radar' | 'fleet'} newTab - Tab cần chuyển tới
   */
  const handleSwitchTab = (newTab: 'radar' | 'fleet') => {
    if (newTab === currentTab) return;
    hapticSelection();
    playSfx('click');
    if (onTabChange) {
      onTabChange(newTab);
    } else {
      setInternalTab(newTab);
    }
  };

  /**
   * @function handleCellPress
   * @summary Xử lý khi người chơi chạm chọn tọa độ khai hỏa trên radar
   * @param {number} row - Tọa độ hàng
   * @param {number} col - Tọa độ cột
   */
  const handleCellPress = (row: number, col: number) => {
    if (!canFire) return;
    if (currentTab !== 'radar') return;
    if (viewerBoard.radarGrid[row][col] !== 'empty') return;

    hapticLight();
    onFireShot(row, col);
  };

  /**
   * @function renderRadarCellIcon
   * @summary Hiển thị biểu tượng nổ lửa (Hit), đạn rơi trượt (Miss) hoặc vùng an toàn (Sunk Perimeter) trên radar
   * @param {BattleshipCellStatus} status - Trạng thái ô lưới radar
   * @param {boolean} isLastShot - Ô này có phải là vị trí phát bắn vừa diễn ra
   * @returns {JSX.Element | null}
   */
  const renderRadarCellIcon = (status: BattleshipCellStatus, isLastShot: boolean) => {
    switch (status) {
      case 'hit':
        return (
          <View style={styles.hitIconWrapper}>
            <Ionicons name="flame" size={15} color="#EF4444" />
            {isLastShot && (
              <View style={styles.lastShotReticle}>
                <Ionicons name="scan" size={20} color="#F59E0B" />
              </View>
            )}
          </View>
        );
      case 'miss':
        return (
          <View style={styles.missIconWrapper}>
            <View style={styles.missRippleRing} />
            <View style={styles.missDot} />
            {isLastShot && (
              <View style={styles.lastShotReticle}>
                <Ionicons name="scan-outline" size={20} color="#60A5FA" />
              </View>
            )}
          </View>
        );
      case 'sunk_perimeter':
        return <Text style={styles.safeZoneText}>✕</Text>;
      default:
        return null;
    }
  };

  /**
   * @function renderFleetCellContent
   * @summary Hiển thị ô trong hải đồ Hạm Đội Của Bạn (thân tàu, tàu trúng pháo, đạn đối thủ bắn trượt)
   * @param {BattleshipCellStatus} status - Trạng thái ô trong hạm đội
   * @param {boolean} isLastShot - Có phải phát bắn mới nhất của đối thủ nhắm vào phe ta không
   * @returns {JSX.Element | null}
   */
  const renderFleetCellContent = (status: BattleshipCellStatus, isLastShot: boolean) => {
    switch (status) {
      case 'hit':
        return (
          <View style={styles.hitIconWrapper}>
            <Ionicons name="flame" size={15} color="#EF4444" />
            {isLastShot && (
              <View style={styles.lastShotReticle}>
                <Ionicons name="scan" size={18} color="#EF4444" />
              </View>
            )}
          </View>
        );
      case 'ship':
        return <Ionicons name="boat" size={12} color="#1E3A8A" />;
      case 'miss':
        return (
          <View style={styles.missIconWrapper}>
            <View style={styles.fleetMissDot} />
            {isLastShot && (
              <View style={styles.lastShotReticle}>
                <Ionicons name="scan-outline" size={18} color="#3B82F6" />
              </View>
            )}
          </View>
        );
      default:
        return null;
    }
  };

  /**
   * @function renderBattleBanner
   * @summary Hiển thị biểu ngữ kết quả chiến sự phát bắn vừa diễn ra và quyền bắn tiếp theo
   * @returns {JSX.Element}
   */
  const renderBattleBanner = () => {
    if (isAiThinking) {
      return (
        <View style={[styles.banner, { backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: '#F59E0B' }]}>
          <Ionicons name="hardware-chip-outline" size={18} color="#D97706" />
          <Text style={[styles.bannerText, { color: '#D97706' }]}>
            🤖 ĐÔ ĐỐC BOT ĐANG PHÂN TÍCH HẢI ĐỒ VÀ PHÁO KÍCH...
          </Text>
        </View>
      );
    }

    if (state.lastShotResult) {
      const lastShot = state.lastShotResult;
      const isPlayerShooter = lastShot.shooterId === viewerBoard.player.id;
      const shooterPlayer = state.boards.find((b) => b.player.id === lastShot.shooterId)?.player;
      const coordName = `${COL_LABELS[lastShot.col]}${lastShot.row + 1}`;

      if (isPlayerShooter) {
        // Phe ta bắn
        if (lastShot.isHit) {
          return (
            <View style={[styles.banner, { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: '#EF4444' }]}>
              <Ionicons name="flame" size={18} color="#EF4444" />
              <Text style={[styles.bannerText, { color: '#EF4444' }]}>
                {lastShot.sunkShipName
                  ? `🎯 BẠN ĐÃ ĐÁNH CHÌM TÀU ${lastShot.sunkShipName.toUpperCase()}! ĐƯỢC BẮN TIẾP!`
                  : `🔥 BẠN BẮN TRÚNG TÀU TẠI Ô ${coordName}! ĐƯỢC BẮN TIẾP!`}
              </Text>
            </View>
          );
        } else {
          return (
            <View style={[styles.banner, { backgroundColor: 'rgba(59, 130, 246, 0.15)', borderColor: '#3B82F6' }]}>
              <Ionicons name="water" size={18} color="#3B82F6" />
              <Text style={[styles.bannerText, { color: '#3B82F6' }]}>
                🌊 BẠN BẮN TRƯỢT XUỐNG BIỂN TẠI Ô {coordName}! CHUYỂN LƯỢT CHO ĐỐI THỦ!
              </Text>
            </View>
          );
        }
      } else {
        // Đối thủ (Bot hoặc Người 2) bắn vào ta
        const opponentName = shooterPlayer?.name || 'ĐỐI THỦ';
        if (lastShot.isHit) {
          return (
            <View style={[styles.banner, { backgroundColor: 'rgba(239, 68, 68, 0.2)', borderColor: '#DC2626' }]}>
              <Ionicons name="flame" size={18} color="#DC2626" />
              <Text style={[styles.bannerText, { color: '#DC2626' }]}>
                {lastShot.sunkShipName
                  ? `⚠️ ${opponentName.toUpperCase()} ĐÃ ĐÁNH CHÌM TÀU ${lastShot.sunkShipName.toUpperCase()}! ĐỐI THỦ BẮN TIẾP!`
                  : `💥 ${opponentName.toUpperCase()} BẮN TRÚNG TÀU BẠN TẠI Ô ${coordName}! ĐỐI THỦ BẮN TIẾP!`}
              </Text>
            </View>
          );
        } else {
          return (
            <View style={[styles.banner, { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: '#10B981' }]}>
              <Ionicons name="shield-checkmark" size={18} color="#059669" />
              <Text style={[styles.bannerText, { color: '#059669' }]}>
                💧 {opponentName.toUpperCase()} BẮN TRƯỢT XUỐNG BIỂN ({coordName})! ĐẾN LƯỢT BẠN PHẢN CÔNG!
              </Text>
            </View>
          );
        }
      }
    }

    // Chưa có phát bắn nào
    return (
      <View style={[styles.banner, { backgroundColor: 'rgba(59, 130, 246, 0.15)', borderColor: '#3B82F6' }]}>
        <Ionicons name="information-circle-outline" size={18} color="#3B82F6" />
        <Text style={[styles.bannerText, { color: '#3B82F6' }]}>
          {isCurrentShooter
            ? '🎯 ĐẾN LƯỢT BẠN! CHẠM VÀO MỘT Ô TRÊN RADAR ĐỂ KHAI HỎA!'
            : '⏳ ĐỐI THỦ ĐANG CHUẨN BỊ PHÁO KÍCH...'}
        </Text>
      </View>
    );
  };

  const gridData = currentTab === 'radar' ? viewerBoard.radarGrid : viewerBoard.shipsGrid;

  return (
    <View style={styles.container}>
      {/* Biểu ngữ chiến sự */}
      {renderBattleBanner()}

      {/* Thanh tab chuyển đổi giữa Radar Khai Hỏa và Hạm Đội Của Bạn */}
      <View style={[styles.tabBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <TouchableOpacity
          style={[
            styles.tabItem,
            currentTab === 'radar' && { backgroundColor: theme.colors.primary },
          ]}
          onPress={() => handleSwitchTab('radar')}
          activeOpacity={0.8}
        >
          <Ionicons
            name="radio-outline"
            size={16}
            color={currentTab === 'radar' ? '#FFF' : theme.colors.text}
          />
          <Text
            style={[
              styles.tabText,
              { color: currentTab === 'radar' ? '#FFF' : theme.colors.text },
              currentTab === 'radar' && styles.tabTextActive,
            ]}
          >
            Radar Khai Hỏa ({enemySunkCount}/{TOTAL_FLEET_COUNT} Diệt)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabItem,
            currentTab === 'fleet' && { backgroundColor: theme.colors.secondary || '#10B981' },
          ]}
          onPress={() => handleSwitchTab('fleet')}
          activeOpacity={0.8}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={currentTab === 'fleet' ? '#FFF' : theme.colors.text}
          />
          <Text
            style={[
              styles.tabText,
              { color: currentTab === 'fleet' ? '#FFF' : theme.colors.text },
              currentTab === 'fleet' && styles.tabTextActive,
            ]}
          >
            Hạm Đội Của Bạn ({mySurvivingCount}/{TOTAL_FLEET_COUNT} Còn)
          </Text>
        </TouchableOpacity>
      </View>

      {/* Hướng dẫn ngắn theo tab */}
      <View style={styles.hintRow}>
        {currentTab === 'radar' ? (
          <Text style={[styles.hintText, { color: theme.colors.textSecondary }]}>
            {canFire
              ? '🎯 Chạm vào ô biển trống để bắn • Bắn trúng được bắn tiếp!'
              : isAiThinking
              ? '🤖 Đô Đốc Bot đang nạp đạn bắn...'
              : '⏳ Chờ đối thủ hoàn thành lượt pháo kích...'}
          </Text>
        ) : (
          <Text style={[styles.hintText, { color: theme.colors.textSecondary }]}>
            🛡️ Hải đồ {TOTAL_FLEET_COUNT} tàu của bạn • Theo dõi mức độ an toàn và thiệt hại
          </Text>
        )}
      </View>

      {/* Khung hải đồ 10x10 viền công nghệ Radar */}
      <View
        style={[
          styles.radarFrame,
          {
            backgroundColor: theme.colors.surface,
            borderColor: currentTab === 'radar' ? theme.colors.primary : '#10B981',
          },
        ]}
      >
        {/* Hàng nhãn cột A-J */}
        <View style={styles.labelRow}>
          <View style={styles.cornerCell} />
          {COL_LABELS.map((label) => (
            <Text key={`col_${label}`} style={[styles.coordLabel, { color: theme.colors.textSecondary }]}>
              {label}
            </Text>
          ))}
        </View>

        {/* Các hàng dữ liệu ô 10x10 */}
        {gridData.map((row, r) => (
          <View key={`row_${r}`} style={styles.gridRow}>
            {/* Nhãn hàng số 1-10 */}
            <Text style={[styles.coordLabel, styles.rowLabel, { color: theme.colors.textSecondary }]}>
              {r + 1}
            </Text>

            {row.map((cellStatus, c) => {
              const isRadar = currentTab === 'radar';
              const isTargetable = isRadar && cellStatus === 'empty' && canFire;

              // Kiểm tra xem ô này có phải là vị trí bắn vừa diễn ra không
              const isLastShot = !!(
                state.lastShotResult &&
                state.lastShotResult.row === r &&
                state.lastShotResult.col === c &&
                (isRadar ? state.lastShotResult.shooterId : state.lastShotResult.targetId) === viewerBoard.player.id
              );

              return (
                <TouchableOpacity
                  key={`cell_${r}_${c}`}
                  style={[
                    styles.cell,
                    {
                      borderColor: theme.colors.gridLine,
                      backgroundColor: isRadar
                        ? cellStatus === 'hit'
                          ? 'rgba(239, 68, 68, 0.25)'
                          : cellStatus === 'miss'
                          ? 'rgba(59, 130, 246, 0.15)'
                          : cellStatus === 'sunk_perimeter'
                          ? 'rgba(107, 114, 128, 0.18)'
                          : isTargetable
                          ? 'rgba(16, 185, 129, 0.05)'
                          : 'transparent'
                        : cellStatus === 'hit'
                        ? 'rgba(239, 68, 68, 0.3)'
                        : cellStatus === 'ship'
                        ? 'rgba(59, 130, 246, 0.25)'
                        : cellStatus === 'miss'
                        ? 'rgba(59, 130, 246, 0.1)'
                        : 'transparent',
                    },
                    !isRadar && cellStatus === 'ship' && styles.fleetShipCell,
                    isLastShot && styles.lastShotCellHighlight,
                  ]}
                  accessibilityLabel={`Ô ${r + 1}, ${c + 1}`}
                  onPress={() => isRadar && handleCellPress(r, c)}
                  activeOpacity={isTargetable ? 0.6 : 1}
                  disabled={!isTargetable}
                >
                  {isLastShot && (cellStatus === 'hit' || cellStatus === 'miss') && (
                    <GameMotion variant={cellStatus === 'hit' ? 'burst' : 'ripple'}
                      eventKey={state.lastShotResult?.shooterId}
                      style={[styles.impactRing, { borderColor: cellStatus === 'hit' ? '#FB923C' : '#38BDF8' }]} />
                  )}
                  {/* Điểm ngắm tâm ngầm khi ô trống có thể bắn */}
                  {isTargetable && cellStatus === 'empty' && (
                    <View style={styles.targetableDot} />
                  )}

                  {isRadar
                    ? renderRadarCellIcon(cellStatus, isLastShot)
                    : renderFleetCellContent(cellStatus, isLastShot)}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Tóm tắt tình trạng hạm đội khi ở tab Hạm Đội Của Bạn */}
      {currentTab === 'fleet' && (
        <View style={[styles.fleetSummaryCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.fleetSummaryTitle, { color: theme.colors.text }]}>
            TRẠNG THÁI {TOTAL_FLEET_COUNT} CHIẾN HẠM
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fleetShipList}>
            {viewerBoard.fleet.map((ship: Ship) => (
              <View
                key={ship.id}
                style={[
                  styles.shipStatusBadge,
                  {
                    borderColor: ship.isSunk ? '#EF4444' : '#10B981',
                    backgroundColor: ship.isSunk ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                  },
                ]}
              >
                <Ionicons
                  name={ship.isSunk ? 'flame' : 'boat'}
                  size={12}
                  color={ship.isSunk ? '#EF4444' : '#10B981'}
                />
                <Text
                  style={[
                    styles.shipStatusText,
                    { color: ship.isSunk ? '#EF4444' : '#10B981' },
                    ship.isSunk && styles.shipSunkStrike,
                  ]}
                >
                  {ship.name} ({ship.size} ô)
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 4,
    width: '100%',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    marginBottom: 8,
    width: '94%',
    maxWidth: 360,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: 'bold',
    flex: 1,
    lineHeight: 16,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    marginBottom: 6,
    width: '94%',
    maxWidth: 360,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 9,
    gap: 6,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  tabTextActive: {
    fontWeight: 'bold',
  },
  hintRow: {
    marginBottom: 6,
  },
  hintText: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  radarFrame: {
    padding: 6,
    borderRadius: 16,
    borderWidth: 2,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  labelRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  cornerCell: {
    width: 20,
  },
  coordLabel: {
    width: 25,
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  rowLabel: {
    width: 20,
    textAlign: 'center',
    lineHeight: 25,
    fontSize: 10,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cell: {
    width: 25,
    height: 25,
    borderWidth: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  impactRing: {
    position: 'absolute', width: '84%', height: '84%', borderRadius: 100, borderWidth: 2, zIndex: 2,
  },
  lastShotCellHighlight: {
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  targetableDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#10B981',
    opacity: 0.4,
  },
  hitIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  missIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  missRippleRing: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderRadius: 7.5,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
  },
  lastShotReticle: {
    position: 'absolute',
    zIndex: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fleetShipCell: {
    borderWidth: 1.5,
    borderColor: '#2563EB',
    borderRadius: 3,
  },
  missDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3B82F6',
  },
  fleetMissDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#93C5FD',
  },
  safeZoneText: {
    fontSize: 10,
    color: '#9CA3AF',
    fontWeight: 'bold',
  },
  fleetSummaryCard: {
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    width: '94%',
    maxWidth: 360,
  },
  fleetSummaryTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 6,
    textAlign: 'center',
  },
  fleetShipList: {
    flexDirection: 'row',
    gap: 6,
  },
  shipStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  shipStatusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  shipSunkStrike: {
    textDecorationLine: 'line-through',
  },
});






