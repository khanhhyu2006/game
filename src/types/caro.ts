/**
 * @file caro.ts
 * @summary Định nghĩa kiểu dữ liệu cho trò chơi Cờ Caro (Gomoku / X-O)
 * @description Hỗ trợ từ 1 đến 4 người chơi, lưới kích thước linh hoạt, luật chuẩn Việt Nam & luật tự do.
 */

import { Player } from './game';

/**
 * Quy tắc thi đấu Cờ Caro
 * - 'free': Luật tự do - chỉ cần tạo chuỗi từ 5 quân liên tiếp trở lên là thắng.
 * - 'vietnam_standard': Luật chuẩn Việt Nam - phải đủ đúng 5 quân và KHÔNG bị chặn ở cả 2 đầu bởi quân đối phương hoặc biên cờ.
 */
export type CaroRule = 'free' | 'vietnam_standard';

/**
 * Ký hiệu quân cờ trên bàn
 */
export type CaroSymbol = 'X' | 'O' | 'TRIANGLE' | 'SQUARE' | null;

/**
 * Tọa độ một ô cờ trên lưới
 */
export interface BoardCoord {
  row: number;
  col: number;
}

/**
 * Lịch sử một nước đi trong ván cờ Caro
 */
export interface CaroMove {
  /** Tọa độ hàng */
  row: number;
  /** Tọa độ cột */
  col: number;
  /** Chỉ số người chơi đã đánh nước này */
  playerIndex: number;
  /** Ký hiệu quân cờ đã đánh */
  symbol: CaroSymbol;
  /** Thời điểm thực hiện nước đi (timestamp) */
  timestamp: number;
}

/**
 * Trạng thái bàn cờ Caro
 */
export interface CaroState {
  /** Ma trận bàn cờ 2 chiều (kích thước gridSize x gridSize) */
  board: CaroSymbol[][];
  /** Kích thước cạnh bàn cờ: 15, 19 hoặc 25 */
  gridSize: number;
  /** Danh sách người chơi tham gia (từ 2 đến 4 người) */
  players: Player[];
  /** Chỉ số người chơi có lượt đánh hiện tại (0 -> players.length - 1) */
  currentPlayerIndex: number;
  /** Danh sách lịch sử tất cả các nước đi đã thực hiện */
  moveHistory: CaroMove[];
  /** Người chiến thắng (nếu đã kết thúc ván đấu, null nếu đang chơi hoặc hòa) */
  winner: Player | null;
  /** Danh sách tọa độ các quân cờ tạo thành chuỗi 5 quân chiến thắng */
  winningLine: BoardCoord[] | null;
  /** Trạng thái hòa cờ (khi đầy bàn cờ hoặc hết lượt mà không ai thắng) */
  isDraw: boolean;
  /** Quy tắc thi đấu áp dụng cho ván cờ */
  rule: CaroRule;
  /** Thời gian giới hạn mỗi lượt đi (giây), 0 là vô hạn */
  turnTimeLimit: number;
  /** Số giây còn lại của lượt đi hiện tại */
  timeRemaining: number;
}
