/**
 * @file oanquan.ts
 * @summary Định nghĩa kiểu dữ liệu cho trò chơi Ô Ăn Quan
 * @description Mô phỏng bàn cờ truyền thống 10 ô dân và 2 ô quan, cơ chế rải quân, bốc tiếp, ăn đúp liên hoàn và chèn dân.
 */

import { Player } from './game';

/**
 * Loại ô trên bàn cờ Ô Ăn Quan
 * - 'dan': Ô dân (hình vuông, người chơi sở hữu)
 * - 'quan': Ô quan (hình bán nguyệt ở 2 đầu bàn cờ, trung lập)
 */
export type HoleType = 'dan' | 'quan';

/**
 * Chiều rải sỏi khi bốc quân
 * - 'clockwise': Cùng chiều kim đồng hồ (hoặc Rẽ Phải)
 * - 'counter_clockwise': Ngược chiều kim đồng hồ (hoặc Rẽ Trái)
 */
export type SowingDirection = 'clockwise' | 'counter_clockwise';

/**
 * Trạng thái của một ô trên bàn cờ
 */
export interface HoleState {
  /** Chỉ số ô (từ 0 đến 11 trong bàn cờ 2 người chuẩn) */
  index: number;
  /** Loại ô: 'dan' hoặc 'quan' */
  type: HoleType;
  /** Số lượng sỏi dân hiện có trong ô */
  stoneCount: number;
  /** Có chứa quân quan lớn hay không (mỗi ô quan ban đầu có 1 quân quan) */
  hasMandarinStone: boolean;
  /** Chỉ số người chơi sở hữu ô này (0 hoặc 1 đối với ô dân; null đối với ô quan) */
  ownerIndex: number | null;
}

/**
 * Hành động rải sỏi từng bước (phục vụ hiệu ứng hoạt họa mượt mà)
 */
export interface SowingStep {
  /** Chỉ số ô vừa được rải sỏi */
  holeIndex: number;
  /** Số lượng sỏi còn lại trên tay */
  handCount: number;
  /** Loại hành động tại bước này: 'drop' (thả sỏi), 'pickup' (bốc tiếp), 'capture' (ăn điểm), 'stop' (dừng lượt) */
  actionType: 'drop' | 'pickup' | 'capture' | 'stop';
  /** Số điểm ăn được nếu đây là bước ăn điểm */
  capturedScore?: number;
  /** Trạng thái ma trận 12 ô cờ ngay sau bước này */
  boardSnapshot?: HoleState[];
  /** Lời thuyết minh hành động (ví dụ: "Thả sỏi vào Ô 3", "Ăn 10 sỏi tại Ô 5!") */
  description?: string;
}

/**
 * Lịch sử một lượt đi trong Ô Ăn Quan
 */
export interface OAnQuanMove {
  playerIndex: number;
  startHoleIndex: number;
  direction: SowingDirection;
  capturedStones: number;
  timestamp: number;
}

/**
 * Cấu hình tùy biến luật chơi Ô Ăn Quan
 */
export interface OAnQuanRules {
  /** Giá trị quy đổi của mỗi quân Quan (thường là 10 hoặc 5 dân) */
  mandarinValue: number;
  /** Có áp dụng luật chèn dân (bỏ 5 dân vào hàng khi đầu lượt không còn sỏi) hay không */
  allowBorrowForChenDan: boolean;
}

/**
 * Trạng thái toàn bộ bàn cờ Ô Ăn Quan
 */
export interface OAnQuanState {
  /** Danh sách 12 ô bàn cờ (chuẩn 2 người: 0-4 dân đội 1, 5 quan phải, 6-10 dân đội 2, 11 quan trái) */
  holes: HoleState[];
  /** Danh sách người chơi tham gia (1-2 người hoặc 4 người mở rộng) */
  players: Player[];
  /** Điểm số tích lũy của từng người chơi (số sỏi ăn được) */
  scores: number[];
  /** Chỉ số người chơi đang có lượt */
  currentPlayerIndex: number;
  /** Trò chơi đã kết thúc hay chưa (khi cả 2 ô quan đều đã hết) */
  isGameOver: boolean;
  /** Người chiến thắng sau khi tính tổng điểm cả sỏi và quan */
  winner: Player | null;
  /** Cấu hình luật thi đấu */
  rules: OAnQuanRules;
  /** Lịch sử các lượt đi */
  history: OAnQuanMove[];
  /** Ô hiện đang được người chơi chọn để chuẩn bị chọn chiều rải */
  selectedHoleIndex: number | null;
  /** Trạng thái đang diễn hoạt rải quân (để vô hiệu hóa thao tác chạm) */
  isAnimating: boolean;
  /** Chỉ số ô hiện đang nhận hiệu ứng rải sỏi hoặc ăn điểm */
  animatingHoleIndex?: number | null;
  animatingFromHoleIndex?: number;
  animatingCapturedScore?: number;
  /** Số lượng sỏi đang cầm trên tay trong lúc rải */
  animatingHandCount?: number;
  /** Loại hành động tại bước diễn hoạt: 'drop', 'pickup', 'capture', 'stop' */
  animatingActionType?: 'drop' | 'pickup' | 'capture' | 'stop' | null;
  /** Thông điệp mô tả diễn hoạt (ví dụ: "Đang thả sỏi vào Ô 3...", "Ăn 10 sỏi!") */
  animatingMessage?: string;
}

