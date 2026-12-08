/**
 * @file multiplayerService.ts
 * @summary Dịch vụ quản lý phòng thi đấu, tạo mã PIN 6 số và thuật toán xếp hạng Elo
 * @description Điều phối cơ chế ghép trận trực tuyến, phòng riêng mã PIN bảo mật và xoay góc màn hình cho 2-4 người chơi.
 */

import { GameType, GameMode, Player, RoomState, ScreenAngle } from '../types/game';

/**
 * @function generateRoomPin
 * @summary Tạo ngẫu nhiên một mã PIN gồm đúng 6 chữ số (từ 100000 đến 999999)
 * @returns {string} Chuỗi 6 chữ số dùng làm mã phòng thi đấu
 * @description Được chủ phòng chia sẻ cho bạn bè nhập mã để cùng tham gia một phòng đấu riêng tư.
 */
export function generateRoomPin(): string {
  const pin = Math.floor(100000 + Math.random() * 900000);
  return pin.toString();
}

/**
 * @function calculateEloChange
 * @summary Tính toán biến động điểm Elo chuẩn theo công thức quốc tế FIDE
 * @param {number} playerElo - Điểm Elo hiện tại của người chơi
 * @param {number} opponentElo - Điểm Elo của đối thủ
 * @param {'win' | 'lose' | 'draw'} outcome - Kết quả trận đấu đối với người chơi
 * @param {number} [kFactor=32] - Hệ số K điều chỉnh độ nhạy (mặc định K = 32)
 * @returns {number} Số điểm Elo cộng thêm hoặc bị trừ (có thể âm hoặc dương)
 * @description Áp dụng công thức kỳ vọng xác suất: E = 1 / (1 + 10^((R_b - R_a)/400)), delta = K * (S - E).
 */
export function calculateEloChange(
  playerElo: number,
  opponentElo: number,
  outcome: 'win' | 'lose' | 'draw',
  kFactor: number = 32
): number {
  const expectedScore = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const actualScore = outcome === 'win' ? 1.0 : outcome === 'draw' ? 0.5 : 0.0;
  return Math.round(kFactor * (actualScore - expectedScore));
}

/**
 * @function getOrientationAngleForPlayer
 * @summary Xác định góc xoay màn hình (0, 90, 180 hoặc 270 độ) cho từng vị trí người chơi
 * @param {number} playerIndex - Vị trí của người chơi (0 đến 3)
 * @param {number} totalPlayers - Tổng số người cùng chơi trên 1 màn hình (2, 3 hoặc 4)
 * @returns {ScreenAngle} Góc xoay CSS Transform tương ứng
 * @description Đảm bảo mỗi người chơi ngồi quanh bàn hoặc điện thoại/máy tính bảng đều nhìn thẳng chữ về phía mình.
 */
export function getOrientationAngleForPlayer(playerIndex: number, totalPlayers: number): ScreenAngle {
  if (totalPlayers === 2) {
    // 2 người đối diện nhau: người 1 ngồi dưới (0 độ), người 2 ngồi trên đối diện (180 độ)
    return playerIndex === 0 ? 0 : 180;
  }
  // 3 hoặc 4 người: phân bổ 4 góc xoay theo 4 cạnh bàn (Dưới: 0, Trái: 90, Trên: 180, Phải: 270)
  const angleMap: ScreenAngle[] = [0, 90, 180, 270];
  return angleMap[playerIndex % 4];
}

/**
 * @function createRoom
 * @summary Khởi tạo một phòng thi đấu mới với mã PIN ngẫu nhiên
 * @param {string} hostName - Tên hiển thị của chủ phòng
 * @param {GameType} gameType - Môn cờ thi đấu
 * @param {GameMode} mode - Chế độ thi đấu (Pass & Play, Chia màn hình hoặc Trực tuyến)
 * @param {number} turnTimeLimit - Giới hạn thời gian mỗi lượt (giây)
 * @returns {RoomState} Thực thể phòng đấu vừa tạo
 */
export function createRoom(
  hostName: string,
  gameType: GameType,
  mode: GameMode,
  turnTimeLimit: number = 30
): RoomState {
  const pin = generateRoomPin();
  const hostPlayer: Player = {
    id: `player_host_${Date.now()}`,
    name: hostName || 'Chủ Phòng',
    isAI: false,
    color: '#E74C3C',
    symbol: 'X',
    score: 0,
    elo: 1200,
    angle: 0,
  };

  return {
    pin,
    hostId: hostPlayer.id,
    gameType,
    mode,
    players: [hostPlayer],
    status: 'waiting',
    turnTimeLimit,
  };
}

/**
 * @function joinRoomWithPin
 * @summary Thêm một người chơi tham gia vào phòng bằng mã PIN
 * @param {RoomState} room - Phòng hiện tại
 * @param {string} inputPin - Mã PIN người chơi nhập vào
 * @param {string} guestName - Tên người chơi mới
 * @returns {{ success: boolean; updatedRoom?: RoomState; error?: string }} Kết quả tham gia phòng
 */
export function joinRoomWithPin(
  room: RoomState,
  inputPin: string,
  guestName: string
): { success: boolean; updatedRoom?: RoomState; error?: string } {
  if (room.pin !== inputPin) {
    return { success: false, error: 'Mã PIN phòng không chính xác!' };
  }
  if (room.players.length >= 4) {
    return { success: false, error: 'Phòng đã đủ số lượng 4 người chơi tối đa!' };
  }
  if (room.status !== 'waiting') {
    return { success: false, error: 'Trận đấu trong phòng này đã bắt đầu!' };
  }

  const symbols = ['O', 'Δ', '▢'];
  const colors = ['#3498DB', '#2ECC71', '#F1C40F'];
  const index = room.players.length;

  const newPlayer: Player = {
    id: `player_guest_${Date.now()}_${index}`,
    name: guestName || `Người Chơi ${index + 1}`,
    isAI: false,
    color: colors[index - 1] || '#9B59B6',
    symbol: symbols[index - 1] || '?',
    score: 0,
    elo: 1200,
    angle: getOrientationAngleForPlayer(index, 4),
  };

  return {
    success: true,
    updatedRoom: {
      ...room,
      players: [...room.players, newPlayer],
    },
  };
}

/** Kho lưu trữ các phòng đang mở trong phiên */
const activeRoomsStore: Record<string, RoomState> = {};

/**
 * Lưu trạng thái phòng vào bộ nhớ dùng chung
 */
export function saveActiveRoom(room: RoomState): void {
  activeRoomsStore[room.pin] = room;
}

/**
 * Lấy thông tin phòng theo mã PIN
 */
export function getActiveRoom(pin: string): RoomState | null {
  return activeRoomsStore[pin] || null;
}



