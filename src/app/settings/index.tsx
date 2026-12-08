/**
 * @file index.tsx (settings)
 * @summary Màn hình Cài đặt hệ thống Dân Gian Hub
 * @description Tùy chỉnh hồ sơ người chơi, chọn 4 bộ Skin giao diện, bật/tắt âm thanh hiệu ứng và phản hồi rung xúc giác.
 */

import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Switch, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { Header } from '../../components/common/Header';
import {
  getHapticsEnabled,
  hapticLight,
  hapticMedium,
  hapticSuccess,
  setHapticsEnabled,
} from '../../services/hapticsService';
import { isMuted, playSfx, setMuted, subscribeMuted } from '../../services/audioService';
import {
  loadUserSettings,
  savePlayerElo,
  updateUserSettings,
} from '../../services/storageService';

/**
 * @component SettingsScreen
 * @summary Màn hình cài đặt tổng quan
 * @returns {JSX.Element}
 */
export default function SettingsScreen() {
  const { theme, themeId, setThemeId, availableThemes } = useTheme();

  const [playerName, setPlayerName] = useState<string>('Kỳ Thủ Việt');
  const [soundActive, setSoundActive] = useState<boolean>(!isMuted());
  const [hapticsActive, setHapticsActive] = useState<boolean>(getHapticsEnabled());

  useEffect(() => {
    loadUserSettings().then((s) => {
      setPlayerName(s.playerName);
      setHapticsActive(s.hapticsEnabled);
    });
  }, []);

  useEffect(() => subscribeMuted((muted) => setSoundActive(!muted)), []);

  /**
   * @function handleSaveName
   * @summary Lưu tên người chơi mới
   */
  const handleSaveName = () => {
    hapticSuccess();
    playSfx('click');
    const saved = updateUserSettings({ playerName: playerName.trim() || 'Kỳ Thủ Việt' });
    setPlayerName(saved.playerName);
  };

  /**
   * @function handleToggleSound
   * @summary Chuyển đổi bật tắt âm thanh
   */
  const handleToggleSound = (val: boolean) => {
    setSoundActive(val);
    setMuted(!val);
    if (val) playSfx('click');
  };

  /**
   * @function handleToggleHaptics
   * @summary Chuyển đổi bật tắt phản hồi rung
   */
  const handleToggleHaptics = (val: boolean) => {
    setHapticsActive(val);
    setHapticsEnabled(val);
    if (val) hapticMedium();
  };

  /**
   * @function handleResetElo
   * @summary Đặt lại điểm xếp hạng Elo về mức mặc định 1200
   */
  const handleResetElo = async () => {
    hapticLight();
    await savePlayerElo('cotuong', 1200);
    await savePlayerElo('coganh', 1200);
    await savePlayerElo('caro', 1200);
    await savePlayerElo('oanquan', 1200);
    await savePlayerElo('battleship', 1200);
    await savePlayerElo('rps', 1200);
    await savePlayerElo('findnumber', 1200);
    hapticSuccess();
    playSfx('bell');
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header title="CÀI ĐẶT HỆ THỐNG" subtitle="Âm thanh • Xúc giác • Giao diện" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* KHỐI 1: HỒ SƠ NGƯỜI CHƠI */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-circle-outline" size={22} color={theme.colors.primary} />
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Hồ Sơ Kỳ Thủ</Text>
          </View>

          <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
            Tên hiển thị trong phòng thi đấu:
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[
                styles.nameInput,
                {
                  backgroundColor: theme.colors.surfaceAlt,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
              value={playerName}
              onChangeText={setPlayerName}
              placeholder="Nhập tên người chơi..."
              placeholderTextColor={theme.colors.textSecondary}
              maxLength={20}
            />
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: theme.colors.primary }]}
              onPress={handleSaveName}
            >
              <Text style={styles.saveBtnText}>Lưu</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* KHỐI 2: CHỦ ĐỀ GIAO DIỆN (SKINS) */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="color-palette-outline" size={22} color={theme.colors.primary} />
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Chủ Đề Đồ Họa (Skins)</Text>
          </View>

          <View style={styles.skinGrid}>
            {availableThemes.map((item) => {
              const isSelected = item.id === themeId;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.skinItem,
                    {
                      backgroundColor: item.colors.surface,
                      borderColor: isSelected ? item.colors.primary : item.colors.border,
                      borderWidth: isSelected ? 2.5 : 1,
                    },
                  ]}
                  onPress={() => {
                    hapticLight();
                    playSfx('click');
                    setThemeId(item.id);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={[styles.skinColorDot, { backgroundColor: item.colors.primary }]} />
                  <Text
                    style={[
                      styles.skinName,
                      {
                        color: item.colors.text,
                        fontWeight: isSelected ? 'bold' : '600',
                      },
                    ]}
                  >
                    {item.name}
                  </Text>
                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={18} color={item.colors.primary} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* KHỐI 3: ÂM THANH & RUNG */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="volume-high-outline" size={22} color={theme.colors.primary} />
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Hiệu Ứng Âm Thanh & Rung</Text>
          </View>

          <View style={[styles.settingRow, { borderBottomColor: theme.colors.border }]}>
            <View style={styles.settingLabelGroup}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Âm Thanh Tương Tác (SFX)
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.colors.textSecondary }]}>
                Tiếng sỏi va chạm, tiếng bút bi, pháo kích và chuông thắng trận
              </Text>
            </View>
            <Switch
              value={soundActive}
              onValueChange={handleToggleSound}
              trackColor={{ false: '#D1D5DB', true: theme.colors.primary }}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingLabelGroup}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Phản Hồi Rung Xúc Giác (Haptics)
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.colors.textSecondary }]}>
                Rung nhẹ khi chạm ô, rung mạnh khi nổ tàu và cảnh báo phạt
              </Text>
            </View>
            <Switch
              value={hapticsActive}
              onValueChange={handleToggleHaptics}
              trackColor={{ false: '#D1D5DB', true: theme.colors.primary }}
            />
          </View>
        </View>

        {/* KHỐI 4: QUẢN TRỊ DỮ LIỆU */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="server-outline" size={22} color={theme.colors.danger} />
            <Text style={[styles.cardTitle, { color: theme.colors.danger }]}>Dữ Liệu & Điểm Xếp Hạng</Text>
          </View>
          <Text style={[styles.cardDesc, { color: theme.colors.textSecondary }]}>
            Đặt lại điểm Elo của 6 trò chơi về 1200 điểm.
          </Text>

          <TouchableOpacity
            style={[styles.resetBtn, { borderColor: theme.colors.danger }]}
            onPress={handleResetElo}
          >
            <Ionicons name="trash-outline" size={16} color={theme.colors.danger} />
            <Text style={[styles.resetBtnText, { color: theme.colors.danger }]}>
              Đặt Lại Điểm Elo Về 1200
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  card: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  fieldLabel: {
    fontSize: 12,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  nameInput: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 20,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  skinGrid: {
    gap: 10,
  },
  skinItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
  },
  skinColorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 10,
  },
  skinName: {
    flex: 1,
    fontSize: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  settingLabelGroup: {
    flex: 1,
    paddingRight: 12,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  settingSubtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  cardDesc: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
});

