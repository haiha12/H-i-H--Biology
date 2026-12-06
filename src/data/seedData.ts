import type {
  AppDataState,
  BusySlot,
  Exam,
  QuoteItem,
  StudyDay,
  TodoItem,
} from '../types/study';
import { addDaysToDateKey, toLocalDateKey } from '../utils/roadmapUtils';

export const DEFAULT_QUOTES: QuoteItem[] = [
  {
    id: 'q1',
    text: 'Mỗi giờ tập trung hôm nay là một bước vững chắc hướng về giảng đường Sư phạm Sinh học.',
    author: 'Lời nhắn 30 ngày nước rút',
  },
  {
    id: 'q2',
    text: 'Sinh học không chỉ là học thuộc — hãy đọc bản chất thí nghiệm, hiểu cơ chế và kiểm tra lại từng giả thuyết.',
    author: 'Phương pháp ôn HSG Sinh 12',
  },
  {
    id: 'q3',
    text: 'Đừng sợ câu hỏi dài có bảng số liệu; dữ kiện càng nhiều, manh mối suy luận càng rõ ràng.',
    author: 'Kinh nghiệm phòng thi Phú Thọ',
  },
  {
    id: 'q4',
    text: 'Một lỗi sai được ghi vào sổ tay hôm nay là một điểm số được giữ lại trong phòng thi ngày mai.',
    author: 'Nguyên tắc Sổ tay lỗi sai',
  },
  {
    id: 'q5',
    text: 'Bền bỉ 50 phút mỗi phiên Pomodoro, bạn sẽ ngạc nhiên vì khối lượng chuyên đề mình làm chủ sau 4 tuần.',
    author: 'Kỷ luật nhẹ nhàng',
  },
];

export const DEFAULT_BUSY_SLOTS: BusySlot[] = [
  { id: 'busy_tue_eve', weekday: 2, period: 'evening', label: 'Học thêm tối Thứ 3' },
  { id: 'busy_thu_aft', weekday: 4, period: 'afternoon', label: 'Chiều Thứ 5' },
  { id: 'busy_sat_aft', weekday: 6, period: 'afternoon', label: 'Chiều Thứ 7' },
  { id: 'busy_sun_all', weekday: 0, period: 'all_day', label: 'Chủ nhật nghỉ ngơi / tổng hợp nhẹ' },
];

export const WEEK_META: Record<1 | 2 | 3 | 4, { title: string; subtitle: string; daysRange: string }> = {
  1: {
    title: 'Tuần 1 · Cơ chế di truyền & Biến dị',
    subtitle: 'DNA, phiên mã, dịch mã, điều hòa Operon Lac, đột biến gen & NST',
    daysRange: 'Ngày 1 – Ngày 7',
  },
  2: {
    title: 'Tuần 2 · Quy luật di truyền, Quần thể & Phả hệ',
    subtitle: 'Menđen, tương tác gen, liên kết – hoán vị, di truyền quần thể & phả hệ người',
    daysRange: 'Ngày 8 – Ngày 14',
  },
  3: {
    title: 'Tuần 3 · Tiến hóa, Sinh thái & Sinh lý 11',
    subtitle: 'Nhân tố tiến hóa, hệ sinh thái, quang hợp – hô hấp, tuần hoàn & cảm ứng',
    daysRange: 'Ngày 15 – Ngày 22',
  },
  4: {
    title: 'Tuần 4 · Luyện đề tổng hợp & Rà soát lỗi sai',
    subtitle: 'Thực chiến đề chuẩn cấu trúc Phú Thọ (Phần I, II, III) & vá lỗ hổng',
    daysRange: 'Ngày 23 – Ngày 30',
  },
};

