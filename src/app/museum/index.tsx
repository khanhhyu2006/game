/**
 * @file index.tsx (museum)
 * @summary Màn hình Bảo Tàng Cổ Vật & Sổ Tay Văn Hóa Dân Gian
 * @description Trưng bày nguồn gốc lịch sử, ca dao tục ngữ của các bộ môn trò chơi và kho Soundboard tương tác vui nhộn.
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
import { FOLK_ARTIFACTS, FOLK_SOUNDBOARD } from '../../services/loreService';
import { FolkArtifact, FolkSoundboardItem } from '../../types/lore';
import { hapticMedium, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

export default function CulturalMuseumScreen() {
  const { theme } = useTheme();

  const [activeTab, setActiveTab] = useState<'artifacts' | 'soundboard'>('artifacts');
  const [selectedArtifact, setSelectedArtifact] = useState<FolkArtifact | null>(null);
  const [activeSoundboardPlaying, setActiveSoundboardPlaying] = useState<string | null>(null);

  const handlePlaySoundboard = (item: FolkSoundboardItem) => {
    hapticSuccess();
    playSfx('bell');
    setActiveSoundboardPlaying(item.id);
    setTimeout(() => {
      setActiveSoundboardPlaying(null);
    }, 2000);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        title="BẢO TÀNG VĂN HÓA"
        subtitle="Cổ Vật & Sổ Tay Dân Gian"
        showBack={true}
        onBack={() => safeGoBack('/')}
      />

      {/* Chuyển đổi tab */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'artifacts' && { borderBottomColor: theme.colors.primary, borderBottomWidth: 3 },
          ]}
          onPress={() => setActiveTab('artifacts')}
        >
          <Ionicons
            name="library"
            size={18}
            color={activeTab === 'artifacts' ? theme.colors.primary : '#9CA3AF'}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'artifacts' && { color: theme.colors.primary, fontWeight: 'bold' },
            ]}
          >
            Cổ Vật & Điển Tích
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'soundboard' && { borderBottomColor: theme.colors.primary, borderBottomWidth: 3 },
          ]}
          onPress={() => setActiveTab('soundboard')}
        >
          <Ionicons
            name="megaphone"
            size={18}
            color={activeTab === 'soundboard' ? theme.colors.primary : '#9CA3AF'}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'soundboard' && { color: theme.colors.primary, fontWeight: 'bold' },
            ]}
          >
            Soundboard Cà Khịa
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab 1: Cổ Vật & Điển Tích */}
      {activeTab === 'artifacts' ? (
        <ScrollView contentContainerStyle={styles.scrollList}>
          <View style={[styles.museumIntro, { backgroundColor: 'rgba(217, 119, 6, 0.08)', borderColor: '#F59E0B' }]}>
            <Text style={styles.introEmoji}>🏛️</Text>
            <Text style={styles.introText}>
              Khám phá chiều sâu hàng thế kỷ của các trò chơi truyền thống Việt Nam. Mỗi nước cờ đều thấm đẫm trí tuệ và nét đẹp văn hóa tiền nhân.
            </Text>
          </View>

          {FOLK_ARTIFACTS.map((artifact) => (
            <TouchableOpacity
              key={artifact.id}
              style={[
                styles.artifactCard,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}
              onPress={() => {
                hapticMedium();
                setSelectedArtifact(artifact);
              }}
            >
              <View style={styles.artifactHeader}>
                <View style={styles.artifactIconBox}>
                  <Text style={styles.artifactEmoji}>{artifact.emoji}</Text>
                </View>

                <View style={styles.artifactMeta}>
                  <View style={styles.tagPill}>
                    <Text style={styles.tagPillText}>{artifact.tag}</Text>
                  </View>
                  <Text style={[styles.artifactTitle, { color: theme.colors.text }]}>
                    {artifact.title}
                  </Text>
                  <Text style={[styles.artifactSubtitle, { color: theme.colors.textSecondary }]}>
                    {artifact.subtitle}
                  </Text>
                </View>
              </View>

              <Text style={[styles.artifactSummary, { color: theme.colors.text }]} numberOfLines={2}>
                {artifact.summary}
              </Text>

              <View style={styles.artifactFooter}>
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={13} color="#6B7280" />
                  <Text style={styles.locationText}>{artifact.originLocation}</Text>
                </View>

                <View style={styles.readMoreRow}>
                  <Text style={[styles.readMoreText, { color: theme.colors.primary }]}>Đọc Điển Tích</Text>
                  <Ionicons name="chevron-forward" size={14} color={theme.colors.primary} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        /* Tab 2: Soundboard Cà Khịa Dân Gian */
        <ScrollView contentContainerStyle={styles.scrollList}>
          <View style={[styles.museumIntro, { backgroundColor: 'rgba(59, 130, 246, 0.08)', borderColor: '#3B82F6' }]}>
            <Text style={styles.introEmoji}>📢</Text>
            <Text style={styles.introText}>
              Bộ Soundboard lồng tiếng hài hước mang đậm nét cà khịa dân gian. Chạm để phát âm thanh tạo không khí rộn rã trong trận đấu!
            </Text>
          </View>

          <View style={styles.soundboardGrid}>
            {FOLK_SOUNDBOARD.map((item) => {
              const isPlaying = activeSoundboardPlaying === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.soundboardCard,
                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    isPlaying && styles.soundboardCardActive,
                  ]}
                  onPress={() => handlePlaySoundboard(item)}
                >
                  <Text style={styles.soundboardEmoji}>{item.emoji}</Text>
                  <Text style={[styles.soundboardPhrase, { color: theme.colors.text }]}>
                    &ldquo;{item.phrase}&rdquo;
                  </Text>
                  <Text style={[styles.soundboardDesc, { color: theme.colors.textSecondary }]}>
                    {item.translation}
                  </Text>

                  {isPlaying && (
                    <View style={styles.playingBadge}>
                      <Ionicons name="volume-high" size={12} color="#FFF" />
                      <Text style={styles.playingText}>Đang Phát</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* Modal Chi Tiết Điển Tích Cổ Vật */}
      {selectedArtifact && (
        <Modal visible={!!selectedArtifact} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}>
              <View style={styles.modalHeader}>
                <View style={styles.modalIconWrap}>
                  <Text style={styles.modalEmojiBig}>{selectedArtifact.emoji}</Text>
                </View>
                <View style={styles.modalTitleBlock}>
                  <Text style={[styles.modalArtifactTitle, { color: theme.colors.text }]}>
                    {selectedArtifact.title}
                  </Text>
                  <Text style={[styles.modalArtifactSub, { color: theme.colors.textSecondary }]}>
                    {selectedArtifact.era} • {selectedArtifact.originLocation}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedArtifact(null)}
                >
                  <Ionicons name="close-circle" size={26} color="#9CA3AF" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScrollBody} showsVerticalScrollIndicator={false}>
                <Text style={[styles.storySectionTitle, { color: theme.colors.text }]}>
                  📖 Điển Tích & Nguồn Gốc Lịch Sử
                </Text>
                <Text style={[styles.historicalStoryText, { color: theme.colors.text }]}>
                  {selectedArtifact.historicalStory}
                </Text>

                <Text style={[styles.storySectionTitle, { color: theme.colors.text, marginTop: 16 }]}>
                  🎋 Ca Dao & Tục Ngữ Dân Gian
                </Text>
                {selectedArtifact.proverbs.map((prov, idx) => (
                  <View key={idx} style={styles.proverbItem}>
                    <Text style={styles.proverbBullet}>📜</Text>
                    <Text style={[styles.proverbText, { color: '#B45309' }]}>&ldquo;{prov}&rdquo;</Text>
                  </View>
                ))}
              </ScrollView>

              <TouchableOpacity
                style={[styles.closeModalBtn, { backgroundColor: theme.colors.primary }]}
                onPress={() => setSelectedArtifact(null)}
              >
                <Text style={styles.closeModalBtnText}>Đã Hiểu Điển Tích</Text>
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
    borderBottomColor: '#E5E7EB',
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  tabText: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  scrollList: {
    padding: 16,
    gap: 14,
  },
  museumIntro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  introEmoji: {
    fontSize: 26,
  },
  introText: {
    fontSize: 12,
    color: '#6B7280',
    flex: 1,
    lineHeight: 18,
  },
  artifactCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  artifactHeader: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  artifactIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artifactEmoji: {
    fontSize: 26,
  },
  artifactMeta: {
    flex: 1,
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(217, 119, 6, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  tagPillText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#D97706',
  },
  artifactTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  artifactSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  artifactSummary: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
    marginBottom: 10,
  },
  artifactFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 11,
    color: '#6B7280',
  },
  readMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  readMoreText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  soundboardGrid: {
    gap: 10,
  },
  soundboardCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    elevation: 2,
  },
  soundboardCardActive: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  soundboardEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  soundboardPhrase: {
    fontSize: 15,
    fontWeight: '800',
  },
  soundboardDesc: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
  },
  playingBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 8,
  },
  playingText: {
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
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  modalIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalEmojiBig: {
    fontSize: 26,
  },
  modalTitleBlock: {
    flex: 1,
  },
  modalArtifactTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  modalArtifactSub: {
    fontSize: 11,
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalScrollBody: {
    marginVertical: 10,
  },
  storySectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  historicalStoryText: {
    fontSize: 13,
    lineHeight: 20,
  },
  proverbItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(217, 119, 6, 0.08)',
    padding: 10,
    borderRadius: 8,
    marginTop: 6,
  },
  proverbBullet: {
    fontSize: 14,
  },
  proverbText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  closeModalBtn: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  closeModalBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
