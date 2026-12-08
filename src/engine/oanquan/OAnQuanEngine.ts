/**
 * @file OAnQuanEngine.ts
 * @summary Động cơ xử lý logic bàn cờ Ô Ăn Quan truyền thống Việt Nam
 * @description Quản lý bàn cờ 12 ô (10 dân, 2 quan), thuật toán rải sỏi chuẩn, bốc tiếp, ăn đúp liên hoàn, chèn dân và tính điểm kết thúc.
 */

import { Player } from '../../types/game';
import {
  HoleState,
  OAnQuanRules,
  OAnQuanState,
  SowingDirection,
  SowingStep,
} from '../../types/oanquan';

/**
 * @function createInitialOAnQuanHoles
 * @summary Khởi tạo 12 ô cờ với 50 viên sỏi dân và 2 quân quan
 * @returns {HoleState[]} Mảng 12 phần tử đại diện cho bàn cờ chuẩn
 * @description
 * - Ô 0 đến 4: 5 ô dân của Người chơi 1 (mỗi ô 5 dân)
 * - Ô 5: Ô Quan bên Phải (1 quân Quan)
 * - Ô 6 đến 10: 5 ô dân của Người chơi 2 (mỗi ô 5 dân)
 * - Ô 11: Ô Quan bên Trái (1 quân Quan)
 */
export function createInitialOAnQuanHoles(): HoleState[] {
  const holes: HoleState[] = [];

  for (let i = 0; i < 12; i++) {
    if (i === 5 || i === 11) {
      // Ô Quan
      holes.push({
        index: i,
        type: 'quan',
        stoneCount: 0,
        hasMandarinStone: true,
        ownerIndex: null,
      });
    } else {
      // Ô Dân (0-4 thuộc Đội 1, 6-10 thuộc Đội 2)
      holes.push({
        index: i,
        type: 'dan',
        stoneCount: 5,
        hasMandarinStone: false,
        ownerIndex: i >= 0 && i <= 4 ? 0 : 1,
      });
    }
  }

  return holes;
}

/**
 * @function createInitialOAnQuanState
 * @summary Khởi tạo toàn bộ trạng thái ván cờ Ô Ăn Quan ban đầu
 * @param {Player[]} players - Danh sách 2 người chơi
 * @param {OAnQuanRules} [rules] - Cấu hình luật (quy đổi quan 10 hoặc 5 dân, chèn dân)
 * @returns {OAnQuanState} Thực thể trạng thái ván đấu ban đầu
 */
export function createInitialOAnQuanState(
  players: Player[],
  rules: OAnQuanRules = { mandarinValue: 10, allowBorrowForChenDan: true }
): OAnQuanState {
  return {
    holes: createInitialOAnQuanHoles(),
    players,
    scores: [0, 0],
    currentPlayerIndex: 0,
    isGameOver: false,
    winner: null,
    rules,
    history: [],
    selectedHoleIndex: null,
    isAnimating: false,
  };
}

/**
 * @function getNextHoleIndex
 * @summary Lấy chỉ số ô tiếp theo theo chiều rải sỏi (vòng tròn 12 ô)
 * @param {number} currentIndex - Chỉ số ô hiện tại (0 đến 11)
 * @param {SowingDirection} direction - Chiều rải ('clockwise' hoặc 'counter_clockwise')
 * @returns {number} Chỉ số ô kế tiếp (từ 0 đến 11)
 */
export function getNextHoleIndex(currentIndex: number, direction: SowingDirection): number {
  if (direction === 'clockwise') {
    return (currentIndex + 1) % 12;
  } else {
    return (currentIndex - 1 + 12) % 12;
  }
}

/**
 * @function isValidOAnQuanMove
 * @summary Kiểm tra tính hợp lệ của một ô người chơi muốn chọn để bốc sỏi
 * @param {OAnQuanState} state - Trạng thái ván cờ
 * @param {number} holeIndex - Chỉ số ô cần kiểm tra
 * @param {number} playerIndex - Chỉ số người chơi thực hiện
 * @returns {boolean} true nếu ô đó thuộc quyền sở hữu của người chơi và có sỏi để bốc
 */
