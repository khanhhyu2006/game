import { useMatchRoom } from '../../utils/useMatchRoom';
import { MatchDepartureDialog } from '../../components/common/MatchDepartureDialog';
import { useRematch } from '../../utils/useRematch';
import { RematchButton, RematchDialog } from '../../components/common/RematchDialog';
import { PostMatchChoiceHint } from '../../components/common/PostMatchChoiceHint';
/**
 * @file index.tsx (battleship)
 * @summary Màn hình trận chiến Bắn Thuyền (Hải Chiến / Battleship)
 * @description Quản lý giai đoạn dàn quân bí mật, tự động xếp tàu ngẫu nhiên, pháo kích đối kháng, bắn trúng được bắn tiếp và AI bản đồ xác suất.
 */

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { Header } from '../../components/common/Header';
import { BattleshipBoardView } from '../../components/battleship/BattleshipBoardView';
import { FleetPlacementView } from '../../components/battleship/FleetPlacementView';
import { GameSetupLobbyView } from '../../components/common/GameSetupLobbyView';
import { FolkEmoteModal } from '../../components/common/FolkEmoteModal';
import { FolkSpeechBubble } from '../../components/common/FolkSpeechBubble';
import { FolkChatboxModal } from '../../components/common/FolkChatboxModal';
import { ChatButton } from '../../components/common/ChatButton';
import { PenaltyWheelModal } from '../../components/common/PenaltyWheelModal';
import { PartyChaosBar } from '../../components/common/PartyChaosBar';
import { BATTLESHIP_PARTY_CARDS, PartyCard } from '../../types/party';
import { getRankTier } from '../../services/rankService';
import { AIDifficulty, GameMode, Player } from '../../types/game';
import { BattleshipState, Ship } from '../../types/battleship';
import {
  autoPlaceFleet,
  createInitialBattleshipState,
  isFleetComplete,
  TOTAL_FLEET_COUNT,
  placeShipOnGrid,
  processShot,
  syncShipsGrid,
} from '../../engine/battleship/BattleshipEngine';
import { getBestBattleshipShot } from '../../engine/battleship/BattleshipAI';
import { hapticHeavy, hapticLight, hapticMedium, hapticSuccess, hapticWarning } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { calculateEloChange } from '../../services/multiplayerService';
import { addMatchRecord, loadPlayerElo, savePlayerElo } from '../../services/storageService';
import {
  subscribeToRoom,
  publishRealtimeMessage,
  getLocalDeviceId,
} from '../../services/realtimeNetworkService';

/**
 * @component BattleshipGameScreen
 * @summary Màn hình chính trận Bắn Thuyền
 * @returns {JSX.Element}
 */