const ROADMAP_SEED: Array<{
  dayNumber: number;
  week: 1 | 2 | 3 | 4;
  title: string;
  topics: string[];
  notes: string;
  targetMinutes: number;
}> = [
  // Week 1
  {
    dayNumber: 1,
    week: 1,
    title: 'Cấu trúc vật chất di truyền & Nhân đôi DNA',
    topics: ['Cấu trúc DNA/RNA', 'Enzim tháo xoắn & tổng hợp', 'Bài tập mạch đơn – mạch kép'],
    notes: 'Chú ý chiều 5’→3’, đoạn Okazaki và nguyên tắc bổ sung trong phân tích thí nghiệm Meselson–Stahl.',
    targetMinutes: 150,
  },
  {
    dayNumber: 2,
    week: 1,
    title: 'Phiên mã, Mã di truyền & Dịch mã',
    topics: ['Các loại RNA', 'Polyribosome', 'Tính số axit amin & liên kết peptit'],
    notes: 'Ôn kỹ sự khác biệt phiên mã ở sinh vật nhân sơ và nhân thực (cắt intron, nối exon).',
    targetMinutes: 150,
  },
  {
    dayNumber: 3,
    week: 1,
    title: 'Điều hòa biểu hiện gen (Mô hình Operon Lac)',
    topics: ['Vùng P, O, gen R', 'Đột biến các vùng điều hòa', 'Biểu đồ nồng độ enzyme'],
    notes: 'Luyện câu Đúng/Sai dạng bảng kết quả biểu hiện β-galactosidase khi có/không có lactose.',
    targetMinutes: 150,
  },
  {
    dayNumber: 4,
    week: 1,
    title: 'Đột biến gen & Cơ chế phát sinh',
    topics: ['5-BU', 'Mất/thêm/thay thế cặp Nu', 'Hậu quả lên chuỗi pôlipeptit'],
    notes: 'Ghi nhớ tác nhân gây đột biến và bài toán tính số gen con mang đột biến qua k lần nhân đôi.',
    targetMinutes: 150,
  },
  {
    dayNumber: 5,
    week: 1,
    title: 'Nhiễm sắc thể & Đột biến cấu trúc NST',
    topics: ['Mất đoạn, lặp đoạn, đảo đoạn, chuyển đoạn', 'Ý nghĩa tiến hóa & chọn giống'],
    notes: 'Phân biệt chuyển đoạn tương hỗ và không tương hỗ trong giảm phân.',
    targetMinutes: 150,
  },
  {
    dayNumber: 6,
    week: 1,
    title: 'Đột biến số lượng NST (Lệch bội & Đa bội)',
    topics: ['Thể ba, thể một', 'Tự đa bội & dị đa bội', 'Giao tử 2n và phép lai đa bội'],
    notes: 'Luyện nhanh phương pháp hình vuông/tam giác tính tỉ lệ giao tử ở thể tứ bội 4n.',
    targetMinutes: 150,
  },
  {
    dayNumber: 7,
    week: 1,
    title: 'Tổng kết Tuần 1 & Kiểm tra chuyên đề Phân tử – Tế bào',
    topics: ['Hệ thống sơ đồ tư duy Tuần 1', 'Giải 10 câu Đúng/Sai chuyên đề 1'],
    notes: 'Tập trung rà soát các lỗi nhầm chiều 3’–5’ và bảng đột biến Operon.',
    targetMinutes: 120,
  },

  // Week 2
  {
    dayNumber: 8,
    week: 2,
    title: 'Quy luật Menđen & Di truyền ngoài nhân',
    topics: ['Phân li, phân li độc lập', 'Gen trong ti thể, lục lạp'],
    notes: 'Nhận diện di truyền dòng mẹ qua phép lai thuận nghịch.',
    targetMinutes: 150,
  },
  {
    dayNumber: 9,
    week: 2,
    title: 'Tương tác gen & Tác động đa hiệu',
    topics: ['Tương tác bổ sung 9:7, 9:6:1, 9:3:3:1', 'Át chế 12:3:1, 13:3', 'Tương tác cộng gộp'],
    notes: 'Luyện kỹ dạng tách tích xác suất và nhận diện tỉ lệ biến dạng.',
    targetMinutes: 150,
  },
  {
    dayNumber: 10,
    week: 2,
    title: 'Liên kết gen, Hoán vị gen & Di truyền liên kết giới tính',
    topics: ['Tính tần số hoán vị f', 'Gen trên X, Y, vùng tương đồng', 'Biện luận quy luật chi phối'],
    notes: 'Ưu tiên phương pháp xét tỉ lệ kiểu hình đồng hợp lặn aabb và phân biệt giới XY/ZW.',
    targetMinutes: 150,
  },
  {
    dayNumber: 11,
    week: 2,
    title: 'Bài tập tổng hợp 2–3 cặp tính trạng phức hợp',
    topics: ['Kết hợp tương tác + hoán vị', 'Xác định kiểu gen P từ F1'],
    notes: 'Rèn tốc độ giải bài tập Phần III trả lời ngắn chính xác đến 2 chữ số thập phân.',
    targetMinutes: 150,
  },
  {
    dayNumber: 12,
    week: 2,
    title: 'Di truyền học quần thể (Tự thụ & Ngẫu phối)',
    topics: ['Cân bằng Hardy–Weinberg', 'Quần thể tự thụ phấn', 'Gen trên NST giới tính trong quần thể'],
    notes: 'Chú ý trường hợp tần số alen ban đầu khác nhau ở hai giới khi ngẫu phối.',
    targetMinutes: 150,
  },
  {
    dayNumber: 13,
    week: 2,
    title: 'Di truyền học người & Phân tích phả hệ',
    topics: ['Xác định gen trội/lặn, thường/X', 'Tính xác suất sinh con mang bệnh'],
    notes: 'Áp dụng xác suất có điều kiện với người bình thường có kiểu gen dị hợp.',
    targetMinutes: 160,
  },
  {
    dayNumber: 14,
    week: 2,
    title: 'Công nghệ gen & Tổng ôn Tuần 2',
    topics: ['DNA tái tổ hợp, PCR, điện di', 'Tổng kết chuyên đề Quy luật & Phả hệ'],
    notes: 'Ôn các câu hỏi thực tiễn về ứng dụng PCR và xét nghiệm huyết thống.',
    targetMinutes: 120,
  },

  // Week 3
  {
    dayNumber: 15,
    week: 3,
    title: 'Bằng chứng tiến hóa & Học thuyết Darwin – Hiện đại',
    topics: ['Cơ quan tương đồng/tương tự', 'Chọn lọc tự nhiên', 'Tiến hóa nhỏ'],
    notes: 'Phân biệt rõ vai trò của đột biến, di-nhập gen, CLTN, yếu tố ngẫu nhiên, giao phối không ngẫu nhiên.',
    targetMinutes: 140,
  },
  {
    dayNumber: 16,
    week: 3,
    title: 'Quá trình hình thành loài mới & Tiến hóa lớn',
    topics: ['Cách li địa lí, sinh thái, tập tính', 'Lai xa & đa bội hóa'],
    notes: 'Đọc kỹ các ví dụ thí nghiệm về cách li sinh sản trước hợp tử và sau hợp tử.',
    targetMinutes: 140,
  },
  {
    dayNumber: 17,
    week: 3,
    title: 'Sinh thái học cá thể & Quần thể sinh vật',
    topics: ['Giới hạn sinh thái', 'Mật độ, phân bố, tháp tuổi', 'Tăng trưởng theo tiềm năng & thực tế'],
    notes: 'Luyện đọc biểu đồ đường cong sinh trưởng chữ J và chữ S.',
    targetMinutes: 140,
  },
  {
    dayNumber: 18,
    week: 3,
    title: 'Quần xã sinh vật & Hệ sinh thái',
    topics: ['Mối quan hệ hỗ trợ – đối kháng', 'Diễn thế sinh thái', 'Hiệu suất sinh thái & tháp năng lượng'],
    notes: 'Nhớ công thức tính hiệu suất sinh thái giữa các bậc dinh dưỡng liên tiếp.',
    targetMinutes: 150,
  },
  {
    dayNumber: 19,
    week: 3,
    title: 'Sinh lý thực vật (Trao đổi nước, Quang hợp & Hô hấp)',
    topics: ['Con đường gian bào & tế bào chất', 'Thực vật C3, C4, CAM', 'Điểm bù ánh sáng & CO2'],
    notes: 'Trọng tâm cao trong đề HSG Phú Thọ! Xem kỹ bảng số liệu thí nghiệm cường độ quang hợp.',
    targetMinutes: 160,
  },
  {
    dayNumber: 20,
    week: 3,
    title: 'Sinh lý động vật (Tiêu hóa, Hô hấp & Tuần hoàn)',
    topics: ['Đường cong phân li HbO2 (hiệu ứng Bohr)', 'Chu kì tim, huyết áp, vận tốc máu', 'Thận & cân bằng nội môi'],
    notes: 'Phân tích sự thay đổi nhịp tim, huyết áp khi mất máu hoặc thay đổi pH máu.',
    targetMinutes: 160,
  },
  {
    dayNumber: 21,
    week: 3,
    title: 'Cảm ứng, Hoocmôn & Tập tính (Sinh 11)',
    topics: ['Auxin, Gibberellin, Etilen', 'Điện thế nghỉ – hoạt động – xinap', 'Điều hòa đường huyết'],
    notes: 'Giải bài tập thí nghiệm cắt đỉnh bao lá mầm và hướng sáng.',
    targetMinutes: 140,
  },
  {
    dayNumber: 22,
    week: 3,
    title: 'Tổng ôn Tuần 3 · Sinh lý 11 + Tiến hóa – Sinh thái',
    topics: ['Ôn bảng so sánh C3/C4/CAM', 'Vá lỗi sai phần Sinh thái & Sinh lý'],
    notes: 'Nghỉ ngơi hợp lý trước khi bước vào tuần luyện đề nước rút.',
    targetMinutes: 110,
  },

  // Week 4
  {
    dayNumber: 23,
    week: 4,
    title: 'Giải đề thi thử số 1 (Full 150 phút)',
    topics: ['Thi thử nghiêm túc 3 phần', 'Chấm điểm & ghi sổ tay lỗi sai'],
    notes: 'Canh đúng thời gian 150 phút: Phần I (35p), Phần II (60p), Phần III (55p).',
    targetMinutes: 180,
  },
  {
    dayNumber: 24,
    week: 4,
    title: 'Phân tích sâu lỗi sai Đề số 1 & Củng cố lỗ hổng',
    topics: ['Ôn lại các câu sai trong Sổ tay', 'Làm lại câu Đúng/Sai đạt dưới 3/4 ý'],
    notes: 'Viết nguyên nhân sai: do đọc nhầm từ khóa hay do hổng kiến thức.',
    targetMinutes: 130,
  },
  {
    dayNumber: 25,
    week: 4,
    title: 'Giải đề HSG cấp tỉnh Phú Thọ các năm gần đây',
    topics: ['Tải file đề Word/PDF lên hệ thống', 'Luyện kỹ câu phân hóa thí nghiệm'],
    notes: 'Chú ý cách diễn đạt ngắn gọn, đúng thuật ngữ GDPT 2018 ở Phần III.',
    targetMinutes: 180,
  },
  {
    dayNumber: 26,
    week: 4,
    title: 'Chuyên đề Thực hành & Phân tích số liệu thí nghiệm',
    topics: ['Enzyme, quang hợp, hô hấp, PCR', 'Kỹ năng đọc bảng & đồ thị'],
    notes: 'Ôn các biến độc lập, biến phụ thuộc và mẫu đối chứng trong thí nghiệm Sinh học.',
    targetMinutes: 140,
  },
  {
    dayNumber: 27,
    week: 4,
    title: 'Giải đề tổng hợp tốc độ cao',
    topics: ['Rèn phản xạ Phần I dưới 25 phút', 'Kiểm tra độ chính xác Phần II'],
    notes: 'Không để mất điểm đáng tiếc ở 1 ý nhỏ trong câu Đúng/Sai.',
    targetMinutes: 170,
  },
  {
    dayNumber: 28,
    week: 4,
    title: 'Tổng duyệt toàn bộ Sổ tay lỗi sai',
    topics: ['Làm lại 100% câu hỏi từng sai', 'Đánh dấu hoàn thành các lỗi đã khắc phục'],
    notes: 'Tập trung vào những bẫy từ ngữ: "luôn luôn", "chỉ", "tất cả", "không bao giờ".',
    targetMinutes: 130,
  },
  {
    dayNumber: 29,
    week: 4,
    title: 'Ôn nhẹ công thức cốt lõi & Chuẩn bị tâm lý',
    topics: ['Công thức xác suất, quần thể, phiên mã – dịch mã', 'Sắp xếp đồ dùng thi'],
    notes: 'Tuyệt đối không cày đề khuya, giữ đầu óc tỉnh táo.',
    targetMinutes: 80,
  },
  {
    dayNumber: 30,
    week: 4,
    title: 'Ngày cuối nước rút · Thư giãn & Tự tin bước vào phòng thi',
    topics: ['Đọc lại mục tiêu cá nhân', 'Ngủ đủ giấc trước 22h'],
    notes: 'Bạn đã chuẩn bị rất kỹ cho mục tiêu Sư phạm Sinh học. Bình tĩnh đọc kỹ từng ý câu hỏi!',
    targetMinutes: 45,
  },
];

