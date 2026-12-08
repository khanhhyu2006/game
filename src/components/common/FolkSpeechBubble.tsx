/**
 * @file FolkSpeechBubble.tsx
 * @summary Bong bóng hội thoại biểu cảm bay bổng trong ván đấu
 * @description Hiển thị phát ngôn hoặc biểu cảm khiêu khích/tán thưởng của người chơi hoặc bot trên bàn cờ.
 */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';

export interface FolkSpeechBubbleProps {
  emoji: string;
  text: string;
  senderName?: string;
  align?: 'left' | 'right';
  durationMs?: number;
  onDismiss?: () => void;
}

/**
 * @component FolkSpeechBubble
 * @summary Bong bóng thoại hội họa dân gian nổi bật
 */
export const FolkSpeechBubble: React.FC<FolkSpeechBubbleProps> = ({
  emoji,
  text,
  senderName,
  align = 'left',
  durationMs = 3500,
  onDismiss,
}) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onDismiss?.();
    }, durationMs);

    return () => clearTimeout(timer);
  }, [emoji, text, durationMs, onDismiss]);

  if (!visible) return null;

  return (
    <View style={[styles.container, align === 'right' ? styles.alignRight : styles.alignLeft]}>
      <View style={[styles.bubbleCard, align === 'right' ? styles.bubbleCardRight : styles.bubbleCardLeft]}>
        {senderName && (
          <Text style={styles.senderText} numberOfLines={1}>
            {senderName}:
          </Text>
        )}
        <View style={styles.contentRow}>
          <Text style={styles.emojiText}>{emoji}</Text>
          <Text style={styles.bubbleText}>{text}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    zIndex: 50,
  },
  alignLeft: {
    alignItems: 'flex-start',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  bubbleCard: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    maxWidth: 240,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
  bubbleCardLeft: {
    borderBottomLeftRadius: 2,
  },
  bubbleCardRight: {
    borderBottomRightRadius: 2,
  },
  senderText: {
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emojiText: {
    fontSize: 15,
  },
  bubbleText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
});
