/**
 * @file FindNumberAI.ts
 * @summary Trí tuệ nhân tạo (AI Engine) mô phỏng tốc độ quan sát và bấm số
 * @description Giả lập độ trễ phản xạ tự nhiên của con người và máy tính theo 4 cấp độ: Chậm chạp (Cấp 1), Vừa phải (Cấp 2), Nhanh mắt (Cấp 3) và Thần tốc (Cấp 4).
 */

import { AIDifficulty } from '../../types/game';
import { FindNumberState } from '../../types/findnumber';

/**
 * @function getBotReactionDelay
 * @summary Tính toán khoảng thời gian độ trễ phản xạ (mili-giây) trước khi bot tìm thấy con số mục tiêu
 * @param {AIDifficulty} difficulty - Cấp độ của bot
 * @returns {number} Thời gian trễ (ms)
 */
export function getBotReactionDelay(difficulty: AIDifficulty): number {
  switch (difficulty) {
    case 'beginner':
      // 2.5s đến 3.8s (phù hợp trẻ nhỏ hoặc người mới làm quen)
      return 2500 + Math.random() * 1300;
    case 'intermediate':
      // 1.5s đến 2.3s
      return 1500 + Math.random() * 800;
    case 'expert':
      // 0.9s đến 1.4s (người chơi lão luyện)
      return 900 + Math.random() * 500;
    case 'nightmare':
      // 0.4s đến 0.75s (phản xạ thần tốc siêu việt)
      return 400 + Math.random() * 350;
    case 'adaptive':
      // Tự động điều chỉnh linh hoạt: 1.0s đến 1.8s
      return 1000 + Math.random() * 800;
    default:
      return 2000;
  }
}

/**
 * @function getBotTargetGuess
 * @summary Xác định con số mà bot sẽ bấm (có thể bấm đúng số mục tiêu hoặc bấm nhầm số lân cận)
 * @param {FindNumberState} state - Trạng thái trò chơi hiện tại
 * @param {AIDifficulty} difficulty - Cấp độ của bot
 * @returns {number} Con số bot quyết định chạm
 */
export function getBotTargetGuess(state: FindNumberState, difficulty: AIDifficulty): number {
  const target = state.currentTargetNumber;

  // Xác suất bấm nhầm ở cấp Dễ là 20%, Trung bình 8%, Khó 2%, Ác mộng 0%
  let mistakeChance = 0;
  if (difficulty === 'beginner') mistakeChance = 0.2;
  else if (difficulty === 'intermediate') mistakeChance = 0.08;
  else if (difficulty === 'expert') mistakeChance = 0.02;

  if (Math.random() < mistakeChance) {
    // Chọn ngẫu nhiên một số khác chưa tìm thấy
    const unpicked = state.grid.filter((c) => !c.isFound && c.value !== target);
    if (unpicked.length > 0) {
      return unpicked[Math.floor(Math.random() * unpicked.length)].value;
    }
  }

  return target;
}
