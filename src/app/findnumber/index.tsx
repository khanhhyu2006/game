import { useMatchRoom } from '../../utils/useMatchRoom';
import { MatchDepartureDialog } from '../../components/common/MatchDepartureDialog';
import { useRematch } from '../../utils/useRematch';
import { RematchButton, RematchDialog } from '../../components/common/RematchDialog';
import { PostMatchChoiceHint } from '../../components/common/PostMatchChoiceHint';
/**
 * @file index.tsx (findnumber)
 * @summary Màn hình trò chơi Nhanh Mắt Tìm Số (1 - 100)
 * @description Hỗ trợ dải số 1-50, 1-70, 1-100, chế độ Time Attack tính giờ, đua tay 2-4 người và hình phạt đóng băng 1.5s khi bấm sai.
 */

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { Header } from '../../components/common/Header';
import { FindNumberBoardView } from '../../components/findnumber/FindNumberBoardView';
import { GameSetupLobbyView } from '../../components/common/GameSetupLobbyView';
import { FolkEmoteModal } from '../../components/common/FolkEmoteModal';
import { FolkSpeechBubble } from '../../components/common/FolkSpeechBubble';
import { FolkChatboxModal } from '../../components/common/FolkChatboxModal';
import { ChatButton } from '../../components/common/ChatButton';
import { PenaltyWheelModal } from '../../components/common/PenaltyWheelModal';
import { getRankTier } from '../../services/rankService';
import { AIDifficulty, Player } from '../../types/game';
import {
  FindNumberMode,
  FindNumberRange,
  FindNumberState,
} from '../../types/findnumber';
import {
  createInitialFindNumberState,
  handleCellClick,
  updateElapsedTime,
} from '../../engine/findnumber/FindNumberEngine';
import { getBotReactionDelay, getBotTargetGuess } from '../../engine/findnumber/FindNumberAI';
import { hapticMedium, hapticSuccess, hapticWarning } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { calculateEloChange } from '../../services/multiplayerService';
import { addMatchRecord, loadPlayerElo, savePlayerElo } from '../../services/storageService';
import {
  subscribeToRoom,
  publishRealtimeMessage,
  getLocalDeviceId,
} from '../../services/realtimeNetworkService';

/**
 * @component FindNumberGameScreen
 * @summary Màn hình chính ván đua số Nhanh Mắt Tìm Số
 * @returns {JSX.Element}
 */
