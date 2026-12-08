import { useMatchRoom } from '../../utils/useMatchRoom';
import { MatchDepartureDialog } from '../../components/common/MatchDepartureDialog';
import { useRematch } from '../../utils/useRematch';
import { RematchButton, RematchDialog } from '../../components/common/RematchDialog';
import { PostMatchChoiceHint } from '../../components/common/PostMatchChoiceHint';
/**
 * @file index.tsx (oanquan)
 * @summary Màn hình thi đấu Ô Ăn Quan cổ truyền
 * @description Hỗ trợ đấu Bot 4 cấp độ, thi đấu 2 người đối kháng, tùy chỉnh giá trị Quan (10 hoặc 5 dân), hiệu ứng rải sỏi và luật chèn dân.
 */

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { Header } from '../../components/common/Header';
import { useReduceGameMotion } from '../../components/common/GameMotion';
import { OAnQuanBoardView } from '../../components/oanquan/OAnQuanBoardView';
import { GameSetupLobbyView } from '../../components/common/GameSetupLobbyView';
import { FolkEmoteModal } from '../../components/common/FolkEmoteModal';
import { FolkSpeechBubble } from '../../components/common/FolkSpeechBubble';
import { FolkChatboxModal } from '../../components/common/FolkChatboxModal';
import { ChatButton } from '../../components/common/ChatButton';
import { PenaltyWheelModal } from '../../components/common/PenaltyWheelModal';
import { getRankTier } from '../../services/rankService';
import { AIDifficulty, GameMode, Player } from '../../types/game';
import { OAnQuanRules, OAnQuanState, SowingDirection, SowingStep } from '../../types/oanquan';
import {
  checkAndApplyChenDan,
  createInitialOAnQuanState,
  isValidOAnQuanMove,
  simulateSowing,
} from '../../engine/oanquan/OAnQuanEngine';
import { getBestOAnQuanMove } from '../../engine/oanquan/OAnQuanAI';
import { hapticLight, hapticMedium, hapticSuccess, hapticWarning } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { calculateEloChange } from '../../services/multiplayerService';
import { addMatchRecord, loadPlayerElo, savePlayerElo } from '../../services/storageService';
import {
  subscribeToRoom,
  publishRealtimeMessage,
  getLocalDeviceId,
} from '../../services/realtimeNetworkService';

/**
 * @component OAnQuanGameScreen
 * @summary Màn hình chính ván cờ Ô Ăn Quan
 * @returns {JSX.Element}
 */
