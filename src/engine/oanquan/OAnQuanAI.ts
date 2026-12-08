/**
 * @file OAnQuanAI.ts
 * @summary Trí tuệ nhân tạo (AI Engine) cho Ô Ăn Quan với 4 cấp độ chiến thuật
 * @description Tính toán nước rải tối ưu: Ngẫu nhiên (Cấp 1), Ăn tham lam tối đa (Cấp 2), Dự báo phản công tránh nuôi mồi (Cấp 3) và Chiếm Quan - Ép chèn dân (Cấp 4).
 */

import { AIDifficulty } from '../../types/game';
import { OAnQuanState, SowingDirection } from '../../types/oanquan';
import { getValidOAnQuanMoves, simulateSowing } from './OAnQuanEngine';

/** Cặp thông số quyết định một nước đi trong Ô Ăn Quan */
export interface OAnQuanMoveChoice {
  holeIndex: number;
  direction: SowingDirection;
}

/**
 * @function getBeginnerOAnQuanMove
 * @summary Thuật toán Cấp 1 (Dễ): Chọn ngẫu nhiên một ô dân và một chiều rải hợp lệ
 * @param {number[]} validMoves - Danh sách các ô có sỏi
 * @returns {OAnQuanMoveChoice} Nước đi ngẫu nhiên
 */
function getBeginnerOAnQuanMove(validMoves: number[]): OAnQuanMoveChoice {
  const hole = validMoves[Math.floor(Math.random() * validMoves.length)];
  const dir: SowingDirection = Math.random() > 0.5 ? 'clockwise' : 'counter_clockwise';
  return { holeIndex: hole, direction: dir };
}

/**
 * @function getIntermediateOAnQuanMove
 * @summary Thuật toán Cấp 2 (Trung bình): Tìm nước đi ăn được nhiều điểm nhất ngay trong lượt hiện tại
 * @param {OAnQuanState} state - Trạng thái bàn cờ
 * @param {number[]} validMoves - Các ô có thể bốc
 * @returns {OAnQuanMoveChoice} Nước đi có điểm ăn trước mắt cao nhất
 */
function getIntermediateOAnQuanMove(state: OAnQuanState, validMoves: number[]): OAnQuanMoveChoice {
  let bestScore = -1;
  let bestChoice: OAnQuanMoveChoice = {
    holeIndex: validMoves[0],
    direction: 'clockwise',
  };

  const directions: SowingDirection[] = ['clockwise', 'counter_clockwise'];

  for (const hole of validMoves) {
    for (const dir of directions) {
      const { totalCaptured } = simulateSowing(state.holes, hole, dir, state.rules);
      if (totalCaptured > bestScore) {
        bestScore = totalCaptured;
        bestChoice = { holeIndex: hole, direction: dir };
      }
    }
  }

  return bestChoice;
}

/**
 * @function getExpertOAnQuanMove
 * @summary Thuật toán Cấp 3 (Khó): Dự đoán phản đòn của đối thủ ở lượt sau, tránh rải quân nuôi mồi
 * @param {OAnQuanState} state - Trạng thái bàn cờ
 * @param {number[]} validMoves - Các ô có thể bốc
 * @returns {OAnQuanMoveChoice} Nước đi có hiệu số (điểm mình ăn được - điểm đối thủ có thể ăn) tối đa
 */
function getExpertOAnQuanMove(state: OAnQuanState, validMoves: number[]): OAnQuanMoveChoice {
  let bestEval = -Infinity;
  let bestChoice: OAnQuanMoveChoice = {
    holeIndex: validMoves[0],
    direction: 'clockwise',
  };

  const directions: SowingDirection[] = ['clockwise', 'counter_clockwise'];
  const oppPlayerIdx = (state.currentPlayerIndex + 1) % 2;
  const oppStart = oppPlayerIdx === 0 ? 0 : 6;
  const oppEnd = oppPlayerIdx === 0 ? 4 : 10;

  for (const hole of validMoves) {
    for (const dir of directions) {
      const { finalHoles, totalCaptured } = simulateSowing(state.holes, hole, dir, state.rules);

      // Mô phỏng nước đi đáp trả tốt nhất của đối thủ trên bàn cờ vừa tạo ra
      let oppMaxCapture = 0;
      for (let oppHole = oppStart; oppHole <= oppEnd; oppHole++) {
        if (finalHoles[oppHole].stoneCount > 0) {
          for (const oppDir of directions) {
            const oppSim = simulateSowing(finalHoles, oppHole, oppDir, state.rules);
            if (oppSim.totalCaptured > oppMaxCapture) {
              oppMaxCapture = oppSim.totalCaptured;
            }
          }
        }
      }

      // Đánh giá: Ưu tiên điểm mình ăn được và giảm thiểu nguy cơ bị đối thủ phản kích
      const evalScore = totalCaptured * 1.5 - oppMaxCapture;
      if (evalScore > bestEval) {
        bestEval = evalScore;
        bestChoice = { holeIndex: hole, direction: dir };
      }
    }
  }

  return bestChoice;
}

