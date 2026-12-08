/**
 * @file BattleshipAI.ts
 * @summary Trí tuệ nhân tạo (AI Engine) cho Bắn Thuyền với 4 cấp độ pháo kích
 * @description Thuật toán từ Bắn ngẫu nhiên (Cấp 1), Săn lùng mục tiêu Hunt & Target (Cấp 2), Lưới chẵn lẻ Parity (Cấp 3) đến Bản đồ xác suất mật độ Probability Density Map (Cấp 4).
 */

import { BattleshipCellStatus, GridPoint, Ship } from '../../types/battleship';
import { AIDifficulty } from '../../types/game';

/**
 * @function getUnshotCells
 * @summary Lấy danh sách tất cả các ô trên radar chưa từng bị pháo kích
 * @param {BattleshipCellStatus[][]} radar - Lưới radar của bot
 * @returns {GridPoint[]} Danh sách các tọa độ trống
 */
function getUnshotCells(radar: BattleshipCellStatus[][]): GridPoint[] {
  const cells: GridPoint[] = [];
  const size = radar.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (radar[r][c] === 'empty') {
        cells.push({ row: r, col: c });
      }
    }
  }
  return cells;
}

/**
 * @function getBeginnerBattleshipShot
 * @summary Thuật toán Cấp 1 (Dễ): Bắn ngẫu nhiên vào một ô chưa từng bắn
 * @param {BattleshipCellStatus[][]} radar - Lưới radar pháo kích
 * @returns {GridPoint | null} Tọa độ bắn ngẫu nhiên
 */
function getBeginnerBattleshipShot(radar: BattleshipCellStatus[][]): GridPoint | null {
  const unshot = getUnshotCells(radar);
  if (unshot.length === 0) return null;
  return unshot[Math.floor(Math.random() * unshot.length)];
}

/**
 * @function getHuntAndTargetShot
 * @summary Thuật toán Cấp 2 (Trung bình): Tìm kiếm các ô trúng đạn chưa chìm và bắn thăm dò 4 ô lân cận (Trục chữ thập)
 * @param {BattleshipCellStatus[][]} radar - Lưới radar
 * @returns {GridPoint | null} Tọa độ bắn mục tiêu
 */
function getHuntAndTargetShot(radar: BattleshipCellStatus[][]): GridPoint | null {
  const size = radar.length;
  const hitCells: GridPoint[] = [];

  // Tìm các ô trúng đạn (hit) trên radar
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (radar[r][c] === 'hit') {
        hitCells.push({ row: r, col: c });
      }
    }
  }

  // 1. Giai đoạn Target (Mục tiêu): Nếu có ô trúng đạn, bắn vào các ô liền kề trống
  for (const hit of hitCells) {
    const crossNeighbors: [number, number][] = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ];

    for (const [dr, dc] of crossNeighbors) {
      const nr = hit.row + dr;
      const nc = hit.col + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && radar[nr][nc] === 'empty') {
        return { row: nr, col: nc };
      }
    }
  }

  // 2. Giai đoạn Hunt (Săn lùng): Bắn ngẫu nhiên nếu không có mục tiêu dở dang
  return getBeginnerBattleshipShot(radar);
}

/**
 * @function getParityHuntShot
 * @summary Thuật toán Cấp 3 (Khó): Áp dụng mạng lưới bàn cờ chẵn lẻ (Parity) kết hợp Hunt & Target
 * @param {BattleshipCellStatus[][]} radar - Lưới radar
 * @param {Ship[]} enemyFleet - Danh sách tàu đối thủ để biết kích thước tàu nhỏ nhất còn sống
 * @returns {GridPoint | null} Tọa độ bắn
 */
function getParityHuntShot(radar: BattleshipCellStatus[][], enemyFleet: Ship[]): GridPoint | null {
  // Ưu tiên hoàn tất mục tiêu đang bị bắn trúng trước
  const targetShot = getHuntAndTargetShot(radar);
  // Nếu targetShot không phải ngẫu nhiên (tức là đã tìm thấy ô lân cận của ô trúng đạn)
  const size = radar.length;
  let hasActiveHit = false;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (radar[r][c] === 'hit') {
        // Kiểm tra xem có ô trống xung quanh ô hit này không
        const cross = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (const [dr, dc] of cross) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && radar[nr][nc] === 'empty') {
            hasActiveHit = true;
            break;
          }
        }
      }
      if (hasActiveHit) break;
    }
    if (hasActiveHit) break;
  }

  if (hasActiveHit && targetShot) {
    return targetShot;
  }

  // Tìm kích thước tàu nhỏ nhất chưa chìm
  const aliveShips = enemyFleet.filter((s) => !s.isSunk);
  const minShipSize = aliveShips.length > 0 ? Math.min(...aliveShips.map((s) => s.size)) : 2;

  // Lọc các ô unshot thỏa mãn điều kiện lưới Parity (r + c) % minShipSize === 0
  const unshot = getUnshotCells(radar);
  const parityCandidates = unshot.filter((pt) => (pt.row + pt.col) % minShipSize === 0);

  if (parityCandidates.length > 0) {
    return parityCandidates[Math.floor(Math.random() * parityCandidates.length)];
  }

  return getBeginnerBattleshipShot(radar);
}

