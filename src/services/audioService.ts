/**
 * @file audioService.ts
 * @summary Dịch vụ âm thanh & hiệu ứng âm thanh (SFX) của Dân Gian Hub
 * @description Quản lý phát hiệu ứng âm thanh đặc trưng (lách cách sỏi, tiếng bút bi, pháo đại bác, tiếng chuông), hỗ trợ tổng hợp âm thanh thời gian thực và bật/tắt toàn cục.
 */

import { Platform } from 'react-native';
import { isMuted } from './audioPreferences';
export { isMuted, setMuted, subscribeMuted, toggleMuted } from './audioPreferences';

/**
 * Danh sách các loại hiệu ứng âm thanh trong hệ thống
 */
export type SfxType =
  | 'click'   // Tiếng chạm nhẹ vào ô hoặc nút
  | 'stone'   // Tiếng lách cách sỏi va chạm vào ô gỗ
  | 'pen'     // Tiếng kẻ bút bi trên giấy ô ly
  | 'cannon'  // Tiếng pháo đại bác bắn trúng mục tiêu nổ tàu
  | 'splash'  // Tiếng đạn rơi tõm xuống mặt nước biển
  | 'bell'    // Tiếng gõ chuông mừng chiến thắng
  | 'freeze'  // Tiếng hiệu ứng đóng băng khi bấm sai số
  | 'hammer'  // Tiếng búa gõ trong Đập búa - Úp chảo
  | 'shield'; // Tiếng khiên kim loại đỡ đòn thành công


/** Đối tượng AudioContext của trình duyệt (Web Audio API) khi chạy trên môi trường hỗ trợ */
let webAudioCtx: any = null;

/**
 * @function getWebAudioContext
 * @summary Khởi tạo hoặc lấy instance AudioContext của Web Audio API một cách an toàn
 * @returns {any} Đối tượng AudioContext hoặc null nếu không được hỗ trợ
 */
function getWebAudioContext(): any {
  if (Platform.OS !== 'web') return null;
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx && !webAudioCtx) {
      webAudioCtx = new AudioCtx();
    }
    if (webAudioCtx && webAudioCtx.state === 'suspended') {
      void webAudioCtx.resume().catch(() => {});
    }
    return webAudioCtx;
  } catch {
    return null;
  }
}

/**
 * @function synthesizeTone
 * @summary Tổng hợp tần số âm thanh thời gian thực (Frequency Synthesis)
 * @param {number} freq - Tần số âm thanh (Hz)
 * @param {number} duration - Độ dài âm thanh (giây)
 * @param {'sine' | 'triangle' | 'square' | 'sawtooth'} type - Dạng sóng âm
 * @param {number} gainVal - Âm lượng (0.0 đến 1.0)
 * @returns {void}
 */
function synthesizeTone(
  freq: number,
  duration: number,
  type: 'sine' | 'triangle' | 'square' | 'sawtooth' = 'sine',
  gainVal: number = 0.15
): void {
  if (isMuted()) return;
  const ctx = getWebAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Không làm gián đoạn trò chơi
  }
}

/**
 * @function playSfx
 * @summary Phát một hiệu ứng âm thanh cụ thể theo loại
 * @param {SfxType} type - Loại âm thanh cần phát ('click', 'stone', 'pen', 'cannon', 'splash', 'bell', 'freeze', 'hammer', 'shield')
 * @returns {void}
 * @description Tự động kiểm tra trạng thái tắt tiếng trước khi phát. Tái tạo âm điệu bằng bộ tổng hợp sóng âm phù hợp với văn hóa trò chơi dân gian.
 */
export function playSfx(type: SfxType): void {
  if (isMuted()) return;

  switch (type) {
    case 'click':
      // Tiếng gõ nhẹ tần số cao trong trẻo
      synthesizeTone(600, 0.05, 'sine', 0.1);
      break;
    case 'stone':
      // Tiếng sỏi lách cách (hai nốt gõ lệch tần số tạo tiếng va chạm)
      synthesizeTone(750, 0.06, 'triangle', 0.2);
      setTimeout(() => synthesizeTone(880, 0.05, 'triangle', 0.15), 35);
      break;
    case 'pen':
      // Tiếng bút bi ma sát trên giấy ô ly (dạng sóng răng cưa nhẹ)
      synthesizeTone(1200, 0.08, 'sawtooth', 0.08);
      break;
    case 'cannon':
      // Tiếng pháo đại bác trầm hùng và giảm dần tần số
      synthesizeTone(120, 0.4, 'sawtooth', 0.3);
      setTimeout(() => synthesizeTone(60, 0.3, 'sine', 0.25), 50);
      break;
    case 'splash':
      // Tiếng nước biển bắn tung tóe
      synthesizeTone(350, 0.15, 'sine', 0.12);
      break;
    case 'bell':
      // Tiếng chuông khải hoàn ngân vang (hợp âm 3 nốt Đô - Mi - Sol)
      synthesizeTone(523.25, 0.6, 'sine', 0.2); // C5
      setTimeout(() => synthesizeTone(659.25, 0.6, 'sine', 0.2), 100); // E5
      setTimeout(() => synthesizeTone(783.99, 0.8, 'sine', 0.25), 200); // G5
      break;
    case 'freeze':
      // Tiếng hiệu ứng phạt lạnh lùng
      synthesizeTone(220, 0.25, 'sawtooth', 0.2);
      break;
    case 'hammer':
      // Tiếng búa đập mạnh mẽ
      synthesizeTone(180, 0.2, 'square', 0.25);
      break;
    case 'shield':
      // Tiếng khiên kim loại chặn đòn keng keng
      synthesizeTone(1100, 0.3, 'sine', 0.25);
      setTimeout(() => synthesizeTone(1650, 0.25, 'triangle', 0.15), 30);
      break;
  }
}
