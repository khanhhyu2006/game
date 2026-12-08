/**
 * @file CoTuongAI.ts
 * @summary Trí tuệ nhân tạo cho trò chơi Cờ Tướng (Xiangqi AI)
 * @description Sử dụng hàm lượng giá thế trận (Material + Piece-Square Tables), sắp xếp nước đi MVV-LVA và thuật toán Minimax cắt tỉa Alpha-Beta có giới hạn nút tìm kiếm để phản hồi mượt mà trên di động.
 */

import { AIDifficulty } from '../../types/game';
import { XiangqiCoord, XiangqiSide, XiangqiState } from '../../types/cotuong';
import {
  applyBoardMove,
  getAllLegalMoves,
  isInCheck,
  PIECE_VALUES,
  XIANGQI_COLS,
  XIANGQI_ROWS,
  XiangqiBoard,
} from './CoTuongEngine';

export interface XiangqiAIMove {
  from: XiangqiCoord;
  to: XiangqiCoord;
}

/** Bảng điểm vị trí cho Tốt (từ góc nhìn Đỏ ở dưới: hàng 9 -> 0) */
const SOLDIER_PST_RED: number[][] = [
  [9, 9, 9, 11, 13, 11, 9, 9, 9],
  [19, 24, 34, 42, 44, 42, 34, 24, 19],
  [19, 24, 32, 37, 37, 37, 32, 24, 19],
  [19, 23, 27, 29, 30, 29, 27, 23, 19],
  [14, 18, 20, 27, 29, 27, 20, 18, 14],
  [7, 0, 13, 0, 16, 0, 13, 0, 7],
  [7, 0, 7, 0, 15, 0, 7, 0, 7],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
];

/** Bảng điểm vị trí cho Pháo (ưu tiên Pháo đầu và trục giữa) */
const CANNON_PST_RED: number[][] = [
  [10, 10, 12, 15, 16, 15, 12, 10, 10],
  [10, 12, 14, 18, 20, 18, 14, 12, 10],
  [12, 14, 16, 20, 22, 20, 16, 14, 12],
  [8, 10, 12, 14, 16, 14, 12, 10, 8],
  [6, 8, 10, 14, 18, 14, 10, 8, 6],
  [4, 6, 8, 12, 18, 12, 8, 6, 4],
  [2, 4, 8, 10, 18, 10, 8, 4, 2],
  [6, 12, 8, 12, 24, 12, 8, 12, 6],
  [2, 4, 6, 8, 12, 8, 6, 4, 2],
  [0, 2, 4, 6, 8, 6, 4, 2, 0],
];

/** Bảng điểm vị trí cho Mã (tránh Mã biên, khuyến khích Mã nhảy lộ trung tâm) */
const HORSE_PST_RED: number[][] = [
  [4, 8, 12, 14, 10, 14, 12, 8, 4],
  [8, 16, 20, 24, 20, 24, 20, 16, 8],
  [10, 20, 26, 28, 26, 28, 26, 20, 10],
  [10, 18, 24, 26, 28, 26, 24, 18, 10],
  [8, 16, 20, 24, 24, 24, 20, 16, 8],
  [6, 14, 18, 20, 22, 20, 18, 14, 6],
  [4, 10, 16, 14, 18, 14, 16, 10, 4],
  [2, 8, 14, 14, 12, 14, 14, 8, 2],
  [0, 4, 8, 8, 6, 8, 8, 4, 0],
  [-4, 2, 4, 4, 0, 4, 4, 2, -4],
];

/** Bảng điểm vị trí cho Xe */
const CHARIOT_PST_RED: number[][] = [
  [14, 18, 18, 22, 20, 22, 18, 18, 14],
  [16, 22, 22, 26, 26, 26, 22, 22, 16],
  [14, 20, 20, 24, 24, 24, 20, 20, 14],
  [12, 18, 18, 22, 24, 22, 18, 18, 12],
  [10, 16, 18, 22, 24, 22, 18, 16, 10],
  [10, 16, 16, 20, 20, 20, 16, 16, 10],
  [8, 14, 14, 18, 18, 18, 14, 14, 8],
  [6, 12, 12, 16, 16, 16, 12, 12, 6],
  [4, 10, 10, 14, 12, 14, 10, 10, 4],
  [-2, 6, 8, 12, 8, 12, 8, 6, -2],
];

function getPositionalBonus(
  type: keyof typeof PIECE_VALUES,
  side: XiangqiSide,
  row: number,
  col: number
): number {
  const r = side === 'red' ? row : 9 - row;
  switch (type) {
    case 'soldier':
      return SOLDIER_PST_RED[r][col];
    case 'cannon':
      return CANNON_PST_RED[r][col];
    case 'horse':
      return HORSE_PST_RED[r][col];
    case 'chariot':
      return CHARIOT_PST_RED[r][col];
    case 'advisor':
      return r === 8 && col === 4 ? 12 : 4;
    case 'elephant':
      return r === 7 && (col === 4) ? 10 : 4;
    default:
      return 0;
  }
}

