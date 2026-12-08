import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { GameType } from '../../types/game';

const ARTWORKS: Record<GameType, number> = {
  cotuong: require('../../../assets/games/cotuong.png'),
  coganh: require('../../../assets/games/coganh.png'),
  caro: require('../../../assets/games/caro.png'),
  oanquan: require('../../../assets/games/oanquan.png'),
  battleship: require('../../../assets/games/battleship.png'),
  findnumber: require('../../../assets/games/findnumber.png'),
  rps: require('../../../assets/games/rps.png'),
};

interface GameArtworkProps {
  gameType: GameType;
  size?: number;
  style?: StyleProp<ImageStyle>;
}

/** Hình minh họa dùng chung cho thẻ, tiền sảnh và tiêu đề từng trò chơi. */
export function GameArtwork({ gameType, size = 64, style }: GameArtworkProps) {
  return (
    <Image
      source={ARTWORKS[gameType]}
      resizeMode="cover"
      accessible={false}
      style={[{ width: size, height: size, borderRadius: Math.round(size * 0.18) }, style]}
    />
  );
}
