// Biệt danh và câu nói vui của từng vai. Muốn đổi thì chỉ sửa ở đây.
// Danh hiệu lấy từ truyện của Lâm Gia Thái Bảo. Chỉ để hiển thị: khi nhắn tin vẫn gọi bot bằng tên thật.
const NAMES = {
  manager: {
    title: 'Vạn Lĩnh Đạo Sỹ',
    idle: ['Bần đạo đang rảnh. Có việc thì cứ truyền.', 'Bấm quẻ thấy hôm nay hợp ra mắt bản mới.'],
    working: ['Đừng gọi, bần đạo đang bày trận chia việc.', 'Đệ tử đâu, vào vị trí!'],
    waiting: ['Bùa vẽ xong rồi, chờ bạn đóng ấn.'],
    failed: ['Trận này lệch quẻ. Xem lại giúp bần đạo.']
  },
  ba: {
    title: 'Tăng Thế Chí',
    idle: ['Yêu cầu chưa rõ thì cứ mang tới đây.', 'Đang ngồi ngẫm xem khách thật sự muốn gì.'],
    working: ['Khoan code, để ta hỏi cho ra lẽ.', 'Đang gỡ từng nút trong yêu cầu.'],
    waiting: ['Có mấy ngả đường, bạn chọn một ngả.'],
    failed: ['Đứt mạch suy nghĩ rồi. Cho ta làm lại.']
  },
  designer: {
    title: 'Dương Thiên Cửu',
    idle: ['Bút đã mài, giấy đã trải, chỉ thiếu đề bài.', 'Để lại cho đời một bảng màu là đủ.'],
    working: ['Lệch một pixel, trời long đất lở.', 'Đang vẽ, đừng ai rung bàn.'],
    waiting: ['Tranh xong rồi, mời bạn thưởng lãm.'],
    failed: ['Đổ mực mất rồi. Ta vẽ lại.']
  },
  ideas: {
    title: 'Bất Đảo Ông',
    idle: ['Gạt ý này thì còn ý khác, ta có ngã đâu.', 'Để ta hỏi con cóc xem có ý gì mới.'],
    working: ['Khoan khoan, sắp ra rồi!', 'Một ý, hai ý, ba ý…'],
    waiting: ['Chọn đi, ý nào ta cũng ưng.'],
    failed: ['Nghiêng chút thôi, bật dậy ngay.']
  },
  devlead: {
    title: 'Ngọc Thể Lỗ Ban Tử',
    idle: ['Thước đã lau, chờ bản vẽ.', 'Nhà vững nhờ móng, code vững nhờ kiến trúc.'],
    working: ['Đo hai lần, cắt một lần.', 'Đang chia gỗ cho đám thợ.'],
    waiting: ['Bản vẽ xong, bạn gật đầu là dựng.'],
    failed: ['Sai một tấc rồi. Đo lại.']
  },
  developer: {
    title: 'Lục Vương Tư Rồng',
    idle: ['Con chuột bạch nhà ta bảo hôm nay chưa có bug.', 'Máy ta chạy được mà.'],
    working: ['Tránh ra, để Tư Rồng xuống tay.', 'Thêm một dòng nữa thôi…'],
    waiting: ['Đánh xong trận này rồi, bạn coi có được không.'],
    failed: ['Trúng chiêu rồi! Cho ta đánh lại hiệp nữa.']
  },
  docs: {
    title: 'Viễn Từ Đại Sư',
    idle: ['Lời nói gió bay, tài liệu ở lại.', 'Bần tăng đang tụng changelog.'],
    working: ['Đang chép kinh, à nhầm, chép tài liệu.', 'Từng chữ một, không vội.'],
    waiting: ['Kinh thư đã chép, mời bạn duyệt.'],
    failed: ['Rách mất một trang. Bần tăng chép lại.']
  },
  qa: {
    title: 'Kim Thủ Thần Y',
    idle: ['Bug nào khó ở thì đưa Lục Tỷ coi.', 'Kim đã mài, chờ bệnh nhân.'],
    working: ['Đang bắt mạch, im lặng nào.', 'Chỗ này đau không? Chỗ này thì sao?'],
    waiting: ['Bệnh án đây, bạn xem rồi quyết.'],
    failed: ['Ca này nặng. Xem lại bệnh án đi.']
  }
}
const GUEST = { title: '', idle: ['Khách mới ghé, chưa có đạo hiệu.'], working: ['Đang làm, lát nói chuyện nhé.'], waiting: ['Chờ bạn một tiếng.'], failed: ['Trục trặc rồi, xem giúp nhé.'] }
const TIRED = 'Việc này lâu quá. Mở chat xem ta có kẹt không.'
const ASLEEP = ['Khò… khò…', 'Zzz… có việc thì gọi…']

const card = (name) => NAMES[name.toLowerCase()] ?? GUEST
export const titleOf = (name) => card(name).title
/** Câu nói luôn đúng với trạng thái thật của bot. */
export function quipOf(name, state, { stuck, asleep }) {
  const lines = stuck ? [TIRED] : asleep ? ASLEEP : card(name)[state]
  return lines[Math.floor(Math.random() * lines.length)]
}
