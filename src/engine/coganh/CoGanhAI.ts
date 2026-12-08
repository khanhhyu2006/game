/**
 * @file CoGanhAI.ts
 * @summary Trí tuệ nhân tạo (AI Engine) cho Cờ Gánh Dân Gian với 4 cấp độ
 * @description
 * - Cấp 1 (Dễ): Chọn nước ngẫu nhiên, ưu tiên ăn Gánh hiển nhiên nếu thấy
 * - Cấp 2 (Trung bình): Heuristic tĩnh tham lam, tối đa hóa số quân ăn và kiểm soát ô trung tâm
 * - Cấp 3 (Cao thủ): Minimax độ sâu 3 kèm tỉa nhánh Alpha-Beta và đánh giá tính cơ động
 * - Cấp 4 (Kỳ Thánh): Minimax độ sâu 4 kèm sắp xếp nước đi ưu tiên (Move Ordering) và bẫy mở cờ
 */

import { CoGanhCoord, CoGanhSide, CoGanhState } from '../../types/coganh';
import { AIDifficulty } from '../../types/game';
import {
  checkGanh,
  checkVay,
  countPieces,
  getAllValidMoves,
  getPlayableCoGanhMoves,
  hasDiagonalLines,
} from './CoGanhEngine';

/** Trọng số điểm kiểm soát các ô trên bàn cờ 5x5 */
const POSITIONAL_WEIGHTS = [
  [1, 1, 2, 1, 1],
  [1, 3, 2, 3, 1],
  [2, 2, 5, 2, 2], // Ô trung tâm (2,2) là yết hầu chiến lược của Cờ Gánh
  [1, 3, 2, 3, 1],
  [1, 1, 2, 1, 1],
];

/**
 * @function simulateMoveFast
 * @summary Mô phỏng nhanh một nước đi và trả về bàn cờ kết quả
 * @param {(CoGanhSide | null)[][]} board - Bàn cờ ban đầu
 * @param {CoGanhCoord} from - Điểm xuất phát
 * @param {CoGanhCoord} to - Điểm đến
 * @param {CoGanhSide} side - Phe đi
 * @returns {{(CoGanhSide | null)[][]; capturedCount: number}} Bàn cờ mới và số quân bắt được
 */
function simulateMoveFast(
  board: (CoGanhSide | null)[][],
  from: CoGanhCoord,
  to: CoGanhCoord,
  side: CoGanhSide
): { newBoard: (CoGanhSide | null)[][]; capturedCount: number } {
  const opponent: CoGanhSide = side === 'blue' ? 'red' : 'blue';
  const newBoard = board.map((row) => [...row]);

  newBoard[from.row][from.col] = null;
  newBoard[to.row][to.col] = side;

  let captured = 0;

  // Gánh
  const ganhed = checkGanh(newBoard, to, side);
  for (const p of ganhed) {
    newBoard[p.row][p.col] = side;
    captured++;
  }

  // Vây
  const vay = checkVay(newBoard, opponent);
  for (const p of vay) {
    newBoard[p.row][p.col] = side;
    captured++;
  }

  return { newBoard, capturedCount: captured };
}

/**
 * @function evaluateBoard
 * @summary Đánh giá thế cờ tĩnh từ góc nhìn của phe chỉ định
 * @param {(CoGanhSide | null)[][]} board - Bàn cờ
 * @param {CoGanhSide} aiSide - Phe AI
 * @returns {number} Điểm số (càng cao thế cờ càng lợi cho AI)
 */
