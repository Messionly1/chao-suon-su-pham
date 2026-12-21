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
  // và khách được hẹn giờ nhận tối đa bao nhiêu phút kể từ bây giờ.
  lastOrderBeforeClose: 30,
  maxAheadMinutes: 120,
  // Ưu đãi giao hàng: đơn từ freeShipMin (nghìn đồng) được miễn phí ship
  // trong bán kính freeShipKm. Xa hơn / đơn nhỏ hơn: quán báo phí ship khi gọi.
  freeShipMin: 100,
  freeShipKm: 3,
  // Link "Ứng dụng web" của Google Apps Script (xem HUONG-DAN-NHAN-DON.md).
  // Để trống '' = tắt gửi đơn tự động (khách chỉ gọi / nhắn Zalo / SMS).
  // Đếm lượt truy cập (GoatCounter): tên mã đã đăng ký, ví dụ 'chaosuonsupham'
  // → xem số liệu tại https://chaosuonsupham.goatcounter.com. Để trống '' = tắt.
  goatcounter: 'chaosuonsupham',
  orderEndpoint: 'https://script.google.com/macros/s/AKfycbyt-wlxeoceSyMboSjysTcXH2MQtktPAzO8KcJdWeFfUde5OIzqBF_zhHIsqXrJNojKLw/exec',
};

const CATEGORIES = [
  { id: 'chao', name: 'Cháo sườn', icon: 'assets/img/icon-chao.svg' },
  { id: 'banhduc', name: 'Bánh đúc', icon: 'assets/img/icon-banh-duc.svg' },
  { id: 'che', name: 'Chè truyền thống', icon: 'assets/img/icon-che.svg' },
  { id: 'douong', name: 'Đồ uống', icon: 'assets/img/icon-do-uong.svg' },
];

const MENU = [
  /* ---------- CHÁO SƯỜN ---------- */
  {
    id: 'chao-suon-go',
    cat: 'chao',
    name: 'Cháo sườn gỡ',
    desc: 'Cháo ninh nhừ, sánh mịn cùng sườn gỡ sẵn, rắc hành phi thơm giòn.',
    img: 'assets/img/chao-suon.jpg',
    price: 20,
  },
  {
    id: 'chao-suon-gan',
    cat: 'chao',
    name: 'Cháo sườn gan cháy tỏi',
    desc: 'Cháo sườn ăn kèm gan xào cháy tỏi đậm vị. Chọn suất theo khẩu phần.',
    img: 'assets/img/chao-gan.jpg',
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
    img: 'assets/img/chao-thap-cam.jpg',
    price: 30,
    badge: 'Đầy đủ nhất',
  },

  /* ---------- BÁNH ĐÚC ---------- */
  {
    id: 'banh-duc-thit',
    cat: 'banhduc',
    name: 'Bánh đúc thịt',
    desc: 'Bánh đúc nóng mềm, chan nước dùng cùng thịt băm xào mộc nhĩ.',
    img: 'assets/img/banh-duc.jpg',
    price: 20,
  },
  {
    id: 'banh-duc-thit-trung',
    cat: 'banhduc',
    name: 'Bánh đúc thịt trứng',
    desc: 'Bánh đúc thịt thêm trứng. Chọn suất theo khẩu phần.',
    img: 'assets/img/banh-duc.jpg',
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
    img: 'assets/img/banh-duc.jpg',
    price: 30,
    badge: 'Đặc biệt',
  },

  /* ---------- CHÈ ---------- */
  {
    id: 'che',
    cat: 'che',
    name: 'Chè truyền thống',
    desc: 'Đồng giá 20k. Chè nóng / lạnh bán theo mùa.',
    img: 'assets/img/che.jpg',
    optionLabel: 'Loại chè',
    options: [
      { id: 'dau-den', label: 'Chè đậu đen', price: 20 },
      { id: 'dau-xanh', label: 'Chè đậu xanh', price: 20 },
      { id: 'me-den', label: 'Chè mè đen', price: 20 },
      { id: 'ngo', label: 'Chè ngô', price: 20 },
      { id: 'com', label: 'Chè cốm', price: 20 },
      { id: 'thap-cam', label: 'Chè thập cẩm', price: 20 },
      { id: 'banh-troi-tau', label: 'Bánh trôi Tàu', price: 20 },
      { id: 'tao-pho', label: 'Tào phớ mix vị', price: 20 },
    ],
    badge: 'Đồng giá 20k',
  },

  /* ---------- ĐỒ UỐNG ---------- */
  {
    id: 'tra-da',
    cat: 'douong',
    name: 'Trà đá',
    desc: 'Cốc trà đá mát lạnh.',
    img: 'assets/img/tra-da.jpg',
    price: 3,
  },
  {
    id: 'sua-dau-nanh',
    cat: 'douong',
    name: 'Sữa đậu nành',
    desc: 'Sữa đậu nành nấu tại quán, thơm béo.',
    img: 'assets/img/sua-dau.jpg',
    price: 8,
  },
];
