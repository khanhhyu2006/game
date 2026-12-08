/**
 * @file puzzle.ts
 * @summary Định nghĩa kiểu dữ liệu cho Hệ thống Cờ Thế Dân Gian Hàng Ngày (Daily Puzzles)
 * @description Các bài toán cờ thế Caro, Ô Ăn Quan, Cờ Gánh rèn luyện tư duy chiến thuật đỉnh cao kèm AI Coach gợi ý.
 */

export type PuzzleGameType = 'caro' | 'oanquan' | 'coganh';

export type PuzzleDifficulty = 'easy' | 'medium' | 'hard';

export interface PuzzleStep {
  row?: number;
  col?: number;
  pitIndex?: number;
  direction?: 'clockwise' | 'counter_clockwise';
  fromRow?: number;
  fromCol?: number;
  toRow?: number;
  toCol?: number;
  description: string;
}

export interface FolkPuzzle {
  id: string;
  gameType: PuzzleGameType;
  title: string;
  subtitle: string;
  difficulty: PuzzleDifficulty;
  stars: number;
  eloReward: number;
  targetDescription: string;
  aiCoachHint: string;
  initialState: any;
  winningSteps: PuzzleStep[];
  culturalFact: string;
}
