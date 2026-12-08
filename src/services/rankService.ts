/**
 * @file rankService.ts
 * @summary Quản lý hệ thống cấp bậc, danh hiệu và huân chương dân gian dựa trên điểm xếp hạng Elo
 * @description Phân cấp người chơi từ Tập Sự đến Kỳ Thánh Đại Việt, cung cấp huy hiệu màu sắc, biểu tượng vinh danh và tính toán tiến trình thăng hạng.
 */

/**
 * Cấu trúc thông tin của một cấp bậc kỳ nghệ
 */
export interface RankTier {
  /** Tên danh hiệu tiếng Việt đầy đủ */
  title: string;
  /** Huy hiệu vắn tắt hiển thị trên avatar */
  badge: string;
  /** Mức điểm Elo tối thiểu để đạt cấp */
  minElo: number;
  /** Mức điểm Elo tối đa của cấp này */
  maxElo: number;
  /** Màu sắc chủ đạo đại diện */
  color: string;
  /** Tên biểu tượng Ionicons */
  iconName: string;
}

/**
 * Danh sách 4 cấp bậc Kỳ Phẩm Dân Gian
 */
export const RANK_TIERS: RankTier[] = [
  {
    title: 'Tập Sự Dân Gian',
    badge: '🥉 TẬP SỰ',
    minElo: 0,
    maxElo: 1199,
    color: '#9CA3AF',
    iconName: 'shield-outline',
  },
  {
    title: 'Kỳ Thủ Huyện',
    badge: '🥈 KỲ THỦ',
    minElo: 1200,
    maxElo: 1399,
    color: '#3B82F6',
    iconName: 'shield',
  },
  {
    title: 'Trạng Nguyên / Danh Tướng',
    badge: '🥇 DANH TƯỚNG',
    minElo: 1400,
    maxElo: 1599,
    color: '#F59E0B',
    iconName: 'medal',
  },
  {
    title: 'Kỳ Thánh Đại Việt',
    badge: '👑 KỲ THÁNH',
    minElo: 1600,
    maxElo: 9999,
    color: '#EF4444',
    iconName: 'trophy',
  },
];

/**
 * @function getRankTier
 * @summary Lấy thông tin cấp bậc danh hiệu tương ứng với điểm Elo
 * @param {number} elo - Điểm xếp hạng hiện tại
 * @returns {RankTier} Cấp bậc kỳ nghệ
 */
export function getRankTier(elo: number): RankTier {
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (elo >= RANK_TIERS[i].minElo) {
      return RANK_TIERS[i];
    }
  }
  return RANK_TIERS[0];
}

/**
 * @function getRankProgress
 * @summary Tính toán phần trăm tiến độ hướng tới cấp bậc kế tiếp
 * @param {number} elo - Điểm xếp hạng hiện tại
 * @returns {{ currentTier: RankTier; nextTier: RankTier | null; progressPercent: number; eloNeeded: number }}
 */
export function getRankProgress(elo: number): {
  currentTier: RankTier;
  nextTier: RankTier | null;
  progressPercent: number;
  eloNeeded: number;
} {
  const currentTier = getRankTier(elo);
  const currentIndex = RANK_TIERS.findIndex((t) => t.title === currentTier.title);
  const nextTier = currentIndex < RANK_TIERS.length - 1 ? RANK_TIERS[currentIndex + 1] : null;

  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      progressPercent: 100,
      eloNeeded: 0,
    };
  }

  const span = nextTier.minElo - currentTier.minElo;
  const earned = Math.max(0, elo - currentTier.minElo);
  const progressPercent = Math.min(100, Math.max(0, Math.round((earned / span) * 100)));
  const eloNeeded = Math.max(0, nextTier.minElo - elo);

  return {
    currentTier,
    nextTier,
    progressPercent,
    eloNeeded,
  };
}
