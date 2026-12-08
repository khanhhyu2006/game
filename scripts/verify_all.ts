/**
 * @file verify_all.ts
 * @summary Kiểm thử logic 6 trò chơi và định danh kênh mạng
 */

import { checkCaroWin, createInitialCaroState, makeCaroMove } from '../src/engine/caro/CaroEngine';
import { generateNumberGrid, createInitialFindNumberState, handleCellClick } from '../src/engine/findnumber/FindNumberEngine';
import { FLEET_CONFIG, autoPlaceFleet, createInitialBattleshipState, processShot, syncShipsGrid } from '../src/engine/battleship/BattleshipEngine';
import { createInitialOAnQuanState, createInitialOAnQuanHoles, simulateSowing, checkAndApplyChenDan } from '../src/engine/oanquan/OAnQuanEngine';
import { createInitialRPSState, selectRPSMove, resolveRPSRound, determineRPSWinner, processReactionAction, resolveReactionTimeout } from '../src/engine/rps/RPSEngine';
import { createInitialCoGanhState, checkGanh, executeMove, getPlayableCoGanhMoves } from '../src/engine/coganh/CoGanhEngine';
import { CoGanhCoord } from '../src/types/coganh';
import { DAILY_PUZZLES } from '../src/services/puzzleService';
import { createTournament, generateDefaultPlayers, recordMatchResult, simulateMatch } from '../src/services/tournamentService';
import { getRoomTopic } from '../src/services/realtimeNetworkService';
import { Player } from '../src/types/game';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${msg}`);
}

console.log('=== BẮT ĐẦU KIỂM THỬ TOÀN DIỆN HỆ THỐNG ===\n');

// 1. KIỂM THỬ CỜ CARO (ĐẶC BIỆT CHUỖI 6 QUÂN)
console.log('--- 1. CỜ CARO: XỬ LÝ CHUỖI 6 QUÂN & CHẶN ĐẦU ---');
const p1: Player = { id: 'p1', name: 'P1', isAI: false, color: '#000', symbol: 'X', score: 0, elo: 1200, angle: 0 };
const p2: Player = { id: 'p2', name: 'P2', isAI: false, color: '#FFF', symbol: 'O', score: 0, elo: 1200, angle: 180 };

// Test 1a: 5 quân không bị chặn -> Thắng
{
  const caro = createInitialCaroState(15, [p1, p2], 'vietnam_standard');
  for (let c = 2; c <= 6; c++) caro.board[5][c] = 'X';
  const win = checkCaroWin(caro.board, 5, 6, 'vietnam_standard');
  assert(win.hasWon, 'Caro: 5 quân liên tiếp không bị chặn -> Thắng');
}

// Test 1b: 5 quân bị chặn 1 đầu trong luật chuẩn VN -> Thắng
{
  const caro = createInitialCaroState(15, [p1, p2], 'vietnam_standard');
  caro.board[5][1] = 'O'; // Chặn đầu trái
  for (let c = 2; c <= 6; c++) caro.board[5][c] = 'X'; // 5 quân
  const win = checkCaroWin(caro.board, 5, 6, 'vietnam_standard');
  assert(win.hasWon, 'Caro: 5 quân chặn 1 đầu (chuẩn VN) -> Thắng');
}

// Test 1c: 5 quân bị chặn 2 đầu trong luật chuẩn VN -> Không thắng
{
  const caro = createInitialCaroState(15, [p1, p2], 'vietnam_standard');
  caro.board[5][1] = 'O'; // Chặn đầu trái
  for (let c = 2; c <= 6; c++) caro.board[5][c] = 'X'; // 5 quân
  caro.board[5][7] = 'O'; // Chặn đầu phải
  const win = checkCaroWin(caro.board, 5, 6, 'vietnam_standard');
  assert(!win.hasWon, 'Caro: 5 quân bị chặn cả 2 đầu -> Chưa thắng');
}

{
  const caro = createInitialCaroState(15, [p1, p2]);
  assert(caro.rule === 'vietnam_standard', 'Caro mặc định dùng luật Chuẩn VN');
  caro.board[5][1] = 'O';
  caro.board[5][7] = 'O';
  for (const col of [2, 3, 5, 6]) caro.board[5][col] = 'X';
  assert(!makeCaroMove(caro, 5, 4).winner, 'Caro mặc định: OXXXXXO chưa thắng');
  const result = makeCaroMove({ ...caro, rule: 'free' }, 5, 4);
  assert(result.winner?.id === p1.id && result.winningLine?.length === 5,
    'Caro Tự Do: X thắng khi hoàn thành OXXXXXO');
}

// Test 1d: Chuỗi 6 quân (count >= 6) -> Thắng ngay kể cả bị chặn 2 đầu!
{
  const caro = createInitialCaroState(15, [p1, p2], 'vietnam_standard');
  caro.board[5][1] = 'O'; // Chặn đầu trái
  for (let c = 2; c <= 7; c++) caro.board[5][c] = 'X'; // 6 quân!
  caro.board[5][8] = 'O'; // Chặn đầu phải
  const winStandard = checkCaroWin(caro.board, 5, 7, 'vietnam_standard');
  assert(winStandard.hasWon, 'Caro: 6 quân liên tiếp (count >= 6 chuẩn VN) -> Thắng tuyệt đối!');

  const winFree = checkCaroWin(caro.board, 5, 7, 'free');
  assert(winFree.hasWon, 'Caro: 6 quân liên tiếp (count >= 6 tự do) -> Thắng tuyệt đối!');
}

// 2. KIỂM THỬ TÌM SỐ ĐỒNG BỘ 2 THIẾT BỊ (SEEDED RANDOM)
console.log('\n--- 2. TÌM SỐ: ĐỒNG BỘ MA TRẬN 2 MÁY BẰNG SEED PIN ---');
{
  const pinA = '8829';
  const grid1 = generateNumberGrid(50, pinA);
  const grid2 = generateNumberGrid(50, pinA);
  const same = grid1.every((c, i) => c.value === grid2[i].value);
  assert(same, 'Tìm Số: Cùng mã PIN sinh 100% ma trận số giống hệt nhau trên 2 máy!');

  const gridDiff = generateNumberGrid(50, '1234');
  const different = grid1.some((c, i) => c.value !== gridDiff[i].value);
  assert(different, 'Tìm Số: Khác mã PIN sinh ma trận số khác nhau ngẫu nhiên');

  // Kiểm tra xử lý bấm đúng và đóng băng khi bấm sai
  const state = createInitialFindNumberState([p1, p2], 50, 'split_2p', pinA);
  assert(state.currentTargetNumber === 1, 'Tìm Số: Mục tiêu đầu tiên là số 1');

  // Bấm sai số 5 -> Phạt đóng băng
  const wrongRes = handleCellClick(state, 'p1', 5);
  assert(wrongRes.isFrozen && !wrongRes.isCorrect, 'Tìm Số: Chạm sai số bị đóng băng 1.5s');

  // Bấm đúng số 1 -> Cộng điểm và sang số 2
  const correctRes = handleCellClick(state, 'p2', 1);
  assert(correctRes.isCorrect && correctRes.newState.currentTargetNumber === 2, 'Tìm Số: Chạm đúng số 1 -> Chuyển mục tiêu sang số 2');
}

// 3. KIỂM THỬ BẮN THUYỀN (8 THUYỀN CHIẾN: 1 thuyen 1, 2 thuyen 4, 3 thuyen 3, 2 thuyen 2)
console.log('\n--- 3. BẮN THUYỀN: ĐỘI HÌNH 8 CHIẾN HẠM CHUẨN ---');
{
  const totalShipsConfig = FLEET_CONFIG.reduce((sum, item) => sum + item.count, 0);
  assert(totalShipsConfig === 8, `Bắn Thuyền: Cấu hình hạm đội đúng 8 tàu chiến (thực tế: ${totalShipsConfig})`);

  const count1 = FLEET_CONFIG.find((s) => s.size === 1)?.count || 0;
  const count2 = FLEET_CONFIG.find((s) => s.size === 2)?.count || 0;
  const count3 = FLEET_CONFIG.find((s) => s.size === 3)?.count || 0;
  const count4 = FLEET_CONFIG.find((s) => s.size === 4)?.count || 0;
  assert(count1 === 1, `Bắn Thuyền: 1 thuyền 1 ô (thực tế: ${count1})`);
  assert(count2 === 2, `Bắn Thuyền: 2 thuyền 2 ô (thực tế: ${count2})`);
  assert(count3 === 3, `Bắn Thuyền: 3 thuyền 3 ô (thực tế: ${count3})`);
  assert(count4 === 2, `Bắn Thuyền: 2 thuyền 4 ô (thực tế: ${count4})`);

  const placedFleet = autoPlaceFleet(10);
  assert(placedFleet.length === 8, `Bắn Thuyền: Tự động dàn quân sinh đúng 8 tàu chiến (thực tế: ${placedFleet.length})`);

  // Bàn cờ chiến đấu
  const battleState = createInitialBattleshipState([p1, p2], 10);
  assert(battleState.boards.length === 2, 'Bắn Thuyền: Khởi tạo đủ 2 bàn cờ cho 2 bên');
  battleState.phase = 'battle';
  battleState.boards[1].fleet = placedFleet;
  battleState.boards[1].shipsGrid = syncShipsGrid(placedFleet);
  battleState.boards[0].fleet = autoPlaceFleet(10);
  battleState.boards[0].shipsGrid = syncShipsGrid(battleState.boards[0].fleet);
  const target = placedFleet[0].positions[0];
  const afterHit = processShot(battleState, target.row, target.col);
  assert(afterHit.lastShotResult?.isHit === true && afterHit.currentShooterIndex === 0,
    'Bắn Thuyền: bắn trúng giữ lượt');
  const emptyRow = afterHit.boards[1].shipsGrid.findIndex((row) => row.includes('empty'));
  const emptyCol = afterHit.boards[1].shipsGrid[emptyRow].indexOf('empty');
  const afterMiss = processShot(afterHit, emptyRow, emptyCol);
  assert(afterMiss.lastShotResult?.isHit === false && afterMiss.currentShooterIndex === 1,
    'Bắn Thuyền: bắn trượt chuyển lượt cho đối thủ');
  assert(processShot(afterHit, target.row, target.col) === afterHit,
    'Bắn Thuyền: bắn lại ô đã đánh dấu không làm mất lượt');

}

// 4. KIỂM THỬ Ô ĂN QUAN (RẢI SỎI & BỐC TIẾP)
console.log('\n--- 4. Ô ĂN QUAN: ĐỘNG CƠ RẢI SỎI & THU QUÂN ---');
{
  const oState = createInitialOAnQuanState([p1, p2]);
  const quanHoles = oState.holes.filter((h) => h.type === 'quan');
  const danHoles = oState.holes.filter((h) => h.type === 'dan');
  assert(quanHoles.length === 2, 'Ô Ăn Quan: Có 2 ô Quan ở 2 đầu (ô 5 và ô 11)');
  assert(danHoles.length === 10, 'Ô Ăn Quan: Có 10 ô Dân (5 ô mỗi người)');
  assert(quanHoles.every((q) => q.hasMandarinStone), 'Ô Ăn Quan: Mỗi ô Quan có 1 Quan lớn (chúa)');
  assert(danHoles.every((d) => d.stoneCount === 5), 'Ô Ăn Quan: Mỗi ô Dân chứa 5 viên sỏi');

  // Rải sỏi ô 0 chiều kim đồng hồ
  const sowResult = simulateSowing(oState.holes, 0, 'clockwise', { mandarinValue: 10, allowBorrowForChenDan: true });
  assert(sowResult.steps.length > 0, `Ô Ăn Quan: Rải sỏi thành công (${sowResult.steps.length} bước rải)`);
}

// 5. KIỂM THỬ KÉO BÚA BAO (RPS)
console.log('\n--- 5. KÉO BÚA BAO: MA TRẬN TƯƠNG KHẮC & BO3/BO5 ---');
{
  const rpsState = createInitialRPSState([p1, p2], 'classic', 3);
  let s1 = selectRPSMove(rpsState, 'p1', 'rock');
  s1 = selectRPSMove(s1, 'p2', 'scissors');
  const res1 = resolveRPSRound(s1);
  assert(res1.scores['p1'] === 1, 'Kéo Búa Bao: Búa thắng Kéo -> P1 được 1 điểm');

  let s2 = selectRPSMove(res1, 'p1', 'paper');
  s2 = selectRPSMove(s2, 'p2', 'scissors');
  const res2 = resolveRPSRound(s2);
  assert(res2.scores['p2'] === 1, 'Kéo Búa Bao: Kéo thắng Bao -> P2 được 1 điểm');
}

// 6. KIỂM THỬ CỜ GÁNH (GÁNH & VÂY)
console.log('\n--- 6. CỜ GÁNH: QUY TẮC GÁNH 2 QUÂN ĐỐI THỦ ---');
{
  const ganhState = createInitialCoGanhState(p1, p2);
  assert(ganhState.board.length === 5 && ganhState.board[0].length === 5, 'Cờ Gánh: Bàn cờ 5x5');

  // Tạo thế cờ gánh tại giao điểm trung tâm (2,2):
  // red đi vào (2,2), 2 bên (2,1) và (2,3) là blue
  const customBoard: any[][] = [
    [null, null, null, null, null],
    [null, null, null, null, null],
    [null, 'blue', 'red', 'blue', null],
    [null, null, null, null, null],
    [null, null, null, null, null],
  ];
  const target: CoGanhCoord = { row: 2, col: 2 };
  const trapped = checkGanh(customBoard, target, 'red');
  assert(trapped.length === 2, `Cờ Gánh: Kích hoạt Gánh 2 quân đối thủ (thực tế: ${trapped.length} quân)`);
}

{
  const state = createInitialCoGanhState(p1, p2);
  state.board = Array.from({ length: 5 }, () => Array(5).fill(null));
  state.board[1][2] = 'blue';
  state.board[4][4] = 'blue';
  state.board[2][1] = 'red';
  state.board[2][3] = 'red';
  state.board[3][2] = 'red';
  state.lastMove = { from: { row: 2, col: 2 }, to: { row: 3, col: 2 }, ganhedCoords: [], vayCoords: [] };
  const moves = getPlayableCoGanhMoves(state);
  assert(moves.length === 1 && moves[0].to.row === 2 && moves[0].to.col === 2,
    'Cờ Gánh: thế mở bắt buộc gánh tại điểm vừa bỏ trống');
  assert(executeMove(state, { row: 4, col: 4 }, { row: 4, col: 3 }) === state,
    'Cờ Gánh: từ chối nước khác khi đang có thế mở');
  const response = executeMove(state, moves[0].from, moves[0].to);
  assert(response.lastMove?.ganhedCoords.length === 2, 'Cờ Gánh: đáp thế mở lật đủ hai quân');
}

{
  const state = createInitialOAnQuanState([p1, p2]);
  for (const hole of state.holes.slice(0, 5)) hole.stoneCount = 0;
  const replenished = checkAndApplyChenDan(state);
  assert(replenished.holes.slice(0, 5).every((hole) => hole.stoneCount === 1) && replenished.scores[0] === -5,
    'Ô Ăn Quan: chèn mỗi ô một dân và ghi nợ 5 dân');
}

{
  assert(determineRPSWinner('paper', 'rock') === 'win' && determineRPSWinner('paper', 'paper') === 'draw',
    'Oẳn tù tì: Bao thắng Búa, cùng hình thì hòa');
}

{
  let state = createInitialFindNumberState([p1, p2], 50, 'split_2p', 'tie-test');
  for (let value = 1; value <= 50; value++) {
    state = handleCellClick(state, value % 2 ? p1.id : p2.id, value).newState;
  }
  assert(state.isGameOver && state.winner === null, 'Tìm Số: 25–25 được tính hòa');
}

{
  let reaction = createInitialRPSState([p1, p2], 'hammer_pan', 3);
  reaction = selectRPSMove(selectRPSMove(reaction, p1.id, 'rock'), p2.id, 'scissors');
  reaction = resolveRPSRound(reaction);
  const deadline = reaction.reactionPhase!.deadlineTimestamp;
  assert(resolveReactionTimeout(reaction, deadline).currentRound === 2,
    'Kéo Búa Bao: hết giờ tự chuyển hiệp khi cả hai không bấm');
  assert(processReactionAction(reaction, p1.id, 'hammer', deadline).scores[p1.id] === 0,
    'Kéo Búa Bao: bấm sau thời hạn không ghi điểm');
  const attacked = processReactionAction(reaction, p1.id, 'hammer', deadline - 100);
  assert(attacked.currentRound === 1 && resolveReactionTimeout(attacked, deadline).scores[p1.id] === 1,
    'Kéo Búa Bao: đập búa đúng giờ chỉ ghi điểm sau khi hết cơ hội phòng thủ');
  const blocked = processReactionAction(attacked, p2.id, 'shield', deadline - 20);
  assert(blocked.scores[p1.id] === 0 && blocked.currentRound === 2,
    'Kéo Búa Bao: úp chảo kịp ngăn đòn búa');
  const survival = createInitialRPSState([p1, p2], 'survival');
  const lost = resolveRPSRound(selectRPSMove(selectRPSMove(survival, p1.id, 'scissors'), p2.id, 'rock'));
  assert(lost.champion?.id === p2.id, 'Kéo Búa Bao: sinh tồn kết thúc khi thua');
}

for (const puzzle of DAILY_PUZZLES) {
  for (const step of puzzle.winningSteps) {
    if (puzzle.gameType === 'caro') {
      assert(puzzle.initialState.board[step.row!]?.[step.col!] === null,
        'Cờ Thế Caro: đáp án là ô có thể đặt quân');
    } else if (puzzle.gameType === 'coganh') {
      const state = createInitialCoGanhState(p1, p2);
      state.board = Array.from({ length: 5 }, () => Array(5).fill(null));
      for (const { row, col, side } of puzzle.initialState.pieces) state.board[row][col] = side;
      const next = executeMove(state, { row: step.fromRow!, col: step.fromCol! }, { row: step.toRow!, col: step.toCol! });
      assert(!!next.lastMove && next.lastMove.ganhedCoords.length + next.lastMove.vayCoords.length > 0,
        'Cờ Thế Cờ Gánh: đáp án thực sự gánh hoặc vây quân');
    } else {
      const holes = createInitialOAnQuanHoles();
      holes.forEach((hole, index) => {
        hole.stoneCount = puzzle.initialState.pits[index] - (hole.type === 'quan' ? 10 : 0);
      });
      const result = simulateSowing(holes, step.pitIndex!, step.direction!, { mandarinValue: 10, allowBorrowForChenDan: true });
      assert(!result.finalHoles[5].hasMandarinStone, 'Cờ Thế Ô Ăn Quan: đáp án thực sự ăn Quan Đông');
    }
  }
}

for (const size of [4, 8] as const) {
  let tournament = createTournament('Kiểm thử', 'caro', size, generateDefaultPlayers(size));
  const match = tournament.matches[0];
  assert(recordMatchResult(tournament, match.id, 2, 2) === tournament,
    'Giải đấu: tỉ số hòa không đẩy nhầm người sang vòng sau');
  tournament = recordMatchResult(tournament, match.id, 3, 1);
  assert(recordMatchResult(tournament, match.id, 0, 3) === tournament,
    'Giải đấu: kết quả đã chốt không thể ghi đè');
  for (const entry of tournament.matches) tournament = simulateMatch(tournament, entry.id);
  assert(tournament.status === 'completed' && !!tournament.champion,
    `Giải đấu ${size} người: đi đủ các vòng tới nhà vô địch`);
}

// 7. KIỂM THỬ GIAO THỨC ĐỒNG BỘ MẠNG THỜI GIAN THỰC (REALTIME NETWORK PROTOCOL)
console.log('\n--- 7. ĐỒNG BỘ MẠNG THỜI GIAN THỰC (REALTIME TOPIC) ---');
{
  const pin = '7890';
  const topic = getRoomTopic(pin);
  assert(topic === 'dg_hub_room_7890', `Mạng Realtime: Topic định danh đúng định dạng (${topic})`);
}

console.log('\n=============================================');
console.log('🎉 Các kiểm tra động cơ và định danh kênh đều đạt.');
console.log('=============================================');







