/**
 * @file loreService.ts
 * @summary Dịch vụ cung cấp dữ liệu Bảo Tàng Cổ Vật & Sổ Tay Văn Hóa Dân Gian
 * @description Kho tàng tri thức dân gian về nguồn gốc trò chơi, ca dao tục ngữ và soundboard cà khịa.
 */

import { FolkArtifact, FolkSoundboardItem } from '../types/lore';

export const FOLK_ARTIFACTS: FolkArtifact[] = [
  {
    id: 'oanquan_cuoi',
    gameType: 'oanquan',
    title: 'Bàn Cờ Đá Cuội Suối Lương',
    subtitle: 'Ô Ăn Quan • Cổ Vật Miền Trung',
    era: 'Thế kỷ XVII - Triều Nguyễn',
    originLocation: 'Suối Lương, Đà Nẵng',
    emoji: '🪨',
    tag: 'Bàn Cờ Hoàng Gia',
    summary: 'Bàn cờ được đẽo từ phiến đá trầm tích tự nhiên, các viên sỏi được mài nhẵn từ lòng suối róc rách tạo cảm giác lách cách thanh tao khi rải quân.',
    historicalStory: 'Tương truyền vào thời chúa Nguyễn, các cung nữ và vương tôn công tử thường tụ họp bên hiên đình chơi Ô Ăn Quan để thử tài trí và sự điềm đạm. Ô Ăn Quan không chỉ là trò tiêu khiển mà là bài học sâu sắc về phép quản trị kinh tế: biết tích lũy, phân phối nguồn lực và không bao giờ để ô trống đói kém.',
    proverbs: [
      'Góp gió thành bão, gom sỏi đoạt quan.',
      'Một viên sỏi rơi, mười ô đổi vận.',
      'Ăn quan thì ấm, ăn dân thì no.',
    ],
  },
  {
    id: 'coganh_quangnam',
    gameType: 'coganh',
    title: 'Đòn Gánh Tre Thu Bồn',
    subtitle: 'Cờ Gánh • Nét Đẹp Đất Quảng',
    era: 'Thế kỷ XIX',
    originLocation: 'Sông Thu Bồn, Quảng Nam',
    emoji: '⚔️',
    tag: 'Cờ Trí Tuệ Dân Tộc',
    summary: 'Môn cờ đối kháng 5x5 độc nhất vô nhị chỉ có tại Việt Nam, mô phỏng chiếc đòn gánh kẹp hai thúng gạo trên vai người mẹ xứ Quảng.',
    historicalStory: 'Khác với cờ Tướng có nguồn gốc phương Bắc, Cờ Gánh sinh ra từ chính nhịp sống lao động Việt Nam. Quân cờ hình mộc mạc di chuyển trên lưới vuông chéo. Nước đi "GÁNH" thể hiện sự cân bằng trọng lực: khi một quân chen vào giữa hai quân địch đối diện, đối phương lập tức quy phục. Nước "VÂY/CHẸT" rèn luyện tầm nhìn bao quát địa thế.',
    proverbs: [
      'Đòn gánh tre chín rạn hai vai, nước cờ gánh gập ghềnh muôn lối.',
      'Kẹp giữa hai bên, thế cờ đảo ngược.',
      'Bao vây tứ phía, chẹt hết đường lui.',
    ],
  },
  {
    id: 'battleship_bachdang',
    gameType: 'battleship',
    title: 'Chiến Thuyền Rồng Nhà Trần',
    subtitle: 'Hải Chiến • Hùng Khí Thủy Trận',
    era: 'Năm 1288 - Đại Việt',
    originLocation: 'Cửa Sông Bạch Đằng',
    emoji: '⚓',
    tag: 'Hào Khí Đông A',
    summary: 'Mô hình chiến thuyền cơ động nhẹ, cọc gỗ bịt sắt và hải đồ thủy triều giúp quân dân Đại Việt ba lần đè bẹp chiến hạm Nguyên Mông.',
    historicalStory: 'Dưới sự chỉ huy thiên tài của Hưng Đạo Đại Vương Trần Quốc Tuấn, các chiến thuyền Đại Việt đã vận dụng quy luật con nước lên xuống trên sông Bạch Đằng. Khi thủy triều rút, thuyền địch nặng nề sa vào bãi cọc nhọn. Chiến thuật chia cắt đội hình, phục kích và đánh bất ngờ trong trò chơi Bắn Thuyền phản ánh trọn vẹn tinh thần quân sự ấy.',
    proverbs: [
      'Nước cọc Bạch Đằng nghìn năm còn vút ngọn.',
      'Sấm vang cửa biển, thuyền giặc tan hoang.',
      'Biết địch biết ta, trăm trận trăm thắng.',
    ],
  },
  {
    id: 'caro_kintinh',
    gameType: 'caro',
    title: 'Bút Mực Kim Tinh & Giấy Ô Ly',
    subtitle: 'Cờ Caro • Ký Ức Tuổi Học Trò',
    era: 'Những năm 1980 - 1990',
    originLocation: 'Trường học Việt Nam',
    emoji: '✒️',
    tag: 'Kỷ Niệm Tuổi Thơ',
    summary: 'Mỗi giờ ra chơi, trang giấy vở học sinh kẻ ô ly bỗng biến thành đấu trường trí tuệ nảy lửa giữa hai màu mực tím và xanh.',
    historicalStory: 'Cờ Caro gắn liền với tuổi thơ của biết bao thế hệ người Việt. Không cần bàn cờ gỗ đắt tiền, chỉ một cây bút bi và trang giấy kẻ ô là trận đấu nảy lửa bắt đầu. Quy tắc "chặn hai đầu không thắng" là bản sắc độc đáo mà học trò Việt sáng tạo thêm, biến cờ Caro thành cuộc đấu trí đòi hỏi sự kiên nhẫn và nước cờ giăng bẫy 4-3 vi diệu.',
    proverbs: [
      'Nước đôi bốn ba, trời cứu chẳng ra.',
      'Giấy trắng mực tím, một thời tranh tài.',
      'Chặn trước rào sau, mưu sâu thắng lớn.',
    ],
  },
  {
    id: 'cotuong_vietnam',
    gameType: 'cotuong',
    title: 'Bàn Cờ Tướng Gỗ Trắc Khảm Xà Cừ',
    subtitle: 'Cờ Tướng • Tinh Hoa Kỳ Đạo',
    era: 'Thế kỷ XVIII - Nay',
    originLocation: 'Các Kỳ Đài Hà Nội & Sài Gòn',
    emoji: '🏯',
    tag: 'Kỳ Đạo Phương Đông',
    summary: 'Bộ quân cờ tiện bằng gỗ trắc, khắc nét Hán tự tinh xảo sơn son thếp vàng, gắn liền với thú chơi tao nhã bên ấm trà mạn.',
    historicalStory: 'Từ lâu, Cờ Tướng đã bén rễ sâu đậm vào đời sống văn hóa Việt Nam qua các lễ hội đầu xuân, chiếu cờ người ở sân đình và những sới cờ vỉa hè. Triết lý "Dĩ nhu chế cương", "Xe Pháo Mã phối hợp" không chỉ rèn luyện tư duy chiến lược mà còn dạy người chơi sự điềm tĩnh trước biến cố.',
    proverbs: [
      'Nhất Xe nhì Pháo tam Mã.',
      'Thà mất một Xe chứ chẳng để lộ mặt Tướng.',
      'Cờ bí thí Xe, thế nguy giữ Sĩ.',
    ],
  },
];

export const FOLK_SOUNDBOARD: FolkSoundboardItem[] = [
  { id: '1', phrase: 'Tính kỹ chưa đó bạn mình ơi!', translation: 'Khích bác nhẹ nhàng khi đối thủ suy nghĩ quá lâu', category: 'taunt', emoji: '🧐' },
  { id: '2', phrase: 'Pha này thì hết cứu thật rồi!', translation: 'Bình luận khi thế cờ đã an bài', category: 'taunt', emoji: '🚑' },
  { id: '3', phrase: 'Nhường chú em một ván đấy nhé!', translation: 'Chống ngượng khi vừa thua đau đớn', category: 'funny', emoji: '😎' },
  { id: '4', phrase: 'Nước cờ xuất quỷ nhập thần!', translation: 'Khen ngợi nước đi đỉnh cao của đối phương', category: 'praise', emoji: '🌟' },
  { id: '5', phrase: 'Gà con lạc lối giữa trận địa!', translation: 'Cà khịa đối thủ đi nước sai lầm', category: 'taunt', emoji: '🐣' },
  { id: '6', phrase: 'Một nụ cười tự tin... rồi thua!', translation: 'Trêu chọc người chơi quá tự tin', category: 'funny', emoji: '🤣' },
];
