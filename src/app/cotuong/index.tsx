/**
 * @file index.tsx (cotuong)
 * @summary Màn hình chính trò chơi Cờ Tướng (Xiangqi)
 * @description Hỗ trợ đầy đủ luật Cờ Tướng chuẩn (Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt, Cấm lộ mặt Tướng, Chiếu bí, Hết nước), đấu Bot AI 5 cấp độ Alpha-Beta, chơi 2 người cùng máy, thi đấu Online/LAN, đi lại (Undo) và AI Coach phân tích thế trận.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { useMatchRoom } from '../../utils/useMatchRoom';
import { useRematch } from '../../utils/useRematch';
import { Header } from '../../components/common/Header';
import { GameSetupLobbyView } from '../../components/common/GameSetupLobbyView';
import { CoTuongBoardView } from '../../components/cotuong/CoTuongBoardView';
import { FolkEmoteModal } from '../../components/common/FolkEmoteModal';
import { FolkSpeechBubble } from '../../components/common/FolkSpeechBubble';
import { FolkChatboxModal } from '../../components/common/FolkChatboxModal';
import { ChatButton } from '../../components/common/ChatButton';
import { PenaltyWheelModal } from '../../components/common/PenaltyWheelModal';
import { MatchDepartureDialog } from '../../components/common/MatchDepartureDialog';
import { RematchButton, RematchDialog } from '../../components/common/RematchDialog';
import { PostMatchChoiceHint } from '../../components/common/PostMatchChoiceHint';
import { SmartAICoachBar } from '../../components/common/SmartAICoachBar';
import { SmartMatchReviewModal } from '../../components/common/SmartMatchReviewModal';
import { getRankTier } from '../../services/rankService';
import { AIDifficulty, GameMode, Player } from '../../types/game';
import { XiangqiCoord, XiangqiSide, XiangqiState } from '../../types/cotuong';
import {
  createInitialXiangqiState,
  executeXiangqiMove,
  getLegalMovesForPiece,
  getMaterialScore,
  PIECE_LABELS,
} from '../../engine/cotuong/CoTuongEngine';
import { getBestXiangqiMove } from '../../engine/cotuong/CoTuongAI';
import {
  hapticHeavy,
  hapticLight,
  hapticMedium,
  hapticSuccess,
  hapticWarning,
} from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import {
  evaluateCoTuongGame,
  generatePostMatchReport,
  MatchAnalysisReport,
} from '../../services/smartCoachService';
import { calculateEloChange } from '../../services/multiplayerService';
import { addMatchRecord, loadPlayerElo, savePlayerElo } from '../../services/storageService';
import {
  getLocalDeviceId,
  publishRealtimeMessage,
  subscribeToRoom,
} from '../../services/realtimeNetworkService';

function formatClock(seconds: number): string {
  const safeSeconds = Math.max(0, seconds);
  return `${String(Math.floor(safeSeconds / 60)).padStart(2, '0')}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

function initCoTuongGame(
  m: GameMode,
  diff: AIDifficulty,
  p1Name?: string,
  p2Name?: string
): XiangqiState {
  const isBot = m === 'pve';

  const redPlayer: Player = {
    id: 'player_red',
    name: p1Name || 'Kỳ Thủ 1 (Đỏ)',
    isAI: false,
    color: '#DC2626',
    symbol: '帥',
    score: 0,
    elo: 1200,
    angle: 0,
  };

  const blackPlayer: Player = {
    id: 'player_black',
    name: isBot ? `Bot Tướng Kỳ (${diff})` : p2Name || 'Kỳ Thủ 2 (Đen)',
    isAI: isBot,
    aiDifficulty: isBot ? diff : undefined,
    color: '#1F2937',
    symbol: '將',
    score: 0,
    elo: 1300,
    angle: 180,
  };

  return createInitialXiangqiState(redPlayer, blackPlayer);
}

export default function CoTuongGameScreen() {
  const { theme } = useTheme();

  const params = useLocalSearchParams<{
    mode?: string;
    pin?: string;
    matchKey?: string;
    role?: string;
    p1Name?: string;
    p2Name?: string;
    timer?: string;
  }>();

  const matchKey = params.matchKey || params.pin;
  const isOnlineMode = params.mode === 'pvp_online' && !!params.pin;
  const isRoomMode = isOnlineMode || params.mode === 'pvp_local' || !!params.pin;
  const initialMode: GameMode = isOnlineMode ? 'pvp_online' : isRoomMode ? 'pvp_local' : 'pve';
  const myRole = (params.role === 'guest' ? 'guest' : 'host') as 'host' | 'guest';
  const room = useMatchRoom(
    isOnlineMode ? matchKey : undefined,
    (myRole === 'guest' ? params.p2Name : params.p1Name) ||
      (myRole === 'guest' ? 'Khách mời' : 'Chủ phòng'),
    myRole === 'guest'
  );

  const rematch = useRematch('cotuong', isOnlineMode ? matchKey : undefined, params);
  const mySide: XiangqiSide = myRole === 'host' ? 'red' : 'black';
  const parsedTurnLimit = Number.parseInt(params.timer || '', 10);
  const initialTurnLimit = [30, 45, 60].includes(parsedTurnLimit) ? parsedTurnLimit : 30;
  const [turnTimeLimit, setTurnTimeLimit] = useState(initialTurnLimit);

  const [mode, setMode] = useState<GameMode>(initialMode);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');
  const [gameState, setGameState] = useState<XiangqiState>(() =>
    initCoTuongGame(initialMode, aiDifficulty, params.p1Name, params.p2Name)
  );
  const [undoStack, setUndoStack] = useState<XiangqiState[]>([]);
  const [turnTimeRemaining, setTurnTimeRemaining] = useState(turnTimeLimit);
  const timeoutHandled = useRef(false);
  const turnKey = `${gameState.currentTurn}:${gameState.history.length}:${gameState.phase}`;
  const lastTurnKey = useRef(turnKey);

  const [selectedCoord, setSelectedCoord] = useState<XiangqiCoord | null>(null);
  const [validDestinations, setValidDestinations] = useState<XiangqiCoord[]>([]);

  const [userElo, setUserElo] = useState<number>(1200);
  const [eloDelta, setEloDelta] = useState<number | null>(null);
  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);
  const [showReviewModal, setShowReviewModal] = useState<boolean>(false);
  const [matchReport, setMatchReport] = useState<MatchAnalysisReport | null>(null);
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
    loadPlayerElo('cotuong').then(setUserElo);
  }, []);

  // Mỗi nước đi hợp lệ bắt đầu lại đồng hồ của lượt mới.
  useEffect(() => {
    if (lastTurnKey.current !== turnKey) {
      lastTurnKey.current = turnKey;
      timeoutHandled.current = false;
      setTurnTimeRemaining(turnTimeLimit);
    }
  }, [turnKey, turnTimeLimit]);

  useEffect(() => {
    if (showLobby || gameState.phase !== 'playing') return;
    const interval = setInterval(() => {
      setTurnTimeRemaining((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [showLobby, gameState.phase, turnKey]);

  const handleGameOver = useCallback(async (finalState: XiangqiState) => {
    hapticSuccess();
    playSfx('bell');

    const redMaterial = getMaterialScore(finalState.board, 'red');
    const isDraw = !finalState.winner;

    if (mode === 'pve') {
      const result: 'win' | 'lose' | 'draw' = isDraw
        ? 'draw'
        : finalState.winner?.id === 'player_red'
          ? 'win'
          : 'lose';
      const currentElo = await loadPlayerElo('cotuong');
      const delta = calculateEloChange(currentElo, 1300, result);
      const newElo = Math.max(100, currentElo + delta);

      setUserElo(newElo);
      setEloDelta(delta);
      await savePlayerElo('cotuong', newElo);
      await addMatchRecord({
        id: `match_${Date.now()}`,
        gameType: 'cotuong',
        date: new Date().toLocaleDateString('vi-VN'),
        result,
        playerScore: Math.round(redMaterial / 100),
        opponentName: `Bot ${aiDifficulty}`,
        eloChange: delta,
      });
    } else {
      setEloDelta(null);
    }

    const isWinner = finalState.winner ? !finalState.winner.isAI : false;
    const report = generatePostMatchReport(
      'cotuong',
      finalState.history.length,
      isWinner,
      Math.round(redMaterial / 100)
    );
    setMatchReport(report);
    setShowGameOverModal(true);
  }, [mode, aiDifficulty]);

  useEffect(() => {
    if (turnTimeRemaining !== 0 || showLobby || gameState.phase !== 'playing' || timeoutHandled.current) return;
    timeoutHandled.current = true;
    const losingSide = gameState.currentTurn;
    const winningSide: XiangqiSide = losingSide === 'red' ? 'black' : 'red';
    const finalState: XiangqiState = {
      ...gameState,
      phase: 'ended',
      winner: gameState.players[winningSide],
      winReason: 'timeout',
    };
    setSelectedCoord(null);
    setValidDestinations([]);
    setGameState(finalState);
    if (isOnlineMode && matchKey && losingSide === mySide) {
      void publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE',
        senderName: myRole === 'host' ? params.p1Name || 'Chủ Phòng' : params.p2Name || 'Khách Mời',
        data: { timeoutSide: losingSide },
      });
    }
    void handleGameOver(finalState);
  }, [turnTimeRemaining, showLobby, gameState, isOnlineMode, matchKey, mySide, myRole, params.p1Name, params.p2Name, handleGameOver]);

  const handleRestartMatch = (
    m: GameMode = mode,
    diff: AIDifficulty = aiDifficulty,
    firstPlayerIndex: 0 | 1 = 0
  ) => {
    if (isOnlineMode) {
      rematch.request();
      return;
    }
    setShowGameOverModal(false);
    setEloDelta(null);
    setSelectedCoord(null);
    setValidDestinations([]);
    setUndoStack([]);
    const nextState = initCoTuongGame(m, diff, params.p1Name, params.p2Name);
    if (m === 'pvp_local') nextState.currentTurn = firstPlayerIndex === 0 ? 'red' : 'black';
    setGameState(nextState);
    timeoutHandled.current = false;
    setTurnTimeRemaining(turnTimeLimit);
  };

  const handleUndo = () => {
    if (isOnlineMode || gameState.phase === 'ended' || undoStack.length === 0) return;

    hapticLight();
    playSfx('click');

    if (mode === 'pve') {
      // Lùi về đúng lượt người chơi (Quân Đỏ) gần nhất
      let idx = undoStack.length - 1;
      while (idx > 0 && undoStack[idx].currentTurn !== 'red') {
        idx--;
      }
      const restored = undoStack[idx];
      if (restored && restored.currentTurn === 'red') {
        setGameState(restored);
        setUndoStack(undoStack.slice(0, idx));
        setSelectedCoord(null);
        setValidDestinations([]);
      }
      return;
    }

    const restored = undoStack[undoStack.length - 1];
    setGameState(restored);
    setUndoStack(undoStack.slice(0, -1));
    setSelectedCoord(null);
    setValidDestinations([]);
  };

  const handleResign = () => {
    if (gameState.phase === 'ended') return;
    const resigningSide: XiangqiSide = isOnlineMode
      ? mySide
      : mode === 'pve'
        ? 'red'
        : gameState.currentTurn;
    const winningSide: XiangqiSide = resigningSide === 'red' ? 'black' : 'red';

    const finalState: XiangqiState = {
      ...gameState,
      phase: 'ended',
      winner: gameState.players[winningSide],
      winReason: 'resign',
    };

    setSelectedCoord(null);
    setValidDestinations([]);
    setGameState(finalState);

    if (isOnlineMode && matchKey) {
      void publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE',
        senderName:
          myRole === 'host' ? params.p1Name || 'Chủ Phòng' : params.p2Name || 'Khách Mời',
        data: { resignSide: resigningSide },
      });
    }

    void handleGameOver(finalState);
  };

  // Lắng nghe nước đi Online / LAN
  useEffect(() => {
    if (!isOnlineMode || !matchKey) return;
    const unsub = subscribeToRoom(matchKey, (msg) => {
      if (msg.senderId === getLocalDeviceId() || room.receive(msg)) return;

      if (msg.type === 'GAME_MOVE' && msg.data) {
        if (msg.data.timeoutSide === 'red' || msg.data.timeoutSide === 'black') {
          const winningSide: XiangqiSide = msg.data.timeoutSide === 'red' ? 'black' : 'red';
          setGameState((prev) => {
            if (prev.phase === 'ended') return prev;
            const ended: XiangqiState = {
              ...prev,
              phase: 'ended',
              winner: prev.players[winningSide],
              winReason: 'timeout',
            };
            void handleGameOver(ended);
            return ended;
          });
          return;
        }
        if (msg.data.resignSide) {
          const winningSide: XiangqiSide = msg.data.resignSide === 'red' ? 'black' : 'red';
          setGameState((prev) => {
            if (prev.phase === 'ended') return prev;
            const ended: XiangqiState = {
              ...prev,
              phase: 'ended',
              winner: prev.players[winningSide],
              winReason: 'resign',
            };
            void handleGameOver(ended);
            return ended;
          });
          return;
        }

        const { from, to } = msg.data;
        setGameState((prevState) => {
          if (prevState.phase === 'ended') return prevState;
          const nextState = executeXiangqiMove(prevState, from, to);
          if (nextState === prevState) return prevState;

          if (nextState.isCheck || nextState.lastMove?.captured) {
            hapticHeavy();
            playSfx('cannon');
          } else {
            hapticMedium();
            playSfx('stone');
          }
          if (nextState.phase === 'ended') {
            void handleGameOver(nextState);
          }
          return nextState;
        });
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

  const handlePointPress = (coord: XiangqiCoord) => {
    if (gameState.phase === 'ended') return;

    const currentTurn = gameState.currentTurn;
    const activePlayer = gameState.players[currentTurn];
    if (activePlayer.isAI) return;

    if (isOnlineMode && currentTurn !== mySide) {
      hapticWarning();
      return;
    }

    const pieceAtCoord = gameState.board[coord.row][coord.col];

    // 1. Chạm vào quân cùng phe -> chọn quân và hiển thị các nước hợp lệ
    if (pieceAtCoord && pieceAtCoord.side === currentTurn) {
      hapticLight();
      playSfx('click');
      setSelectedCoord(coord);
      setValidDestinations(getLegalMovesForPiece(gameState.board, coord));
      return;
    }

    // 2. Chạm vào ô đích hợp lệ -> thực hiện nước đi
    if (selectedCoord) {
      const isTarget = validDestinations.some(
        (d) => d.row === coord.row && d.col === coord.col
      );

      if (isTarget) {
        const fromCoord = { ...selectedCoord };
        const toCoord = { ...coord };
        const nextState = executeXiangqiMove(gameState, fromCoord, toCoord);
        if (nextState === gameState) return;

        if (!isOnlineMode) {
          setUndoStack((prev) => [...prev, gameState]);
        }
        setSelectedCoord(null);
        setValidDestinations([]);
        setGameState(nextState);

        if (isOnlineMode && matchKey) {
          void publishRealtimeMessage(matchKey, {
            type: 'GAME_MOVE',
            senderName:
              myRole === 'host' ? params.p1Name || 'Chủ Phòng' : params.p2Name || 'Khách Mời',
            data: { from: fromCoord, to: toCoord },
          });
        }

        if (nextState.isCheck || nextState.lastMove?.captured) {
          hapticHeavy();
          playSfx('cannon');
        } else {
          hapticMedium();
          playSfx('stone');
        }

        if (nextState.phase === 'ended') {
          void handleGameOver(nextState);
        }
      } else {
        setSelectedCoord(null);
        setValidDestinations([]);
      }
    }
  };

  // Vòng lặp nước đi của Bot AI
  useEffect(() => {
    if (showLobby || gameState.phase === 'ended' || gameState.winner) return;

    const activePlayer = gameState.players[gameState.currentTurn];
    if (!activePlayer.isAI) return;

    const timer = setTimeout(() => {
      const bestMove = getBestXiangqiMove(
        gameState,
        activePlayer.aiDifficulty || aiDifficulty
      );

      if (bestMove) {
        setUndoStack((prev) => [...prev, gameState]);
        const nextState = executeXiangqiMove(gameState, bestMove.from, bestMove.to);
        setGameState(nextState);

        if (nextState.isCheck) {
          hapticHeavy();
          playSfx('cannon');
          setActiveEmote({
            senderName: activePlayer.name,
            emoji: '⚡',
            text: 'Chiếu tướng! Cẩn thận đường lui!',
            align: 'right',
          });
        } else if (nextState.lastMove?.captured) {
          hapticMedium();
          playSfx('cannon');
        } else {
          hapticLight();
          playSfx('stone');
        }

        if (nextState.phase === 'ended') {
          void handleGameOver(nextState);
        }
      }
    }, 350);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLobby, gameState.currentTurn, gameState.phase, gameState.history.length]);

  const currentTurnPlayer = gameState.players[gameState.currentTurn];
  const isAiTurn = currentTurnPlayer.isAI && gameState.phase === 'playing';
  const redMaterial = getMaterialScore(gameState.board, 'red');
  const blackMaterial = getMaterialScore(gameState.board, 'black');

  const renderActionBanner = () => {
    if (gameState.phase === 'ended') {
      const reasonLabel =
        gameState.winReason === 'checkmate'
          ? 'CHIẾU BÍ'
          : gameState.winReason === 'stalemate'
            ? 'HẾT NƯỚC ĐI'
            : gameState.winReason === 'resign'
              ? 'XIN THUA'
              : gameState.winReason === 'timeout'
                ? 'HẾT GIỜ'
              : 'HÒA CỜ';
      return (
        <View style={[styles.banner, { backgroundColor: 'rgba(245, 158, 11, 0.16)', borderColor: '#F59E0B' }]}>
          <Ionicons name="trophy" size={18} color="#D97706" />
          <Text style={[styles.bannerText, { color: '#D97706' }]}>
            {gameState.winner
              ? `${reasonLabel} • ${gameState.winner.name} CHIẾN THẮNG!`
              : 'VÁN CỜ KẾT THÚC HÒA!'}
          </Text>
        </View>
      );
    }

    if (gameState.isCheck) {
      return (
        <View style={[styles.banner, { backgroundColor: 'rgba(239, 68, 68, 0.16)', borderColor: '#EF4444' }]}>
          <Ionicons name="warning" size={18} color="#DC2626" />
          <Text style={[styles.bannerText, { color: '#DC2626' }]}>
            CHIẾU TƯỚNG! • {gameState.lastMove?.notation || 'Bảo vệ Tướng ngay'}
          </Text>
        </View>
      );
    }

    if (gameState.lastMove) {
      return (
        <View style={[styles.banner, { backgroundColor: 'rgba(185, 28, 28, 0.1)', borderColor: '#B91C1C' }]}>
          <Ionicons name="swap-horizontal" size={16} color="#B91C1C" />
          <Text style={[styles.bannerText, { color: '#B91C1C' }]} numberOfLines={1}>
            Vừa đi: {gameState.lastMove.notation}
          </Text>
        </View>
      );
    }

    return (
      <View style={[styles.banner, { backgroundColor: 'rgba(59, 130, 246, 0.14)', borderColor: '#3B82F6' }]}>
        <Ionicons name="information-circle-outline" size={18} color="#2563EB" />
        <Text style={[styles.bannerText, { color: '#2563EB' }]}>
          {`LƯỢT ${currentTurnPlayer.name.toUpperCase()} • CHẠM QUÂN ĐỂ ĐI`}
        </Text>
      </View>
    );
  };

  if (showLobby) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <GameSetupLobbyView
          gameType="cotuong"
          enableTurnOrderGame
          title="CỜ TƯỚNG CỔ ĐIỂN"
          subtitle="Sở Hà Hán Giới • 32 Quân Trí Tuệ"
          themeColor="#B91C1C"
          iconName="shield"
          selectedMode={mode}
          onSelectMode={setMode}
          selectedDifficulty={aiDifficulty}
          onSelectDifficulty={setAiDifficulty}
          userElo={userElo}
          selectedTurnTime={turnTimeLimit}
          onSelectTurnTime={setTurnTimeLimit}
          difficultyDescriptions={{
            beginner: 'Bot đi cờ cơ bản, chỉ ưu tiên ăn quân trước mắt, phù hợp cho người mới làm quen mặt quân.',
            intermediate: 'Alpha-Beta 2 nước kèm bảng vị trí Pháo đầu - Mã nhập trung lộ.',
            expert: 'Alpha-Beta 3 nước có sắp xếp bắt quân MVV-LVA: biết điều Xe chiếm lộ mở và gài thế Pháo lồng.',
            nightmare: 'Alpha-Beta 4 nước (Tướng Kỳ): tính toán sâu các đòn chiếu rút, thí quân đoạt thế và ép bí.',
            adaptive: 'AI Tự Học Thích Ứng: tự tăng độ sâu tính toán từ trung cuộc đến tàn cuộc theo nhịp đấu.',
          }}
          rulesSummary={{
            objective: 'Chiếu bí (chiếu không còn đường hóa giải) hoặc làm đối phương hết nước đi hợp lệ để giành thắng lợi.',
            keyRules: [
              'Quân Đỏ (hàng dưới) đi trước, quân Đen đi sau trên bàn 9 cột × 10 hàng chia cắt bởi Sông Sở Hà - Hán Giới.',
              'Tướng & Sĩ chỉ đi trong Cửu Cung; hai Tướng tuyệt đối không được đối mặt trực tiếp trên cùng một cột trống (Lộ mặt Tướng).',
              'Tượng đi chéo 2 ô và không qua sông (bị cản nếu có quân ở giữa); Mã đi chữ Nhật (bị cản chân nếu sát cạnh có quân).',
              'Xe đi thẳng ngang dọc không giới hạn; Pháo đi giống Xe nhưng khi ăn quân phải nhảy qua đúng 1 quân làm ngòi.',
              'Tốt chỉ đi thẳng 1 bước trước khi qua sông; sau khi qua sông có thể đi thẳng hoặc ngang 1 bước.',
            ],
            proTip: 'Khai cuộc kinh điển Pháo đầu (Pháo 2 bình 5) kết hợp nhảy Mã trong và xuất Xe nhanh giúp làm chủ trung lộ!',
          }}
          onStartGame={(firstPlayerIndex = 0) => {
            handleRestartMatch(mode, aiDifficulty, firstPlayerIndex);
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
        gameType="cotuong"
        title="CỜ TƯỚNG CỔ ĐIỂN"
        subtitle={
          isOnlineMode
            ? `Phòng #${params.pin} • ${myRole === 'host' ? 'Bạn: Quân Đỏ (Đi Trước)' : 'Bạn: Quân Đen'}`
            : 'Sở Hà Hán Giới • Đấu Trí Kinh Điển'
        }
        showBack={true}
        onBack={
          isOnlineMode
            ? room.leave
            : isRoomMode
              ? () => safeGoBack('/multiplayer')
              : () => setShowLobby(true)
        }
        rightElement={
          isOnlineMode ? (
            <ChatButton
              onPress={() => {
                room.setChatOpen(true);
                setShowChatModal(true);
              }}
              isChatOpen={showChatModal}
              roomUnread={room.unread}
            />
          ) : undefined
        }
      />
      {isOnlineMode && <RematchButton rematch={rematch} />}

      {!isOnlineMode && (
        <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#B91C1C', backgroundColor: 'rgba(185, 28, 28, 0.08)' }]}
              onPress={() => setShowLobby(true)}
            >
              <Ionicons name="book-outline" size={16} color="#B91C1C" />
              <Text style={[styles.actionBtnText, { color: '#B91C1C', fontWeight: 'bold' }]}>Luật & Cài đặt</Text>
            </TouchableOpacity>

            <View style={styles.segmentedGroup}>
              <TouchableOpacity
                style={[styles.segBtn, mode === 'pve' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('pve');
                  handleRestartMatch('pve', aiDifficulty);
                }}
              >
                <Text style={[styles.segText, mode === 'pve' && styles.segTextActive]}>Đấu Bot</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segBtn, mode === 'pvp_local' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('pvp_local');
                  handleRestartMatch('pvp_local', aiDifficulty);
                }}
              >
                <Text style={[styles.segText, mode === 'pvp_local' && styles.segTextActive]}>2 Người</Text>
              </TouchableOpacity>
            </View>

            {mode === 'pve' && (
              <View style={styles.segmentedGroup}>
                {(['beginner', 'intermediate', 'expert', 'nightmare', 'adaptive'] as AIDifficulty[]).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.segBtn, aiDifficulty === d && { backgroundColor: '#B91C1C' }]}
                    onPress={() => {
                      setAiDifficulty(d);
                      handleRestartMatch(mode, d);
                    }}
                  >
                    <Text style={[styles.segText, aiDifficulty === d && styles.segTextActive]}>
                      {d === 'beginner'
                        ? 'Dễ'
                        : d === 'intermediate'
                          ? 'Khá'
                          : d === 'expert'
                            ? 'Cao Thủ'
                            : d === 'nightmare'
                              ? 'Kỳ Thánh'
                              : 'Tự Học'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.actionBtn,
                { borderColor: theme.colors.border, opacity: undoStack.length === 0 || isAiTurn ? 0.45 : 1 },
              ]}
              disabled={undoStack.length === 0 || isAiTurn || gameState.phase === 'ended'}
              onPress={handleUndo}
            >
              <Ionicons name="arrow-undo" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Đi lại</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}
              onPress={() => setShowEmoteModal(true)}
            >
              <Ionicons name="happy-outline" size={16} color="#D97706" />
              <Text style={[styles.actionBtnText, { color: '#D97706', fontWeight: 'bold' }]}>Biểu Cảm</Text>
            </TouchableOpacity>

            <ChatButton
              onPress={() => {
                room.setChatOpen(true);
                setShowChatModal(true);
              }}
              isChatOpen={showChatModal}
              borderColor="#2563EB"
            />

            {gameState.phase === 'playing' && gameState.history.length > 0 && (
              <TouchableOpacity
                style={[styles.actionBtn, { borderColor: '#EF4444' }]}
                onPress={handleResign}
              >
                <Ionicons name="flag-outline" size={15} color="#EF4444" />
                <Text style={[styles.actionBtnText, { color: '#EF4444' }]}>Xin thua</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => handleRestartMatch(mode, aiDifficulty)}
            >
              <Ionicons name="refresh" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Ván mới</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      )}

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

      <ScrollView contentContainerStyle={styles.mainScroll} showsVerticalScrollIndicator={false}>
        {/* Thẻ trạng thái 2 kỳ thủ */}
        <View style={styles.playerStatusBar}>
          <View
            style={[
              styles.playerCard,
              gameState.currentTurn === 'red' && styles.playerCardActiveRed,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <View style={[styles.pieceBadge, { backgroundColor: '#DC2626' }]}>
              <Text style={styles.pieceBadgeText}>帥</Text>
            </View>
            <View style={styles.playerInfo}>
              <View style={styles.nameRow}>
                <Text style={[styles.playerNameText, { color: theme.colors.text }]} numberOfLines={1}>
                  {gameState.players.red.name}
                </Text>
                <Text style={styles.rankBadgeText}>{getRankTier(userElo).badge}</Text>
              </View>
              <Text style={[styles.clockText, gameState.currentTurn === 'red' && turnTimeRemaining <= 10 && styles.clockTextUrgent]}>
                {gameState.currentTurn === 'red' ? '⏱ ' : ''}{formatClock(gameState.currentTurn === 'red' ? turnTimeRemaining : turnTimeLimit)}
              </Text>
              <Text style={[styles.materialText, { color: '#DC2626' }]}>
                Lực: {Math.round(redMaterial / 100)}đ • Ăn {gameState.capturedByRed.length}
              </Text>
            </View>
          </View>

          <View style={styles.vsBadge}>
            <Text style={styles.vsText}>VS</Text>
          </View>

          <View
            style={[
              styles.playerCard,
              gameState.currentTurn === 'black' && styles.playerCardActiveBlack,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <View style={[styles.pieceBadge, { backgroundColor: '#1F2937' }]}>
              <Text style={styles.pieceBadgeText}>將</Text>
            </View>
            <View style={styles.playerInfo}>
              <Text style={[styles.playerNameText, { color: theme.colors.text }]} numberOfLines={1}>
                {gameState.players.black.name}
              </Text>
              <Text style={[styles.clockText, gameState.currentTurn === 'black' && turnTimeRemaining <= 10 && styles.clockTextUrgent]}>
                {gameState.currentTurn === 'black' ? '⏱ ' : ''}{formatClock(gameState.currentTurn === 'black' ? turnTimeRemaining : turnTimeLimit)}
              </Text>
              <Text style={[styles.materialText, { color: theme.colors.textSecondary }]}>
                Lực: {Math.round(blackMaterial / 100)}đ • Ăn {gameState.capturedByBlack.length}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.bannerContainer}>{renderActionBanner()}</View>

        <SmartAICoachBar
          evaluation={evaluateCoTuongGame(gameState)}
          playerName="Bạn"
          isAdaptiveMode={aiDifficulty === 'adaptive'}
        />

        <CoTuongBoardView
          state={gameState}
          selectedCoord={selectedCoord}
          validDestinations={validDestinations}
          onPointPress={handlePointPress}
          disabled={isAiTurn}
          flipBoard={isOnlineMode && mySide === 'black'}
        />

        {/* Khay quân đã bị ăn */}
        {(gameState.capturedByRed.length > 0 || gameState.capturedByBlack.length > 0) && (
          <View style={[styles.capturedCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.capturedLine, { color: theme.colors.textSecondary }]}>
              <Text style={{ color: '#DC2626', fontWeight: 'bold' }}>Đỏ đã ăn: </Text>
              {gameState.capturedByRed.length > 0
                ? gameState.capturedByRed.map((p) => PIECE_LABELS[p.type].hanBlack).join(' ')
                : 'Chưa có'}
            </Text>
            <Text style={[styles.capturedLine, { color: theme.colors.textSecondary }]}>
              <Text style={{ color: theme.colors.text, fontWeight: 'bold' }}>Đen đã ăn: </Text>
              {gameState.capturedByBlack.length > 0
                ? gameState.capturedByBlack.map((p) => PIECE_LABELS[p.type].hanRed).join(' ')
                : 'Chưa có'}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Modal kết thúc ván cờ */}
      <Modal
        visible={showGameOverModal && !rematch.visible && !room.peerLeft}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGameOverModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <Ionicons name="trophy" size={52} color="#F59E0B" />
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              {gameState.winner ? 'PHÂN ĐỊNH THẮNG BẠI!' : 'VÁN CỜ HÒA!'}
            </Text>
            <Text style={[styles.modalDesc, { color: theme.colors.textSecondary }]}>
              {gameState.winner
                ? `${gameState.winner.name} giành chiến thắng (${
                    gameState.winReason === 'checkmate'
                      ? 'Chiếu bí'
                      : gameState.winReason === 'stalemate'
                        ? 'Đối phương hết nước đi'
                        : gameState.winReason === 'timeout'
                          ? 'Đối phương hết giờ'
                          : 'Đối phương xin thua'
                  }) sau ${gameState.history.length} nước cờ.`
                : 'Hai bên bất phân thắng bại theo luật hòa 60 nước không ăn quân.'}
            </Text>

            {isOnlineMode && <PostMatchChoiceHint />}
            {eloDelta !== null && (
              <View style={styles.eloDeltaBadge}>
                <Text style={styles.eloDeltaText}>
                  Elo Cờ Tướng: {userElo} ({eloDelta >= 0 ? `+${eloDelta}` : eloDelta})
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.modalPrimaryBtn, { backgroundColor: '#B91C1C' }]}
              onPress={() => handleRestartMatch(mode, aiDifficulty)}
            >
              <Text style={styles.modalBtnText}>
                {isOnlineMode ? 'Mời chơi tiếp' : 'Tái Đấu Trận Mới'}
              </Text>
            </TouchableOpacity>

            {matchReport && (
              <TouchableOpacity
                style={[
                  styles.modalSecondaryBtn,
                  { borderColor: theme.colors.primary, backgroundColor: `${theme.colors.primary}12` },
                ]}
                onPress={() => setShowReviewModal(true)}
              >
                <Text style={[styles.modalSecondaryBtnText, { color: theme.colors.primary, fontWeight: 'bold' }]}>
                  📊 Báo Cáo Phân Tích AI ({matchReport.accuracyPercent}%)
                </Text>
              </TouchableOpacity>
            )}

            {mode === 'pvp_local' && (
              <TouchableOpacity
                style={[
                  styles.modalSecondaryBtn,
                  { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.1)' },
                ]}
                onPress={() => setShowPenaltyWheel(true)}
              >
                <Text style={[styles.modalSecondaryBtnText, { color: '#D97706' }]}>
                  🎡 Vòng Quay Hình Phạt Thua Cuộc
                </Text>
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
              <Text style={[styles.modalSecondaryBtnText, { color: theme.colors.text }]}>
                {isOnlineMode ? 'Thoát trận' : 'Thoát về sảnh'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {isOnlineMode && !room.peerLeft && <RematchDialog rematch={rematch} />}

      {matchReport && (
        <SmartMatchReviewModal
          visible={showReviewModal}
          onClose={() => setShowReviewModal(false)}
          report={matchReport}
          gameTitle="Cờ Tướng Cổ Điển"
          winnerName={gameState.winner?.name}
        />
      )}

      <FolkEmoteModal
        visible={showEmoteModal}
        onClose={() => setShowEmoteModal(false)}
        onSelectEmote={(emoji, text) => {
          setActiveEmote({
            senderName: gameState.players[gameState.currentTurn].name,
            emoji,
            text,
            align: gameState.currentTurn === 'red' ? 'left' : 'right',
          });
        }}
      />

      <FolkChatboxModal
        visible={showChatModal && !room.peerLeft}
        online={isOnlineMode ? room : undefined}
        onClose={() => {
          room.setChatOpen(false);
          setShowChatModal(false);
        }}
        myPlayerId={isOnlineMode ? room.userId : 'player_red'}
        myPlayerName={isOnlineMode ? room.myName : gameState.players.red.name}
        myPlayerColor="#DC2626"
        myPlayerBadge={getRankTier(userElo).badge}
        isBotGame={mode === 'pve'}
      />

      <PenaltyWheelModal
        visible={showPenaltyWheel}
        onClose={() => setShowPenaltyWheel(false)}
        loserName={
          gameState.winner
            ? gameState.winner.id === 'player_red'
              ? gameState.players.black.name
              : gameState.players.red.name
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
  controlBar: {
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  configScroll: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  segmentedGroup: {
    flexDirection: 'row',
    backgroundColor: 'rgba(156, 163, 175, 0.14)',
    borderRadius: 10,
    padding: 3,
    gap: 2,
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
    borderRadius: 10,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  speechBubbleWrapper: {
    position: 'absolute',
    top: 108,
    left: 16,
    right: 16,
    zIndex: 90,
  },
  mainScroll: {
    paddingBottom: 24,
  },
  playerStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 8,
  },
  playerCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 8,
  },
  playerCardActiveRed: {
    borderColor: '#DC2626',
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
  },
  playerCardActiveBlack: {
    borderColor: '#374151',
    backgroundColor: 'rgba(55, 65, 81, 0.1)',
  },
  pieceBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceBadgeText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '900',
  },
  playerInfo: {
    flex: 1,
  },
  clockText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#374151',
    fontVariant: ['tabular-nums'],
  },
  clockTextUrgent: {
    fontSize: 22,
    color: '#DC2626',
    fontWeight: '900',
    backgroundColor: 'rgba(220, 38, 38, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  playerNameText: {
    fontSize: 12,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  rankBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
  },
  materialText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  vsBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(156, 163, 175, 0.16)',
  },
  vsText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#6B7280',
  },
  bannerContainer: {
    paddingHorizontal: 14,
    marginBottom: 4,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '800',
    flexShrink: 1,
  },
  capturedCard: {
    marginHorizontal: 14,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  capturedLine: {
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    gap: 10,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  eloDeltaBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  eloDeltaText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#D97706',
  },
  modalPrimaryBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  modalBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '900',
  },
  modalSecondaryBtn: {
    width: '100%',
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  modalSecondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