export default function OAnQuanGameScreen() {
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
  const initialMode: GameMode = isOnlineMode ? 'pvp_online' : isRoomMode ? 'pvp_local' : 'pve';
  const myRole = (params.role === 'guest' ? 'guest' : 'host') as 'host' | 'guest';
  const room = useMatchRoom(isOnlineMode ? matchKey : undefined,
    (myRole === 'guest' ? params.p2Name : params.p1Name) || (myRole === 'guest' ? 'Khách mời' : 'Chủ phòng'),
    myRole === 'guest');

  const rematch = useRematch('oanquan', isOnlineMode ? matchKey : undefined, params);
  const myPlayerIndex = myRole === 'host' ? 0 : 1;

  const [mode, setMode] = useState<GameMode>(initialMode);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');
  const [mandarinValue, setMandarinValue] = useState<number>(10);

  const [gameState, setGameState] = useState<OAnQuanState>(() =>
    initGame(initialMode, aiDifficulty, mandarinValue, params.p1Name, params.p2Name)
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
    loadPlayerElo('oanquan').then(setUserElo);
  }, []);

  // Lắng nghe nước đi và tái đấu qua mạng thời gian thực
  useEffect(() => {
    if (!isOnlineMode || !matchKey) return;

    const unsub = subscribeToRoom(matchKey, (msg) => {
      if (msg.senderId === getLocalDeviceId() || room.receive(msg)) return;

      if (msg.type === 'GAME_MOVE' && msg.data) {
        const { holeIndex, direction } = msg.data;
        if (latestOnlineState.current.currentPlayerIndex !== myPlayerIndex &&
            Number.isInteger(holeIndex) && (direction === 'clockwise' || direction === 'counter_clockwise')) {
          void runSowingAnimation(holeIndex, direction);
        }
      } else if (msg.type === 'GAME_REMATCH') {
        rematch.receive(msg);
      } else if (msg.type === 'GAME_CHAT' && msg.data) {
        setActiveEmote({
          senderName: msg.senderName,
          emoji: msg.data.emoji || '💬',
          text: msg.data.text || '',
          align: 'right',
        });
      }
    });

    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnlineMode, matchKey]);

  /**
   * @function initGame
   * @summary Khởi tạo 2 người chơi và trạng thái 12 ô cờ
   */
  function initGame(
    m: GameMode,
    diff: AIDifficulty,
    mVal: number,
    p1Name?: string,
    p2Name?: string,
    firstPlayerIndex: 0 | 1 = 0
  ): OAnQuanState {
    const isBot = m === 'pve';
    const p1: Player = {
      id: 'player_0',
      name: p1Name || 'Người Chơi 1 (Dưới)',
      isAI: false,
      color: '#3498DB',
      symbol: '1',
      score: 0,
      elo: 1200,
      angle: 0,
    };
    const p2: Player = {
      id: 'player_1',
      name: isBot ? `Bot (${diff})` : p2Name || 'Người Chơi 2 (Trên)',
      isAI: isBot,
      aiDifficulty: isBot ? diff : undefined,
      color: '#E67E22',
      symbol: '2',
      score: 0,
      elo: 1300,
      angle: 180,
    };

    const rules: OAnQuanRules = {
      mandarinValue: mVal,
      allowBorrowForChenDan: true,
    };

    const initialState = createInitialOAnQuanState([p1, p2], rules);
    if (m === 'pvp_local') initialState.currentPlayerIndex = firstPlayerIndex;
    return initialState;
  }

  const reducedMotion = useReduceGameMotion();
  const [sowingPreview, setSowingPreview] = useState<{
    base: OAnQuanState; steps: SowingStep[]; index: number;
  }>();
  const preview = reducedMotion ? undefined : sowingPreview;
  const onlineStepDelay = 100;
  const previewStep = preview?.steps[preview.index];
  const displayedBoard: OAnQuanState = preview && previewStep ? {
    ...preview.base,
    holes: previewStep.boardSnapshot ?? preview.base.holes,
    scores: preview.base.scores.map((score, player) => player === preview.base.currentPlayerIndex
      ? score + preview.steps.slice(0, preview.index + 1).reduce((sum, step) => sum + (step.capturedScore ?? 0), 0)
      : score),
    isAnimating: true,
    animatingHoleIndex: previewStep.holeIndex,
    animatingFromHoleIndex: preview.steps[preview.index - 1]?.holeIndex,
    animatingHandCount: previewStep.handCount,
    animatingActionType: previewStep.actionType,
    animatingCapturedScore: previewStep.capturedScore,
    animatingMessage: previewStep.description,
  } : gameState;

  useEffect(() => {
    if (!sowingPreview) return;
    const timer = setTimeout(() => {
      const index = sowingPreview.index + 1;
      setSowingPreview(index < sowingPreview.steps.length && !reducedMotion
        ? { ...sowingPreview, index } : undefined);
    }, reducedMotion ? 0 : onlineStepDelay);
    return () => clearTimeout(timer);
  }, [sowingPreview, reducedMotion]);
  const [sowingSpeed, setSowingSpeed] = useState<'normal' | 'fast'>('normal');
  const isMountedRef = useRef<boolean>(true);
  const isAnimatingRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /**
   * @function handleRestartGame
   * @summary Bắt đầu lại ván cờ mới
   */
  const handleRestartGame = () => {
    if (isOnlineMode) {
      rematch.request();
      return;
    }
    if (isAnimatingRef.current) return;
    hapticMedium();
    playSfx('click');
    setShowGameOverModal(false);
    setEloDelta(null);
    const next = initGame(mode, aiDifficulty, mandarinValue, params.p1Name, params.p2Name);
    latestOnlineState.current = next;
    setGameState(next);

  };

  /**
   * @function runSowingAnimation
   * @summary Trình diễn hiệu ứng rải sỏi từng ô sống động kèm âm thanh và xúc giác
   * @param {number} startHoleIndex - Ô bắt đầu bốc sỏi
   * @param {SowingDirection} direction - Chiều rải sỏi ('clockwise' hoặc 'counter_clockwise')
   */
  const runSowingAnimation = async (startHoleIndex: number, direction: SowingDirection) => {
    const state = isOnlineMode ? latestOnlineState.current : gameState;
    if (isAnimatingRef.current || state.isGameOver) return;
    if (!isValidOAnQuanMove(state, startHoleIndex, state.currentPlayerIndex)) return;

    isAnimatingRef.current = true;

    const { finalHoles, totalCaptured, steps } = simulateSowing(
      state.holes,
      startHoleIndex,
      direction,
      state.rules
    );

    if (isOnlineMode && steps.length) {
      // Keep the network state current while the board plays a short visual preview.
      const stride = Math.ceil(steps.length / 20);
      const visibleSteps = steps.filter((step, index) => index % stride === 0 ||
        step.actionType === 'capture' || index === steps.length - 1);
      setSowingPreview({ base: state, steps: visibleSteps, index: 0 });
    }

    const stepDelay = sowingSpeed === 'fast' ? 130 : 270;

    // Duyệt qua từng bước rải sỏi từng viên
    for (let i = 0; !isOnlineMode && !reducedMotion && i < steps.length; i++) {
      if (!isMountedRef.current) break;
      const step = steps[i];

      // Âm thanh và rung phản hồi tương ứng theo hành động
      if (step.actionType === 'drop') {
        playSfx('stone');
        hapticLight();
      } else if (step.actionType === 'pickup') {
        playSfx('stone');
        hapticMedium();
      } else if (step.actionType === 'capture') {
        playSfx('bell');
        hapticSuccess();
      }

      // Cập nhật trạng thái từng bước trên bàn cờ
      setGameState((prev) => ({
        ...prev,
        holes: step.boardSnapshot ? step.boardSnapshot.map((h) => ({ ...h })) : prev.holes,
        scores: step.capturedScore ? prev.scores.map((score, player) =>
          player === state.currentPlayerIndex ? score + (step.capturedScore ?? 0) : score) : prev.scores,
        isAnimating: true,
        animatingHoleIndex: step.holeIndex,
        animatingFromHoleIndex: steps[i - 1]?.holeIndex,
        animatingCapturedScore: step.capturedScore,
        animatingHandCount: step.handCount,
        animatingActionType: step.actionType,
        animatingMessage: step.description,
      }));

      // Chờ một khoảng thời gian trước khi qua ô tiếp theo
      await new Promise((resolve) => setTimeout(resolve, stepDelay));
    }

    if (!isMountedRef.current) return;

    // Hoàn tất chuỗi bước rải sỏi -> Tính điểm tổng kết
    const newScores = [...state.scores];
    newScores[state.currentPlayerIndex] += totalCaptured;

    // Kiểm tra kết thúc ván: Cả 2 ô Quan đều đã hết
    const bothMandarinGone =
      !finalHoles[5].hasMandarinStone &&
      finalHoles[5].stoneCount === 0 &&
      !finalHoles[11].hasMandarinStone &&
      finalHoles[11].stoneCount === 0;

    if (bothMandarinGone) {
      let p0Rem = 0;
      for (let i = 0; i <= 4; i++) {
        p0Rem += finalHoles[i].stoneCount;
        finalHoles[i].stoneCount = 0;
      }
      let p1Rem = 0;
      for (let i = 6; i <= 10; i++) {
        p1Rem += finalHoles[i].stoneCount;
        finalHoles[i].stoneCount = 0;
      }

      newScores[0] += p0Rem;
      newScores[1] += p1Rem;

      const winner =
        newScores[0] > newScores[1]
          ? state.players[0]
          : newScores[1] > newScores[0]
          ? state.players[1]
          : null;

      const finalState: OAnQuanState = {
        ...state,
        holes: finalHoles,
        scores: newScores,
        isGameOver: true,
        winner,
        isAnimating: false,
        animatingHoleIndex: null,
        animatingHandCount: 0,
        animatingActionType: null,
        animatingMessage: undefined,
      };

      latestOnlineState.current = finalState;
      setGameState(finalState);
      isAnimatingRef.current = false;
      handleGameOver(finalState);
      return;
    }

    // Chuyển lượt sang đối thủ
    const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    let nextState: OAnQuanState = {
      ...state,
      holes: finalHoles,
      scores: newScores,
      currentPlayerIndex: nextPlayerIndex,
      isAnimating: false,
      animatingHoleIndex: null,
      animatingHandCount: 0,
      animatingActionType: null,
      animatingMessage: undefined,
    };

    // Kiểm tra chèn dân nếu đối thủ không còn sỏi
    nextState = checkAndApplyChenDan(nextState);
    latestOnlineState.current = nextState;
    setGameState(nextState);
    isAnimatingRef.current = false;
  };

  /**
   * @function handleMakeMove
   * @summary Xử lý nước đi khi người chơi chọn ô và chiều rải
   */
  const handleMakeMove = (holeIndex: number, direction: SowingDirection) => {
    if (gameState.isAnimating || isAnimatingRef.current || preview) return;
    const curPlayer = gameState.players[gameState.currentPlayerIndex];
    if (curPlayer.isAI) return;

    // Trong chế độ thi đấu trực tuyến: chỉ người có lượt mới được bốc sỏi
    if (isOnlineMode) {
      if (latestOnlineState.current.currentPlayerIndex !== myPlayerIndex) {
        hapticWarning();
        return;
      }
    }

    if (isOnlineMode && matchKey) {
      publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE',
        senderName: myRole === 'host' ? params.p1Name || 'Chủ Phòng' : params.p2Name || 'Khách Mời',
        data: { holeIndex, direction },
      });
    }

    runSowingAnimation(holeIndex, direction);
  };

  /**
   * @function handleGameOver
   * @summary Kết thúc ván và tính điểm
   */
  const handleGameOver = async (finalState: OAnQuanState) => {
    hapticSuccess();
    playSfx('bell');

    if (mode === 'pve') {
      const isUserWinner = finalState.winner?.id === 'player_0';
      const isDraw = !finalState.winner;
      const outcome = isUserWinner ? 'win' : isDraw ? 'draw' : 'lose';
      const delta = calculateEloChange(userElo, 1300, outcome);
      const newElo = Math.max(100, userElo + delta);

      setUserElo(newElo);
      setEloDelta(delta);
      await savePlayerElo('oanquan', newElo);
      await addMatchRecord({
        id: `match_${Date.now()}`,
        gameType: 'oanquan',
        date: new Date().toLocaleDateString('vi-VN'),
        result: outcome,
        playerScore: finalState.scores[0],
        opponentName: `Bot ${aiDifficulty}`,
        eloChange: delta,
      });
    }

    setShowGameOverModal(true);
  };

  // Vòng lặp hành động của Bot AI
  useEffect(() => {
    if (gameState.isGameOver || gameState.isAnimating) return;
    const curPlayer = gameState.players[gameState.currentPlayerIndex];

    if (curPlayer.isAI) {
      const timer = setTimeout(() => {
        if (!isMountedRef.current || gameState.isAnimating) return;
        const choice = getBestOAnQuanMove(gameState, curPlayer.aiDifficulty || aiDifficulty);
        if (choice) {
          runSowingAnimation(choice.holeIndex, choice.direction);
        }
      }, 700);

      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.currentPlayerIndex, gameState.isGameOver, gameState.isAnimating]);

  const p0 = gameState.players[0];
  const p1 = gameState.players[1];
  const curPlayer = displayedBoard.players[displayedBoard.currentPlayerIndex];
  const isMyReadyTurn = displayedBoard.currentPlayerIndex === myPlayerIndex && !displayedBoard.isAnimating;

  if (showLobby) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <GameSetupLobbyView
          gameType="oanquan"
          enableTurnOrderGame
          title="Ô ĂN QUAN"
          subtitle="Mancala Cổ Truyền • Đấu Trí Dân Gian"
          themeColor="#D97706"
          iconName="layers"
          selectedMode={mode}
          onSelectMode={setMode}
          selectedDifficulty={aiDifficulty}
          onSelectDifficulty={setAiDifficulty}
          userElo={userElo}
          difficultyDescriptions={{
            beginner: 'Bot bốc sỏi ngẫu nhiên ở các ô dân còn sỏi mà không tính toán đường rải.',
            intermediate: 'Heuristic 1 bước: Tính toán toàn bộ các hướng rải để chọn nước ăn được nhiều sỏi nhất.',
            expert: 'Dự đoán nước cờ sâu: Không để hở ô Quan cho đối thủ ăn, ưu tiên tích lũy sỏi và kiểm soát thế cờ.',
            nightmare: 'Chiến thuật toàn diện: Kết hợp kỹ thuật chèn dân, vét sỏi, giăng bẫy ăn đúp liên hoàn quét sạch bàn.',
            adaptive: 'AI Thích Ứng Toàn Diện: Linh hoạt chuyển đổi giữa giữ sỏi và săn Quan khi bị dẫn trước điểm.',
          }}
          rulesSummary={{
            objective: 'Thu thập được nhiều sỏi và đá Quan nhất khi cả 2 ô Quan đã bị ăn hết hoặc ván cờ kết thúc.',
            keyRules: [
              'Bàn cờ gồm 10 ô Dân (mỗi ô 5 sỏi) và 2 ô Quan hình bán nguyệt ở 2 đầu (mỗi ô 1 Quan = 10 dân).',
              'Đến lượt, bốc toàn bộ sỏi ở một ô Dân thuộc quyền kiểm soát của mình và rải lần lượt từng viên theo chiều kim đồng hồ hoặc ngược lại.',
              'Bốc tiếp: Nếu viên sỏi cuối rơi vào ô Dân có sỏi, bốc tiếp ô đó rải tiếp.',
              'Ăn sỏi: Nếu viên sỏi cuối rơi vào ô kế tiếp là ô trống, và ô sau ô trống có sỏi, được ĂN toàn bộ sỏi ô đó. Nếu lại trống và có sỏi -> ĂN ĐÚP liên hoàn!',
              'Luật chèn dân: Đến lượt mà các ô Dân của mình đều trống, phải bỏ ra 5 sỏi từ kho của mình để đặt lại vào 5 ô (mỗi ô 1 sỏi) mới được đi.',
            ],
            proTip: 'Đừng vội ăn Quan non khi chưa tích lũy đủ sỏi, hãy tận dụng các chuỗi ăn đúp ở các ô Dân để bứt phá điểm số!',
          }}
          onStartGame={(firstPlayerIndex = 0) => {
            setGameState(initGame(mode, aiDifficulty, mandarinValue, params.p1Name, params.p2Name, firstPlayerIndex));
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
        gameType="oanquan"
        title="Ô ĂN QUAN"
        subtitle={
          isOnlineMode
            ? `Phòng #${params.pin} • ${myRole === 'host' ? 'Bạn: Người 1 (Dưới 👑)' : 'Bạn: Người 2 (Trên ⚔️)'}`
            : `10 Dân 2 Quan • Quan tương đương ${mandarinValue} Dân`
        }
        showBack={true}
        onBack={isOnlineMode ? room.leave : isRoomMode ? () => safeGoBack('/multiplayer') : () => setShowLobby(true)}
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

      {/* Banner báo lượt thi đấu trực tuyến 2 thiết bị */}
      {isOnlineMode && (
        <View
          style={{
            paddingVertical: 7,
            paddingHorizontal: 14,
            marginHorizontal: 16,
            marginTop: 8,
            borderRadius: 10,
            backgroundColor:
              isMyReadyTurn
                ? 'rgba(16, 185, 129, 0.15)'
                : 'rgba(245, 158, 11, 0.15)',
            borderWidth: 1.5,
            borderColor:
              isMyReadyTurn ? '#10B981' : '#F59E0B',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Ionicons
            name={
              isMyReadyTurn
                ? 'arrow-forward-circle'
                : 'hourglass-outline'
            }
            size={18}
            color={
              isMyReadyTurn ? '#10B981' : '#F59E0B'
            }
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '900',
              color:
                isMyReadyTurn ? '#10B981' : '#F59E0B',
            }}
          >
            {displayedBoard.isAnimating ? 'Đang rải sỏi…' : isMyReadyTurn
              ? `⚡ ĐẾN LƯỢT BẠN BỐC SỎI (${myRole === 'host' ? 'HÀNG DƯỚI: Ô 1-5' : 'HÀNG TRÊN: Ô 7-11'})`
              : `⏳ ĐANG CHỜ ĐỐI THỦ RẢI SỎI (${myRole === 'host' ? 'HÀNG TRÊN' : 'HÀNG DƯỚI'})...`}
          </Text>
        </View>
      )}

      {/* Thanh điều khiển */}
      {!isOnlineMode && (
        <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
            {/* Nút Xem Luật / Đổi Chế Độ */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#D97706', backgroundColor: 'rgba(217, 119, 6, 0.1)' }]}
              onPress={() => setShowLobby(true)}
            >
              <Ionicons name="book-outline" size={16} color="#D97706" />
              <Text style={[styles.actionBtnText, { color: '#D97706', fontWeight: 'bold' }]}>Luật & Cài đặt</Text>
            </TouchableOpacity>

            {/* Chế độ */}
            <View style={styles.segmentedGroup}>
              <TouchableOpacity
                style={[styles.segBtn, mode === 'pve' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('pve');
                  setGameState(initGame('pve', aiDifficulty, mandarinValue));
                }}
              >
                <Text style={[styles.segText, mode === 'pve' && styles.segTextActive]}>Đấu Bot</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, mode === 'pvp_local' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('pvp_local');
                  setGameState(initGame('pvp_local', aiDifficulty, mandarinValue));
                }}
              >
                <Text style={[styles.segText, mode === 'pvp_local' && styles.segTextActive]}>2 Người</Text>
              </TouchableOpacity>
            </View>

            {/* Cấp độ Bot */}
            {mode === 'pve' && (
              <View style={styles.segmentedGroup}>
                {(['beginner', 'intermediate', 'expert', 'nightmare'] as AIDifficulty[]).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.segBtn, aiDifficulty === d && { backgroundColor: theme.colors.secondary }]}
                    onPress={() => {
                      setAiDifficulty(d);
                      setGameState(initGame(mode, d, mandarinValue));
                    }}
                  >
                    <Text style={[styles.segText, aiDifficulty === d && styles.segTextActive]}>
                      {d === 'beginner' ? 'Dễ' : d === 'intermediate' ? 'Tham Ăn' : d === 'expert' ? 'Tránh Nuôi' : 'Chiếm Quan'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Đổi giá trị Quan 10 hoặc 5 dân */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => {
                const newVal = mandarinValue === 10 ? 5 : 10;
                setMandarinValue(newVal);
                setGameState(initGame(mode, aiDifficulty, newVal));
              }}
            >
              <Ionicons name="diamond-outline" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Quan = {mandarinValue} dân</Text>
            </TouchableOpacity>

            {/* Tùy chỉnh tốc độ rải sỏi: Chuẩn (270ms) / Nhanh (130ms) */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => {
                hapticLight();
                playSfx('click');
                setSowingSpeed((prev) => (prev === 'normal' ? 'fast' : 'normal'));
              }}
            >
              <Ionicons name="speedometer-outline" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>
                {sowingSpeed === 'normal' ? 'Rải: Chuẩn' : 'Rải: Nhanh'}
              </Text>
            </TouchableOpacity>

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

      {/* Biểu ngữ phòng thi đấu người với người nếu có mã PIN */}
      {params.pin && (
        <View style={styles.roomPinHeader}>
          <Ionicons name="key" size={14} color="#059669" />
          <Text style={styles.roomPinHeaderText}>
            PHÒNG THI ĐẤU: #{params.pin} • ĐỐI KHÁNG 2 NGƯỜI (NGƯỜI VS NGƯỜI)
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

      {/* Bảng điểm hai phe đối đầu */}
      <View style={styles.scoreBoardRow}>
        <View style={[styles.playerScoreCard, { backgroundColor: theme.colors.surface, borderColor: p0.color }]}>
          <View style={styles.nameRankRow}>
            <Text numberOfLines={1} style={[styles.scorePlayerName, { color: p0.color }]}>{p0.name}</Text>
            <Text style={styles.rankBadgeText}>{getRankTier(userElo).badge}</Text>
          </View>
          <Text style={[styles.scoreValue, { color: theme.colors.text }]}>{displayedBoard.scores[0]} sỏi</Text>
        </View>

        <View style={[styles.turnNoticeBadge, { backgroundColor: curPlayer.color }]}>
          <Text numberOfLines={1} style={styles.turnNoticeText}>Lượt: {curPlayer.name}</Text>
        </View>

        <View style={[styles.playerScoreCard, { backgroundColor: theme.colors.surface, borderColor: p1.color }]}>
          <Text numberOfLines={1} style={[styles.scorePlayerName, { color: p1.color }]}>{p1.name}</Text>
          <Text style={[styles.scoreValue, { color: theme.colors.text }]}>{displayedBoard.scores[1]} sỏi</Text>
        </View>
      </View>

      {/* Bàn cờ Ô Ăn Quan tương tác */}
      <View style={styles.boardContainer}>
        <OAnQuanBoardView
          state={displayedBoard}
          motionDuration={isOnlineMode ? onlineStepDelay : sowingSpeed === 'fast' ? 130 : 270}
          onMakeMove={handleMakeMove}
          disabled={curPlayer.isAI}
        />
      </View>

      {/* Modal kết thúc ván */}
      <Modal visible={showGameOverModal && !rematch.visible && !room.peerLeft && !preview} transparent animationType="fade"
        onRequestClose={() => setShowGameOverModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <Ionicons name="trophy" size={54} color="#F59E0B" />
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>HẾT QUAN TÀN CUỘC!</Text>
            <Text style={[styles.modalDesc, { color: theme.colors.textSecondary }]}>
              {gameState.winner
                ? `${gameState.winner.name} đã chiến thắng với tổng ${
                    gameState.winner.id === 'player_0' ? gameState.scores[0] : gameState.scores[1]
                  } điểm sỏi!`
                : 'Hai bên hòa sỏi cân bằng!'}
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

            {mode === 'pvp_local' && (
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
            senderName: curPlayer.name,
            emoji,
            text,
            align: gameState.currentPlayerIndex === 0 ? 'left' : 'right',
          });
        }}
      />

      {/* Khung chatbox thời gian thực giữa các người chơi */}
      <FolkChatboxModal
        visible={showChatModal && !room.peerLeft}
        online={isOnlineMode ? room : undefined}
        onClose={() => { room.setChatOpen(false); setShowChatModal(false); }}
        myPlayerId={isOnlineMode ? room.userId : 'player_0'}
        myPlayerName={isOnlineMode ? room.myName : (gameState.players[0]?.name || 'Bạn')}
        myPlayerColor="#3498DB"
        myPlayerBadge={getRankTier(userElo).badge}
        isBotGame={mode === 'pve'}
      />

      {/* Vòng quay hình phạt Pass & Play */}
      <PenaltyWheelModal
        visible={showPenaltyWheel}
        onClose={() => setShowPenaltyWheel(false)}
        loserName={
          gameState.winner
            ? gameState.winner.id === 'player_0'
              ? gameState.players[1]?.name || 'Đối Thủ'
              : gameState.players[0]?.name || 'Bạn'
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
  nameRankRow: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rankBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
  },
  scoreBoardRow: {
    gap: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  playerScoreCard: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',

  },
  scorePlayerName: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: 'bold',
  },
  scoreValue: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  turnNoticeBadge: {
    maxWidth: '34%',
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  turnNoticeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  boardContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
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















