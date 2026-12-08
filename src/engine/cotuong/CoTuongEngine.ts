/**
 * @file CoTuongEngine.ts
 * @summary Bộ máy luật chơi Cờ Tướng (Xiangqi) chuẩn quốc tế
 * @description Cài đặt đầy đủ luật đi của 7 loại quân (Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt), cản mắt Tượng, cản chân Mã, ngòi Pháo, cấm lộ mặt Tướng, kiểm tra tự chiếu, chiếu bí và hết nước đi.
 */

import { Player } from '../../types/game';
import {
  XiangqiCoord,
  XiangqiMove,
  XiangqiPiece,
  XiangqiPieceType,
  XiangqiSide,
  XiangqiState,
} from '../../types/cotuong';

export const XIANGQI_ROWS = 10;
export const XIANGQI_COLS = 9;

export type XiangqiBoard = (XiangqiPiece | null)[][];

/** Tên tiếng Việt và ký tự Hán tự chuẩn cho từng loại quân */
export const PIECE_LABELS: Record<
  XiangqiPieceType,
  { vi: string; hanRed: string; hanBlack: string }
> = {
  general: { vi: 'Tướng', hanRed: '帥', hanBlack: '將' },
  advisor: { vi: 'Sĩ', hanRed: '仕', hanBlack: '士' },
  elephant: { vi: 'Tượng', hanRed: '相', hanBlack: '象' },
  horse: { vi: 'Mã', hanRed: '傌', hanBlack: '馬' },
  chariot: { vi: 'Xe', hanRed: '俥', hanBlack: '車' },
  cannon: { vi: 'Pháo', hanRed: '炮', hanBlack: '砲' },
  soldier: { vi: 'Tốt', hanRed: '兵', hanBlack: '卒' },
};

/** Giá trị cơ bản của từng quân phục vụ tính điểm & AI */
export const PIECE_VALUES: Record<XiangqiPieceType, number> = {
  general: 10000,
  chariot: 900,
  cannon: 450,
  horse: 400,
  elephant: 200,
  advisor: 200,
  soldier: 100,
};

/**
 * Sao chép sâu bàn cờ 10x9
 */
export function cloneBoard(board: XiangqiBoard): XiangqiBoard {
  return board.map((row) => row.slice());
}

/**
 * Kiểm tra tọa độ nằm trong bàn cờ 10x9
 */
export function isInsideBoard(row: number, col: number): boolean {
  return row >= 0 && row < XIANGQI_ROWS && col >= 0 && col < XIANGQI_COLS;
}

/**
 * Kiểm tra tọa độ nằm trong Cửu Cung của phe tương ứng
 */
export function isInsidePalace(row: number, col: number, side: XiangqiSide): boolean {
  if (col < 3 || col > 5) return false;
  return side === 'red' ? row >= 7 && row <= 9 : row >= 0 && row <= 2;
}

/**
 * Kiểm tra quân đã qua sông hay chưa
 */
export function hasCrossedRiver(row: number, side: XiangqiSide): boolean {
  return side === 'red' ? row <= 4 : row >= 5;
}

/**
 * Khởi tạo bàn cờ Cờ Tướng 32 quân chuẩn ban đầu (Đỏ ở dưới, Đen ở trên)
 */
export function createInitialBoard(): XiangqiBoard {
  const board: XiangqiBoard = Array.from({ length: XIANGQI_ROWS }, () =>
    Array<XiangqiPiece | null>(XIANGQI_COLS).fill(null)
  );

  let counter = 0;
  const place = (row: number, col: number, type: XiangqiPieceType, side: XiangqiSide) => {
    board[row][col] = {
      id: `${side}_${type}_${counter++}`,
      type,
      side,
    };
  };

  const backRank: XiangqiPieceType[] = [
    'chariot',
    'horse',
    'elephant',
    'advisor',
    'general',
    'advisor',
    'elephant',
    'horse',
    'chariot',
  ];

  // Quân Đen (hàng 0, 2, 3)
  backRank.forEach((type, col) => place(0, col, type, 'black'));
  place(2, 1, 'cannon', 'black');
  place(2, 7, 'cannon', 'black');
  [0, 2, 4, 6, 8].forEach((col) => place(3, col, 'soldier', 'black'));

  // Quân Đỏ (hàng 9, 7, 6)
  backRank.forEach((type, col) => place(9, col, type, 'red'));
  place(7, 1, 'cannon', 'red');
  place(7, 7, 'cannon', 'red');
  [0, 2, 4, 6, 8].forEach((col) => place(6, col, 'soldier', 'red'));

  return board;
}

