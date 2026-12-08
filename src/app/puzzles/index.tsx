/**
 * @file index.tsx (puzzles)
 * @summary Màn hình Giải Cờ Thế Dân Gian Hàng Ngày & Chế Độ Thần Tốc 60s (Puzzle Rush)
 * @description Rèn luyện chiến thuật cờ thế Caro, Ô Ăn Quan, Cờ Gánh với sự đồng hành của AI Coach và chế độ giải đố thần tốc 60 giây.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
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
import { PuzzleAttemptBoard, type PuzzleAttempt } from '../../components/common/PuzzleAttemptBoard';
import { Header } from '../../components/common/Header';
import { GameArtwork } from '../../components/common/GameArtwork';
import {
  DAILY_PUZZLES,
  getPuzzleRushHighScore,
  getSolvedPuzzleIds,
  markPuzzleSolved,
  savePuzzleRushHighScore,
} from '../../services/puzzleService';
import { FolkPuzzle, PuzzleGameType } from '../../types/puzzle';
import { hapticLight, hapticMedium, hapticSuccess, hapticWarning } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

export default function DailyPuzzlesScreen() {
  const { theme } = useTheme();

  const [activeTab, setActiveTab] = useState<'daily' | 'rush'>('daily');
  const [selectedFilter, setSelectedFilter] = useState<'all' | PuzzleGameType>('all');
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [activePuzzle, setActivePuzzle] = useState<FolkPuzzle | null>(null);
  const [showCoachHint, setShowCoachHint] = useState<boolean>(false);
  const [solvedCurrent, setSolvedCurrent] = useState<boolean>(false);

  // Trạng thái Chế Độ Thần Tốc 60s (Puzzle Rush)
  const rushDeadline = useRef<number | null>(null);
  const solvedRushIndex = useRef(-1);
  const [rushActive, setRushActive] = useState<boolean>(false);
  const [rushTime, setRushTime] = useState<number>(60);
  const [rushScore, setRushScore] = useState<number>(0);
  const [rushBest, setRushBest] = useState<number>(0);
  const [rushIndex, setRushIndex] = useState<number>(0);
  const [rushGameOver, setRushGameOver] = useState<boolean>(false);

  useEffect(() => {
    getSolvedPuzzleIds().then(setSolvedIds);
    getPuzzleRushHighScore().then(setRushBest);
  }, []);

  const handleEndRush = useCallback(() => {
    if (rushDeadline.current === null) return;
    rushDeadline.current = null;
    setRushActive(false);
    setRushGameOver(true);
    hapticWarning();
    playSfx('freeze');
  }, []);

  useEffect(() => {
    if (!rushActive) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil(((rushDeadline.current ?? 0) - Date.now()) / 1000));
      setRushTime(remaining);
      if (remaining === 0) handleEndRush();
    }, 250);
    return () => clearInterval(timer);
  }, [rushActive, handleEndRush]);

  const handleStartRush = () => {
    hapticSuccess();
    playSfx('bell');
    rushDeadline.current = Date.now() + 60_000;
    solvedRushIndex.current = -1;
    setRushScore(0);
    setRushTime(60);
    setRushIndex(0);
    setRushGameOver(false);
    setRushActive(true);
  };

  const currentRushPuzzle = DAILY_PUZZLES[rushIndex % DAILY_PUZZLES.length];

  const matchesAnswer = (puzzle: FolkPuzzle, attempt: PuzzleAttempt) => puzzle.winningSteps.some((step) => {
    if (puzzle.gameType === 'caro') return step.row === attempt.row && step.col === attempt.col;
    if (puzzle.gameType === 'oanquan') return step.pitIndex === attempt.pitIndex && step.direction === attempt.direction;
    return step.fromRow === attempt.fromRow && step.fromCol === attempt.fromCol &&
      step.toRow === attempt.toRow && step.toCol === attempt.toCol;
  });

  const handleRushSolve = (attempt: PuzzleAttempt) => {
    const now = Date.now();
    if (rushDeadline.current === null || now >= rushDeadline.current || solvedRushIndex.current === rushIndex ||
        !matchesAnswer(currentRushPuzzle, attempt)) return false;
    solvedRushIndex.current = rushIndex;
    hapticSuccess();
    playSfx('bell');
    const newScore = rushScore + 1;
    setRushScore(newScore);
    rushDeadline.current = Math.min(now + 90_000, rushDeadline.current + 5000);
    setRushTime(Math.ceil((rushDeadline.current - now) / 1000));
    setRushIndex((index) => index + 1);
    if (newScore > rushBest) {
      setRushBest(newScore);
      void savePuzzleRushHighScore(newScore);
    }
    return true;
  };
  const filteredPuzzles = DAILY_PUZZLES.filter(
    (p) => selectedFilter === 'all' || p.gameType === selectedFilter
  );

  const totalStars = DAILY_PUZZLES.filter((p) => solvedIds.includes(p.id)).reduce(
    (acc, cur) => acc + cur.stars,
    0
  );

  const handleOpenPuzzle = (puzzle: FolkPuzzle) => {
    hapticMedium();
    playSfx('click');
    setActivePuzzle(puzzle);
    setShowCoachHint(false);
    setSolvedCurrent(solvedIds.includes(puzzle.id));
  };

  const handleSolveAttempt = (attempt: PuzzleAttempt) => {
    if (!activePuzzle || solvedCurrent) return false;
    if (!matchesAnswer(activePuzzle, attempt)) {
      hapticWarning();
      playSfx('freeze');
      return false;
    }
    hapticSuccess();
    playSfx('bell');
    setSolvedCurrent(true);
    void markPuzzleSolved(activePuzzle.id);
    setSolvedIds((ids) => ids.includes(activePuzzle.id) ? ids : [...ids, activePuzzle.id]);
    return true;
  };
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        gameType={selectedFilter === 'all' ? undefined : selectedFilter}
        title="CỜ THẾ VÀ AI COACH"
        subtitle="Chiến Thuật Đỉnh Cao • Thần Tốc 60s"
        showBack={true}
        onBack={() => safeGoBack('/')}
      />

      {/* Bộ chuyển 2 chế độ thông minh */}
      <View style={[styles.tabBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'daily' && { borderBottomColor: theme.colors.primary, borderBottomWidth: 2 }]}
          onPress={() => {
            hapticLight();
            setActiveTab('daily');
          }}
        >
          <Ionicons
            name="calendar-outline"
            size={16}
            color={activeTab === 'daily' ? theme.colors.primary : theme.colors.textSecondary}
          />
          <Text
            style={[
              styles.tabBtnText,
              { color: activeTab === 'daily' ? theme.colors.primary : theme.colors.textSecondary },
            ]}
          >
            Cờ Thế Hàng Ngày
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'rush' && { borderBottomColor: '#EF4444', borderBottomWidth: 2 }]}
          onPress={() => {
            hapticLight();
            setActiveTab('rush');
          }}
        >
          <Ionicons
            name="flash"
            size={16}
            color={activeTab === 'rush' ? '#EF4444' : theme.colors.textSecondary}
          />
          <Text
            style={[
              styles.tabBtnText,
              { color: activeTab === 'rush' ? '#EF4444' : theme.colors.textSecondary },
            ]}
          >
            Thần Tốc 60s (Rush)
          </Text>
        </TouchableOpacity>
      </View>

      {/* ======================================================== */}
      {/* 1. CHẾ ĐỘ THẦN TỐC 60 GIÂY (PUZZLE RUSH)                 */}
      {/* ======================================================== */}
      {activeTab === 'rush' ? (
        <ScrollView contentContainerStyle={styles.rushScroll} showsVerticalScrollIndicator={false}>
          {/* Thanh trạng thái Rush */}
          <View style={[styles.rushStatusCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.rushStatItem}>
              <Ionicons name="timer-outline" size={24} color={rushTime <= 10 ? '#EF4444' : theme.colors.primary} />
              <View>
                <Text style={[styles.rushStatValue, { color: rushTime <= 10 ? '#EF4444' : theme.colors.text }]}>
                  {rushTime}s
                </Text>
                <Text style={[styles.rushStatLabel, { color: theme.colors.textSecondary }]}>Thời Gian</Text>
              </View>
            </View>

            <View style={styles.rushStatDivider} />

            <View style={styles.rushStatItem}>
              <Text style={{ fontSize: 24 }}>🔥</Text>
              <View>
                <Text style={[styles.rushStatValue, { color: '#F59E0B' }]}>{rushScore}</Text>
                <Text style={[styles.rushStatLabel, { color: theme.colors.textSecondary }]}>Đã Giải</Text>
              </View>
            </View>

            <View style={styles.rushStatDivider} />

            <View style={styles.rushStatItem}>
              <Ionicons name="trophy" size={22} color="#D97706" />
              <View>
                <Text style={[styles.rushStatValue, { color: '#D97706' }]}>{rushBest}</Text>
                <Text style={[styles.rushStatLabel, { color: theme.colors.textSecondary }]}>Kỷ Lục</Text>
              </View>
            </View>
          </View>

          {/* Khi chưa bắt đầu hoặc đã kết thúc */}
          {!rushActive ? (
            <View style={[styles.rushStartCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Ionicons name={rushGameOver ? 'ribbon' : 'flash'} size={48} color={rushGameOver ? '#F59E0B' : '#EF4444'} />
              <Text style={[styles.rushStartTitle, { color: theme.colors.text }]}>
                {rushGameOver ? `KẾT THÚC! BẠN ĐÃ GIẢI ĐƯỢC ${rushScore} THẾ CỜ` : 'THỬ THÁCH GIẢI CỜ 60 GIÂY'}
              </Text>
              <Text style={[styles.rushStartDesc, { color: theme.colors.textSecondary }]}>
                Giải liên tiếp các thế cờ hiểm hóc trong thời gian nhanh nhất! Mỗi nước giải đúng sẽ được +1 điểm và thưởng thêm +5 giây quý giá.
              </Text>

              <TouchableOpacity
                style={[styles.rushStartBtn, { backgroundColor: '#EF4444' }]}
                onPress={handleStartRush}
                activeOpacity={0.88}
              >
                <Ionicons name="play" size={20} color="#FFF" />
                <Text style={styles.rushStartBtnText}>
                  {rushGameOver ? 'THỬ LẠI TRẬN MỚI' : 'BẮT ĐẦU 60S THẦN TỐC'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Đang trong hiệp đấu Rush */
            <View style={[styles.rushActiveCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }]}>
              <View style={styles.rushHeaderRow}>
                <View style={[styles.badgePill, { backgroundColor: `${theme.colors.primary}18` }]}>
                  <Text style={[styles.badgePillText, { color: theme.colors.primary }]}>
                    THẾ CỜ SỐ #{rushIndex + 1}
                  </Text>
                </View>
                <Text style={[styles.rushGameType, { color: theme.colors.textSecondary }]}>
                  {currentRushPuzzle.title}
                </Text>
              </View>

              <Text style={[styles.rushTargetText, { color: theme.colors.text }]}>
                {currentRushPuzzle.targetDescription}
              </Text>

              <PuzzleAttemptBoard key={rushIndex} puzzle={currentRushPuzzle} onAttempt={handleRushSolve} />

              <TouchableOpacity
                style={styles.rushGiveUpBtn}
                onPress={handleEndRush}
              >
                <Text style={[styles.rushGiveUpText, { color: theme.colors.textSecondary }]}>
                  Dừng Thử Thách
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      ) : (
        /* ======================================================== */
        /* 2. CHẾ ĐỘ CỜ THẾ HÀNG NGÀY (DAILY PUZZLES)               */
        /* ======================================================== */
        <>
          {/* Thẻ Thống kê thành tích */}
          <View style={[styles.statsBanner, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.statBox}>
              <Text style={styles.statEmoji}>⭐</Text>
              <View>
                <Text style={[styles.statValue, { color: theme.colors.text }]}>{totalStars}</Text>
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Sao Tinh Anh</Text>
              </View>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statEmoji}>🏆</Text>
              <View>
                <Text style={[styles.statValue, { color: theme.colors.text }]}>
                  {solvedIds.length}/{DAILY_PUZZLES.length}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Đã Hóa Giải</Text>
              </View>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statEmoji}>🧠</Text>
              <View>
                <Text style={[styles.statValue, { color: '#10B981' }]}>Sẵn Sàng</Text>
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>AI Coach</Text>
              </View>
            </View>
          </View>

          {/* Bộ lọc loại cờ */}
          <View style={styles.filterRow}>
            {(['all', 'caro', 'oanquan', 'coganh'] as const).map((filter) => (
              <TouchableOpacity
                key={filter}
                style={[
                  styles.filterPill,
                  selectedFilter === filter && { backgroundColor: theme.colors.primary },
                  { borderColor: theme.colors.border },
                ]}
                onPress={() => {
                  hapticLight();
                  setSelectedFilter(filter);
                }}
              >
                <Text
                  style={[
                    styles.filterText,
                    selectedFilter === filter && styles.filterTextActive,
                    { color: selectedFilter === filter ? '#FFF' : theme.colors.text },
                  ]}
                >
                  {filter === 'all'
                    ? 'Tất Cả'
                    : filter === 'caro'
                    ? 'Cờ Caro'
                    : filter === 'oanquan'
                    ? 'Ô Ăn Quan'
                    : 'Cờ Gánh'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Danh sách các bài cờ thế */}
          <ScrollView contentContainerStyle={styles.puzzleList}>
            {filteredPuzzles.map((puzzle) => {
              const isDone = solvedIds.includes(puzzle.id);
              return (
                <TouchableOpacity
                  key={puzzle.id}
                  style={[
                    styles.puzzleCard,
                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    isDone && styles.puzzleCardDone,
                  ]}
                  onPress={() => handleOpenPuzzle(puzzle)}
                  activeOpacity={0.85}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.typeBadge}>
                      <GameArtwork gameType={puzzle.gameType} size={22} />
                      <Text style={styles.typeBadgeText}>
                        {puzzle.gameType === 'caro'
                          ? 'CARO'
                          : puzzle.gameType === 'oanquan'
                          ? 'Ô ĂN QUAN'
                          : 'CỜ GÁNH'}
                      </Text>
                    </View>

                    <View style={styles.starsRow}>
                      {Array.from({ length: puzzle.stars }).map((_, i) => (
                        <Text key={i} style={styles.starText}>⭐</Text>
                      ))}
                    </View>
                  </View>

                  <Text style={[styles.puzzleTitle, { color: theme.colors.text }]}>
                    {puzzle.title}
                  </Text>
                  <Text style={[styles.puzzleSubtitle, { color: theme.colors.textSecondary }]}>
                    {puzzle.subtitle}
                  </Text>
                  <Text style={[styles.targetDesc, { color: theme.colors.text }]} numberOfLines={2}>
                    {puzzle.targetDescription}
                  </Text>

                  <View style={styles.cardFooter}>
                    <View style={styles.rewardBadge}>
                      <Ionicons name="trending-up" size={14} color="#D97706" />
                      <Text style={styles.rewardText}>+{puzzle.eloReward} Elo</Text>
                    </View>

                    {isDone ? (
                      <View style={styles.doneBadge}>
                        <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                        <Text style={styles.doneText}>ĐÃ HÓA GIẢI</Text>
                      </View>
                    ) : (
                      <View style={[styles.playBadge, { backgroundColor: theme.colors.primary }]}>
                        <Text style={styles.playBadgeText}>VÀO THỬ THÁCH</Text>
                        <Ionicons name="arrow-forward" size={14} color="#FFF" />
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </>
      )}

      {/* Modal Huấn Luyện & Giải Thế Cờ */}
      {activePuzzle && (
        <Modal visible={!!activePuzzle} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}>
              {/* Header Modal */}
              <View style={styles.modalHeader}>
                <View>
                  <Text style={[styles.modalPuzzleTitle, { color: theme.colors.text }]}>
                    {activePuzzle.title}
                  </Text>
                  <Text style={[styles.modalPuzzleSubtitle, { color: theme.colors.textSecondary }]}>
                    {activePuzzle.subtitle}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setActivePuzzle(null)}
                >
                  <Ionicons name="close-circle" size={28} color="#9CA3AF" />
                </TouchableOpacity>
              </View>

              {/* Nhiệm vụ thế cờ */}
              <View style={styles.objectiveBox}>
                <Ionicons name="locate" size={18} color="#D97706" />
                <Text style={styles.objectiveText}>
                  {activePuzzle.targetDescription}
                </Text>
              </View>

              <PuzzleAttemptBoard key={activePuzzle.id} puzzle={activePuzzle}
                disabled={solvedCurrent} onAttempt={handleSolveAttempt} />
              {/* Thông báo chiến thắng khi giải đúng */}
              {solvedCurrent && (
                <View style={styles.successBox}>
                  <Ionicons name="trophy" size={24} color="#10B981" />
                  <Text style={styles.successTitle}>XUẤT SẮC! THẾ CỜ ĐÃ ĐƯỢC HÓA GIẢI!</Text>
                  <Text style={styles.successFact}>{activePuzzle.culturalFact}</Text>
                </View>
              )}

              {/* AI Huấn luyện viên Accordion */}
              <View style={styles.coachContainer}>
                <TouchableOpacity
                  style={styles.coachToggleBtn}
                  onPress={() => {
                    hapticLight();
                    setShowCoachHint(!showCoachHint);
                  }}
                >
                  <View style={styles.coachTitleRow}>
                    <Ionicons name="bulb-outline" size={18} color="#F59E0B" />
                    <Text style={styles.coachTitleText}>Gợi Ý Từ AI Huấn Luyện Viên</Text>
                  </View>
                  <Ionicons
                    name={showCoachHint ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color="#6B7280"
                  />
                </TouchableOpacity>

                {showCoachHint && (
                  <View style={styles.coachHintContent}>
                    <Text style={styles.coachHintText}>{activePuzzle.aiCoachHint}</Text>
                  </View>
                )}
              </View>

              {/* Nút Đóng / Tiếp tục */}
              <TouchableOpacity
                style={[styles.doneActionBtn, { backgroundColor: theme.colors.primary }]}
                onPress={() => setActivePuzzle(null)}
              >
                <Text style={styles.doneActionBtnText}>
                  {solvedCurrent ? 'Hoàn Tất & Tiếp Tục' : 'Quay Lại Danh Sách'}
                </Text>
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
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  rushScroll: {
    padding: 16,
    gap: 14,
  },
  rushStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
  },
  rushStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rushStatValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  rushStatLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  rushStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  rushStartCard: {
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    textAlign: 'center',
    gap: 12,
    elevation: 2,
  },
  rushStartTitle: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  rushStartDesc: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  rushStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 6,
  },
  rushStartBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  rushActiveCard: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 2,
    gap: 12,
    elevation: 3,
  },
  rushHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: '900',
  },
  rushGameType: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  rushTargetText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  rushGiveUpBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  rushGiveUpText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statsBanner: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-around',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  statBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statEmoji: {
    fontSize: 22,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E5E7EB',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 10,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextActive: {
    fontWeight: 'bold',
  },
  puzzleList: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  puzzleCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  puzzleCardDone: {
    opacity: 0.75,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  typeBadge: {
    backgroundColor: 'rgba(0,0,0,0.05)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  starText: {
    fontSize: 12,
  },
  puzzleTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  puzzleSubtitle: {
    fontSize: 11,
    marginBottom: 6,
  },
  targetDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0,0,0,0.06)',
    paddingTop: 8,
  },
  rewardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rewardText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#D97706',
  },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  doneText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#10B981',
  },
  playBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  playBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalPuzzleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalPuzzleSubtitle: {
    fontSize: 12,
  },
  closeBtn: {
    padding: 2,
  },
  objectiveBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(217, 119, 6, 0.1)',
    padding: 10,
    borderRadius: 12,
  },
  objectiveText: {
    fontSize: 12,
    color: '#B45309',
    fontWeight: '600',
    flex: 1,
  },
  successBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    padding: 14,
    borderRadius: 14,
    gap: 4,
  },
  successTitle: {
    color: '#065F46',
    fontSize: 14,
    fontWeight: 'bold',
  },
  successFact: {
    color: '#047857',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
  coachContainer: {
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: 12,
    overflow: 'hidden',
  },
  coachToggleBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  coachTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coachTitleText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#D97706',
  },
  coachHintContent: {
    padding: 12,
    backgroundColor: '#FFF',
  },
  coachHintText: {
    fontSize: 12,
    color: '#4B5563',
    lineHeight: 18,
  },
  doneActionBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 4,
  },
  doneActionBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
});


