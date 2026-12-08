/**
 * @file FindNumberEngine.ts
 * @summary Động cơ xử lý trò chơi Nhanh Mắt Tìm Số (1 - 100)
 * @description Xáo trộn lưới số ngẫu nhiên, cơ chế đua tay 4 góc, xác thực số mục tiêu, hình phạt đóng băng 1.5s khi bấm sai và tổng kết thời gian Time Attack.
 */

import { createSeededRandom } from '../../utils/seededRandom';
import { Player } from '../../types/game';
import {
  FindNumberMode,
  FindNumberRange,
  FindNumberState,
  NumberCell,
} from '../../types/findnumber';

/**
 * @function generateNumberGrid
 * @summary Sinh ma trận các ô số xáo trộn ngẫu nhiên từ 1 đến maxRange
 * @param {FindNumberRange} range - Quy mô số (50, 70 hoặc 100)
 * @returns {NumberCell[]} Danh sách các ô số được sắp xếp ngẫu nhiên trên lưới
 */
export function generateNumberGrid(range: FindNumberRange, seedStr?: string): NumberCell[] {
  // Tạo mảng từ 1 đến range
  const numbers: number[] = [];
  for (let i = 1; i <= range; i++) {
    numbers.push(i);
  }

  // Thuật toán xáo bài Fisher-Yates Shuffle (hỗ trợ seed ngẫu nhiên cho đồng bộ 2 máy)
  const random = seedStr ? createSeededRandom(seedStr) : Math.random;
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  // Xác định số cột hiển thị tối ưu theo quy mô:
  // 50: lưới 5x10 (5 hàng, 10 cột hoặc 10 hàng 5 cột)
  const cols = range === 100 ? 10 : range === 70 ? 7 : 5;

  return numbers.map((val, idx) => ({
    value: val,
    row: Math.floor(idx / cols),
    col: idx % cols,
    isFound: false,
  }));
}

/**
 * @function createInitialFindNumberState
 * @summary Khởi tạo trạng thái ban đầu của một ván thi tài Tìm Số
 * @param {Player[]} players - Danh sách người chơi tham gia (1 đến 4 người)
 * @param {FindNumberRange} range - Giới hạn số cần tìm (50, 70 hoặc 100)
 * @param {FindNumberMode} mode - Chế độ thi đấu ('time_attack', 'split_2p', 'quadrant_4p')
 * @returns {FindNumberState} Trạng thái ván đấu ban đầu
 */
export function createInitialFindNumberState(
  players: Player[],
  range: FindNumberRange = 50,
  mode: FindNumberMode = 'time_attack',
  seedStr?: string
): FindNumberState {
  const freezeStates: Record<string, { freezeUntilTimestamp: number; isFrozen: boolean }> = {};
  const stats: Record<string, { correctCount: number; wrongCount: number }> = {};

  for (const p of players) {
    freezeStates[p.id] = { freezeUntilTimestamp: 0, isFrozen: false };
    stats[p.id] = { correctCount: 0, wrongCount: 0 };
  }

  return {
    range,
    mode,
    players,
    grid: generateNumberGrid(range, seedStr),
    currentTargetNumber: 1,
    startTimestamp: Date.now(),
    elapsedSeconds: 0,
    freezeStates,
    isGameOver: false,
    winner: null,
    stats,
  };
}

/**
 * @function handleCellClick
 * @summary Xử lý sự kiện người chơi chạm vào một ô số trên bảng
 * @param {FindNumberState} state - Trạng thái trò chơi hiện tại
 * @param {string} playerId - Định danh người chơi chạm vào ô
 * @param {number} clickedValue - Giá trị số trên ô vừa chạm
 * @returns {{ newState: FindNumberState; isCorrect: boolean; isFrozen: boolean }} Kết quả kiểm tra và trạng thái mới
 * @description
 * - Nếu đang bị phạt đóng băng: Thao tác bị chặn hoàn toàn.
 * - Nếu bấm ĐÚNG số mục tiêu (currentTargetNumber): +1 điểm, chuyển sang số tiếp theo (currentTargetNumber++).
 * - Nếu bấm SAI: Nhận án phạt đóng băng 1.5 giây (1500ms).
 */
