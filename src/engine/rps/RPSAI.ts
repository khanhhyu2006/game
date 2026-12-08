/**
 * @file RPSAI.ts
 * @summary Trí tuệ nhân tạo (AI Engine) cho Kéo Búa Bao với Chuỗi Markov đọc vị
 * @description Phân tích tâm lý ra đòn: Ngẫu nhiên (Cấp 1), Khắc chế thói quen thắng giữ - thua đổi (Cấp 2), Phân tích tần suất N-gram (Cấp 3) và Ma trận xác suất Markov Chain (Cấp 4).
 */

import { AIDifficulty } from '../../types/game';
import { RPSMove, RPSRound } from '../../types/rps';

const ALL_MOVES: RPSMove[] = ['rock', 'paper', 'scissors'];

/**
 * @function getMoveThatBeats
 * @summary Xác định đòn ra tay sẽ chiến thắng đòn chỉ định
 * @param {RPSMove} move - Đòn của đối thủ
 * @returns {RPSMove} Đòn khắc chế tương ứng
 */
export function getMoveThatBeats(move: RPSMove): RPSMove {
  if (move === 'rock') return 'paper';
  if (move === 'paper') return 'scissors';
  return 'rock';
}

/**
 * @function getBeginnerRPSMove
 * @summary Thuật toán Cấp 1 (Dễ): Ra đòn ngẫu nhiên hoàn toàn (xác suất 33.33% đồng đều)
 * @returns {RPSMove} Đòn ra tay
 */
function getBeginnerRPSMove(): RPSMove {
  return ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)];
}

/**
 * @function getIntermediateRPSMove
 * @summary Thuật toán Cấp 2 (Trung bình): Khắc chế tâm lý học hành vi "Thắng giữ nguyên, Thua đổi đòn"
 * @param {RPSRound[]} history - Lịch sử các hiệp trước
 * @param {string} opponentId - Định danh người chơi con người
 * @returns {RPSMove} Đòn khắc chế tâm lý
 * @description
 * - Nếu người chơi vừa thắng: Thường có xu hướng tiếp tục ra lại đòn đó -> Bot ra đòn khắc chế nó.
 * - Nếu người chơi vừa thua: Thường có xu hướng đổi sang đòn vừa thắng họ -> Bot đón đầu đòn tiếp theo.
 */
function getIntermediateRPSMove(history: RPSRound[], opponentId: string): RPSMove {
  if (history.length === 0) return getBeginnerRPSMove();

  const lastRound = history[0];
  const lastOppMove = lastRound.moves[opponentId];
  if (!lastOppMove) return getBeginnerRPSMove();

  if (lastRound.winnerId === opponentId) {
    // Đối thủ vừa thắng -> Dự đoán họ lặp lại -> Ra đòn thắng đòn đó
    return getMoveThatBeats(lastOppMove);
  } else if (lastRound.winnerId !== null) {
    // Đối thủ vừa thua -> Họ có xu hướng chuyển sang đòn khắc chế đòn của bot
    const lastBotMove = Object.entries(lastRound.moves).find(([id]) => id !== opponentId)?.[1];
    if (lastBotMove) {
      const predictedNextOppMove = getMoveThatBeats(lastBotMove);
      return getMoveThatBeats(predictedNextOppMove);
    }
  }

  return getBeginnerRPSMove();
}

/**
 * @function getExpertRPSMove
 * @summary Thuật toán Cấp 3 (Khó): Phân tích chuỗi N-Gram lịch sử 2 nước liên tiếp
 * @param {RPSRound[]} history - Lịch sử đấu
 * @param {string} opponentId - Định danh đối thủ
 * @returns {RPSMove} Đòn dự báo thống kê
 */
