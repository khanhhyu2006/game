import { useMatchRoom } from '../../utils/useMatchRoom';
import { MatchDepartureDialog } from '../../components/common/MatchDepartureDialog';
import { useRematch } from '../../utils/useRematch';
import { RematchButton, RematchDialog } from '../../components/common/RematchDialog';
import { PostMatchChoiceHint } from '../../components/common/PostMatchChoiceHint';
/**
 * @file index.tsx (caro)
 * @summary Màn hình thi đấu Cờ Caro (Gomoku / X-O)
 * @description Hỗ trợ đấu Bot 4 cấp độ, Chơi chung 2-4 người (Pass & Play / Split Screen), luật chuẩn Việt Nam, hoàn tác và tính giờ.
 */

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { Header } from '../../components/common/Header';
import { CaroBoardView } from '../../components/caro/CaroBoardView';
import { SplitScreenContainer } from '../../components/common/SplitScreenContainer';
import { GameSetupLobbyView } from '../../components/common/GameSetupLobbyView';
import { FolkEmoteModal } from '../../components/common/FolkEmoteModal';
import { FolkSpeechBubble } from '../../components/common/FolkSpeechBubble';
import { FolkChatboxModal } from '../../components/common/FolkChatboxModal';
import { ChatButton } from '../../components/common/ChatButton';
import { PenaltyWheelModal } from '../../components/common/PenaltyWheelModal';
import { PartyChaosBar } from '../../components/common/PartyChaosBar';
import { CARO_PARTY_CARDS, PartyCard } from '../../types/party';
import { getRankTier } from '../../services/rankService';
import { AIDifficulty, GameMode, Player } from '../../types/game';
import { CaroRule, CaroState, CaroSymbol } from '../../types/caro';
import {
  createInitialCaroState,
  makeCaroMove,
  undoCaroMove,
} from '../../engine/caro/CaroEngine';
import { getBestCaroMove } from '../../engine/caro/CaroAI';
import { hapticHeavy, hapticLight, hapticMedium, hapticSuccess, hapticWarning } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { SmartAICoachBar } from '../../components/common/SmartAICoachBar';
import { SmartMatchReviewModal } from '../../components/common/SmartMatchReviewModal';
import {
  evaluateCaroGame,
  generatePostMatchReport,
  MatchAnalysisReport,
} from '../../services/smartCoachService';
import { calculateEloChange } from '../../services/multiplayerService';
import { addMatchRecord, loadPlayerElo, savePlayerElo } from '../../services/storageService';
import {
  subscribeToRoom,
  publishRealtimeMessage,
  getLocalDeviceId,
} from '../../services/realtimeNetworkService';

/**
 * @component CaroGameScreen
 * @summary Màn hình chính ván cờ Caro
 * @returns {JSX.Element}
 */
