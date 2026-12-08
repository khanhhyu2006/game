/**
 * @file GameSetupLobbyView.tsx
 * @summary Trang tiền sảnh cấu hình trận đấu và giải thích luật chơi trước khi vào bàn cờ
 * @description Cho phép người chơi lựa chọn chế độ (Đấu Máy vs 2 Người), tùy chỉnh 4 cấp độ AI kèm giải thích thuật toán, đọc kỹ luật chơi dân gian và bấm bắt đầu để vào trận.
 */

import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeContext';
import { AIDifficulty, GameMode, GameType } from '../../types/game';
import { hapticMedium, hapticSelection, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { safeGoBack } from '../../utils/navigation';
import { GameArtwork } from './GameArtwork';
import { FindNumberRange } from '../../types/findnumber';

/**
 * Thuộc tính của thành phần GameSetupLobbyView
 */
export interface GameSetupLobbyViewProps {
  /** Mã định danh trò chơi */
  gameType: GameType;
  /** Tiêu đề trò chơi */
  title: string;
  /** Phụ đề giới thiệu */
  subtitle: string;
  /** Màu sắc chủ đạo của trò chơi */
  themeColor: string;
  /** Biểu tượng Icon của trò chơi */
  iconName: keyof typeof Ionicons.glyphMap;
  /** Danh mục chế độ chơi được hỗ trợ (mặc định: pve và pvp_local) */
  supportedModes?: GameMode[];
  /** Chế độ chơi hiện đang chọn */
  selectedMode: GameMode;
  /** Callback khi người chơi chọn chế độ */
  onSelectMode: (mode: GameMode) => void;
  /** Danh mục độ khó AI được hỗ trợ */
  supportedDifficulties?: AIDifficulty[];
  /** Độ khó AI hiện đang chọn */
  selectedDifficulty: AIDifficulty;
  /** Callback khi người chơi chọn độ khó AI */
  onSelectDifficulty: (difficulty: AIDifficulty) => void;
  /** Bảng mô tả chi tiết phong cách đánh cho từng cấp độ AI */
  difficultyDescriptions: Record<AIDifficulty, string>;
  /** Tóm tắt luật chơi chi tiết */
  rulesSummary: {
    objective: string;
    keyRules: string[];
    proTip?: string;
  };
  /** Điểm xếp hạng Elo của người chơi trong trò này */
  userElo?: number;
  /** Giới hạn thời gian cho mỗi lượt, nếu trò chơi có đồng hồ lượt */
  selectedTurnTime?: number;
  /** Callback thay đổi thời gian cho mỗi lượt */
  onSelectTurnTime?: (seconds: number) => void;
  /** Quy mô bảng số trước khi bắt đầu trò Tìm Số */
  selectedNumberRange?: FindNumberRange;
  /** Callback thay đổi quy mô bảng số */
  onSelectNumberRange?: (range: FindNumberRange) => void;
  /** Bật trò Oẳn Tù Tì để chọn người đi trước trong chế độ hai người cùng máy */
  enableTurnOrderGame?: boolean;
  /** Callback khi bấm nút "BẮT ĐẦU VÀO TRẬN" */
  onStartGame: (firstPlayerIndex?: 0 | 1) => void;
  /** Callback khi bấm nút quay lại sảnh chính ứng dụng */
  onBackToHome?: () => void;
}

/**
 * @component GameSetupLobbyView
 * @summary Giao diện sảnh chờ trước trận cho tất cả các trò chơi dân gian
 * @param {GameSetupLobbyViewProps} props - Thuộc tính cấu hình và điều khiển
 * @returns {JSX.Element}
 */
export const GameSetupLobbyView: React.FC<GameSetupLobbyViewProps> = ({
  gameType,
  title,
  subtitle,
  themeColor,
  supportedModes = ['pve', 'pvp_local'],
  selectedMode,
  onSelectMode,
  supportedDifficulties = ['beginner', 'intermediate', 'expert', 'nightmare', 'adaptive'],
  selectedDifficulty,
  onSelectDifficulty,
  difficultyDescriptions,
  rulesSummary,
  userElo,
  selectedTurnTime,
  onSelectTurnTime,
  selectedNumberRange,
  onSelectNumberRange,
  enableTurnOrderGame = false,
  onStartGame,
  onBackToHome,
}) => {
  const { theme } = useTheme();
  const [showTurnPicker, setShowTurnPicker] = React.useState(false);
  const [pickerStep, setPickerStep] = React.useState<0 | 1>(0);
  const [firstMove, setFirstMove] = React.useState<'rock' | 'paper' | 'scissors' | null>(null);
  const [firstPlayerIndex, setFirstPlayerIndex] = React.useState<0 | 1>(0);
  const [turnPickerMessage, setTurnPickerMessage] = React.useState('Người chơi 1 đang đi trước theo mặc định.');

  const chooseTurnMove = (move: 'rock' | 'paper' | 'scissors') => {
    if (pickerStep === 0) {
      setFirstMove(move);
      setPickerStep(1);
      return;
    }
    if (!firstMove) return;
    if (firstMove === move) {
      setTurnPickerMessage('Hòa rồi! Hai người chọn lại nhé.');
      setPickerStep(0);
      setFirstMove(null);
      return;
    }
    const playerOneWins =
      (firstMove === 'rock' && move === 'scissors') ||
      (firstMove === 'paper' && move === 'rock') ||
      (firstMove === 'scissors' && move === 'paper');
    const winnerIndex: 0 | 1 = playerOneWins ? 0 : 1;
    setFirstPlayerIndex(winnerIndex);
    setTurnPickerMessage(`Người chơi ${winnerIndex + 1} thắng Oẳn Tù Tì và đi trước.`);
    setShowTurnPicker(false);
    setPickerStep(0);
    setFirstMove(null);
  };

  /**
   * @function handleModePress
   * @summary Xử lý khi chọn chế độ chơi
   */
  const handleModePress = (mode: GameMode) => {
    hapticSelection();
    playSfx('click');
    onSelectMode(mode);
  };

  /**
   * @function handleDifficultyPress
   * @summary Xử lý khi chọn độ khó AI
   */
  const handleDifficultyPress = (diff: AIDifficulty) => {
    hapticSelection();
    playSfx('click');
    onSelectDifficulty(diff);
  };

  /**
   * @function handleStartPress
   * @summary Xử lý khi bấm nút bắt đầu vào trận
   */
  const handleStartPress = () => {
    hapticSuccess();
    playSfx('bell');
    onStartGame(firstPlayerIndex);
  };

  /**
   * @function getDifficultyLabel
   * @summary Lấy tên hiển thị tiếng Việt của cấp độ AI
   */
  const getDifficultyLabel = (diff: AIDifficulty): { label: string; badge: string; color: string } => {
    switch (diff) {
      case 'beginner':
        return { label: 'Cấp 1 - Dễ', badge: 'DỄ', color: '#10B981' };
      case 'intermediate':
        return { label: 'Cấp 2 - Khá', badge: 'KHÁ', color: '#3B82F6' };
      case 'expert':
        return { label: 'Cấp 3 - Cao Thủ', badge: 'CAO THỦ', color: '#F59E0B' };
      case 'nightmare':
        return { label: 'Cấp 4 - Kỳ Thánh', badge: 'KỲ THÁNH', color: '#EF4444' };
      case 'adaptive':
        return { label: 'Cấp 5 - AI Tự Học Thích Ứng', badge: 'TỰ HỌC', color: '#8B5CF6' };
      default:
        return { label: diff, badge: diff, color: '#6B7280' };
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Thanh điều hướng trên cùng */}
      <View style={[styles.topBar, { borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: theme.colors.surfaceAlt }]}
          onPress={() => {
            hapticMedium();
            playSfx('click');
            if (onBackToHome) {
              onBackToHome();
            } else {
              safeGoBack('/');
            }
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.text} />
        </TouchableOpacity>

        <Text style={[styles.topBarTitle, { color: theme.colors.text }]}>
          CHUẨN BỊ TRẬN ĐẤU
        </Text>

        {userElo !== undefined ? (
          <View style={[styles.eloBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: '#F59E0B' }]}>
            <Ionicons name="trophy" size={13} color="#D97706" />
            <Text style={styles.eloBadgeText}>{userElo}</Text>
          </View>
        ) : (
          <View style={styles.backBtnPlaceholder} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Khối Hero hiển thị biểu tượng và tiêu đề game */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <GameArtwork gameType={gameType} size={76} style={styles.heroArtwork} />
          <Text style={[styles.heroTitle, { color: theme.colors.text }]}>
            {title}
          </Text>
          <Text style={[styles.heroSubtitle, { color: themeColor }]}>
            {subtitle}
          </Text>
        </View>

        {/* 1. LỰA CHỌN CHẾ ĐỘ CHƠI */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people-outline" size={18} color={themeColor} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              CHỌN CHẾ ĐỘ THI ĐẤU
            </Text>
          </View>

          <View style={styles.modeCardsRow}>
            {supportedModes.includes('pve') && (
              <TouchableOpacity
                style={[
                  styles.modeCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: selectedMode === 'pve' ? themeColor : theme.colors.border,
                  },
                  selectedMode === 'pve' && { backgroundColor: `${themeColor}12` },
                ]}
                onPress={() => handleModePress('pve')}
                activeOpacity={0.8}
              >
                <View style={styles.modeCardHeader}>
                  <View style={[styles.modeIconCircle, { backgroundColor: `${themeColor}20` }]}>
                    <Ionicons name="hardware-chip-outline" size={22} color={themeColor} />
                  </View>
                  <Ionicons
                    name={selectedMode === 'pve' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={selectedMode === 'pve' ? themeColor : '#9CA3AF'}
                  />
                </View>
                <Text style={[styles.modeCardTitle, { color: theme.colors.text }]}>
                  Đấu Với Máy (AI)
                </Text>
                <Text style={[styles.modeCardDesc, { color: theme.colors.textSecondary }]}>
                  So tài tính điểm Elo với trí tuệ nhân tạo 4 cấp độ.
                </Text>
              </TouchableOpacity>
            )}

            {supportedModes.includes('pvp_local') && (
              <TouchableOpacity
                style={[
                  styles.modeCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: selectedMode === 'pvp_local' ? themeColor : theme.colors.border,
                  },
                  selectedMode === 'pvp_local' && { backgroundColor: `${themeColor}12` },
                ]}
                onPress={() => handleModePress('pvp_local')}
                activeOpacity={0.8}
              >
                <View style={styles.modeCardHeader}>
                  <View style={[styles.modeIconCircle, { backgroundColor: `${themeColor}20` }]}>
                    <Ionicons name="phone-portrait-outline" size={22} color={themeColor} />
                  </View>
                  <Ionicons
                    name={selectedMode === 'pvp_local' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={selectedMode === 'pvp_local' ? themeColor : '#9CA3AF'}
                  />
                </View>
                <Text style={[styles.modeCardTitle, { color: theme.colors.text }]}>
                  Hai Người Chơi
                </Text>
                <Text style={[styles.modeCardDesc, { color: theme.colors.textSecondary }]}>
                  Chơi cùng bạn bè trên cùng máy (chuyền tay hoặc đối mặt).
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {enableTurnOrderGame && selectedMode === 'pvp_local' && (
          <View style={[styles.turnPickerCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="swap-horizontal" size={18} color={themeColor} />
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>AI ĐI TRƯỚC?</Text>
            </View>
            <Text style={[styles.turnPickerCopy, { color: theme.colors.textSecondary }]}>
              {turnPickerMessage}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.turnPickerButton, { backgroundColor: `${themeColor}12`, borderColor: themeColor }]}
              onPress={() => {
                setPickerStep(0);
                setFirstMove(null);
                setTurnPickerMessage('Người chơi 1 đang đi trước theo mặc định.');
                setShowTurnPicker(true);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="hand-left-outline" size={18} color={themeColor} />
              <Text style={[styles.turnPickerButtonText, { color: themeColor }]}>Chơi Oẳn Tù Tì chọn lượt</Text>
            </TouchableOpacity>
          </View>
        )}

        {selectedTurnTime !== undefined && onSelectTurnTime && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="timer-outline" size={18} color={themeColor} />
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>THỜI GIAN CHO MỖI NƯỚC</Text>
            </View>
            <View style={styles.turnTimeRow}>
              {[30, 45, 60].map((seconds) => {
                const selected = selectedTurnTime === seconds;
                return (
                  <TouchableOpacity
                    key={seconds}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      hapticSelection();
                      playSfx('click');
                      onSelectTurnTime(seconds);
                    }}
                    style={[
                      styles.turnTimeOption,
                      {
                        backgroundColor: selected ? themeColor : theme.colors.surface,
                        borderColor: selected ? themeColor : theme.colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="timer-outline" size={16} color={selected ? '#FFF' : themeColor} />
                    <Text style={[styles.turnTimeText, { color: selected ? '#FFF' : theme.colors.text }]}>
                      {seconds} giây
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {selectedNumberRange !== undefined && onSelectNumberRange && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="grid-outline" size={18} color={themeColor} />
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>CHỌN SỐ LƯỢNG SỐ</Text>
            </View>
            <View style={styles.turnTimeRow}>
              {([50, 70, 100] as const).map((range) => {
                const selected = selectedNumberRange === range;
                return (
                  <TouchableOpacity
                    key={range}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      hapticSelection();
                      playSfx('click');
                      onSelectNumberRange(range);
                    }}
                    style={[
                      styles.turnTimeOption,
                      {
                        backgroundColor: selected ? themeColor : theme.colors.surface,
                        borderColor: selected ? themeColor : theme.colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="grid-outline" size={16} color={selected ? '#FFF' : themeColor} />
                    <Text style={[styles.turnTimeText, { color: selected ? '#FFF' : theme.colors.text }]}>
                      {range} số
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* 2. CHỌN ĐỘ KHÓ AI (Chỉ hiện khi chọn Đấu với Máy) */}
        {selectedMode === 'pve' && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="speedometer-outline" size={18} color={themeColor} />
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                CẤP ĐỘ TRÍ TUỆ NHÂN TẠO (BOT)
              </Text>
            </View>

            <View style={styles.difficultyGrid}>
              {Array.from(
                { length: Math.ceil(supportedDifficulties.length / 2) },
                (_, rowIndex) => supportedDifficulties.slice(rowIndex * 2, rowIndex * 2 + 2)
              ).map((row, rowIndex) => (
                <View key={`diff_row_${rowIndex}`} style={styles.difficultyRow}>
                  {row.map((diff) => {
                    const isSelected = selectedDifficulty === diff;
                    const info = getDifficultyLabel(diff);

                    return (
                      <TouchableOpacity
                        key={diff}
                        style={[
                          styles.diffPill,
                          {
                            backgroundColor: isSelected ? info.color : theme.colors.surface,
                            borderColor: isSelected ? info.color : theme.colors.border,
                          },
                        ]}
                        onPress={() => handleDifficultyPress(diff)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.diffPillText,
                            { color: isSelected ? '#FFF' : theme.colors.text },
                            isSelected && { fontWeight: 'bold' },
                          ]}
                          numberOfLines={2}
                        >
                          {info.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Khung giải thích phong cách đánh của Bot ở cấp độ đang chọn */}
            <View
              style={[
                styles.diffDescCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: getDifficultyLabel(selectedDifficulty).color,
                },
              ]}
            >
              <View style={styles.diffDescHeader}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={16}
                  color={getDifficultyLabel(selectedDifficulty).color}
                />
                <Text
                  style={[
                    styles.diffDescBadgeText,
                    { color: getDifficultyLabel(selectedDifficulty).color },
                  ]}
                >
                  ĐẶC ĐIỂM BOT {getDifficultyLabel(selectedDifficulty).badge}:
                </Text>
              </View>
              <Text style={[styles.diffDescContent, { color: theme.colors.text }]}>
                {difficultyDescriptions[selectedDifficulty] || 'AI đang sẵn sàng thi đấu.'}
              </Text>
            </View>
          </View>
        )}

        {/* 3. GIẢI THÍCH LUẬT CHƠI & MẸO CHIẾN THUẬT */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="book-outline" size={18} color={themeColor} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              HƯỚNG DẪN & LUẬT CHƠI
            </Text>
          </View>

          <View
            style={[
              styles.rulesCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            {/* Mục tiêu */}
            <View style={styles.ruleItem}>
              <View style={[styles.ruleItemIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                <Ionicons name="flag" size={15} color="#10B981" />
              </View>
              <View style={styles.ruleItemContent}>
                <Text style={[styles.ruleItemTitle, { color: theme.colors.text }]}>
                  Mục Tiêu Thắng Cuộc
                </Text>
                <Text style={[styles.ruleItemText, { color: theme.colors.textSecondary }]}>
                  {rulesSummary.objective}
                </Text>
              </View>
            </View>

            {/* Các quy tắc chính */}
            <View style={styles.ruleItem}>
              <View style={[styles.ruleItemIcon, { backgroundColor: `${themeColor}20` }]}>
                <Ionicons name="list" size={15} color={themeColor} />
              </View>
              <View style={styles.ruleItemContent}>
                <Text style={[styles.ruleItemTitle, { color: theme.colors.text }]}>
                  Quy Tắc Cốt Lõi
                </Text>
                {rulesSummary.keyRules.map((r, i) => (
                  <View key={`rule_${i}`} style={styles.bulletRow}>
                    <Text style={[styles.bulletDot, { color: themeColor }]}>•</Text>
                    <Text style={[styles.ruleItemText, { color: theme.colors.textSecondary }]}>
                      {r}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Mẹo chơi */}
            {rulesSummary.proTip && (
              <View style={styles.ruleItem}>
                <View style={[styles.ruleItemIcon, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                  <Ionicons name="bulb" size={15} color="#F59E0B" />
                </View>
                <View style={styles.ruleItemContent}>
                  <Text style={[styles.ruleItemTitle, { color: '#D97706' }]}>
                    Mẹo Chiến Thuật
                  </Text>
                  <Text style={[styles.ruleItemText, { color: theme.colors.textSecondary }]}>
                    {rulesSummary.proTip}
                  </Text>
                </View>
              </View>
            )}

            {/* Nút xem cẩm nang đầy đủ */}
            <TouchableOpacity
              style={[styles.fullRulesBtn, { borderColor: themeColor, backgroundColor: `${themeColor}0C` }]}
              onPress={() => {
                hapticSelection();
                playSfx('click');
                router.push('/rules');
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="book-outline" size={16} color={themeColor} />
              <Text style={[styles.fullRulesBtnText, { color: themeColor }]}>
                Xem cẩm nang 6 trò chơi
              </Text>
              <Ionicons name="arrow-forward" size={14} color={themeColor} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Khoảng trống đệm đáy */}
        <View style={{ height: 80 }} />
      </ScrollView>

      <Modal visible={showTurnPicker} transparent animationType="fade" onRequestClose={() => setShowTurnPicker(false)}>
        <View style={styles.turnPickerBackdrop}>
          <View style={[styles.turnPickerModal, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Ionicons name="hand-left-outline" size={34} color={themeColor} />
            <Text style={[styles.turnPickerModalTitle, { color: theme.colors.text }]}>OẲN TÙ TÌ CHỌN LƯỢT</Text>
            <Text style={[styles.turnPickerCopy, { color: theme.colors.textSecondary }]}>
              {turnPickerMessage.startsWith('Hòa')
                ? turnPickerMessage
                : pickerStep === 0
                ? 'Người chơi 1 chọn trước, rồi chuyển máy cho người chơi 2.'
                : 'Đến lượt người chơi 2 chọn. Không nhìn lựa chọn của bạn kia nhé!'}
            </Text>
            <View style={styles.turnPickerChoices}>
              {([
                { move: 'rock' as const, icon: 'hand-left' as const, label: 'BÚA', color: '#EF4444' },
                { move: 'paper' as const, icon: 'hand-right' as const, label: 'BAO', color: '#3B82F6' },
                { move: 'scissors' as const, icon: 'cut' as const, label: 'KÉO', color: '#10B981' },
              ]).map((choice) => (
                <TouchableOpacity
                  key={choice.move}
                  accessibilityRole="button"
                  accessibilityLabel={choice.label}
                  style={[styles.turnPickerChoice, { borderColor: choice.color, backgroundColor: `${choice.color}12` }]}
                  onPress={() => chooseTurnMove(choice.move)}
                  activeOpacity={0.75}
                >
                  <Ionicons name={choice.icon} size={26} color={choice.color} />
                  <Text style={[styles.turnPickerChoiceText, { color: choice.color }]}>{choice.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.turnPickerCancel} onPress={() => setShowTurnPicker(false)}>
              <Text style={[styles.turnPickerCopy, { color: theme.colors.textSecondary }]}>Để mặc định: Người chơi 1 đi trước</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Thanh cố định nút "BẮT ĐẦU VÀO TRẬN" ở cạnh dưới */}
      <View
        style={[
          styles.bottomActionBar,
          {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.startMatchBtn, { backgroundColor: themeColor }]}
          onPress={handleStartPress}
          activeOpacity={0.85}
        >
          <Ionicons name="play" size={20} color="#FFF" />
          <Text style={styles.startMatchBtnText}>BẮT ĐẦU VÀO TRẬN</Text>
          <Ionicons name="chevron-forward" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPlaceholder: {
    width: 36,
  },
  topBarTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  eloBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  eloBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#D97706',
  },
  scrollContent: {
    padding: 16,
  },
  heroCard: {
    alignItems: 'center',
    padding: 20,
    borderRadius: 20,
    borderWidth: 1.5,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  heroArtwork: {
    borderRadius: 20,
    marginBottom: 12,
    elevation: 4,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  turnTimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  turnTimeOption: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
    borderWidth: 1.5,
    borderRadius: 12,
  },
  turnTimeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  turnPickerCard: {
    marginBottom: 20,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  turnPickerCopy: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  turnPickerButton: {
    minHeight: 46,
    marginTop: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  turnPickerButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  turnPickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  turnPickerModal: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    padding: 22,
    borderWidth: 1,
    borderRadius: 22,
    gap: 12,
  },
  turnPickerModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  turnPickerChoices: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
  },
  turnPickerChoice: {
    flex: 1,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 14,
  },
  turnPickerChoiceText: {
    fontSize: 12,
    fontWeight: '900',
  },
  turnPickerCancel: {
    minHeight: 44,
    justifyContent: 'center',
  },
  modeCardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modeCard: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    borderWidth: 2,
    elevation: 2,
  },
  modeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modeIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeCardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  modeCardDesc: {
    fontSize: 11,
    lineHeight: 15,
  },
  difficultyGrid: {
    gap: 8,
    marginBottom: 10,
  },
  difficultyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  diffPill: {
    flex: 1,
    minHeight: 42,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diffPillText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  diffDescCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  diffDescHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  diffDescBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  diffDescContent: {
    fontSize: 12,
    lineHeight: 18,
  },
  rulesCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 14,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  ruleItemIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  ruleItemContent: {
    flex: 1,
  },
  ruleItemTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  ruleItemText: {
    fontSize: 12,
    lineHeight: 17,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 3,
  },
  bulletDot: {
    fontSize: 14,
    fontWeight: 'bold',
    lineHeight: 16,
  },
  fullRulesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 6,
  },
  fullRulesBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  bottomActionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 14,
    borderTopWidth: 1,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  startMatchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
    elevation: 4,
  },
  startMatchBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
