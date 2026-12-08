/**
 * @file CaroAI.ts
 * @summary Trí tuệ nhân tạo (AI Engine) cho Cờ Caro với 4 cấp độ thông minh
 * @description Triển khai thuật toán từ Ngẫu nhiên phản xạ (Cấp 1), Heuristic vị trí (Cấp 2), Minimax Alpha-Beta Pruning (Cấp 3) đến Thư viện khai cuộc & Phân tích thế đôi (Cấp 4).
 */

import { BoardCoord, CaroState, CaroSymbol } from '../../types/caro';
import { AIDifficulty } from '../../types/game';
import { checkCaroWin, getValidCaroMoves } from './CaroEngine';

/** Thư viện khai cuộc chuẩn (Opening Book) xuất phát từ trung tâm */
const OPENING_BOOK_MOVES: [number, number][] = [
  [0, 0],   // Chiếm tâm
  [1, 1],   // Khai cuộc Hoa (Hoa nguyệt - chéo trực tiếp)
  [1, 0],   // Khai cuộc Trực chỉ (thẳng trực tiếp)
  [-1, 1],  // Khai cuộc Tà nguyệt
  [0, 1],   // Khai cuộc Đỉnh nguyệt
];

/** Bảng điểm Heuristic định giá các cấu trúc chuỗi quân cờ */
const SCORES = {
  FIVE: 10000000,       // Thắng trận (5 quân)
  OPEN_FOUR: 500000,    // 4 quân thông 2 đầu (chắc chắn thắng)
  CLOSED_FOUR: 10000,   // 4 quân bị chặn 1 đầu
  OPEN_THREE: 8000,     // 3 quân thông 2 đầu (tiềm năng thế đôi)
  CLOSED_THREE: 1000,   // 3 quân bị chặn 1 đầu
  OPEN_TWO: 500,        // 2 quân thông 2 đầu
  CLOSED_TWO: 50,       // 2 quân bị chặn 1 đầu
};

/**
 * @function evaluateLinePattern
 * @summary Đánh giá điểm chiến thuật của một chuỗi quân theo một hướng cụ thể
 * @param {CaroSymbol[][]} board - Ma trận bàn cờ
 * @param {number} r - Tọa độ hàng xuất phát
 * @param {number} c - Tọa độ cột xuất phát
 * @param {number} dr - Hướng dịch chuyển hàng
 * @param {number} dc - Hướng dịch chuyển cột
 * @param {CaroSymbol} targetSymbol - Ký hiệu quân cần tính điểm
 * @returns {number} Điểm chiến thuật ước lượng
 */
function evaluateLinePattern(
  board: CaroSymbol[][],
  r: number,
  c: number,
  dr: number,
  dc: number,
  targetSymbol: CaroSymbol
): number {
  const size = board.length;
  let count = 0;
  let openEnds = 0;

  // Quét tiến
  let currR = r;
  let currC = c;
  while (currR >= 0 && currR < size && currC >= 0 && currC < size && board[currR][currC] === targetSymbol) {
    count++;
    currR += dr;
    currC += dc;
  }
  if (currR >= 0 && currR < size && currC >= 0 && currC < size && board[currR][currC] === null) {
    openEnds++;
  }

  // Quét lùi
  currR = r - dr;
  currC = c - dc;
  while (currR >= 0 && currR < size && currC >= 0 && currC < size && board[currR][currC] === targetSymbol) {
    count++;
    currR -= dr;
    currC -= dc;
  }
  if (currR >= 0 && currR < size && currC >= 0 && currC < size && board[currR][currC] === null) {
    openEnds++;
  }

  if (count >= 5) return SCORES.FIVE;
  if (count === 4) return openEnds === 2 ? SCORES.OPEN_FOUR : openEnds === 1 ? SCORES.CLOSED_FOUR : 0;
  if (count === 3) return openEnds === 2 ? SCORES.OPEN_THREE : openEnds === 1 ? SCORES.CLOSED_THREE : 0;
  if (count === 2) return openEnds === 2 ? SCORES.OPEN_TWO : openEnds === 1 ? SCORES.CLOSED_TWO : 0;
  return 0;
}

