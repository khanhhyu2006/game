/**
 * @file game.ts
 * @summary Định nghĩa các kiểu dữ liệu dùng chung toàn hệ thống Dân Gian Hub
 * @description Bao gồm các kiểu đại diện cho loại trò chơi, chế độ chơi, cấp độ AI, thông tin người chơi, chủ đề giao diện và phòng đấu.
 */

/**
 * Danh mục các trò chơi dân gian tích hợp trong hệ thống
 */
export type GameType = 'caro' | 'oanquan' | 'battleship' | 'coganh' | 'cotuong' | 'findnumber' | 'rps';

/**
 * Chế độ thi đấu
 * - 'pve': Chơi đơn với máy (AI 4 cấp độ)
 * - 'pvp_local': Chơi 2-4 người chuyền tay nhau (Pass & Play)
 * - 'pvp_split': Chơi 2-4 người trên cùng một màn hình chia góc (Split-Screen / Quadrant)
 * - 'pvp_online': Thi đấu qua mạng hoặc phòng riêng mã PIN
 */
export type GameMode = 'pve' | 'pvp_local' | 'pvp_split' | 'pvp_online';

/**
 * 5 Cấp độ Trí tuệ Nhân tạo (AI Engine)
 * - 'beginner': Cấp 1 - Dễ (Chọn ngẫu nhiên 60-70%, chỉ chặn chuỗi 4 hiển nhiên)
 * - 'intermediate': Cấp 2 - Trung bình (Heuristic tĩnh, Hunt & Target, ăn điểm tối đa)
 * - 'expert': Cấp 3 - Khó (Minimax + Alpha-Beta Pruning, bẫy cờ đôi 3-3, 4-3)
 * - 'nightmare': Cấp 4 - Ác mộng (Khai cuộc Book, Probability Map, Markov Chain)
 * - 'adaptive': Cấp 5 - AI Huấn Luyện Thích Ứng (Tự động học và cân bằng theo trình độ người chơi)
 */
export type AIDifficulty = 'beginner' | 'intermediate' | 'expert' | 'nightmare' | 'adaptive';

/**
 * 4 Phong cách giao diện chủ đề (Skins)
 * - 'paper': Giấy kẻ ô ly học sinh mực tím
 * - 'mat': Chiếu cói sân đình làng quê
 * - 'chalk': Bàn phấn kẻ ô bảng đen
 * - 'wood': Gỗ mun hoàng gia cổ điển
 */
export type ThemeId = 'paper' | 'mat' | 'chalk' | 'wood';

/**
 * Góc xoay giao diện phục vụ chế độ nhiều người chơi trên 1 màn hình
 */
export type ScreenAngle = 0 | 90 | 180 | 270;

/**
 * Thông tin chi tiết một người chơi trong ván đấu
 */
export interface Player {
  /** Định danh duy nhất của người chơi */
  id: string;
  /** Tên hiển thị */
  name: string;
  /** Có phải là Trí tuệ nhân tạo (Bot) hay không */
  isAI: boolean;
  /** Cấp độ bot nếu là AI */
  aiDifficulty?: AIDifficulty;
  /** Màu sắc đại diện (HEX) */
  color: string;
  /** Ký hiệu cờ (ví dụ: 'X', 'O', 'Δ', '▢') */
  symbol: string;
  /** Điểm số hiện tại trong ván */
  score: number;
  /** Điểm Elo xếp hạng trực tuyến */
  elo: number;
  /** Góc xoay vị trí ngồi (0, 90, 180, 270 độ) */
  angle: ScreenAngle;
}

/**
 * Dữ liệu phòng thi đấu nhiều người chơi
 */
export interface RoomState {
  /** Mã PIN phòng */
  pin: string;
  /** Định danh chủ phòng */
  hostId: string;
  /** Loại trò chơi của phòng */
  gameType: GameType;
  /** Chế độ chơi */
  mode: GameMode;
  /** Danh sách người chơi trong phòng (tối đa 4 người) */
  players: Player[];
  /** Trạng thái phòng: đang chờ hay đang diễn ra ván đấu */
  status: 'waiting' | 'in_game' | 'finished';
  /** Thời gian giới hạn cho mỗi lượt (giây), 0 là không giới hạn */
  turnTimeLimit: number;
}

