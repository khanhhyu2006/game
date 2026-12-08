/**
 * @file index.tsx (rules)
 * @summary Cẩm Nang Hướng Dẫn & Luật Chơi Chi Tiết Dân Gian Hub
 * @description Hệ thống cẩm nang hướng dẫn đầy đủ, trực quan, dễ hiểu từng bước cho cả 5 bộ môn trò chơi dân gian Việt Nam: Cờ Gánh, Cờ Caro, Ô Ăn Quan, Bắn Thuyền và Nhanh Mắt Tìm Số.
 */

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeContext';
import { Header } from '../../components/common/Header';
import { GameArtwork } from '../../components/common/GameArtwork';
import { safeGoBack } from '../../utils/navigation';
import { hapticMedium, hapticSelection } from '../../services/hapticsService';
import { playSfx } from '../../services/audioService';
import { GameType } from '../../types/game';

interface GameRuleDoc {
  id: GameType;
  title: string;
  subtitle: string;
  category: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  route: string;
  history: string;
  objective: string;
  boardSetup: string[];
  howToPlay: { step: string; detail: string }[];
  specialMoves: { name: string; tag: string; description: string; diagram?: string }[];
  foulsAndPenalties: string[];
  proTips: string[];
}

const RULES_DATA: Record<GameType, GameRuleDoc> = {
  coganh: {
    id: 'coganh',
    title: 'Cờ Gánh Dân Gian',
    subtitle: 'Võ Cờ Độc Bản Việt Nam',
    category: 'VÕ CỜ CHIẾN THUẬT',
    icon: 'shuffle',
    color: '#0F766E',
    route: '/coganh',
    history:
      'Cờ Gánh (hay Cờ Chẹt) là trò chơi cờ trí tuệ cổ truyền khởi nguồn từ vùng đất Quảng Nam - xứ Đàng Trong xưa. Bàn cờ tượng trưng cho trận đồ quân sự biến hóa khôn lường với triết lý "Lấy nhu thắng cương, chuyển hóa đối phương thành quân của mình".',
    objective:
      'Thu phục hoặc triệt tiêu toàn bộ quân cờ của đối phương. Người chơi giành chiến thắng khi đối phương không còn quân nào trên bàn cờ hoặc bị bít toàn bộ đường đi (vây chặt không thể di chuyển hợp lệ).',
    boardSetup: [
      'Bàn cờ vuông 5x5 gồm 25 giao điểm cắt nhau bởi các đường ngang, dọc và đường chéo phụ.',
      'Mỗi bên sở hữu 8 quân cờ (Thường phân biệt bằng màu Đỏ và Xanh/Đen).',
      'Quân Xanh ở hàng dưới, quân Đỏ ở hàng trên. Mỗi bên có thêm ba quân ở các điểm bên cánh.',
      'Tâm bàn cờ và 4 điểm giữa cánh ban đầu để trống tạo không gian cơ động.',
    ],
    howToPlay: [
      {
        step: '1. Lượt đi tuần tự',
        detail:
          'Hai người chơi luân phiên nhau đi từng nước. Trong một lượt, người chơi chỉ được chọn 1 quân của mình và di chuyển đến 1 điểm trống kề cận dọc theo đường kẻ nối liền (ngang, dọc hoặc chéo).',
      },
      {
        step: '2. Nước đi hợp lệ',
        detail:
          'Mỗi quân chỉ được bước 1 đoạn thẳng tới điểm lân cận chưa có quân nào chiếm giữ. Không được nhảy cóc qua đầu quân khác.',
      },
      {
        step: '3. Cơ chế Gánh (Tuyệt kỹ then chốt)',
        detail:
          'Khi bạn di chuyển 1 quân của mình vào đúng vị trí chính giữa 2 quân của đối phương trên cùng 1 đường thẳng (ngang, dọc hoặc chéo), bạn đã thực hiện thành công nước "GÁNH". Toàn bộ 2 quân đối phương đó ngay lập tức bị ĐỔI MÀU và trở thành quân của bạn!',
      },
      {
        step: '4. Nước Vây (Kẹp bít đường thở)',
        detail:
          'Nếu một hoặc một nhóm quân đối phương bị quân bạn bao vây tứ phía đến mức không còn bất kỳ đường nào để di chuyển hợp lệ, toàn bộ nhóm quân đó bị "VÂY CHẾT" và chuyển sang thành quân của bạn.',
      },
      {
        step: '5. Thế mở',
        detail:
          'Nếu nước vừa đi không ăn quân và để lại một điểm mà đối thủ có thể bước vào để gánh, đối thủ phải chọn một nước gánh tại điểm đó.',
      },
    ],
    specialMoves: [
      {
        name: 'Đòn Gánh Đôi (Gánh 4 quân cùng lúc)',
        tag: 'SIÊU KỸ NĂNG',
        description:
          'Nếu đi 1 quân vào giao điểm tâm hoặc giao điểm then chốt mà cùng lúc kẹp giữa 2 quân địch theo cả hàng ngang VÀ hàng dọc (hoặc chéo), bạn GÁNH CÙNG LÚC 4 QUÂN ĐỊCH!',
      },
      {
        name: 'Nước Mở Đường (Chủ Động Chẹt)',
        tag: 'CHIẾN THUẬT',
        description:
          'Đôi khi người chơi cố tình đưa quân vào vị trí bị gánh để đối phương bắt buộc phải ăn, từ đó mở đường cho quân chủ lực tiến sâu vào thế trận vây bắt toàn bàn.',
      },
    ],
    foulsAndPenalties: [
      'Không được phép bỏ lượt: Bắt buộc phải di chuyển nếu còn nước đi hợp lệ.',
      'Khi đã thực hiện nước Gánh thành công, bắt buộc phải lật/đổi màu quân địch ngay lập tức theo quy định.',
      'Không được đi lùi nếu ô mục tiêu đã có quân chiếm giữ.',
    ],
    proTips: [
      'Kiểm soát điểm Trung Tâm: Ô chính giữa bàn cờ (hàng 3, cột 3) kết nối tới 8 hướng khác nhau, là vị trí uy lực nhất để thực hiện các đòn Gánh chéo và Gánh kép.',
      'Đòn nhử mồi: Cố tình đặt 1 quân làm mồi nhử cho địch gánh, sau đó phản gánh lại cả cụm quân địch.',
      'Khóa góc bàn cờ: Dồn quân đối phương vào các góc chết để thực hiện nước Vây dứt điểm trận đấu.',
    ],
  },
  caro: {
    id: 'caro',
    title: 'Cờ Caro Việt Nam (Gomoku)',
    subtitle: 'Đấu Trí Năm Quân Thẳng Hàng',
    category: 'CỜ CHIẾN THUẬT KINH ĐIỂN',
    icon: 'grid',
    color: '#2563EB',
    route: '/caro',
    history:
      'Cờ Caro là trò chơi gắn liền với tuổi học trò trên những trang vở kẻ ô ly. Trò chơi có luật Tự Do và tùy chọn Chuẩn VN.',
    objective:
      'Tạo chuỗi từ 5 quân cùng ký hiệu liên tiếp theo hàng ngang, dọc hoặc chéo.',
    boardSetup: [
      'Bàn cờ lưới ô vuông kích thước từ 15x15 đến 25x25 ô.',
      'Hai người chơi sử dụng hai ký hiệu đối nghịch (Quân X thường đi trước, quân O đi sau).',
      'Người chơi có thể đặt quân vào bất kỳ ô trống nào trên bàn cờ trong lượt của mình.',
    ],
    howToPlay: [
      {
        step: '1. Khởi đầu ván cờ',
        detail:
          'Người chơi cầm quân X đi trước và có thể chọn bất kỳ ô trống nào. Sau đó hai bên lần lượt hạ cờ vào các ô trống còn lại.',
      },
      {
        step: '2. Điều kiện thắng',
        detail:
          'Luật Chuẩn VN mặc định tính thắng khi có đúng 5 quân hở ít nhất một đầu, hoặc từ 6 quân liên tiếp. Với tùy chọn Tự Do, chuỗi 5 quân bị chặn hai đầu vẫn thắng.',
      },
      {
        step: '3. Nước Đôi Bất Khả Kháng',
        detail:
          'Tạo ra cùng lúc 2 chuỗi đe dọa (ví dụ: một chuỗi 4 hở 1 đầu và một chuỗi 3 hở 2 đầu, hoặc thế cờ chữ V / chữ T tạo 2 hướng mở). Đối thủ chỉ có thể chặn 1 bên, bên còn lại sẽ kết liễu trận đấu.',
      },
    ],
    specialMoves: [
      {
        name: 'Thế Cờ Chữ V (Double Open 3)',
        tag: 'SÁT THỦ CARO',
        description:
          'Đặt 1 quân tại đỉnh tạo ra 2 đường 3 quân hở cả 2 đầu. Đối phương bắt buộc chịu thua ở nước tiếp theo vì không thể hóa giải cả 2 hướng.',
      },
      {
        name: 'Nước Ép Thao Túng (Four-Three combo)',
        tag: 'CÔNG LIÊN HOÀN',
        description:
          'Liên tục tạo nước 4 buộc địch phải chạy theo đỡ, đến khi nước 4 mở ra hướng nước đôi quyết định.',
      },
    ],
    foulsAndPenalties: [
      'Không được đánh đè lên ô đã có quân cờ.',
      'Khi đã nhấc tay/bấm xác nhận nước đi, không được phép hoàn tác nước cờ trong chế độ thi đấu xếp hạng.',
    ],
    proTips: [
      'Tấn công là cách phòng thủ tốt nhất: Khi đối thủ mới có 2 quân hở đầu, hãy chủ động chiếm lĩnh các giao điểm chặn trước khi chúng hình thành thế 3 nguy hiểm.',
      'Tập trung vào vùng trung tâm: Không nên đánh dạt ra viền bàn cờ quá sớm vì không gian phát triển quân bị hạn chế.',
    ],
  },
  oanquan: {
    id: 'oanquan',
    title: 'Ô Ăn Quan Cổ Truyền',
    subtitle: 'Nghệ Thuật Tính Toán Dân Gian',
    category: 'TRÍ TUỆ TOÁN HỌC DÂN GIAN',
    icon: 'layers',
    color: '#D97706',
    route: '/oanquan',
    history:
      'Ô Ăn Quan là trò chơi dân gian có lịch sử hàng trăm năm của trẻ em và người lớn Việt Nam. Với những viên sỏi mộc mạc và hình vẽ trên nền đất, trò chơi rèn luyện khả năng tính nhẩm số học, chiến thuật phân bổ tài nguyên và tầm nhìn xa nhiều bước.',
    objective:
      'Thu thập được tổng số điểm sỏi nhiều hơn đối thủ khi kết thúc ván cờ. Mỗi viên Dân quy đổi 1 điểm; mỗi viên Quan quy đổi 10 điểm (hoặc 5 điểm tùy quy ước trận).',
    boardSetup: [
      'Bàn cờ gồm 10 ô Dân hình chữ nhật chia làm 2 hàng đối diện (mỗi người quản lý 5 ô trước mặt).',
      'Ở hai đầu bàn cờ là 2 ô Quan hình bán nguyệt tượng trưng cho Lãnh chúa/Thống đốc.',
      'Khởi đầu: Mỗi ô Dân có đúng 5 viên sỏi (Tổng 50 dân). Mỗi ô Quan có 1 viên Quan lớn (hoặc 10 viên dân quy đổi).',
    ],
    howToPlay: [
      {
        step: '1. Bốc quân và rải sỏi',
        detail:
          'Người chơi chọn 1 ô Dân có quân bên phần sân của mình, bốc toàn bộ sỏi lên và rải lần lượt từng viên một vào các ô kế tiếp theo chiều kim đồng hồ hoặc ngược chiều kim đồng hồ tùy ý tính toán.',
      },
      {
        step: '2. Bốc tiếp liên hoàn',
        detail:
          'Khi viên sỏi cuối cùng rơi vào 1 ô Dân mà ô kề tiếp sau đó VẪN CÒN SỎI, người chơi tiếp tục bốc toàn bộ sỏi ở ô đó và rải tiếp theo chiều vừa đi.',
      },
      {
        step: '3. Cơ chế Ăn Sỏi (Thu hoạch điểm)',
        detail:
          'Nếu viên sỏi cuối cùng rơi xuống và ô kế tiếp là MỘT Ô TRỐNG, nhưng ô ngay sau ô trống đó LẠI CÓ QUÂN -> Bạn được "ĂN" toàn bộ số sỏi ở ô đó mang về kho điểm của mình!',
      },
      {
        step: '4. Ăn Đúp / Ăn Bội Liên Hoàn',
        detail:
          'Nếu sau ô vừa ăn lại tiếp tục là 1 ô trống và 1 ô có quân, người chơi được ăn tiếp ô thứ hai, thứ ba... Đây gọi là nước ăn đúp ngoạn mục mang lại lượng điểm khổng lồ!',
      },
      {
        step: '5. Mất lượt (Dừng lại)',
        detail:
          'Nếu ô kế tiếp là 1 ô Quan (chưa có điều kiện ăn) hoặc có từ 2 ô trống liên tiếp trở lên, lượt chơi của bạn kết thúc và chuyển quyền cho đối phương.',
      },
      {
        step: '6. Luật Chèn Dân (Vay sỏi)',
        detail:
          'Khi đến lượt chơi mà cả 5 ô Dân bên phần sân bạn đều trống rỗng, bạn bắt buộc phải lấy 5 viên sỏi từ kho điểm tích lũy của mình để rải vào mỗi ô Dân 1 viên rồi mới được đi tiếp.',
      },
      {
        step: '7. Hết quan, thu dân',
        detail:
          'Khi cả hai ô quan đã hết quân, mỗi người thu số dân còn ở hàng của mình. Ai có tổng điểm cao hơn thì thắng.',
      },
    ],
    specialMoves: [
      {
        name: 'Ăn Quan Tròn Trĩnh',
        tag: 'BỨC PHÁ',
        description:
          'Canh nước rải sỏi sao cho ô trống nằm ngay trước ô Quan để thu hoạch trọn vẹn Quan lớn cùng toàn bộ sỏi tích lũy bên trong ô bán nguyệt.',
      },
      {
        name: 'Bẫy Làm Cháy Sân Địch',
        tag: 'CHIẾN THUẬT',
        description:
          'Cố tình dồn sỏi sang sân mình và làm rỗng sân đối phương, ép đối thủ phải chèn 5 viên từ kho điểm ra chịu lỗ.',
      },
    ],
    foulsAndPenalties: [
      'Không được bốc quân trực tiếp từ ô Quan.',
      'Phải rải đều đặn từng viên một, không được bỏ rơi 2 viên vào cùng 1 ô khi rải.',
    ],
    proTips: [
      'Tính trước điểm rơi: Hãy đếm nhẩm khoảng cách các ô trống để tính xem viên sỏi cuối cùng rơi vào đâu trước khi quyết định bốc ô nào.',
      'Giữ lại ô chốt: Không nên bốc hết các ô có số sỏi lẻ khi chưa nắm chắc cơ hội ăn điểm.',
    ],
  },
  battleship: {
    id: 'battleship',
    title: 'Bắn Thuyền Hải Chiến (Hải Quân)',
    subtitle: 'Đại Chiến Hạm Đội Đại Dương',
    category: 'TRINH SÁT & TỌA ĐỘ CHIẾN LƯỢC',
    icon: 'boat',
    color: '#0284C7',
    route: '/battleship',
    history:
      'Bắn Thuyền (Battleship) là trò chơi hải chiến kinh điển mô phỏng trận địa hải quân đối kháng. Hai bên bí mật bố trí hạm đội tàu ngầm, tuần dương hạm và thiết giáp hạm, sau đó định vị tọa độ pháo kích bắn chìm toàn bộ hạm đội đối phương.',
    objective:
      'Tìm và bắn chìm toàn bộ 8 chiến hạm trong hạm đội của đối phương trước khi đối phương tiêu diệt hết hạm đội của bạn.',
    boardSetup: [
      'Bàn cờ lưới tọa độ 10x10 ô (đánh dấu từ A-J theo hàng dọc và 1-10 theo hàng ngang).',
      'Bộ luật trong ứng dụng dùng 8 tàu chiến:',
      '• 2 Tàu Thiết Giáp Hạm (Chiếm 4 ô liên tiếp)',
      '• 3 Tàu Tuần Dương Hạm (Chiếm 3 ô liên tiếp)',
      '• 2 Tàu Khu Trục Hạm (Chiếm 2 ô liên tiếp)',
      '• 1 Tàu Tuần Tra Gọn Nhẹ (Chiếm 1 ô duy nhất)',
      'Người chơi được tự do đặt tàu ngang hoặc dọc (xoay 90 độ), các tàu phải cách nhau ít nhất một ô, kể cả theo đường chéo.',
    ],
    howToPlay: [
      {
        step: '1. Bố trí đội hình bí mật',
        detail:
          'Trước khi trận đấu bắt đầu, mỗi kỳ thủ bí mật sắp đặt vị trí 8 con tàu trên hải đồ của mình. Đối phương hoàn toàn không nhìn thấy vị trí này.',
      },
      {
        step: '2. Tuyên bố tọa độ pháo kích',
        detail:
          'Đến lượt mình, bạn chọn 1 ô trên hải đồ đối phương để nã pháo.',
      },
      {
        step: '3. Cơ chế Trúng / Trượt',
        detail:
          '• BẮN TRÚNG (HIT): Ô bị bắn hiển thị ngọn lửa bốc cháy. Bạn được bắn tiếp.\n• BẮN TRƯỢT (MISS): Ô bị bắn hiển thị vệt nước màu xanh. Lượt chơi kết thúc và nhường quyền bắn cho đối thủ.',
      },
      {
        step: '4. Bắn Chìm Chiến Hạm',
        detail:
          'Khi tất cả các ô của 1 con tàu đều bị bắn trúng, tàu đó chính thức BỊ BẮN CHÌM và thông báo vang lên toàn trận địa.',
      },
    ],
    specialMoves: [
      {
        name: 'Bắn So Le Kiểu Bàn Cờ Vua',
        tag: 'QUÉT RA-ĐA',
        description:
          'Bắn theo các ô màu đen của bàn cờ vua (cách 1 ô bắn 1 ô). Vì con tàu ngắn nhất có độ dài 2 ô (ngoại trừ 1 tàu tuần tra 1 ô), không một con tàu lớn nào có thể thoát khỏi lưới quét so le này!',
      },
      {
        name: 'Định Vị Đường Thẳng Khi Đã Trúng',
        tag: 'DỨT ĐIỂM',
        description:
          'Khi đã bắn trúng 1 ô, hãy bắn vào các ô xung quanh (trên, dưới, trái, phải). Khi trúng ô thứ 2, bạn đã biết hướng đặt của tàu và chỉ cần bắn thẳng một hàng để đánh chìm tàu.',
      },
    ],
    foulsAndPenalties: [
      'Không được phép bắn lại vào ô đã từng bắn trước đó.',
      'Tàu chiến không được đặt chéo hoặc tràn ra ngoài mép bàn cờ.',
    ],
    proTips: [
      'Phân tán đội hình: Đừng dồn tất cả tàu lớn vào cùng một góc bản đồ.',
      'Sử dụng bờ mép thông minh: Đặt tàu sát mép bàn cờ thường làm đối phương ít nghi ngờ hơn vùng trung tâm.',
    ],
  },
  findnumber: {
    id: 'findnumber',
    title: 'Nhanh Mắt Tìm Số (1 - 100)',
    subtitle: 'Đua Tốc Độ & Phản Xạ Nhãn Lực',
    category: 'PHẢN XẠ & THỬ THÁCH THẦN TỐC',
    icon: 'keypad',
    color: '#7C3AED',
    route: '/findnumber',
    history:
      'Trò chơi tìm số bảng 1-100 là bài tập kinh điển rèn luyện nhãn lực, sự tập trung và tốc độ phản xạ của các phi công và vận động viên thể thao điện tử chuyên nghiệp. Mang lại những giây phút thi đấu bùng nổ, hồi hộp đến nghẹt thở.',
    objective:
      'Tìm số theo thứ tự tăng dần. Chơi đơn tính thời gian hoàn thành. Khi đối kháng, ai tìm đúng nhiều số hơn thì thắng, bằng điểm thì hòa.',
    boardSetup: [
      'Bảng gồm 50, 70 hoặc 100 số xáo trộn tùy thiết lập.',
      'Chơi đơn tính giờ hoặc đối kháng hai người.',
      'Mỗi số khi tìm đúng sẽ đổi màu nhận diện của người chơi vừa bấm.',
    ],
    howToPlay: [
      {
        step: '1. Thứ tự tìm kiếm nghiêm ngặt',
        detail:
          'Trò chơi bắt đầu bằng việc tìm số 1. Chỉ sau khi số 1 được bấm đúng, mục tiêu tiếp theo mới chuyển sang số 2, số 3 và tiếp tục đến số cuối của bảng.',
      },
      {
        step: '2. Phạt đóng băng khi bấm sai',
        detail:
          'Nếu người chơi bấm vội vào con số không đúng mục tiêu hiện tại, bạn sẽ bị PHẠT ĐÓNG BĂNG 1.5 GIÂY không được thao tác. Trong thời gian này đối thủ có thể dễ dàng vượt lên!',
      },
      {
        step: '3. Tính điểm đối kháng',
        detail:
          'Mỗi số tìm đúng được 1 điểm.',
      },
    ],
    specialMoves: [
      {
        name: 'Kỹ Thuật Nhìn Bao Quát Vùng (Zone Scanning)',
        tag: 'KỶ LỤC GIA',
        description:
          'Thay vì chỉ nhìn chằm chằm vào 1 ô, hãy mở rộng tầm mắt chia bảng thành 4 góc phần tư. Trong lúc tay bấm số hiện tại, mắt đã lia thấy trước vị trí của 2 số tiếp theo.',
      },
    ],
    foulsAndPenalties: [
      'Bấm sai sẽ bị khóa thao tác trong 1,5 giây.',
    ],
    proTips: [
      'Giữ bình tĩnh: Đừng bấm đại khi chưa chắc chắn vì thời gian phạt đóng băng 1.5s là rất dài.',
      'Ghi nhớ vị trí: Khi mắt vô tình nhìn thấy các số lớn hơn (ví dụ số 5, 8 khi đang tìm số 2), hãy ghi nhớ nhanh góc phần tư đó trong đầu.',
    ],
  },
  rps: {
    id: 'rps',
    title: 'Kéo Búa Bao (Oẳn Tù Tì Plus)',
    subtitle: 'Đập Búa - Úp Chảo & Sinh Tồn Markov',
    category: 'PHẢN XẠ & TÂM LÝ CHIẾN',
    icon: 'hand-left',
    color: '#EC4899',
    route: '/rps',
    history:
      'Trò chơi Oẳn Tù Tì là nét văn hóa truyền thống quen thuộc của mọi thế hệ Việt Nam. Phiên bản Plus kết hợp minigame phản xạ thần tốc "Đập búa - Úp chảo 0.5s" và cơ chế giải đấu Bo3/Bo5/Bo10 với chuỗi thắng sinh tồn thách thức trí tuệ nhân tạo dự đoán Markov Chain.',
    objective:
      'Giành đủ 3, 5 hoặc 10 hiệp thắng theo thiết lập hoặc duy trì chuỗi thắng dài nhất trong chế độ Sinh tồn. Trong chế độ Đập Búa: người thắng oẳn tù tì phải nhanh tay đập búa trước khi đối thủ úp chảo che chắn.',
    boardSetup: [
      'Sàn đấu đối kháng 2 bên với 3 đòn thế cơ bản: Kéo (cắt Bao), Búa (đập Kéo), Bao (bọc Búa).',
      'Thanh vũ khí phản xạ gồm Búa Thần Tốc (dành cho bên thắng) và Chảo Che Chắn (dành cho bên thua).',
      'Đồng hồ đếm ngược 0.5 giây quyết định thành bại của hiệp đấu.',
    ],
    howToPlay: [
      {
        step: '1. Ra đòn đồng thời',
        detail:
          'Hai đấu thủ cùng tung ra lựa chọn (Kéo, Búa hoặc Bao). Kéo thắng Bao, Bao thắng Búa, Búa thắng Kéo. Nếu ra cùng loại thì hiệp đấu hòa và đấu lại.',
      },
      {
        step: '2. Biến thể Đập Búa - Úp Chảo',
        detail:
          'Sau khi phân định thắng thua ở lượt ra đòn:\n• Bên THẮNG phải bấm nút ĐẬP BÚA trong vòng 0.5s để ghi điểm trọn vẹn.\n• Bên THUA phải nhanh tay bấm nút ÚP CHẢO trong 0.5s để đỡ đòn né phạt điểm!',
      },
      {
        step: '3. Biến thể Sinh tồn',
        detail:
          'Chơi với máy và cố giữ chuỗi thắng liên tiếp dài nhất.',
      },
    ],
    specialMoves: [
      {
        name: 'Đập Búa Thần Tốc Dưới 0.2s',
        tag: 'PHẢN XẠ CỰC HẠN',
        description:
          'Bấm búa ngay khoảnh khắc kết quả hiển thị khiến đối thủ hoàn toàn không kịp nâng chảo phòng ngự.',
      },
    ],
    foulsAndPenalties: [
      'Ở chế độ Kinh Điển, mỗi hiệp thắng ghi 1 điểm. Hiệp hòa không ghi điểm.',
    ],
    proTips: [
      'Nhận diện thói quen AI: Bot thường có xu hướng đổi đòn sau khi thua hiệp trước. Hãy dựa vào chuỗi lịch sử để ra đòn khắc chế.',
      'Tập trung ngón tay: Luôn đặt sẵn ngón tay ở cả vị trí Búa và Chảo để phản xạ ngay khi thấy biểu tượng kết quả.',
    ],
  },
  cotuong: {
    id: 'cotuong',
    title: 'Cờ Tướng Cổ Điển',
    subtitle: 'Sở Hà Hán Giới • 32 Quân Trí Tuệ',
    category: 'KỲ ĐẠO KINH ĐIỂN',
    icon: 'shield',
    color: '#B91C1C',
    route: '/cotuong',
    history:
      'Cờ Tướng (Tượng Kỳ) là bộ môn cờ trí tuệ lâu đời và phổ biến bậc nhất tại Việt Nam từ sân đình làng quê đến các kỳ đài chuyên nghiệp. Hai đạo quân Đỏ và Đen bày binh bố trận qua dải sông Sở Hà - Hán Giới, tái hiện nghệ thuật điều binh khiển tướng tài tình.',
    objective:
      'Chiếu bí (tấn công Tướng đối phương không còn nước hóa giải) hoặc làm đối phương hết toàn bộ nước đi hợp lệ để giành chiến thắng.',
    boardSetup: [
      'Bàn cờ gồm 10 đường ngang và 9 đường dọc giao nhau tại 90 điểm, chia làm hai bờ bởi dải Sông ở giữa.',
      'Mỗi bên có một Cửu Cung 3x3 ở đáy bàn cờ có hai đường chéo chữ X dành cho Tướng và Sĩ.',
      'Mỗi phe sở hữu 16 quân: 1 Tướng, 2 Sĩ, 2 Tượng, 2 Mã, 2 Xe, 2 Pháo và 5 Tốt.',
      'Theo quy ước, quân Đỏ (hàng dưới) đi trước, quân Đen (hàng trên) đi sau.',
    ],
    howToPlay: [
      {
        step: '1. Tướng & Sĩ (Cửu Cung)',
        detail: 'Tướng đi từng ô ngang hoặc dọc trong Cửu Cung; Sĩ đi từng ô chéo trong Cửu Cung.',
      },
      {
        step: '2. Tượng & Mã (Quân phòng thủ và cơ động)',
        detail: 'Tượng đi chéo 2 ô bên sân nhà (bị cản nếu tâm ô chéo có quân); Mã đi chữ Nhật 2-1 (bị cản chân nếu sát cạnh có quân).',
      },
      {
        step: '3. Xe & Pháo (Hỏa lực chủ lực)',
        detail: 'Xe đi thẳng ngang/dọc không giới hạn; Pháo đi giống Xe nhưng khi ăn quân phải nhảy qua đúng 1 quân làm ngòi.',
      },
      {
        step: '4. Tốt (Binh)',
        detail: 'Trước khi qua sông chỉ đi thẳng 1 bước; sau khi qua sông có thể đi thẳng hoặc sang ngang 1 bước, không được lùi.',
      },
    ],
    specialMoves: [
      {
        name: 'Pháo Lồng & Chiếu Rút',
        tag: 'TUYỆT KỸ TẤN CÔNG',
        description: 'Hai Pháo xếp thẳng hàng (Pháo lồng) hoặc dùng quân làm ngòi vừa mở đường vừa chiếu Tướng (Chiếu rút) tạo sức ép cực lớn.',
      },
      {
        name: 'Mã Ngoạ Tào',
        tag: 'SÁT CHIÊU KINH ĐIỂN',
        description: 'Đưa Mã áp sát Cửu Cung đối phương phối hợp cùng Xe - Pháo khóa chặt đường thoát của Tướng.',
      },
    ],
    foulsAndPenalties: [
      'Luật Lộ Mặt Tướng: Tuyệt đối không được đi quân làm hai Tướng đối mặt trực tiếp trên cùng cột trống.',
      'Không được đi nước tự khiến Tướng của mình bị chiếu.',
      'Hết nước đi hợp lệ (vây khốn) trong Cờ Tướng cũng bị xử thua như chiếu bí.',
    ],
    proTips: [
      'Khai cuộc Pháo đầu (đưa Pháo vào cột giữa) kết hợp nhảy Mã trong và xuất Xe sớm giúp giành tiên thủ.',
      'Luôn giữ cặp Sĩ - Tượng liên kết bảo vệ Cửu Cung trước khi dồn quân tấn công.',
    ],
  },
};