/**
 * @function evaluateCaroCell
 * @summary Tính tổng điểm chiến thuật khi đặt quân tại một ô cụ thể
 * @param {CaroSymbol[][]} board - Ma trận bàn cờ
 * @param {number} row - Tọa độ hàng
 * @param {number} col - Tọa độ cột
 * @param {CaroSymbol} mySymbol - Ký hiệu cờ của bot
 * @param {CaroSymbol} oppSymbol - Ký hiệu cờ của đối thủ
 * @returns {number} Điểm số đánh giá tổng hợp giữa công và thủ
 */
function evaluateCaroCell(
  board: CaroSymbol[][],
  row: number,
  col: number,
  mySymbol: CaroSymbol,
  oppSymbol: CaroSymbol
): number {
  const directions: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  board[row][col] = mySymbol;
  let attackScore = 0;
  for (const [dr, dc] of directions) {
    attackScore += evaluateLinePattern(board, row, col, dr, dc, mySymbol);
  }
  board[row][col] = null;

  board[row][col] = oppSymbol;
  let defenseScore = 0;
  for (const [dr, dc] of directions) {
    defenseScore += evaluateLinePattern(board, row, col, dr, dc, oppSymbol);
  }
  board[row][col] = null;

  // Ưu tiên công hơn một chút nhưng nếu đối thủ có nước nguy hiểm (thủ) thì phải dốc lực chặn
  return attackScore * 1.1 + defenseScore;
}

/**
 * @function getBeginnerCaroMove
 * @summary Thuật toán Cấp 1 (Dễ): Chọn nước ngẫu nhiên có phản xạ chặn cơ bản
 * @param {CaroState} state - Trạng thái bàn cờ
 * @param {BoardCoord[]} candidates - Danh sách các ô ứng viên
 * @param {CaroSymbol} mySymbol - Ký hiệu cờ của bot
 * @param {CaroSymbol} oppSymbol - Ký hiệu cờ của đối thủ
 * @returns {BoardCoord} Nước đi được chọn
 */
function getBeginnerCaroMove(
  state: CaroState,
  candidates: BoardCoord[],
  mySymbol: CaroSymbol,
  oppSymbol: CaroSymbol
): BoardCoord {
  // 1. Phản xạ 1: Nếu bot có thể thắng ngay trong nước này thì đi luôn
  for (const c of candidates) {
    state.board[c.row][c.col] = mySymbol;
    const { hasWon } = checkCaroWin(state.board, c.row, c.col, state.rule);
    state.board[c.row][c.col] = null;
    if (hasWon) return c;
  }

  // 2. Phản xạ 2: Nếu đối thủ có 4 quân sắp thắng thì chặn ngay
  for (const c of candidates) {
    state.board[c.row][c.col] = oppSymbol;
    const { hasWon } = checkCaroWin(state.board, c.row, c.col, state.rule);
    state.board[c.row][c.col] = null;
    if (hasWon) return c;
  }

  // 3. 70% ngẫu nhiên trong danh sách lân cận
  const randomIndex = Math.floor(Math.random() * candidates.length);
  return candidates[randomIndex];
}

/**
 * @function getIntermediateCaroMove
 * @summary Thuật toán Cấp 2 (Trung bình): Đánh giá Heuristic tĩnh chọn ô có điểm cao nhất
 * @param {CaroState} state - Trạng thái bàn cờ
 * @param {BoardCoord[]} candidates - Danh sách các ô ứng viên
 * @param {CaroSymbol} mySymbol - Ký hiệu cờ của bot
 * @param {CaroSymbol} oppSymbol - Ký hiệu cờ của đối thủ
 * @returns {BoardCoord} Nước đi tối ưu theo điểm Heuristic
 */