/**
 * Tìm vị trí Tướng của một phe
 */
export function findGeneral(board: XiangqiBoard, side: XiangqiSide): XiangqiCoord | null {
  const rowStart = side === 'red' ? 7 : 0;
  const rowEnd = side === 'red' ? 9 : 2;
  for (let r = rowStart; r <= rowEnd; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'general') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

/**
 * Kiểm tra hai Tướng có đang đối mặt trực tiếp trên cùng cột (Lộ mặt Tướng) không
 */
export function areGeneralsFacing(board: XiangqiBoard): boolean {
  const redGen = findGeneral(board, 'red');
  const blackGen = findGeneral(board, 'black');
  if (!redGen || !blackGen || redGen.col !== blackGen.col) return false;

  const minR = Math.min(redGen.row, blackGen.row);
  const maxR = Math.max(redGen.row, blackGen.row);
  for (let r = minR + 1; r < maxR; r++) {
    if (board[r][redGen.col] !== null) return false;
  }
  return true;
}

/**
 * Sinh các nước đi giả hợp lệ (chưa lọc tự chiếu / lộ mặt Tướng) cho một quân tại (row, col)
 */
export function getPseudoLegalMoves(board: XiangqiBoard, coord: XiangqiCoord): XiangqiCoord[] {
  const piece = board[coord.row]?.[coord.col];
  if (!piece) return [];

  const { row, col } = coord;
  const { type, side } = piece;
  const moves: XiangqiCoord[] = [];

  const canLand = (r: number, c: number): boolean => {
    if (!isInsideBoard(r, c)) return false;
    const target = board[r][c];
    return !target || target.side !== side;
  };

  switch (type) {
    case 'general': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        if (isInsidePalace(nr, nc, side) && canLand(nr, nc)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'advisor': {
      const dirs = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        if (isInsidePalace(nr, nc, side) && canLand(nr, nc)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'elephant': {
      const dirs = [
        [-2, -2],
        [-2, 2],
        [2, -2],
        [2, 2],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        const eyeR = row + dr / 2;
        const eyeC = col + dc / 2;
        if (
          isInsideBoard(nr, nc) &&
          !hasCrossedRiver(nr, side) &&
          board[eyeR][eyeC] === null &&
          canLand(nr, nc)
        ) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'horse': {
      const steps: [number, number, number, number][] = [
        [-2, -1, -1, 0],
        [-2, 1, -1, 0],
        [2, -1, 1, 0],
        [2, 1, 1, 0],
        [-1, -2, 0, -1],
        [1, -2, 0, -1],
        [-1, 2, 0, 1],
        [1, 2, 0, 1],
      ];
      for (const [dr, dc, legDr, legDc] of steps) {
        const nr = row + dr;
        const nc = col + dc;
        const legR = row + legDr;
        const legC = col + legDc;
        if (isInsideBoard(nr, nc) && board[legR][legC] === null && canLand(nr, nc)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'chariot': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        while (isInsideBoard(nr, nc)) {
          const target = board[nr][nc];
          if (!target) {
            moves.push({ row: nr, col: nc });
          } else {
            if (target.side !== side) {
              moves.push({ row: nr, col: nc });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'cannon': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        let hasScreen = false;
        while (isInsideBoard(nr, nc)) {
          const target = board[nr][nc];
          if (!hasScreen) {
            if (!target) {
              moves.push({ row: nr, col: nc });
            } else {
              hasScreen = true;
            }
          } else if (target) {
            if (target.side !== side) {
              moves.push({ row: nr, col: nc });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'soldier': {
      const forward = side === 'red' ? -1 : 1;
      if (canLand(row + forward, col)) {
        moves.push({ row: row + forward, col });
      }
      if (hasCrossedRiver(row, side)) {
        if (canLand(row, col - 1)) moves.push({ row, col: col - 1 });
        if (canLand(row, col + 1)) moves.push({ row, col: col + 1 });
      }
      break;
    }
  }

  return moves;
}

/**
 * Kiểm tra phe `side` có đang bị chiếu tướng trên bàn cờ hay không
 */
export function isInCheck(board: XiangqiBoard, side: XiangqiSide): boolean {
  const gen = findGeneral(board, side);
  if (!gen) return true;
  if (areGeneralsFacing(board)) return true;

  const opponent: XiangqiSide = side === 'red' ? 'black' : 'red';
  const { row: gr, col: gc } = gen;

  // 1. Kiểm tra Xe, Pháo theo 4 tia thẳng
  const orthDirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthDirs) {
    let nr = gr + dr;
    let nc = gc + dc;
    let blockers = 0;
    while (isInsideBoard(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (blockers === 0) {
          if (p.side === opponent && p.type === 'chariot') return true;
          blockers = 1;
        } else {
          if (p.side === opponent && p.type === 'cannon') return true;
          break;
        }
      }
      nr += dr;
      nc += dc;
    }
  }

  // 2. Kiểm tra Mã tấn công (chú ý chân Mã tính từ vị trí con Mã!)
  const horseChecks: [number, number, number, number][] = [
    [-2, -1, -1, -1],
    [-2, 1, -1, 1],
    [2, -1, 1, -1],
    [2, 1, 1, 1],
    [-1, -2, -1, -1],
    [1, -2, 1, -1],
    [-1, 2, -1, 1],
    [1, 2, 1, 1],
  ];
  for (const [dr, dc, legDr, legDc] of horseChecks) {
    const hr = gr + dr;
    const hc = gc + dc;
    if (!isInsideBoard(hr, hc)) continue;
    const p = board[hr][hc];
    if (p && p.side === opponent && p.type === 'horse') {
      if (board[gr + legDr][gc + legDc] === null) return true;
    }
  }

  // 3. Kiểm tra Tốt tấn công (từ trước mặt hoặc ngang hàng)
  const enemySoldierForward = opponent === 'red' ? -1 : 1;
  // Tốt địch đứng ở phía trước Tướng (sẽ tiến vào Tướng)
  const frontR = gr - enemySoldierForward;
  if (isInsideBoard(frontR, gc)) {
    const p = board[frontR][gc];
    if (p && p.side === opponent && p.type === 'soldier') return true;
  }
  // Tốt địch đứng 2 bên Tướng
  for (const dc of [-1, 1]) {
    if (isInsideBoard(gr, gc + dc)) {
      const p = board[gr][gc + dc];
      if (p && p.side === opponent && p.type === 'soldier') return true;
    }
  }

  return false;
}

/**
 * Thử di chuyển quân trên bàn cờ mới (không sửa bàn cờ gốc)
 */
export function applyBoardMove(
  board: XiangqiBoard,
  from: XiangqiCoord,
  to: XiangqiCoord
): XiangqiBoard {
  const next = cloneBoard(board);
  next[to.row][to.col] = next[from.row][from.col];
  next[from.row][from.col] = null;
  return next;
}

/**
 * Lấy danh sách nước đi hợp lệ tuyệt đối cho quân tại `coord`
 */
export function getLegalMovesForPiece(board: XiangqiBoard, coord: XiangqiCoord): XiangqiCoord[] {
  const piece = board[coord.row]?.[coord.col];
  if (!piece) return [];

  const pseudo = getPseudoLegalMoves(board, coord);
  return pseudo.filter((to) => {
    const nextBoard = applyBoardMove(board, coord, to);
    return !isInCheck(nextBoard, piece.side);
  });
}

/**
 * Lấy toàn bộ nước đi hợp lệ của một phe
 */
export function getAllLegalMoves(
  board: XiangqiBoard,
  side: XiangqiSide
): { from: XiangqiCoord; to: XiangqiCoord }[] {
  const allMoves: { from: XiangqiCoord; to: XiangqiCoord }[] = [];
  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side) {
        const from = { row: r, col: c };
        const dests = getLegalMovesForPiece(board, from);
        for (const to of dests) {
          allMoves.push({ from, to });
        }
      }
    }
  }
  return allMoves;
}

/**
 * Tạo ký hiệu mô tả nước đi ngắn gọn dễ đọc
 */
export function formatXiangqiNotation(
  piece: XiangqiPiece,
  from: XiangqiCoord,
  to: XiangqiCoord,
  captured: XiangqiPiece | null,
  isCheck: boolean
): string {
  const name = PIECE_LABELS[piece.type].vi;
  const fromCol = piece.side === 'red' ? 9 - from.col : from.col + 1;
  const toCol = piece.side === 'red' ? 9 - to.col : to.col + 1;

  let action = 'bình';
  let target = `${toCol}`;

  if (to.row !== from.row) {
    const isForward = piece.side === 'red' ? to.row < from.row : to.row > from.row;
    action = isForward ? 'tấn' : 'thoái';
    if (to.col === from.col) {
      target = `${Math.abs(to.row - from.row)}`;
    }
  }

  const capText = captured ? ` ×${PIECE_LABELS[captured.type].vi}` : '';
  const checkText = isCheck ? ' (Chiếu!)' : '';
  return `${name} ${fromCol} ${action} ${target}${capText}${checkText}`;
}

/**
 * Thực thi nước đi trên trạng thái ván Cờ Tướng và cập nhật chiếu bí / hết nước
 */
export function executeXiangqiMove(
  state: XiangqiState,
  from: XiangqiCoord,
  to: XiangqiCoord
): XiangqiState {
  if (state.phase === 'ended') return state;

  const piece = state.board[from.row]?.[from.col];
  if (!piece || piece.side !== state.currentTurn) return state;

  const legalDests = getLegalMovesForPiece(state.board, from);
  const isValid = legalDests.some((d) => d.row === to.row && d.col === to.col);
  if (!isValid) return state;

  const captured = state.board[to.row][to.col];
  const nextBoard = applyBoardMove(state.board, from, to);

  const nextTurn: XiangqiSide = state.currentTurn === 'red' ? 'black' : 'red';
  const opponentInCheck = isInCheck(nextBoard, nextTurn);
  const opponentLegalMoves = getAllLegalMoves(nextBoard, nextTurn);

  const notation = formatXiangqiNotation(piece, from, to, captured, opponentInCheck);
  const moveRecord: XiangqiMove = {
    from,
    to,
    piece,
    captured,
    isCheck: opponentInCheck,
    notation,
  };

  const capturedByRed =
    state.currentTurn === 'red' && captured
      ? [...state.capturedByRed, captured]
      : state.capturedByRed;
  const capturedByBlack =
    state.currentTurn === 'black' && captured
      ? [...state.capturedByBlack, captured]
      : state.capturedByBlack;

  const moveCountWithoutCapture = captured ? 0 : state.moveCountWithoutCapture + 1;

  let phase: 'playing' | 'ended' = 'playing';
  let winner: Player | null = null;
  let winReason: XiangqiState['winReason'];

  if (opponentLegalMoves.length === 0) {
    phase = 'ended';
    winner = state.players[state.currentTurn];
    winReason = opponentInCheck ? 'checkmate' : 'stalemate';
  } else if (moveCountWithoutCapture >= 120) {
    phase = 'ended';
    winner = null;
    winReason = 'draw';
  }

  return {
    ...state,
    board: nextBoard,
    currentTurn: nextTurn,
    phase,
    winner,
    winReason,
    isCheck: opponentInCheck,
    lastMove: moveRecord,
    history: [...state.history, moveRecord],
    capturedByRed,
    capturedByBlack,
    moveCountWithoutCapture,
  };
}

/**
 * Tính tổng điểm lực lượng còn lại trên bàn cho từng phe (trừ Tướng)
 */
export function getMaterialScore(board: XiangqiBoard, side: XiangqiSide): number {
  let total = 0;
  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type !== 'general') {
        total += PIECE_VALUES[p.type];
      }
    }
  }
  return total;
}

/**
 * Tạo trạng thái khởi đầu mới cho một ván Cờ Tướng
 */
export function createInitialXiangqiState(redPlayer: Player, blackPlayer: Player): XiangqiState {
  return {
    board: createInitialBoard(),
    currentTurn: 'red',
    players: {
      red: redPlayer,
      black: blackPlayer,
    },
    phase: 'playing',
    winner: null,
    winReason: undefined,
    isCheck: false,
    lastMove: null,
    history: [],
    capturedByRed: [],
    capturedByBlack: [],
    moveCountWithoutCapture: 0,
  };
}
