/* =========================================================
   DỮ LIỆU QUÁN & THỰC ĐƠN
   Muốn đổi giá / thêm món: chỉ cần sửa file này.
   price: giá (nghìn đồng). options: các mức giá / lựa chọn.
   ========================================================= */

const SHOP = {
  name: 'Cháo Sườn Sư Phạm',
  phone: '0968895225',
  phoneDisplay: '0968 895 225',
  zalo: '0968895225',
  address: 'Số 9 B1, ngõ 199 Trần Quốc Hoàn, Cầu Giấy, Hà Nội',
  // Giờ mở cửa: thứ 2 (1) → thứ 7 (6), 7h → 21h. Chủ nhật (0) nghỉ.
  openDays: [1, 2, 3, 4, 5, 6],
  openHour: 7,
  closeHour: 21,
  // Đặt món online: ngừng nhận trước giờ đóng cửa bao nhiêu phút,
  // và giờ nhận khách chọn phải cách lúc đặt ít nhất bao nhiêu phút (để kịp nấu).
  lastOrderBeforeClose: 30,
  minLeadMinutes: 30,
  // Chuyển khoản: hiện mã QR ở màn hình cuối sau khi khách đặt món.
  // Mã QR tự tạo theo từng đơn từ mã ngân hàng (bin) + số tài khoản, điền sẵn nội dung "Don <mã đơn>".
  // Đổi ngân hàng thì phải đổi cả bin (MB Bank = 970422). Để account: '' = ẩn phần này.
  bank: { name: 'MB Bank', bin: '970422', account: 'MB969004054776' },
  // Link "Ứng dụng web" của Google Apps Script (xem HUONG-DAN-NHAN-DON.md).
  // Để trống '' = tắt gửi đơn tự động (khách chỉ gọi / nhắn Zalo / SMS).
  // Đếm lượt truy cập (GoatCounter): tên mã đã đăng ký, ví dụ 'chaosuonsupham'
  // → xem số liệu tại https://chaosuonsupham.goatcounter.com. Để trống '' = tắt.
  goatcounter: 'chaosuonsupham',
  orderEndpoint: 'https://script.google.com/macros/s/AKfycbyiwwaHEMnuSwrNXxwXrX4GdjslZILCvcKh3lPpqLsE6cOVk-q_gD5UpD_y7d6cx82TAQ/exec',
};

const CATEGORIES = [
  { id: 'chao', name: 'Cháo sườn', icon: 'assets/img/icon-chao.svg' },
  { id: 'banhduc', name: 'Bánh đúc', icon: 'assets/img/icon-banh-duc.svg' },
  { id: 'che', name: 'Chè truyền thống', icon: 'assets/img/icon-che.svg' },
  { id: 'douong', name: 'Đồ uống', icon: 'assets/img/icon-do-uong.svg' },
];

// Ảnh minh hoạ món ăn tại quán (mục "Hình ảnh tại quán"), không gắn vào món đặt ship
const GALLERY = [
  { img: 'assets/img/chao-suon.jpg', name: 'Cháo sườn' },
  { img: 'assets/img/chao-gan.jpg', name: 'Cháo sườn gan cháy tỏi' },
  { img: 'assets/img/chao-thap-cam.jpg', name: 'Cháo sườn thập cẩm' },
  { img: 'assets/img/banh-duc.jpg', name: 'Bánh đúc' },
  { img: 'assets/img/che.jpg', name: 'Chè truyền thống' },
  { img: 'assets/img/tra-da.jpg', name: 'Trà đá' },
  { img: 'assets/img/sua-dau.jpg', name: 'Sữa đậu nành' },
];

const MENU = [
  /* ---------- CHÁO SƯỜN ---------- */
  {
    id: 'chao-suon-go',
    cat: 'chao',
    name: 'Cháo sườn gỡ',
    desc: 'Cháo ninh nhừ, sánh mịn cùng sườn gỡ sẵn, rắc hành phi thơm giòn.',
    price: 20,
  },
  {
    id: 'chao-suon-gan',
    cat: 'chao',
    name: 'Cháo sườn gan cháy tỏi',
    desc: 'Cháo sườn ăn kèm gan xào cháy tỏi đậm vị. Chọn suất theo khẩu phần.',
    optionLabel: 'Suất',
    options: [
      { id: 's25', label: '25k', price: 25 },
      { id: 's30', label: '30k', price: 30 },
      { id: 's35', label: '35k', price: 35 },
    ],
  },
  {
    id: 'chao-thap-cam',
    cat: 'chao',
    name: 'Cháo sườn thập cẩm',
    desc: 'Đầy đặn nhất: cháo sườn, thịt băm, thịt gà xé, trứng và ruốc.',
    price: 30,
    badge: 'Đầy đủ nhất',
  },

  /* ---------- BÁNH ĐÚC ---------- */
  {
    id: 'banh-duc-thit',
    cat: 'banhduc',
    name: 'Bánh đúc thịt',
    desc: 'Bánh đúc nóng mềm, chan nước dùng cùng thịt băm xào mộc nhĩ.',
    price: 20,
  },
  {
    id: 'banh-duc-thit-trung',
    cat: 'banhduc',
    name: 'Bánh đúc thịt trứng',
    desc: 'Bánh đúc thịt thêm trứng. Chọn suất theo khẩu phần.',
    optionLabel: 'Suất',
    options: [
      { id: 's25', label: '25k', price: 25 },
      { id: 's30', label: '30k', price: 30 },
    ],
  },
  {
    id: 'banh-duc-dac-biet',
    cat: 'banhduc',
    name: 'Bánh đúc thịt trứng chả lạp xưởng',
    desc: 'Suất đặc biệt: thịt, trứng, chả và lạp xưởng.',
    price: 30,
    badge: 'Đặc biệt',
  },

  /* ---------- CHÈ ---------- */
  { id: 'che-dau-xanh', cat: 'che', name: 'Chè đậu xanh', price: 20 },
  { id: 'che-ngo', cat: 'che', name: 'Chè ngô', price: 20 },
  { id: 'che-com', cat: 'che', name: 'Chè cốm', price: 20 },
  { id: 'che-thap-cam', cat: 'che', name: 'Chè thập cẩm', price: 20 },
  { id: 'banh-troi-tau', cat: 'che', name: 'Bánh trôi Tàu', price: 20 },

  /* ---------- ĐỒ UỐNG ---------- */
  {
    id: 'tra-da',
    cat: 'douong',
    name: 'Trà đá',
    desc: 'Cốc trà đá mát lạnh.',
    price: 3,
  },
  {
    id: 'sua-dau-nanh',
    cat: 'douong',
    name: 'Sữa đậu nành',
    desc: 'Sữa đậu nành nấu tại quán, thơm béo.',
    price: 8,
  },
];