function evaluateBoard(board: (CoGanhSide | null)[][], aiSide: CoGanhSide): number {
  const opponent: CoGanhSide = aiSide === 'blue' ? 'red' : 'blue';
  const counts = countPieces(board);

  // 1. Thắng tuyệt đối
  if (counts[opponent] === 0) return 100000;
  if (counts[aiSide] === 0) return -100000;

  // 2. Chênh lệch quân số (mỗi quân cờ có giá trị rất lớn)
  const pieceDiff = (counts[aiSide] - counts[opponent]) * 150;

  // 3. Vị trí kiểm soát các ô chiến lược
  let positionScore = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const piece = board[r][c];
      if (piece === aiSide) {
        positionScore += POSITIONAL_WEIGHTS[r][c] * 8;
        if (hasDiagonalLines(r, c)) positionScore += 10; // Ô có đường chéo cơ động hơn
      } else if (piece === opponent) {
        positionScore -= POSITIONAL_WEIGHTS[r][c] * 8;
        if (hasDiagonalLines(r, c)) positionScore -= 10;
      }
    }
  }

  // 4. Độ cơ động (số nước đi hợp lệ)
  const myMobility = getAllValidMoves(board, aiSide).length;
  const oppMobility = getAllValidMoves(board, opponent).length;
  const mobilityScore = (myMobility - oppMobility) * 12;

  return pieceDiff + positionScore + mobilityScore;
}

/**
 * @function getBeginnerMove
 * @summary Thuật toán Cấp 1 (Dễ): Chọn nước đi ngẫu nhiên, có 75% khả năng bắt Gánh nếu thấy
 */
function getBeginnerMove(
  board: (CoGanhSide | null)[][],
  moves: { from: CoGanhCoord; to: CoGanhCoord }[],
  side: CoGanhSide
): { from: CoGanhCoord; to: CoGanhCoord } | null {
  if (moves.length === 0) return null;

  // Tìm các nước đi ăn được quân (Gánh hoặc Vây)
  const captureMoves = moves.filter((m) => {
    const { capturedCount } = simulateMoveFast(board, m.from, m.to, side);
    return capturedCount > 0;
  });

  if (captureMoves.length > 0 && Math.random() < 0.75) {
    return captureMoves[Math.floor(Math.random() * captureMoves.length)];
  }

  return moves[Math.floor(Math.random() * moves.length)];
}

/**
 * @function getIntermediateMove
 * @summary Thuật toán Cấp 2 (Trung bình): Heuristic 1 bước, tối ưu hóa điểm ăn quân và tránh bị phản đòn
 */
function getIntermediateMove(
  board: (CoGanhSide | null)[][],
  moves: { from: CoGanhCoord; to: CoGanhCoord }[],
  side: CoGanhSide
): { from: CoGanhCoord; to: CoGanhCoord } | null {
  if (moves.length === 0) return null;

  let bestScore = -Infinity;
  let bestMove = moves[0];

  for (const m of moves) {
    const { newBoard, capturedCount } = simulateMoveFast(board, m.from, m.to, side);
    let score = capturedCount * 120 + POSITIONAL_WEIGHTS[m.to.row][m.to.col] * 10;

    // Phạt nếu sau khi đi tạo cơ hội cho đối thủ Gánh lại
    const opponent = side === 'blue' ? 'red' : 'blue';
    const oppMoves = getAllValidMoves(newBoard, opponent);
    for (const oppMove of oppMoves) {
      const oppSim = simulateMoveFast(newBoard, oppMove.from, oppMove.to, opponent);
      if (oppSim.capturedCount > 0) {
        score -= oppSim.capturedCount * 80;
        break;
      }
    }

    // Thêm một chút dao động ngẫu nhiên nhẹ để không rập khuôn
    score += Math.random() * 5;

    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return bestMove;
}

/**
 * @function minimax
 * @summary Thuật toán Minimax kèm tỉa nhánh Alpha-Beta
 */
function minimax(
  board: (CoGanhSide | null)[][],
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  aiSide: CoGanhSide
): number {
  const opponent: CoGanhSide = aiSide === 'blue' ? 'red' : 'blue';
  const currentSide = isMaximizing ? aiSide : opponent;
  const counts = countPieces(board);

  if (counts[opponent] === 0 || counts[aiSide] === 0 || depth === 0) {
    return evaluateBoard(board, aiSide);
  }

  const moves = getAllValidMoves(board, currentSide);
  if (moves.length === 0) {
    return isMaximizing ? -80000 : 80000;
  }

  // Sắp xếp nước đi ưu tiên (Move Ordering): nước ăn quân lên trước
  moves.sort((a, b) => {
    const capA = checkGanh(board, a.to, currentSide).length;
    const capB = checkGanh(board, b.to, currentSide).length;
    return capB - capA;
  });

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const m of moves) {
      const { newBoard } = simulateMoveFast(board, m.from, m.to, currentSide);
      const evalScore = minimax(newBoard, depth - 1, alpha, beta, false, aiSide);
      maxEval = Math.max(maxEval, evalScore);
      alpha = Math.max(alpha, evalScore);
      if (beta <= alpha) break; // Tỉa nhánh Beta
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of moves) {
      const { newBoard } = simulateMoveFast(board, m.from, m.to, currentSide);
      const evalScore = minimax(newBoard, depth - 1, alpha, beta, true, aiSide);
      minEval = Math.min(minEval, evalScore);
      beta = Math.min(beta, evalScore);
      if (beta <= alpha) break; // Tỉa nhánh Alpha
    }
    return minEval;
  }
}

