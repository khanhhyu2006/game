/**
 * @file navigation.ts
 * @summary Tiện ích điều hướng an toàn trong Expo Router
 * @description Ngăn chặn triệt để lỗi và cảnh báo "The action 'GO_BACK' was not handled by any navigator" 
 * khi người chơi tải lại trang, vào trực tiếp qua URL hoặc bấm quay lại ở trang gốc trên Web / Mobile.
 */

import { router } from 'expo-router';
import { Platform } from 'react-native';

/**
 * @function safeGoBack
 * @summary Điều hướng quay lại an toàn.
 * Trên nền tảng Web hoặc khi ngăn xếp không thể lùi, tự động dùng router.replace về fallbackRoute.
 * @param {string} [fallbackRoute='/'] Đường dẫn thay thế khi không thể lùi trang (mặc định là '/')
 */
export function safeGoBack(fallbackRoute: string = '/'): void {
  try {
    // Trên nền tảng Web / Mobile Safari / WebView:
    // router.back() rất dễ gây lỗi "The action 'GO_BACK' was not handled by any navigator"
    // khi người chơi truy cập trực tiếp URL hoặc làm mới trang (refresh).
    // Do đó, trên Web luôn sử dụng router.replace() về fallbackRoute để đảm bảo mượt mà 100%.
    if (Platform.OS === 'web') {
      router.replace(fallbackRoute as any);
      return;
    }

    // Trên Mobile Native (iOS / Android):
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallbackRoute as any);
    }
  } catch {
    try {
      router.replace(fallbackRoute as any);
    } catch {
      // Bỏ qua lỗi điều hướng dự phòng
    }
  }
}
