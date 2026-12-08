import { useMatchRoom } from '../../utils/useMatchRoom';
import { MatchDepartureDialog } from '../../components/common/MatchDepartureDialog';
import { useRematch } from '../../utils/useRematch';
import { RematchButton, RematchDialog } from '../../components/common/RematchDialog';
import { PostMatchChoiceHint } from '../../components/common/PostMatchChoiceHint';
/**
 * @file index.tsx (coganh)
 * @summary Màn hình chính trò chơi Cờ Gánh Dân Gian Việt Nam
 * @description Trò chơi cờ đối kháng dân gian đỉnh cao trên bàn 5x5, cơ chế Gánh (kẹp giữa) và Vây/Chẹt (bao vây không lối thoát), hỗ trợ Đấu Bot 4 cấp độ và 2 người chơi cùng máy.
 */

import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { Header } from '../../components/common/Header';
import { CoGanhBoardView } from '../../components/coganh/CoGanhBoardView';
import { GameSetupLobbyView } from '../../components/common/GameSetupLobbyView';
import { FolkEmoteModal } from '../../components/common/FolkEmoteModal';
import { FolkSpeechBubble } from '../../components/common/FolkSpeechBubble';
import { FolkChatboxModal } from '../../components/common/FolkChatboxModal';
import { ChatButton } from '../../components/common/ChatButton';
import { PenaltyWheelModal } from '../../components/common/PenaltyWheelModal';
import { getRankTier } from '../../services/rankService';
import { AIDifficulty, GameMode, Player } from '../../types/game';
import { CoGanhCoord, CoGanhState, CoGanhSide } from '../../types/coganh';
import {
  createInitialCoGanhState,
  executeMove,
  getPlayableCoGanhMoves,
} from '../../engine/coganh/CoGanhEngine';
import { getBestCoGanhMove } from '../../engine/coganh/CoGanhAI';
import { hapticHeavy, hapticLight, hapticMedium, hapticSuccess, hapticWarning } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { SmartAICoachBar } from '../../components/common/SmartAICoachBar';
import { SmartMatchReviewModal } from '../../components/common/SmartMatchReviewModal';
import {
  evaluateCoGanhGame,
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
 * @function initCoGanhGame
 * @summary Khởi tạo dữ liệu người chơi và ván cờ gánh ban đầu
 * @param {GameMode} m - Chế độ thi đấu ('pve' hoặc 'pvp_local')
 * @param {AIDifficulty} diff - Cấp độ Bot AI
 * @returns {CoGanhState}
 */
function initCoGanhGame(
  m: GameMode,
  diff: AIDifficulty,
  p1Name?: string,
  p2Name?: string,
  firstPlayerIndex: 0 | 1 = 0
): CoGanhState {
  const isBot = m === 'pve';

  const bluePlayer: Player = {
    id: 'player_blue',
    name: p1Name || 'Kỳ Thủ 1 (Xanh)',
    isAI: false,
    color: '#2563EB',
    symbol: '☵',
    score: 8,
    elo: 1200,
    angle: 0,
  };

  const redPlayer: Player = {
    id: 'player_red',
    name: isBot ? `Bot Kỳ Thánh (${diff})` : p2Name || 'Kỳ Thủ 2 (Đỏ)',
    isAI: isBot,
    aiDifficulty: isBot ? diff : undefined,
    color: '#DC2626',
    symbol: '☲',
    score: 8,
    elo: 1300,
    angle: 180,
  };

  const initialState = createInitialCoGanhState(bluePlayer, redPlayer);
  if (m === 'pvp_local') initialState.currentTurn = firstPlayerIndex === 0 ? 'blue' : 'red';
  return initialState;
}

/**
 * @component CoGanhGameScreen
 * @summary Màn hình chính trận cờ đối kháng Cờ Gánh
 * @returns {JSX.Element}
 */
export default function CoGanhGameScreen() {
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

  const rematch = useRematch('coganh', isOnlineMode ? matchKey : undefined, params);
  const mySide: CoGanhSide = myRole === 'host' ? 'blue' : 'red';

  const [mode, setMode] = useState<GameMode>(initialMode);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');
  const [gameState, setGameState] = useState<CoGanhState>(() =>
    initCoGanhGame(initialMode, aiDifficulty, params.p1Name, params.p2Name)
  );

  // Tọa độ quân cờ đang chọn và các nước đi hợp lệ
  const [selectedCoord, setSelectedCoord] = useState<CoGanhCoord | null>(null);
  const [validDestinations, setValidDestinations] = useState<CoGanhCoord[]>([]);

  // Elo & kết quả trận đấu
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
    loadPlayerElo('coganh' as any).then(setUserElo);
  }, []);

  /**
   * @function handleGameOver
   * @summary Xử lý khi trận cờ kết thúc và cập nhật điểm xếp hạng Elo
   * @param {CoGanhState} finalState - Trạng thái kết thúc
   */
  const handleGameOver = async (finalState: CoGanhState) => {
    hapticSuccess();
    playSfx('bell');

    if (mode === 'pve') {
      const isUserWinner = finalState.winner?.id === 'player_blue';
      const delta = calculateEloChange(userElo, 1300, isUserWinner ? 'win' : 'lose');
      const newElo = Math.max(100, userElo + delta);

      setUserElo(newElo);
      setEloDelta(delta);
      await savePlayerElo('coganh' as any, newElo);
      await addMatchRecord({
        id: `match_${Date.now()}`,
        gameType: 'coganh' as any,
        date: new Date().toLocaleDateString('vi-VN'),
        result: isUserWinner ? 'win' : 'lose',
        playerScore: finalState.blueCount,
        opponentName: `Bot ${aiDifficulty}`,
        eloChange: delta,
      });
    }

    const isWinner = finalState.winner ? !finalState.winner.isAI : false;
    const report = generatePostMatchReport('coganh', finalState.history.length, isWinner, finalState.blueCount);
    setMatchReport(report);
    setShowGameOverModal(true);
  };

  /**
   * @function handleRestartMatch
   * @summary Khởi động lại trận cờ mới
   * @param {GameMode} [m] - Chế độ chơi
   * @param {AIDifficulty} [diff] - Độ khó AI
   */
  const handleRestartMatch = (
    m: GameMode = mode,
    diff: AIDifficulty = aiDifficulty,
    firstPlayerIndex: 0 | 1 = 0,
  ) => {
    if (isOnlineMode) {
      rematch.request();
      return;
    }
    setShowGameOverModal(false);
    setSelectedCoord(null);
    setValidDestinations([]);
    setGameState(initCoGanhGame(m, diff, params.p1Name, params.p2Name, firstPlayerIndex));

  };

  // Lắng nghe nước đi Cờ Gánh và Tái đấu qua mạng thời gian thực
  useEffect(() => {
    if (!isOnlineMode || !matchKey) return;
    const unsub = subscribeToRoom(matchKey, (msg) => {
      if (msg.senderId === getLocalDeviceId() || room.receive(msg)) return;

      if (msg.type === 'GAME_MOVE' && msg.data) {
        const { from, to } = msg.data;
        setGameState((prevState) => {
          if (prevState.phase === 'ended') return prevState;
          const nextState = executeMove(prevState, from, to);
          if (nextState === prevState) return prevState;
          if (nextState.lastMove?.ganhedCoords.length || nextState.lastMove?.vayCoords.length) {
            hapticHeavy();
            playSfx('cannon');
          } else {
            hapticMedium();
            playSfx('stone');
          }
          if (nextState.phase === 'ended') {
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

  /**
   * @function handlePointPress
   * @summary Xử lý khi người chơi chạm vào một giao điểm trên bàn cờ
   * @param {CoGanhCoord} coord - Tọa độ giao điểm được chạm
   */
  const handlePointPress = (coord: CoGanhCoord) => {
    if (gameState.phase === 'ended') return;

    const currentTurn = gameState.currentTurn;
    const activePlayer = gameState.players[currentTurn];
    if (activePlayer.isAI) return;

    // Trong chế độ thi đấu trực tuyến 2 thiết bị: chỉ người đến lượt mới được đi quân
    if (isOnlineMode) {
      if (currentTurn !== mySide) {
        hapticWarning();
        return;
      }
    }

    const pieceAtCoord = gameState.board[coord.row][coord.col];

    // 1. Chạm vào quân cờ của phe mình -> Chọn quân và tìm đường đi
    if (pieceAtCoord === currentTurn) {
      hapticLight();
      playSfx('click');
      setSelectedCoord(coord);
      const moves = getPlayableCoGanhMoves(gameState)
        .filter(({ from }) => from.row === coord.row && from.col === coord.col)
        .map(({ to }) => to);
      setValidDestinations(moves);
      return;
    }

    // 2. Đã có quân được chọn và chạm vào một ô đích hợp lệ -> Thực hiện nước đi!
    if (selectedCoord) {
      const isTarget = validDestinations.some(
        (d) => d.row === coord.row && d.col === coord.col
      );

      if (isTarget) {
        const fromCoord = { ...selectedCoord };
        const toCoord = { ...coord };

        const nextState = executeMove(gameState, selectedCoord, coord);
        setSelectedCoord(null);
        setValidDestinations([]);
        setGameState(nextState);

        // Phát nước đi sang thiết bị đối thủ trong trận trực tuyến
        if (isOnlineMode && matchKey) {
          publishRealtimeMessage(matchKey, {
            type: 'GAME_MOVE',
            senderName: myRole === 'host' ? params.p1Name || 'Chủ Phòng' : params.p2Name || 'Khách Mời',
            data: { from: fromCoord, to: toCoord },
          });
        }

        // Hiệu ứng âm thanh và rung
        if (nextState.lastMove?.ganhedCoords.length || nextState.lastMove?.vayCoords.length) {
          hapticHeavy();
          playSfx('cannon');
        } else {
          hapticMedium();
          playSfx('stone');
        }

        if (nextState.phase === 'ended') {
          handleGameOver(nextState);
        }
      }
    }
  };

  /**
   * @function useEffect (Vòng lặp nước đi của Bot AI)
   * @summary Tự động tính toán và đi quân cho Bot AI với độ trễ tự nhiên 750ms
   */
  useEffect(() => {
    if (gameState.phase === 'ended' || gameState.winner) return;

    const activePlayer = gameState.players[gameState.currentTurn];
    if (activePlayer.isAI) {
      const timer = setTimeout(() => {
        const bestMove = getBestCoGanhMove(
          gameState,
          activePlayer.aiDifficulty || aiDifficulty
        );

        if (bestMove) {
          const nextState = executeMove(gameState, bestMove.from, bestMove.to);
          setGameState(nextState);

          if (nextState.lastMove?.ganhedCoords.length || nextState.lastMove?.vayCoords.length) {
            hapticHeavy();
            playSfx('cannon');
            const botQuotes = [
              { emoji: '🔥', text: 'Tuyệt kỹ Gánh xoay chuyển càn khôn!' },
              { emoji: '😎', text: 'Kỳ thánh xuất chiêu!' },
              { emoji: '⚡', text: 'Bẫy đã sập, không còn đường lui!' },
              { emoji: '💥', text: 'Nước cờ quá hiểm hóc!' },
            ];
            const q = botQuotes[Math.floor(Math.random() * botQuotes.length)];
            setActiveEmote({
              senderName: activePlayer.name,
              emoji: q.emoji,
              text: q.text,
              align: 'right',
            });
          } else {
            hapticLight();
            playSfx('stone');
          }

          if (nextState.phase === 'ended') {
            handleGameOver(nextState);
          }
        }
      }, 750);

      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.currentTurn, gameState.phase, gameState.winner, gameState.turnCount]);

  const currentTurnPlayer = gameState.players[gameState.currentTurn];
  const isAiTurn = currentTurnPlayer.isAI && gameState.phase === 'playing';

  /**
   * @function renderActionBanner
   * @summary Hiển thị thông báo chiến thuật về nước đi vừa diễn ra
   */
  const renderActionBanner = () => {
    if (isAiTurn) {
      return (
        <View style={[styles.banner, { backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: '#F59E0B' }]}>
          <Ionicons name="hardware-chip-outline" size={18} color="#D97706" />
          <Text style={[styles.bannerText, { color: '#D97706' }]}>
            🤖 ĐỐI THỦ ĐANG TÍNH NƯỚC GÁNH & KIỂM SOÁT THẾ TRẬN...
          </Text>
        </View>
      );
    }

    if (gameState.lastMove) {
      const ganhCount = gameState.lastMove.ganhedCoords.length;
      const vayCount = gameState.lastMove.vayCoords.length;

      if (ganhCount > 0 && vayCount > 0) {
        return (
          <View style={[styles.banner, { backgroundColor: 'rgba(239, 68, 68, 0.2)', borderColor: '#DC2626' }]}>
            <Ionicons name="flame" size={18} color="#DC2626" />
            <Text style={[styles.bannerText, { color: '#DC2626' }]}>
              🔥 TUYỆT KỸ! VỪA GÁNH {ganhCount} QUÂN VỪA VÂY {vayCount} QUÂN!
            </Text>
          </View>
        );
      } else if (ganhCount > 0) {
        return (
          <View style={[styles.banner, { backgroundColor: 'rgba(239, 68, 68, 0.18)', borderColor: '#EF4444' }]}>
            <Ionicons name="flash" size={18} color="#EF4444" />
            <Text style={[styles.bannerText, { color: '#EF4444' }]}>
              💥 BÙM! THẾ GÁNH THÀNH CÔNG! ĐÃ THU PHỤC {ganhCount} QUÂN!
            </Text>
          </View>
        );
      } else if (vayCount > 0) {
        return (
          <View style={[styles.banner, { backgroundColor: 'rgba(16, 185, 129, 0.18)', borderColor: '#10B981' }]}>
            <Ionicons name="git-network" size={18} color="#059669" />
            <Text style={[styles.bannerText, { color: '#059669' }]}>
              🕸️ BÍT CỬA THỞ! ĐÃ VÂY CHẸT BẮT GỌN {vayCount} QUÂN!
            </Text>
          </View>
        );
      }
    }

    return (
      <View style={[styles.banner, { backgroundColor: 'rgba(59, 130, 246, 0.15)', borderColor: '#3B82F6' }]}>
        <Ionicons name="information-circle-outline" size={18} color="#3B82F6" />
        <Text style={[styles.bannerText, { color: '#3B82F6' }]}>
          {`LƯỢT CỦA ${currentTurnPlayer.name.toUpperCase()} • CHẠM QUÂN ĐỂ ĐI`}
        </Text>
      </View>
    );
  };

  if (showLobby) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <GameSetupLobbyView
          gameType="coganh"
          enableTurnOrderGame
          title="CỜ GÁNH DÂN GIAN"
          subtitle="Võ Cờ Việt Nam • Tuyệt Kỹ Gánh & Vây"
          themeColor="#059669"
          iconName="shuffle"
          selectedMode={mode}
          onSelectMode={setMode}
          selectedDifficulty={aiDifficulty}
          onSelectDifficulty={setAiDifficulty}
          userElo={userElo}
          difficultyDescriptions={{
            beginner: 'Bot đi quân ngẫu nhiên, chỉ nhận biết và gánh khi có cơ hội kẹp đôi hiển nhiên trước mắt.',
            intermediate: 'Heuristic 1 bước: Tối đa hóa số quân ăn được, đồng thời kiểm tra tránh để lộ sơ hở cho đối thủ gánh ngược.',
            expert: 'Thuật toán Minimax 3 bước kèm tỉa nhánh Alpha-Beta: Chiếm lĩnh ô trung tâm (2,2) và tính toán độ cơ động của hạm đội.',
            nightmare: 'Minimax 4 bước (Kỳ Thánh): Sắp xếp nước đi ưu tiên, giăng bẫy "Mở cờ" nhử đối thủ ăn để phản đòn quét sạch bàn cờ.',
            adaptive: 'AI Huấn Luyện Thích Ứng: Tự động quan sát tương quan quân số, nâng độ sâu Minimax khi bị ép sân.',
          }}
          rulesSummary={{
            objective: 'Thu phục toàn bộ 16 quân cờ trên bàn hoặc dồn đối thủ vào thế bí không còn nước đi hợp lệ.',
            keyRules: [
              'Mỗi bên 8 quân cờ (Xanh vs Đỏ), đi 1 bước theo đường nối thẳng hoặc chéo tới ô trống liền kề.',
              'Tuyệt kỹ GÁNH: Khi bước vào ô giữa 2 quân địch trên cùng 1 đường thẳng, lập tức thu phục cả 2 quân về phe mình.',
              'Thế mở: Nếu đối thủ bỏ trống một điểm để bạn gánh, phải đi nước gánh tại điểm đó.',
              'Tuyệt kỹ VÂY / CHẸT: Khi một cụm quân địch bị bao vây kín mọi đường thoát (không còn ô trống kề cận), toàn bộ cụm quân đó sẽ bị bắt sống.',
            ],
            proTip: 'Ô trung tâm (2,2) và 4 ô quả trám là các vị trí yết hầu chiến lược, kiểm soát chúng sẽ mở ra nhiều hướng gánh đôi và gánh ba!',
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
        gameType="coganh"
        title="CỜ GÁNH DÂN GIAN"
        subtitle={
          isOnlineMode
            ? `Phòng #${params.pin} • ${myRole === 'host' ? 'Bạn: Quân Xanh (Chủ Phòng 👑)' : 'Bạn: Quân Đỏ (Khách Mời ⚔️)'}`
            : 'Võ Cờ Việt Nam • Tuyệt Kỹ Gánh & Vây'
        }
        showBack={true}
        onBack={isOnlineMode ? room.leave : isRoomMode ? () => safeGoBack('/multiplayer') : () => setShowLobby(true)}
        rightElement={isOnlineMode && (
          <ChatButton onPress={() => { room.setChatOpen(true); setShowChatModal(true); }} isChatOpen={showChatModal} roomUnread={isOnlineMode ? room.unread : undefined} />
        )}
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
              gameState.currentTurn === mySide
                ? 'rgba(16, 185, 129, 0.15)'
                : 'rgba(245, 158, 11, 0.15)',
            borderWidth: 1.5,
            borderColor:
              gameState.currentTurn === mySide ? '#10B981' : '#F59E0B',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Ionicons
            name={
              gameState.currentTurn === mySide
                ? 'arrow-forward-circle'
                : 'hourglass-outline'
            }
            size={18}
            color={
              gameState.currentTurn === mySide ? '#10B981' : '#F59E0B'
            }
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '900',
              color:
                gameState.currentTurn === mySide ? '#10B981' : '#F59E0B',
            }}
          >
            {gameState.currentTurn === mySide
              ? `⚡ ĐẾN LƯỢT BẠN ĐI QUÂN (${myRole === 'host' ? 'QUÂN XANH' : 'QUÂN ĐỎ'})`
              : `⏳ ĐANG CHỜ ĐỐI THỦ ĐI QUÂN (${myRole === 'host' ? 'QUÂN ĐỎ' : 'QUÂN XANH'})...`}
          </Text>
        </View>
      )}

      {/* Thanh cấu hình chế độ */}
      {!isOnlineMode && (
        <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
            {/* Nút Xem Luật / Đổi Chế Độ */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#059669', backgroundColor: 'rgba(5, 150, 105, 0.1)' }]}
              onPress={() => setShowLobby(true)}
            >
              <Ionicons name="book-outline" size={16} color="#059669" />
              <Text style={[styles.actionBtnText, { color: '#059669', fontWeight: 'bold' }]}>Luật & Cài đặt</Text>
            </TouchableOpacity>

            {/* Chế độ */}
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

            {/* Cấp độ Bot */}
            {mode === 'pve' && (
              <View style={styles.segmentedGroup}>
                {(['beginner', 'intermediate', 'expert', 'nightmare', 'adaptive'] as AIDifficulty[]).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.segBtn, aiDifficulty === d && { backgroundColor: theme.colors.secondary || '#10B981' }]}
                    onPress={() => {
                      setAiDifficulty(d);
                      handleRestartMatch(mode, d);
                    }}
                  >
                    <Text style={[styles.segText, aiDifficulty === d && styles.segTextActive]}>
                      {d === 'beginner' ? 'Dễ' : d === 'intermediate' ? 'Khá' : d === 'expert' ? 'Cao Thủ' : d === 'nightmare' ? 'Kỳ Thánh' : 'Tự Học'}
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
              <Ionicons name="happy-outline" size={16} color="#D97706" />
              <Text style={[styles.actionBtnText, { color: '#D97706', fontWeight: 'bold' }]}>Biểu Cảm</Text>
            </TouchableOpacity>

            {/* Nút Hộp Thoại Chatbox */}
            <ChatButton
              onPress={() => { room.setChatOpen(true); setShowChatModal(true); }}
              isChatOpen={showChatModal} roomUnread={isOnlineMode ? room.unread : undefined}
              borderColor="#2563EB"
            />

            {/* Nút Ván mới */}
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

      {/* Bảng so kè quân số và lượt đi */}
      <View style={styles.playerStatusBar}>
        {/* Quân Xanh */}
        <View
          style={[
            styles.playerCard,
            gameState.currentTurn === 'blue' && styles.playerCardActiveBlue,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <View style={[styles.pieceDot, { backgroundColor: '#2563EB' }]}>
            <Text style={styles.pieceDotSymbol}>☵</Text>
          </View>
          <View style={styles.playerInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.playerNameText, { color: theme.colors.text }]}>
                {gameState.players.blue.name}
              </Text>
              <Text style={styles.rankBadgeText}>{getRankTier(userElo).badge}</Text>
            </View>
            <Text style={[styles.pieceCountText, { color: '#2563EB' }]}>
              {gameState.blueCount} Quân
            </Text>
          </View>
        </View>

        {/* Huy hiệu VS */}
        <View style={styles.vsBadge}>
          <Text style={styles.vsText}>VS</Text>
        </View>

        {/* Quân Đỏ */}
        <View
          style={[
            styles.playerCard,
            gameState.currentTurn === 'red' && styles.playerCardActiveRed,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <View style={[styles.pieceDot, { backgroundColor: '#DC2626' }]}>
            <Text style={styles.pieceDotSymbol}>☲</Text>
          </View>
          <View style={styles.playerInfo}>
            <Text style={[styles.playerNameText, { color: theme.colors.text }]}>
              {gameState.players.red.name}
            </Text>
            <Text style={[styles.pieceCountText, { color: '#DC2626' }]}>
              {gameState.redCount} Quân
            </Text>
          </View>
        </View>
      </View>

      {/* Biểu ngữ chiến sự */}
      <View style={styles.bannerContainer}>{renderActionBanner()}</View>

      {/* Thanh Trợ Lý AI & Đánh Giá Thế Trận Thông Minh */}
      <SmartAICoachBar
        evaluation={evaluateCoGanhGame(gameState)}
        playerName="Bạn"
        isAdaptiveMode={aiDifficulty === 'adaptive'}
      />

      {/* Bàn Cờ Gánh 5x5 */}
      <CoGanhBoardView
        state={gameState}
        selectedCoord={selectedCoord}
        validDestinations={validDestinations}
        onPointPress={handlePointPress}
        disabled={isAiTurn}
      />

      {/* Hướng dẫn chiến thuật vắn tắt */}
      <View style={[styles.ruleCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Ionicons name="bulb-outline" size={16} color="#F59E0B" />
        <Text style={[styles.ruleText, { color: theme.colors.textSecondary }]}>
          <Text style={{ fontWeight: 'bold' }}>Luật Gánh:</Text> Đi vào giữa 2 quân địch để thu phục cả hai.
          {'\n'}
          <Text style={{ fontWeight: 'bold' }}>Luật Vây:</Text> Bọc kín mọi đường thoát để bắt sống toàn bộ cụm quân!
        </Text>
      </View>

      {/* Modal kết thúc ván cờ */}
      <Modal visible={showGameOverModal && !rematch.visible && !room.peerLeft} transparent animationType="fade"
        onRequestClose={() => setShowGameOverModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <Ionicons name="trophy" size={54} color="#F59E0B" />
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>KỲ THẮNG ĐÃ ĐỊNH!</Text>
            <Text style={[styles.modalDesc, { color: theme.colors.textSecondary }]}>
              {gameState.winner
                ? `${gameState.winner.name} đã thâu tóm toàn bộ trận đồ và giành thắng lợi vang dội!`
                : 'Ván cờ kết thúc!'}
            </Text>

            {isOnlineMode && <PostMatchChoiceHint />}
            {eloDelta !== null && (
              <View style={styles.eloDeltaBadge}>
                <Text style={styles.eloDeltaText}>
                  Elo Cờ Gánh: {userElo} ({eloDelta >= 0 ? `+${eloDelta}` : eloDelta})
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.modalPrimaryBtn, { backgroundColor: theme.colors.primary }]}
              onPress={() => handleRestartMatch(mode, aiDifficulty)}
            >
              <Text style={styles.modalBtnText}>{isOnlineMode ? 'Mời chơi tiếp' : 'Tái Đấu Trận Mới'}</Text>
            </TouchableOpacity>

            {/* Nút Xem Báo Cáo Phân Tích AI Coach */}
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
                style={[styles.modalSecondaryBtn, { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}
                onPress={() => setShowPenaltyWheel(true)}
              >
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

      {/* Modal Báo Cáo Phân Tích AI Coach */}
      {matchReport && (
        <SmartMatchReviewModal
          visible={showReviewModal}
          onClose={() => setShowReviewModal(false)}
          report={matchReport}
          gameTitle="Cờ Gánh Dân Gian"
          winnerName={gameState.winner?.name}
        />
      )}

      {/* Hộp thoại chọn biểu cảm dân gian */}
      <FolkEmoteModal
        visible={showEmoteModal}
        onClose={() => setShowEmoteModal(false)}
        onSelectEmote={(emoji, text) => {
          setActiveEmote({
            senderName: gameState.players[gameState.currentTurn].name,
            emoji,
            text,
            align: gameState.currentTurn === 'blue' ? 'left' : 'right',
          });
        }}
      />

      {/* Khung chatbox giao lưu */}
      <FolkChatboxModal
        visible={showChatModal && !room.peerLeft}
        online={isOnlineMode ? room : undefined}
        onClose={() => { room.setChatOpen(false); setShowChatModal(false); }}
        myPlayerId={isOnlineMode ? room.userId : 'player_blue'}
        myPlayerName={isOnlineMode ? room.myName : (gameState.players.blue.name)}
        myPlayerColor="#2563EB"
        myPlayerBadge={getRankTier(userElo).badge}
        isBotGame={mode === 'pve'}
      />

      {/* Vòng quay hình phạt */}
      <PenaltyWheelModal
        visible={showPenaltyWheel}
        onClose={() => setShowPenaltyWheel(false)}
        loserName={
          gameState.winner
            ? gameState.winner.id === 'player_blue'
              ? gameState.players.red.name
              : gameState.players.blue.name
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
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  rankBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
  },
  playerStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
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
  playerCardActiveBlue: {
    borderColor: '#2563EB',
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    elevation: 3,
  },
  playerCardActiveRed: {
    borderColor: '#DC2626',
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
    elevation: 3,
  },
  pieceDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceDotSymbol: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  playerInfo: {
    flex: 1,
  },
  playerNameText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  pieceCountText: {
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },
  vsBadge: {
    backgroundColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  vsText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#9CA3AF',
  },
  bannerContainer: {
    paddingHorizontal: 16,
    marginBottom: 4,
    alignItems: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    width: '100%',
    maxWidth: 360,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: 'bold',
    flex: 1,
  },
  ruleCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  ruleText: {
    fontSize: 11,
    flex: 1,
    lineHeight: 16,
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











