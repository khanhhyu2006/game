/**
 * @file lore.ts
 * @summary Định nghĩa kiểu dữ liệu cho Bảo Tàng Cổ Vật Dân Gian & Sổ Tay Văn Hóa
 * @description Lưu trữ các di sản, điển tích lịch sử, ca dao tục ngữ và soundboard dân gian.
 */

import { GameType } from './game';

export interface FolkArtifact {
  id: string;
  gameType: GameType;
  title: string;
  subtitle: string;
  era: string;
  originLocation: string;
  emoji: string;
  tag: string;
  summary: string;
  historicalStory: string;
  proverbs: string[];
}

export interface FolkSoundboardItem {
  id: string;
  phrase: string;
  translation: string;
  category: 'taunt' | 'praise' | 'funny';
  emoji: string;
}
