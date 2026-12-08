/**
 * @file rps.ts
 * @summary Định nghĩa kiểu dữ liệu cho trò chơi Kéo Búa Bao (Oẳn Tù Tì Plus)
 * @description Bao gồm chế độ Kinh điển (Bo3, Bo5, Bo10), chế độ Đập búa - Úp chảo phản xạ nhanh 0.5s và chế độ Sinh tồn.
 */

import { Player } from './game';

/**
 * 3 Đòn ra tay cơ bản
 * - 'rock': Búa (thắng Kéo, thua Bao)
 * - 'paper': Bao (thắng Búa, thua Kéo)
 * - 'scissors': Kéo (thắng Bao, thua Búa)
 */
export type RPSMove = 'rock' | 'paper' | 'scissors';

/**
 * Hành động trong minigame phản xạ "Đập búa - Úp chảo"
 * - 'hammer': Bên thắng bấm Búa để giáng đòn
 * - 'shield': Bên thua bấm Khiên/Nón/Chảo để che đầu phòng thủ
 */
export type ReactionAction = 'hammer' | 'shield';

/**
 * Chế độ chơi Kéo Búa Bao
 * - 'classic': Kinh điển đếm ngược 3-2-1 đấu Bo3, Bo5, Bo10
 * - 'hammer_pan': Đập búa - Úp chảo (phản xạ cực nhanh sau khi ra tay)
 * - 'survival': Sinh tồn tích lũy chuỗi thắng dài nhất trước máy tính đọc vị
 * - 'tournament': Đấu loại trực tiếp 3-4 người
 */
export type RPSMode = 'classic' | 'hammer_pan' | 'survival' | 'tournament';

/**
 * Kết quả phân định một lượt ra tay
 */
export type RPSResult = 'win' | 'lose' | 'draw';

/**
 * Dữ liệu một hiệp đấu
 */
export interface RPSRound {
  roundNumber: number;
  moves: Record<string, RPSMove>;
  winnerId: string | null;
  isDraw: boolean;
  reactionResult?: {
    hammerTimeMs?: number;
    shieldTimeMs?: number;
    successHit: boolean;
  };
}

/**
 * Toàn bộ trạng thái ván đấu Kéo Búa Bao
 */
export interface RPSState {
  /** Chế độ chơi hiện tại */
  mode: RPSMode;
  /** Danh sách người chơi tham gia */
  players: Player[];
  /** Điểm số thắng trận của từng người chơi */
  scores: Record<string, number>;
  /** Hiệp đấu hiện tại */
  currentRound: number;
  /** Số ván thắng cần đạt để đoạt cúp vô địch (Best of: 3, 5, 10 hoặc vô hạn trong Sinh tồn) */
  targetScore: number;
  /** Lựa chọn ra tay hiện tại của từng người chơi (chờ đủ mới lật bài) */
  selectedMoves: Record<string, RPSMove | null>;
  /** Lịch sử các hiệp đấu đã qua */
  roundHistory: RPSRound[];
  /** Chuỗi trận thắng liên tiếp hiện tại (trong chế độ Sinh tồn) */
  currentStreak: number;
  /** Kỷ lục chuỗi thắng cao nhất */
  bestStreak: number;
  /** Người đoạt chức vô địch chung cuộc */
  champion: Player | null;
  /** Trạng thái đếm ngược 3-2-1 trước khi mở đòn */
  countdown: number | null;
  /** Giai đoạn phản xạ Đập búa - Úp chảo */
  reactionPhase?: {
    winnerId: string;
    loserId: string;
    deadlineTimestamp: number;
    winnerAttacked: boolean;
    loserDefended: boolean;
    resolved: boolean;
    message: string;
  };
}
