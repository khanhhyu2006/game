/**
 * @file SplitScreenContainer.tsx
 * @summary Khung hiển thị đa góc nhìn (Split-Screen & Quadrant) cho 2 đến 4 người cùng chơi trên 1 thiết bị
 * @description Hỗ trợ xoay góc giao diện 180 độ đối diện (cho 2 người) hoặc 4 góc 0, 90, 180, 270 độ (cho 4 người ngồi quanh bàn).
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Player, ScreenAngle } from '../../types/game';
import { useTheme } from '../../theme/ThemeContext';

/** Thuộc tính cho bảng thông tin người chơi ở góc xoay */
export interface PlayerPodProps {
  player: Player;
  isActive: boolean;
  angle: ScreenAngle;
}

/**
 * @component PlayerPod
 * @summary Cụm bảng tên, điểm số và biểu tượng người chơi được xoay góc tương ứng theo vị trí ngồi
 * @param {PlayerPodProps} props - Thông tin người chơi và góc xoay
 * @returns {JSX.Element}
 */
export const PlayerPod: React.FC<PlayerPodProps> = ({ player, isActive, angle }) => {
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.podContainer,
        {
          backgroundColor: isActive ? theme.colors.cellActive : theme.colors.surface,
          borderColor: isActive ? player.color : theme.colors.border,
          borderWidth: isActive ? 2 : 1,
          transform: [{ rotate: `${angle}deg` }],
        },
      ]}
    >
      <View style={styles.podHeader}>
        <View style={[styles.avatarCircle, { backgroundColor: player.color }]}>
          <Text style={styles.symbolText}>{player.symbol}</Text>
        </View>
        <View style={styles.podInfo}>
          <Text
            style={[
              styles.playerName,
              { color: theme.colors.text, fontWeight: isActive ? 'bold' : '600' },
            ]}
            numberOfLines={1}
          >
            {player.name}
          </Text>
          <Text style={[styles.playerScore, { color: theme.colors.textSecondary }]}>
            Điểm: <Text style={{ color: player.color, fontWeight: 'bold' }}>{player.score}</Text>
          </Text>
        </View>
      </View>
    </View>
  );
};

/** Thuộc tính cho khung SplitScreenContainer */
export interface SplitScreenContainerProps {
  players: Player[];
  currentPlayerIndex: number;
  children: React.ReactNode;
}

/**
 * @component SplitScreenContainer
 * @summary Bọc quanh bàn cờ chính để bố trí các cụm điều khiển người chơi xoay theo các hướng ngồi quanh thiết bị
 * @param {SplitScreenContainerProps} props - Thuộc tính cấu hình
 * @returns {JSX.Element}
 */
export const SplitScreenContainer: React.FC<SplitScreenContainerProps> = ({
  players,
  currentPlayerIndex,
  children,
}) => {
  const isTwoPlayers = players.length === 2;

  if (isTwoPlayers) {
    // Chế độ 2 người: Người 2 ở trên (xoay 180 độ đối diện), Người 1 ở dưới (0 độ)
    return (
      <View style={styles.twoPlayerWrapper}>
        <View style={styles.topPodArea}>
          <PlayerPod
            player={players[1]}
            isActive={currentPlayerIndex === 1}
            angle={180}
          />
        </View>

        <View style={styles.centerBoardArea}>{children}</View>

        <View style={styles.bottomPodArea}>
          <PlayerPod
            player={players[0]}
            isActive={currentPlayerIndex === 0}
            angle={0}
          />
        </View>
      </View>
    );
  }

  // Chế độ 3-4 người: 4 góc hoặc 4 cạnh xoay
  return (
    <View style={styles.multiPlayerWrapper}>
      {/* Cạnh trên (180 độ) */}
      {players[2] && (
        <View style={styles.topMultiArea}>
          <PlayerPod
            player={players[2]}
            isActive={currentPlayerIndex === 2}
            angle={180}
          />
        </View>
      )}

      {/* Vùng giữa kèm 2 bên trái/phải */}
      <View style={styles.middleRow}>
        {players[1] && (
          <View style={styles.leftMultiArea}>
            <PlayerPod
              player={players[1]}
              isActive={currentPlayerIndex === 1}
              angle={90}
            />
          </View>
        )}

        <View style={styles.centerMultiBoardArea}>{children}</View>

        {players[3] && (
          <View style={styles.rightMultiArea}>
            <PlayerPod
              player={players[3]}
              isActive={currentPlayerIndex === 3}
              angle={270}
            />
          </View>
        )}
      </View>

      {/* Cạnh dưới (0 độ) */}
      <View style={styles.bottomMultiArea}>
        <PlayerPod
          player={players[0]}
          isActive={currentPlayerIndex === 0}
          angle={0}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  twoPlayerWrapper: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  topPodArea: {
    paddingHorizontal: 16,
    paddingTop: 8,
    alignItems: 'center',
  },
  centerBoardArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomPodArea: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    alignItems: 'center',
  },
  multiPlayerWrapper: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topMultiArea: {
    alignItems: 'center',
    paddingTop: 4,
  },
  middleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftMultiArea: {
    justifyContent: 'center',
    paddingLeft: 4,
  },
  centerMultiBoardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightMultiArea: {
    justifyContent: 'center',
    paddingRight: 4,
  },
  bottomMultiArea: {
    alignItems: 'center',
    paddingBottom: 4,
  },
  podContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    minWidth: 160,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  podHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  podInfo: {
    justifyContent: 'center',
  },
  playerName: {
    fontSize: 14,
  },
  playerScore: {
    fontSize: 12,
    marginTop: 1,
  },
});
