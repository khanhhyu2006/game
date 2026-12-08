/**
 * @file CaroEngine.ts
 * @summary Động cơ xử lý logic bàn cờ Caro (Gomoku / X-O)
 * @description Quản lý ma trận bàn cờ, ghi nhận nước đi, hoàn tác (undo), kiểm tra thắng theo Luật Tự Do và Luật Chuẩn Việt Nam (chặn 2 đầu không thắng).
 */

import { BoardCoord, CaroMove, CaroRule, CaroState, CaroSymbol } from '../../types/caro';
import { Player } from '../../types/game';

/**
 * 4 Hướng kiểm tra liên tiếp trên lưới ô vuông:
 * 1. Ngang (Horizontal): [0, 1]
 * 2. Dọc (Vertical): [1, 0]
 * 3. Chéo xuôi (Diagonal Main): [1, 1]
 * 4. Chéo ngược (Diagonal Anti): [1, -1]
 */
const CHECK_DIRECTIONS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/**
 * @function createInitialCaroBoard
 * @summary Khởi tạo một ma trận bàn cờ rỗng kích thước gridSize x gridSize
 * @param {number} size - Kích thước cạnh bàn cờ (15, 19 hoặc 25)
 * @returns {CaroSymbol[][]} Ma trận 2 chiều ngập tràn giá trị null
 */
export function createInitialCaroBoard(size: number): CaroSymbol[][] {
  const board: CaroSymbol[][] = [];
  for (let r = 0; r < size; r++) {
    const row: CaroSymbol[] = [];
    for (let c = 0; c < size; c++) {
      row.push(null);
    }
    board.push(row);
  }
  return board;
}

/**
 * @function createInitialCaroState
 * @summary Khởi tạo trạng thái ban đầu của một ván cờ Caro hoàn chỉnh
 * @param {number} gridSize - Kích thước lưới bàn cờ (mặc định 15)
 * @param {Player[]} players - Danh sách người chơi tham gia (2 đến 4 người)
 * @param {CaroRule} rule - Quy tắc thi đấu ('free' hoặc 'vietnam_standard')
 * @param {number} turnTimeLimit - Giới hạn thời gian mỗi lượt đi (giây), 0 là không giới hạn
 * @returns {CaroState} Thực thể trạng thái ván cờ mới sẵn sàng xuất phát
 */
export function createInitialCaroState(
  gridSize: number = 15,
  players: Player[],
  rule: CaroRule = 'vietnam_standard',
  turnTimeLimit: number = 30
): CaroState {
  return {
    board: createInitialCaroBoard(gridSize),
    gridSize,
    players,
    currentPlayerIndex: 0,
    moveHistory: [],
    winner: null,
    winningLine: null,
    isDraw: false,
    rule,
    turnTimeLimit,
    timeRemaining: turnTimeLimit,
  };
}

/**
 * @function checkCaroWin
 * @summary Kiểm tra xem nước đi vừa thực hiện tại tọa độ (lastRow, lastCol) có tạo thành chuỗi 5 quân chiến thắng hay không
 * @param {CaroSymbol[][]} board - Ma trận bàn cờ hiện tại
 * @param {number} lastRow - Hàng của quân cờ vừa đánh
 * @param {number} lastCol - Cột của quân cờ vừa đánh
 * @param {CaroRule} rule - Quy tắc thi đấu ('vietnam_standard' chặn 2 đầu không thắng, hoặc 'free')
 * @returns {{ hasWon: boolean; winningLine: BoardCoord[] | null }} Kết quả kiểm tra và danh sách tọa độ chuỗi thắng
 * @description Duyệt qua 4 trục không gian (ngang, dọc, 2 đường chéo). Với luật chuẩn Việt Nam: nếu chuỗi đủ 5 quân nhưng bị chặn ở cả 2 đầu bởi quân đối phương thì không tính là chiến thắng.
 */
export function checkCaroWin(
  board: CaroSymbol[][],
  lastRow: number,
  lastCol: number,
  rule: CaroRule
): { hasWon: boolean; winningLine: BoardCoord[] | null } {
  const symbol = board[lastRow][lastCol];
  if (!symbol) return { hasWon: false, winningLine: null };

  const size = board.length;

  for (const [dr, dc] of CHECK_DIRECTIONS) {
    let count = 1;
    const line: BoardCoord[] = [{ row: lastRow, col: lastCol }];

    // Quét theo chiều dương
    let r = lastRow + dr;
    let c = lastCol + dc;
    while (r >= 0 && r < size && c >= 0 && c < size && board[r][c] === symbol) {
      count++;
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }
    // Kiểm tra đầu chặn dương bởi quân đối phương
    const blockedPos =
      r >= 0 && r < size && c >= 0 && c < size && board[r][c] !== null && board[r][c] !== symbol;

    // Quét theo chiều âm
    r = lastRow - dr;
    c = lastCol - dc;
    while (r >= 0 && r < size && c >= 0 && c < size && board[r][c] === symbol) {
      count++;
      line.push({ row: r, col: c });
      r -= dr;
      c -= dc;
    }
    // Kiểm tra đầu chặn âm bởi quân đối phương
    const blockedNeg =
      r >= 0 && r < size && c >= 0 && c < size && board[r][c] !== null && board[r][c] !== symbol;

    if (rule === 'free') {
      if (count >= 5) {
        return { hasWon: true, winningLine: line };
      }
    } else {
      // Luật chuẩn Việt Nam:
      // 1. Chuỗi từ 6 quân trở lên (count >= 6) luôn luôn THẮNG (kể cả có bị chặn 2 đầu hay không)
      // 2. Chuỗi đúng 5 quân (count === 5) THẮNG khi KHÔNG bị quân đối thủ chặn ở cả 2 đầu
      if (count >= 6 || (count === 5 && !(blockedPos && blockedNeg))) {
        return { hasWon: true, winningLine: line };
      }
    }
  }

  return { hasWon: false, winningLine: null };
}

