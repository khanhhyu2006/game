/**
 * @file index.tsx
 * @summary Màn hình Sảnh chính (Home Hub) của Dân Gian Hub
 * @description Thiết kế tối giản hiện đại, cấu trúc ứng dụng di động chuẩn mực với 6 trò chơi dân gian Việt Nam, Cẩm nang luật chơi chi tiết, Sảnh đối kháng trực tuyến/LAN và hệ thống giải đấu.
 */

import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { Header } from '../components/common/Header';
import { SkinSelectorModal } from '../components/common/SkinSelectorModal';
import { GameArtwork } from '../components/common/GameArtwork';
import { PenaltyWheelModal } from '../components/common/PenaltyWheelModal';
import { hapticMedium, hapticSelection } from '../services/hapticsService';
import { playSfx } from '../services/audioService';
import { GameType } from '../types/game';
import { getRankProgress } from '../services/rankService';
import { loadPlayerElo } from '../services/storageService';

interface GameItem {
  id: GameType;
  category: string;
  title: string;
  subtitle: string;
  description: string;
  playersText: string;
  aiLevelText: string;
  color: string;
  route: string;
  badge?: string;
}

const GAMES_LIST: GameItem[] = [
  {
    id: 'cotuong',
    category: 'KỲ ĐẠO KINH ĐIỂN',
    title: 'Cờ Tướng Cổ Điển',
    subtitle: 'Sở Hà Hán Giới • 32 Quân Trí Tuệ',
    description: 'Bàn cờ 9x10 chuẩn mực, đầy đủ luật Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt, Cấm lộ mặt Tướng và AI Alpha-Beta 5 cấp độ.',
    playersText: '1 - 2 người',
    aiLevelText: 'AI Alpha-Beta 5 cấp độ',
    color: '#B91C1C',
    route: '/cotuong',
    badge: 'MỚI • KỲ ĐẠO',
  },
  {
    id: 'coganh',
    category: 'VÕ CỜ ĐỐI KHÁNG',
    title: 'Cờ Gánh Dân Gian',
    subtitle: 'Võ Cờ Việt Nam • Tuyệt Kỹ Gánh & Vây',
    description: 'Trận đồ 5x5, cơ chế Gánh kẹp đôi và Vây/Chẹt bít đường thở, biến hóa thế trận lật ngược tình thế ngoạn mục.',
    playersText: '1 - 2 người',
    aiLevelText: 'AI Minimax 4 cấp độ',
    color: '#0F766E',
    route: '/coganh',
    badge: 'MỚI • ĐỐI KHÁNG CAO',
  },
  {
    id: 'caro',
    category: 'CỜ CHIẾN THUẬT',
    title: 'Cờ Caro (X-O)',
    subtitle: 'Gomoku Việt Nam • Chặn 2 Đầu',
    description: 'Lưới ô vuông 15-25 ô, mặc định luật Chuẩn VN, hỗ trợ 1-4 người và AI Minimax 4 cấp độ.',
    playersText: '1 - 4 người',
    aiLevelText: 'AI Cấp 1-4 (Minimax)',
    color: '#2563EB',
    route: '/caro',
  },
  {
    id: 'oanquan',
    category: 'TRÍ TUỆ CỔ TRUYỀN',
    title: 'Ô Ăn Quan',
    subtitle: 'Mancala Cổ Truyền • Rải Sỏi Bốc Tiếp',
    description: 'Bàn cờ 10 dân 2 quan, hiệu ứng rải sỏi từng ô chân thực, bốc tiếp, ăn đúp liên hoàn và luật chèn dân.',
    playersText: '1 - 2 người',
    aiLevelText: 'AI Heuristic & Chiến Lược',
    color: '#D97706',
    route: '/oanquan',
  },
  {
    id: 'battleship',
    category: 'HẢI CHIẾN ĐẠI DƯƠNG',
    title: 'Bắn Thuyền (Hải Chiến)',
    subtitle: 'Hạm Đội 8 Chiến Hạm • Bắn Trúng Bắn Tiếp',
    description: 'Hạm đội 8 tàu chiến (2 Thiết giáp, 3 Tuần dương, 2 Khu trục, 1 Tuần tra), xoay tự do 90 độ, cơ chế trúng bắn tiếp.',
    playersText: '1 - 4 người',
    aiLevelText: 'AI Mật Độ Xác Suất',
    color: '#0284C7',
    route: '/battleship',
  },
  {
    id: 'findnumber',
    category: 'PHẢN XẠ NHANH',
    title: 'Nhanh Mắt Tìm Số',
    subtitle: 'Bảng Ma Trận 1 - 100 • Phạt Đóng Băng',
    description: 'Đua tay trên ma trận xáo trộn 100 số, phạt đóng băng 1.5s khi bấm sai và chuỗi combo tăng tốc.',
    playersText: '1 - 4 người',
    aiLevelText: 'AI Phản Xạ Thần Tốc',
    color: '#7C3AED',
    route: '/findnumber',
  },
  {
    id: 'rps',
    category: 'TÂM LÝ & PHẢN XẠ',
    title: 'Kéo Búa Bao (Oẳn Tù Tì)',
    subtitle: 'Đấu Trí Tâm Lý • Thắng 3 Trận (Bo3/Bo5)',
    description: 'Trò chơi dân gian kinh điển, thi đấu ván Bo3/Bo5/Bo10, minigame phản xạ đập búa úp chảo và AI phân tích chuỗi Markov.',
    playersText: '1 - 2 người',
    aiLevelText: 'AI Chuỗi Markov 4 cấp độ',
    color: '#EC4899',
    route: '/rps',
    badge: 'GIẢI TRÍ NHANH',
  },
];