export function isValidOAnQuanMove(
  state: OAnQuanState,
  holeIndex: number,
  playerIndex: number
): boolean {
  if (state.isGameOver || state.isAnimating) return false;
  if (holeIndex < 0 || holeIndex >= 12) return false;

  const targetHole = state.holes[holeIndex];

  // Không được bốc quân từ ô Quan
  if (targetHole.type === 'quan') return false;

  // Phải thuộc hàng quân của người chơi
  if (targetHole.ownerIndex !== playerIndex) return false;

  // Ô phải có ít nhất 1 viên sỏi mới bốc được
  return targetHole.stoneCount > 0;
}

/**
 * @function getValidOAnQuanMoves
 * @summary Lấy danh sách các ô dân có thể bốc quân của người chơi trong lượt hiện tại
 * @param {OAnQuanState} state - Trạng thái bàn cờ
 * @param {number} playerIndex - Chỉ số người chơi
 * @returns {number[]} Danh sách chỉ số các ô hợp lệ
 */
export function getValidOAnQuanMoves(state: OAnQuanState, playerIndex: number): number[] {
  const valid: number[] = [];
  const startIdx = playerIndex === 0 ? 0 : 6;
  const endIdx = playerIndex === 0 ? 4 : 10;

  for (let i = startIdx; i <= endIdx; i++) {
    if (state.holes[i].stoneCount > 0) {
      valid.push(i);
    }
  }

  return valid;
}

/**
 * @function checkAndApplyChenDan
 * @summary Kiểm tra và tự động thi hành luật chèn dân nếu đến lượt mà 5 ô của người chơi đều hết sỏi
 * @param {OAnQuanState} state - Trạng thái ván cờ
 * @returns {OAnQuanState} Trạng thái sau khi chèn dân (mỗi ô được cộng 1 sỏi từ quỹ điểm)
 * @description Người chơi phải bỏ 5 viên sỏi đã ăn được để rải vào 5 ô của mình. Nếu không đủ sỏi, tính điểm âm (vay nợ).
 */
export function checkAndApplyChenDan(state: OAnQuanState): OAnQuanState {
  const playerIdx = state.currentPlayerIndex;
  const validMoves = getValidOAnQuanMoves(state, playerIdx);

  // Nếu vẫn còn ít nhất 1 ô có sỏi thì không cần chèn dân
  if (validMoves.length > 0) return state;

  // Nếu cả 2 ô quan đều đã hết thì không chèn dân nữa mà kết thúc ván
  if (!state.holes[5].hasMandarinStone && state.holes[5].stoneCount === 0 &&
      !state.holes[11].hasMandarinStone && state.holes[11].stoneCount === 0) {
    return state;
  }

  // Chèn 5 viên dân vào 5 ô của người chơi
  const newHoles = state.holes.map((h) => ({ ...h }));
  const startIdx = playerIdx === 0 ? 0 : 6;
  const endIdx = playerIdx === 0 ? 4 : 10;

  for (let i = startIdx; i <= endIdx; i++) {
    newHoles[i].stoneCount += 1;
  }

  const newScores = [...state.scores];
  newScores[playerIdx] -= 5; // Trừ 5 điểm sỏi bỏ ra chèn

  return {
    ...state,
    holes: newHoles,
    scores: newScores,
  };
}

/**
 * @function simulateSowing
 * @summary Mô phỏng trọn vẹn toàn bộ quá trình rải sỏi, bốc tiếp và ăn đúp liên hoàn
 * @param {HoleState[]} holes - Trạng thái các ô ban đầu
 * @param {number} startHoleIndex - Ô được bốc
 * @param {SowingDirection} direction - Chiều rải
 * @param {OAnQuanRules} rules - Quy tắc tính điểm quan
 * @returns {{ finalHoles: HoleState[]; totalCaptured: number; steps: SowingStep[] }} Bàn cờ sau lượt, tổng số điểm ăn được và chuỗi các bước rải
 */
