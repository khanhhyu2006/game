import { useMatchRoom } from '../../utils/useMatchRoom';
import { MatchDepartureDialog } from '../../components/common/MatchDepartureDialog';
import { useRematch } from '../../utils/useRematch';
import { RematchButton, RematchDialog } from '../../components/common/RematchDialog';
import { PostMatchChoiceHint } from '../../components/common/PostMatchChoiceHint';
/**
 * @file index.tsx (rps)
 * @summary Màn hình thi đấu Kéo Búa Bao (Oẳn Tù Tì Plus)
 * @description Bao gồm tiền sảnh cấu hình GameSetupLobbyView, chế độ Kinh điển Bo3/Bo5/Bo10, minigame phản xạ Đập búa - Úp chảo 0.5s, chế độ Sinh tồn chuỗi thắng và thi đấu trực tuyến 2 thiết bị.
 */

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { ChatButton } from '../../components/common/ChatButton';
import { FolkChatboxModal } from '../../components/common/FolkChatboxModal';
import { Header } from '../../components/common/Header';
import { RPSArenaView } from '../../components/rps/RPSArenaView';
import { GameSetupLobbyView } from '../../components/common/GameSetupLobbyView';
import { AIDifficulty, Player } from '../../types/game';
import { ReactionAction, RPSMode, RPSMove, RPSState } from '../../types/rps';
import {
  createInitialRPSState,
  processReactionAction,
  resolveReactionTimeout,
  resolveRPSRound,
  selectRPSMove,
} from '../../engine/rps/RPSEngine';
import { getBestRPSMove } from '../../engine/rps/RPSAI';
import { hapticMedium, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { calculateEloChange } from '../../services/multiplayerService';
import { addMatchRecord, loadPlayerElo, savePlayerElo } from '../../services/storageService';
import {
  subscribeToRoom,
  publishRealtimeMessage,
  getLocalDeviceId,
} from '../../services/realtimeNetworkService';

/**
 * @component RPSGameScreen
 * @summary Màn hình chính ván Kéo Búa Bao
 * @returns {JSX.Element}
 */
export default function RPSGameScreen() {
  const { theme } = useTheme();

  const params = useLocalSearchParams<{
    mode?: string;
    pin?: string;
    matchKey?: string;
    role?: string;
    p1Name?: string;
    p2Name?: string;
  }>();

  const matchKey = params.matchKey || params.pin;
  const isOnlineMode = params.mode === 'pvp_online' && !!params.pin;
  const isRoomMode = isOnlineMode || params.mode === 'pvp_local' || !!params.pin;
  const myRole = (params.role === 'guest' ? 'guest' : 'host') as 'host' | 'guest';
  const room = useMatchRoom(isOnlineMode ? matchKey : undefined,
    (myRole === 'guest' ? params.p2Name : params.p1Name) || (myRole === 'guest' ? 'Khách mời' : 'Chủ phòng'),
    myRole === 'guest');

  const rematch = useRematch('rps', isOnlineMode ? matchKey : undefined, params);
  const myPlayerId = myRole === 'host' ? 'player_0' : 'player_1';

  const [mode, setMode] = useState<RPSMode>('classic');
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');
  const [targetScore, setTargetScore] = useState<number>(3);
  const [showLobby, setShowLobby] = useState<boolean>(!isRoomMode);

  const [gameState, setGameState] = useState<RPSState>(() =>
    initGame(mode, aiDifficulty, targetScore, isOnlineMode, params.p1Name, params.p2Name)
  );

  const latestOnlineState = useRef(gameState);

  const [userElo, setUserElo] = useState<number>(1200);
  const [eloDelta, setEloDelta] = useState<number | null>(null);
  const [showChatModal, setShowChatModal] = useState(false);
  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);
  const [remoteMoveChosen, setRemoteMoveChosen] = useState<boolean>(false);

  useEffect(() => {
    loadPlayerElo('rps').then(setUserElo);
  }, []);

  /**
   * @function initGame
   * @summary Khởi tạo người chơi và hiệp đấu ban đầu
   */
  function initGame(
    m: RPSMode,
    diff: AIDifficulty,
    target: number,
    online: boolean = false,
    p1Name?: string,
    p2Name?: string
  ): RPSState {
    const p1: Player = {
      id: 'player_0',
      name: p1Name || (online ? 'Chủ Phòng' : 'Bạn'),
      isAI: false,
      color: '#3B82F6',
      symbol: '✋',
      score: 0,
      elo: 1200,
      angle: 0,
    };
    const p2: Player = {
      id: 'player_1',
      name: p2Name || (online ? 'Khách Mời' : `AI (${diff})`),
      isAI: !online,
      aiDifficulty: online ? undefined : diff,
      color: '#EF4444',
      symbol: online ? '⚔️' : '🤖',
      score: 0,
      elo: 1300,
      angle: 180,
    };

    return createInitialRPSState([p1, p2], m, target);
  }

  // Kết thúc trận đấu và tính Elo
  const handleGameOver = async (finalState: RPSState) => {
    hapticSuccess();
    playSfx('bell');

    if (!isOnlineMode) {
      const isUserWinner = finalState.champion?.id === 'player_0';
      const delta = calculateEloChange(userElo, 1300, isUserWinner ? 'win' : 'lose');
      const newElo = Math.max(100, userElo + delta);

      setUserElo(newElo);
      setEloDelta(delta);
      await savePlayerElo('rps', newElo);
      await addMatchRecord({
        id: `match_${Date.now()}`,
        gameType: 'rps',
        date: new Date().toLocaleDateString('vi-VN'),
        result: isUserWinner ? 'win' : 'lose',
        playerScore: finalState.scores['player_0'] || 0,
        opponentName: `Bot ${aiDifficulty}`,
        eloChange: delta,
      });
    }

    setShowGameOverModal(true);
  };

  /**
   * @function handleRestartGame
   * @summary Bắt đầu lại trận đấu mới
   */
  const handleRestartGame = () => {
    if (isOnlineMode) {
      rematch.request();
      return;
    }
    hapticMedium();
    playSfx('click');
    setShowGameOverModal(false);
    setEloDelta(null);
    setRemoteMoveChosen(false);
    const next = initGame(mode, aiDifficulty, targetScore, isOnlineMode, params.p1Name, params.p2Name);
    latestOnlineState.current = next;
    setGameState(next);

  };

  function applyNetworkMove(playerId: string, move: RPSMove, round: number) {
    const state = latestOnlineState.current;
    if (state.currentRound !== round || state.selectedMoves[playerId] || state.champion) return false;
    const next = resolveRPSRound(selectRPSMove(state, playerId, move));
    latestOnlineState.current = next;
    setGameState(next);
    const opponentId = myRole === 'host' ? 'player_1' : 'player_0';
    setRemoteMoveChosen(!!next.selectedMoves[opponentId]);
    if (next.champion) void handleGameOver(next);
    return true;
  }

  useEffect(() => {
    if (!isOnlineMode || !matchKey) return;
    return subscribeToRoom(matchKey, (msg) => {
      if (msg.senderId === getLocalDeviceId() || room.receive(msg)) return;
      if (msg.type === 'GAME_MOVE' && msg.data?.action === 'rps_move') {
        const { move, round } = msg.data;
        if (move === 'rock' || move === 'paper' || move === 'scissors') {
          applyNetworkMove(myRole === 'host' ? 'player_1' : 'player_0', move, round);
        }
      } else if (msg.type === 'GAME_REMATCH') {
        rematch.receive(msg);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnlineMode, matchKey, myRole]);
  /**
   * @function handleSelectMove
   * @summary Xử lý khi người chơi ra đòn (Kéo, Búa hoặc Bao)
   */
  const handleSelectMove = (move: RPSMove) => {
    if (isOnlineMode && matchKey) {
      const round = latestOnlineState.current.currentRound;
      if (applyNetworkMove(myPlayerId, move, round)) {
        void publishRealtimeMessage(matchKey, {
          type: 'GAME_MOVE', senderName: (myRole === 'host' ? params.p1Name : params.p2Name) || 'Kỳ thủ',
          data: { action: 'rps_move', move, round },
        });
      }
      return;
    }
    // Chế độ chơi với Bot
    let nextState = selectRPSMove(gameState, 'player_0', move);

    // Bot AI tính toán đòn khắc chế dựa theo lịch sử
    const botMove = getBestRPSMove(nextState.roundHistory, 'player_0', aiDifficulty);
    nextState = selectRPSMove(nextState, 'player_1', botMove);

    // Phân định hiệp đấu
    nextState = resolveRPSRound(nextState);
    setGameState(nextState);

    // Nếu có nhà vô địch -> kết thúc
    if (nextState.champion) {
      handleGameOver(nextState);
    }
  };

  const activeReaction = gameState.reactionPhase;
  const reactionDeadline = activeReaction?.resolved === false ? activeReaction.deadlineTimestamp : undefined;
  const bot = gameState.players[1];
  const botWinsReaction = activeReaction?.winnerId === bot.id;

  useEffect(() => {
    if (reactionDeadline === undefined || showLobby) return;
    const timeLeft = Math.max(0, reactionDeadline - Date.now());
    const timeout = setTimeout(() => setGameState((prev) => resolveReactionTimeout(prev)), timeLeft + 1);
    const botDelay = botWinsReaction ? 280 : 390;
    const botTimer = bot.isAI && timeLeft > botDelay && (botWinsReaction || Math.random() < 0.45)
      ? setTimeout(() => {
        setGameState((prev) => processReactionAction(prev, bot.id, botWinsReaction ? 'hammer' : 'shield'));
      }, botDelay)
      : undefined;
    return () => {
      clearTimeout(timeout);
      clearTimeout(botTimer);
    };
  }, [bot.id, bot.isAI, botWinsReaction, reactionDeadline, showLobby]);

  useEffect(() => {
    if (gameState.mode !== 'hammer_pan' || !gameState.champion) return;
    const timer = setTimeout(() => void handleGameOver(gameState), 0);
    return () => clearTimeout(timer);
    // handleGameOver reads the result for this completed round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);

  const handleReactionPress = (action: ReactionAction) => {
    setGameState((prev) => processReactionAction(prev, myPlayerId, action));
  };
  // 1. TIỀN SẢNH CẤU HÌNH TRÒ CHƠI
  if (showLobby) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <GameSetupLobbyView
          gameType="rps"
          title="KÉO BÚA BAO (OẲN TÙ TÌ)"
          subtitle="Đấu Trí Tâm Lý • Phản Xạ Đập Búa Úp Chảo"
          themeColor="#EC4899"
          iconName="hand-left"
          selectedMode="pve"
          supportedModes={['pve']}
          onSelectMode={() => setMode('classic')}
          selectedDifficulty={aiDifficulty}
          onSelectDifficulty={setAiDifficulty}
          userElo={userElo}
          difficultyDescriptions={{
            beginner: 'Bot ra đòn ngẫu nhiên hoàn toàn (33.3% mỗi đòn), không phán đoán thói quen.',
            intermediate: 'Bot quan sát đòn gần nhất, phán đoán bạn sẽ đổi đòn sau khi thua hoặc giữ nguyên khi thắng.',
            expert: 'Mô hình N-Gram: Theo dõi chuỗi 3 nước đi gần nhất để bẫy đòn đối phương cực nhạy.',
            nightmare: 'Xích Markov Đỉnh Cao: Tính ma trận chuyển dịch xác suất tâm lý, bắt bài gần như tuyệt đối!',
            adaptive: 'AI Thích Ứng: Học phản xạ tâm lý theo thời gian thực và biến đổi chiến thuật linh hoạt.',
          }}
          rulesSummary={{
            objective: 'Đạt đủ số trận thắng quy định (Bo3, Bo5 hoặc Bo10) trước đối thủ để đoạt Cúp Vô Địch.',
            keyRules: [
              'Quy tắc tương khắc vĩnh cửu: Kéo cắt Bao, Bao bọc Búa, Búa đập Kéo.',
              'Chế độ Đập Búa - Úp Chảo: Sau khi phân định thắng thua, người thắng có 0.5s để ĐẬP BÚA, người thua phải bấm ÚP CHẢO để chống đỡ!',
              'Chế độ Sinh Tồn: Đấu liên tục để lập kỷ lục chuỗi thắng cao nhất mà không để thua trận nào.',
            ],
            proTip: 'Người mới chơi thường có xu hướng không ra lại đòn vừa bị thua. Hãy nắm bắt thói quen này để đón đầu!',
          }}
          onStartGame={() => {
            const next = initGame(mode, aiDifficulty, targetScore, isOnlineMode, params.p1Name, params.p2Name);
            latestOnlineState.current = next;
            setGameState(next);
            setShowLobby(false);
          }}
          onBackToHome={() => safeGoBack('/')}
        />
      </SafeAreaView>
    );
  }

  const p0 = gameState.players[0];
  const p1 = gameState.players[1];
  const myMoveDone = !!gameState.selectedMoves[myPlayerId];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        gameType="rps"
        title="KÉO BÚA BAO (PLUS)"
        subtitle={
          isOnlineMode
            ? `Phòng #${params.pin} • ${myRole === 'host' ? 'Bạn: Chủ Phòng 👑' : 'Bạn: Khách Mời ⚔️'}`
            : `${
                mode === 'classic'
                  ? `Bo${targetScore}`
                  : mode === 'hammer_pan'
                  ? 'Đập Búa - Úp Chảo 0.5s'
                  : `Sinh Tồn (Chuỗi: ${gameState.currentStreak})`
              } • AI Markov Chain`
        }
        showBack={true}
        onBack={isOnlineMode ? room.leave : isRoomMode ? () => safeGoBack('/multiplayer') : () => setShowLobby(true)}
        rightElement={isOnlineMode && (
          <ChatButton onPress={() => { room.setChatOpen(true); setShowChatModal(true); }} isChatOpen={showChatModal} roomUnread={room.unread} />
        )}
      />
      {isOnlineMode && <RematchButton rematch={rematch} />}

      {/* Banner trạng thái đấu trực tuyến 2 thiết bị */}
      {isOnlineMode && (
        <View
          style={{
            paddingVertical: 7,
            paddingHorizontal: 14,
            marginHorizontal: 16,
            marginTop: 8,
            borderRadius: 10,
            backgroundColor: myMoveDone ? 'rgba(59, 130, 246, 0.15)' : 'rgba(236, 72, 153, 0.15)',
            borderWidth: 1.5,
            borderColor: myMoveDone ? '#3B82F6' : '#EC4899',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Ionicons
            name={myMoveDone ? 'checkmark-circle' : 'hand-left-outline'}
            size={18}
            color={myMoveDone ? '#3B82F6' : '#EC4899'}
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '900',
              color: myMoveDone ? '#3B82F6' : '#EC4899',
            }}
          >
            {myMoveDone
              ? '✅ BẠN ĐÃ RA ĐÒN • ĐANG ĐỢI ĐỐI THỦ CHỌN...'
              : remoteMoveChosen
              ? '⚡ ĐỐI THỦ ĐÃ RA ĐÒN! ĐẾN LƯỢT BẠN CHỌN ĐÒN...'
              : '👉 HÃY CHỌN ĐÒN: KÉO, BÚA HOẶC BAO!'}
          </Text>
        </View>
      )}

      {/* Thanh điều khiển cấu hình */}
      {!isOnlineMode && (
        <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
            {/* Nút Xem Luật / Đổi Chế Độ */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#EC4899', backgroundColor: 'rgba(236, 72, 153, 0.1)' }]}
              onPress={() => setShowLobby(true)}
            >
              <Ionicons name="book-outline" size={16} color="#EC4899" />
              <Text style={[styles.actionBtnText, { color: '#EC4899', fontWeight: 'bold' }]}>Luật & Cài đặt</Text>
            </TouchableOpacity>

            {/* Chế độ */}
            <View style={styles.segmentedGroup}>
              <TouchableOpacity
                style={[styles.segBtn, mode === 'classic' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('classic');
                  setGameState(initGame('classic', aiDifficulty, targetScore, isOnlineMode, params.p1Name, params.p2Name));
                }}
              >
                <Text style={[styles.segText, mode === 'classic' && styles.segTextActive]}>Kinh Điển</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, mode === 'hammer_pan' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('hammer_pan');
                  setGameState(initGame('hammer_pan', aiDifficulty, targetScore, isOnlineMode, params.p1Name, params.p2Name));
                }}
              >
                <Text style={[styles.segText, mode === 'hammer_pan' && styles.segTextActive]}>Đập Búa</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, mode === 'survival' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('survival');
                  setGameState(initGame('survival', aiDifficulty, targetScore, isOnlineMode, params.p1Name, params.p2Name));
                }}
              >
                <Text style={[styles.segText, mode === 'survival' && styles.segTextActive]}>Sinh Tồn</Text>
              </TouchableOpacity>
            </View>

            {/* Bo3, Bo5, Bo10 nếu là chế độ kinh điển */}
            {mode === 'classic' && (
              <TouchableOpacity
                style={[styles.actionBtn, { borderColor: theme.colors.border }]}
                onPress={() => {
                  const nextTarget = targetScore === 3 ? 5 : targetScore === 5 ? 10 : 3;
                  setTargetScore(nextTarget);
                  setGameState(initGame(mode, aiDifficulty, nextTarget, isOnlineMode, params.p1Name, params.p2Name));
                }}
              >
                <Ionicons name="trophy-outline" size={16} color={theme.colors.text} />
                <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>{targetScore} thắng</Text>
              </TouchableOpacity>
            )}

            {/* Ván mới */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => handleRestartGame()}
            >
              <Ionicons name="refresh" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Tái Đấu Trận Khác</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      )}

      {/* Tỷ số hiện tại */}
      <View style={styles.scoreRow}>
        <View style={styles.scoreBox}>
          <Text style={[styles.scoreBoxLabel, { color: p0.color }]}>{p0.name}</Text>
          <Text style={[styles.scoreBoxNum, { color: theme.colors.text }]}>
            {gameState.scores[p0.id]}
          </Text>
        </View>

        <View style={styles.roundInfoCenter}>
          <Text style={[styles.roundLabel, { color: theme.colors.textSecondary }]}>
            HIỆP {gameState.currentRound}
          </Text>
          {mode === 'survival' ? (
            <Text style={[styles.streakText, { color: '#F59E0B' }]}>
              Chuỗi thắng: {gameState.currentStreak} (Kỷ lục: {gameState.bestStreak})
            </Text>
          ) : (
            <Text style={[styles.boTargetText, { color: theme.colors.primary }]}>
              Cần {gameState.targetScore} ván thắng
            </Text>
          )}
        </View>

        <View style={styles.scoreBox}>
          <Text style={[styles.scoreBoxLabel, { color: p1.color }]}>{p1.name}</Text>
          <Text style={[styles.scoreBoxNum, { color: theme.colors.text }]}>
            {gameState.scores[p1.id]}
          </Text>
        </View>
      </View>

      {/* Đấu trường tương tác */}
      <View style={styles.arenaContainer}>
        <RPSArenaView
          state={gameState}
          onSelectMove={handleSelectMove}
          viewerId={isOnlineMode ? myPlayerId : undefined}
          onReactionPress={handleReactionPress}
        />
      </View>

      {/* Modal vô địch */}
      <Modal visible={showGameOverModal && !rematch.visible && !room.peerLeft} transparent animationType="fade"
        onRequestClose={() => setShowGameOverModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <Ionicons name="trophy" size={54} color="#F59E0B" />
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              {mode === 'survival' ? 'KẾT THÚC CHUỖI SINH TỒN' : gameState.champion?.id === myPlayerId ? 'BẠN ĐÃ ĐOẠT CÚP VÔ ĐỊCH!' : 'ĐỐI THỦ ĐÃ ĐOẠT CÚP!'}
            </Text>
            <Text style={[styles.modalDesc, { color: theme.colors.textSecondary }]}>
              {mode === 'survival'
                ? `Chuỗi thắng dài nhất: ${gameState.bestStreak}.`
                : `${gameState.champion?.name} đã đủ số hiệp thắng.`}
            </Text>

            {isOnlineMode && <PostMatchChoiceHint />}
            {eloDelta !== null && (
              <View style={styles.eloDeltaBadge}>
                <Text style={styles.eloDeltaText}>
                  Elo: {userElo} ({eloDelta >= 0 ? `+${eloDelta}` : eloDelta})
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.modalPrimaryBtn, { backgroundColor: theme.colors.primary }]}
              onPress={() => handleRestartGame()}
            >
              <Text style={styles.modalBtnText}>{isOnlineMode ? 'Mời chơi tiếp' : 'Tái Đấu Trận Khác'}</Text>
            </TouchableOpacity>
            {isOnlineMode && (
              <TouchableOpacity accessibilityRole="button"
                style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44 }}
                onPress={room.leave}>
                <Text style={{ color: theme.colors.text }}>Thoát trận</Text>
              </TouchableOpacity>
            )}
            {!isOnlineMode && (
              <TouchableOpacity
                accessibilityRole="button"
                style={{
                  borderColor: theme.colors.border,
                  borderWidth: 1,
                  borderRadius: 12,
                  minHeight: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 8,
                }}
                onPress={() => {
                  setShowGameOverModal(false);
                  setShowLobby(true);
                }}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Thoát về sảnh</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
      {isOnlineMode && !room.peerLeft && <RematchDialog rematch={rematch} />}
      {isOnlineMode && (
        <FolkChatboxModal
          visible={showChatModal && !room.peerLeft}
          online={room}
          onClose={() => { room.setChatOpen(false); setShowChatModal(false); }}
          myPlayerId={room.userId}
          myPlayerName={room.myName}
          myPlayerColor={theme.colors.primary}
        />
      )}
      {isOnlineMode && <MatchDepartureDialog visible={room.peerLeft} onLeave={room.leave} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  controlBar: {
    borderBottomWidth: 1,
    paddingVertical: 6,
  },
  configScroll: {
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segmentedGroup: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 10,
    padding: 2,
  },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  segText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  segTextActive: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  scoreBox: {
    alignItems: 'center',
  },
  scoreBoxLabel: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  scoreBoxNum: {
    fontSize: 28,
    fontWeight: '900',
    marginTop: 2,
  },
  roundInfoCenter: {
    alignItems: 'center',
  },
  roundLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  streakText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2,
  },
  boTargetText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2,
  },
  arenaContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 12,
    textAlign: 'center',
  },
  modalDesc: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  eloDeltaBadge: {
    marginTop: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  eloDeltaText: {
    color: '#D97706',
    fontSize: 13,
    fontWeight: 'bold',
  },
  modalPrimaryBtn: {
    marginTop: 20,
    width: '100%',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  modalBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
});

















