/**
 * @file chatService.ts
 * @summary Dịch vụ quản lý hộp thoại trò chuyện (Chatbox Service)
 * @description Lưu trữ lịch sử tin nhắn, điều phối gửi nhận thời gian thực và tự động tạo phản hồi bot hóm hỉnh khi đấu máy.
 */

import { ChatMessage } from '../types/chat';

type ChatListener = (messages: ChatMessage[]) => void;

let activeMessages: ChatMessage[] = [
  {
    id: 'msg_welcome',
    senderId: 'system',
    senderName: 'Hệ Thống Dân Gian',
    senderColor: '#F59E0B',
    text: 'Chào mừng bạn đến với phòng trò chuyện! Hãy giữ văn minh và tôn trọng đối thủ.',
    timestamp: 'Vừa xong',
    isSystem: true,
  },
];

const listeners = new Set<ChatListener>();

/**
 * @function formatCurrentTime
 * @summary Định dạng thời gian hiện tại theo dạng HH:mm
 */
function formatCurrentTime(): string {
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, '0');
  const minutes = now.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * @function getChatMessages
 * @summary Lấy toàn bộ danh sách tin nhắn hiện tại
 */
export function getChatMessages(): ChatMessage[] {
  return [...activeMessages];
}

/**
 * @function subscribeChatMessages
 * @summary Đăng ký lắng nghe thay đổi tin nhắn
 * @param {ChatListener} listener - Hàm callback khi có tin nhắn mới
 * @returns {() => void} Hàm hủy đăng ký
 */
export function subscribeChatMessages(listener: ChatListener): () => void {
  listeners.add(listener);
  listener([...activeMessages]);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * @function notifyChatListeners
 * @summary Thông báo cho toàn bộ các thành phần lắng nghe
 */
function notifyChatListeners(): void {
  const snapshot = [...activeMessages];
  listeners.forEach((fn) => fn(snapshot));
}

/**
 * @function sendChatMessage
 * @summary Gửi một tin nhắn mới vào phòng trò chuyện
 * @param {string} senderId - ID người gửi
 * @param {string} senderName - Tên người gửi
 * @param {string} senderColor - Màu đại diện
 * @param {string} text - Nội dung tin nhắn
 * @param {string} [senderBadge] - Huy hiệu quân hàm
 * @param {boolean} [isBotGame=false] - Trận đấu có bot hay không (để bot tự phản hồi)
 */
export function sendChatMessage(
  senderId: string,
  senderName: string,
  senderColor: string,
  text: string,
  senderBadge?: string,
  isBotGame: boolean = false
): ChatMessage {
  const newMessage: ChatMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    senderId,
    senderName,
    senderColor,
    senderBadge,
    text: text.trim(),
    timestamp: formatCurrentTime(),
    isSystem: false,
  };

  activeMessages = [...activeMessages, newMessage];
  notifyChatListeners();

  // Nếu là trận đấu với máy và tin nhắn từ người chơi, Bot phản hồi sau 800ms
  if (isBotGame && senderId !== 'bot') {
    setTimeout(() => {
      triggerBotReply(newMessage.text);
    }, 850);
  }

  return newMessage;
}

/**
 * @function triggerBotReply
 * @summary Tự động sinh câu trả lời hóm hỉnh của Bot AI
 */
function triggerBotReply(playerText: string): void {
  const lower = playerText.toLowerCase();
  let replyText = 'Nước cờ này thú vị đấy, để ta tính xem!';

  if (lower.includes('chào') || lower.includes('hello') || lower.includes('hi')) {
    replyText = 'Chào bạn hiền! Hôm nay ta quyết không nương tay đâu nha! 🤝';
  } else if (lower.includes('nhanh') || lower.includes('lẹ')) {
    replyText = 'Bình tĩnh nào bạn ơi, cờ cao phải ngẫm kỹ! ☕';
  } else if (lower.includes('hay') || lower.includes('ghê')) {
    replyText = 'Bái phục bái phục! Nhưng đừng vội mừng, kịch hay còn ở phía sau! 😎';
  } else if (lower.includes('toang') || lower.includes('thua')) {
    replyText = 'Vẫn còn nước lật kèo mà, cố lên nào! 🔥';
  } else if (lower.includes('tái đấu') || lower.includes('lại')) {
    replyText = 'Sẵn sàng tái đấu 300 hiệp bất cứ lúc nào! ⚔️';
  } else {
    const genericReplies = [
      'Nước cờ biến hóa khôn lường thật đấy! ⚡',
      'Đại hiệp quả nhiên có lối đánh rất riêng! 👏',
      'Coi chừng bẫy ngầm của ta nhé! 🎯',
      'Tập trung cao độ nào, một sơ sẩy là mất cờ! 🛡️',
    ];
    replyText = genericReplies[Math.floor(Math.random() * genericReplies.length)];
  }

  const botMsg: ChatMessage = {
    id: `msg_bot_${Date.now()}`,
    senderId: 'bot',
    senderName: 'Bot Kỳ Thánh',
    senderColor: '#EF4444',
    senderBadge: '🤖 BOT AI',
    text: replyText,
    timestamp: formatCurrentTime(),
    isSystem: false,
  };

  activeMessages = [...activeMessages, botMsg];
  notifyChatListeners();
}

/**
 * @function clearChatMessages
 * @summary Xóa sạch lịch sử tin nhắn khi rời phòng
 */
export function clearChatMessages(): void {
  activeMessages = [];
  notifyChatListeners();
}