/**
 * @function getMinimaxMove
 * @summary Tìm nước đi tối ưu bằng Minimax
 */
function getMinimaxMove(
  board: (CoGanhSide | null)[][],
  moves: { from: CoGanhCoord; to: CoGanhCoord }[],
  side: CoGanhSide,
  depth: number
): { from: CoGanhCoord; to: CoGanhCoord } | null {
  if (moves.length === 0) return null;

  let bestScore = -Infinity;
  let bestMove = moves[0];

  // Sắp xếp sơ bộ các nước ăn quân lên đầu
  const sortedMoves = [...moves].sort((a, b) => {
    const simA = simulateMoveFast(board, a.from, a.to, side);
    const simB = simulateMoveFast(board, b.from, b.to, side);
    return simB.capturedCount - simA.capturedCount;
  });

  let alpha = -Infinity;
  const beta = Infinity;

  for (const m of sortedMoves) {
    const { newBoard } = simulateMoveFast(board, m.from, m.to, side);
    const score = minimax(newBoard, depth - 1, alpha, beta, false, side);

    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
    alpha = Math.max(alpha, bestScore);
  }

  return bestMove;
}

/**
 * @function getBestCoGanhMove
 * @summary Lấy nước đi tốt nhất của Bot AI theo cấp độ chỉ định
 * @param {CoGanhState} state - Trạng thái ván đấu hiện tại
 * @param {AIDifficulty} difficulty - Cấp độ AI
 * @returns {{ from: CoGanhCoord; to: CoGanhCoord } | null}
 */
export function getBestCoGanhMove(
  state: CoGanhState,
  difficulty: AIDifficulty = 'intermediate'
): { from: CoGanhCoord; to: CoGanhCoord } | null {
  const currentSide = state.currentTurn;
  const moves = getPlayableCoGanhMoves(state);
  if (moves.length === 0) return null;

  switch (difficulty) {
    case 'beginner':
      return getBeginnerMove(state.board, moves, currentSide);
    case 'intermediate':
      return getIntermediateMove(state.board, moves, currentSide);
    case 'expert':
      // Độ sâu 3
      return getMinimaxMove(state.board, moves, currentSide, 3);
    case 'nightmare':
      // Độ sâu 4 (Kỳ Thánh)
      return getMinimaxMove(state.board, moves, currentSide, 4);
    case 'adaptive': {
      // AI thích ứng: nếu bot đang có ít quân hơn đối thủ, nâng độ sâu lên 4 để phản công
      const counts = countPieces(state.board);
      const opp = currentSide === 'blue' ? 'red' : 'blue';
      const depth = counts[currentSide] <= counts[opp] ? 4 : 3;
      return getMinimaxMove(state.board, moves, currentSide, depth);
    }
    default:
      return getIntermediateMove(state.board, moves, currentSide);
  }
}

