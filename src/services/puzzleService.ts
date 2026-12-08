/**
 * @file puzzleService.ts
 * @summary Dịch vụ quản lý các bài toán Cờ Thế Dân Gian Hàng Ngày & Chế Độ Thần Tốc 60s
 * @description Cung cấp các thế cờ kinh điển, phân tích nước đi, gợi ý AI Coach và chế độ giải đố thần tốc Puzzle Rush.
 */

import { getStoredValue, setStoredValue, getPlayerElo, savePlayerElo } from './storageService';
import { FolkPuzzle } from '../types/puzzle';

const STORAGE_KEY_SOLVED_PUZZLES = '@dan_gian_hub_solved_puzzles';
const STORAGE_KEY_PUZZLE_RUSH_BEST = '@dan_gian_hub_puzzle_rush_best';

/** Kho cờ thế dân gian hàng ngày phong phú */
export const DAILY_PUZZLES: FolkPuzzle[] = [
  {
    id: 'caro_puzzle_1',
    gameType: 'caro',
    title: 'Nước Đôi Định Đoạt',
    subtitle: 'Caro • 15x15 • Chiến thuật 4-3',
    difficulty: 'medium',
    stars: 3,
    eloReward: 25,
    targetDescription: 'Đặt quân X để tạo thế nước đôi (4-3) mà đối thủ O không thể cùng lúc đỡ được cả hai đầu!',
    aiCoachHint: 'Hãy tìm điểm giao nhau giữa hàng ngang 3 quân và hàng dọc 2 quân. Đặt quân tại giao điểm (7, 7) sẽ mở ra 2 hướng tấn công trí mạng.',
    culturalFact: 'Cờ Caro Việt Nam phát triển mạnh trong giới học sinh sinh viên thập niên 90 với cách vẽ ô trên giấy tập kẻ ca-rô.',
    initialState: {
      gridSize: 15,
      board: (() => {
        const b = Array(15).fill(null).map(() => Array(15).fill(null));
        b[7][5] = 'X';
        b[7][6] = 'X';
        b[7][8] = 'X';
        b[5][7] = 'X';
        b[6][7] = 'X';
        b[7][4] = 'O';
        b[6][6] = 'O';
        b[8][8] = 'O';
        return b;
      })(),
    },
    winningSteps: [
      { row: 7, col: 7, description: 'Tạo thế 4 quân hàng ngang và 3 quân hàng dọc cùng lúc!' },
    ],
  },
  {
    id: 'oanquan_puzzle_1',
    gameType: 'oanquan',
    title: 'Khởi Binh Đoạt Quan',
    subtitle: 'Ô Ăn Quan • Kỹ thuật Rải Đúp',
    difficulty: 'hard',
    stars: 4,
    eloReward: 35,
    targetDescription: 'Chọn ô ruộng chuẩn xác rải sỏi theo hướng tối ưu để nuốt trọn ô Quan Đông chứa 10 viên ngọc!',
    aiCoachHint: 'Tìm ô có đúng 3 sỏi để viên cuối rơi vào ô 3, ngay trước ô 4 đang trống.',
    culturalFact: 'Trò chơi Ô Ăn Quan có từ thời phong kiến Đại Việt, được các trạng nguyên xưa dùng để rèn luyện số học và tầm nhìn chiến lược cho con cháu.',
    initialState: {
      pits: [3, 2, 2, 2, 0, 10, 3, 4, 3, 4, 5, 10],
    },
    winningSteps: [
      { pitIndex: 0, direction: 'clockwise', description: 'Rải từ ô 0 theo chiều kim đồng hồ, cách ô 4 trống để ăn Quan Đông.' },
    ],
  },
  {
    id: 'coganh_puzzle_1',
    gameType: 'coganh',
    title: 'Tuyệt Chiêu Song Gánh',
    subtitle: 'Cờ Gánh • Bàn 5x5',
    difficulty: 'medium',
    stars: 3,
    eloReward: 30,
    targetDescription: 'Di chuyển quân Xanh vào điểm trung tâm để Gánh đồng thời 2 quân Đỏ hai bên đối diện!',
    aiCoachHint: 'Ô trung tâm (2, 2) là yết hầu của bàn Cờ Gánh. Di chuyển quân Xanh từ (1, 2) vào giữa hai quân Đỏ ở (2, 1) và (2, 3).',
    culturalFact: 'Cờ Gánh có xuất xứ từ xứ Quảng Nam, phản ánh hình ảnh đòn gánh tre thân thương của những người mẹ, người chị gánh gồng ven sông Thu Bồn.',
    initialState: {
      pieces: [
        { row: 1, col: 2, side: 'blue' },
        { row: 2, col: 3, side: 'red' },
        { row: 2, col: 1, side: 'red' },
      ],
    },
    winningSteps: [
      { fromRow: 1, fromCol: 2, toRow: 2, toCol: 2, description: 'Bước vào tâm bàn tạo thế Kẹp Giữa Gánh 2 quân Đỏ!' },
    ],
  },
  {
    id: 'caro_puzzle_2',
    gameType: 'caro',
    title: 'Hóa Giải Tứ Tử',
    subtitle: 'Caro • Phòng ngự phản công',
    difficulty: 'easy',
    stars: 2,
    eloReward: 20,
    targetDescription: 'Đối phương đang có 3 quân thẳng hàng chưa bị chặn. Hãy chặn đứng ngay trước khi địch hoàn thành chuỗi 4!',
    aiCoachHint: 'Đừng mải mê tấn công khi hàng ngũ đối thủ đã mở 3 quân liên tiếp tại hàng chéo (4, 4) - (5, 5) - (6, 6). Chặn ngay đầu (7, 7) hoặc (3, 3)!',
    culturalFact: 'Quy tắc "Chặn hai đầu" là nét đặc sắc phân biệt luật Caro Việt Nam với Gomoku quốc tế, giúp kéo dài ván cờ và tăng tính kịch tính.',
    initialState: {
      gridSize: 15,
      board: (() => {
        const b = Array(15).fill(null).map(() => Array(15).fill(null));
        b[4][4] = 'O';
        b[5][5] = 'O';
        b[6][6] = 'O';
        b[4][5] = 'X';
        b[5][4] = 'X';
        return b;
      })(),
    },
    winningSteps: [
      { row: 7, col: 7, description: 'Chặn một đầu hàng chéo nguy hiểm!' },
      { row: 3, col: 3, description: 'Chặn đầu còn lại của hàng chéo.' },
    ],
  },
  {
    id: 'coganh_puzzle_2',
    gameType: 'coganh',
    title: 'Đòn Vây Ép Góc Chết',
    subtitle: 'Cờ Gánh • Tuyệt Kỹ Vây Bít Đường',
    difficulty: 'hard',
    stars: 4,
    eloReward: 40,
    targetDescription: 'Di chuyển quân Xanh chặn nốt đường thoát duy nhất của quân Đỏ ở góc bàn cờ (0, 0)!',
    aiCoachHint: 'Quân Đỏ ở góc chỉ có thể di chuyển ra ô (0, 1) hoặc (1, 0) hoặc (1, 1). Hãy di chuyển quân Xanh từ (2, 0) tiến lên khóa chặt.',
    culturalFact: 'Chiến thuật ép góc trong Cờ Gánh thể hiện nghệ thuật quân sự truyền thống: Chia cắt và cô lập từng cánh quân địch.',
    initialState: {
      pieces: [
        { row: 0, col: 0, side: 'red' },
        { row: 0, col: 1, side: 'blue' },
        { row: 1, col: 1, side: 'blue' },
        { row: 2, col: 0, side: 'blue' },
      ],
    },
    winningSteps: [
      { fromRow: 2, fromCol: 0, toRow: 1, toCol: 0, description: 'Khóa cửa thoát cuối cùng tại ô (1, 0) để Vây diệt quân Đỏ!' },
    ],
  },
  {
    id: 'caro_puzzle_3',
    gameType: 'caro',
    title: 'Thế Cờ Chữ V Thần Tốc',
    subtitle: 'Caro • Double Open Three',
    difficulty: 'hard',
    stars: 5,
    eloReward: 50,
    targetDescription: 'Đặt 1 quân X tại đỉnh chữ V để mở ra cùng lúc hai chuỗi 3 quân hở cả hai đầu!',
    aiCoachHint: 'Xem xét tọa độ (8, 8). Đây là đỉnh giao thoa giữa hàng dọc và hàng ngang đang mở.',
    culturalFact: 'Thế cờ chữ V (Double Open 3) được mệnh danh là đòn sát thủ tuyệt đối trong Cờ Caro vì không một kỳ thủ nào có thể cùng lúc đỡ được cả 2 hướng.',
    initialState: {
      gridSize: 15,
      board: (() => {
        const b = Array(15).fill(null).map(() => Array(15).fill(null));
        b[8][6] = 'X';
        b[8][7] = 'X';
        b[6][8] = 'X';
        b[7][8] = 'X';
        b[5][5] = 'O';
        b[9][9] = 'O';
        return b;
      })(),
    },
    winningSteps: [
      { row: 8, col: 8, description: 'Tạo thế 2 hàng 3 mở không thể cản phá!' },
    ],
  },
];