/**
 * @function calculateProbabilityDensityMap
 * @summary Tạo bản đồ ma trận xác suất mật độ tàu (Probability Density Map)
 * @param {BattleshipCellStatus[][]} radar - Lưới radar của bot
 * @param {Ship[]} enemyFleet - Hạm đội đối thủ
 * @returns {number[][]} Ma trận mật độ xác suất của từng ô (giá trị càng cao, khả năng có tàu càng lớn)
 */
function calculateProbabilityDensityMap(
  radar: BattleshipCellStatus[][],
  enemyFleet: Ship[]
): number[][] {
  const size = radar.length;
  const density: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  const aliveShips = enemyFleet.filter((s) => !s.isSunk);

  // Thử đặt giả định từng con tàu còn sống vào mọi vị trí có thể trên radar
  for (const ship of aliveShips) {
    const shipLen = ship.size;

    // 1. Thử hướng Ngang (Horizontal)
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - shipLen; c++) {
        let canFit = true;
        let hitsCount = 0;

        for (let k = 0; k < shipLen; k++) {
          const cell = radar[r][c + k];
          if (cell === 'miss' || cell === 'sunk_perimeter') {
            canFit = false;
            break;
          }
          if (cell === 'hit') {
            hitsCount++;
          }
        }

        if (canFit) {
          // Trọng số cộng dồn: Nếu ô nằm trong dải chứa các phát trúng đạn trước đó, xác suất tăng vọt
          const weight = 1 + hitsCount * 25;
          for (let k = 0; k < shipLen; k++) {
            if (radar[r][c + k] === 'empty') {
              density[r][c + k] += weight;
            }
          }
        }
      }
    }

    // 2. Thử hướng Dọc (Vertical)
    for (let r = 0; r <= size - shipLen; r++) {
      for (let c = 0; c < size; c++) {
        let canFit = true;
        let hitsCount = 0;

        for (let k = 0; k < shipLen; k++) {
          const cell = radar[r + k][c];
          if (cell === 'miss' || cell === 'sunk_perimeter') {
            canFit = false;
            break;
          }
          if (cell === 'hit') {
            hitsCount++;
          }
        }

        if (canFit) {
          const weight = 1 + hitsCount * 25;
          for (let k = 0; k < shipLen; k++) {
            if (radar[r + k][c] === 'empty') {
              density[r + k][c] += weight;
            }
          }
        }
      }
    }
  }

  return density;
}

/**
 * @function getNightmareBattleshipShot
 * @summary Thuật toán Cấp 4 (Ác mộng): Sử dụng Bản đồ mật độ xác suất để khai hỏa vào ô có tỷ lệ trúng cao nhất
 * @param {BattleshipCellStatus[][]} radar - Lưới radar
 * @param {Ship[]} enemyFleet - Hạm đội đối thủ
 * @returns {GridPoint | null} Tọa độ bắn xác suất đỉnh cao
 */
function getNightmareBattleshipShot(
  radar: BattleshipCellStatus[][],
  enemyFleet: Ship[]
): GridPoint | null {
  const density = calculateProbabilityDensityMap(radar, enemyFleet);
  const size = radar.length;

  let maxDensity = -1;
  let bestPoints: GridPoint[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (radar[r][c] === 'empty') {
        const d = density[r][c];
        if (d > maxDensity) {
          maxDensity = d;
          bestPoints = [{ row: r, col: c }];
        } else if (d === maxDensity) {
          bestPoints.push({ row: r, col: c });
        }
      }
    }
  }

  if (bestPoints.length > 0) {
    return bestPoints[Math.floor(Math.random() * bestPoints.length)];
  }

  return getBeginnerBattleshipShot(radar);
}

/**
 * @function getBestBattleshipShot
 * @summary Điểm vào chính xác định tọa độ pháo kích tiếp theo cho AI theo cấp độ
 * @param {BattleshipCellStatus[][]} radar - Lưới radar của bot
 * @param {Ship[]} enemyFleet - Hạm đội tàu của đối thủ
 * @param {AIDifficulty} difficulty - Cấp độ pháo kích thông minh
 * @returns {GridPoint | null} Tọa độ (row, col) bắn tối ưu
 */
export function getBestBattleshipShot(
  radar: BattleshipCellStatus[][],
  enemyFleet: Ship[],
  difficulty: AIDifficulty
): GridPoint | null {
  switch (difficulty) {
    case 'beginner':
      return getBeginnerBattleshipShot(radar);
    case 'intermediate':
      return getHuntAndTargetShot(radar);
    case 'expert':
      return getParityHuntShot(radar, enemyFleet);
    case 'nightmare':
      return getNightmareBattleshipShot(radar, enemyFleet);
    case 'adaptive': {
      // AI thích ứng: nếu đối thủ còn ít hơn 4 tàu, kích hoạt bản đồ mật độ xác suất cao cấp
      const aliveCount = enemyFleet.filter((s) => !s.isSunk).length;
      return aliveCount <= 4 ? getNightmareBattleshipShot(radar, enemyFleet) : getParityHuntShot(radar, enemyFleet);
    }
    default:
      return getBeginnerBattleshipShot(radar);
  }
}
