/**
 * @file CoGanhEngine.ts
 * @summary Động cơ tính toán luật chơi Cờ Gánh Dân Gian Việt Nam
 * @description Quản lý bàn cờ 5x5, tọa độ 25 giao điểm, sinh nước đi hợp lệ, cơ chế Gánh đa hướng (Ngang, Dọc, Chéo) và Vây/Chẹt (bít hết đường thở).
 */

import { CoGanhCoord, CoGanhMove, CoGanhSide, CoGanhState } from '../../types/coganh';
import { Player } from '../../types/game';

/**
 * @function createInitialBoard
 * @summary Khởi tạo bàn cờ 5x5 với 16 quân cờ chuẩn của Cờ Gánh truyền thống
 * @returns {(CoGanhSide | null)[][]} Ma trận 5x5
 * @description
 * - Phe Đỏ (Red - 8 quân): Hàng 0 (5 quân: 0,0 đến 0,4), Hàng 1 (2 quân mép: 1,0 và 1,4), Hàng 2 (1 quân mép phải: 2,4).
 * - Phe Xanh (Blue - 8 quân): Hàng 4 (5 quân: 4,0 đến 4,4), Hàng 3 (2 quân mép: 3,0 và 3,4), Hàng 2 (1 quân mép trái: 2,0).
 * - 9 vị trí trung tâm còn lại hoàn toàn trống.
 */
export function createInitialBoard(): (CoGanhSide | null)[][] {
  const board: (CoGanhSide | null)[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => null)
  );

  // Quân Đỏ (Red)
  board[0][0] = 'red';
  board[0][1] = 'red';
  board[0][2] = 'red';
  board[0][3] = 'red';
  board[0][4] = 'red';
  board[1][0] = 'red';
  board[1][4] = 'red';
  board[2][4] = 'red';

  // Quân Xanh (Blue)
  board[4][0] = 'blue';
  board[4][1] = 'blue';
  board[4][2] = 'blue';
  board[4][3] = 'blue';
  board[4][4] = 'blue';
  board[3][0] = 'blue';
  board[3][4] = 'blue';
  board[2][0] = 'blue';

  return board;
}

/**
 * @function hasDiagonalLines
 * @summary Kiểm tra giao điểm có đường nối chéo hay không
 * @param {number} r - Chỉ số hàng (0-4)
 * @param {number} c - Chỉ số cột (0-4)
 * @returns {boolean} true nếu (r + c) là số chẵn
 */
export function hasDiagonalLines(r: number, c: number): boolean {
  return (r + c) % 2 === 0;
}

/**
 * @function getConnectedNeighbors
 * @summary Lấy danh sách các giao điểm liền kề được nối đường trực tiếp trên bàn Cờ Gánh
 * @param {number} r - Tọa độ hàng
 * @param {number} c - Tọa độ cột
 * @returns {CoGanhCoord[]} Danh sách các điểm có thể di chuyển tới
 */
export function getConnectedNeighbors(r: number, c: number): CoGanhCoord[] {
  const neighbors: CoGanhCoord[] = [];

  // 4 hướng trực giao (Ngang - Dọc)
  const orthogonalDeltas = [
    [-1, 0], // Lên
    [1, 0],  // Xuống
    [0, -1], // Trái
    [0, 1],  // Phải
  ];

  for (const [dr, dc] of orthogonalDeltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) {
      neighbors.push({ row: nr, col: nc });
    }
  }

  // 4 hướng đường chéo (chỉ có khi điểm có đường chéo: (r + c) % 2 === 0)
  if (hasDiagonalLines(r, c)) {
    const diagonalDeltas = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];

    for (const [dr, dc] of diagonalDeltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) {
        neighbors.push({ row: nr, col: nc });
      }
    }
  }

  return neighbors;
}

/**
 * @function getValidMovesForPiece
 * @summary Lấy danh sách các nước đi hợp lệ của một quân cờ tại tọa độ chỉ định
 * @param {(CoGanhSide | null)[][]} board - Bàn cờ
 * @param {number} r - Hàng
 * @param {number} c - Cột
 * @returns {CoGanhCoord[]} Danh sách các điểm trống có thể bước tới
 */
export function getValidMovesForPiece(
  board: (CoGanhSide | null)[][],
  r: number,
  c: number
): CoGanhCoord[] {
  const neighbors = getConnectedNeighbors(r, c);
  return neighbors.filter((n) => board[n.row][n.col] === null);
}

/**
 * @function getAllValidMoves
 * @summary Lấy toàn bộ danh sách các nước đi hợp lệ của một phe
 * @param {(CoGanhSide | null)[][]} board - Bàn cờ
 * @param {CoGanhSide} player - Phe ('blue' | 'red')
 * @returns {Array<{ from: CoGanhCoord; to: CoGanhCoord }>} Danh sách các nước đi có thể thực hiện
 */