/**
 * @function makeCaroMove
 * @summary Thực hiện một nước đi đánh quân cờ xuống tọa độ chỉ định
 * @param {CaroState} state - Trạng thái ván cờ hiện tại
 * @param {number} row - Tọa độ hàng (0 đến gridSize - 1)
 * @param {number} col - Tọa độ cột (0 đến gridSize - 1)
 * @returns {CaroState} Trạng thái ván cờ mới sau khi đã cập nhật bàn cờ, kiểm tra thắng thua và chuyển lượt
 * @description Trả về nguyên trạng nếu ô đã có quân hoặc ván đấu đã kết thúc.
 */
export function makeCaroMove(state: CaroState, row: number, col: number): CaroState {
  if (state.winner || state.isDraw) return state;
  if (row < 0 || row >= state.gridSize || col < 0 || col >= state.gridSize) return state;
  if (state.board[row][col] !== null) return state;

  const currentPlayer = state.players[state.currentPlayerIndex];
  const symbol = currentPlayer.symbol as CaroSymbol;

  // Bản sao sâu bàn cờ
  const newBoard = state.board.map((r) => [...r]);
  newBoard[row][col] = symbol;

  const move: CaroMove = {
    row,
    col,
    playerIndex: state.currentPlayerIndex,
    symbol,
    timestamp: Date.now(),
  };

  const newHistory = [...state.moveHistory, move];

  // Kiểm tra điều kiện thắng
  const { hasWon, winningLine } = checkCaroWin(newBoard, row, col, state.rule);

  if (hasWon) {
    const updatedPlayers = state.players.map((p, idx) =>
      idx === state.currentPlayerIndex ? { ...p, score: p.score + 1 } : p
    );
    return {
      ...state,
      board: newBoard,
      moveHistory: newHistory,
      players: updatedPlayers,
      winner: updatedPlayers[state.currentPlayerIndex],
      winningLine,
    };
  }

  // Kiểm tra bàn cờ đã đầy (Hòa cờ)
  const isFull = newHistory.length === state.gridSize * state.gridSize;
  if (isFull) {
    return {
      ...state,
      board: newBoard,
      moveHistory: newHistory,
      isDraw: true,
    };
  }

  // Chuyển lượt sang người chơi tiếp theo
  const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;

  return {
    ...state,
    board: newBoard,
    moveHistory: newHistory,
    currentPlayerIndex: nextPlayerIndex,
    timeRemaining: state.turnTimeLimit,
  };
}

/**
 * @function undoCaroMove
 * @summary Hoàn tác (Undo) nước cờ vừa đánh gần nhất
 * @param {CaroState} state - Trạng thái ván cờ hiện tại
 * @returns {CaroState} Trạng thái ván cờ đã quay lui lại một hoặc hai nước (khi đấu máy)
 * @description Giúp người chơi sửa sai khi đấu với AI. Xóa quân khỏi bàn cờ và trả lại lượt đi cho người chơi trước đó.
 */
export function undoCaroMove(state: CaroState): CaroState {
  if (state.moveHistory.length === 0) return state;

  const lastMove = state.moveHistory[state.moveHistory.length - 1];
  const newBoard = state.board.map((r) => [...r]);
  newBoard[lastMove.row][lastMove.col] = null;

  const newHistory = state.moveHistory.slice(0, -1);

  return {
    ...state,
    board: newBoard,
    moveHistory: newHistory,
    currentPlayerIndex: lastMove.playerIndex,
    winner: null,
    winningLine: null,
    isDraw: false,
    timeRemaining: state.turnTimeLimit,
  };
}

/**
 * @function getValidCaroMoves
 * @summary Tìm kiếm danh sách các ô cờ trống hợp lệ xung quanh các quân cờ đã đánh
 * @param {CaroState} state - Trạng thái bàn cờ
 * @param {number} [radius=2] - Bán kính lân cận cần quét quanh các quân cờ đã có (mặc định bán kính 2)
 * @returns {BoardCoord[]} Danh sách tọa độ các ô có tiềm năng chiến thuật
 * @description Giúp thuật toán AI cắt tỉa không gian tìm kiếm, chỉ tập trung vào các ô xung quanh chiến sự thay vì quét toàn bộ bàn cờ.
 */
export function getValidCaroMoves(state: CaroState, radius: number = 2): BoardCoord[] {
  const size = state.gridSize;
  if (state.moveHistory.length === 0) {
    // Nếu bàn cờ hoàn toàn trống, nước đi tối ưu luôn là ô trung tâm bàn cờ
    const center = Math.floor(size / 2);
    return [{ row: center, col: center }];
  }

  const candidateMap: Record<string, BoardCoord> = {};

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (state.board[r][c] !== null) {
        // Duyệt lân cận theo bán kính
        for (let dr = -radius; dr <= radius; dr++) {
          for (let dc = -radius; dc <= radius; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < size && nc >= 0 && nc < size && state.board[nr][nc] === null) {
              const key = `${nr}_${nc}`;
              candidateMap[key] = { row: nr, col: nc };
            }
          }
        }
      }
    }
  }

  return Object.values(candidateMap);
}