export default function BattleshipGameScreen() {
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

  const rematch = useRematch('battleship', isOnlineMode ? matchKey : undefined, params);
  const myPlayerIndex = myRole === 'host' ? 0 : 1;

  const [mode, setMode] = useState<GameMode>(initialMode);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('intermediate');
  const [gameState, setGameState] = useState<BattleshipState>(() =>
    initGame(initialMode, aiDifficulty, params.p1Name, params.p2Name, isOnlineMode)
  );
  const [placingPlayerIndex, setPlacingPlayerIndex] = useState<number>(0);
  const shotFromState = useRef<BattleshipState | null>(null);
  const submittingFleet = useRef(false);
  const [isSubmittingFleet, setIsSubmittingFleet] = useState(false);
  const [fleetError, setFleetError] = useState('');
  const placementIndex = isOnlineMode ? myPlayerIndex : placingPlayerIndex;
  const [showPassDeviceModal, setShowPassDeviceModal] = useState<boolean>(false);

  const [userElo, setUserElo] = useState<number>(1200);
  const [eloDelta, setEloDelta] = useState<number | null>(null);
  const [showGameOverModal, setShowGameOverModal] = useState<boolean>(false);
  const [battleTab, setBattleTab] = useState<'radar' | 'fleet'>('radar');
  const [showLobby, setShowLobby] = useState<boolean>(!isRoomMode);
  const [showEmoteModal, setShowEmoteModal] = useState<boolean>(false);
  const [showChatModal, setShowChatModal] = useState<boolean>(false);
  const [showPenaltyWheel, setShowPenaltyWheel] = useState<boolean>(false);

  // Chế độ Party Kỹ Năng
  const [partyModeEnabled, setPartyModeEnabled] = useState<boolean>(false);
  const [partyCards, setPartyCards] = useState<PartyCard[]>(() =>
    BATTLESHIP_PARTY_CARDS.map((c) => ({ ...c, used: false }))
  );
  const [activeCard, setActiveCard] = useState<PartyCard | null>(null);
  const [radarResultMsg, setRadarResultMsg] = useState<string | null>(null);
  const [activeEmote, setActiveEmote] = useState<{
    senderName: string;
    emoji: string;
    text: string;
    align: 'left' | 'right';
  } | null>(null);

  useEffect(() => {
    loadPlayerElo('battleship').then(setUserElo);
  }, []);

  // Lắng nghe nước đi và tái đấu qua mạng thời gian thực
  useEffect(() => {
    if (!isOnlineMode || !matchKey) return;

    const unsub = subscribeToRoom(matchKey, (msg) => {
      if (msg.senderId === getLocalDeviceId() || room.receive(msg)) return;

      if (msg.type === 'GAME_MOVE' && msg.data) {
        if (msg.data.action === 'fleet_ready') {
          const placements = msg.data.placements;
          if (!Array.isArray(placements) || placements.length !== TOTAL_FLEET_COUNT) return;
          setGameState((prev) => {
            const peerIndex = 1 - myPlayerIndex;
            if (prev.phase !== 'placement' || prev.boards[peerIndex].isFleetReady) return prev;
            let fleet: Ship[] = [];
            for (const placement of placements) {
              if (!Array.isArray(placement)) return prev;
              const [type, row, col, orientation] = placement;
              if (!Number.isInteger(row) || !Number.isInteger(col) ||
                  (orientation !== 'horizontal' && orientation !== 'vertical')) return prev;
              const result = placeShipOnGrid(fleet, type, row, col, orientation, prev.boardSize);
              if (!result.success) return prev;
              fleet = result.newFleet;
            }
            return isFleetComplete(fleet) ? confirmFleet(prev, peerIndex, fleet) : prev;
          });
          return;
        }
        if (msg.data.action !== 'shot') return;
        const { row, col, shotNumber } = msg.data;
        if (!Number.isInteger(row) || !Number.isInteger(col)) return;
        setGameState((prevState) => {
          if (prevState.phase !== 'battle' || prevState.winner || prevState.currentShooterIndex === myPlayerIndex) return prevState;
          const expectedShot = prevState.boards.reduce((total, board) => total + board.hitsCount + board.missesCount, 1);
          if (shotNumber !== expectedShot) return prevState;
          const nextState = processShot(prevState, row, col);
          if (nextState === prevState) return prevState;
          playSfx('cannon');
          if (nextState.lastShotResult?.isHit) {
            hapticHeavy();
          } else {
            hapticLight();
            playSfx('splash');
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
   * @function initGame
   * @summary Khởi tạo hạm đội và trạng thái hải đồ ban đầu
   */
  function initGame(
    m: GameMode,
    diff: AIDifficulty,
    p1Name?: string,
    p2Name?: string,
    online: boolean = false,
    firstPlayerIndex: 0 | 1 = 0
  ): BattleshipState {
    const isBot = m === 'pve';
    const p1: Player = {
      id: 'player_0',
      name: p1Name || (online ? 'Thuyền Trưởng 1 (Host)' : 'Thuyền Trưởng 1'),
      isAI: false,
      color: '#3498DB',
      symbol: '⚓',
      score: 0,
      elo: 1200,
      angle: 0,
    };
    const p2: Player = {
      id: 'player_1',
      name: isBot ? `Đô Đốc Bot (${diff})` : p2Name || (online ? 'Hạm Đội 2 (Guest)' : 'Hạm Đội 2'),
      isAI: isBot && !online,
      aiDifficulty: isBot && !online ? diff : undefined,
      color: '#E74C3C',
      symbol: '☠',
      score: 0,
      elo: 1300,
      angle: 180,
    };

    const state = createInitialBattleshipState([p1, p2], 10);
    if (m === 'pvp_local') {
      state.currentShooterIndex = firstPlayerIndex;
      state.currentTargetIndex = firstPlayerIndex === 0 ? 1 : 0;
    }

    if (isBot) {
      for (const board of state.boards) {
        board.fleet = autoPlaceFleet(state.boardSize);
        board.shipsGrid = syncShipsGrid(board.fleet, state.boardSize);
        board.isFleetReady = board.player.isAI;
      }
    }
    return state;
  }

  function confirmFleet(state: BattleshipState, playerIndex: number, fleet: Ship[]): BattleshipState {
    const boards = state.boards.map((board, index) => index === playerIndex ? {
      ...board, fleet, shipsGrid: syncShipsGrid(fleet, state.boardSize), isFleetReady: true,
    } : board);
    return { ...state, boards, phase: boards.every((board) => board.isFleetReady) ? 'battle' : 'placement' };
  }

  /**
   * @function handleFleetReady
   * @summary Xử lý khi một người chơi xếp xong 8 con tàu và bấm xác nhận vào trận
   * @param {Ship[]} completedFleet - Hạm đội 8 tàu hợp lệ
   */
  const handleFleetReady = async (completedFleet: Ship[]) => {
    if (!isFleetComplete(completedFleet) || (gameState.boards[placementIndex].isFleetReady && !fleetError) ||
        submittingFleet.current) return;
    if (isOnlineMode && matchKey) {
      submittingFleet.current = true;
      setIsSubmittingFleet(true);
      setFleetError('');
      setGameState((prev) => prev.boards[myPlayerIndex].isFleetReady ? prev : confirmFleet(prev, myPlayerIndex, completedFleet));
      const sent = await publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE',
        senderName: gameState.boards[myPlayerIndex].player.name,
        data: {
          action: 'fleet_ready',
          placements: completedFleet.map(({ type, positions, orientation }) =>
            [type, positions[0].row, positions[0].col, orientation]),
        },
      });
      submittingFleet.current = false;
      setIsSubmittingFleet(false);
      if (!sent) {
        setFleetError('Chưa xác nhận được hạm đội. Kiểm tra kết nối rồi gửi lại.');
      }
      return;
    }

    hapticSuccess();
    playSfx(mode === 'pve' || placingPlayerIndex === 1 ? 'cannon' : 'bell');
    setGameState((prev) => confirmFleet(prev, placementIndex, completedFleet));
    if (mode !== 'pve' && placingPlayerIndex === 0) setShowPassDeviceModal(true);
  };
  /**
   * @function handleRestartMatch
   * @summary Bắt đầu lại ván đấu từ giai đoạn dàn quân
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
    submittingFleet.current = false;
    setIsSubmittingFleet(false);
    setFleetError('');
    setShowGameOverModal(false);
    setShowPassDeviceModal(false);
    setPlacingPlayerIndex(0);
    setBattleTab('radar');
    setActiveCard(null);
    setRadarResultMsg(null);
    setEloDelta(null);
    setPartyCards(BATTLESHIP_PARTY_CARDS.map((c) => ({ ...c, used: false })));
    setGameState(initGame(m, diff, params.p1Name, params.p2Name, isOnlineMode, firstPlayerIndex));

  };

  /**
   * @function handleSelectCard
   * @summary Chọn hoặc kích hoạt thẻ bài hỗ trợ hải chiến
   */
  const handleSelectCard = (card: PartyCard) => {
    if (card.used) return;
    if (card.type === 'smoke_screen') {
      hapticSuccess();
      playSfx('bell');
      setPartyCards((prev) =>
        prev.map((c) => (c.id === card.id ? { ...c, used: true } : c))
      );
      setRadarResultMsg('🌫️ Khiên Khói Mù đã bao phủ hạm đội của bạn trong làn sương mù!');
      setActiveCard(null);
    } else {
      setActiveCard(activeCard?.id === card.id ? null : card);
      setRadarResultMsg(null);
    }
  };

  /**
   * @function handleFireShot
   * @summary Thực hiện phát bắn pháo kích vào tọa độ đối thủ trên hải đồ
   * @param {number} row - Chỉ số hàng (0-9)
   * @param {number} col - Chỉ số cột (0-9)
   */
  const handleFireShot = (row: number, col: number) => {
    if (gameState.phase !== 'battle' || gameState.winner || isAiThinking ||
        shotFromState.current === gameState) return;

    const curBoard = gameState.boards[gameState.currentShooterIndex];
    if (curBoard.player.isAI) return;

    // Trong chế độ thi đấu trực tuyến 2 thiết bị: chỉ người có lượt pháo kích mới được bắn
    if (isOnlineMode) {
      if (gameState.currentShooterIndex !== myPlayerIndex) {
        hapticWarning();
        return;
      }
    }

    // Nếu đang chọn thẻ kỹ năng Party
    if (activeCard) {
      if (activeCard.type === 'radar_scan') {
        const targetBoard = gameState.boards[gameState.currentTargetIndex];
        let found = false;
        for (let r = Math.max(0, row - 1); r <= Math.min(gameState.boardSize - 1, row + 1); r++) {
          for (let c = Math.max(0, col - 1); c <= Math.min(gameState.boardSize - 1, col + 1); c++) {
            if (targetBoard.shipsGrid[r][c] === 'ship') {
              found = true;
              break;
            }
          }
        }
        hapticSuccess();
        playSfx('bell');
        setRadarResultMsg(
          found
            ? '📡 RADAR BÁO ĐỘNG: Đã phát hiện bóng tàu chiến trong phạm vi 3x3!'
            : '📡 RADAR BÁO CÁO: Vùng biển 3x3 quanh tọa độ hoàn toàn không có tàu!'
        );
        setPartyCards((prev) =>
          prev.map((c) => (c.id === activeCard.id ? { ...c, used: true } : c))
        );
        setActiveCard(null);
        return;
      } else if (activeCard.type === 'cluster_bomb') {
        hapticHeavy();
        playSfx('cannon');
        setPartyCards((prev) =>
          prev.map((c) => (c.id === activeCard.id ? { ...c, used: true } : c))
        );
        setActiveCard(null);
        // Oanh tạc 4 ô chữ thập
        shotFromState.current = gameState;
        let st = processShot(gameState, row, col, false);
        const offsets = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of offsets) {
          const nr = row + dr;
          const nc = col + dc;
          if (nr >= 0 && nr < gameState.boardSize && nc >= 0 && nc < gameState.boardSize) {
            st = processShot(st, nr, nc, false);
          }
        }
        if (st !== gameState && st.phase === 'battle' && !st.lastShotResult?.isHit) {
          st = {
            ...st,
            currentShooterIndex: gameState.currentTargetIndex,
            currentTargetIndex: (gameState.currentTargetIndex + 1) % gameState.boards.length,
          };
        }
        setGameState(st);
        if (st.phase === 'ended') {
          handleGameOver(st);
        }
        return;
      }
    }

    const nextState = processShot(gameState, row, col);
    if (nextState === gameState) return;
    shotFromState.current = gameState;
    playSfx('cannon');
    setGameState(nextState);

    // Phát tọa độ pháo kích sang thiết bị đối thủ trong trận trực tuyến
    if (isOnlineMode && matchKey) {
      publishRealtimeMessage(matchKey, {
        type: 'GAME_MOVE',
        senderName: myRole === 'host' ? params.p1Name || 'Thuyền Trưởng 1' : params.p2Name || 'Hạm Đội 2',
        data: { action: 'shot', row, col,
          shotNumber: gameState.boards.reduce((total, board) => total + board.hitsCount + board.missesCount, 1) },
      });
    }

    if (nextState.lastShotResult?.isHit) {
      hapticHeavy();
    } else {
      hapticLight();
      playSfx('splash');
    }

    if (nextState.phase === 'ended') {
      handleGameOver(nextState);
    }
  };

  /**
   * @function handleGameOver
   * @summary Xử lý khi trận hải chiến kết thúc và lưu điểm Elo
   * @param {BattleshipState} finalState - Trạng thái kết thúc trận đấu
   */
  const handleGameOver = async (finalState: BattleshipState) => {
    hapticSuccess();
    playSfx('bell');

    if (mode === 'pve') {
      const isUserWinner = finalState.winner?.id === 'player_0';
      const delta = calculateEloChange(userElo, 1300, isUserWinner ? 'win' : 'lose');
      const newElo = Math.max(100, userElo + delta);

      setUserElo(newElo);
      setEloDelta(delta);
      await savePlayerElo('battleship', newElo);
      await addMatchRecord({
        id: `match_${Date.now()}`,
        gameType: 'battleship',
        date: new Date().toLocaleDateString('vi-VN'),
        result: isUserWinner ? 'win' : 'lose',
        playerScore: finalState.boards[0].hitsCount,
        opponentName: `Bot ${aiDifficulty}`,
        eloChange: delta,
      });
    }

    setShowGameOverModal(true);
  };

  /**
   * @function useEffect (Bot AI pháo kích)
   * @summary Vòng lặp bắn pháo kích của Bot AI
   * @description Tự động tính toán tọa độ pháo kích theo thuật toán cấp độ AI, giữ nhịp độ thực tế ~850ms, và tiếp tục bắn nếu bắn trúng.
   */
  useEffect(() => {
    if (gameState.phase !== 'battle' || gameState.winner) {
      return;
    }

    const curBoard = gameState.boards[gameState.currentShooterIndex];
    if (curBoard.player.isAI) {
      const timer = setTimeout(() => {
        const targetBoard = gameState.boards[gameState.currentTargetIndex];
        const shotCoord = getBestBattleshipShot(
          curBoard.radarGrid,
          targetBoard.fleet,
          curBoard.player.aiDifficulty || aiDifficulty
        );

        if (shotCoord) {
          playSfx('cannon');
          const nextState = processShot(gameState, shotCoord.row, shotCoord.col);
          setGameState(nextState);

          if (nextState.lastShotResult?.isHit) {
            hapticHeavy();
            const botQuotes = [
              { emoji: '🔥', text: 'Bắn trúng mục tiêu! Tiếp tục nạp đạn!' },
              { emoji: '🎯', text: 'Hải đồ không thể giấu được ta!' },
              { emoji: '💥', text: 'Pháo kích chính xác!' },
            ];
            const q = botQuotes[Math.floor(Math.random() * botQuotes.length)];
            setActiveEmote({
              senderName: curBoard.player.name,
              emoji: q.emoji,
              text: q.text,
              align: 'right',
            });
          } else {
            hapticLight();
            playSfx('splash');
            // Bot bắn trượt -> chuyển quyền khai hỏa cho người chơi và tự động bật tab Radar
            setBattleTab('radar');
          }

          if (nextState.phase === 'ended') {
            handleGameOver(nextState);
          }
        }
      }, 850);

      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.currentShooterIndex, gameState.phase, gameState.winner, gameState.lastShotResult]);

  const currentShooterBoard = gameState.boards[gameState.currentShooterIndex];
  const isAiThinking = currentShooterBoard.player.isAI && gameState.phase === 'battle' && !gameState.winner;

  if (showLobby) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <GameSetupLobbyView
          gameType="battleship"
          enableTurnOrderGame
          title="BẮN THUYỀN (HẢI CHIẾN)"
          subtitle="Hải Chiến Đại Dương • Bắn Trúng Được Bắn Tiếp"
          themeColor="#0284C7"
          iconName="boat"
          selectedMode={mode}
          onSelectMode={setMode}
          selectedDifficulty={aiDifficulty}
          onSelectDifficulty={setAiDifficulty}
          userElo={userElo}
          difficultyDescriptions={{
            beginner: 'Bot khai hỏa ngẫu nhiên vào các ô trống trên hải đồ mà không theo chiến thuật.',
            intermediate: 'Hunt & Target: Khi bắn trúng tàu địch, Bot sẽ tập trung bắn vào các ô lân cận để đánh chìm con tàu đó.',
            expert: 'Parity Hunt: Bắn theo mạng lưới bàn cờ chẵn lẻ kết hợp săn lùng để tối ưu mật độ dò tàu.',
            nightmare: 'Bản đồ xác suất mật độ (Probability Density Map): Tính toán mọi khả năng tàu ẩn để bắn trúng với tỷ lệ cực cao.',
            adaptive: 'AI Tự Học Thích Ứng: Tự động chuyển đổi giữa săn lùng và quét mật độ xác suất khi đối thủ còn ít tàu.',
          }}
          rulesSummary={{
            objective: 'Bắn chìm toàn bộ 8 con tàu chiến trong hạm đội đối phương trước khi hạm đội của mình bị tiêu diệt.',
            keyRules: [
              'Mỗi bên sở hữu 8 tàu chiến: 2 Thiết Giáp Hạm (4 ô), 3 Tuần Dương Hạm (3 ô), 2 Khu Trục Hạm (2 ô), 1 Tàu Tuần Tra (1 ô).',
              'Quy tắc bố trí hạm đội: Các tàu không được chạm nhau (cách nhau tối thiểu 1 ô kể cả đường chéo).',
              'Quy tắc bắn pháo kích: Bắn trúng được bắn tiếp, bắn trượt thì chuyển lượt cho đối thủ.',
              'Khi bắn chìm hoàn toàn 1 con tàu, vùng biển xung quanh tàu đó sẽ tự động được khoanh vùng an toàn.',
            ],
            proTip: 'Theo dõi tab "Hạm Đội Của Bạn" để nắm bắt hư hại của đội hình và linh hoạt chuyển sang tab "Radar Khai Hỏa" để phản kích!',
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
        gameType="battleship"
        title="BẮN THUYỀN (HẢI CHIẾN)"
        subtitle={
          isOnlineMode
            ? `Phòng #${params.pin} • ${myRole === 'host' ? 'Thuyền Trưởng 1 (Host 👑)' : 'Hạm Đội 2 (Guest ⚔️)'}`
            : '8 Tàu Chiến • Bắn Trúng Được Bắn Tiếp'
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

      {/* Banner báo lượt khai hỏa trực tuyến 2 thiết bị */}
      {isOnlineMode && gameState.phase === 'battle' && (
        <View
          style={{
            paddingVertical: 7,
            paddingHorizontal: 14,
            marginHorizontal: 16,
            marginTop: 8,
            borderRadius: 10,
            backgroundColor:
              gameState.currentShooterIndex === myPlayerIndex
                ? 'rgba(16, 185, 129, 0.15)'
                : 'rgba(245, 158, 11, 0.15)',
            borderWidth: 1.5,
            borderColor:
              gameState.currentShooterIndex === myPlayerIndex ? '#10B981' : '#F59E0B',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Ionicons
            name={
              gameState.currentShooterIndex === myPlayerIndex
                ? 'arrow-forward-circle'
                : 'hourglass-outline'
            }
            size={18}
            color={
              gameState.currentShooterIndex === myPlayerIndex ? '#10B981' : '#F59E0B'
            }
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '900',
              color:
                gameState.currentShooterIndex === myPlayerIndex ? '#10B981' : '#F59E0B',
            }}
          >
            {gameState.currentShooterIndex === myPlayerIndex
              ? `⚡ ĐẾN LƯỢT BẠN PHÁO KÍCH (${myRole === 'host' ? 'HẠM ĐỘI 1' : 'HẠM ĐỘI 2'})`
              : `⏳ ĐANG CHỜ ĐỐI THỦ KHAI HỎA (${myRole === 'host' ? 'HẠM ĐỘI 2' : 'HẠM ĐỘI 1'})...`}
          </Text>
        </View>
      )}

      {/* Thanh điều khiển cấu hình */}
      {!isOnlineMode && (
        <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
            {/* Nút Xem Luật / Đổi Chế Độ */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: '#0284C7', backgroundColor: 'rgba(2, 132, 199, 0.1)' }]}
              onPress={() => setShowLobby(true)}
            >
              <Ionicons name="book-outline" size={16} color="#0284C7" />
              <Text style={[styles.actionBtnText, { color: '#0284C7', fontWeight: 'bold' }]}>Luật & Cài đặt</Text>
            </TouchableOpacity>

            {/* Nút bật tắt Party Kỹ Năng */}
            <TouchableOpacity
              style={[
                styles.actionBtn,
                {
                  borderColor: partyModeEnabled ? '#0284C7' : theme.colors.border,
                  backgroundColor: partyModeEnabled ? 'rgba(2, 132, 199, 0.15)' : 'transparent',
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
                color={partyModeEnabled ? '#0284C7' : theme.colors.text}
              />
              <Text
                style={[
                  styles.actionBtnText,
                  { color: partyModeEnabled ? '#0284C7' : theme.colors.text, fontWeight: 'bold' },
                ]}
              >
                Party Kỹ Năng
              </Text>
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
                {(['beginner', 'intermediate', 'expert', 'nightmare'] as AIDifficulty[]).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.segBtn, aiDifficulty === d && { backgroundColor: theme.colors.secondary }]}
                    onPress={() => {
                      setAiDifficulty(d);
                      handleRestartMatch(mode, d);
                    }}
                  >
                    <Text style={[styles.segText, aiDifficulty === d && styles.segTextActive]}>
                      {d === 'beginner' ? 'Dễ' : d === 'intermediate' ? 'Săn Tàu' : d === 'expert' ? 'Chẵn Lẻ' : 'Xác Suất'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Nút Biểu Cảm Dân Gian */}
            {gameState.phase === 'battle' && (
              <TouchableOpacity
                style={[styles.actionBtn, { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}
                onPress={() => setShowEmoteModal(true)}
              >
                <Ionicons name="chatbubbles-outline" size={16} color="#D97706" />
                <Text style={[styles.actionBtnText, { color: '#D97706', fontWeight: 'bold' }]}>Biểu Cảm</Text>
              </TouchableOpacity>
            )}

            {/* Nút Ván mới */}
            <TouchableOpacity
              style={[styles.actionBtn, { borderColor: theme.colors.border }]}
              onPress={() => handleRestartMatch(mode, aiDifficulty)}
            >
              <Ionicons name="refresh" size={16} color={theme.colors.text} />
              <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Trận mới</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      )}

      {/* Thanh kỹ năng Party Bắn Thuyền */}
      {partyModeEnabled && gameState.phase === 'battle' && (
        <PartyChaosBar
          cards={partyCards}
          activeCardId={activeCard?.id || null}
          onSelectCard={handleSelectCard}
          targetingPrompt={
            activeCard?.type === 'radar_scan'
              ? '📡 Chọn tọa độ trên hải đồ để QUÉT VÙNG 3x3!'
              : activeCard?.type === 'cluster_bomb'
              ? '💣 Chọn tâm điểm để KÍCH NỔ BOM CHÙM 4 Ô cùng lúc!'
              : radarResultMsg || null
          }
        />
      )}

      {/* Biểu ngữ phòng thi đấu người với người nếu có mã PIN */}
      {params.pin && (
        <View style={styles.roomPinHeader}>
          <Ionicons name="key" size={14} color="#059669" />
          <Text style={styles.roomPinHeaderText}>
            PHÒNG THI ĐẤU: #{params.pin} • HẢI CHIẾN 2 NGƯỜI (NGƯỜI VS NGƯỜI)
          </Text>
        </View>
      )}

      {/* Giai đoạn 1: Dàn quân bí mật */}
      {gameState.phase === 'placement' || isSubmittingFleet || !!fleetError ? (
        showPassDeviceModal ? (
          <View style={styles.passDeviceContainer}>
            <View
              style={[
                styles.passDeviceCard,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary },
              ]}
            >
              <Ionicons name="phone-portrait-outline" size={54} color={theme.colors.primary} />
              <Text style={[styles.passDeviceTitle, { color: theme.colors.text }]}>
                ĐÃ LƯU HẠM ĐỘI NGƯỜI CHƠI 1!
              </Text>
              <Text style={[styles.passDeviceDesc, { color: theme.colors.textSecondary }]}>
                Hãy chuyền thiết bị cho Người Chơi 2 để tiếp tục dàn quân bí mật. Không để đối thủ nhìn thấy vị trí tàu của bạn!
              </Text>
              <TouchableOpacity
                style={[styles.passDeviceBtn, { backgroundColor: theme.colors.primary }]}
                onPress={() => {
                  hapticMedium();
                  playSfx('click');
                  setPlacingPlayerIndex(1);
                  setShowPassDeviceModal(false);
                }}
              >
                <Text style={styles.passDeviceBtnText}>NGƯỜI CHƠI 2 SẴN SÀNG XẾP TÀU</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : isOnlineMode && gameState.boards[myPlayerIndex].isFleetReady ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.text, textAlign: 'center', padding: 20 }}>
              {fleetError || (isSubmittingFleet ? 'Đang xác nhận hạm đội…' : 'Đã xác nhận hạm đội. Đang chờ đối thủ xếp tàu…')}
            </Text>
            {!!fleetError && (
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.passDeviceBtn, { backgroundColor: theme.colors.primary, alignSelf: 'center' }]}
                onPress={() => void handleFleetReady(gameState.boards[myPlayerIndex].fleet)}
              >
                <Text style={styles.passDeviceBtnText}>Gửi lại hạm đội</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <FleetPlacementView
            key={placementIndex}
            initialFleet={gameState.boards[placementIndex].fleet}
            boardSize={gameState.boardSize}
            playerName={gameState.boards[placementIndex].player.name}
            onFleetReady={handleFleetReady}
          />
        )
      ) : (
        /* Giai đoạn 2: Giao chiến bắn pháo */
        <View style={styles.battleContainer}>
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

          {/* Chỉ báo lượt pháo thủ */}
          <View style={styles.turnRow}>
            <View style={[styles.shooterBadge, { backgroundColor: currentShooterBoard.player.color }]}>
              <Text style={styles.shooterBadgeText}>
                Pháo thủ: {currentShooterBoard.player.name} • {getRankTier(userElo).badge}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <Text style={[styles.statText, { color: '#EF4444' }]}>
                Trúng: {currentShooterBoard.hitsCount}
              </Text>
              <Text style={[styles.statText, { color: theme.colors.textSecondary }]}>
                Trượt: {currentShooterBoard.missesCount}
              </Text>
            </View>
          </View>

          {/* Hải đồ radar pháo kích */}
          <BattleshipBoardView
            state={gameState}
            onFireShot={handleFireShot}
            disabled={currentShooterBoard.player.isAI || isAiThinking}
            viewerIndex={isOnlineMode ? myPlayerIndex : undefined}
            activeTab={battleTab}
            onTabChange={setBattleTab}
            isAiThinking={isAiThinking}
          />
        </View>
      )}

      {/* Modal kết thúc trận chiến */}
      <Modal visible={showGameOverModal && !rematch.visible && !room.peerLeft} transparent animationType="fade"
        onRequestClose={() => setShowGameOverModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <Ionicons name="trophy" size={54} color="#F59E0B" />
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>HẢI CHIẾN ĐÃ ĐỊNH ĐOẠT!</Text>
            <Text style={[styles.modalDesc, { color: theme.colors.textSecondary }]}>
              {gameState.winner
                ? `${gameState.winner.name} đã đánh chìm toàn bộ 8 con tàu của đối thủ và làm chủ đại dương!`
                : 'Trận đấu kết thúc!'}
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
              onPress={() => handleRestartMatch()}
            >
              <Text style={styles.modalBtnText}>{isOnlineMode ? 'Mời chơi tiếp' : 'Tái Đấu Hải Chiến'}</Text>
            </TouchableOpacity>
            {isOnlineMode && (
              <TouchableOpacity accessibilityRole="button"
                style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44 }}
                onPress={room.leave}>
                <Text style={{ color: theme.colors.text }}>Thoát trận</Text>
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

            {!isOnlineMode && (
              <TouchableOpacity
                style={[styles.modalSecondaryBtn, { borderColor: theme.colors.border }]}
                onPress={() => {
                  setShowGameOverModal(false);
                  setShowLobby(true);
                }}
              >
                <Text style={[styles.modalSecondaryBtnText, { color: theme.colors.text }]}>Thoát về sảnh</Text>
              </TouchableOpacity>
            )}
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
            senderName: currentShooterBoard.player.name,
            emoji,
            text,
            align: gameState.currentShooterIndex === 0 ? 'left' : 'right',
          });
        }}
      />

      {/* Khung chatbox thời gian thực giữa các người chơi */}
      <FolkChatboxModal
        visible={showChatModal && !room.peerLeft}
        online={isOnlineMode ? room : undefined}
        onClose={() => { room.setChatOpen(false); setShowChatModal(false); }}
        myPlayerId={isOnlineMode ? room.userId : 'player_0'}
        myPlayerName={isOnlineMode ? room.myName : (gameState.boards[0]?.player.name || 'Thuyền Trưởng')}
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
              ? gameState.boards[1]?.player.name || 'Đô Đốc 2'
              : gameState.boards[0]?.player.name || 'Thuyền Trưởng 1'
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
  passDeviceContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  passDeviceCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: 2,
    padding: 24,
    alignItems: 'center',
    elevation: 8,
  },
  passDeviceTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 14,
    textAlign: 'center',
  },
  passDeviceDesc: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    marginBottom: 20,
  },
  passDeviceBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    elevation: 4,
  },
  passDeviceBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  speechBubbleWrapper: {
    paddingHorizontal: 16,
    zIndex: 100,
  },
  battleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  turnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '92%',
    maxWidth: 360,
    marginVertical: 8,
  },
  shooterBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  shooterBadgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statText: {
    fontSize: 12,
    fontWeight: 'bold',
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



















