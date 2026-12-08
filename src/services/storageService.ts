/**
 * @file storageService.ts
 * @summary Dịch vụ lưu trữ dữ liệu cục bộ (Local Persistence Service)
 * @description Lưu trữ và đọc cài đặt người dùng (âm thanh, rung, chủ đề skin), điểm xếp hạng Elo từng game và lịch sử ván đấu.
 */

import './storagePlatform';
import { GameType, ThemeId } from '../types/game';

/**
 * Cấu hình người dùng cá nhân
 */
export interface UserSettings {
  /** Tên hiển thị người chơi */
  playerName: string;
  /** Chủ đề giao diện đang chọn */
  theme: ThemeId;
  /** Bật âm thanh hiệu ứng */
  soundEnabled: boolean;
  /** Bật phản hồi rung xúc giác */
  hapticsEnabled: boolean;
}

/**
 * Bản ghi kết quả một ván đấu
 */
export interface MatchRecord {
  id: string;
  gameType: GameType;
  date: string;
  result: 'win' | 'lose' | 'draw';
  playerScore: number;
  opponentName: string;
  eloChange: number;
}

/** Cài đặt mặc định ban đầu */
const DEFAULT_SETTINGS: UserSettings = {
  playerName: 'Kỳ Thủ Việt',
  theme: 'paper',
  soundEnabled: true,
  hapticsEnabled: true,
};

/** Điểm Elo ban đầu cho mỗi bộ môn cờ */
const DEFAULT_INITIAL_ELO = 1200;

/** Bộ nhớ đệm trong RAM hỗ trợ đa nền tảng */
const memoryStore: Record<string, string> = {};

/**
 * @function getStoredValue
 * @summary Đọc giá trị chuỗi từ bộ lưu trữ an toàn
 * @param {string} key - Khóa dữ liệu
 * @returns {string | null} Dữ liệu chuỗi hoặc null nếu không tồn tại
 */
export function getStoredValue(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {
    // Không thể truy cập localStorage
  }
  return memoryStore[key] ?? null;
}

/**
 * @function setStoredValue
 * @summary Lưu một cặp khóa - giá trị vào bộ nhớ an toàn
 * @param {string} key - Khóa dữ liệu
 * @param {string} value - Chuỗi dữ liệu
 * @returns {void}
 */
export function setStoredValue(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Không thể ghi vào localStorage
  }
  memoryStore[key] = value;
}

/**
 * @function loadUserSettings
 * @summary Tải toàn bộ cấu hình cài đặt của người dùng
 * @returns {Promise<UserSettings>} Đối tượng cấu hình đã lưu hoặc giá trị mặc định ban đầu
 * @description Phục vụ khôi phục giao diện, trạng thái âm thanh và rung khi mở ứng dụng.
 */
export function getUserSettings(): UserSettings {
  const raw = getStoredValue('nhangian_user_settings');
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const saved = JSON.parse(raw) as Partial<UserSettings> | null;
    return {
      playerName: typeof saved?.playerName === 'string' && saved.playerName.trim()
        ? saved.playerName : DEFAULT_SETTINGS.playerName,
      theme: saved?.theme === 'mat' || saved?.theme === 'chalk' || saved?.theme === 'wood' ? saved.theme : 'paper',
      soundEnabled: typeof saved?.soundEnabled === 'boolean' ? saved.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
      hapticsEnabled: typeof saved?.hapticsEnabled === 'boolean' ? saved.hapticsEnabled : DEFAULT_SETTINGS.hapticsEnabled,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function loadUserSettings(): Promise<UserSettings> {
  return getUserSettings();
}

export function updateUserSettings(patch: Partial<UserSettings>): UserSettings {
  const settings = { ...getUserSettings(), ...patch };
  setStoredValue('nhangian_user_settings', JSON.stringify(settings));
  return settings;
}

/**
 * @function saveUserSettings
 * @summary Lưu cài đặt cấu hình người dùng vào bộ nhớ bền vững
 * @param {UserSettings} settings - Đối tượng cấu hình cần lưu trữ
 * @returns {Promise<void>}
 */
export async function saveUserSettings(settings: UserSettings): Promise<void> {
  setStoredValue('nhangian_user_settings', JSON.stringify(settings));
}

/**
 * @function loadPlayerElo
 * @summary Lấy điểm xếp hạng Elo của người chơi theo từng bộ môn trò chơi
 * @param {GameType} gameType - Loại trò chơi ('caro', 'oanquan', 'battleship', 'rps', 'findnumber')
 * @returns {Promise<number>} Điểm Elo tương ứng (mặc định khởi điểm là 1200)
 */
export function getPlayerElo(gameType: GameType): number {
  const key = `nhangian_elo_${gameType}`;
  const raw = getStoredValue(key);
  if (!raw) return DEFAULT_INITIAL_ELO;
  const val = parseInt(raw, 10);
  return isNaN(val) ? DEFAULT_INITIAL_ELO : val;
}

export async function loadPlayerElo(gameType: GameType): Promise<number> {
  return getPlayerElo(gameType);
}

/**
 * @function savePlayerElo
 * @summary Lưu điểm xếp hạng Elo mới của người chơi
 * @param {GameType} gameType - Loại trò chơi
 * @param {number} newElo - Điểm Elo mới sau khi tính toán
 * @returns {Promise<void>}
 */
export async function savePlayerElo(gameType: GameType, newElo: number): Promise<void> {
  const key = `nhangian_elo_${gameType}`;
  setStoredValue(key, Math.max(100, Math.round(newElo)).toString());
}

/**
 * @function getMatchHistory
 * @summary Lấy danh sách lịch sử các trận đấu đã hoàn thành
 * @param {GameType} [gameType] - Bộ lọc tùy chọn theo môn chơi; nếu bỏ qua sẽ lấy tất cả
 * @returns {Promise<MatchRecord[]>} Danh sách bản ghi trận đấu xếp theo thời gian mới nhất
 */
function readMatchHistory(gameType?: GameType): MatchRecord[] {
  const raw = getStoredValue('nhangian_match_history');
  if (!raw) return [];
  try {
    const decoded: unknown = JSON.parse(raw);
    if (!Array.isArray(decoded)) return [];
    const list: MatchRecord[] = decoded.filter((item) => item && typeof item.id === 'string');
    if (!gameType) return list;
    return list.filter((m) => m.gameType === gameType);
  } catch {
    return [];
  }
}

export async function getMatchHistory(gameType?: GameType): Promise<MatchRecord[]> {
  return readMatchHistory(gameType);
}

/**
 * @function addMatchRecord
 * @summary Bổ sung một ván đấu mới vào nhật ký lịch sử thi đấu
 * @param {MatchRecord} record - Chi tiết trận đấu vừa kết thúc
 * @returns {Promise<void>}
 * @description Tự động giới hạn lưu tối đa 50 trận gần nhất để tối ưu dung lượng bộ nhớ thiết bị.
 */
export async function addMatchRecord(record: MatchRecord): Promise<void> {
  const history = readMatchHistory().filter((item) => item.id !== record.id);
  const updated = [record, ...history].slice(0, 50);
  setStoredValue('nhangian_match_history', JSON.stringify(updated));
}