export function simulateSowing(
  holes: HoleState[],
  startHoleIndex: number,
  direction: SowingDirection,
  rules: OAnQuanRules
): { finalHoles: HoleState[]; totalCaptured: number; steps: SowingStep[] } {
  const currentHoles = holes.map((h) => ({ ...h }));
  const steps: SowingStep[] = [];
  let totalCaptured = 0;

  let handStones = currentHoles[startHoleIndex].stoneCount;
  currentHoles[startHoleIndex].stoneCount = 0;

  steps.push({
    holeIndex: startHoleIndex,
    handCount: handStones,
    actionType: 'pickup',
    boardSnapshot: currentHoles.map((h) => ({ ...h })),
    description: `Bốc ${handStones} viên sỏi từ Ô ${startHoleIndex}`,
  });

  let currentIdx = startHoleIndex;

  while (true) {
    // 1. Rải sỏi từng viên một theo chiều đã chọn
    while (handStones > 0) {
      currentIdx = getNextHoleIndex(currentIdx, direction);
      currentHoles[currentIdx].stoneCount += 1;
      handStones--;

      steps.push({
        holeIndex: currentIdx,
        handCount: handStones,
        actionType: 'drop',
        boardSnapshot: currentHoles.map((h) => ({ ...h })),
        description: `Thả 1 sỏi vào Ô ${currentIdx} (còn ${handStones} trên tay)`,
      });
    }

    // 2. Khi sỏi trên tay vừa hết, kiểm tra ô kế tiếp
    const nextHoleIdx = getNextHoleIndex(currentIdx, direction);
    const nextHole = currentHoles[nextHoleIdx];

    // Trường hợp 2.1: Ô kế tiếp là ô Dân và CÓ sỏi -> BỐC TIẾP
    if (nextHole.type === 'dan' && nextHole.stoneCount > 0) {
      handStones = nextHole.stoneCount;
      nextHole.stoneCount = 0;
      currentIdx = nextHoleIdx;

      steps.push({
        holeIndex: currentIdx,
        handCount: handStones,
        actionType: 'pickup',
        boardSnapshot: currentHoles.map((h) => ({ ...h })),
        description: `Gặp ô có sỏi! Bốc tiếp ${handStones} viên từ Ô ${currentIdx}`,
      });
      continue;
    }

    // Trường hợp 2.2: Ô kế tiếp là ô Quan có quân -> Luật cổ truyền DỪNG LƯỢT (không được bốc ô quan)
    if (nextHole.type === 'quan' && (nextHole.hasMandarinStone || nextHole.stoneCount > 0)) {
      steps.push({
        holeIndex: nextHoleIdx,
        handCount: 0,
        actionType: 'stop',
        boardSnapshot: currentHoles.map((h) => ({ ...h })),
        description: `Chạm ô Quan ${nextHoleIdx}! Dừng lượt theo luật ngậm ngọc`,
      });
      break;
    }

    // Trường hợp 2.3: Ô kế tiếp TRỐNG -> Kiểm tra ô cách 1 khoảng để ĂN ĐIỂM (Ăn đúp liên hoàn)
    let checkEmptyIdx = nextHoleIdx;
    let keepCheckingChain = true;

    while (keepCheckingChain) {
      const targetIdx = getNextHoleIndex(checkEmptyIdx, direction);
      const targetHole = currentHoles[targetIdx];

      // Nếu ô mục tiêu có sỏi hoặc có quan -> ĂN HẾT
      const hasSomethingToEat = targetHole.hasMandarinStone || targetHole.stoneCount > 0;
      if (hasSomethingToEat) {
        let capturedInStep = targetHole.stoneCount;
        let isQuan = false;
        if (targetHole.hasMandarinStone) {
          capturedInStep += rules.mandarinValue;
          targetHole.hasMandarinStone = false;
          isQuan = true;
        }
        targetHole.stoneCount = 0;
        totalCaptured += capturedInStep;

        steps.push({
          holeIndex: targetIdx,
          handCount: 0,
          actionType: 'capture',
          capturedScore: capturedInStep,
          boardSnapshot: currentHoles.map((h) => ({ ...h })),
          description: isQuan
            ? `ĂN QUAN TẠI Ô ${targetIdx}! (+${capturedInStep} điểm)!`
            : `ĂN ${capturedInStep} SỎI TẠI Ô ${targetIdx}!`,
        });

        // Tiếp tục kiểm tra xem ô sau ô vừa ăn có trống không để ăn đúp
        const afterTargetIdx = getNextHoleIndex(targetIdx, direction);
        const afterTargetHole = currentHoles[afterTargetIdx];

        if (afterTargetHole.stoneCount === 0 && !afterTargetHole.hasMandarinStone) {
          // Ô sau ô vừa ăn lại trống -> tiếp tục chuỗi ăn đúp
          checkEmptyIdx = afterTargetIdx;
        } else {
          // Không còn ô trống kế tiếp -> kết thúc lượt ăn
          keepCheckingChain = false;
        }
      } else {
        // Gặp 2 ô trống liên tiếp hoặc ô mục tiêu cũng trống -> DỪNG LƯỢT
        steps.push({
          holeIndex: targetIdx,
          handCount: 0,
          actionType: 'stop',
          boardSnapshot: currentHoles.map((h) => ({ ...h })),
          description: `Gặp 2 ô trống liên tiếp. Dừng lượt.`,
        });
        keepCheckingChain = false;
      }
    }

    break;
  }

  return { finalHoles: currentHoles, totalCaptured, steps };
}

