/**
 * @file chat.ts
 * @summary Định nghĩa kiểu dữ liệu cho tính năng Chatbox giữa các người chơi
 * @description Quản lý tin nhắn văn bản, thời gian gửi, định danh người gửi và danh sách câu chat nhanh.
 */

/**
 * Một tin nhắn trong hộp thoại trò chuyện
 */
export interface ChatMessage {
  /** Định danh duy nhất của tin nhắn */
  id: string;
  /** Mã định danh người chơi gửi */
  senderId: string;
  /** Tên hiển thị người gửi */
  senderName: string;
  /** Màu sắc đại diện của người gửi */
  senderColor: string;
  /** Huy hiệu danh hiệu quân hàm (tùy chọn) */
  senderBadge?: string;
  /** Nội dung tin nhắn */
  text: string;
  /** Thời gian gửi (ví dụ: "12:35") */
  timestamp: string;
  /** Tin nhắn hệ thống (thông báo ván đấu, phòng chờ) */
  isSystem?: boolean;
}

/**
 * Danh sách câu chat mẫu thông dụng trong các ván cờ dân gian
 */
export const QUICK_CHAT_PRESETS = [
  'Chào bạn! Chúc trận đấu vui vẻ nhé! 👋',
  'Nước cờ đánh hay lắm! 👏',
  'Chờ mình suy nghĩ một chút nhé! ⏳',
  'Pha này căng quá ta! 😱',
  'Đánh nhanh lên bạn ơi! ☕',
  'Gánh khét lẹt luôn! 🔥',
  'Bắn chuẩn thế nhờ! 🎯',
  'Tái đấu thêm ván nữa không? 🔄',
  'Cảm ơn bạn vì trận đấu kịch tính! 🤝',
];