export const SAMPLE_EXAM: Exam = {
  id: 'exam_phutho_sample_2018',
  title: 'Đề tham khảo HSG Sinh học 12 Phú Thọ (Cấu trúc GDPT 2018)',
  sourceName: 'Đề mẫu tích hợp sẵn',
  yearOrTag: 'Phú Thọ · GDPT 2018',
  durationMinutes: 150,
  createdAt: '2026-12-01T08:00:00.000Z',
  isSample: true,
  part1: [
    {
      id: 'sample_p1_1',
      part: 'part1',
      number: 1,
      topic: 'Cơ chế di truyền & Biến dị',
      prompt:
        'Trong thí nghiệm của Meselson và Stahl (1958) chứng minh cơ chế nhân đôi DNA theo nguyên tắc bán bảo toàn, vi khuẩn E. coli được nuôi nhiều thế hệ trong môi trường chứa N15 nặng rồi chuyển sang môi trường chỉ chứa N14 nhẹ. Sau 2 thế hệ trong môi trường N14, tỉ lệ phân tử DNA chỉ chứa hoàn toàn N14 (băng nhẹ) là bao nhiêu?',
      options: {
        A: '25%',
        B: '50%',
        C: '75%',
        D: '100%',
      },
      correctAnswer: 'B',
      explanation:
        'Sau thế hệ 1: 100% DNA lai (N15–N14). Sau thế hệ 2: 2 phân tử DNA lai (N15–N14) và 2 phân tử DNA hoàn toàn nhẹ (N14–N14), chiếm tỉ lệ 50%.',
    },
    {
      id: 'sample_p1_2',
      part: 'part1',
      number: 2,
      topic: 'Cơ chế di truyền & Biến dị',
      prompt:
        'Ở vi khuẩn E. coli, khi xét Operon Lac, một đột biến xảy ra làm mất khả năng liên kết của prôtêin ức chế với vùng vận hành (O). Hệ quả nào sau đây xảy ra khi môi trường không có lactôzơ?',
      options: {
        A: 'Các gen cấu trúc lacZ, lacY, lacA không được phiên mã.',
        B: 'Các gen cấu trúc lacZ, lacY, lacA phiên mã liên tục ngay cả khi không có lactôzơ.',
        C: 'Gen điều hòa lacI ngừng phiên mã hoàn toàn.',
        D: 'Enzim ARN pôlimeraza không thể bám vào vùng khởi động (P).',
      },
      correctAnswer: 'B',
      explanation:
        'Khi prôtêin ức chế không bám được vào vùng O, ARN pôlimeraza luôn trượt qua được vùng O để phiên mã nhóm gen cấu trúc Z, Y, A.',
    },
    {
      id: 'sample_p1_3',
      part: 'part1',
      number: 3,
      topic: 'Cơ chế di truyền & Biến dị',
      prompt:
        'Dạng đột biến cấu trúc nhiễm sắc thể nào sau đây làm tăng cường hoặc giảm bớt mức độ biểu hiện của tính trạng mà không làm thay đổi số lượng gen trên một nhiễm sắc thể?',
      options: {
        A: 'Mất đoạn giữa nhiễm sắc thể',
        B: 'Lặp đoạn nhiễm sắc thể',
        C: 'Đảo đoạn nhiễm sắc thể',
        D: 'Chuyển đoạn không tương hỗ',
      },
      correctAnswer: 'C',
      explanation:
        'Đảo đoạn NST chỉ thay đổi trình tự sắp xếp gen (làm thay đổi vị trí gen gần hoặc xa vùng dị nhiễm sắc), không làm mất hay thêm vật chất di truyền trên NST đó.',
    },
    {
      id: 'sample_p1_4',
      part: 'part1',
      number: 4,
      topic: 'Quy luật di truyền',
      prompt:
        'Ở một loài thực vật, chiều cao cây do 3 cặp gen (Aa, Bb, Dd) phân li độc lập tương tác theo kiểu cộng gộp. Mỗi alen trội làm cây cao thêm 5 cm. Cây đồng hợp lặn (aabbdd) cao 100 cm. Cho cây có kiểu gen AaBbDd tự thụ phấn. Theo lí thuyết, ở đời con F1, loại cây có chiều cao 115 cm chiếm tỉ lệ bao nhiêu?',
      options: {
        A: '15/64',
        B: '20/64',
        C: '6/64',
        D: '12/64',
      },
      correctAnswer: 'B',
      explanation:
        'Cây cao 115 cm có số alen trội = (115 - 100) / 5 = 3 alen trội. Xác suất chọn 3 alen trội từ 6 vị trí trong phép lai AaBbDd × AaBbDd là C(6,3) / 2^6 = 20/64.',
    },
    {
      id: 'sample_p1_5',
      part: 'part1',
      number: 5,
      topic: 'Di truyền quần thể & Phả hệ',
      prompt:
        'Trong một quần thể thực vật tự thụ phấn bắt buộc, thế hệ xuất phát (P) có thành phần kiểu gen: 0,4 AA : 0,4 Aa : 0,2 aa. Theo lí thuyết, ở thế hệ F2, tỉ lệ kiểu gen dị hợp Aa là bao nhiêu?',
      options: {
        A: '0,20',
        B: '0,10',
        C: '0,05',
        D: '0,40',
      },
      correctAnswer: 'B',
      explanation:
        'Sau n thế hệ tự thụ phấn, tỉ lệ dị hợp Aa = 0,4 × (1/2)^2 = 0,10.',
    },
    {
      id: 'sample_p1_6',
      part: 'part1',
      number: 6,
      topic: 'Tiến hóa',
      prompt:
        'Theo thuyết tiến hóa tổng hợp hiện đại, nhân tố tiến hóa nào sau đây có thể làm thay đổi tần số alen của quần thể một cách nhanh chóng và vô hướng, đặc biệt rõ rệt ở những quần thể có kích thước nhỏ?',
      options: {
        A: 'Chọn lọc tự nhiên',
        B: 'Phiêu bạt di truyền (các yếu tố ngẫu nhiên)',
        C: 'Giao phối không ngẫu nhiên',
        D: 'Đột biến gen',
      },
      correctAnswer: 'B',
      explanation:
        'Phiêu bạt di truyền làm biến đổi tần số alen không theo hướng xác định, có thể loại bỏ hoàn toàn một alen có lợi ở quần thể kích thước nhỏ.',
    },
    {
      id: 'sample_p1_7',
      part: 'part1',
      number: 7,
      topic: 'Sinh thái học',
      prompt:
        'Trong một hệ sinh thái đồng cỏ, tổng sản lượng năng lượng ở sinh vật sản xuất là 1,5 × 10^6 kcal. Năng lượng tích lũy ở sinh vật tiêu thụ bậc 1 là 1,5 × 10^5 kcal và ở sinh vật tiêu thụ bậc 2 là 1,8 × 10^4 kcal. Hiệu suất sinh thái giữa sinh vật tiêu thụ bậc 2 so với sinh vật tiêu thụ bậc 1 là:',
      options: {
        A: '10%',
        B: '12%',
        C: '1,2%',
        D: '8,3%',
      },
      correctAnswer: 'B',
      explanation:
        'Hiệu suất sinh thái = (1,8 × 10^4) / (1,5 × 10^5) × 100% = 12%.',
    },
    {
      id: 'sample_p1_8',
      part: 'part1',
      number: 8,
      topic: 'Sinh lý thực vật & động vật (Sinh 11)',
      prompt:
        'Khi một người bị mất nhiều máu dẫn đến giảm thể tích máu và giảm huyết áp, cơ thể sẽ kích hoạt cơ chế điều hòa nào sau đây để nâng huyết áp trở lại bình thường?',
      options: {
        A: 'Giãn mạch ngoại vi và giảm nhịp tim.',
        B: 'Tăng hoạt động hệ phó giao cảm để giảm lực co tim.',
        C: 'Kích thích hệ giao cảm làm tăng nhịp tim, co mạch và tăng tiết ADH/aldosteron.',
        D: 'Ức chế giải phóng renin ở bộ máy cận cầu thận.',
      },
      correctAnswer: 'C',
      explanation:
        'Áp thụ quan ở xoang động mạch cảnh và cung động mạch chủ giảm hưng phấn → trung khu vận mạch kích hoạt giao cảm (co mạch, tăng nhịp tim) và hệ RAA + ADH giữ nước, Na+.',
    },
  ],
  part2: [
    {
      id: 'sample_p2_1',
      part: 'part2',
      number: 1,
      topic: 'Sinh lý thực vật & động vật (Sinh 11)',
      passage:
        'Một nhóm học sinh nghiên cứu ảnh hưởng của cường độ ánh sáng đến cường độ quang hợp thực (mg CO2 / dm² / giờ) ở hai loài thực vật: loài X (cây ưa sáng thuộc nhóm C4) và loài Y (cây ưa bóng thuộc nhóm C3) trong điều kiện nhiệt độ 30°C và nồng độ CO2 khí quyển bình thường (0,04%). Kết quả đo được ghi lại trong bảng bên dưới.',
      tableData: {
        headers: ['Ánh sáng (µmol/m²/s)', '0 (Tối)', '50', '200', '600', '1200', '1800'],
        rows: [
          ['Loài X (C4 - Ưa sáng)', '-2,5', '+1,0', '+12,0', '+28,5', '+38,0', '+40,5'],
          ['Loài Y (C3 - Ưa bóng)', '-0,8', '+2,2', '+8,5', '+11,0', '+10,8', '+9,5'],
        ],
      },
      prompt:
        'Dựa vào số liệu thí nghiệm trên, hãy cho biết mỗi nhận định sau đây là Đúng hay Sai:',
      statements: [
        {
          key: 'a',
          text: 'Ở cường độ ánh sáng 0 µmol/m²/s, giá trị âm phản ánh cường độ hô hấp tối của loài X cao hơn loài Y.',
          isTrue: true,
        },
        {
          key: 'b',
          text: 'Điểm bù ánh sáng của loài X thấp hơn điểm bù ánh sáng của loài Y.',
          isTrue: false,
        },
        {
          key: 'c',
          text: 'Tại cường độ ánh sáng 1200 µmol/m²/s trở lên, loài Y có dấu hiệu bị ức chế quang hợp do ánh sáng quá mạnh.',
          isTrue: true,
        },
        {
          key: 'd',
          text: 'Loài X chưa đạt điểm bão hòa ánh sáng rõ rệt ở mức 1200 µmol/m²/s vì ở 1800 µmol/m²/s cường độ quang hợp vẫn tiếp tục tăng.',
          isTrue: true,
        },
      ],
      explanation:
        'a) Đúng: khi tối (I=0), quang hợp = 0 nên lượng CO2 thải ra (-2,5 vs -0,8) chính là cường độ hô hấp tối.\nb) Sai: ở mức ánh sáng 50, loài Y đã đạt +2,2 (vượt xa điểm bù ánh sáng), còn loài X mới đạt +1,0 (gần điểm bù hơn vì hô hấp tối lớn hơn).\nc) Đúng: loài Y đạt cực đại quanh 600 (+11,0) và giảm dần ở 1200–1800 (+9,5) do quang ức chế.\nd) Đúng: từ 1200 đến 1800 loài X vẫn tăng từ +38,0 lên +40,5.',
    },
    {
      id: 'sample_p2_2',
      part: 'part2',
      number: 2,
      topic: 'Quy luật di truyền',
      passage:
        'Ở một loài côn trùng, xét hai cặp gen (A, a và B, b) cùng nằm trên một cặp nhiễm sắc thể thường quy định màu mắt và kích thước cánh. Cho cá thể cái (XX) mắt đỏ, cánh dài thuần chủng lai với cá thể đực (XY) mắt trắng, cánh ngắn thu được F1 đồng loạt mắt đỏ, cánh dài. Cho con cái F1 lai phân tích thu được đời con Fa gồm: 40% mắt đỏ, cánh dài : 40% mắt trắng, cánh ngắn : 10% mắt đỏ, cánh ngắn : 10% mắt trắng, cánh dài.',
      prompt: 'Xét các kết luận sau về phép lai ở loài côn trùng trên:',
      statements: [
        {
          key: 'a',
          text: 'Tính trạng mắt đỏ và cánh dài là các tính trạng trội hoàn toàn so với mắt trắng và cánh ngắn.',
          isTrue: true,
        },
        {
          key: 'b',
          text: 'Tần số hoán vị gen giữa hai gen A và B ở con cái F1 là 20%.',
          isTrue: true,
        },
        {
          key: 'c',
          text: 'Kiểu gen của con cái F1 là Ab/aB.',
          isTrue: false,
        },
        {
          key: 'd',
          text: 'Nếu cho hai cá thể F1 có tần số hoán vị gen như nhau ở cả hai giới giao phối với nhau, tỉ lệ kiểu hình mang hai tính trạng lặn (mắt trắng, cánh ngắn) ở F2 là 16%.',
          isTrue: true,
        },
      ],
      explanation:
        'a) Đúng: P thuần chủng tương phản, F1 đồng loạt đỏ – dài.\nb) Đúng: ở phép lai phân tích, giao tử hoán vị chiếm 10% + 10% = 20%.\nc) Sai: hai kiểu hình liên kết là đỏ-dài (40%) và trắng-ngắn (40%) → F1 dị hợp đều AB/ab.\nd) Đúng: giao tử ab ở mỗi bên = 0,4 → tỉ lệ đồng hợp lặn ab/ab = 0,4 × 0,4 = 0,16 (16%).',
    },
    {
      id: 'sample_p2_3',
      part: 'part2',
      number: 3,
      topic: 'Công nghệ gen & Thực hành thí nghiệm',
      passage:
        'Để xác định quan hệ huyết thống và sàng lọc một gen bệnh lặn (gây bệnh X) ở một gia đình, phòng thí nghiệm tiến hành khuếch đại vùng DNA chứa gen bằng kỹ thuật PCR, sau đó cắt sản phẩm PCR bằng enzim giới hạn EcoRI và điện di trên gel agarose. Biết alen bình thường A có 1 vị trí cắt của EcoRI tạo ra 2 băng kích thước 300 bp và 200 bp; alen đột biến a bị mất vị trí cắt này nên chỉ tạo ra 1 băng duy nhất kích thước 500 bp. Kết quả điện di của Bố, Mẹ, Con 1 và Con 2 thu được như bảng dưới đây.',
      tableData: {
        headers: ['Kích thước băng DNA', 'Bố', 'Mẹ', 'Con 1', 'Con 2'],
        rows: [
          ['500 bp', 'Có', 'Có', 'Không', 'Có'],
          ['300 bp', 'Có', 'Có', 'Có', 'Không'],
          ['200 bp', 'Có', 'Có', 'Có', 'Không'],
        ],
      },
      prompt: 'Hãy đánh giá tính Đúng/Sai của các nhận định sau:',
      statements: [
        {
          key: 'a',
          text: 'Cả Bố và Mẹ đều mang kiểu gen dị hợp tử Aa và không biểu hiện bệnh X.',
          isTrue: true,
        },
        {
          key: 'b',
          text: 'Con 1 mang kiểu gen đồng hợp trội AA, không mang alen gây bệnh.',
          isTrue: true,
        },
        {
          key: 'c',
          text: 'Con 2 có kiểu gen Aa và là người lành mang gen bệnh.',
          isTrue: false,
        },
        {
          key: 'd',
          text: 'Nếu Con 1 kết hôn với một người có kết quả điện di giống Bố, xác suất sinh con đầu lòng mắc bệnh X là 25%.',
          isTrue: false,
        },
      ],
      explanation:
        'a) Đúng: Bố và Mẹ đều có cả băng 500 bp (alen a) và cặp băng 300+200 bp (alen A) → kiểu gen Aa.\nb) Đúng: Con 1 chỉ có băng 300 bp và 200 bp → chỉ có alen A (AA).\nc) Sai: Con 2 chỉ có duy nhất băng 500 bp → kiểu gen đồng hợp lặn aa (mắc bệnh X).\nd) Sai: Con 1 có kiểu gen AA, kết hôn với người Aa → con chỉ có AA hoặc Aa, xác suất mắc bệnh (aa) là 0%.',
    },
  ],
  part3: [
    {
      id: 'sample_p3_1',
      part: 'part3',
      number: 1,
      topic: 'Di truyền quần thể & Phả hệ',
      prompt:
        'Một quần thể động vật đang ở trạng thái cân bằng di truyền Hardy–Weinberg về một gen có 2 alen nằm trên nhiễm sắc thể thường (A quy định lông đen trội hoàn toàn so với a quy định lông trắng). Trong quần thể, tỉ lệ cá thể lông trắng chiếm 9%. Nếu chọn ngẫu nhiên các cá thể lông đen cho giao phối với nhau, theo lí thuyết, tỉ lệ cá thể lông trắng ở đời con là bao nhiêu? (Làm tròn đến 2 chữ số sau dấu phẩy hoặc viết dưới dạng số thập phân).',
      expectedAnswer: '0,05',
      gradingGuide:
        'Quần thể cân bằng có aa = 0,09 → q(a) = 0,3; p(A) = 0,7.\nCấu trúc quần thể: 0,49 AA : 0,42 Aa : 0,09 aa.\nTrong nhóm lông đen (0,91), tỉ lệ Aa = 0,42 / 0,91 = 6/13.\nXác suất sinh con lông trắng (aa) = (6/13) × (6/13) × (1/4) = 9/169 ≈ 0,053 (hoặc 0,05).',
      maxPoints: 1.0,
    },
    {
      id: 'sample_p3_2',
      part: 'part3',
      number: 2,
      topic: 'Cơ chế di truyền & Biến dị',
      prompt:
        'Một gen ở sinh vật nhân sơ có chiều dài 408 nm và có số nuclêôtit loại A chiếm 20% tổng số nuclêôtit của gen. Gen này thực hiện nhân đôi liên tiếp 3 lần tạo ra các gen con. Tính tổng số liên kết hiđrô đã bị phá vỡ trong quá trình nhân đôi nói trên.',
      expectedAnswer: '21840',
      gradingGuide:
        'Tổng số nuclêôtit N = (408 × 10 / 3,4) × 2 = 2400 nu.\nA = T = 20% × 2400 = 480; G = X = 30% × 2400 = 720.\nSố liên kết H của 1 gen = 2A + 3G = 2(480) + 3(720) = 960 + 2160 = 3120.\nSố liên kết H bị phá vỡ qua 3 lần nhân đôi = 3120 × (2^3 - 1) = 3120 × 7 = 21840.',
      maxPoints: 1.0,
    },
    {
      id: 'sample_p3_3',
      part: 'part3',
      number: 3,
      topic: 'Sinh lý thực vật & động vật (Sinh 11)',
      prompt:
        'Phân tích ngắn gọn: Vì sao khi bón phân đạm quá liều cho cây trồng trên đất khô hạn lại có thể gây ra hiện tượng "cháy rễ" và héo lá? Cần khắc phục ngay bằng biện pháp sinh học nào?',
      expectedAnswer: 'Áp suất thẩm thấu đất tăng cao làm rễ mất nước; cần tưới nước ngập/xả rửa muối kịp thời.',
      gradingGuide:
        'Ý 1 (0,5đ): Bón phân quá liều làm nồng độ chất tan trong dung dịch đất tăng cao đột ngột → thế nước của đất giảm xuống thấp hơn thế nước trong tế bào lông hút của rễ → rễ không hút được nước thậm chí bị mất nước (co nguyên sinh), tế bào lông hút chết gây héo và cháy rễ.\nÝ 2 (0,5đ): Biện pháp khắc phục ngay là tưới nhiều nước sạch để pha loãng nồng độ phân bón và rửa trôi bớt ion thừa khỏi vùng rễ, kết hợp che nắng tạm thời để giảm thoát hơi nước.',
      maxPoints: 1.0,
    },
  ],
};

