/**
 * @file RPSEngine.ts
 * @summary Động cơ xử lý trận đấu Kéo Búa Bao (Oẳn Tù Tì Plus)
 * @description Bao gồm quy tắc phân định thắng thua, chế độ Kinh điển Bo3/Bo5/Bo10, minigame phản xạ Đập búa - Úp chảo 0.5s và chế độ Sinh tồn.
 */

import { Player } from '../../types/game';
import {
  ReactionAction,
  RPSMode,
  RPSMove,
  RPSResult,
  RPSRound,
  RPSState,
} from '../../types/rps';

/**
 * @function determineRPSWinner
 * @summary Phân định kết quả giữa hai đòn ra tay theo luật Oẳn Tù Tì quốc tế
 * @param {RPSMove} move1 - Đòn ra tay của người chơi 1 ('rock', 'paper', 'scissors')
 * @param {RPSMove} move2 - Đòn ra tay của người chơi 2
 * @returns {RPSResult} Kết quả đối với người chơi 1: 'win' (thắng), 'lose' (thua), 'draw' (hòa)
 * @description
 * - Búa đập vỡ Kéo (Rock beats Scissors)
 * - Bao bọc lấy Búa (Paper beats Rock)
 * - Kéo cắt đứt Bao (Scissors beats Paper)
 */
export function determineRPSWinner(move1: RPSMove, move2: RPSMove): RPSResult {
  if (move1 === move2) return 'draw';
  if (
    (move1 === 'rock' && move2 === 'scissors') ||
    (move1 === 'paper' && move2 === 'rock') ||
    (move1 === 'scissors' && move2 === 'paper')
  ) {
    return 'win';
  }
  return 'lose';
}

/**
 * @function createInitialRPSState
 * @summary Khởi tạo trạng thái ban đầu của một trận Kéo Búa Bao
 * @param {Player[]} players - Danh sách người chơi (2 đến 4 người)
 * @param {RPSMode} mode - Chế độ thi đấu ('classic', 'hammer_pan', 'survival', 'tournament')
 * @param {number} [targetScore=3] - Số hiệp thắng cần đạt (Bo3, Bo5, Bo10)
 * @returns {RPSState} Trạng thái trận đấu mới
 */
export function createInitialRPSState(
  players: Player[],
  mode: RPSMode = 'classic',
  targetScore: number = 3
): RPSState {
  const scores: Record<string, number> = {};
  const selectedMoves: Record<string, RPSMove | null> = {};

  for (const p of players) {
    scores[p.id] = 0;
    selectedMoves[p.id] = null;
  }

  return {
    mode,
    players,
    scores,
    currentRound: 1,
    targetScore: mode === 'survival' ? Infinity : targetScore,
    selectedMoves,
    roundHistory: [],
    currentStreak: 0,
    bestStreak: 0,
    champion: null,
    countdown: null,
  };
}

/**
 * @function selectRPSMove
 * @summary Ghi nhận lựa chọn ra đòn bí mật của một người chơi
 * @param {RPSState} state - Trạng thái trận đấu hiện tại
 * @param {string} playerId - Định danh người chơi
 * @param {RPSMove} move - Đòn ra tay ('rock', 'paper', 'scissors')
 * @returns {RPSState} Trạng thái sau khi ghi nhận
 */
export function selectRPSMove(state: RPSState, playerId: string, move: RPSMove): RPSState {
  if (state.champion) return state;

  return {
    ...state,
    selectedMoves: {
      ...state.selectedMoves,
      [playerId]: move,
    },
  };
}

/**
 * @function resolveRPSRound
 * @summary Lật bài và giải quyết hiệp đấu khi tất cả người chơi đã ra đòn
 * @param {RPSState} state - Trạng thái trận đấu
 * @returns {RPSState} Trạng thái sau khi tính điểm hiệp (hoặc kích hoạt giai đoạn phản xạ Đập búa - Úp chảo)
 */