/**
 * @component RulesHandbookScreen
 * @summary Màn hình Cẩm nang Luật Chơi Dân Gian Toàn Tập
 * @returns {JSX.Element}
 */
export default function RulesHandbookScreen() {
  const { theme } = useTheme();
  const [activeGame, setActiveGame] = useState<GameType>('coganh');

  const currentDoc = RULES_DATA[activeGame];

  /**
   * @function handleSelectTab
   * @summary Chuyển đổi tab xem luật chơi
   */
  const handleSelectTab = (game: GameType) => {
    hapticSelection();
    playSfx('click');
    setActiveGame(game);
  };

  /**
   * @function handlePlayNow
   * @summary Dẫn thẳng vào trò chơi hiện tại
   */
  const handlePlayNow = () => {
    hapticMedium();
    playSfx('bell');
    router.push(currentDoc.route as any);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <Header
        gameType={activeGame}
        title="CẨM NANG LUẬT CHƠI"
        subtitle="Hướng dẫn chi tiết & Bí quyết đại kiện tướng"
        showBack={true}
        onBack={() => safeGoBack('/')}
      />

      {/* Thanh chọn 6 trò chơi ngang */}
      <View style={[styles.tabsHeader, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {(['cotuong', 'coganh', 'caro', 'oanquan', 'battleship', 'findnumber', 'rps'] as GameType[]).map((g) => {
            const doc = RULES_DATA[g];
            const isSelected = activeGame === g;

            return (
              <TouchableOpacity
                key={g}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: isSelected ? doc.color : theme.colors.surfaceAlt,
                    borderColor: isSelected ? doc.color : theme.colors.border,
                  },
                ]}
                onPress={() => handleSelectTab(g)}
                activeOpacity={0.8}
              >
                <GameArtwork gameType={g} size={26} />
                <Text
                  style={[
                    styles.tabChipText,
                    { color: isSelected ? '#FFF' : theme.colors.text },
                    isSelected && { fontWeight: 'bold' },
                  ]}
                >
                  {doc.title.split(' ')[0]} {doc.title.split(' ')[1] || ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Khối Hero giới thiệu trò chơi */}
        <View style={[styles.heroCard, { backgroundColor: theme.colors.surface, borderColor: currentDoc.color }]}>
          <View style={styles.heroTopRow}>
            <GameArtwork gameType={activeGame} size={62} style={styles.heroArtwork} />
            <View style={styles.heroMeta}>
              <View style={[styles.categoryTag, { backgroundColor: `${currentDoc.color}18` }]}>
                <Text style={[styles.categoryTagText, { color: currentDoc.color }]}>
                  {currentDoc.category}
                </Text>
              </View>
              <Text style={[styles.heroTitle, { color: theme.colors.text }]}>
                {currentDoc.title}
              </Text>
              <Text style={[styles.heroSubtitle, { color: theme.colors.textSecondary }]}>
                {currentDoc.subtitle}
              </Text>
            </View>
          </View>

          {/* Đoạn trích xuất xứ văn hóa */}
          <Text style={[styles.historyText, { color: theme.colors.textSecondary }]}>
            {currentDoc.history}
          </Text>
        </View>

        {/* 1. MỤC TIÊU THẮNG CUỘC */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.headerIconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
              <Ionicons name="trophy" size={18} color="#10B981" />
            </View>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>1. Mục Tiêu Thắng Cuộc</Text>
          </View>
          <Text style={[styles.objectiveText, { color: theme.colors.text }]}>
            {currentDoc.objective}
          </Text>
        </View>

        {/* 2. BỐ CỤC BÀN CỜ & QUÂN CỜ */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.headerIconCircle, { backgroundColor: `${currentDoc.color}15` }]}>
              <Ionicons name="grid-outline" size={18} color={currentDoc.color} />
            </View>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>2. Bố Cục Bàn Cờ & Quân Số</Text>
          </View>
          <View style={styles.bulletList}>
            {currentDoc.boardSetup.map((item, idx) => (
              <View key={`setup_${idx}`} style={styles.bulletRow}>
                <Ionicons name="checkmark-circle" size={16} color={currentDoc.color} style={{ marginTop: 2 }} />
                <Text style={[styles.bulletContent, { color: theme.colors.text }]}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 3. QUY TẮC CHƠI TỪNG BƯỚC */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.headerIconCircle, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]}>
              <Ionicons name="footsteps-outline" size={18} color="#3B82F6" />
            </View>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>3. Quy Tắc Di Chuyển & Cơ Chế</Text>
          </View>
          <View style={styles.stepList}>
            {currentDoc.howToPlay.map((st, idx) => (
              <View key={`step_${idx}`} style={[styles.stepItem, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.stepHeader, { color: currentDoc.color }]}>{st.step}</Text>
                <Text style={[styles.stepDetail, { color: theme.colors.text }]}>{st.detail}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 4. TUYỆT KỸ & THẾ CỜ ĐẶC BIỆT */}
        {currentDoc.specialMoves.length > 0 && (
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.cardHeader}>
              <View style={[styles.headerIconCircle, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
                <Ionicons name="flash-outline" size={18} color="#D97706" />
              </View>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>4. Tuyệt Kỹ & Đòn Đặc Biệt</Text>
            </View>
            <View style={styles.specialMovesList}>
              {currentDoc.specialMoves.map((sm, idx) => (
                <View
                  key={`move_${idx}`}
                  style={[
                    styles.specialMoveCard,
                    { backgroundColor: theme.colors.surfaceAlt, borderColor: theme.colors.border },
                  ]}
                >
                  <View style={styles.specialMoveHeader}>
                    <Text style={[styles.specialMoveName, { color: theme.colors.text }]}>{sm.name}</Text>
                    <View style={[styles.badge, { backgroundColor: currentDoc.color }]}>
                      <Text style={styles.badgeText}>{sm.tag}</Text>
                    </View>
                  </View>
                  <Text style={[styles.specialMoveDesc, { color: theme.colors.textSecondary }]}>
                    {sm.description}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 5. ĐIỀU CẤM KỴ & LỖI PHẠT */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.headerIconCircle, { backgroundColor: 'rgba(239, 68, 68, 0.12)' }]}>
              <Ionicons name="alert-circle-outline" size={18} color="#EF4444" />
            </View>
            <Text style={[styles.cardTitle, { color: '#EF4444' }]}>5. Điều Cấm Kỵ & Lỗi Phạt</Text>
          </View>
          <View style={styles.bulletList}>
            {currentDoc.foulsAndPenalties.map((item, idx) => (
              <View key={`foul_${idx}`} style={styles.bulletRow}>
                <Ionicons name="close-circle" size={16} color="#EF4444" style={{ marginTop: 2 }} />
                <Text style={[styles.bulletContent, { color: theme.colors.text }]}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 6. MẸO CHIẾN THUẬT TỪ CAO THỦ */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.headerIconCircle, { backgroundColor: 'rgba(139, 92, 246, 0.12)' }]}>
              <Ionicons name="bulb-outline" size={18} color="#8B5CF6" />
            </View>
            <Text style={[styles.cardTitle, { color: '#8B5CF6' }]}>6. Bí Quyết Cao Thủ</Text>
          </View>
          <View style={styles.bulletList}>
            {currentDoc.proTips.map((item, idx) => (
              <View key={`tip_${idx}`} style={styles.bulletRow}>
                <Ionicons name="star" size={15} color="#F59E0B" style={{ marginTop: 2 }} />
                <Text style={[styles.bulletContent, { color: theme.colors.text }]}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Nút vào chơi ngay */}
        <TouchableOpacity
          style={[styles.playNowBtn, { backgroundColor: currentDoc.color }]}
          onPress={handlePlayNow}
          activeOpacity={0.88}
        >
          <Ionicons name="game-controller" size={20} color="#FFF" />
          <Text style={styles.playNowBtnText}>VÀO CHƠI NGAY: {currentDoc.title.toUpperCase()}</Text>
          <Ionicons name="arrow-forward" size={18} color="#FFF" />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  tabsHeader: {
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  tabsScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabChipText: {
    fontSize: 12,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  heroCard: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 1.5,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  heroArtwork: {
    borderRadius: 16,
  },
  heroMeta: {
    flex: 1,
  },
  categoryTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  categoryTagText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  heroSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  historyText: {
    fontSize: 12,
    lineHeight: 18,
    fontStyle: 'italic',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0,0,0,0.08)',
    paddingTop: 10,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  headerIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  objectiveText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },
  bulletList: {
    gap: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletContent: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  stepList: {
    gap: 12,
  },
  stepItem: {
    borderBottomWidth: 0.5,
    paddingBottom: 10,
  },
  stepHeader: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  stepDetail: {
    fontSize: 12,
    lineHeight: 18,
  },
  specialMovesList: {
    gap: 10,
  },
  specialMoveCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  specialMoveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  specialMoveName: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: 'bold',
  },
  specialMoveDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  playNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    elevation: 3,
    marginTop: 6,
  },
  playNowBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});