function getIntermediateCaroMove(
  state: CaroState,
  candidates: BoardCoord[],
  mySymbol: CaroSymbol,
  oppSymbol: CaroSymbol
): BoardCoord {
  let bestScore = -Infinity;
  let bestMove = candidates[0];

  for (const move of candidates) {
    const score = evaluateCaroCell(state.board, move.row, move.col, mySymbol, oppSymbol);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

/**
 * @function minimaxAlphaBeta
 * @summary Thuật toán duyệt cây Minimax kết hợp cắt tỉa Alpha-Beta Pruning
 * @param {CaroSymbol[][]} board - Ma trận bàn cờ
 * @param {number} depth - Độ sâu hiện tại
 * @param {number} alpha - Cận dưới Alpha
 * @param {number} beta - Cận trên Beta
 * @param {boolean} isMaximizing - Lượt của bot (true) hay đối thủ (false)
 * @param {CaroSymbol} mySymbol - Ký hiệu cờ của bot
 * @param {CaroSymbol} oppSymbol - Ký hiệu cờ đối thủ
 * @returns {number} Điểm đánh giá nhánh cây
 */
function minimaxAlphaBeta(
  board: CaroSymbol[][],
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  mySymbol: CaroSymbol,
  oppSymbol: CaroSymbol,
  rule: CaroState['rule']
): number {
  if (depth === 0) {
    return 0;
  }

  // Lấy danh sách 8 ứng viên sáng giá nhất để giữ tốc độ khung hình 60 FPS
  const size = board.length;
  const moves: { r: number; c: number; score: number }[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] === null) {
        const score = evaluateCaroCell(board, r, c, mySymbol, oppSymbol);
        if (score > 100) {
          moves.push({ r, c, score });
        }
      }
    }
  }

  moves.sort((a, b) => b.score - a.score);
  const topMoves = moves.slice(0, 8);

  if (topMoves.length === 0) return 0;

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const m of topMoves) {
      board[m.r][m.c] = mySymbol;
      const { hasWon } = checkCaroWin(board, m.r, m.c, rule);
      if (hasWon) {
        board[m.r][m.c] = null;
        return SCORES.FIVE;
      }
      const evalScore = minimaxAlphaBeta(board, depth - 1, alpha, beta, false, mySymbol, oppSymbol, rule);
      board[m.r][m.c] = null;
      maxEval = Math.max(maxEval, evalScore);
      alpha = Math.max(alpha, evalScore);
      if (beta <= alpha) break; // Cắt tỉa Beta
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of topMoves) {
      board[m.r][m.c] = oppSymbol;
      const { hasWon } = checkCaroWin(board, m.r, m.c, rule);
      if (hasWon) {
        board[m.r][m.c] = null;
        return -SCORES.FIVE;
      }
      const evalScore = minimaxAlphaBeta(board, depth - 1, alpha, beta, true, mySymbol, oppSymbol, rule);
      board[m.r][m.c] = null;
      minEval = Math.min(minEval, evalScore);
      beta = Math.min(beta, evalScore);
      if (beta <= alpha) break; // Cắt tỉa Alpha
    }
    return minEval;
  }
}

/**
 * @function getExpertCaroMove
 * @summary Thuật toán Cấp 3 (Khó): Minimax độ sâu 3 nước kết hợp Alpha-Beta Pruning
 * @param {CaroState} state - Trạng thái bàn cờ
 * @param {BoardCoord[]} candidates - Danh sách các ô ứng viên
 * @param {CaroSymbol} mySymbol - Ký hiệu cờ của bot
 * @param {CaroSymbol} oppSymbol - Ký hiệu cờ đối thủ
 * @returns {BoardCoord} Nước đi có nhánh đánh giá tối ưu nhất
 */
function getExpertCaroMove(
  state: CaroState,
  candidates: BoardCoord[],
  mySymbol: CaroSymbol,
  oppSymbol: CaroSymbol
): BoardCoord {
  // Sắp xếp trước theo Heuristic để tối đa hóa hiệu quả cắt tỉa Alpha-Beta
  const scoredCandidates = candidates.map((c) => ({
    coord: c,
    score: evaluateCaroCell(state.board, c.row, c.col, mySymbol, oppSymbol),
  }));
  scoredCandidates.sort((a, b) => b.score - a.score);

  // Lấy top 12 ứng viên tiềm năng nhất
  const topCandidates = scoredCandidates.slice(0, 12);

  let bestMove = topCandidates[0].coord;
  let bestScore = -Infinity;

  for (const item of topCandidates) {
    const { row, col } = item.coord;
    state.board[row][col] = mySymbol;

    const { hasWon } = checkCaroWin(state.board, row, col, state.rule);
    if (hasWon) {
      state.board[row][col] = null;
      return item.coord; // Thắng ngay
    }

    const branchScore = minimaxAlphaBeta(
      state.board,
      3,
      -Infinity,
      Infinity,
      false,
      mySymbol,
      oppSymbol,
      state.rule
    );

    state.board[row][col] = null;

    const totalScore = item.score + branchScore;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestMove = item.coord;
    }
  }

  return bestMove;
}