export default function CaroGameScreen() {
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
  const room = useMatchRoom(isOnlineMode ? matchKey : undefined,
    (myRole === 'guest' ? params.p2Name : params.p1Name) || (myRole === 'guest' ? 'Khách mời' : 'Chủ phòng'),
    myRole === 'guest');

  const rematch = useRematch('caro', isOnlineMode ? matchKey : undefined, params);
  const myPlayerIndex = myRole === 'host' ? 0 : 1;

  // Cấu hình trận đấu
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');
  const [gridSize, setGridSize] = useState<number>(15);
  const [rule, setRule] = useState<CaroRule>('vietnam_standard');
  const [turnTimeLimit, setTurnTimeLimit] = useState<number>(params.timer ? parseInt(params.timer, 10) : 30);
  const [playerCount, setPlayerCount] = useState<number>(2);

  // Trạng thái bàn cờ
  const [gameState, setGameState] = useState<CaroState>(() =>
    initGame(
      initialMode,
      playerCount,
      aiDifficulty,
      gridSize,
      rule,
      turnTimeLimit,
      params.p1Name,
      params.p2Name
    )
  );

  // Điểm Elo
  const [userElo, setUserElo] = useState<number>(1200);
  const [eloDelta, setEloDelta] = useState<number | null>(null);

  // Trạng thái modal kết thúc & Phân tích AI
  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);
  const [showReviewModal, setShowReviewModal] = useState<boolean>(false);
  const [matchReport, setMatchReport] = useState<MatchAnalysisReport | null>(null);
  const [showLobby, setShowLobby] = useState<boolean>(!isRoomMode);
  const [showEmoteModal, setShowEmoteModal] = useState<boolean>(false);
  const [showChatModal, setShowChatModal] = useState<boolean>(false);
  const [showPenaltyWheel, setShowPenaltyWheel] = useState<boolean>(false);

  // Chế độ Party Chaos & Cờ Chớp 5s
  const [partyModeEnabled, setPartyModeEnabled] = useState<boolean>(false);
  const [speedBlitzActive, setSpeedBlitzActive] = useState<boolean>(false);
  const [partyCards, setPartyCards] = useState<PartyCard[]>(() =>
    CARO_PARTY_CARDS.map((c) => ({ ...c, used: false }))
  );
  const [activeCard, setActiveCard] = useState<PartyCard | null>(null);
  const submittedTurn = useRef<CaroState | null>(null);
  const [doubleTurnsLeft, setDoubleTurnsLeft] = useState<number>(0);
  const [activeEmote, setActiveEmote] = useState<{
    senderName: string;
    emoji: string;
    text: string;
    align: 'left' | 'right';
  } | null>(null);

  // Lắng nghe mạng thời gian thực khi chơi 2 thiết bị
  useEffect(() => {
    if (!isOnlineMode || !matchKey) return;
    const unsub = subscribeToRoom(matchKey, (msg) => {
      if (msg.senderId === getLocalDeviceId() || room.receive(msg)) return;

      if (msg.type === 'GAME_MOVE' && msg.data) {
        const { row, col, action, moveCount } = msg.data;
        setGameState((prevState) => {
          if (prevState.currentPlayerIndex === myPlayerIndex || prevState.winner || prevState.isDraw) {
            return prevState;
          }
          if (action === 'timeout') {
            return moveCount === prevState.moveHistory.length ? {
              ...prevState, currentPlayerIndex: myPlayerIndex, timeRemaining: prevState.turnTimeLimit,
            } : prevState;
          }
          if (moveCount !== prevState.moveHistory.length || !Number.isInteger(row) || !Number.isInteger(col) ||
              !prevState.board[row] || col < 0 || col >= prevState.board[row].length || prevState.board[row][col]) {
            return prevState;
          }
          const nextState = makeCaroMove(prevState, row, col);
          hapticMedium();
          playSfx('stone');
          if (nextState.winner || nextState.isDraw) {
            handleGameOver(nextState);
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

  // Đọc Elo ban đầu
  useEffect(() => {
    loadPlayerElo('caro').then(setUserElo);
  }, []);

  /**
   * @function initGame
   * @summary Khởi tạo danh sách người chơi và trạng thái bàn cờ theo cấu hình
   */
  function initGame(
    m: GameMode,
    pCount: number,
    diff: AIDifficulty,
    size: number,
    r: CaroRule,
    timeLimit: number,
    p1Name?: string,
    p2Name?: string,
    firstPlayerIndex: 0 | 1 = 0
  ): CaroState {
    const symbols = ['X', 'O', 'TRIANGLE', 'SQUARE'];
    const colors = ['#E74C3C', '#3498DB', '#2ECC71', '#F39C12'];
    const players: Player[] = [];

    for (let i = 0; i < pCount; i++) {
      const isAI = m === 'pve' && i > 0;
      const defaultName = i === 0 ? p1Name || 'Người Chơi 1 (X)' : p2Name || 'Người Chơi 2 (O)';
      players.push({
        id: `player_${i}`,
        name: isAI ? `Bot AI (${diff})` : defaultName,
        isAI,
        aiDifficulty: isAI ? diff : undefined,
        color: colors[i],
        symbol: symbols[i],
        score: 0,
        elo: isAI ? 1300 : 1200,
        angle: 0,
      });
    }

    const initialState = createInitialCaroState(size, players, r, timeLimit);
    if (m === 'pvp_local') initialState.currentPlayerIndex = firstPlayerIndex;
    return initialState;
  }

  /**
   * @function handleRestartGame
   * @summary Bắt đầu lại ván cờ mới với cùng cấu hình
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
    setActiveCard(null);
    setDoubleTurnsLeft(0);
    setPartyCards(CARO_PARTY_CARDS.map((c) => ({ ...c, used: false })));
    setGameState(
      initGame(
        mode,
        playerCount,
        aiDifficulty,
        gridSize,
        rule,
        speedBlitzActive ? 5 : turnTimeLimit,
        params.p1Name,
        params.p2Name
      )
    );

  };

  /**
   * @function handleSelectCard
   * @summary Xử lý khi người chơi chọn một thẻ kỹ năng bí mật
   */
  const handleSelectCard = (card: PartyCard) => {
    if (card.used) return;
    if (card.type === 'double_turn') {
      hapticSuccess();
      playSfx('bell');
      setPartyCards((prev) =>
        prev.map((c) => (c.id === card.id ? { ...c, used: true } : c))
      );
      setDoubleTurnsLeft(2);
      setActiveCard(null);
    } else {
      setActiveCard(activeCard?.id === card.id ? null : card);
    }
  };

  /**
   * @function handleCellPress
   * @summary Xử lý khi người chơi bấm vào một ô cờ trên bàn
   */
  const handleCellPress = (row: number, col: number) => {
    const submitted = submittedTurn.current;
    if (submitted?.moveHistory === gameState.moveHistory &&
        submitted.currentPlayerIndex === gameState.currentPlayerIndex) return;
    const curPlayer = gameState.players[gameState.currentPlayerIndex];
    if (curPlayer.isAI) return;

    // Trong chế độ thi đấu trực tuyến 2 thiết bị: chỉ người đến lượt mới được đi
    if (isOnlineMode) {
      if (gameState.currentPlayerIndex !== myPlayerIndex || (turnTimeLimit > 0 && gameState.timeRemaining === 0)) {
        hapticWarning();
        return;
      }
    }

    // Nếu ô đã có quân
    if (gameState.board[row][col] && !activeCard) {
      return;
    }

    // Nếu đang chọn thẻ kỹ năng Party
    if (activeCard) {
      const cellVal = gameState.board[row][col];
      if (activeCard.type === 'bomb_destroy') {
        if (cellVal && cellVal !== curPlayer.symbol) {
          hapticHeavy();
          playSfx('cannon');
          const newBoard = gameState.board.map((r) => [...r]);
          newBoard[row][col] = null;
          setPartyCards((prev) =>
            prev.map((c) => (c.id === activeCard.id ? { ...c, used: true } : c))
          );
          setActiveCard(null);
          setGameState((prev) => ({ ...prev, board: newBoard }));
          return;
        }
      } else if (activeCard.type === 'convert_piece') {
        if (cellVal && cellVal !== curPlayer.symbol) {
          hapticSuccess();
          playSfx('bell');
          const newBoard = gameState.board.map((r) => [...r]);
          newBoard[row][col] = curPlayer.symbol as CaroSymbol;
          setPartyCards((prev) =>
            prev.map((c) => (c.id === activeCard.id ? { ...c, used: true } : c))
          );
          setActiveCard(null);
          setGameState((prev) => ({ ...prev, board: newBoard }));
          return;
        }
      }
    }

    if (partyModeEnabled && !isOnlineMode && doubleTurnsLeft > 1) {
      const cellVal = gameState.board[row][col];
      if (!cellVal) {
        hapticMedium();
        playSfx('pen');
        const newBoard = gameState.board.map((r) => [...r]);
        newBoard[row][col] = curPlayer.symbol as CaroSymbol;
        setDoubleTurnsLeft((prev) => prev - 1);
        setGameState((prev) => ({
          ...prev,
          board: newBoard,
          moveHistory: [
            ...prev.moveHistory,
            {
              row,
              col,
              playerIndex: prev.currentPlayerIndex,
              symbol: curPlayer.symbol as CaroSymbol,
              timestamp: Date.now(),
            },
          ],
        }));
        return;
      }
    }

    setDoubleTurnsLeft(0);
    const nextState = makeCaroMove(gameState, row, col);
    if (nextState === gameState) return;
    submittedTurn.current = gameState;
    setGameState(nextState);

    // Phát nước đi sang thiết bị đối thủ trong trận trực tuyến
    if (isOnlineMode && matchKey) {
      publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE',
        senderName: myRole === 'host' ? params.p1Name || 'Chủ Phòng' : params.p2Name || 'Khách Mời',
        data: { row, col, moveCount: gameState.moveHistory.length },
      });
    }

    // Kiểm tra kết thúc ván
    if (nextState.winner || nextState.isDraw) {
      handleGameOver(nextState);
    }
  };

  /**
   * @function handleUndo
   * @summary Hoàn tác 2 nước cờ (nước bot và nước mình vừa đi)
   */
  const handleUndo = () => {
    if (mode !== 'pve' || gameState.moveHistory.length < 2) return;
    hapticLight();
    playSfx('click');
    // Hoàn tác 2 lần: nước của Bot và nước của người chơi
    let s = undoCaroMove(gameState);
    s = undoCaroMove(s);
    setGameState(s);
  };

  /**
   * @function handleGameOver
   * @summary Xử lý khi có người chiến thắng hoặc hòa cờ
   */
  const handleGameOver = async (finalState: CaroState) => {
    if (finalState.winner) {
      hapticSuccess();
      playSfx('bell');

      // Nếu người chơi thắng Bot trong chế độ PvE -> Tính điểm Elo
      if (mode === 'pve') {
        const isUserWinner = !finalState.winner.isAI;
        const delta = calculateEloChange(userElo, 1300, isUserWinner ? 'win' : 'lose');
        const newElo = Math.max(100, userElo + delta);
        setUserElo(newElo);
        setEloDelta(delta);
        await savePlayerElo('caro', newElo);
        await addMatchRecord({
          id: `match_${Date.now()}`,
          gameType: 'caro',
          date: new Date().toLocaleDateString('vi-VN'),
          result: isUserWinner ? 'win' : 'lose',
          playerScore: 1,
          opponentName: `Bot ${aiDifficulty}`,
          eloChange: delta,
        });
      }
    } else {
      hapticWarning();
    }
    const isWinner = finalState.winner ? !finalState.winner.isAI : false;
    const report = generatePostMatchReport('caro', finalState.moveHistory.length, isWinner, 100);
    setMatchReport(report);
    setShowGameOverModal(true);
  };

  // Vòng lặp phản hồi của Bot AI khi đến lượt bot
  useEffect(() => {
    if (gameState.winner || gameState.isDraw) return;
    const curPlayer = gameState.players[gameState.currentPlayerIndex];

    if (curPlayer.isAI) {
      const timer = setTimeout(() => {
        const bestMove = getBestCaroMove(gameState, curPlayer.aiDifficulty || aiDifficulty);
        if (bestMove) {
          hapticMedium();
          playSfx('pen');
          const nextState = makeCaroMove(gameState, bestMove.row, bestMove.col);
          setGameState(nextState);

          if (nextState.winner || nextState.isDraw) {
            handleGameOver(nextState);
          }
        }
      }, 500);

      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.currentPlayerIndex, gameState.winner, gameState.isDraw]);

  // Bộ đếm thời gian lượt đánh
  useEffect(() => {
    if (room.peerLeft || gameState.winner || gameState.isDraw || turnTimeLimit === 0) return;

    const deadline = Date.now() + gameState.turnTimeLimit * 1000;
    const interval = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setGameState((prev) => {
        if (prev.timeRemaining > 5 && seconds === 5) hapticWarning();
        if (seconds === 0 && !isOnlineMode) {
          hapticWarning();
          return {
            ...prev,
            currentPlayerIndex: (prev.currentPlayerIndex + 1) % prev.players.length,
            timeRemaining: prev.turnTimeLimit,
          };
        }
        return prev.timeRemaining === seconds ? prev : { ...prev, timeRemaining: seconds };
      });
    }, 250);

    return () => clearInterval(interval);
  }, [gameState.currentPlayerIndex, gameState.moveHistory, gameState.turnTimeLimit,
    gameState.winner, gameState.isDraw, turnTimeLimit, isOnlineMode, room.peerLeft]);
  useEffect(() => {
    const { currentPlayerIndex, timeRemaining, winner, isDraw, moveHistory } = gameState;
    if (room.peerLeft || !isOnlineMode || !matchKey || currentPlayerIndex !== myPlayerIndex ||
        !turnTimeLimit || timeRemaining > 0 || winner || isDraw) return;
    const expire = setTimeout(() => {
      const submitted = submittedTurn.current;
      if (submitted?.moveHistory === moveHistory && submitted.currentPlayerIndex === currentPlayerIndex) return;
      submittedTurn.current = gameState;
      setGameState((prev) => ({
        ...prev, currentPlayerIndex: 1 - myPlayerIndex, timeRemaining: prev.turnTimeLimit,
      }));
      void publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE', senderName: (myPlayerIndex === 0 ? params.p1Name : params.p2Name) || 'Kỳ thủ',
        data: { action: 'timeout', moveCount: moveHistory.length },
      });
    }, 0);
    return () => clearTimeout(expire);
  }, [gameState, isOnlineMode, matchKey, myPlayerIndex, params.p1Name, params.p2Name, turnTimeLimit, room.peerLeft]);

  if (showLobby) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <GameSetupLobbyView
          gameType="caro"
          enableTurnOrderGame
          title="CỜ CARO (GOMOKU)"
          subtitle="Gomoku Việt Nam • Luật Tự Do và Chuẩn VN"
          themeColor="#E74C3C"
          iconName="grid"
          selectedMode={mode}
          onSelectMode={(m) => {
            setMode(m);
            setPlayerCount(2);
          }}
          selectedDifficulty={aiDifficulty}
          onSelectDifficulty={setAiDifficulty}
          userElo={userElo}
          difficultyDescriptions={{
            beginner: 'Bot đánh ngẫu nhiên, chỉ biết chặn khi đối phương đã tạo thành công chuỗi 4 quân liền kề.',
            intermediate: 'Heuristic tĩnh: Tấn công tạo chuỗi 3 quân mở, tích cực chặn các chuỗi 3-4 nguy hiểm của đối thủ.',
            expert: 'Minimax độ sâu 3 + Alpha-Beta: Phát hiện và hóa giải các thế cờ bẫy đôi hiểm hóc (3-3, 4-3, 4-4).',
            nightmare: 'Kỳ Thánh Minimax: Kết hợp khai cuộc trung tâm và thuật toán đánh giá thế cờ toàn cục đỉnh cao.',
            adaptive: 'AI Huấn Luyện Thích Ứng: Tự động điều chỉnh độ sâu Minimax theo nhịp đấu và trình độ của kỳ thủ.',
          }}
          rulesSummary={{
            objective: 'Xếp 5 quân liên tiếp hở ít nhất một đầu, hoặc nối từ 6 quân, để thắng theo luật Chuẩn VN mặc định.',
            keyRules: [
              'Hai bên lần lượt đặt 1 quân cờ (X hoặc O) vào một ô trống bất kỳ trên lưới bàn cờ 15x15.',
              'Với tùy chọn Chuẩn VN: Chuỗi 5 quân nếu bị đối thủ chặn ở cả hai đầu sẽ CHƯA THẮNG (phải nối dài thành 6 hoặc mở ít nhất 1 đầu).',
              'Thời gian suy nghĩ mỗi lượt mặc định 30 giây.',
            ],
            proTip: 'Hãy cố gắng tạo thế cờ "hai mang" (nước cờ tạo ra 2 hướng tấn công đồng thời như 3-3 hoặc 4-3) khiến đối thủ không thể phòng thủ cả hai!',
          }}
          onStartGame={(firstPlayerIndex = 0) => {
            setGameState(initGame(mode, playerCount, aiDifficulty, gridSize, rule, turnTimeLimit,
              params.p1Name, params.p2Name, firstPlayerIndex));
            setShowLobby(false);
          }}
          onBackToHome={() => safeGoBack('/')}
        />
      </SafeAreaView>
    );
  }

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        gameType="caro"
        title="CỜ CARO (X-O)"
        subtitle={
          isOnlineMode
            ? `Phòng #${params.pin} • ${myRole === 'host' ? 'Bạn: X (Chủ Phòng 👑)' : 'Bạn: O (Khách Mời ⚔️)'}`
            : `${rule === 'vietnam_standard' ? 'Luật Chuẩn VN' : 'Luật Tự Do'} • Lưới ${gridSize}x${gridSize}`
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
              gameState.currentPlayerIndex === myPlayerIndex
                ? 'rgba(16, 185, 129, 0.15)'
                : 'rgba(245, 158, 11, 0.15)',
            borderWidth: 1.5,
            borderColor:
              gameState.currentPlayerIndex === myPlayerIndex ? '#10B981' : '#F59E0B',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Ionicons
            name={
              gameState.currentPlayerIndex === myPlayerIndex
                ? 'arrow-forward-circle'
                : 'hourglass-outline'
            }
            size={18}
            color={
              gameState.currentPlayerIndex === myPlayerIndex ? '#10B981' : '#F59E0B'
            }
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '900',
              color:
                gameState.currentPlayerIndex === myPlayerIndex ? '#10B981' : '#F59E0B',
            }}
          >
            {gameState.currentPlayerIndex === myPlayerIndex
              ? `⚡ ĐẾN LƯỢT BẠN ĐI NƯỚC (${myRole === 'host' ? 'X' : 'O'})`
              : `⏳ ĐANG CHỜ ĐỐI THỦ ĐI NƯỚC (${myRole === 'host' ? 'O' : 'X'})...`}
          </Text>
        </View>
      )}

      {/* Thanh điều khiển cấu hình nhanh */}
      {!isOnlineMode && (
        <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
            {/* Nút Xem Luật / Đổi Chế Độ */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#E74C3C', backgroundColor: 'rgba(231, 76, 60, 0.1)' }]}
              onPress={() => setShowLobby(true)}
            >
              <Ionicons name="book-outline" size={16} color="#E74C3C" />
              <Text style={[styles.actionBtnText, { color: '#E74C3C', fontWeight: 'bold' }]}>Luật & Cài đặt</Text>
            </TouchableOpacity>

            {/* Nút bật tắt Party Chaos */}
            <TouchableOpacity
              style={[
                styles.actionBtn,
                {
                  borderColor: partyModeEnabled ? '#8B5CF6' : theme.colors.border,
                  backgroundColor: partyModeEnabled ? 'rgba(139, 92, 246, 0.15)' : 'transparent',
                },
              ]}
              onPress={() => {
                hapticMedium();
                setPartyModeEnabled(!partyModeEnabled);
              }}
            >
              <Ionicons
                name={partyModeEnabled ? 'sparkles' : 'sparkles-outline'}
                size={16}
                color={partyModeEnabled ? '#8B5CF6' : theme.colors.text}
              />
              <Text
                style={[
                  styles.actionBtnText,
                  { color: partyModeEnabled ? '#8B5CF6' : theme.colors.text, fontWeight: 'bold' },
                ]}
              >
                Party Kỹ Năng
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

            {/* Chế độ: Đấu máy / 2 Người / 4 Người */}
            <View style={styles.segmentedGroup}>
              <TouchableOpacity
                style={[styles.segBtn, mode === 'pve' && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('pve');
                  setPlayerCount(2);
                  setGameState(initGame('pve', 2, aiDifficulty, gridSize, rule, turnTimeLimit));
                }}
              >
                <Text style={[styles.segText, mode === 'pve' && styles.segTextActive]}>Đấu Bot</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, mode === 'pvp_local' && playerCount === 2 && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('pvp_local');
                  setPlayerCount(2);
                  setGameState(initGame('pvp_local', 2, aiDifficulty, gridSize, rule, turnTimeLimit));
                }}
              >
                <Text style={[styles.segText, mode === 'pvp_local' && playerCount === 2 && styles.segTextActive]}>2 Người</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, playerCount === 4 && { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  setMode('pvp_split');
                  setPlayerCount(4);
                  setGameState(initGame('pvp_split', 4, aiDifficulty, gridSize, rule, turnTimeLimit));
                }}
              >
                <Text style={[styles.segText, playerCount === 4 && styles.segTextActive]}>4 Người</Text>
              </TouchableOpacity>
            </View>

            {/* Cấp độ Bot nếu đang đấu máy */}
            {mode === 'pve' && (
              <View style={styles.segmentedGroup}>
                {(['beginner', 'intermediate', 'expert', 'nightmare', 'adaptive'] as AIDifficulty[]).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.segBtn, aiDifficulty === d && { backgroundColor: theme.colors.secondary }]}
                    onPress={() => {
                      setAiDifficulty(d);
                      setGameState(initGame(mode, playerCount, d, gridSize, rule, turnTimeLimit));
                    }}
                  >
                    <Text style={[styles.segText, aiDifficulty === d && styles.segTextActive]}>
                      {d === 'beginner' ? 'Dễ' : d === 'intermediate' ? 'Vừa' : d === 'expert' ? 'Khó' : d === 'nightmare' ? 'Ác Mộng' : 'Tự Học'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Kích thước bàn cờ: 15, 19, 25 */}
            <View style={styles.segmentedGroup}>
              {[15, 19, 25].map((sz) => (
                <TouchableOpacity
                  key={sz}
                  style={[styles.segBtn, gridSize === sz && { backgroundColor: theme.colors.primary }]}
                  onPress={() => {
                    setGridSize(sz);
                    setGameState(initGame(mode, playerCount, aiDifficulty, sz, rule, turnTimeLimit));
                  }}
                >
                  <Text style={[styles.segText, gridSize === sz && styles.segTextActive]}>{sz}x{sz}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Đổi luật thi đấu: Chuẩn VN / Tự do */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => {
                const newRule: CaroRule = rule === 'vietnam_standard' ? 'free' : 'vietnam_standard';
                setRule(newRule);
                setGameState(initGame(mode, playerCount, aiDifficulty, gridSize, newRule, turnTimeLimit));
              }}
            >
              <Ionicons name="shield-checkmark-outline" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>
                {rule === 'vietnam_standard' ? 'Chuẩn VN' : 'Tự Do'}
              </Text>
            </TouchableOpacity>

            {/* Nút đổi thời gian mỗi lượt: 15s, 30s, Vô hạn */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => {
                const nextTime = turnTimeLimit === 30 ? 15 : turnTimeLimit === 15 ? 0 : 30;
                setTurnTimeLimit(nextTime);
                setGameState(initGame(mode, playerCount, aiDifficulty, gridSize, rule, nextTime));
              }}
            >
              <Ionicons name="timer-outline" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>
                {turnTimeLimit === 0 ? 'Vô hạn' : `${turnTimeLimit}s`}
              </Text>
            </TouchableOpacity>

            {/* Nút Hoàn tác (Undo) khi đấu máy */}
            {mode === 'pve' && (
              <TouchableOpacity
                style={[styles.actionBtn, { borderColor: theme.colors.border }]}
                onPress={handleUndo}
                disabled={gameState.moveHistory.length < 2}
              >
                <Ionicons name="arrow-undo" size={16} color={theme.colors.text} />
                <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Hoàn tác</Text>
              </TouchableOpacity>
            )}

            {/* Nút Ván Mới */}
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

      {/* Thanh Thẻ Kỹ Năng Party Chaos & Cờ Chớp 5s */}
      {partyModeEnabled && (
        <PartyChaosBar
          cards={partyCards}
          activeCardId={activeCard?.id || null}
          onSelectCard={handleSelectCard}
          speedBlitzActive={speedBlitzActive}
          onToggleSpeedBlitz={() => {
            const nextBlitz = !speedBlitzActive;
            setSpeedBlitzActive(nextBlitz);
            const t = nextBlitz ? 5 : 30;
            setTurnTimeLimit(t);
            setGameState((prev) => ({
              ...prev,
              turnTimeLimit: t,
              timeRemaining: t,
            }));
          }}
          targetingPrompt={
            activeCard?.type === 'bomb_destroy'
              ? '💣 Chạm vào quân cờ đối phương để KÍCH NỔ xóa sổ!'
              : activeCard?.type === 'convert_piece'
              ? '✨ Chạm vào quân cờ đối phương để QUY PHỤC đổi màu!'
              : doubleTurnsLeft > 0
              ? `⚡ Đang kích hoạt LƯỢT KÉP: Bạn còn ${doubleTurnsLeft} nước đi liên tiếp!`
              : null
          }
        />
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

      {/* Thông tin lượt đánh & Đồng hồ đếm ngược */}
      <View style={styles.turnIndicatorBar}>
        <View style={styles.playerTurnInfo}>
          <View style={[styles.symbolBadge, { backgroundColor: currentPlayer.color }]}>
            <Text style={styles.symbolBadgeText}>{currentPlayer.symbol}</Text>
          </View>
          <View>
            <Text style={[styles.turnPromptText, { color: theme.colors.text }]}>
              Lượt của: <Text style={{ color: currentPlayer.color, fontWeight: 'bold' }}>{currentPlayer.name}</Text>
            </Text>
            <Text style={styles.rankBadgeText}>{getRankTier(userElo).badge}</Text>
          </View>
        </View>

        {turnTimeLimit > 0 && (
          <View
            style={[
              styles.timerBadge,
              {
                backgroundColor:
                  gameState.timeRemaining <= 5 ? 'rgba(239, 68, 68, 0.2)' : theme.colors.surfaceAlt,
              },
            ]}
          >
            <Ionicons
              name="timer-outline"
              size={16}
              color={gameState.timeRemaining <= 5 ? '#EF4444' : theme.colors.text}
            />
            <Text
              style={[
                styles.timerText,
                { color: gameState.timeRemaining <= 5 ? '#EF4444' : theme.colors.text },
              ]}
            >
              {gameState.timeRemaining}s
            </Text>
          </View>
        )}
      </View>

      {/* Thanh Trợ Lý AI & Đánh Giá Thế Trận Thông Minh */}
      <SmartAICoachBar
        evaluation={evaluateCaroGame(gameState)}
        playerName="Bạn"
        isAdaptiveMode={aiDifficulty === 'adaptive'}
      />

      {/* Vùng Bàn Cờ chính */}
      <View style={styles.boardArea}>
        {mode === 'pvp_split' ? (
          <SplitScreenContainer
            players={gameState.players}
            currentPlayerIndex={gameState.currentPlayerIndex}
          >
            <CaroBoardView
              state={gameState}
              onCellPress={handleCellPress}
              disabled={currentPlayer.isAI}
            />
          </SplitScreenContainer>
        ) : (
          <CaroBoardView
            state={gameState}
            onCellPress={handleCellPress}
            disabled={currentPlayer.isAI}
          />
        )}
      </View>

      {/* Hộp thoại thông báo Thắng / Hòa cờ */}
      <Modal visible={showGameOverModal && !rematch.visible && !room.peerLeft} transparent animationType="fade"
        onRequestClose={() => setShowGameOverModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <Ionicons
              name={gameState.winner ? 'trophy' : 'pause-circle'}
              size={54}
              color={gameState.winner ? '#F59E0B' : theme.colors.textSecondary}
            />

            <Text style={[styles.modalResultTitle, { color: theme.colors.text }]}>
              {gameState.winner ? 'CHIẾN THẮNG KHẢI HOÀN!' : 'HÒA CỜ!'}
            </Text>

            {gameState.winner && (
              <Text style={[styles.modalWinnerName, { color: gameState.winner.color }]}>
                {gameState.winner.name} đã kết liễu trận đấu với chuỗi 5 quân tuyệt đỉnh!
              </Text>
            )}

            {isOnlineMode && <PostMatchChoiceHint />}
            {eloDelta !== null && (
              <View style={styles.eloDeltaBadge}>
                <Text style={styles.eloDeltaText}>
                  Elo: {userElo} ({eloDelta >= 0 ? `+${eloDelta}` : eloDelta})
                </Text>
              </View>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalPrimaryBtn, { backgroundColor: theme.colors.primary }]}
                onPress={() => handleRestartGame()}
              >
                <Ionicons name="play" size={18} color="#FFF" />
                <Text style={styles.modalBtnText}>{isOnlineMode ? 'Mời chơi tiếp' : 'Đấu Lại'}</Text>
              </TouchableOpacity>

              {/* Nút Xem Phân Tích AI Coach */}
              {matchReport && (
                <TouchableOpacity
                  style={[
                    styles.modalSecondaryBtn,
                    { borderColor: theme.colors.primary, backgroundColor: `${theme.colors.primary}12` },
                  ]}
                  onPress={() => setShowReviewModal(true)}
                >
                  <Ionicons name="analytics" size={18} color={theme.colors.primary} />
                  <Text style={[styles.modalSecondaryBtnText, { color: theme.colors.primary, fontWeight: 'bold' }]}>
                    Báo Cáo Phân Tích AI Coach ({matchReport.accuracyPercent}%)
                  </Text>
                </TouchableOpacity>
              )}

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
                <Ionicons name="book-outline" size={18} color={theme.colors.text} />
                <Text style={[styles.modalSecondaryBtnText, { color: theme.colors.text }]}>{isOnlineMode ? 'Thoát trận' : 'Thoát về sảnh'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {isOnlineMode && !room.peerLeft && <RematchDialog rematch={rematch} />}

      {/* Modal Báo Cáo Phân Tích AI Coach */}
      {matchReport && (
        <SmartMatchReviewModal
          visible={showReviewModal}
          onClose={() => setShowReviewModal(false)}
          report={matchReport}
          gameTitle="Cờ Caro (Gomoku)"
          winnerName={gameState.winner?.name}
        />
      )}

      {/* Hộp thoại chọn biểu cảm dân gian */}
      <FolkEmoteModal
        visible={showEmoteModal}
        onClose={() => setShowEmoteModal(false)}
        onSelectEmote={(emoji, text) => {
          setActiveEmote({
            senderName: currentPlayer.name,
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
        myPlayerColor={gameState.players[0]?.color || '#E74C3C'}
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
              : gameState.players[0]?.name || 'Kỳ Thủ 1'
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
  },
  turnIndicatorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  playerTurnInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  symbolBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolBadgeText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  turnPromptText: {
    fontSize: 14,
    fontWeight: '600',
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  timerText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  modalResultTitle: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 12,
  },
  modalWinnerName: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    fontWeight: '600',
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
  modalButtons: {
    marginTop: 20,
    width: '100%',
    gap: 8,
  },
  modalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
  },
  modalBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  modalSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  modalSecondaryBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});
















