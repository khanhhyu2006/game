/**
 * @file BattleshipEngine.ts
 * @summary Động cơ xử lý hải trận Bắn Thuyền (Hải Chiến / Battleship)
 * @description Quản lý đội hình 8 tàu chiến, kiểm tra khoảng cách an toàn khi dàn quân, xử lý pháo kích, cơ chế bắn trúng được bắn tiếp và tự động khoanh vùng an toàn quanh tàu chìm.
 */

import { Player } from '../../types/game';
import {
  BattleshipCellStatus,
  BattleshipPlayerBoard,
  BattleshipState,
  GridPoint,
  Ship,
  ShipOrientation,
  ShipType,
} from '../../types/battleship';

/**
 * Danh sách định nghĩa hạm đội 8 tàu chiến:
 * - 2 Thiết Giáp Hạm (4 ô)
 * - 3 Tuần Dương Hạm (3 ô)
 * - 2 Khu Trục Hạm (2 ô)
 * - 1 Tàu Tuần Tra (1 ô)
 */
export const FLEET_CONFIG: { type: ShipType; name: string; size: number; count: number }[] = [
  { type: 'battleship', name: 'Thiết Giáp Hạm', size: 4, count: 2 },
  { type: 'cruiser', name: 'Tuần Dương Hạm', size: 3, count: 3 },
  { type: 'destroyer', name: 'Khu Trục Hạm', size: 2, count: 2 },
  { type: 'patrol', name: 'Tàu Tuần Tra', size: 1, count: 1 },
];

/** Tổng số lượng tàu chiến trong một hạm đội đầy đủ (8 tàu) */
export const TOTAL_FLEET_COUNT = FLEET_CONFIG.reduce((sum, item) => sum + item.count, 0);

/**
 * @function createEmptyGrid
 * @summary Tạo lưới hải đồ kích thước size x size ban đầu toàn ô nước trống
 * @param {number} size - Kích thước cạnh lưới (mặc định 10)
 * @returns {BattleshipCellStatus[][]} Ma trận 2 chiều ngập tràn trạng thái 'empty'
 */
export function createEmptyGrid(size: number = 10): BattleshipCellStatus[][] {
  const grid: BattleshipCellStatus[][] = [];
  for (let r = 0; r < size; r++) {
    const row: BattleshipCellStatus[] = [];
    for (let c = 0; c < size; c++) {
      row.push('empty');
    }
    grid.push(row);
  }
  return grid;
}

/**
 * @function createInitialBattleshipPlayerBoard
 * @summary Tạo trạng thái hải đồ ban đầu cho một người chơi
 * @param {Player} player - Thông tin người chơi
 * @param {number} boardSize - Kích thước lưới hải đồ (10x10)
 * @returns {BattleshipPlayerBoard} Thực thể hải đồ người chơi
 */
export function createInitialBattleshipPlayerBoard(
  player: Player,
  boardSize: number = 10
): BattleshipPlayerBoard {
  return {
    player,
    shipsGrid: createEmptyGrid(boardSize),
    radarGrid: createEmptyGrid(boardSize),
    fleet: [],
    isFleetReady: false,
    hitsCount: 0,
    missesCount: 0,
  };
}

/**
 * @function createInitialBattleshipState
 * @summary Khởi tạo toàn bộ trận chiến Bắn Thuyền
 * @param {Player[]} players - Danh sách người chơi tham chiến (2 đến 4 người)
 * @param {number} boardSize - Kích thước bản đồ (mặc định 10)
 * @returns {BattleshipState} Thực thể trận đấu ở giai đoạn dàn quân ('placement')
 */
export function createInitialBattleshipState(
  players: Player[],
  boardSize: number = 10
): BattleshipState {
  const boards = players.map((p) => createInitialBattleshipPlayerBoard(p, boardSize));
  return {
    boards,
    currentShooterIndex: 0,
    currentTargetIndex: 1,
    phase: 'placement',
    winner: null,
    boardSize,
  };
}

