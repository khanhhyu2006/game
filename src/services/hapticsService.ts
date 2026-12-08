/**
 * @file hapticsService.ts
 * @summary Dịch vụ phản hồi xúc giác rung (Haptics Feedback) tối ưu cho thiết bị di động
 * @description Tích hợp expo-haptics với cơ chế bảo vệ an toàn trên các nền tảng (iOS, Android, Web), cho phép bật/tắt toàn cục.
 */

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getUserSettings, updateUserSettings } from './storageService';

/** Biến cờ kiểm soát trạng thái kích hoạt rung toàn hệ thống */
let isHapticsEnabled = getUserSettings().hapticsEnabled;

/**
 * @function setHapticsEnabled
 * @summary Bật hoặc tắt phản hồi xúc giác rung trong toàn ứng dụng
 * @param {boolean} enabled - Trạng thái cho phép rung (true: bật, false: tắt)
 * @returns {void}
 * @description Được gọi từ màn hình Cài đặt khi người dùng tùy chỉnh trải nghiệm.
 */
export function setHapticsEnabled(enabled: boolean): void {
  isHapticsEnabled = enabled;
  updateUserSettings({ hapticsEnabled: enabled });
}

/**
 * @function getHapticsEnabled
 * @summary Lấy trạng thái kích hoạt rung hiện tại
 * @returns {boolean} Giá trị true nếu rung đang được bật, ngược lại false
 */
export function getHapticsEnabled(): boolean {
  return isHapticsEnabled;
}

/**
 * @function hapticLight
 * @summary Tạo xung rung nhẹ (Light Impact)
 * @returns {Promise<void>}
 * @description Thích hợp khi chạm vào các nút chức năng nhỏ, chuyển tab, chọn ô cờ hoặc đổi hướng rải sỏi.
 */
export async function hapticLight(): Promise<void> {
  if (!isHapticsEnabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Không làm gián đoạn luồng trò chơi nếu thiết bị không hỗ trợ motor rung
  }
}

/**
 * @function hapticMedium
 * @summary Tạo xung rung vừa (Medium Impact)
 * @returns {Promise<void>}
 * @description Thích hợp khi đặt quân cờ Caro xuống bàn, bốc một vốc sỏi trong Ô Ăn Quan hoặc chọn ra đòn Kéo Búa Bao.
 */
export async function hapticMedium(): Promise<void> {
  if (!isHapticsEnabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Bỏ qua lỗi phần cứng
  }
}

/**
 * @function hapticHeavy
 * @summary Tạo xung rung mạnh (Heavy Impact)
 * @returns {Promise<void>}
 * @description Thích hợp khi pháo kích nổ tàu trong Bắn Thuyền, giáng đòn búa thành công hoặc khi đến lượt đánh quan trọng.
 */
export async function hapticHeavy(): Promise<void> {
  if (!isHapticsEnabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  } catch {
    // Bỏ qua lỗi phần cứng
  }
}

/**
 * @function hapticSuccess
 * @summary Tạo kiểu rung thông báo thành công (Notification Success)
 * @returns {Promise<void>}
 * @description Kích hoạt khi người chơi chiến thắng ván cờ, ăn đúp liên hoàn sỏi hoặc bắn chìm hoàn toàn 1 con tàu chiến.
 */
export async function hapticSuccess(): Promise<void> {
  if (!isHapticsEnabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Bỏ qua lỗi phần cứng
  }
}

/**
 * @function hapticWarning
 * @summary Tạo kiểu rung cảnh báo (Notification Warning)
 * @returns {Promise<void>}
 * @description Kích hoạt khi đồng hồ đếm ngược sắp hết giờ (còn 5 giây) hoặc đối thủ vừa tạo thế cờ hiểm.
 */
export async function hapticWarning(): Promise<void> {
  if (!isHapticsEnabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Bỏ qua lỗi phần cứng
  }
}

/**
 * @function hapticError
 * @summary Tạo kiểu rung báo lỗi hoặc phạt (Notification Error)
 * @returns {Promise<void>}
 * @description Kích hoạt khi người chơi bấm sai số trong Nhanh Mắt Tìm Số (bị đóng băng phạt) hoặc chọn ô cờ không hợp lệ.
 */
export async function hapticError(): Promise<void> {
  if (!isHapticsEnabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  } catch {
    // Bỏ qua lỗi phần cứng
  }
}

/**
 * @function hapticSelection
 * @summary Tạo xung rung lựa chọn tinh tế (Selection Change)
 * @returns {Promise<void>}
 * @description Thích hợp khi người chơi vuốt xoay tàu 90 độ, thay đổi kích thước bàn cờ hoặc lướt qua các skin giao diện.
 */
export async function hapticSelection(): Promise<void> {
  if (!isHapticsEnabled || Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Bỏ qua lỗi phần cứng
  }
}

