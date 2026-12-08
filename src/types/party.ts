/**
 * @file party.ts
 * @summary Định nghĩa kiểu dữ liệu cho Chế độ Hỗn Chiến Party & Đột Biến (Party Chaos Mode)
 * @description Bao gồm Thẻ Kỹ Năng Thần Bí (Power-up Cards) cho Caro & Bắn Thuyền, Cờ Chớp 5s (Speed Blitz).
 */

/** Loại kỹ năng thẻ bài trong Caro */
export type CaroCardType = 'bomb_destroy' | 'convert_piece' | 'double_turn';

/** Loại kỹ năng thẻ bài trong Bắn Thuyền */
export type BattleshipCardType = 'radar_scan' | 'cluster_bomb' | 'smoke_screen';

/** Thẻ kỹ năng party */
export interface PartyCard {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  type: CaroCardType | BattleshipCardType;
  used: boolean;
}

/** Danh sách thẻ kỹ năng cho Caro */
export const CARO_PARTY_CARDS: Omit<PartyCard, 'used'>[] = [
  {
    id: 'caro_bomb',
    name: 'Bom Hủy Diệt',
    description: 'Chạm vào 1 quân cờ của đối phương để kích nổ xóa bỏ',
    icon: 'flame',
    color: '#EF4444',
    type: 'bomb_destroy',
  },
  {
    id: 'caro_convert',
    name: 'Đổi Màu Cờ',
    description: 'Chạm vào 1 quân địch để quy phục đổi thành quân của mình',
    icon: 'sync-circle',
    color: '#8B5CF6',
    type: 'convert_piece',
  },
  {
    id: 'caro_double',
    name: 'Đi Lượt Kép',
    description: 'Kích hoạt để được đi liền 2 nước cờ trong 1 lượt',
    icon: 'flash',
    color: '#F59E0B',
    type: 'double_turn',
  },
];

/** Danh sách thẻ kỹ năng cho Bắn Thuyền */
export const BATTLESHIP_PARTY_CARDS: Omit<PartyCard, 'used'>[] = [
  {
    id: 'ship_radar',
    name: 'Radar Vệ Tinh',
    description: 'Quét vùng 3x3 để phát hiện xem có bóng dáng tàu địch không',
    icon: 'scan',
    color: '#06B6D4',
    type: 'radar_scan',
  },
  {
    id: 'ship_cluster',
    name: 'Bom Chùm 4 Ô',
    description: 'Bắn oanh tạc cùng lúc chữ thập 4 ô lân cận',
    icon: 'nuclear',
    color: '#F97316',
    type: 'cluster_bomb',
  },
  {
    id: 'ship_smoke',
    name: 'Khiên Khói Mù',
    description: 'Giấu tọa độ hạm đội của bạn trong làn sương mù ảo ảnh',
    icon: 'cloudy',
    color: '#6B7280',
    type: 'smoke_screen',
  },
];