export function resolveRPSRound(state: RPSState): RPSState {
  const p1 = state.players[0];
  const p2 = state.players[1];

  const m1 = state.selectedMoves[p1.id];
  const m2 = state.selectedMoves[p2.id];

  if (!m1 || !m2) return state;

  const result1 = determineRPSWinner(m1, m2);
  const isDraw = result1 === 'draw';
  const winnerId = isDraw ? null : result1 === 'win' ? p1.id : p2.id;
  const loserId = isDraw ? null : result1 === 'win' ? p2.id : p1.id;

  const newScores = { ...state.scores };
  let newStreak = state.currentStreak;
  let newBestStreak = state.bestStreak;

  // Xử lý chế độ Đập búa - Úp chảo: Kích hoạt đồng hồ phản xạ 0.5s (500ms)
  if (state.mode === 'hammer_pan' && winnerId && loserId) {
    return {
      ...state,
      reactionPhase: {
        winnerId,
        loserId,
        deadlineTimestamp: Date.now() + 500, // 0.5 giây phản xạ
        winnerAttacked: false,
        loserDefended: false,
        resolved: false,
        message: 'Bên thắng bấm BÚA để gõ! Bên thua bấm NÓN để đỡ!',
      },
    };
  }

  // Chế độ kinh điển & sinh tồn
  if (winnerId) {
    newScores[winnerId] += 1;
    if (winnerId === p1.id) {
      newStreak += 1;
      if (newStreak > newBestStreak) newBestStreak = newStreak;
    } else {
      newStreak = 0; // Đứt chuỗi thắng
    }
  }

  const roundData: RPSRound = {
    roundNumber: state.currentRound,
    moves: { [p1.id]: m1, [p2.id]: m2 },
    winnerId,
    isDraw,
  };

  // Kiểm tra cúp vô địch
  let champion = state.mode === 'survival' && winnerId === p2.id ? p2 : null;
  for (const p of state.players) {
    if (newScores[p.id] >= state.targetScore) {
      champion = p;
      break;
    }
  }

  // Reset đòn đánh cho hiệp tiếp
  const resetMoves: Record<string, RPSMove | null> = {};
  for (const p of state.players) {
    resetMoves[p.id] = null;
  }

  return {
    ...state,
    scores: newScores,
    currentRound: state.currentRound + 1,
    selectedMoves: resetMoves,
    roundHistory: [roundData, ...state.roundHistory],
    currentStreak: newStreak,
    bestStreak: newBestStreak,
    champion,
  };
}

function finishReaction(
  state: RPSState,
  phase: NonNullable<RPSState['reactionPhase']>,
  message: string,
): RPSState {
  const pointWinner = phase.winnerAttacked && !phase.loserDefended ? phase.winnerId : null;
  const scores = { ...state.scores };
  if (pointWinner) scores[pointWinner]++;

  const [first, second] = state.players;
  const firstMove = state.selectedMoves[first.id];
  const secondMove = state.selectedMoves[second.id];
  const history = firstMove && secondMove ? [{
    roundNumber: state.currentRound,
    moves: { [first.id]: firstMove, [second.id]: secondMove },
    winnerId: pointWinner,
    isDraw: !pointWinner,
    reactionResult: { successHit: !!pointWinner },
  }, ...state.roundHistory] : state.roundHistory;

  return {
    ...state,
    scores,
    currentRound: state.currentRound + 1,
    selectedMoves: { [first.id]: null, [second.id]: null },
    roundHistory: history,
    champion: state.players.find((player) => scores[player.id] >= state.targetScore) ?? null,
    reactionPhase: { ...phase, message, resolved: true },
  };
}

export function resolveReactionTimeout(state: RPSState, now = Date.now()): RPSState {
  const phase = state.reactionPhase;
  if (!phase || phase.resolved || now < phase.deadlineTimestamp) return state;
  return finishReaction(state, phase, phase.winnerAttacked
    ? 'Búa đánh trúng! Người ra búa được 1 điểm.'
    : 'Hết giờ phản xạ. Không ai ghi điểm.');
}

export function processReactionAction(
  state: RPSState,
  playerId: string,
  action: ReactionAction,
  now = Date.now(),
): RPSState {
  const phase = state.reactionPhase;
  if (!phase || phase.resolved) return state;
  if (now >= phase.deadlineTimestamp) return resolveReactionTimeout(state, now);

  if (playerId === phase.loserId && action === 'shield') {
    return finishReaction(state, { ...phase, loserDefended: true }, 'Úp chảo thành công! Không ai ghi điểm.');
  }
  if (playerId === phase.winnerId && action === 'hammer' && !phase.winnerAttacked) {
    return { ...state, reactionPhase: { ...phase, winnerAttacked: true, message: 'Đã đập búa. Chờ đối thủ đỡ…' } };
  }
  return state;
}