/**
 * @function executeOAnQuanTurn
 * @summary Thực hiện hoàn chỉnh một lượt đi trong Ô Ăn Quan và chuyển giao quyền chơi
 * @param {OAnQuanState} state - Trạng thái bàn cờ hiện tại
 * @param {number} startHoleIndex - Ô người chơi chọn bốc sỏi
 * @param {SowingDirection} direction - Hướng rải sỏi
 * @returns {OAnQuanState} Trạng thái bàn cờ mới sau lượt đi
 */
export function executeOAnQuanTurn(
  state: OAnQuanState,
  startHoleIndex: number,
  direction: SowingDirection
): OAnQuanState {
  if (!isValidOAnQuanMove(state, startHoleIndex, state.currentPlayerIndex)) {
    return state;
  }

  const { finalHoles, totalCaptured } = simulateSowing(
    state.holes,
    startHoleIndex,
    direction,
    state.rules
  );

  const newScores = [...state.scores];
  newScores[state.currentPlayerIndex] += totalCaptured;

  // Kiểm tra điều kiện kết thúc ván: Cả 2 ô Quan đều đã hết quân
  const bothMandarinGone =
    !finalHoles[5].hasMandarinStone &&
    finalHoles[5].stoneCount === 0 &&
    !finalHoles[11].hasMandarinStone &&
    finalHoles[11].stoneCount === 0;

  if (bothMandarinGone) {
    // Thu hoạch toàn bộ sỏi dân còn lại trên hàng của mỗi người
    let p0Rem = 0;
    for (let i = 0; i <= 4; i++) {
      p0Rem += finalHoles[i].stoneCount;
      finalHoles[i].stoneCount = 0;
    }
    let p1Rem = 0;
    for (let i = 6; i <= 10; i++) {
      p1Rem += finalHoles[i].stoneCount;
      finalHoles[i].stoneCount = 0;
    }

    newScores[0] += p0Rem;
    newScores[1] += p1Rem;

    const winner =
      newScores[0] > newScores[1]
        ? state.players[0]
        : newScores[1] > newScores[0]
        ? state.players[1]
        : null;

    return {
      ...state,
      holes: finalHoles,
      scores: newScores,
      isGameOver: true,
      winner,
      selectedHoleIndex: null,
    };
  }

  // Chuyển lượt sang đối thủ
  const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  let nextState: OAnQuanState = {
    ...state,
    holes: finalHoles,
    scores: newScores,
    currentPlayerIndex: nextPlayerIndex,
    selectedHoleIndex: null,
  };

  // Kiểm tra chèn dân nếu đối thủ không còn sỏi
  nextState = checkAndApplyChenDan(nextState);

  return nextState;
}