/**
 * Lấy danh sách ID các câu đố đã giải thành công
 */
function readSolvedPuzzleIds(): string[] {
  try {
    const raw = getStoredValue(STORAGE_KEY_SOLVED_PUZZLES);
    const decoded: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(decoded) ? decoded.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function getSolvedPuzzleIds(): Promise<string[]> {
  return readSolvedPuzzleIds();
}

export async function markPuzzleSolved(puzzleId: string): Promise<void> {
  const solved = readSolvedPuzzleIds();
  const puzzle = DAILY_PUZZLES.find((item) => item.id === puzzleId);
  if (!puzzle || solved.includes(puzzleId)) return;
  setStoredValue(STORAGE_KEY_SOLVED_PUZZLES, JSON.stringify([...solved, puzzleId]));
  await savePlayerElo(puzzle.gameType, getPlayerElo(puzzle.gameType) + puzzle.eloReward);
}
/**
 * Lấy điểm kỷ lục chế độ Thần Tốc 60s (Puzzle Rush)
 */
export async function getPuzzleRushHighScore(): Promise<number> {
  try {
    const raw = getStoredValue(STORAGE_KEY_PUZZLE_RUSH_BEST);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

/**
 * Lưu điểm kỷ lục chế độ Thần Tốc 60s
 */
export async function savePuzzleRushHighScore(score: number): Promise<void> {
  try {
    const current = await getPuzzleRushHighScore();
    if (score > current) {
      setStoredValue(STORAGE_KEY_PUZZLE_RUSH_BEST, score.toString());
    }
  } catch (e) {
    console.warn('Lỗi khi lưu điểm Puzzle Rush:', e);
  }
}

