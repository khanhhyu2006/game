/**
 * @file coganh.ts
 * @summary Định nghĩa kiểu dữ liệu cho trò chơi Cờ Gánh Dân Gian Việt Nam
 * @description Quản lý bàn cờ 5x5, tọa độ 25 giao điểm, luật di chuyển 1 bước, cơ chế Gánh (kẹp giữa) và Vây/Chẹt (bao vây hết đường đi).
 */

import { Player } from './game';

/**
 * Phe người chơi trong Cờ Gánh:
 * - 'blue': Quân Xanh (thường đi trước, đóng quân ở cạnh đáy)
 * - 'red': Quân Đỏ (đóng quân ở cạnh trên)
 */
export type CoGanhSide = 'blue' | 'red';

/**
 * Tọa độ một giao điểm trên bàn cờ 5x5 (hàng: 0-4, cột: 0-4)
 */
export interface CoGanhCoord {
  row: number;
  col: number;
}

/**
 * Dữ liệu chi tiết một nước đi trong Cờ Gánh
 */
export interface CoGanhMove {
  /** Điểm xuất phát của quân cờ */
  from: CoGanhCoord;
  /** Điểm đích đến */
  to: CoGanhCoord;
  /** Danh sách các quân đối thủ bị "Gánh" chuyển đổi màu trong nước đi này */
  ganhedCoords: CoGanhCoord[];
  /** Danh sách các quân đối thủ bị "Vây/Chẹt" chuyển đổi màu trong nước đi này */
  vayCoords: CoGanhCoord[];
}

/**
 * Trạng thái toàn bộ ván Cờ Gánh
 */
export interface CoGanhState {
  /** Ma trận 5x5 biểu diễn bàn cờ (null là điểm trống, 'blue' hoặc 'red' là quân cờ) */
  board: (CoGanhSide | null)[][];
  /** Phe đang có lượt đi */
  currentTurn: CoGanhSide;
  /** Thông tin 2 người chơi (Xanh và Đỏ) */
  players: {
    blue: Player;
    red: Player;
  };
  /** Người chiến thắng chung cuộc */
  winner: Player | null;
  /** Số lượng quân cờ hiện tại của phe Xanh */
  blueCount: number;
  /** Số lượng quân cờ hiện tại của phe Đỏ */
  redCount: number;
  /** Nước đi gần nhất đã thực hiện (phục vụ hiệu ứng đồ họa Gánh/Vây) */
  lastMove: CoGanhMove | null;
  /** Lịch sử các nước đi trong ván */
  history: CoGanhMove[];
  /** Tổng số lượt đã đi */
  turnCount: number;
  /** Giai đoạn trận đấu */
  phase: 'playing' | 'ended';
}
