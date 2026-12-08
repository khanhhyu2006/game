/**
 * @file tournament.ts
 * @summary Định nghĩa kiểu dữ liệu cho Hệ thống Cây Thi Đấu Giải Đấu Mini (Tournament Bracket)
 * @description Hỗ trợ giải đấu loại trực tiếp 4 hoặc 8 người, tự động chia cặp, thăng hạng và vinh danh vô địch.
 */

import { GameType } from './game';

export type TournamentSize = 4 | 8;

export type TournamentStatus = 'setup' | 'in_progress' | 'completed';

export interface TournamentPlayer {
  id: string;
  name: string;
  avatar: string;
  isHuman: boolean;
  color: string;
}

export interface TournamentMatch {
  id: string;
  roundNumber: number; // 1: Tứ kết (8 đội), 2: Bán kết, 3: Chung kết
  roundName: string;
  matchIndex: number;
  player1: TournamentPlayer | null;
  player2: TournamentPlayer | null;
  score1: number;
  score2: number;
  winner: TournamentPlayer | null;
  isFinished: boolean;
  nextMatchId?: string;
  nextMatchSlot?: 1 | 2;
}

export interface Tournament {
  id: string;
  title: string;
  gameType: GameType;
  size: TournamentSize;
  status: TournamentStatus;
  participants: TournamentPlayer[];
  matches: TournamentMatch[];
  champion: TournamentPlayer | null;
}
