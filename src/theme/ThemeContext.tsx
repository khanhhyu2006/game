/**
 * @file ThemeContext.tsx
 * @summary Quản trị ngữ cảnh giao diện (Theme System) với 4 phong cách thuần Việt và tối giản hiện đại
 * @description Cung cấp bảng màu nhã nhặn, thiết kế phẳng hiện đại, viền mỏng tinh tế và chuyển đổi skin mượt mà.
 */

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { ThemeId } from '../types/game';
import { getUserSettings, updateUserSettings } from '../services/storageService';

/**
 * Bảng thông số chi tiết của một bộ chủ đề giao diện
 */
export interface ThemeConfig {
  id: ThemeId;
  name: string;
  description: string;
  colors: {
    background: string;
    surface: string;
    surfaceAlt: string;
    primary: string;
    secondary: string;
    accent: string;
    text: string;
    textSecondary: string;
    border: string;
    gridLine: string;
    cardBg: string;
    success: string;
    danger: string;
    warning: string;
    cellActive: string;
    stoneColor: string;
    mandarinColor: string;
  };
}

/** Danh mục 4 bộ chủ đề đồ họa chuẩn PRD - Ưu tiên phong cách ứng dụng tối giản, tinh tế */
export const THEMES: Record<ThemeId, ThemeConfig> = {
  paper: {
    id: 'paper',
    name: 'Tối Giản Hiện Đại (Clean Modern)',
    description: 'Phong cách ứng dụng tối giản, tinh tế, dịu mắt với gam màu trung tính và nhấn xanh ngọc sang trọng',
    colors: {
      background: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceAlt: '#F1F5F9',
      primary: '#0F766E', // Xanh Teal trang nhã, hiện đại
      secondary: '#2563EB', // Xanh lam năng động
      accent: '#F43F5E',
      text: '#0F172A', // Chữ Slate đậm rõ ràng, không gây chói
      textSecondary: '#64748B',
      border: '#E2E8F0',
      gridLine: '#E2E8F0',
      cardBg: '#FFFFFF',
      success: '#10B981',
      danger: '#EF4444',
      warning: '#F59E0B',
      cellActive: '#CCFBF1',
      stoneColor: '#334155',
      mandarinColor: '#D97706',
    },
  },
  mat: {
    id: 'mat',
    name: 'Chiếu Cói Sân Đình',
    description: 'Họa tiết chiếu cói mộc mạc, sắc đất nung và hương vị làng quê truyền thống',
    colors: {
      background: '#F8F1E5',
      surface: '#EFE5D0',
      surfaceAlt: '#E2D5BC',
      primary: '#B45309',
      secondary: '#D97706',
      accent: '#DC2626',
      text: '#451A03',
      textSecondary: '#78350F',
      border: '#CBBBA2',
      gridLine: '#BCA488',
      cardBg: '#EFE5D0',
      success: '#059669',
      danger: '#B91C1C',
      warning: '#D97706',
      cellActive: '#E5D6BA',
      stoneColor: '#5C4033',
      mandarinColor: '#B45309',
    },
  },
  chalk: {
    id: 'chalk',
    name: 'Bàn Phấn Kẻ Ô',
    description: 'Bảng đen phấn trắng trường xưa, tương phản rõ rệt và êm dịu cho đôi mắt',
    colors: {
      background: '#192227',
      surface: '#24333C',
      surfaceAlt: '#2F434F',
      primary: '#10B981',
      secondary: '#34D399',
      accent: '#F43F5E',
      text: '#F3F4F6',
      textSecondary: '#9CA3AF',
      border: '#3D5564',
      gridLine: '#334856',
      cardBg: '#24333C',
      success: '#10B981',
      danger: '#F43F5E',
      warning: '#FBBF24',
      cellActive: '#2C3E49',
      stoneColor: '#E2E8F0',
      mandarinColor: '#FBBF24',
    },
  },
  wood: {
    id: 'wood',
    name: 'Gỗ Mun Hoàng Gia',
    description: 'Vân gỗ quý cổ điển, nẹp đồng sang trọng mang phong thái vương giả',
    colors: {
      background: '#1D130E',
      surface: '#2C1E17',
      surfaceAlt: '#3C2920',
      primary: '#D97706',
      secondary: '#F59E0B',
      accent: '#E11D48',
      text: '#FDF4E3',
      textSecondary: '#D4B996',
      border: '#533B2E',
      gridLine: '#4A3428',
      cardBg: '#2C1E17',
      success: '#10B981',
      danger: '#EF4444',
      warning: '#F59E0B',
      cellActive: '#3E2A1E',
      stoneColor: '#E6C687',
      mandarinColor: '#D97706',
    },
  },
};

/** Kiểu dữ liệu Ngữ cảnh Chủ đề */
interface ThemeContextType {
  /** Định danh chủ đề đang chọn */
  themeId: ThemeId;
  /** Cấu hình chi tiết các mã màu hiện tại */
  theme: ThemeConfig;
  /** Hàm thiết lập chủ đề mới */
  setThemeId: (id: ThemeId) => void;
  /** Danh sách tất cả các bộ chủ đề có sẵn */
  availableThemes: ThemeConfig[];
}

const ThemeContext = createContext<ThemeContextType>({
  themeId: 'paper',
  theme: THEMES.paper,
  setThemeId: () => {},
  availableThemes: Object.values(THEMES),
});

/**
 * @component ThemeProvider
 * @summary Thành phần Provider bao bọc ứng dụng để truyền ngữ cảnh chủ đề cho toàn bộ giao diện
 * @param {{ children: ReactNode }} props - Các thành phần con bên trong
 * @returns {JSX.Element}
 */
export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [themeId, setThemeIdState] = useState<ThemeId>(() => {
    const savedTheme = getUserSettings().theme;
    return Object.hasOwn(THEMES, savedTheme) ? savedTheme : 'paper';
  });
  /**
   * @function setThemeId
   * @summary Chuyển đổi chủ đề giao diện và tự động lưu vào bộ nhớ bền vững
   * @param {ThemeId} id - Mã định danh chủ đề mới ('paper', 'mat', 'chalk', 'wood')
   */
  const setThemeId = (id: ThemeId) => {
    if (THEMES[id]) {
      setThemeIdState(id);
      updateUserSettings({ theme: id });
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        themeId,
        theme: THEMES[themeId],
        setThemeId,
        availableThemes: Object.values(THEMES),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

/**
 * @function useTheme
 * @summary Hook tiện ích giúp các component giao diện truy cập nhanh vào bảng màu chủ đề hiện hành
 * @returns {ThemeContextType} Đối tượng ngữ cảnh gồm màu sắc và hàm đổi chủ đề
 */
export function useTheme(): ThemeContextType {
  return useContext(ThemeContext);
}