export function createInitialAppData(): AppDataState {
  const today = new Date();
  const sprintStartDate = toLocalDateKey(today);
  const examDate = toLocalDateKey(addDaysToDateKey(sprintStartDate, 29));

  const roadmap: StudyDay[] = ROADMAP_SEED.map((item, idx) => ({
    ...item,
    dateOffset: idx,
    status: idx === 0 ? 'in_progress' : 'not_started',
  }));

  const todos: TodoItem[] = [
    {
      id: 'todo_seed_1',
      dayNumber: 1,
      title: 'Vẽ sơ đồ cơ chế nhân đôi DNA (chiều 5’→3’, mạch liên tục & Okazaki)',
      category: 'theory',
      completed: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'todo_seed_2',
      dayNumber: 1,
      title: 'Làm 5 câu tính số liên kết hiđrô và phân tích thí nghiệm Meselson–Stahl',
      category: 'practice',
      completed: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'todo_seed_3',
      dayNumber: 1,
      title: 'Rà lại lỗi nhầm chiều trượt của ARN pôlimeraza trên mạch khuôn',
      category: 'mistakes',
      completed: false,
      createdAt: new Date().toISOString(),
    },
  ];

  return {
    version: 1,
    settings: {
      examDate,
      sprintStartDate,
      targetSchool: 'ĐH Sư phạm – Ngành Sư phạm Sinh học',
      darkMode: false,
    },
    quotes: DEFAULT_QUOTES,
    activeQuoteId: DEFAULT_QUOTES[0].id,
    roadmap,
    busySlots: DEFAULT_BUSY_SLOTS,
    todos,
    pomodoro: {
      mode: 'focus',
      focusMinutes: 50,
      breakMinutes: 10,
      dailyLog: {
        [sprintStartDate]: 50,
      },
    },
    exams: [SAMPLE_EXAM],
    attempts: [],
    mistakes: [],
  };
}