/**
 * @function getNightmareOAnQuanMove
 * @summary Thuật toán Cấp 4 (Ác mộng): Chiến lược cấp cao - Săn lùng quân Quan và ép đối thủ cạn sỏi phải chèn dân
 * @param {OAnQuanState} state - Trạng thái bàn cờ
 * @param {number[]} validMoves - Các ô có thể bốc
 * @returns {OAnQuanMoveChoice} Nước đi chiến lược toàn diện nhất
 */
function getNightmareOAnQuanMove(state: OAnQuanState, validMoves: number[]): OAnQuanMoveChoice {
  let bestScore = -Infinity;
  let bestChoice: OAnQuanMoveChoice = {
    holeIndex: validMoves[0],
    direction: 'clockwise',
  };

  const directions: SowingDirection[] = ['clockwise', 'counter_clockwise'];
  const oppPlayerIdx = (state.currentPlayerIndex + 1) % 2;
  const oppStart = oppPlayerIdx === 0 ? 0 : 6;
  const oppEnd = oppPlayerIdx === 0 ? 4 : 10;

  for (const hole of validMoves) {
    for (const dir of directions) {
      const { finalHoles, totalCaptured } = simulateSowing(state.holes, hole, dir, state.rules);

      let strategyBonus = 0;

      // Thưởng lớn nếu ăn được quân Quan (mục tiêu cốt lõi để kết thúc ván thắng lợi)
      if (totalCaptured >= state.rules.mandarinValue) {
        strategyBonus += 25;
      }

      // Kiểm tra xem đối thủ có bị cạn kiệt sỏi ở hàng của họ để buộc phải chèn dân (-5 điểm) không
      let oppHasMove = false;
      for (let h = oppStart; h <= oppEnd; h++) {
        if (finalHoles[h].stoneCount > 0) {
          oppHasMove = true;
          break;
        }
      }
      if (!oppHasMove) {
        strategyBonus += 15; // Ép đối thủ phạt chèn dân thành công
      }

      // Tính phản đòn lớn nhất của đối thủ
      let oppMaxCapture = 0;
      for (let oppHole = oppStart; oppHole <= oppEnd; oppHole++) {
        if (finalHoles[oppHole].stoneCount > 0) {
          for (const oppDir of directions) {
            const oppSim = simulateSowing(finalHoles, oppHole, oppDir, state.rules);
            if (oppSim.totalCaptured > oppMaxCapture) {
              oppMaxCapture = oppSim.totalCaptured;
            }
          }
        }
      }

      const totalEval = totalCaptured * 2.0 - oppMaxCapture + strategyBonus;
      if (totalEval > bestScore) {
        bestScore = totalEval;
        bestChoice = { holeIndex: hole, direction: dir };
      }
    }
  }

  return bestChoice;
}

/**
 * @function getBestOAnQuanMove
 * @summary Xác định lựa chọn ô bốc sỏi và chiều rải sỏi tối ưu cho AI theo cấp độ
 * @param {OAnQuanState} state - Trạng thái bàn cờ Ô Ăn Quan hiện tại
 * @param {AIDifficulty} difficulty - Cấp độ thông minh ('beginner', 'intermediate', 'expert', 'nightmare')
 * @returns {OAnQuanMoveChoice | null} Quyết định nước đi (ô bốc và chiều rải) hoặc null nếu không còn sỏi
 */
export function getBestOAnQuanMove(
  state: OAnQuanState,
  difficulty: AIDifficulty
): OAnQuanMoveChoice | null {
  const validMoves = getValidOAnQuanMoves(state, state.currentPlayerIndex);
  if (validMoves.length === 0) return null;

  switch (difficulty) {
    case 'beginner':
      return getBeginnerOAnQuanMove(validMoves);
    case 'intermediate':
      return getIntermediateOAnQuanMove(state, validMoves);
    case 'expert':
      return getExpertOAnQuanMove(state, validMoves);
    case 'nightmare':
      return getNightmareOAnQuanMove(state, validMoves);
    case 'adaptive': {
      // AI thích ứng: nếu đang thua điểm thì kích hoạt tính toán chiếm Quan cao cấp
      const myScore = state.scores[state.currentPlayerIndex] || 0;
      const oppScore = state.scores[(state.currentPlayerIndex + 1) % 2] || 0;
      return myScore < oppScore ? getNightmareOAnQuanMove(state, validMoves) : getExpertOAnQuanMove(state, validMoves);
    }
    default:
      return { holeIndex: validMoves[0], direction: 'clockwise' };
  }
}