/**
 * @function canPlaceShip
 * @summary Kiểm tra xem có thể đặt một con tàu vào tọa độ chỉ định hay không
 * @param {Ship[]} existingFleet - Danh sách các con tàu đã đặt trước đó
 * @param {number} boardSize - Kích thước hải đồ (10)
 * @param {number} row - Tọa độ hàng xuất phát
 * @param {number} col - Tọa độ cột xuất phát
 * @param {number} size - Chiều dài của tàu
 * @param {ShipOrientation} orientation - Hướng đặt ('horizontal' hoặc 'vertical')
 * @param {string} [ignoreShipId] - Bỏ qua ID tàu này nếu đang kéo dời vị trí tàu cũ
 * @returns {boolean} true nếu vị trí hoàn toàn nằm trong hải đồ và cách các tàu khác tối thiểu 1 ô (kể cả đường chéo)
 */
export function canPlaceShip(
  existingFleet: Ship[],
  boardSize: number,
  row: number,
  col: number,
  size: number,
  orientation: ShipOrientation,
  ignoreShipId?: string
): boolean {
  // 1. Kiểm tra biên bản đồ
  if (orientation === 'horizontal') {
    if (row < 0 || row >= boardSize || col < 0 || col + size > boardSize) return false;
  } else {
    if (row < 0 || row + size > boardSize || col < 0 || col >= boardSize) return false;
  }

  // Tập hợp các ô mà con tàu dự định chiếm giữ
  const proposedCells: GridPoint[] = [];
  for (let i = 0; i < size; i++) {
    proposedCells.push({
      row: orientation === 'horizontal' ? row : row + i,
      col: orientation === 'horizontal' ? col + i : col,
    });
  }

  // 2. Kiểm tra khoảng cách an toàn với tất cả các tàu khác trong hạm đội (kể cả ô chéo lân cận)
  for (const ship of existingFleet) {
    if (ignoreShipId && ship.id === ignoreShipId) continue;

    for (const shipPos of ship.positions) {
      for (const propPos of proposedCells) {
        const rowDiff = Math.abs(shipPos.row - propPos.row);
        const colDiff = Math.abs(shipPos.col - propPos.col);
        // Nếu khoảng cách Manhattan chéo hoặc kề <= 1 tức là chạm nhau
        if (rowDiff <= 1 && colDiff <= 1) {
          return false;
        }
      }
    }
  }

  return true;
}

/**
 * @function isFleetComplete
 * @summary Kiểm tra xem người chơi đã bố trí đủ 8 tàu chiến theo chuẩn quy định hay chưa
 * @param {Ship[]} fleet - Hạm đội hiện tại
 * @returns {boolean} true nếu đã đặt đủ 2 Thiết giáp hạm, 3 Tuần dương hạm, 2 Khu trục hạm và 1 Tàu tuần tra
 */
export function isFleetComplete(fleet: Ship[]): boolean {
  if (fleet.length !== TOTAL_FLEET_COUNT) return false;
  for (const cfg of FLEET_CONFIG) {
    const placed = fleet.filter((s) => s.type === cfg.type).length;
    if (placed !== cfg.count) return false;
  }
  return true;
}

/**
 * @function getRemainingShipsToPlace
 * @summary Lấy danh sách số lượng từng loại tàu chiến còn lại chưa được đặt lên bàn hải đồ
 * @param {Ship[]} fleet - Danh sách các tàu đã đặt
 * @returns {Array<{ type: ShipType; name: string; size: number; totalCount: number; placedCount: number; remainingCount: number }>}
 */
export function getRemainingShipsToPlace(fleet: Ship[]): {
  type: ShipType;
  name: string;
  size: number;
  totalCount: number;
  placedCount: number;
  remainingCount: number;
}[] {
  return FLEET_CONFIG.map((cfg) => {
    const placed = fleet.filter((s) => s.type === cfg.type).length;
    return {
      type: cfg.type,
      name: cfg.name,
      size: cfg.size,
      totalCount: cfg.count,
      placedCount: placed,
      remainingCount: Math.max(0, cfg.count - placed),
    };
  });
}

/**
 * @function placeShipOnGrid
 * @summary Đặt một con tàu mới lên bàn cờ tại tọa độ và góc xoay chỉ định
 * @param {Ship[]} fleet - Hạm đội hiện tại
 * @param {ShipType} shipType - Loại tàu cần đặt ('battleship', 'cruiser', 'destroyer', 'patrol')
 * @param {number} row - Tọa độ hàng bắt đầu
 * @param {number} col - Tọa độ cột bắt đầu
 * @param {ShipOrientation} orientation - Hướng đặt ('horizontal' hoặc 'vertical')
 * @param {number} boardSize - Kích thước lưới hải đồ (mặc định 10)
 * @returns {{ success: boolean; newFleet: Ship[]; error?: string }} Kết quả và hạm đội mới sau khi đặt
 */
