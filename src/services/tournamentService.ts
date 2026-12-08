/**
 * @file tournamentService.ts
 * @summary Dịch vụ khởi tạo, điều phối và thăng hạng Cây Thi Đấu Mini
 * @description Xây dựng cây thi đấu Single Elimination Bracket 4 & 8 người, điều phối cặp đấu và vinh danh vô địch.
 */

import { GameType } from '../types/game';
import {
  Tournament,
  TournamentMatch,
  TournamentPlayer,
  TournamentSize,
} from '../types/tournament';

const PLAYER_COLORS = [
  '#3B82F6', '#EF4444', '#10B981', '#F59E0B',
  '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16',
];

const DEFAULT_AVATARS = ['👑', '🐉', '🐯', '🦅', '⚔️', '🛡️', '🎯', '🔥'];

/**
 * Tạo danh sách tuyển thủ mặc định
 */
export function generateDefaultPlayers(size: TournamentSize, userName: string = 'Bạn (Kỳ Thủ)'): TournamentPlayer[] {
  const botNames = [
    'Bot Trạng Nguyên', 'Bot Tú Tài', 'Bot Hương Sư',
    'Bot Đô Đốc', 'Bot Thần Cờ', 'Bot Ẩn Sĩ', 'Bot Tiên Phong',
  ];

  const players: TournamentPlayer[] = [
    {
      id: 'p_user',
      name: userName,
      avatar: '👑',
      isHuman: true,
      color: PLAYER_COLORS[0],
    },
  ];

  for (let i = 1; i < size; i++) {
    players.push({
      id: `p_bot_${i}`,
      name: botNames[i - 1] || `Tuyển thủ ${i + 1}`,
      avatar: DEFAULT_AVATARS[i % DEFAULT_AVATARS.length],
      isHuman: false,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
    });
  }

  return players;
}

/**
 * Khởi tạo giải đấu mini với cây thi đấu loại trực tiếp
 */
export function createTournament(
  title: string,
  gameType: GameType,
  size: TournamentSize,
  participants: TournamentPlayer[]
): Tournament {
  const matches: TournamentMatch[] = [];

  if (size === 4) {
    // 2 trận Bán Kết + 1 trận Chung Kết
    const semi1: TournamentMatch = {
      id: 'match_semi_1',
      roundNumber: 1,
      roundName: 'Bán Kết 1',
      matchIndex: 0,
      player1: participants[0],
      player2: participants[1],
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_final',
      nextMatchSlot: 1,
    };

    const semi2: TournamentMatch = {
      id: 'match_semi_2',
      roundNumber: 1,
      roundName: 'Bán Kết 2',
      matchIndex: 1,
      player1: participants[2],
      player2: participants[3],
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_final',
      nextMatchSlot: 2,
    };

    const finalMatch: TournamentMatch = {
      id: 'match_final',
      roundNumber: 2,
      roundName: 'Chung Kết Vô Địch',
      matchIndex: 2,
      player1: null,
      player2: null,
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
    };

    matches.push(semi1, semi2, finalMatch);
  } else {
    // 8 Tuyển thủ: 4 trận Tứ Kết -> 2 trận Bán Kết -> 1 trận Chung Kết
    const qf1: TournamentMatch = {
      id: 'match_qf_1',
      roundNumber: 1,
      roundName: 'Tứ Kết 1',
      matchIndex: 0,
      player1: participants[0],
      player2: participants[1],
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_semi_1',
      nextMatchSlot: 1,
    };
    const qf2: TournamentMatch = {
      id: 'match_qf_2',
      roundNumber: 1,
      roundName: 'Tứ Kết 2',
      matchIndex: 1,
      player1: participants[2],
      player2: participants[3],
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_semi_1',
      nextMatchSlot: 2,
    };
    const qf3: TournamentMatch = {
      id: 'match_qf_3',
      roundNumber: 1,
      roundName: 'Tứ Kết 3',
      matchIndex: 2,
      player1: participants[4],
      player2: participants[5],
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_semi_2',
      nextMatchSlot: 1,
    };
    const qf4: TournamentMatch = {
      id: 'match_qf_4',
      roundNumber: 1,
      roundName: 'Tứ Kết 4',
      matchIndex: 3,
      player1: participants[6],
      player2: participants[7],
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_semi_2',
      nextMatchSlot: 2,
    };

    const semi1: TournamentMatch = {
      id: 'match_semi_1',
      roundNumber: 2,
      roundName: 'Bán Kết 1',
      matchIndex: 4,
      player1: null,
      player2: null,
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_final',
      nextMatchSlot: 1,
    };
    const semi2: TournamentMatch = {
      id: 'match_semi_2',
      roundNumber: 2,
      roundName: 'Bán Kết 2',
      matchIndex: 5,
      player1: null,
      player2: null,
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
      nextMatchId: 'match_final',
      nextMatchSlot: 2,
    };

    const finalMatch: TournamentMatch = {
      id: 'match_final',
      roundNumber: 3,
      roundName: 'Chung Kết Vô Địch',
      matchIndex: 6,
      player1: null,
      player2: null,
      score1: 0,
      score2: 0,
      winner: null,
      isFinished: false,
    };

    matches.push(qf1, qf2, qf3, qf4, semi1, semi2, finalMatch);
  }

  return {
    id: `tour_${Date.now()}`,
    title,
    gameType,
    size,
    status: 'in_progress',
    participants,
    matches,
    champion: null,
  };
}

/**
 * Thăng hạng tuyển thủ chiến thắng vào nhánh tiếp theo
 */
export function recordMatchResult(
  tournament: Tournament,
  matchId: string,
  score1: number,
  score2: number
): Tournament {
  const updatedMatches = tournament.matches.map((m) => ({ ...m }));
  const matchIndex = updatedMatches.findIndex((m) => m.id === matchId);
  if (matchIndex === -1) return tournament;

  const currentMatch = updatedMatches[matchIndex];
  if (currentMatch.isFinished || !currentMatch.player1 || !currentMatch.player2 ||
      !Number.isInteger(score1) || !Number.isInteger(score2) || score1 < 0 || score2 < 0 || score1 === score2) {
    return tournament;
  }

  const winner = score1 > score2 ? currentMatch.player1 : currentMatch.player2;
  currentMatch.score1 = score1;
  currentMatch.score2 = score2;
  currentMatch.winner = winner;
  currentMatch.isFinished = true;

  let champion = tournament.champion;

  // Nếu là trận chung kết
  if (currentMatch.id === 'match_final') {
    champion = winner;
  } else if (currentMatch.nextMatchId) {
    // Đẩy tuyển thủ thắng vào trận tiếp theo
    const nextMatch = updatedMatches.find((m) => m.id === currentMatch.nextMatchId);
    if (nextMatch) {
      if (currentMatch.nextMatchSlot === 1) {
        nextMatch.player1 = winner;
      } else {
        nextMatch.player2 = winner;
      }
    }
  }

  const allFinished = updatedMatches.every((m) => m.isFinished);

  return {
    ...tournament,
    matches: updatedMatches,
    champion,
    status: allFinished ? 'completed' : 'in_progress',
  };
}

/**
 * Mô phỏng kết quả nhanh cho một trận đấu máy
 */
export function simulateMatch(tournament: Tournament, matchId: string): Tournament {
  const match = tournament.matches.find((m) => m.id === matchId);
  if (!match || !match.player1 || !match.player2 || match.isFinished) return tournament;

  const s1 = Math.floor(Math.random() * 3) + 1;
  const s2 = s1 === 3 ? Math.floor(Math.random() * 2) : 3;

  return recordMatchResult(tournament, matchId, s1, s2);
}

