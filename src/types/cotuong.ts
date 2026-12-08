/**
 * @file cotuong.ts
 * @summary Định nghĩa kiểu dữ liệu cho trò chơi Cờ Tướng (Xiangqi)
 * @description Mô hình bàn cờ 10 hàng x 9 cột, 7 loại quân (Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt), trạng thái chiếu tướng, nước đi và lịch sử ván đấu.
 */

import { Player } from './game';

/** Hai phe thi đấu trong Cờ Tướng: Đỏ (đi trước, ở dưới) và Đen (đi sau, ở trên) */
export type XiangqiSide = 'red' | 'black';

/** 7 loại quân Cờ Tướng chuẩn */
export type XiangqiPieceType =
  | 'general'
  | 'advisor'
  | 'elephant'
  | 'horse'
  | 'chariot'
  | 'cannon'
  | 'soldier';

/** Thông tin một quân cờ trên bàn */
export interface XiangqiPiece {
  id: string;
  type: XiangqiPieceType;
  side: XiangqiSide;
}

/** Tọa độ giao điểm trên bàn Cờ Tướng (row: 0..9, col: 0..8) */
export interface XiangqiCoord {
  row: number;
  col: number;
}

/** Dữ liệu một nước đi trong Cờ Tướng */
export interface XiangqiMove {
  from: XiangqiCoord;
  to: XiangqiCoord;
  piece: XiangqiPiece;
  captured: XiangqiPiece | null;
  isCheck: boolean;
  notation: string;
}

/** Lý do kết thúc ván Cờ Tướng */
export type XiangqiWinReason = 'checkmate' | 'stalemate' | 'resign' | 'timeout' | 'draw';

/** Trạng thái toàn bộ ván Cờ Tướng */
export interface XiangqiState {
  /** Bàn cờ 10 hàng x 9 cột */
  board: (XiangqiPiece | null)[][];
  /** Phe đang tới lượt đi */
  currentTurn: XiangqiSide;
  /** Thông tin 2 người chơi */
  players: {
    red: Player;
    black: Player;
  };
  /** Giai đoạn trận đấu */
  phase: 'playing' | 'ended';
  /** Người thắng cuộc (null nếu đang chơi hoặc hòa) */
  winner: Player | null;
  /** Lý do kết thúc ván */
  winReason?: XiangqiWinReason;
  /** Phe đang đi có đang bị chiếu tướng không */
  isCheck: boolean;
  /** Nước đi gần nhất */
  lastMove: XiangqiMove | null;
  /** Lịch sử các nước đã đi */
  history: XiangqiMove[];
  /** Quân Đen bị Đỏ ăn */
  capturedByRed: XiangqiPiece[];
  /** Quân Đỏ bị Đen ăn */
  capturedByBlack: XiangqiPiece[];
  /** Số nửa nước liên tiếp không ăn quân (luật hòa 60 nước = 120 nửa nước) */
  moveCountWithoutCapture: number;
}