export function getAllValidMoves(
  board: (CoGanhSide | null)[][],
  player: CoGanhSide
): { from: CoGanhCoord; to: CoGanhCoord }[] {
  const moves: { from: CoGanhCoord; to: CoGanhCoord }[] = [];

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (board[r][c] === player) {
        const dests = getValidMovesForPiece(board, r, c);
        for (const dest of dests) {
          moves.push({
            from: { row: r, col: c },
            to: dest,
          });
        }
      }
    }
  }

  return moves;
}

/**
 * @function checkGanh
 * @summary Kiểm tra và xác định các quân đối thủ bị "Gánh" khi quân vừa di chuyển tới vị trí đích
 * @param {(CoGanhSide | null)[][]} board - Bàn cờ sau khi đã đặt quân mới vào đích
 * @param {CoGanhCoord} at - Tọa độ quân vừa bước tới
 * @param {CoGanhSide} player - Phe vừa đi
 * @returns {CoGanhCoord[]} Danh sách tọa độ các quân đối thủ bị kẹp gánh ở 2 đầu
 */
export function checkGanh(
  board: (CoGanhSide | null)[][],
  at: CoGanhCoord,
  player: CoGanhSide
): CoGanhCoord[] {
  const opponent: CoGanhSide = player === 'blue' ? 'red' : 'blue';
  const ganhed: CoGanhCoord[] = [];
  const { row: r, col: c } = at;

  // Cặp đối xứng 1: Trực giao Ngang (Trái - Phải)
  if (c - 1 >= 0 && c + 1 < 5) {
    if (board[r][c - 1] === opponent && board[r][c + 1] === opponent) {
      ganhed.push({ row: r, col: c - 1 }, { row: r, col: c + 1 });
    }
  }

  // Cặp đối xứng 2: Trực giao Dọc (Trên - Dưới)
  if (r - 1 >= 0 && r + 1 < 5) {
    if (board[r - 1][c] === opponent && board[r + 1][c] === opponent) {
      ganhed.push({ row: r - 1, col: c }, { row: r + 1, col: c });
    }
  }

  // Cặp đối xứng 3 & 4: Đường chéo (Chỉ xét nếu điểm 'at' có đường chéo)
  if (hasDiagonalLines(r, c)) {
    // Chéo chính: Trên-Trái & Dưới-Phải
    if (r - 1 >= 0 && c - 1 >= 0 && r + 1 < 5 && c + 1 < 5) {
      if (board[r - 1][c - 1] === opponent && board[r + 1][c + 1] === opponent) {
        ganhed.push({ row: r - 1, col: c - 1 }, { row: r + 1, col: c + 1 });
      }
    }

    // Chéo phụ: Trên-Phải & Dưới-Trái
    if (r - 1 >= 0 && c + 1 < 5 && r + 1 < 5 && c - 1 >= 0) {
      if (board[r - 1][c + 1] === opponent && board[r + 1][c - 1] === opponent) {
        ganhed.push({ row: r - 1, col: c + 1 }, { row: r + 1, col: c - 1 });
      }
    }
  }

  return ganhed;
}

/**
 * @function checkVay
 * @summary Kiểm tra các cụm quân đối thủ bị "Vây" (không còn bất kỳ nước đi nào ra ô trống)
 * @param {(CoGanhSide | null)[][]} board - Bàn cờ sau khi đã thực hiện xong nước đi và xử lý Gánh
 * @param {CoGanhSide} opponent - Phe đối thủ cần kiểm tra xem có bị vây hay không
 * @returns {CoGanhCoord[]} Danh sách các quân cờ bị vây bọc kín hoàn toàn
 */
export function checkVay(
  board: (CoGanhSide | null)[][],
  opponent: CoGanhSide
): CoGanhCoord[] {
  const visited: boolean[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => false)
  );
  const trappedCoords: CoGanhCoord[] = [];

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (board[r][c] === opponent && !visited[r][c]) {
        // Tìm toàn bộ cụm quân đối thủ nối liền nhau
        const cluster: CoGanhCoord[] = [];
        let hasLiberty = false;
        const queue: CoGanhCoord[] = [{ row: r, col: c }];
        visited[r][c] = true;

        while (queue.length > 0) {
          const curr = queue.shift()!;
          cluster.push(curr);

          const neighbors = getConnectedNeighbors(curr.row, curr.col);
          for (const n of neighbors) {
            const cell = board[n.row][n.col];
            if (cell === null) {
              // Cụm quân này có ít nhất 1 cửa thở ô trống -> Không bị vây!
              hasLiberty = true;
            } else if (cell === opponent && !visited[n.row][n.col]) {
              visited[n.row][n.col] = true;
              queue.push(n);
            }
          }
        }

        // Nếu cả cụm quân không có bất kỳ đường thoát nào -> Toàn bộ cụm bị Chẹt/Vây!
        if (!hasLiberty) {
          trappedCoords.push(...cluster);
        }
      }
    }
  }

  return trappedCoords;
}

/**
 * @function countPieces
 * @summary Đếm số lượng quân của mỗi bên trên bàn cờ
 * @param {(CoGanhSide | null)[][]} board - Bàn cờ
 * @returns {{ blue: number; red: number }}
 */
