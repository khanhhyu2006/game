/**
 * @file RPSArenaView.tsx
 * @summary Đấu trường Kéo Búa Bao (Oẳn Tù Tì Plus) tương tác cao
 * @description Hiển thị 3 cử chỉ tay lớn, bộ đếm ngược 3-2-1 và minigame phản xạ Đập búa - Úp chảo 0.5s kịch tính.
 */

import { GameMotion } from '../common/GameMotion';
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ReactionAction, RPSMove, RPSState } from '../../types/rps';
import { useTheme } from '../../theme/ThemeContext';
import { hapticHeavy, hapticLight } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

/** Thuộc tính cho đấu trường Kéo Búa Bao */
export interface RPSArenaViewProps {
  state: RPSState;
  onSelectMove: (move: RPSMove) => void;
  onReactionPress?: (action: ReactionAction) => void;
  disabled?: boolean;
  viewerId?: string;
}

/**
 * @component RPSArenaView
 * @summary Đấu trường ra đòn Oẳn Tù Tì
 * @param {RPSArenaViewProps} props - Trạng thái ván đấu và hàm kích hoạt nước đi
 * @returns {JSX.Element}
 */
export const RPSArenaView: React.FC<RPSArenaViewProps> = ({
  state,
  onSelectMove,
  onReactionPress,
  disabled,
  viewerId,
}) => {
  const { theme } = useTheme();
  const [reactionTimerRemaining, setReactionTimerRemaining] = useState<number>(500);

  // Hiệu ứng đếm ngược thời gian cho minigame Đập búa - Úp chảo
  useEffect(() => {
    if (state.reactionPhase && !state.reactionPhase.resolved) {
      const interval = setInterval(() => {
        const left = Math.max(0, state.reactionPhase!.deadlineTimestamp - Date.now());
        setReactionTimerRemaining(left);
        if (left <= 0) {
          clearInterval(interval);
        }
      }, 30);
      return () => clearInterval(interval);
    }
  }, [state.reactionPhase]);

  const [p1, p2] = viewerId === state.players[1]?.id ? [...state.players].reverse() : state.players;

  const p1Move = state.selectedMoves[p1?.id];
  const p2Move = viewerId ? null : state.selectedMoves[p2?.id];

  const lastRound = state.roundHistory[0];
  const isHammerPan = state.mode === 'hammer_pan';
  const reactionWinnerId = state.reactionPhase?.winnerId;
  const reactionViewerId = viewerId ?? state.players[0]?.id;
  const viewerWonReaction = reactionWinnerId === reactionViewerId;
  const isReactionRoundResolved = isHammerPan && !!lastRound?.reactionResult;
  const reactionIcon = viewerWonReaction ? 'hammer' : 'shield-checkmark';
  const reactionLabel = viewerWonReaction ? 'BÚA' : 'CHẢO';
  const reactionColor = viewerWonReaction ? '#EF4444' : '#3B82F6';

  /**
   * @function getMoveIcon
   * @summary Lấy icon và nhãn tiếng Việt tương ứng với cử chỉ tay
   */
  const getMoveDetails = (move: RPSMove | null) => {
    switch (move) {
      case 'rock':
        return { name: 'BÚA', icon: 'hand-left', color: '#EF4444' };
      case 'paper':
        return { name: 'BAO', icon: 'hand-right', color: '#3B82F6' };
      case 'scissors':
        return { name: 'KÉO', icon: 'cut', color: '#10B981' };
      default:
        return { name: 'ĐANG CHỌN...', icon: 'help', color: '#9CA3AF' };
    }
  };

  /**
   * @function handleMove
   * @summary Khi người chơi chọn 1 trong 3 đòn
   */
  const handleMove = (move: RPSMove) => {
    if (disabled || p1Move) return;
    hapticLight();
    playSfx('click');
    onSelectMove(move);
  };

  return (
    <View style={styles.container}>
      {/* VÙNG 1: GIAI ĐOẠN ĐẬP BÚA - ÚP CHẢO (NẾU ĐANG KÍCH HOẠT) */}
      {isReactionRoundResolved ? (
        <GameMotion variant="reveal" eventKey={`reaction-${lastRound?.roundNumber}`} style={[
          styles.reactionResultCard,
          { backgroundColor: `${reactionColor}16`, borderColor: reactionColor },
        ]}>
          <Ionicons name={reactionIcon} size={78} color={reactionColor} />
          <Text style={[styles.reactionResultLabel, { color: reactionColor }]}>{reactionLabel}</Text>
          <Text style={[styles.reactionResultCaption, { color: theme.colors.textSecondary }]}>
            {viewerWonReaction ? 'BẠN THẮNG' : 'BẠN THUA'}
          </Text>
        </GameMotion>
      ) : state.reactionPhase && !state.reactionPhase.resolved ? (
        <View
          style={[
            styles.reactionContainer,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.primary,
            },
          ]}
        >
          <View style={styles.reactionHeader}>
            <Ionicons name="flash" size={24} color="#F59E0B" />
            <Text style={[styles.reactionTitle, { color: theme.colors.text }]}>
              PHẢN XẠ 0.5 GIÂY!
            </Text>
          </View>

          <Text style={[styles.reactionSub, { color: theme.colors.textSecondary }]}>
            {state.reactionPhase.message}
          </Text>

          {/* Thanh thời gian phản xạ tụt dần */}
          <View style={styles.timerTrack}>
            <View
              style={[
                styles.timerFill,
                {
                  width: `${Math.max(0, (reactionTimerRemaining / 500) * 100)}%`,
                  backgroundColor: reactionTimerRemaining < 200 ? '#EF4444' : '#10B981',
                },
              ]}
            />
          </View>

          <View style={styles.reactionActionRow}>
            {/* Nút Đập Búa cho bên thắng */}
            <TouchableOpacity
              style={[styles.bigActionBtn, { backgroundColor: '#EF4444' }]}
              onPress={() => {
                hapticHeavy();
                playSfx('hammer');
                onReactionPress?.('hammer');
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="hammer" size={32} color="#FFF" />
              <Text style={styles.actionBtnText}>ĐẬP BÚA</Text>
            </TouchableOpacity>

            {/* Nút Úp Chảo / Khiên cho bên thua */}
            <TouchableOpacity
              style={[styles.bigActionBtn, { backgroundColor: '#3B82F6' }]}
              onPress={() => {
                hapticHeavy();
                playSfx('shield');
                onReactionPress?.('shield');
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="shield-checkmark" size={32} color="#FFF" />
              <Text style={styles.actionBtnText}>ÚP CHẢO / ĐỠ</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* VÙNG 2: ĐẤU TRƯỜNG RA ĐÒN TIÊU CHUẨN */
        <View style={styles.standardArena}>
          {/* Kết quả hiệp vừa qua */}
          {lastRound && !isHammerPan && (
            <GameMotion variant="reveal" eventKey={lastRound.roundNumber}
              style={[
                styles.lastRoundBanner,
                {
                  backgroundColor: lastRound.isDraw
                    ? 'rgba(156, 163, 175, 0.15)'
                    : 'rgba(16, 185, 129, 0.15)',
                  borderColor: lastRound.isDraw ? '#9CA3AF' : '#10B981',
                },
              ]}
            >
              <View style={styles.revealedMoves}>
                {[p1, p2].map((player) => {
                  const move = getMoveDetails(lastRound.moves[player.id]);
                  return (
                    <View key={player.id} style={[styles.revealedMove, { backgroundColor: theme.colors.surface }]}>
                      <Ionicons name={move.icon as keyof typeof Ionicons.glyphMap} size={21} color={move.color} />
                      <Text style={{ color: theme.colors.text, fontSize: 11, fontWeight: '700' }}>{move.name}</Text>
                    </View>
                  );
                })}
              </View>
              <Text
                style={[
                  styles.lastRoundText,
                  { color: lastRound.isDraw ? '#6B7280' : '#059669' },
                ]}
              >
                {lastRound.isDraw
                  ? 'Hiệp trước: HÒA CỜ!'
                  : `Hiệp trước: ${
                      lastRound.winnerId === p1?.id ? p1?.name : p2?.name
                    } CHIẾN THẮNG!`}
              </Text>
            </GameMotion>
          )}

          {/* Hai tay đối đầu nhau */}
          <View style={styles.versusRow}>
            {/* Người chơi 1 */}
            <View
              style={[
                styles.fighterCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={[styles.fighterName, { color: theme.colors.text }]}>
                {p1?.name || 'Bạn'}
              </Text>
              <View
                style={[
                  styles.moveIconBox,
                  { backgroundColor: getMoveDetails(p1Move).color },
                ]}
              >
                <Ionicons
                  name={getMoveDetails(p1Move).icon as any}
                  size={36}
                  color="#FFF"
                />
              </View>
              <Text
                style={[
                  styles.moveLabel,
                  { color: getMoveDetails(p1Move).color },
                ]}
              >
                {getMoveDetails(p1Move).name}
              </Text>
            </View>

            <View style={styles.vsBadge}>
              <Text style={styles.vsText}>VS</Text>
            </View>

            {/* Người chơi 2 / Bot */}
            <View
              style={[
                styles.fighterCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={[styles.fighterName, { color: theme.colors.text }]}>
                {p2?.name || 'Đối thủ'}
              </Text>
              <View
                style={[
                  styles.moveIconBox,
                  { backgroundColor: getMoveDetails(p2Move).color },
                ]}
              >
                <Ionicons
                  name={getMoveDetails(p2Move).icon as any}
                  size={36}
                  color="#FFF"
                />
              </View>
              <Text
                style={[
                  styles.moveLabel,
                  { color: getMoveDetails(p2Move).color },
                ]}
              >
                {getMoveDetails(p2Move).name}
              </Text>
            </View>
          </View>

          {/* 3 Nút ra đòn: KÉO - BÚA - BAO */}
          <View style={styles.moveButtonsContainer}>
            <Text style={[styles.choosePrompt, { color: theme.colors.textSecondary }]}>
              Chọn đòn ra tay của bạn:
            </Text>

            <View style={styles.btnRow}>
              {/* Kéo */}
              <TouchableOpacity
                style={[styles.moveBtn, { borderColor: '#10B981', backgroundColor: theme.colors.surface }]}
                accessibilityLabel="Kéo"
                onPress={() => handleMove('scissors')}
                activeOpacity={0.8}
                disabled={disabled || !!p1Move}
              >
                <Ionicons name="cut" size={28} color="#10B981" />
                <Text style={[styles.btnText, { color: '#10B981' }]}>KÉO</Text>
              </TouchableOpacity>

              {/* Búa */}
              <TouchableOpacity
                style={[styles.moveBtn, { borderColor: '#EF4444', backgroundColor: theme.colors.surface }]}
                accessibilityLabel="Búa"
                onPress={() => handleMove('rock')}
                activeOpacity={0.8}
                disabled={disabled || !!p1Move}
              >
                <Ionicons name="hand-left" size={28} color="#EF4444" />
                <Text style={[styles.btnText, { color: '#EF4444' }]}>BÚA</Text>
              </TouchableOpacity>

              {/* Bao */}
              <TouchableOpacity
                style={[styles.moveBtn, { borderColor: '#3B82F6', backgroundColor: theme.colors.surface }]}
                accessibilityLabel="Bao"
                onPress={() => handleMove('paper')}
                activeOpacity={0.8}
                disabled={disabled || !!p1Move}
              >
                <Ionicons name="hand-right" size={28} color="#3B82F6" />
                <Text style={[styles.btnText, { color: '#3B82F6' }]}>BAO</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 10,
  },
  reactionContainer: {
    width: '92%',
    maxWidth: 380,
    padding: 18,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  reactionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  reactionTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  reactionSub: {
    fontSize: 13,
    marginBottom: 12,
    textAlign: 'center',
  },
  timerTrack: {
    width: '100%',
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 16,
  },
  timerFill: {
    height: '100%',
    borderRadius: 4,
  },
  reactionActionRow: {
    flexDirection: 'row',
    gap: 14,
    width: '100%',
    justifyContent: 'center',
  },
  bigActionBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    gap: 6,
    elevation: 4,
  },
  actionBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  standardArena: {
    width: '100%',
    alignItems: 'center',
  },
  reactionResultCard: {
    width: '72%',
    maxWidth: 300,
    minHeight: 210,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
    borderRadius: 24,
    borderWidth: 2,
    gap: 8,
    elevation: 6,
  },
  reactionResultLabel: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 2,
  },
  reactionResultCaption: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1,
  },
  revealedMoves: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  revealedMove: { alignItems: 'center', flexDirection: 'row', gap: 4, borderRadius: 8, padding: 5 },
  lastRoundBanner: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  lastRoundText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  versusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 20,
    width: '100%',
  },
  fighterCard: {
    width: 120,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    elevation: 2,
  },
  fighterName: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  moveIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  moveLabel: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  vsBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '900',
  },
  moveButtonsContainer: {
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 20,
  },
  choosePrompt: {
    fontSize: 13,
    marginBottom: 10,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    justifyContent: 'center',
  },
  moveBtn: {
    flex: 1,
    maxWidth: 100,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    gap: 6,
    elevation: 2,
  },
  btnText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
});



