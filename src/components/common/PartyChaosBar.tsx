/**
 * @file PartyChaosBar.tsx
 * @summary Thanh công cụ Kỹ Năng Đột Biến Party & Cờ Chớp Siêu Tốc
 * @description Hiển thị thẻ bài kỹ năng đặc biệt của người chơi và nút kích hoạt Cờ Chớp 5s.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { PartyCard } from '../../types/party';
import { hapticMedium, hapticSuccess } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';

export interface PartyChaosBarProps {
  cards: PartyCard[];
  activeCardId: string | null;
  onSelectCard: (card: PartyCard) => void;
  speedBlitzActive?: boolean;
  onToggleSpeedBlitz?: () => void;
  targetingPrompt?: string | null;
}

export const PartyChaosBar: React.FC<PartyChaosBarProps> = ({
  cards,
  activeCardId,
  onSelectCard,
  speedBlitzActive = false,
  onToggleSpeedBlitz,
  targetingPrompt,
}) => {
  const { theme } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.surfaceAlt, borderColor: theme.colors.border }]}>
      {/* Thông báo chế độ nhắm mục tiêu nếu có */}
      {targetingPrompt ? (
        <View style={styles.promptBanner}>
          <Ionicons name="sparkles" size={16} color="#F59E0B" />
          <Text style={styles.promptText}>{targetingPrompt}</Text>
        </View>
      ) : null}

      <View style={styles.row}>
        {/* Nút Cờ Chớp 5s nếu có handler */}
        {onToggleSpeedBlitz && (
          <TouchableOpacity
            style={[
              styles.blitzButton,
              speedBlitzActive && styles.blitzButtonActive,
            ]}
            onPress={() => {
              hapticMedium();
              playSfx('click');
              onToggleSpeedBlitz();
            }}
          >
            <Ionicons
              name={speedBlitzActive ? 'flash' : 'flash-outline'}
              size={16}
              color={speedBlitzActive ? '#FBBF24' : '#6B7280'}
            />
            <Text style={[styles.blitzText, speedBlitzActive && styles.blitzTextActive]}>
              Chớp 5s
            </Text>
          </TouchableOpacity>
        )}

        {/* Danh sách Thẻ Kỹ Năng bí mật */}
        <View style={styles.cardsRow}>
          {cards.map((card) => {
            const isSelected = activeCardId === card.id;
            return (
              <TouchableOpacity
                key={card.id}
                disabled={card.used}
                style={[
                  styles.cardChip,
                  { backgroundColor: card.used ? '#374151' : card.color },
                  isSelected && styles.cardChipSelected,
                  card.used && styles.cardChipDisabled,
                ]}
                onPress={() => {
                  if (card.used) return;
                  hapticSuccess();
                  playSfx('pen');
                  onSelectCard(card);
                }}
              >
                <Ionicons
                  name={card.icon as any}
                  size={14}
                  color={card.used ? '#9CA3AF' : '#FFF'}
                />
                <Text
                  style={[
                    styles.cardTitle,
                    card.used && styles.cardTitleDisabled,
                  ]}
                  numberOfLines={1}
                >
                  {card.name}
                </Text>
                {card.used && <Text style={styles.usedBadge}>(Đã Dùng)</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  promptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 6,
  },
  promptText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  blitzButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  blitzButtonActive: {
    backgroundColor: '#78350F',
    borderColor: '#F59E0B',
  },
  blitzText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
  },
  blitzTextActive: {
    color: '#FBBF24',
    fontWeight: 'bold',
  },
  cardsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
  },
  cardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  cardChipSelected: {
    borderWidth: 2,
    borderColor: '#FFF',
    transform: [{ scale: 1.05 }],
  },
  cardChipDisabled: {
    opacity: 0.5,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#FFF',
  },
  cardTitleDisabled: {
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  usedBadge: {
    fontSize: 9,
    color: '#9CA3AF',
    marginLeft: 2,
  },
});
