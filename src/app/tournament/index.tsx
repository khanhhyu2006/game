/**
 * @file index.tsx (tournament)
 * @summary Màn hình Cây Thi Đấu Giải Đấu Mini (Tournament Bracket)
 * @description Tổ chức giải đấu loại trực tiếp 4 & 8 người, tự động chia nhánh thi đấu, tiến trình thăng hạng và vinh danh Nhà Vô Địch.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { Header } from '../../components/common/Header';
import { GameType } from '../../types/game';
import { Tournament, TournamentMatch, TournamentSize } from '../../types/tournament';
import {
  createTournament,
  generateDefaultPlayers,
  recordMatchResult,
  simulateMatch,
} from '../../services/tournamentService';
import { hapticMedium, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

export default function TournamentScreen() {
  const { theme } = useTheme();

  const [gameType, setGameType] = useState<GameType>('caro');
  const [tourSize, setTourSize] = useState<TournamentSize>(4);
  const [tournament, setTournament] = useState<Tournament>(() =>
    createTournament(
      'Đại Hội Võ Lâm Cờ Việt',
      'caro',
      4,
      generateDefaultPlayers(4)
    )
  );

  const [activeMatchToPlay, setActiveMatchToPlay] = useState<TournamentMatch | null>(null);

  const handleStartNewTournament = (sz: TournamentSize, g: GameType) => {
    hapticMedium();
    playSfx('click');
    setTourSize(sz);
    setGameType(g);
    setTournament(
      createTournament(
        `Đại Hội ${g === 'caro' ? 'Cờ Caro' : g === 'cotuong' ? 'Cờ Tướng' : g === 'coganh' ? 'Cờ Gánh' : g === 'oanquan' ? 'Ô Ăn Quan' : 'Hải Chiến'}`,
        g,
        sz,
        generateDefaultPlayers(sz)
      )
    );
  };

  const handleSimulate = (matchId: string) => {
    hapticMedium();
    playSfx('click');
    setTournament((current) => simulateMatch(current, matchId));
  };

  const handlePlayMatchSubmit = (score1: number, score2: number) => {
    if (!activeMatchToPlay) return;
    hapticSuccess();
    playSfx('bell');
    setTournament((current) => recordMatchResult(current, activeMatchToPlay.id, score1, score2));
    setActiveMatchToPlay(null);
  };

  // Nhóm các trận đấu theo vòng
  const rounds: { roundNumber: number; name: string; matches: TournamentMatch[] }[] = [];
  const maxRounds = tourSize === 4 ? 2 : 3;

  for (let r = 1; r <= maxRounds; r++) {
    const roundMatches = tournament.matches.filter((m) => m.roundNumber === r);
    const roundName =
      r === maxRounds
        ? 'Chung Kết'
        : r === maxRounds - 1
        ? 'Bán Kết'
        : 'Tứ Kết';
    rounds.push({ roundNumber: r, name: roundName, matches: roundMatches });
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        title="GIẢI ĐẤU MINI"
        subtitle="Cây Thi Đấu Loại Trực Tiếp (Bracket)"
        showBack={true}
        onBack={() => safeGoBack('/')}
      />

      {/* Bộ chọn môn thi đấu & quy mô giải */}
      <View style={[styles.controlBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.configScroll}>
          {/* Chọn Game */}
          <View style={styles.segmentedGroup}>
            {(['caro', 'cotuong', 'coganh', 'oanquan', 'battleship'] as GameType[]).map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.segBtn, gameType === g && { backgroundColor: theme.colors.primary }]}
                onPress={() => handleStartNewTournament(tourSize, g)}
              >
                <Text style={[styles.segText, gameType === g && styles.segTextActive]}>
                  {g === 'caro' ? 'Caro' : g === 'cotuong' ? 'Cờ Tướng' : g === 'coganh' ? 'Cờ Gánh' : g === 'oanquan' ? 'Ô Ăn Quan' : 'Hải Chiến'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Quy mô 4 hoặc 8 người */}
          <View style={styles.segmentedGroup}>
            {([4, 8] as TournamentSize[]).map((sz) => (
              <TouchableOpacity
                key={sz}
                style={[styles.segBtn, tourSize === sz && { backgroundColor: theme.colors.secondary }]}
                onPress={() => handleStartNewTournament(sz, gameType)}
              >
                <Text style={[styles.segText, tourSize === sz && styles.segTextActive]}>
                  {sz} Tuyển Thủ
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Nút Tạo lại giải */}
          <TouchableOpacity
            style={[styles.actionBtn, { borderColor: theme.colors.border }]}
            onPress={() => handleStartNewTournament(tourSize, gameType)}
          >
            <Ionicons name="refresh" size={16} color={theme.colors.text} />
            <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>Chia Lại Cặp</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Cây thi đấu nằm ngang với thanh cuộn */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bracketContainer}>
        {rounds.map((round) => (
          <View key={round.roundNumber} style={styles.roundColumn}>
            <View style={[styles.roundHeader, { backgroundColor: theme.colors.surfaceAlt, borderColor: theme.colors.border }]}>
              <Text style={[styles.roundHeaderText, { color: theme.colors.text }]}>
                {round.name.toUpperCase()}
              </Text>
            </View>

            <View style={styles.matchesColumn}>
              {round.matches.map((match) => {
                const canPlay = match.player1 && match.player2 && !match.isFinished;
                const isUserMatch =
                  (match.player1?.isHuman || match.player2?.isHuman) && canPlay;

                return (
                  <View
                    key={match.id}
                    style={[
                      styles.matchCard,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                      match.isFinished && styles.matchCardFinished,
                      isUserMatch && styles.matchCardUser,
                    ]}
                  >
                    <View style={styles.matchTitleRow}>
                      <Text style={styles.matchIndexText}>{match.roundName}</Text>
                      {match.isFinished && (
                        <View style={styles.donePill}>
                          <Text style={styles.donePillText}>KẾT THÚC</Text>
                        </View>
                      )}
                    </View>

                    {/* Tuyển thủ 1 */}
                    <View
                      style={[
                        styles.playerSlot,
                        match.winner?.id === match.player1?.id && styles.playerSlotWinner,
                      ]}
                    >
                      <View style={styles.playerMeta}>
                        <Text style={styles.playerAvatar}>{match.player1?.avatar || '❓'}</Text>
                        <Text
                          style={[
                            styles.playerName,
                            { color: match.player1 ? theme.colors.text : '#9CA3AF' },
                            match.winner?.id === match.player1?.id && styles.winnerBold,
                          ]}
                          numberOfLines={1}
                        >
                          {match.player1?.name || 'Đang chờ...'}
                        </Text>
                      </View>
                      <Text style={[styles.scoreText, { color: theme.colors.text }]}>
                        {match.isFinished ? match.score1 : '-'}
                      </Text>
                    </View>

                    <View style={styles.slotDivider} />

                    {/* Tuyển thủ 2 */}
                    <View
                      style={[
                        styles.playerSlot,
                        match.winner?.id === match.player2?.id && styles.playerSlotWinner,
                      ]}
                    >
                      <View style={styles.playerMeta}>
                        <Text style={styles.playerAvatar}>{match.player2?.avatar || '❓'}</Text>
                        <Text
                          style={[
                            styles.playerName,
                            { color: match.player2 ? theme.colors.text : '#9CA3AF' },
                            match.winner?.id === match.player2?.id && styles.winnerBold,
                          ]}
                          numberOfLines={1}
                        >
                          {match.player2?.name || 'Đang chờ...'}
                        </Text>
                      </View>
                      <Text style={[styles.scoreText, { color: theme.colors.text }]}>
                        {match.isFinished ? match.score2 : '-'}
                      </Text>
                    </View>

                    {/* Nút hành động */}
                    {canPlay && (
                      <View style={styles.matchActions}>
                        <TouchableOpacity
                          style={[styles.playBtn, { backgroundColor: theme.colors.primary }]}
                          onPress={() => setActiveMatchToPlay(match)}
                        >
                          <Ionicons name="game-controller" size={14} color="#FFF" />
                          <Text style={styles.playBtnText}>Nhập kết quả</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.simBtn, { borderColor: theme.colors.border }]}
                          onPress={() => handleSimulate(match.id)}
                        >
                          <Ionicons name="play-forward" size={14} color={theme.colors.text} />
                          <Text style={[styles.simBtnText, { color: theme.colors.text }]}>Mô Phỏng</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Modal Nhập kết quả trận đấu */}
      {activeMatchToPlay && (
        <Modal visible={!!activeMatchToPlay} transparent animationType="fade" onRequestClose={() => setActiveMatchToPlay(null)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                {activeMatchToPlay.roundName}
              </Text>
              <Text style={[styles.modalSubtitle, { color: theme.colors.textSecondary }]}>
                {activeMatchToPlay.player1?.name} VS {activeMatchToPlay.player2?.name}
              </Text>

              <View style={styles.duelPreviewRow}>
                <View style={styles.duelCol}>
                  <Text style={styles.duelAvatar}>{activeMatchToPlay.player1?.avatar}</Text>
                  <Text style={[styles.duelName, { color: theme.colors.text }]}>
                    {activeMatchToPlay.player1?.name}
                  </Text>
                </View>
                <Text style={styles.duelVs}>VS</Text>
                <View style={styles.duelCol}>
                  <Text style={styles.duelAvatar}>{activeMatchToPlay.player2?.avatar}</Text>
                  <Text style={[styles.duelName, { color: theme.colors.text }]}>
                    {activeMatchToPlay.player2?.name}
                  </Text>
                </View>
              </View>

              <Text style={styles.chooseWinnerPrompt}>Xác nhận kết quả ván đấu:</Text>

              <View style={styles.winnerChoices}>
                <TouchableOpacity
                  style={[styles.winnerChoiceBtn, { backgroundColor: '#3B82F6' }]}
                  onPress={() => handlePlayMatchSubmit(3, 1)}
                >
                  <Text style={styles.winnerChoiceText}>
                    {activeMatchToPlay.player1?.name} Thắng (3-1)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.winnerChoiceBtn, { backgroundColor: '#EF4444' }]}
                  onPress={() => handlePlayMatchSubmit(1, 3)}
                >
                  <Text style={styles.winnerChoiceText}>
                    {activeMatchToPlay.player2?.name} Thắng (1-3)
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setActiveMatchToPlay(null)}
              >
                <Text style={styles.cancelBtnText}>Hủy Bỏ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Modal Vinh danh Nhà Vô Địch */}
      {tournament.champion && (
        <Modal visible={!!tournament.champion} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={[styles.championCard, { backgroundColor: theme.colors.surface }]}>
              <Text style={styles.trophyIcon}>🏆</Text>
              <Text style={[styles.championTitle, { color: '#D97706' }]}>
                NHÀ VÔ ĐỊCH ĐẠI HỘI!
              </Text>

              <View style={styles.championMeta}>
                <Text style={styles.championAvatar}>{tournament.champion.avatar}</Text>
                <Text style={[styles.championName, { color: theme.colors.text }]}>
                  {tournament.champion.name}
                </Text>
              </View>

              <Text style={[styles.championDesc, { color: theme.colors.textSecondary }]}>
                Đã xuất sắc vượt qua tất cả các đối thủ trong cây thi đấu {tournament.size} tuyển thủ để đoạt Cúp Vàng Danh Dự!
              </Text>

              <TouchableOpacity
                style={[styles.restartTourBtn, { backgroundColor: theme.colors.primary }]}
                onPress={() => handleStartNewTournament(tourSize, gameType)}
              >
                <Ionicons name="refresh" size={18} color="#FFF" />
                <Text style={styles.restartTourBtnText}>Bắt Đầu Giải Đấu Mới</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  controlBar: {
    borderBottomWidth: 1,
    paddingVertical: 6,
  },
  configScroll: {
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segmentedGroup: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 10,
    padding: 2,
  },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  segText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  segTextActive: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bracketContainer: {
    padding: 16,
    flexDirection: 'row',
    gap: 20,
    alignItems: 'flex-start',
  },
  roundColumn: {
    width: 240,
    gap: 12,
  },
  roundHeader: {
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  roundHeaderText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  matchesColumn: {
    gap: 16,
  },
  matchCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  matchCardFinished: {
    opacity: 0.9,
  },
  matchCardUser: {
    borderColor: '#3B82F6',
    borderWidth: 2,
  },
  matchTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  matchIndexText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#9CA3AF',
  },
  donePill: {
    backgroundColor: '#DEF7EC',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  donePillText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#03543F',
  },
  playerSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  playerSlotWinner: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  playerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  playerAvatar: {
    fontSize: 14,
  },
  playerName: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  winnerBold: {
    fontWeight: 'bold',
    color: '#059669',
  },
  scoreText: {
    fontSize: 13,
    fontWeight: '900',
    minWidth: 16,
    textAlign: 'center',
  },
  slotDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 2,
  },
  matchActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 8,
  },
  playBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
  },
  playBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  simBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  simBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  modalSubtitle: {
    fontSize: 12,
    marginTop: 4,
  },
  duelPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    marginVertical: 16,
  },
  duelCol: {
    alignItems: 'center',
    width: 100,
  },
  duelAvatar: {
    fontSize: 32,
    marginBottom: 4,
  },
  duelName: {
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  duelVs: {
    fontSize: 18,
    fontWeight: '900',
    color: '#EF4444',
  },
  chooseWinnerPrompt: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 10,
  },
  winnerChoices: {
    width: '100%',
    gap: 8,
  },
  winnerChoiceBtn: {
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  winnerChoiceText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  cancelBtn: {
    marginTop: 12,
    padding: 6,
  },
  cancelBtnText: {
    color: '#6B7280',
    fontSize: 13,
  },
  championCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  trophyIcon: {
    fontSize: 64,
    marginBottom: 10,
  },
  championTitle: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1,
  },
  championMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 14,
  },
  championAvatar: {
    fontSize: 28,
  },
  championName: {
    fontSize: 18,
    fontWeight: '800',
  },
  championDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  restartTourBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    width: '100%',
    justifyContent: 'center',
  },
  restartTourBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

