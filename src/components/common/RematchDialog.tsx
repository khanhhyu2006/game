import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useRematch } from '../../utils/useRematch';

type Rematch = ReturnType<typeof useRematch>;

export function RematchButton({ rematch }: { rematch: Rematch }) {
  const { theme: { colors } } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={rematch.request} style={styles.trigger}>
      <Text style={{ color: colors.primary, fontWeight: '700' }}>
        {rematch.invitation ? 'Xem lời mời ván mới' : 'Mời chơi ván mới'}
      </Text>
    </Pressable>
  );
}

export function RematchDialog({ rematch }: { rematch: Rematch }) {
  const { theme: { colors } } = useTheme();
  const phase = rematch.invitation?.phase;
  const status = {
    incoming: 'Đối thủ mời bạn chơi ván mới. Bạn có đồng ý không?',
    outgoing: 'Đang chờ đối thủ đồng ý.',
    accepted: 'Đã đồng ý. Đang chờ bắt đầu ván mới.',
    starting: 'Cả hai đã đồng ý. Đang mở ván mới.',
  };

  return (
    <Modal visible={rematch.visible} transparent animationType="fade" onRequestClose={rematch.close}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>Chơi ván mới</Text>
          {phase && <Text style={[styles.message, { color: colors.text }]}>{status[phase]}</Text>}
          {!!rematch.message && <Text accessibilityLiveRegion="polite" style={[styles.message, { color: colors.textSecondary }]}>{rematch.message}</Text>}
          {phase === 'incoming' ? (
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" disabled={rematch.busy} onPress={rematch.reject} style={styles.button}>
                <Text style={{ color: colors.text }}>Từ chối</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={rematch.busy} onPress={rematch.approve}
                style={[styles.button, { backgroundColor: colors.primary }]}>
                <Text style={styles.primaryText}>Đồng ý</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}>
              {!!rematch.message && phase && <Pressable accessibilityRole="button" disabled={rematch.busy}
                onPress={rematch.retry} style={styles.button}>
                <Text style={{ color: colors.primary }}>Gửi lại</Text>
              </Pressable>}
              <Pressable accessibilityRole="button" onPress={rematch.close} style={styles.button}>
                <Text style={{ color: colors.text }}>Đóng</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  trigger: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: 16 },
  backdrop: { flex: 1, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { borderRadius: 18, padding: 20, gap: 12, width: '100%', maxWidth: 360 },
  title: { fontSize: 21, fontWeight: '800' },
  message: { fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  button: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 10 },
  primaryText: { color: '#FFF', fontWeight: '700' },
});