/**
 * @component HomeScreen
 * @summary Màn hình sảnh chính chọn trò chơi và trung tâm ứng dụng
 * @returns {JSX.Element}
 */
export default function HomeScreen() {
  const { theme, themeId } = useTheme();
  const [showSkinModal, setShowSkinModal] = useState<boolean>(false);
  const [showPenaltyWheel, setShowPenaltyWheel] = useState<boolean>(false);
  const [topElo, setTopElo] = useState<number>(1200);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'strategy' | 'action'>('all');

  useEffect(() => {
    Promise.all([
      loadPlayerElo('cotuong'),
      loadPlayerElo('coganh' as any),
      loadPlayerElo('caro'),
      loadPlayerElo('oanquan'),
      loadPlayerElo('battleship'),
      loadPlayerElo('findnumber'),
      loadPlayerElo('rps'),
    ]).then((elos) => {
      const maxElo = Math.max(...elos, 1200);
      setTopElo(maxElo);
    });
  }, []);

  const rankInfo = getRankProgress(topElo);

  const filteredGames = GAMES_LIST.filter((g) => {
    if (categoryFilter === 'strategy') return g.id === 'cotuong' || g.id === 'coganh' || g.id === 'caro' || g.id === 'oanquan';
    if (categoryFilter === 'action') return g.id === 'battleship' || g.id === 'findnumber' || g.id === 'rps';
    return true;
  });

  /**
   * @function handleSelectGame
   * @summary Chuyển hướng người chơi vào màn hình trò chơi được chọn
   * @param {string} route - Đường dẫn route nội bộ
   */
  const handleSelectGame = (route: string) => {
    hapticMedium();
    playSfx('click');
    router.push(route as any);
  };

  /**
   * @function getThemeLabel
   * @summary Lấy tên hiển thị tiếng Việt của Skin giao diện hiện tại
   */
  const getThemeLabel = (): string => {
    switch (themeId) {
      case 'paper':
        return 'Tối Giản';
      case 'mat':
        return 'Chiếu Cói';
      case 'chalk':
        return 'Bàn Phấn';
      case 'wood':
        return 'Gỗ Mun';
      default:
        return 'Mặc Định';
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        title="DÂN GIAN HUB"
        subtitle="Trò chơi dân gian Việt Nam"
        showBack={false}
        rightElement={
          <TouchableOpacity
            style={[styles.settingsButton, { backgroundColor: theme.colors.surfaceAlt }]}
            onPress={() => {
              hapticSelection();
              playSfx('click');
              router.push('/settings');
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="settings-outline" size={20} color={theme.colors.text} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* BANNER PHÒNG ĐẤU 2 NGƯỜI */}
        <TouchableOpacity
          style={[styles.lobbyBanner, { backgroundColor: '#123B35' }]}
          onPress={() => {
            hapticMedium();
            playSfx('click');
            router.push('/multiplayer');
          }}
          accessibilityRole="button"
          activeOpacity={0.88}
        >
          <View style={styles.lobbyTextGroup}>
            <Text style={styles.lobbyTitle}>Chơi cùng bạn bè</Text>
            <Text style={styles.lobbyDesc}>
              Mở phòng qua Internet hoặc cùng Wi-Fi bằng mã 6 số.
            </Text>
          </View>
          <View style={styles.lobbyIconCircle}>
            <Ionicons name="people-outline" size={26} color="#B0EACF" />
          </View>
        </TouchableOpacity>

        {/* THANH CÔNG CỤ NHANH: Skin • Luật Chơi • Phòng Đấu Online */}
        <View style={styles.quickBar}>
          {/* Nút Cẩm nang luật chơi chi tiết */}
          <TouchableOpacity
            style={[styles.quickPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }]}
            onPress={() => {
              hapticSelection();
              playSfx('click');
              router.push('/rules');
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="book-outline" size={16} color={theme.colors.primary} />
            <Text style={[styles.quickPillText, { color: theme.colors.text }]}>
              Luật chơi
            </Text>
          </TouchableOpacity>

          {/* Nút Bảo Tàng Dân Gian */}
          <TouchableOpacity
            style={[styles.quickPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            onPress={() => {
              hapticSelection();
              playSfx('click');
              router.push('/museum');
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="sparkles" size={16} color="#D97706" />
            <Text style={[styles.quickPillText, { color: theme.colors.text }]}>
              Bảo tàng
            </Text>
          </TouchableOpacity>

          {/* Nút đổi Skin giao diện trực quan */}
          <TouchableOpacity
            style={[styles.quickPillMini, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            onPress={() => {
              hapticSelection();
              playSfx('click');
              setShowSkinModal(true);
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="color-palette-outline" size={16} color={theme.colors.textSecondary} />
            <Text style={[styles.quickPillText, { color: theme.colors.textSecondary }]}>
              {getThemeLabel()}
            </Text>
          </TouchableOpacity>
        </View>

        {/* THẺ VINH DANH CẤP BẬC KỲ THỦ */}
        <View style={[styles.heroRankCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.heroRankTop}>
            <View style={[styles.heroRankIconBox, { backgroundColor: rankInfo.currentTier.color }]}>
              <Ionicons name={rankInfo.currentTier.iconName as any} size={20} color="#FFF" />
            </View>
            <View style={styles.heroRankMeta}>
              <Text style={[styles.heroRankTag, { color: rankInfo.currentTier.color }]}>QUÂN HÀM KỲ THỦ</Text>
              <Text style={[styles.heroRankTitle, { color: theme.colors.text }]}>
                {rankInfo.currentTier.title}
              </Text>
            </View>
            <View style={[styles.heroEloBadge, { borderColor: rankInfo.currentTier.color }]}>
              <Ionicons name="trophy" size={13} color="#D97706" />
              <Text style={styles.heroEloBadgeText}>{topElo} Elo</Text>
            </View>
          </View>

          {/* Thanh phần trăm thăng hạng */}
          {rankInfo.nextTier && (
            <View style={styles.rankProgressContainer}>
              <View style={styles.rankProgressRow}>
                <Text style={[styles.rankProgressLabel, { color: theme.colors.textSecondary }]}>
                  Thăng cấp {rankInfo.nextTier.badge}:
                </Text>
                <Text style={[styles.rankProgressPercent, { color: rankInfo.currentTier.color }]}>
                  {rankInfo.progressPercent}% (cần +{rankInfo.eloNeeded} Elo)
                </Text>
              </View>
              <View style={[styles.progressBarTrack, { backgroundColor: theme.colors.surfaceAlt }]}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${rankInfo.progressPercent}%`,
                      backgroundColor: rankInfo.currentTier.color,
                    },
                  ]}
                />
              </View>
            </View>
          )}
        </View>

        {/* Lối tắt tính năng mở rộng, thu gọn thành một hàng icon */}
        <View
          style={[styles.breakthroughSection, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          accessibilityLabel="Tính năng mở rộng"
        >
          <View style={styles.breakthroughLabel}>
            <Ionicons name="sparkles-outline" size={16} color={theme.colors.primary} />
          </View>
          <View style={styles.breakthroughIconRow}>
            {[
              { label: 'Cẩm nang luật chơi', icon: 'book' as const, color: theme.colors.primary, onPress: () => router.push('/rules') },
              { label: 'Cờ thế và thử thách', icon: 'bulb-outline' as const, color: '#3B82F6', onPress: () => router.push('/puzzles') },
              { label: 'Cây thi đấu', icon: 'git-network-outline' as const, color: '#10B981', onPress: () => router.push('/tournament') },
              { label: 'Vòng quay hình phạt', icon: 'color-wand-outline' as const, color: '#8B5CF6', onPress: () => setShowPenaltyWheel(true) },
              { label: 'Bảo tàng văn hóa', icon: 'sparkles-outline' as const, color: '#D97706', onPress: () => router.push('/museum') },
            ].map((feature) => (
              <TouchableOpacity
                key={feature.label}
                style={[styles.breakthroughIconButton, { backgroundColor: `${feature.color}16`, borderColor: `${feature.color}40` }]}
                onPress={() => {
                  hapticMedium();
                  playSfx('click');
                  feature.onPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={feature.label}
                activeOpacity={0.75}
              >
                <Ionicons name={feature.icon} size={19} color={feature.color} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* TIÊU ĐỀ DANH MỤC TRÒ CHƠI */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="apps-outline" size={18} color={theme.colors.primary} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              DANH MỤC 6 TRÒ CHƠI DÂN GIAN VIỆT NAM
            </Text>
          </View>
          <Text style={[styles.sectionSubtitle, { color: theme.colors.textSecondary }]}>
            Chọn một trò chơi để vào tiền sảnh cấu hình và bắt đầu tranh tài
          </Text>
        </View>

        {/* Bộ lọc phân loại */}
        <View style={styles.categoryFilterRow}>
          <TouchableOpacity
            style={[
              styles.filterPill,
              categoryFilter === 'all' && { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
              { borderColor: theme.colors.border },
            ]}
            onPress={() => {
              hapticSelection();
              playSfx('click');
              setCategoryFilter('all');
            }}
          >
            <Text
              style={[
                styles.filterPillText,
                { color: categoryFilter === 'all' ? '#FFF' : theme.colors.text },
              ]}
            >
              Tất cả ({GAMES_LIST.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterPill,
              categoryFilter === 'strategy' && { backgroundColor: '#0F766E', borderColor: '#0F766E' },
              { borderColor: theme.colors.border },
            ]}
            onPress={() => {
              hapticSelection();
              playSfx('click');
              setCategoryFilter('strategy');
            }}
          >
            <Text
              style={[
                styles.filterPillText,
                { color: categoryFilter === 'strategy' ? '#FFF' : theme.colors.text },
              ]}
            >
              Cờ trí tuệ
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterPill,
              categoryFilter === 'action' && { backgroundColor: '#0284C7', borderColor: '#0284C7' },
              { borderColor: theme.colors.border },
            ]}
            onPress={() => {
              hapticSelection();
              playSfx('click');
              setCategoryFilter('action');
            }}
          >
            <Text
              style={[
                styles.filterPillText,
                { color: categoryFilter === 'action' ? '#FFF' : theme.colors.text },
              ]}
            >
              Hải chiến và phản xạ
            </Text>
          </TouchableOpacity>
        </View>

        {/* Danh sách các thẻ trò chơi */}
        <View style={styles.gamesGrid}>
          {filteredGames.map((game) => (
            <TouchableOpacity
              key={game.id}
              style={[
                styles.gameCard,
                {
                  backgroundColor: theme.colors.cardBg,
                  borderColor: theme.colors.border,
                },
              ]}
              onPress={() => handleSelectGame(game.route)}
              activeOpacity={0.85}
            >
              {/* Dải nhận diện màu tinh tế */}
              <View style={[styles.colorStripe, { backgroundColor: game.color }]} />

              <View style={styles.gameCardBody}>
                {/* Hàng thể loại & Huy hiệu */}
                <View style={styles.categoryRow}>
                  <Text style={[styles.categoryText, { color: game.color }]}>
                    {game.category}
                  </Text>
                  {game.badge && (
                    <View style={[styles.highlightBadge, { backgroundColor: game.color }]}>
                      <Text style={styles.highlightBadgeText}>{game.badge}</Text>
                    </View>
                  )}
                </View>

                {/* Hàng thông tin chính */}
                <View style={styles.mainInfoRow}>
                  <GameArtwork gameType={game.id} size={82} style={styles.gameArtImage} />

                  <View style={styles.gameTextGroup}>
                    <Text style={[styles.gameTitle, { color: theme.colors.text }]}>
                      {game.title}
                    </Text>
                    <Text style={[styles.gameSubtitle, { color: theme.colors.textSecondary }]}>
                      {game.subtitle}
                    </Text>
                  </View>
                </View>

                {/* Mô tả trò chơi */}
                <Text style={[styles.gameDesc, { color: theme.colors.textSecondary }]} numberOfLines={2}>
                  {game.description}
                </Text>

                {/* Chân thẻ */}
                <View style={styles.cardFooter}>
                  <View style={styles.metaGroup}>
                    <View style={[styles.metaChip, { backgroundColor: theme.colors.surfaceAlt }]}>
                      <Ionicons name="people-outline" size={12} color={theme.colors.textSecondary} />
                      <Text style={[styles.metaChipText, { color: theme.colors.textSecondary }]}>
                        {game.playersText}
                      </Text>
                    </View>

                    <View style={[styles.metaChip, { backgroundColor: theme.colors.surfaceAlt }]}>
                      <Ionicons name="hardware-chip-outline" size={12} color={game.color} />
                      <Text style={[styles.metaChipText, { color: game.color, fontWeight: 'bold' }]}>
                        {game.aiLevelText}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.playButtonCircle, { backgroundColor: game.color }]}>
                    <Ionicons name="chevron-forward" size={15} color="#FFF" />
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Modal chọn Skin giao diện */}
      <SkinSelectorModal visible={showSkinModal} onClose={() => setShowSkinModal(false)} />

      {/* Modal Vòng Quay Hình Phạt Tiệc Tùng Dân Gian */}
      <PenaltyWheelModal
        visible={showPenaltyWheel}
        onClose={() => setShowPenaltyWheel(false)}
        loserName="Người Thua Cuộc"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  settingsButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  quickPill: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    elevation: 1,
  },
  quickPillMini: {
    flex: 0.8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    elevation: 1,
  },
  quickPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  heroRankCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
    elevation: 1,
  },
  heroRankTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroRankIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroRankMeta: {
    flex: 1,
  },
  heroRankTag: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroRankTitle: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  heroEloBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  heroEloBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#D97706',
  },
  rankProgressContainer: {
    marginTop: 10,
  },
  rankProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  rankProgressLabel: {
    fontSize: 10,
  },
  rankProgressPercent: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  progressBarTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  categoryFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  lobbyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    elevation: 2,
  },
  lobbyTextGroup: {
    flex: 1,
    paddingRight: 10,
  },
  lobbyTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  lobbyDesc: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 11,
    lineHeight: 15,
  },
  lobbyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakthroughSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 7,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  breakthroughLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 6,
  },
  breakthroughIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  breakthroughIconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sectionSubtitle: {
    fontSize: 11,
    marginTop: 2,
    marginLeft: 24,
  },
  gamesGrid: {
    gap: 12,
  },
  gameCard: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  colorStripe: {
    width: 5,
  },
  gameCardBody: {
    flex: 1,
    padding: 13,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  highlightBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  highlightBadgeText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: 'bold',
  },
  mainInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10,
  },
  gameArtImage: {
    width: 82,
    height: 82,
    borderRadius: 14,
    backgroundColor: '#1F2937',
  },
  gameTextGroup: {
    flex: 1,
  },
  gameTitle: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  gameSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  gameDesc: {
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0,0,0,0.06)',
    paddingTop: 8,
  },
  metaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaChipText: {
    fontSize: 10,
  },
  playButtonCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});