function getExpertRPSMove(history: RPSRound[], opponentId: string): RPSMove {
  if (history.length < 3) return getIntermediateRPSMove(history, opponentId);

  const movesSeq = history
    .map((r) => r.moves[opponentId])
    .filter((m): m is RPSMove => m !== undefined)
    .reverse();

  const lastMove = movesSeq[movesSeq.length - 1];

  // Thống kê sau khi đối thủ ra lastMove thì họ thường ra gì tiếp theo
  const counts: Record<RPSMove, number> = { rock: 0, paper: 0, scissors: 0 };
  for (let i = 0; i < movesSeq.length - 1; i++) {
    if (movesSeq[i] === lastMove) {
      const nextMove = movesSeq[i + 1];
      counts[nextMove]++;
    }
  }

  let mostLikely: RPSMove = 'rock';
  let maxCount = -1;
  for (const m of ALL_MOVES) {
    if (counts[m] > maxCount) {
      maxCount = counts[m];
      mostLikely = m;
    }
  }

  if (maxCount === 0) return getBeginnerRPSMove();
  return getMoveThatBeats(mostLikely);
}

/**
 * @function getNightmareRPSMove
 * @summary Thuật toán Cấp 4 (Ác mộng): Xây dựng ma trận xác suất chuyển trạng thái chuỗi Markov (Markov Chain 3x3)
 * @param {RPSRound[]} history - Lịch sử ván đấu
 * @param {string} opponentId - Định danh người chơi
 * @returns {RPSMove} Đòn tối ưu giải mã thói quen
 * @description Tính toán phân phối xác suất có điều kiện P(Move_t | Move_{t-1}) của đối thủ để đưa ra đòn khắc chế có tỷ lệ thắng tối đa.
 */
function getNightmareRPSMove(history: RPSRound[], opponentId: string): RPSMove {
  if (history.length < 2) return getBeginnerRPSMove();

  const moves = history
    .map((r) => r.moves[opponentId])
    .filter((m): m is RPSMove => m !== undefined)
    .reverse();

  // Khởi tạo ma trận chuyển 3x3: matrix[from][to]
  const matrix: Record<RPSMove, Record<RPSMove, number>> = {
    rock: { rock: 1, paper: 1, scissors: 1 },
    paper: { rock: 1, paper: 1, scissors: 1 },
    scissors: { rock: 1, paper: 1, scissors: 1 },
  };

  for (let i = 0; i < moves.length - 1; i++) {
    const from = moves[i];
    const to = moves[i + 1];
    matrix[from][to]++;
  }

  const currentMove = moves[moves.length - 1];
  const nextProbabilities = matrix[currentMove];

  let predictedMove: RPSMove = 'rock';
  let highestWeight = -1;
  for (const m of ALL_MOVES) {
    if (nextProbabilities[m] > highestWeight) {
      highestWeight = nextProbabilities[m];
      predictedMove = m;
    }
  }

  return getMoveThatBeats(predictedMove);
}

/**
 * @function getBestRPSMove
 * @summary Điểm vào chính xác định đòn ra tay tối ưu cho AI theo cấp độ chỉ định
 * @param {RPSRound[]} history - Lịch sử các hiệp đấu đã qua
 * @param {string} opponentId - Định danh đối thủ cần phân tích
 * @param {AIDifficulty} difficulty - Cấp độ thông minh ('beginner', 'intermediate', 'expert', 'nightmare')
 * @returns {RPSMove} Đòn ra tay được AI lựa chọn
 */
export function getBestRPSMove(
  history: RPSRound[],
  opponentId: string,
  difficulty: AIDifficulty
): RPSMove {
  switch (difficulty) {
    case 'beginner':
      return getBeginnerRPSMove();
    case 'intermediate':
      return getIntermediateRPSMove(history, opponentId);
    case 'expert':
      return getExpertRPSMove(history, opponentId);
    case 'nightmare':
      return getNightmareRPSMove(history, opponentId);
    case 'adaptive':
      return history.length >= 3 ? getNightmareRPSMove(history, opponentId) : getIntermediateRPSMove(history, opponentId);
    default:
      return getBeginnerRPSMove();
  }
}