export function handleCellClick(
  state: FindNumberState,
  playerId: string,
  clickedValue: number,
  now = Date.now()
): { newState: FindNumberState; isCorrect: boolean; isFrozen: boolean } {
  if (state.isGameOver) {
    return { newState: state, isCorrect: false, isFrozen: false };
  }


  const playerFreeze = state.freezeStates[playerId];

  // Kiểm tra trạng thái phạt đóng băng
  if (playerFreeze && playerFreeze.freezeUntilTimestamp > now) {
    return { newState: state, isCorrect: false, isFrozen: true };
  }

  const currentPlayer = state.players.find((p) => p.id === playerId);
  const color = currentPlayer ? currentPlayer.color : '#3B82F6';

  const newStats = { ...state.stats };
  const newFreezeStates = { ...state.freezeStates };

  // 1. Kiểm tra BẤM ĐÚNG
  if (clickedValue === state.currentTargetNumber) {
    newStats[playerId] = {
      ...newStats[playerId],
      correctCount: (newStats[playerId]?.correctCount || 0) + 1,
    };

    const newPlayers = state.players.map((p) =>
      p.id === playerId ? { ...p, score: p.score + 1 } : p
    );

    const newGrid = state.grid.map((cell) =>
      cell.value === clickedValue
        ? { ...cell, isFound: true, foundByPlayerId: playerId, foundColor: color }
        : cell
    );

    const nextTarget = state.currentTargetNumber + 1;
    const isGameOver = nextTarget > state.range;

    let winner: Player | null = null;
    if (isGameOver) {
      // Tìm người có điểm số cao nhất
      const highestScore = Math.max(...newPlayers.map((player) => player.score));
      const leaders = newPlayers.filter((player) => player.score === highestScore);
      winner = leaders.length === 1 ? leaders[0] : null;
    }

    const newState: FindNumberState = {
      ...state,
      grid: newGrid,
      players: newPlayers,
      currentTargetNumber: nextTarget,
      isGameOver,
      winner,
      stats: newStats,
    };

    return { newState, isCorrect: true, isFrozen: false };
  }

  // 2. BẤM SAI -> Phạt đóng băng 1.5 giây (1500ms)
  newStats[playerId] = {
    ...newStats[playerId],
    wrongCount: (newStats[playerId]?.wrongCount || 0) + 1,
  };

  newFreezeStates[playerId] = {
    freezeUntilTimestamp: now + 1500, // Đóng băng 1.5 giây
    isFrozen: true,
  };

  const newState: FindNumberState = {
    ...state,
    freezeStates: newFreezeStates,
    stats: newStats,
  };

  return { newState, isCorrect: false, isFrozen: true };
}

/**
 * @function updateElapsedTime
 * @summary Cập nhật số giây đã trôi qua phục vụ đồng hồ bấm giờ Time Attack
 * @param {FindNumberState} state - Trạng thái trò chơi
 * @returns {FindNumberState} Trạng thái với số giây được cập nhật
 */
export function updateElapsedTime(state: FindNumberState): FindNumberState {
  if (state.isGameOver) return state;
  const elapsed = Math.floor((Date.now() - state.startTimestamp) / 1000);
  const now = Date.now();
  let freezeChanged = false;
  const newFreezeStates = { ...state.freezeStates };

  for (const [pid, f] of Object.entries(newFreezeStates)) {
    if (f.isFrozen && f.freezeUntilTimestamp <= now) {
      newFreezeStates[pid] = { ...f, isFrozen: false };
      freezeChanged = true;
    }
  }

  return {
    ...state,
    elapsedSeconds: elapsed,
    freezeStates: freezeChanged ? newFreezeStates : state.freezeStates,
  };
}