export function placeShipOnGrid(
  fleet: Ship[],
  shipType: ShipType,
  row: number,
  col: number,
  orientation: ShipOrientation,
  boardSize: number = 10
): { success: boolean; newFleet: Ship[]; error?: string } {
  const config = FLEET_CONFIG.find((c) => c.type === shipType);
  if (!config) {
    return { success: false, newFleet: fleet, error: 'Loại tàu không hợp lệ' };
  }

  // Kiểm tra số lượng loại tàu này đã đặt hết chưa
  const existingCount = fleet.filter((s) => s.type === shipType).length;
  if (existingCount >= config.count) {
    return {
      success: false,
      newFleet: fleet,
      error: `Bạn đã đặt đủ ${config.count} chiếc ${config.name}!`,
    };
  }

  // Kiểm tra tính hợp lệ về biên và khoảng cách an toàn 1 ô
  if (!canPlaceShip(fleet, boardSize, row, col, config.size, orientation)) {
    return {
      success: false,
      newFleet: fleet,
      error: 'Vị trí này không hợp lệ hoặc nằm quá sát một tàu khác (phải cách tối thiểu 1 ô)!',
    };
  }

  const positions: GridPoint[] = [];
  for (let i = 0; i < config.size; i++) {
    positions.push({
      row: orientation === 'horizontal' ? row : row + i,
      col: orientation === 'horizontal' ? col + i : col,
    });
  }

  const newShip: Ship = {
    id: `ship_${shipType}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    type: shipType,
    name: config.name,
    size: config.size,
    orientation,
    positions,
    hitPositions: [],
    isSunk: false,
  };

  return {
    success: true,
    newFleet: [...fleet, newShip],
  };
}

/**
 * @function removeShipAtCell
 * @summary Thu hồi hoặc gỡ con tàu tại tọa độ chỉ định trả về hạm đội dự bị
 * @param {Ship[]} fleet - Hạm đội hiện tại
 * @param {number} row - Tọa độ hàng
 * @param {number} col - Tọa độ cột
 * @returns {{ success: boolean; newFleet: Ship[]; removedShip?: Ship }}
 */
export function removeShipAtCell(
  fleet: Ship[],
  row: number,
  col: number
): { success: boolean; newFleet: Ship[]; removedShip?: Ship } {
  const targetShip = fleet.find((s) => s.positions.some((p) => p.row === row && p.col === col));
  if (!targetShip) {
    return { success: false, newFleet: fleet };
  }
  const newFleet = fleet.filter((s) => s.id !== targetShip.id);
  return { success: true, newFleet, removedShip: targetShip };
}

/**
 * @function rotateShipAtCell
 * @summary Xoay góc 90 độ (Ngang sang Dọc hoặc ngược lại) một con tàu đang nằm trên bàn cờ
 * @param {Ship[]} fleet - Hạm đội hiện tại
 * @param {number} row - Tọa độ hàng của một ô thuộc tàu
 * @param {number} col - Tọa độ cột của một ô thuộc tàu
 * @param {number} boardSize - Kích thước hải đồ (10)
 * @returns {{ success: boolean; newFleet: Ship[]; error?: string }}
 */
export function rotateShipAtCell(
  fleet: Ship[],
  row: number,
  col: number,
  boardSize: number = 10
): { success: boolean; newFleet: Ship[]; error?: string } {
  const ship = fleet.find((s) => s.positions.some((p) => p.row === row && p.col === col));
  if (!ship) {
    return { success: false, newFleet: fleet, error: 'Không tìm thấy tàu tại ô này' };
  }

  const origin = ship.positions[0];
  const newOrientation: ShipOrientation =
    ship.orientation === 'horizontal' ? 'vertical' : 'horizontal';

  // Kiểm tra vị trí mới khi xoay quanh ô gốc origin
  if (!canPlaceShip(fleet, boardSize, origin.row, origin.col, ship.size, newOrientation, ship.id)) {
    return {
      success: false,
      newFleet: fleet,
      error: 'Không thể xoay tàu vì bị vướng biên hoặc quá sát tàu khác!',
    };
  }

  const newPositions: GridPoint[] = [];
  for (let i = 0; i < ship.size; i++) {
    newPositions.push({
      row: newOrientation === 'horizontal' ? origin.row : origin.row + i,
      col: newOrientation === 'horizontal' ? origin.col + i : origin.col,
    });
  }

  const newFleet = fleet.map((s) =>
    s.id === ship.id
      ? {
          ...s,
          orientation: newOrientation,
          positions: newPositions,
        }
      : s
  );

  return { success: true, newFleet };
}

/**
 * @function autoPlaceFleet
 * @summary Tự động sinh ngẫu nhiên vị trí hợp lệ cho toàn bộ 8 tàu chiến trong hạm đội
 * @param {number} boardSize - Kích thước lưới hải đồ (10x10)
 * @returns {Ship[]} Danh sách 8 tàu chiến đã được bố trí hoàn hảo
 * @description Phục vụ tính năng nút bấm "Tự động xếp ngẫu nhiên" hoặc tự động dàn quân cho Bot AI.
 */
export function autoPlaceFleet(boardSize: number = 10, random = Math.random): Ship[] {
  let attemptsOverall = 0;
  while (attemptsOverall < 25) {
    attemptsOverall++;
    const fleet: Ship[] = [];
    let shipIndex = 1;
    let success = true;

    for (const item of FLEET_CONFIG) {
      for (let c = 0; c < item.count; c++) {
        let placed = false;
        let attempts = 0;

        while (!placed && attempts < 500) {
          attempts++;
          const orientation: ShipOrientation = random() > 0.5 ? 'horizontal' : 'vertical';
          const row = Math.floor(random() * boardSize);
          const col = Math.floor(random() * boardSize);

          if (canPlaceShip(fleet, boardSize, row, col, item.size, orientation)) {
            const positions: GridPoint[] = [];
            for (let s = 0; s < item.size; s++) {
              positions.push({
                row: orientation === 'horizontal' ? row : row + s,
                col: orientation === 'horizontal' ? col + s : col,
              });
            }

            fleet.push({
              id: `ship_${shipIndex++}`,
              type: item.type,
              name: item.name,
              size: item.size,
              orientation,
              positions,
              hitPositions: [],
              isSunk: false,
            });

            placed = true;
          }
        }

        if (!placed) {
          success = false;
          break;
        }
      }
      if (!success) break;
    }

    if (success && fleet.length === TOTAL_FLEET_COUNT) {
      return fleet;
    }
  }

  return [];
}

/**
 * @function syncShipsGrid
 * @summary Cập nhật lại ma trận hiển thị shipsGrid từ danh sách các tàu chiến
 * @param {Ship[]} fleet - Hạm đội
 * @param {number} boardSize - Kích thước lưới (10)
 * @returns {BattleshipCellStatus[][]} Ma trận hiển thị trạng thái tàu và trúng đạn
 */
export function syncShipsGrid(fleet: Ship[], boardSize: number = 10, random = Math.random): BattleshipCellStatus[][] {
  const grid = createEmptyGrid(boardSize);
  for (const ship of fleet) {
    for (const pos of ship.positions) {
      grid[pos.row][pos.col] = 'ship';
    }
    for (const hit of ship.hitPositions) {
      grid[hit.row][hit.col] = 'hit';
    }
  }
  return grid;
}

/**
 * @function markPerimeterSafeZone
 * @summary Tự động khoanh vùng an toàn xung quanh một con tàu đã chìm hoàn toàn
 * @param {BattleshipCellStatus[][]} radarGrid - Lưới pháo kích của người bắn
 * @param {Ship} sunkShip - Con tàu vừa bị bắn chìm
 * @param {number} boardSize - Kích thước lưới
 * @returns {void}
 * @description Theo luật cấm đặt sát nhau, các ô xung quanh một tàu đã chìm chắc chắn không thể có tàu khác, hệ thống tự động đánh dấu để người chơi không lãng phí đạn bắn vào đó.
 */
export function markPerimeterSafeZone(
  radarGrid: BattleshipCellStatus[][],
  sunkShip: Ship,
  boardSize: number
): void {
  for (const pos of sunkShip.positions) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = pos.row + dr;
        const nc = pos.col + dc;
        if (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize) {
          if (radarGrid[nr][nc] === 'empty') {
            radarGrid[nr][nc] = 'sunk_perimeter';
          }
        }
      }
    }
  }
}

/**
 * @function processShot
 * @summary Xử lý một phát pháo kích vào tọa độ mục tiêu trên hải đồ đối thủ
 * @param {BattleshipState} state - Trạng thái trận đấu hiện tại
 * @param {number} targetRow - Hàng mục tiêu bắn
 * @param {number} targetCol - Cột mục tiêu bắn
 * @returns {BattleshipState} Trạng thái trận đấu sau phát bắn (bao gồm lượt bắn kế tiếp)
 */
export function processShot(
  state: BattleshipState,
  targetRow: number,
  targetCol: number,
  endsTurn = true
): BattleshipState {
  if (state.phase !== 'battle' || state.winner) return state;

  const shooterBoard = state.boards[state.currentShooterIndex];

  // Không bắn vào ô đã từng bắn trước đó
  const currentRadarCell = shooterBoard.radarGrid[targetRow]?.[targetCol];
  if (currentRadarCell !== 'empty') {
    return state;
  }

  // Bản sao sâu để giữ tính bất biến
  const newBoards = state.boards.map((b) => ({
    ...b,
    shipsGrid: b.shipsGrid.map((row) => [...row]),
    radarGrid: b.radarGrid.map((row) => [...row]),
    fleet: b.fleet.map((s) => ({
      ...s,
      positions: [...s.positions],
      hitPositions: [...s.hitPositions],
    })),
  }));

  const shooter = newBoards[state.currentShooterIndex];
  const target = newBoards[state.currentTargetIndex];

  // Kiểm tra xem tọa độ bắn có trúng con tàu nào không
  let hitShip: Ship | null = null;
  for (const ship of target.fleet) {
    for (const pos of ship.positions) {
      if (pos.row === targetRow && pos.col === targetCol) {
        hitShip = ship;
        break;
      }
    }
    if (hitShip) break;
  }

  const isHit = hitShip !== null;
  let sunkShipName: string | undefined;

  if (isHit && hitShip) {
    shooter.radarGrid[targetRow][targetCol] = 'hit';
    target.shipsGrid[targetRow][targetCol] = 'hit';
    shooter.hitsCount += 1;

    hitShip.hitPositions.push({ row: targetRow, col: targetCol });

    // Kiểm tra tàu có bị chìm hoàn toàn không
    if (hitShip.hitPositions.length === hitShip.size) {
      hitShip.isSunk = true;
      sunkShipName = hitShip.name;
      // Tự động khoanh vùng an toàn quanh con tàu chìm
      markPerimeterSafeZone(shooter.radarGrid, hitShip, state.boardSize);
    }
  } else {
    shooter.radarGrid[targetRow][targetCol] = 'miss';
    target.shipsGrid[targetRow][targetCol] = 'miss';
    shooter.missesCount += 1;
  }

  // Kiểm tra điều kiện thắng: Toàn bộ tàu của đối thủ đã chìm
  const allTargetShipsSunk = target.fleet.every((s) => s.isSunk);
  if (allTargetShipsSunk) {
    return {
      ...state,
      boards: newBoards,
      phase: 'ended',
      winner: shooter.player,
      lastShotResult: {
        shooterId: shooter.player.id,
        targetId: target.player.id,
        row: targetRow,
        col: targetCol,
        isHit,
        sunkShipName,
      },
    };
  }

  const switchTurn = endsTurn && !isHit;
  const nextShooterIndex = switchTurn ? state.currentTargetIndex : state.currentShooterIndex;
  const nextTargetIndex = switchTurn ? (nextShooterIndex + 1) % state.boards.length : state.currentTargetIndex;
  return {
    ...state,
    boards: newBoards,
    currentShooterIndex: nextShooterIndex,
    currentTargetIndex: nextTargetIndex,
    lastShotResult: {
      shooterId: shooter.player.id,
      targetId: target.player.id,
      row: targetRow,
      col: targetCol,
      isHit,
      sunkShipName,
    },
  };
}