/**
 * Lượng giá bàn cờ từ góc nhìn của `maximizingSide`
 */
export function evaluateXiangqiBoard(board: XiangqiBoard, maximizingSide: XiangqiSide): number {
  let score = 0;

  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUES[p.type] + getPositionalBonus(p.type, p.side, r, c);
      if (p.side === maximizingSide) {
        score += val;
      } else {
        score -= val;
      }
    }
  }

  return score;
}

/**
 * Sắp xếp nước đi ưu tiên ăn quân giá trị cao (MVV-LVA) để cắt tỉa Alpha-Beta hiệu quả
 */
function orderMoves(
  board: XiangqiBoard,
  moves: XiangqiAIMove[]
): XiangqiAIMove[] {
  return moves.sort((a, b) => {
    const capA = board[a.to.row][a.to.col];
    const capB = board[b.to.row][b.to.col];
    const pieceA = board[a.from.row][a.from.col];
    const pieceB = board[b.from.row][b.from.col];

    const scoreA = capA ? PIECE_VALUES[capA.type] * 10 - (pieceA ? PIECE_VALUES[pieceA.type] : 0) : 0;
    const scoreB = capB ? PIECE_VALUES[capB.type] * 10 - (pieceB ? PIECE_VALUES[pieceB.type] : 0) : 0;
    return scoreB - scoreA;
  });
}

interface SearchBudget {
  nodes: number;
  maxNodes: number;
}

function alphaBeta(
  board: XiangqiBoard,
  depth: number,
  alpha: number,
  beta: number,
  currentSide: XiangqiSide,
  maximizingSide: XiangqiSide,
  budget: SearchBudget
): number {
  budget.nodes++;

  const isMax = currentSide === maximizingSide;
  const moves = getAllLegalMoves(board, currentSide);

  if (moves.length === 0) {
    // Hết nước đi là thua cuộc (ưu tiên thắng nhanh / thua chậm theo depth)
    return isMax ? -50000 - depth * 100 : 50000 + depth * 100;
  }

  if (depth <= 0 || budget.nodes >= budget.maxNodes) {
    return evaluateXiangqiBoard(board, maximizingSide);
  }

  const ordered = orderMoves(board, moves);
  const nextSide: XiangqiSide = currentSide === 'red' ? 'black' : 'red';

  if (isMax) {
    let best = -Infinity;
    for (const move of ordered) {
      const nextBoard = applyBoardMove(board, move.from, move.to);
      const val = alphaBeta(nextBoard, depth - 1, alpha, beta, nextSide, maximizingSide, budget);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha || budget.nodes >= budget.maxNodes) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of ordered) {
    const nextBoard = applyBoardMove(board, move.from, move.to);
    const val = alphaBeta(nextBoard, depth - 1, alpha, beta, nextSide, maximizingSide, budget);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha || budget.nodes >= budget.maxNodes) break;
  }
  return best;
}

/**
 * Tìm nước đi tốt nhất cho AI theo 5 cấp độ
 */
export function getBestXiangqiMove(
  state: XiangqiState,
  difficulty: AIDifficulty
): XiangqiAIMove | null {
  const aiSide = state.currentTurn;
  const legalMoves = getAllLegalMoves(state.board, aiSide);
  if (legalMoves.length === 0) return null;

  // Cấp 1 - Dễ: ưu tiên nhẹ nước ăn quân / chiếu tướng, phần lớn đi ngẫu nhiên có chọn lọc
  if (difficulty === 'beginner') {
    const captures = legalMoves.filter((m) => state.board[m.to.row][m.to.col] !== null);
    if (captures.length > 0 && Math.random() < 0.55) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  let searchDepth = 2;
  let maxNodes = 6000;

  if (difficulty === 'intermediate') {
    searchDepth = 2;
    maxNodes = 4500;
  } else if (difficulty === 'expert') {
    searchDepth = 3;
    maxNodes = 12000;
  } else if (difficulty === 'nightmare') {
    searchDepth = 4;
    maxNodes = 22000;
  } else if (difficulty === 'adaptive') {
    const moveCount = state.history.length;
    searchDepth = moveCount < 10 ? 2 : 3;
    maxNodes = 14000;
  }

  const ordered = orderMoves(state.board, [...legalMoves]);
  const opponentSide: XiangqiSide = aiSide === 'red' ? 'black' : 'red';
  const budget: SearchBudget = { nodes: 0, maxNodes };

  let bestScore = -Infinity;
  let bestMoves: XiangqiAIMove[] = [];

  for (const move of ordered) {
    const nextBoard = applyBoardMove(state.board, move.from, move.to);
    // Thưởng nhẹ cho nước chiếu tướng tạo áp lực
    const checkBonus = isInCheck(nextBoard, opponentSide) ? 25 : 0;
    const score =
      alphaBeta(
        nextBoard,
        searchDepth - 1,
        -Infinity,
        Infinity,
        opponentSide,
        aiSide,
        budget
      ) + checkBonus;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }

    if (budget.nodes >= budget.maxNodes) break;
  }

  if (bestMoves.length === 0) return legalMoves[0];
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
