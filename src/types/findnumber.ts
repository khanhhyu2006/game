/**
 * @file findnumber.ts
 * @summary Định nghĩa kiểu dữ liệu cho trò chơi Nhanh Mắt Tìm Số (1 - 100)
 * @description Quản lý ma trận số xáo trộn, cơ chế đua tay 4 góc, hình phạt đóng băng khi bấm sai và chế độ Time Attack.
 */

import { Player } from './game';

/**
 * Quy mô dải số cần tìm
 * - 50: Bảng 1 đến 50 (Mức Dễ)
 * - 70: Bảng 1 đến 70 (Mức Vừa)
 * - 100: Bảng 1 đến 100 (Mức Chuẩn Học Đường)
 */
export type FindNumberRange = 50 | 70 | 100;

/**
 * Chế độ thi đấu Tìm Số
 * - 'time_attack': 1 người thi đấu tính tổng thời gian hoàn thành
 * - 'split_2p': 2 người chơi so tài chia 2 nửa màn hình
 * - 'quadrant_4p': 3-4 người chơi ngồi 4 góc cùng nhìn vào 1 ma trận số trung tâm
 */
export type FindNumberMode = 'time_attack' | 'split_2p' | 'quadrant_4p';

/**
 * Dữ liệu của một ô số trên bàn cờ
 */
export interface NumberCell {
  /** Giá trị số (từ 1 đến maxRange) */
  value: number;
  /** Tọa độ hàng trên lưới */
  row: number;
  /** Tọa độ cột trên lưới */
  col: number;
  /** Số này đã được tìm thấy hay chưa */
  isFound: boolean;
  /** Định danh người chơi đã tìm thấy số này */
  foundByPlayerId?: string;
  /** Màu sắc highlight của người tìm thấy */
  foundColor?: string;
}

/**
 * Trạng thái phạt đóng băng của một người chơi
 */
export interface PlayerFreezeState {
  /** Thời điểm hết hiệu lực đóng băng (timestamp ms) */
  freezeUntilTimestamp: number;
  /** Có đang bị đóng băng hay không */
  isFrozen: boolean;
}

/**
 * Toàn bộ trạng thái ván đấu Tìm Số
 */
export interface FindNumberState {
  /** Quy mô dải số (50, 70 hoặc 100) */
  range: FindNumberRange;
  /** Chế độ chơi */
  mode: FindNumberMode;
  /** Danh sách người chơi tham gia */
  players: Player[];
  /** Ma trận chứa các ô số xáo trộn ngẫu nhiên */
  grid: NumberCell[];
  /** Con số mục tiêu tiếp theo cần phải tìm (bắt đầu từ 1, tăng dần) */
  currentTargetNumber: number;
  /** Thời điểm bắt đầu ván đấu (timestamp ms) */
  startTimestamp: number;
  /** Tổng thời gian đã trôi qua (giây) */
  elapsedSeconds: number;
  /** Trạng thái đóng băng phạt của từng người chơi theo playerId */
  freezeStates: Record<string, PlayerFreezeState>;
  /** Trò chơi đã kết thúc khi tìm thấy hết tất cả các số */
  isGameOver: boolean;
  /** Người chiến thắng chung cuộc */
  winner: Player | null;
  /** Thống kê chi tiết số lượng số mỗi người đã bấm đúng */
  stats: Record<string, { correctCount: number; wrongCount: number }>;
}
