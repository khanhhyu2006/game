import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';

export function MatchDepartureDialog({ visible, onLeave }: { visible: boolean; onLeave: () => void }) {
  const { theme: { colors } } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onLeave}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Ionicons name="exit-outline" size={32} color={colors.primary} />
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Đối thủ đã rời bàn</Text>
          <Text style={{ color: colors.textSecondary }}>Ván đấu đã kết thúc.</Text>
          <TouchableOpacity accessibilityRole="button" style={[styles.button, { backgroundColor: colors.primary }]} onPress={onLeave}>
            <Text style={styles.label}>Về sảnh chơi chung</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, padding: 22, borderRadius: 18, gap: 12 },
  title: { fontSize: 21, fontWeight: '800' },
  button: { minHeight: 46, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  label: { color: '#FFF', fontWeight: '800' },
});