export function countPieces(board: (CoGanhSide | null)[][]): { blue: number; red: number } {
  let blue = 0;
  let red = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (board[r][c] === 'blue') blue++;
      else if (board[r][c] === 'red') red++;
    }
  }
  return { blue, red };
}

export function getPlayableCoGanhMoves(state: CoGanhState) {
  if (state.phase === 'ended') return [];
  const moves = getAllValidMoves(state.board, state.currentTurn);
  const lastMove = state.lastMove;
  if (!lastMove || lastMove.ganhedCoords.length || lastMove.vayCoords.length) return moves;

  // A non-capturing move can open a compulsory gánh at the vacated intersection.
  const opened = lastMove.from;
  const captures = moves.filter(({ from, to }) => {
    if (to.row !== opened.row || to.col !== opened.col) return false;
    const board = state.board.map((row) => [...row]);
    board[from.row][from.col] = null;
    board[to.row][to.col] = state.currentTurn;
    return checkGanh(board, to, state.currentTurn).length > 0;
  });
  return captures.length ? captures : moves;
}

/**
 * @function executeMove
 * @summary Thực hiện một nước đi cờ gánh, xử lý chuyển đổi màu do Gánh và Vây, xác định thắng cuộc
 * @param {CoGanhState} state - Trạng thái hiện tại
 * @param {CoGanhCoord} from - Tọa độ ban đầu
 * @param {CoGanhCoord} to - Tọa độ đích đến
 * @returns {CoGanhState} Trạng thái ván đấu mới
 */
export function executeMove(
  state: CoGanhState,
  from: CoGanhCoord,
  to: CoGanhCoord
): CoGanhState {
  if (state.phase === 'ended') return state;

  const currentSide = state.currentTurn;
  const opponentSide: CoGanhSide = currentSide === 'blue' ? 'red' : 'blue';

  if (!from || !to || !getPlayableCoGanhMoves(state).some((move) =>
    move.from.row === from.row && move.from.col === from.col &&
    move.to.row === to.row && move.to.col === to.col)) return state;
  // 1. Sao chép ma trận bàn cờ
  const newBoard: (CoGanhSide | null)[][] = state.board.map((row) => [...row]);

  // Di chuyển quân
  newBoard[from.row][from.col] = null;
  newBoard[to.row][to.col] = currentSide;

  // 2. Kiểm tra và áp dụng cơ chế GÁNH
  const ganhed = checkGanh(newBoard, to, currentSide);
  for (const p of ganhed) {
    newBoard[p.row][p.col] = currentSide;
  }

  // 3. Kiểm tra và áp dụng cơ chế VÂY / CHẸT
  const vayCoords = checkVay(newBoard, opponentSide);
  for (const p of vayCoords) {
    newBoard[p.row][p.col] = currentSide;
  }

  // 4. Đếm số lượng quân
  const counts = countPieces(newBoard);

  const moveRecord: CoGanhMove = {
    from,
    to,
    ganhedCoords: ganhed,
    vayCoords,
  };

  // 5. Kiểm tra điều kiện thắng
  const opponentCounts = counts[opponentSide];
  let winner: Player | null = null;
  let nextTurn: CoGanhSide = opponentSide;
  let phase: 'playing' | 'ended' = state.phase;

  if (opponentCounts === 0) {
    // Đối thủ bị ăn sạch toàn bộ quân cờ!
    winner = state.players[currentSide];
    phase = 'ended';
  } else {
    // Kiểm tra xem đối thủ còn nước đi hợp lệ nào không
    const opponentMoves = getAllValidMoves(newBoard, opponentSide);
    if (opponentMoves.length === 0) {
      // Đối thủ còn quân nhưng bị bó cứng hết đường đi -> Xử thua!
      winner = state.players[currentSide];
      phase = 'ended';
    }
  }

  return {
    ...state,
    board: newBoard,
    currentTurn: nextTurn,
    winner,
    blueCount: counts.blue,
    redCount: counts.red,
    lastMove: moveRecord,
    history: [...state.history, moveRecord],
    turnCount: state.turnCount + 1,
    phase,
  };
}

/**
 * @function createInitialCoGanhState
 * @summary Khởi tạo ván Cờ Gánh ban đầu hoàn chỉnh
 * @param {Player} bluePlayer - Thông tin người chơi phe Xanh
 * @param {Player} redPlayer - Thông tin người chơi phe Đỏ
 * @returns {CoGanhState}
 */
export function createInitialCoGanhState(
  bluePlayer: Player,
  redPlayer: Player
): CoGanhState {
  const board = createInitialBoard();
  const counts = countPieces(board);

  return {
    board,
    currentTurn: 'blue',
    players: {
      blue: bluePlayer,
      red: redPlayer,
    },
    winner: null,
    blueCount: counts.blue,
    redCount: counts.red,
    lastMove: null,
    history: [],
    turnCount: 0,
    phase: 'playing',
  };
}


