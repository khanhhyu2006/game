/**
 * @file battleship.ts
 * @summary Định nghĩa kiểu dữ liệu cho trò chơi Bắn Thuyền (Hải Chiến)
 * @description Quản lý đội tàu chiến, tọa độ bắn, trạng thái ô lưới và cơ chế bắn trúng được bắn tiếp.
 */

import { Player } from './game';

/**
 * Loại tàu chiến trong hạm đội
 * - 'battleship': Thiết giáp hạm (kích thước 4 ô) - 2 chiếc
 * - 'cruiser': Tuần dương hạm (kích thước 3 ô) - 3 chiếc
 * - 'destroyer': Khu trục hạm (kích thước 2 ô) - 2 chiếc
 * - 'patrol': Tàu tuần tra (kích thước 1 ô) - 1 chiếc
 */
export type ShipType = 'battleship' | 'cruiser' | 'destroyer' | 'patrol';

/**
 * Hướng đặt tàu: nằm ngang (horizontal) hoặc thẳng đứng (vertical)
 */
export type ShipOrientation = 'horizontal' | 'vertical';

/**
 * Tọa độ một ô trên hải đồ
 */
export interface GridPoint {
  row: number;
  col: number;
}

/**
 * Dữ liệu chi tiết một con tàu trong hạm đội
 */
export interface Ship {
  /** Định danh duy nhất của tàu */
  id: string;
  /** Loại tàu */
  type: ShipType;
  /** Tên tiếng Việt hiển thị */
  name: string;
  /** Chiều dài tàu (số ô) */
  size: number;
  /** Hướng quay của tàu */
  orientation: ShipOrientation;
  /** Danh sách các ô tọa độ tàu đang chiếm giữ */
  positions: GridPoint[];
  /** Danh sách các ô đã bị bắn trúng */
  hitPositions: GridPoint[];
  /** Tàu đã bị bắn chìm hoàn toàn hay chưa */
  isSunk: boolean;
}

/**
 * Trạng thái của một ô trên hải đồ cá nhân hoặc sương mù chiến tranh
 * - 'empty': Vùng biển trống chưa từng bị bắn
 * - 'ship': Vị trí có tàu bí mật (chỉ bên sở hữu nhìn thấy)
 * - 'hit': Bắn trúng thân tàu (bốc cháy/nổ)
 * - 'miss': Bắn trượt xuống nước
 * - 'sunk_perimeter': Ô xung quanh tàu đã chìm hoàn toàn (được tự động khoanh vùng an toàn)
 */
export type BattleshipCellStatus = 'empty' | 'ship' | 'hit' | 'miss' | 'sunk_perimeter';

/**
 * Trạng thái bàn hải đồ của một người chơi
 */
export interface BattleshipPlayerBoard {
  /** Thông tin người chơi */
  player: Player;
  /** Lưới 10x10 chứa các con tàu của người chơi */
  shipsGrid: BattleshipCellStatus[][];
  /** Lưới 10x10 ghi nhận các phát đạn người chơi đã bắn vào đối thủ */
  radarGrid: BattleshipCellStatus[][];
  /** Danh sách 8 con tàu của hạm đội */
  fleet: Ship[];
  /** Người chơi đã hoàn thành bố trí đội hình và sẵn sàng xuất chiến hay chưa */
  isFleetReady: boolean;
  /** Số phát bắn trúng */
  hitsCount: number;
  /** Số phát bắn trượt */
  missesCount: number;
}

/**
 * Giai đoạn thi đấu trong trận Hải Chiến
 * - 'placement': Giai đoạn dàn quân bí mật (kéo thả, xoay góc, tự động xếp)
 * - 'battle': Giai đoạn pháo kích đại dương
 * - 'ended': Trận đấu kết thúc
 */
export type BattleshipPhase = 'placement' | 'battle' | 'ended';

/**
 * Toàn bộ trạng thái trận Bắn Thuyền
 */
export interface BattleshipState {
  /** Danh sách bàn cờ của các người chơi (từ 2 đến 4 người) */
  boards: BattleshipPlayerBoard[];
  /** Chỉ số người chơi đang có lượt bắn */
  currentShooterIndex: number;
  /** Chỉ số người chơi đang là mục tiêu bị pháo kích */
  currentTargetIndex: number;
  /** Giai đoạn hiện tại của trận đấu */
  phase: BattleshipPhase;
  /** Người chiến thắng */
  winner: Player | null;
  /** Kích thước hải đồ (mặc định 10x10) */
  boardSize: number;
  /** Thông báo kết quả phát bắn vừa diễn ra (trúng, trượt, chìm tàu) */
  lastShotResult?: {
    shooterId: string;
    targetId: string;
    row: number;
    col: number;
    isHit: boolean;
    sunkShipName?: string;
  };
}