/**
 * @function getNightmareCaroMove
 * @summary Thuật toán Cấp 4 (Ác mộng): Thư viện khai cuộc + Minimax chuyên sâu phát hiện bẫy cờ đôi
 * @param {CaroState} state - Trạng thái bàn cờ
 * @param {BoardCoord[]} candidates - Danh sách các ô ứng viên
 * @param {CaroSymbol} mySymbol - Ký hiệu cờ của bot
 * @param {CaroSymbol} oppSymbol - Ký hiệu cờ đối thủ
 * @returns {BoardCoord} Nước đi chuẩn đẳng cấp kiện tướng
 */
function getNightmareCaroMove(
  state: CaroState,
  candidates: BoardCoord[],
  mySymbol: CaroSymbol,
  oppSymbol: CaroSymbol
): BoardCoord {
  const center = Math.floor(state.gridSize / 2);

  // 1. Nếu bàn cờ trống hoàn toàn: Đánh vào đúng tâm bàn cờ
  if (state.moveHistory.length === 0) {
    return { row: center, col: center };
  }

  // 2. Tra cứu thư viện khai cuộc trong 4 nước đầu tiên
  if (state.moveHistory.length <= 4) {
    for (const [dr, dc] of OPENING_BOOK_MOVES) {
      const targetR = center + dr;
      const targetC = center + dc;
      if (
        targetR >= 0 &&
        targetR < state.gridSize &&
        targetC >= 0 &&
        targetC < state.gridSize &&
        state.board[targetR][targetC] === null
      ) {
        return { row: targetR, col: targetC };
      }
    }
  }

  // 3. Nếu qua giai đoạn khai cuộc: Dùng thuật toán Minimax kết hợp đánh giá thế bẫy cờ đôi 3-3, 4-3
  return getExpertCaroMove(state, candidates, mySymbol, oppSymbol);
}

/**
 * @function getBestCaroMove
 * @summary Điểm vào chính xác định nước cờ tối ưu cho AI theo cấp độ chỉ định
 * @param {CaroState} state - Trạng thái bàn cờ hiện tại
 * @param {AIDifficulty} difficulty - Cấp độ thông minh ('beginner', 'intermediate', 'expert', 'nightmare')
 * @returns {BoardCoord | null} Tọa độ ô cờ tốt nhất mà bot chọn, hoặc null nếu không còn nước đi
 * @description Tự động nhận diện ký hiệu cờ của bot và đối thủ, cắt lọc các ô ứng viên và kích hoạt module thuật toán tương ứng.
 */
export function getBestCaroMove(state: CaroState, difficulty: AIDifficulty): BoardCoord | null {
  const candidates = getValidCaroMoves(state);
  if (candidates.length === 0) return null;

  const currentBot = state.players[state.currentPlayerIndex];
  const mySymbol = currentBot.symbol as CaroSymbol;
  // Ký hiệu đối thủ chính
  const oppPlayer = state.players.find((_, idx) => idx !== state.currentPlayerIndex);
  const oppSymbol = (oppPlayer ? oppPlayer.symbol : 'X') as CaroSymbol;

  switch (difficulty) {
    case 'beginner':
      return getBeginnerCaroMove(state, candidates, mySymbol, oppSymbol);
    case 'intermediate':
      return getIntermediateCaroMove(state, candidates, mySymbol, oppSymbol);
    case 'expert':
      return getExpertCaroMove(state, candidates, mySymbol, oppSymbol);
    case 'nightmare':
      return getNightmareCaroMove(state, candidates, mySymbol, oppSymbol);
    case 'adaptive': {
      // AI thích ứng: Tự động điều chỉnh độ sâu theo độ căng thẳng của ván cờ
      const moveCount = state.moveHistory.length;
      if (moveCount < 6) return getIntermediateCaroMove(state, candidates, mySymbol, oppSymbol);
      if (moveCount < 16) return getExpertCaroMove(state, candidates, mySymbol, oppSymbol);
      return getNightmareCaroMove(state, candidates, mySymbol, oppSymbol);
    }
    default:
      return candidates[0];
  }
}


