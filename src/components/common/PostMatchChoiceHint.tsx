import { Text } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

export function PostMatchChoiceHint() {
  const { theme: { colors } } = useTheme();

  return (
    <Text
      style={{
        color: colors.textSecondary,
        fontSize: 12,
        lineHeight: 18,
        textAlign: 'center',
      }}
    >
      Chơi tiếp cần cả hai cùng đồng ý. Nếu bạn thoát, đối thủ sẽ được thông báo.
    </Text>
  );
}