export default function FindNumberGameScreen() {
  const { theme } = useTheme();

  const params = useLocalSearchParams<{
    mode?: string;
    pin?: string;
    matchKey?: string;
    role?: string;
    p1Name?: string;
    p2Name?: string;
    range?: string;
  }>();

  const matchKey = params.matchKey || params.pin;
  const isOnlineMode = params.mode === 'pvp_online' && !!params.pin;
  const isRoomMode = isOnlineMode || params.mode === 'pvp_local' || !!params.pin;
  const myRole = (params.role === 'guest' ? 'guest' : 'host') as 'host' | 'guest';
  const room = useMatchRoom(isOnlineMode ? matchKey : undefined,
    (myRole === 'guest' ? params.p2Name : params.p1Name) || (myRole === 'guest' ? 'Khách mời' : 'Chủ phòng'),
    myRole === 'guest');

  const rematch = useRematch('findnumber', isOnlineMode ? matchKey : undefined, params);
  const myPlayerId = myRole === 'host' ? 'player_0' : 'player_1';
  const initialMode: FindNumberMode = isRoomMode ? 'split_2p' : 'time_attack';

  const requestedRange = Number.parseInt(params.range || '', 10);
  const initialRange: FindNumberRange = ([50, 70, 100] as number[]).includes(requestedRange)
    ? requestedRange as FindNumberRange
    : 50;
  const [range, setRange] = useState<FindNumberRange>(initialRange);
  const [mode, setMode] = useState<FindNumberMode>(initialMode);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');

  const [gameState, setGameState] = useState<FindNumberState>(() =>
    initGame(range, initialMode, aiDifficulty, params.p1Name, params.p2Name, isRoomMode, matchKey)
  );

  const latestOnlineState = useRef(gameState);

  const [userElo, setUserElo] = useState<number>(1200);
  const [eloDelta, setEloDelta] = useState<number | null>(null);
  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);
  const [showLobby, setShowLobby] = useState<boolean>(!isRoomMode);
  const [showEmoteModal, setShowEmoteModal] = useState<boolean>(false);
  const [showChatModal, setShowChatModal] = useState<boolean>(false);
  const [showPenaltyWheel, setShowPenaltyWheel] = useState<boolean>(false);
  const [activeEmote, setActiveEmote] = useState<{
    senderName: string;
    emoji: string;
    text: string;
    align: 'left' | 'right';
  } | null>(null);

  useEffect(() => {
    loadPlayerElo('findnumber').then(setUserElo);
  }, []);

  /**
   * @function initGame
   * @summary Khởi tạo danh sách người chơi và ma trận số ngẫu nhiên
   */
  function initGame(
    r: FindNumberRange,
    m: FindNumberMode,
    diff: AIDifficulty,
    p1Name?: string,
    p2Name?: string,
    isRoom: boolean = false,
    seedPin?: string
  ): FindNumberState {
    const isSolo = m === 'time_attack';
    const players: Player[] = [
      {
        id: 'player_0',
        name: p1Name || (isOnlineMode ? 'Chủ Phòng' : 'Người Chơi 1'),
        isAI: false,
        color: '#3B82F6',
        symbol: '1',
        score: 0,
        elo: 1200,
        angle: 0,
      },
    ];

    if (!isSolo) {
      players.push({
        id: 'player_1',
        name: isRoom ? p2Name || (isOnlineMode ? 'Khách Mời' : 'Người Chơi 2') : `Bot (${diff})`,
        isAI: !isRoom,
        aiDifficulty: isRoom ? undefined : diff,
        color: '#EF4444',
        symbol: '2',
        score: 0,
        elo: 1300,
        angle: 180,
      });
    }

    return createInitialFindNumberState(players, r, m, seedPin);
  }

  /**
   * @function handleRestartGame
   * @summary Bắt đầu lại ván tìm số mới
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
    const next = initGame(range, mode, aiDifficulty, params.p1Name, params.p2Name, isRoomMode, matchKey);
    latestOnlineState.current = next;
    setGameState(next);

  };

  /**
   * @function handleNumberPress
   * @summary Xử lý khi người chơi bấm vào ô số
   */
  function applyOnlineClick(playerId: string, clickedVal: number, target: number, now = Date.now()) {
    const state = latestOnlineState.current;
    if (state.currentTargetNumber !== target || state.isGameOver) return false;
    const { newState, isCorrect } = handleCellClick(state, playerId, clickedVal, now);
    if (newState === state) return false;
    latestOnlineState.current = newState;
    setGameState(updateElapsedTime(newState));
    if (playerId === myPlayerId) {
      if (!isCorrect) hapticWarning();
      playSfx(isCorrect ? 'bell' : 'freeze');
    }
    if (newState.isGameOver) void handleGameOver(newState);
    return true;
  }

  function commitOnlineClick(playerId: string, clickedVal: number, target: number) {
    if (!matchKey) return;
    const now = Date.now();
    if (applyOnlineClick(playerId, clickedVal, target, now)) {
      void publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE', senderName: params.p1Name || 'Chủ phòng',
        data: { action: 'confirmed', playerId, clickedVal, target, now },
      });
    }
  }

  const handleNumberPress = (clickedVal: number) => {
    if (isOnlineMode && matchKey) {
      const target = latestOnlineState.current.currentTargetNumber;
      if (myRole === 'host') commitOnlineClick(myPlayerId, clickedVal, target);
      else void publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE', senderName: params.p2Name || 'Khách',
        data: { action: 'request', clickedVal, target },
      });
      return;
    }

    const { newState, isCorrect, isFrozen } = handleCellClick(gameState, 'player_0', clickedVal);
    if (newState !== gameState) setGameState(newState);
    if (isFrozen || !isCorrect) {
      hapticWarning();
      playSfx('freeze');
    } else {
      playSfx('bell');
    }
    if (newState.isGameOver) void handleGameOver(newState);
  };
  /**
   * @function handleGameOver
   * @summary Xử lý khi tìm thấy hết tất cả các số
   */
  const handleGameOver = async (finalState: FindNumberState) => {
    hapticSuccess();
    playSfx('bell');

    if (mode === 'split_2p' && !isRoomMode) {
      const outcome = finalState.winner ? (finalState.winner.id === 'player_0' ? 'win' : 'lose') : 'draw';
      const delta = calculateEloChange(userElo, 1300, outcome);
      const newElo = Math.max(100, userElo + delta);

      setUserElo(newElo);
      setEloDelta(delta);
      await savePlayerElo('findnumber', newElo);
      await addMatchRecord({
        id: `match_${Date.now()}`,
        gameType: 'findnumber',
        date: new Date().toLocaleDateString('vi-VN'),
        result: outcome,
        playerScore: finalState.stats['player_0']?.correctCount || 0,
        opponentName: `Bot ${aiDifficulty}`,
        eloChange: delta,
      });
    }

    setShowGameOverModal(true);
  };

  // Đồng hồ bấm giờ tăng dần thời gian trôi qua
  useEffect(() => {
    if (gameState.isGameOver) return;
    const interval = setInterval(() => {
      setGameState((prev) => updateElapsedTime(prev));
    }, 1000);
    return () => clearInterval(interval);
  }, [gameState.isGameOver]);

  // Đồng bộ qua mạng cho 2 thiết bị
  useEffect(() => {
    if (!isOnlineMode || !matchKey) return;

    const unsub = subscribeToRoom(matchKey, (msg) => {
      if (msg.senderId === getLocalDeviceId() || room.receive(msg)) return;

      if (msg.type === 'GAME_MOVE' && msg.data) {
        const { action, playerId, clickedVal, target, now } = msg.data;
        if (!Number.isInteger(clickedVal) || clickedVal < 1 || clickedVal > range) return;
        if (myRole === 'host' && action === 'request') {
          commitOnlineClick('player_1', clickedVal, target);
        } else if (myRole === 'guest' && action === 'confirmed' &&
                   (playerId === 'player_0' || playerId === 'player_1') && Number.isFinite(now)) {
          applyOnlineClick(playerId, clickedVal, target, now);
        }
      } else if (msg.type === 'GAME_REMATCH') {
        rematch.receive(msg);
      }
    });

    return () => {
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnlineMode, matchKey]);

  // Vòng lặp phản xạ bấm số của Bot AI khi thi đấu đối kháng (chỉ chạy khi KHÔNG phải phòng 2 người)
  useEffect(() => {
    if (gameState.isGameOver || mode === 'time_attack' || isRoomMode) return;

    const botDelay = getBotReactionDelay(aiDifficulty);
    const timer = setTimeout(() => {
      const botGuess = getBotTargetGuess(gameState, aiDifficulty);
      const { newState } = handleCellClick(gameState, 'player_1', botGuess);
      setGameState(newState);

      if (newState.isGameOver) {
        handleGameOver(newState);
      }
    }, botDelay);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.currentTargetNumber, gameState.isGameOver, mode, isRoomMode, aiDifficulty]);

  const p0 = gameState.players[0];
  const p1 = gameState.players[1];

  if (showLobby) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <GameSetupLobbyView
          gameType="findnumber"
          title="NHANH MẮT TÌM SỐ"
          subtitle="Đua Tay Phản Xạ • Ma Trận Số 1 - 100"
          themeColor="#7C3AED"
          iconName="keypad"
          selectedMode={mode === 'split_2p' ? 'pve' : 'pvp_local'}
          onSelectMode={(m) => {
            setMode(m === 'pve' ? 'split_2p' : 'time_attack');
          }}
          selectedDifficulty={aiDifficulty}
          onSelectDifficulty={setAiDifficulty}
          userElo={userElo}
          selectedNumberRange={range}
          onSelectNumberRange={setRange}
          difficultyDescriptions={{
            beginner: 'Bot phản xạ chậm rãi (độ trễ 1.8s - 2.2s mỗi số), phù hợp để rèn luyện mắt và thư giãn.',
            intermediate: 'Bot phản xạ vừa phải (độ trễ 1.2s - 1.5s mỗi số), bắt đầu cạnh tranh tốc độ thực sự.',
            expert: 'Bot thần tốc (độ trễ 0.8s mỗi số), đòi hỏi bạn phải quét mắt siêu nhanh và tập trung cao độ.',
            nightmare: 'Kỳ Thánh Thần Tốc (độ trễ 0.4s mỗi số): Bot quét số kinh hoàng như máy quét la-de!',
            adaptive: 'AI Thích Ứng: Tự động bắt nhịp theo tốc độ bấm của người chơi để luôn tạo sự kịch tính nghẹt thở.',
          }}
          rulesSummary={{
            objective: 'Tìm và chạm chính xác các con số theo thứ tự tăng dần từ số 1 đến số đích (50, 70 hoặc 100) nhanh nhất có thể.',
            keyRules: [
              'Bảng số được xáo trộn ngẫu nhiên hoàn toàn. Số mục tiêu tiếp theo luôn hiển thị trên thanh đỉnh.',
              'Hình phạt đóng băng: Chạm sai con số sẽ bị ĐÓNG BĂNG 1.5 GIÂY không thể bấm, tạo cơ hội cho đối thủ vượt lên!',
              'Hỗ trợ chế độ Đua Tốc Độ với Bot (PvE) hoặc Chế độ Thử Thách Thời Gian (Time Attack).',
            ],
            proTip: 'Đừng bấm vội vàng khi chưa chắc chắn! Một lần bị phạt đóng băng 1.5s có thể khiến bạn đánh mất toàn bộ lợi thế dẫn trước!',
          }}
          onStartGame={() => {
            setGameState(initGame(range, mode, aiDifficulty, params.p1Name, params.p2Name, isRoomMode, matchKey));
            setShowLobby(false);
          }}
          onBackToHome={() => safeGoBack('/')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        gameType="findnumber"
        title="NHANH MẮT TÌM SỐ"
        subtitle={`Dải số 1 đến ${range} • ${
          mode === 'time_attack' ? 'Time Attack' : 'Đối Kháng Đua Tay'
        }`}
        showBack={true}
        onBack={isOnlineMode ? room.leave : () => setShowLobby(true)}
        rightElement={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ChatButton
              onPress={() => { room.setChatOpen(true); setShowChatModal(true); }}
              isChatOpen={showChatModal} roomUnread={isOnlineMode ? room.unread : undefined}
            />
            <TouchableOpacity
              style={{
                padding: 6,
                borderRadius: 8,
                backgroundColor: 'rgba(245, 158, 11, 0.15)',
              }}
              onPress={() => setShowPenaltyWheel(true)}
            >
              <Ionicons name="color-wand" size={18} color="#D97706" />
            </TouchableOpacity>
          </View>
        }
      />
      {isOnlineMode && <RematchButton rematch={rematch} />}

      {/* Thanh điều khiển cấu hình */}
      {!isOnlineMode && (
        <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
            {/* Nút Xem Luật / Đổi Chế Độ */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#7C3AED', backgroundColor: 'rgba(124, 58, 237, 0.1)' }]}
              onPress={() => setShowLobby(true)}
            >
              <Ionicons name="book-outline" size={16} color="#7C3AED" />
              <Text style={[styles.actionBtnText, { color: '#7C3AED', fontWeight: 'bold' }]}>Luật & Cài đặt</Text>
            </TouchableOpacity>

            {/* Chế độ */}
            <View style={styles.segmentedGroup}>
              <TouchableOpacity
                style={[styles.segBtn, mode === 'time_attack' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('time_attack');
                  setGameState(initGame(range, 'time_attack', aiDifficulty));
                }}
              >
                <Text style={[styles.segText, mode === 'time_attack' && styles.segTextActive]}>1 Người (Tính Giờ)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, mode === 'split_2p' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('split_2p');
                  setGameState(initGame(range, 'split_2p', aiDifficulty));
                }}
              >
                <Text style={[styles.segText, mode === 'split_2p' && styles.segTextActive]}>Đua Với Bot</Text>
              </TouchableOpacity>
            </View>

            {/* Cấp độ Bot nếu đang đua với máy */}
            {mode === 'split_2p' && (
              <View style={styles.segmentedGroup}>
                {(['beginner', 'intermediate', 'expert', 'nightmare'] as AIDifficulty[]).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.segBtn, aiDifficulty === d && { backgroundColor: theme.colors.secondary }]}
                    onPress={() => {
                      setAiDifficulty(d);
                      setGameState(initGame(range, mode, d));
                    }}
                  >
                    <Text style={[styles.segText, aiDifficulty === d && styles.segTextActive]}>
                      {d === 'beginner' ? 'Dễ' : d === 'intermediate' ? 'Vừa' : d === 'expert' ? 'Nhanh' : 'Thần Tốc'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Nút Biểu Cảm Dân Gian */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}
              onPress={() => setShowEmoteModal(true)}
            >
              <Ionicons name="chatbubbles-outline" size={16} color="#D97706" />
              <Text style={[styles.actionBtnText, { color: '#D97706', fontWeight: 'bold' }]}>Biểu Cảm</Text>
            </TouchableOpacity>

            {/* Ván mới */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => handleRestartGame()}
            >
              <Ionicons name="refresh" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Ván mới</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      )}

      {/* Biểu ngữ phòng thi đấu trực tuyến 2 thiết bị */}
      {params.pin && (
        <View style={styles.roomPinHeader}>
          <Ionicons name={isOnlineMode ? 'wifi' : 'key'} size={14} color="#059669" />
          <Text style={styles.roomPinHeaderText}>
            PHÒNG: #{params.pin} • {isOnlineMode ? 'ĐẤU TRỰC TUYẾN 2 THIẾT BỊ' : 'ĐẤU CÙNG THIẾT BỊ'}
            {isOnlineMode && ` • BẠN LÀ ${myRole === 'host' ? 'CHỦ PHÒNG (P1)' : 'KHÁCH MỜI (P2)'}`}
          </Text>
        </View>
      )}

      {/* Bong bóng hội thoại biểu cảm bay bổng */}
      {activeEmote && (
        <View style={styles.speechBubbleWrapper}>
          <FolkSpeechBubble
            emoji={activeEmote.emoji}
            text={activeEmote.text}
            senderName={activeEmote.senderName}
            align={activeEmote.align}
            onDismiss={() => setActiveEmote(null)}
          />
        </View>
      )}

      {/* Thông tin hiệp đấu và thời gian */}
      <View style={styles.statsBar}>
        <View style={styles.timerItem}>
          <Ionicons name="time-outline" size={18} color={theme.colors.primary} />
          <Text style={[styles.timeText, { color: theme.colors.text }]}>
            Thời gian: <Text style={{ fontWeight: 'bold' }}>{gameState.elapsedSeconds}s</Text>
          </Text>
          <Text style={styles.rankBadgeText}>{getRankTier(userElo).badge}</Text>
        </View>

        {mode === 'split_2p' && (
          <View style={styles.scoresDuo}>
            <Text style={[styles.scoreItemText, { color: p0.color }]}>
              {p0.name}: {p0.score}
            </Text>
            <Text style={{ color: theme.colors.textSecondary }}>•</Text>
            <Text style={[styles.scoreItemText, { color: p1.color }]}>
              {p1.name}: {p1.score}
            </Text>
          </View>
        )}
      </View>

      {/* Ma trận số tương tác */}
      <View style={styles.matrixArea}>
        <FindNumberBoardView
          state={gameState}
          activePlayerId={isOnlineMode ? myPlayerId : 'player_0'}
          onNumberPress={handleNumberPress}
        />
      </View>

      {/* Modal kết thúc ván */}
      <Modal visible={showGameOverModal && !rematch.visible && !room.peerLeft} transparent animationType="fade"
        onRequestClose={() => setShowGameOverModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <Ionicons name="trophy" size={54} color="#F59E0B" />
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>HOÀN THÀNH TÌM SỐ!</Text>
            <Text style={[styles.modalDesc, { color: theme.colors.textSecondary }]}>
              {mode === 'time_attack'
                ? `Bạn đã tìm thấy trọn vẹn ${range} con số trong thời gian ${gameState.elapsedSeconds} giây!`
                : gameState.winner ? `${gameState.winner.name} đã chiến thắng với ${gameState.winner.score} số tìm được!`
                : 'Hòa! Hai người tìm được cùng số lượng ô.'}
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
              <Text style={styles.modalBtnText}>{isOnlineMode ? 'Mời chơi tiếp' : 'Chơi Ván Khác'}</Text>
            </TouchableOpacity>

            {mode !== 'time_attack' && (
              <TouchableOpacity
                style={[styles.modalSecondaryBtn, { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}
                onPress={() => setShowPenaltyWheel(true)}
              >
                <Ionicons name="color-wand-outline" size={18} color="#D97706" />
                <Text style={[styles.modalSecondaryBtnText, { color: '#D97706' }]}>🎡 Vòng Quay Hình Phạt Thua Cuộc</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.modalSecondaryBtn, { borderColor: theme.colors.border }]}
              onPress={() => {
                setShowGameOverModal(false);
                if (isOnlineMode) room.leave();
                else setShowLobby(true);
              }}
            >
              <Text style={[styles.modalSecondaryBtnText, { color: theme.colors.text }]}>{isOnlineMode ? 'Thoát trận' : 'Thoát về sảnh'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {isOnlineMode && !room.peerLeft && <RematchDialog rematch={rematch} />}

      {/* Hộp thoại chọn biểu cảm dân gian */}
      <FolkEmoteModal
        visible={showEmoteModal}
        onClose={() => setShowEmoteModal(false)}
        onSelectEmote={(emoji, text) => {
          setActiveEmote({
            senderName: isOnlineMode ? (myRole === 'host' ? params.p1Name || 'Chủ Phòng' : params.p2Name || 'Khách Mời') : 'Bạn',
            emoji,
            text,
            align: 'left',
          });
        }}
      />

      {/* Khung chatbox thời gian thực giữa các người chơi */}
      <FolkChatboxModal
        visible={showChatModal && !room.peerLeft}
        online={isOnlineMode ? room : undefined}
        onClose={() => { room.setChatOpen(false); setShowChatModal(false); }}
        myPlayerId={isOnlineMode ? room.userId : 'player_0'}
        myPlayerName={isOnlineMode ? room.myName : 'Bạn'}
        myPlayerColor={isOnlineMode && myRole === 'guest' ? '#EF4444' : '#3B82F6'}
        myPlayerBadge={getRankTier(userElo).badge}
        isBotGame={!isRoomMode && mode === 'time_attack'}
      />

      {/* Vòng quay hình phạt Pass & Play */}
      <PenaltyWheelModal
        visible={showPenaltyWheel}
        onClose={() => setShowPenaltyWheel(false)}
        loserName={
          gameState.winner
            ? gameState.winner.id === 'player_0'
              ? gameState.players[1]?.name || 'Đối Thủ'
              : 'Bạn'
            : 'Người Thua Cuộc'
        }
      />
      {isOnlineMode && <MatchDepartureDialog visible={room.peerLeft} onLeave={room.leave} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  roomPinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#A7F3D0',
  },
  roomPinHeaderText: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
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
  speechBubbleWrapper: {
    paddingHorizontal: 16,
    zIndex: 100,
  },
  rankBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
    marginLeft: 6,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  timerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 13,
  },
  scoresDuo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scoreItemText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  matrixArea: {
    flex: 1,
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
  modalSecondaryBtn: {
    marginTop: 8,
    width: '100%',
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  modalSecondaryBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});











