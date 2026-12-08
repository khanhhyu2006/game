/**
 * @file _layout.tsx
 * @summary Bố cục khung sườn gốc của toàn bộ ứng dụng (Root Layout)
 * @description Tích hợp ThemeProvider cho toàn bộ hệ sinh thái, cấu hình thanh điều hướng Stack của Expo Router và thanh trạng thái StatusBar.
 */

import React from 'react';
import { LogBox } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';

// Bỏ qua cảnh báo Unhandled GO_BACK khi người chơi truy cập trực tiếp hoặc tải lại trang trên Web/Mobile
LogBox.ignoreLogs([
  "The action 'GO_BACK' was not handled by any navigator",
  'The action \'GO_BACK\' was not handled',
]);

/**
 * @component RootNavigator
 * @summary Trình điều hướng ngăn xếp chính chứa tất cả các màn hình trò chơi
 * @returns {JSX.Element}
 */
function RootNavigator() {
  const { theme, themeId } = useTheme();

  return (
    <>
      <StatusBar style={themeId === 'chalk' || themeId === 'wood' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="caro/index" />
        <Stack.Screen name="oanquan/index" />
        <Stack.Screen name="battleship/index" />
        <Stack.Screen name="coganh/index" />
        <Stack.Screen name="cotuong/index" />
        <Stack.Screen name="rps/index" />
        <Stack.Screen name="findnumber/index" />
        <Stack.Screen name="multiplayer/index" />
        <Stack.Screen name="settings/index" />
        <Stack.Screen name="puzzles/index" />
        <Stack.Screen name="rules/index" />
        <Stack.Screen name="museum/index" />
        <Stack.Screen name="tournament/index" />
      </Stack>
    </>
  );
}

/**
 * @component RootLayout
 * @summary Thành phần bao bọc cao nhất cung cấp SafeAreaProvider và ThemeProvider
 * @returns {JSX.Element}
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
