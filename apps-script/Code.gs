/**
 * CHÁO SƯỜN SƯ PHẠM – Nhận đơn từ website
 * ------------------------------------------------------------
 * Mỗi đơn khách bấm "Hoàn tất đơn" trên web sẽ:
 *   1. Ghi thành 1 dòng trong trang tính "Đơn hàng"
 *   2. Tự đo quãng đường từ quán tới khách và gợi ý phí ship (Google Maps)
 *   3. Nhắn Zalo báo đơn mới qua Zalo Bot (Zalo lỗi / chưa kết nối thì gửi email thay thế)
 *
 * Cách cài: xem file HUONG-DAN-NHAN-DON.md trong cùng repo.
 */

// Mã bí mật (Bot Token) của Zalo Bot KHÔNG ghi vào file này vì repo đang công khai.
// Dán nó ở Apps Script: Cài đặt dự án (⚙️) → Thuộc tính tập lệnh → ZALO_BOT_TOKEN.
// Người nhận do hàm ketNoiZalo tự lưu vào thuộc tính ZALO_CHAT_IDS.
const ZALO_API = 'https://bot-api.zaloplatforms.com/bot';
const ZALO_MAX = 2000; // Zalo giới hạn 2000 ký tự mỗi tin

// Email dự phòng, chỉ dùng khi không nhắn được Zalo. Để trống '' = gửi về Gmail của chính tài khoản
// đang cài script này. Muốn gửi cho nhiều người: 'a@gmail.com,b@gmail.com'
const NOTIFY_EMAIL = '';

const SHEET_NAME = 'Đơn hàng';
const HEADERS = [
  'Thời gian đặt', 'Mã đơn', 'Trạng thái', 'Tên khách', 'SĐT', 'Hình thức',
  'Địa chỉ', 'Giờ muốn nhận', 'Món', 'Tạm tính', 'Ship', 'Ghi chú', 'Bản đồ',
];
const COL = { method: 6, address: 7, total: 10, ship: 11, map: 13 };
const STATUSES = ['🆕 Mới', '📞 Đã gọi xác nhận', '🛵 Đang giao', '✅ Xong', '❌ Huỷ'];

// Bảng giá ship nằm ở trang tính này để quán tự sửa, không cần đụng vào code.
// Các số dưới đây chỉ là giá trị ban đầu khi tạo trang, tính theo GrabExpress Nhanh
// tại Hà Nội (bảng giá 07/2026): 2km đầu 13.058đ + phí dịch vụ từ 4.000đ, sau đó 4.516đ/km.
const SHIP_SHEET = 'Giá ship';
const SHIP_DEFAULTS = [
  ['Giá những km đầu (đồng)', 17000],
  ['Số km đầu tính theo giá trên', 2],
  ['Mỗi km tiếp theo (đồng)', 4500],
  ['Xa hơn bao nhiêu km thì nhắc kiểm tra lại', 12],
  ['Địa chỉ quán', 'Ngõ 199 Trần Quốc Hoàn, Cầu Giấy, Hà Nội'],
];
// Giá mặc định của các bản trước [giá đầu, km đầu, mỗi km sau]: bảng nào còn để nguyên
// một trong các bộ này thì tự đổi sang giá mới. Quán đã tự sửa số khác thì giữ nguyên.
const OLD_SHIP_PRICES = ['20000,2,7000', '13000,2,4500', '10000,1,4500'];

/** Chạy hàm này 1 lần (nút ▶ Chạy) để cấp quyền + tạo bảng + gửi tin thử. */
function setup() {
  getSheet_();
  shipSettings_();
  const url = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  if (sendZalo_('✅ Đã kết nối nhận đơn – Cháo Sườn Sư Phạm\nTừ giờ mỗi đơn đặt trên website sẽ báo về đây.\n📋 Bảng đơn: ' + url)) {
    console.log('Đã gửi tin thử qua Zalo.');
    return;
  }
  console.log('Chưa gửi được Zalo, đã gửi email thay thế. Kiểm tra ZALO_BOT_TOKEN rồi chạy ketNoiZalo.');
  MailApp.sendEmail({
    to: notifyTo_(),
    subject: '✅ Đã kết nối nhận đơn – Cháo Sườn Sư Phạm',
    htmlBody: 'Đơn trên website sẽ được ghi vào bảng tính. Zalo Bot chưa kết nối nên tạm báo đơn về email này.<br>' +
      '<a href="' + url + '">Mở bảng đơn hàng</a>',
  });
}

/**
 * Thêm người nhận đơn qua Zalo: bấm ▶ Chạy, rồi dùng Zalo của người đó nhắn
 * "ket noi" cho bot trong vòng 2 phút. Chạy lại để thêm người khác.
 */
function ketNoiZalo() {
  const end = Date.now() + 120000;
  console.log('Đang chờ… Hãy nhắn "ket noi" cho bot trên Zalo.');
  while (Date.now() < end) {
    const res = zaloCall_('getUpdates', { timeout: '20' });
    if (!res.ok) {
      const code = Number(res.error_code);
      if (code === 401 || code === 404) throw new Error('ZALO_BOT_TOKEN sai hoặc đã hết hạn, hãy dán lại.');
      if (code !== 408) console.warn('Zalo báo: ' + JSON.stringify(res)); // 408 = chưa có tin nhắn mới
      Utilities.sleep(1000);
      continue;
    }
    const msg = [].concat(res.result || []).map(function (u) { return u.message; })
      .filter(function (m) { return m && m.chat && isPairText_(m.text); })[0];
    if (!msg) { Utilities.sleep(500); continue; }

    const ids = zaloChatIds_();
    const id = String(msg.chat.id);
    if (ids.indexOf(id) < 0) ids.push(id);
    PropertiesService.getScriptProperties().setProperty('ZALO_CHAT_IDS', ids.join(','));
    const hello = zaloCall_('sendMessage', { chat_id: id, text: '✅ Đã kết nối! Đơn mới của Cháo Sườn Sư Phạm sẽ báo về đây.' });
    console.log('Đã kết nối với: ' + ((msg.from && msg.from.display_name) || id) + '. Tổng số nơi nhận: ' + ids.length +
      (hello.ok ? '' : '. Nhưng gửi tin thử bị lỗi: ' + JSON.stringify(hello)));
    return;
  }
  throw new Error('Hết 2 phút chưa thấy tin "ket noi". Bấm Chạy lại rồi nhắn bot ngay sau đó.');
}

/** Xoá hết người nhận Zalo (đổi điện thoại, kết nối nhầm người…). Sau đó chạy lại ketNoiZalo. */
function xoaNguoiNhanZalo() {
  PropertiesService.getScriptProperties().deleteProperty('ZALO_CHAT_IDS');
  console.log('Đã xoá. Chạy ketNoiZalo để kết nối lại.');
}

/** Website gửi đơn tới đây. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    const o = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Bẫy chống bot spam: trường ẩn "website" phải để trống
    if (o.website) return json_({ ok: true });

    const err = validate_(o);
    if (err) return json_({ ok: false, error: err });

    const items = o.items.slice(0, 50).map(function (l) {
      return Number(l.qty) + ' x ' + clean_(l.name, 80) + (l.opt ? ' (' + clean_(l.opt, 40) + ')' : '') +
        ' = ' + money_(Number(l.price) * Number(l.qty));
    });
    const sh = getSheet_();
    // Chống ghi trùng: khách bấm "Thử gửi lại" khi lần trước thực ra đã tới nơi.
    // So cả mã đơn lẫn SĐT vì mã 4 số có thể trùng giữa hai khách khác nhau
    const code = clean_(o.code, 20);
    if (sh.getLastRow() > 1) {
      const recent = sh.getRange(Math.max(2, sh.getLastRow() - 199), 2, Math.min(200, sh.getLastRow() - 1), 4).getValues();
      const phone = clean_(o.phone, 15);
      if (recent.some(function (r) { return String(r[0]) === code && String(r[3]).replace(/^'/, '') === phone; })) return json_({ ok: true, code: code, duplicate: true });
    }
    sh.appendRow([
      new Date(),
      safe_(clean_(o.code, 20)),
      STATUSES[0],
      safe_(clean_(o.name, 80)),
      "'" + clean_(o.phone, 15),
      o.method === 'ship' ? '🛵 Giao tận nơi' : '🏠 Tự đến lấy',
      safe_(clean_(o.address, 300)),
      safe_(clean_(o.time, 60)),
      items.join('\n'),
      Number(o.total) * 1000,
      o.method === 'ship' ? 'Quán báo phí ship' : 'Tự đến lấy', // tính lại ngay bên dưới
      safe_(clean_(o.note, 500)),
    ]);
    const row = sh.getLastRow();
    sh.getRange(row, 10).setNumberFormat('#,##0"đ"');
    sh.getRange(row, 3).setDataValidation(statusRule_()); // ô Trạng thái luôn có danh sách chọn
    sh.getRange(row, 1, 1, HEADERS.length).setVerticalAlignment('top').setWrap(true);

    // Đơn đã ghi xong mới tính ship: Google Maps có lỗi cũng không mất đơn
    let quote = { text: 'Tự đến lấy', mapUrl: '' };
    if (o.method === 'ship') {
      quote = quoteShip_(clean_(o.address, 300), Number(o.total) * 1000);
      try { writeQuote_(sh, row, quote); } catch (err) { console.error(err); }
    }

    // Đơn đã nằm trong bảng: báo tin có lỗi cũng không bắt khách gửi lại
    try { notify_(o, items, quote); } catch (err) { console.error(err); }
    return json_({ ok: true, code: o.code });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** Mở link /exec trên trình duyệt để kiểm tra script đang chạy. */
function doGet() {
  return json_({ ok: true, message: 'Cháo Sườn Sư Phạm – nhận đơn đang hoạt động' });
}

/**
 * Tự chạy khi sửa bảng bằng tay: đổi Địa chỉ / Hình thức / Tạm tính của đơn nào
 * thì tính lại phí ship của đơn đó. Dùng được cả trên app Google Sheets điện thoại.
 */
function onEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  if (sh.getName() !== SHEET_NAME) return;
  const c1 = e.range.getColumn(), c2 = e.range.getLastColumn();
  const hit = [COL.method, COL.address, COL.total].some(function (c) { return c >= c1 && c <= c2; });
  if (!hit) return;
  const first = Math.max(2, e.range.getRow());
  const last = Math.min(e.range.getLastRow(), first + 9); // tối đa 10 đơn mỗi lần
  for (let row = first; row <= last; row++) {
    const v = sh.getRange(row, 1, 1, HEADERS.length).getValues()[0];
    const address = String(v[COL.address - 1]).trim();
    if (!v[1]) continue; // dòng không có mã đơn
    if (!/giao/i.test(v[COL.method - 1])) writeQuote_(sh, row, { text: 'Tự đến lấy', mapUrl: '' });
    else if (address) writeQuote_(sh, row, quoteShip_(address, Number(v[COL.total - 1]) || 0));
  }
}

/* ---------------- Phí ship ---------------- */

/** Đọc trang "Giá ship"; chưa có thì tạo với giá ban đầu. */
function shipSettings_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHIP_SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHIP_SHEET, ss.getSheets().length);
    sh.getRange(1, 1, 1, 2).setValues([['Cài đặt phí ship', 'Sửa số ở cột này']])
      .setFontWeight('bold').setBackground('#a8231c').setFontColor('#ffffff');
    sh.getRange(2, 1, SHIP_DEFAULTS.length, 2).setValues(SHIP_DEFAULTS);
    sh.setColumnWidth(1, 300);
    sh.setColumnWidth(2, 320);
  }
  const v = sh.getRange(2, 2, SHIP_DEFAULTS.length, 1).getValues();
  if (OLD_SHIP_PRICES.indexOf([v[0][0], v[1][0], v[2][0]].join(',')) >= 0) {
    for (let i = 0; i < 3; i++) v[i][0] = SHIP_DEFAULTS[i][1];
    sh.getRange(2, 2, 3, 1).setValues(v.slice(0, 3));
  }
  const num = function (i) {
    const x = v[i][0];
    return typeof x === 'number' && x >= 0 ? x : SHIP_DEFAULTS[i][1]; // ô trống / gõ chữ → giá ban đầu
  };
  return { base: num(0), baseKm: num(1), perKm: num(2), farKm: num(3), origin: String(v[4][0]).trim() || SHIP_DEFAULTS[4][1] };
}

/** Đo đường từ quán tới địa chỉ khách → { text, totalText, mapUrl }. Không bao giờ ném lỗi.
 *  totalText = tiền món + ship; không có khi chưa đo được đường. */
function quoteShip_(address, total) {
  let mapUrl = '';
  try {
    const cfg = shipSettings_();
    const dest = /hà\s*nội|ha\s*noi|\bhn\b/i.test(address.normalize('NFC')) ? address : address + ', Hà Nội';
    mapUrl = 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(cfg.origin) +
      '&destination=' + encodeURIComponent(dest);
    const res = Maps.newDirectionFinder()
      .setOrigin(cfg.origin).setDestination(dest)
      .setMode(Maps.DirectionFinder.Mode.DRIVING).setAvoid(Maps.DirectionFinder.Avoid.HIGHWAYS)
      .setLanguage('vi').setRegion('vn').getDirections();
    const leg = res && res.routes && res.routes[0] && res.routes[0].legs[0];
    if (!leg) return { text: '⚠️ Google không tìm thấy địa chỉ, bấm Bản đồ để xem', mapUrl: mapUrl };

    const km = Math.round(leg.distance.value / 100) / 10;
    const kmText = String(km).replace('.', ',') + 'km';
    const fee = Math.ceil((cfg.base + Math.max(0, km - cfg.baseKm) * cfg.perKm) / 1000 - 1e-6) * 1000;
    const lines = ['🛵 Phí ship ~' + money_(fee / 1000) + ' (' + kmText + ')'];
    const totalText = '~' + money_((total + fee) / 1000) + ' (món ' + money_(total / 1000) + ' + ship ' + money_(fee / 1000) + ')';

    // Địa chỉ mơ hồ: Google chỉ khớp một phần, hoặc chỉ hiểu tới cấp phường/quận
    const wp = (res.geocoded_waypoints || [])[1] || {};
    const coarse = (wp.types || []).some(function (t) { return /^(political|locality|sublocality|administrative_area)/.test(t); });
    if (wp.partial_match || coarse || km > cfg.farKm) lines.push('⚠️ Hỏi lại địa chỉ, có thể đo chưa đúng');
    lines.push('📍 ' + leg.end_address);
    return { text: lines.join('\n'), totalText: totalText, mapUrl: mapUrl };
  } catch (err) {
    console.error(err);
    return { text: '⚠️ Chưa đo được đường, bấm Bản đồ để xem', mapUrl: mapUrl };
  }
}

function writeQuote_(sh, row, quote) {
  sh.getRange(row, COL.ship).setValue((quote.totalText ? '💰 TỔNG THU ' + quote.totalText + '\n' : '') + quote.text);
  const cell = sh.getRange(row, COL.map);
  if (!quote.mapUrl) { cell.clearContent(); return; }
  cell.setRichTextValue(SpreadsheetApp.newRichTextValue().setText('🗺️ Xem đường').setLinkUrl(quote.mapUrl).build());
}

/* ---------------- Hàm phụ ---------------- */

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME, 0);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold').setBackground('#a8231c').setFontColor('#ffffff');
    [150, 120, 150, 140, 110, 120, 240, 150, 280, 100, 230, 220, 120]
      .forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
    sh.getRange('A:A').setNumberFormat('dd/MM HH:mm');
    // Cột Trạng thái: danh sách chọn
    sh.getRange(2, 3, 1000, 1).setDataValidation(statusRule_());
    // Tô màu theo trạng thái
    const r = sh.getRange('A2:M');
    const rule = function (text, color) {
      return SpreadsheetApp.newConditionalFormatRule()
        .whenFormulaSatisfied('=$C2="' + text + '"').setBackground(color).setRanges([r]).build();
    };
    sh.setConditionalFormatRules([
      rule(STATUSES[0], '#fff4c2'), rule(STATUSES[1], '#e3f0ff'), rule(STATUSES[2], '#ffe7d6'),
      rule(STATUSES[3], '#e3f3dc'), rule(STATUSES[4], '#eeeeee'),
    ]);
    // Bỏ trang tính trống mặc định nếu có
    const s1 = ss.getSheetByName('Trang tính1') || ss.getSheetByName('Sheet1');
    if (s1 && s1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  }
  // Bảng tạo từ bản cũ chưa có cột Bản đồ → thêm vào cuối, không đụng các đơn cũ
  const mapHead = sh.getRange(1, COL.map);
  if (!mapHead.getValue()) {
    mapHead.setValue(HEADERS[COL.map - 1]).setFontWeight('bold').setBackground('#a8231c').setFontColor('#ffffff');
    sh.setColumnWidth(COL.map, 120);
    sh.setColumnWidth(COL.ship, 230);
  }
  return sh;
}

function statusRule_() {
  return SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
}

function validate_(o) {
  if (!o || typeof o !== 'object') return 'Dữ liệu không hợp lệ';
  if (!o.code || !o.name || !o.phone) return 'Thiếu mã đơn / tên / SĐT';
  if (!/^0\d{9}$/.test(String(o.phone))) return 'SĐT không hợp lệ';
  if (!Array.isArray(o.items) || !o.items.length) return 'Đơn trống';
  if (o.method === 'ship' && !o.address) return 'Thiếu địa chỉ';
  return '';
}

/* ---------------- Báo đơn mới ---------------- */

/** Nhắn Zalo trước; không nhắn được cho ai thì gửi email để không sót đơn. */
function notify_(o, items, quote) {
  if (!sendZalo_(orderText_(o, items, quote))) sendMail_(o, items, quote);
}

/** Nội dung tin Zalo. Đơn quá dài thì cắt bớt phần món, giữ nguyên SĐT, địa chỉ, tổng tiền. */
function orderText_(o, items, quote) {
  const ship = o.method === 'ship';
  const head = [
    '🔔 ĐƠN MỚI ' + clean_(o.code, 20),
    '👤 ' + clean_(o.name, 80),
    '📞 ' + clean_(o.phone, 15),
    ship ? '🛵 Giao: ' + clean_(o.address, 300) : '🏠 Tự đến quán lấy',
    '⏰ ' + clean_(o.time, 60),
  ];
  if (o.note) head.push('📝 ' + clean_(o.note, 500));
  const tail = ['Tiền món: ' + money_(Number(o.total))];
  if (ship) tail.push(quote.text);
  tail.push(quote.totalText ? '💰 TỔNG THU: ' + quote.totalText
    : ship ? '💰 Chưa gồm phí ship' : '💰 TỔNG THU: ' + money_(Number(o.total)));
  tail.push('📋 Bảng đơn: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());

  const top = head.join('\n') + '\n\n🍲 Món:\n';
  const bottom = '\n\n' + tail.join('\n');
  const more = '\n… xem đủ món trong bảng đơn';
  let list = items.join('\n');
  const room = ZALO_MAX - top.length - bottom.length;
  if (list.length > room) {
    list = list.slice(0, Math.max(0, room - more.length));
    list = list.slice(0, Math.max(0, list.lastIndexOf('\n'))) + more; // không cắt ngang tên món
  }
  return (top + list + bottom).slice(0, ZALO_MAX);
}

/** Gửi tới mọi người đã kết nối. Trả về true nếu ít nhất 1 người nhận được. Không ném lỗi. */
function sendZalo_(text) {
  let sent = false;
  zaloChatIds_().forEach(function (id) {
    try {
      const res = zaloCall_('sendMessage', { chat_id: id, text: text });
      if (res.ok) sent = true;
      else console.error('Zalo không gửi được: ' + JSON.stringify(res));
    } catch (err) {
      console.error(hideToken_(err));
    }
  });
  return sent;
}

function zaloCall_(method, body) {
  const token = zaloToken_();
  if (!token) throw new Error('Chưa có ZALO_BOT_TOKEN trong Thuộc tính tập lệnh.');
  let res;
  try {
    res = UrlFetchApp.fetch(ZALO_API + token + '/' + method, {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true,
    });
  } catch (err) {
    throw new Error(hideToken_(err));
  }
  try {
    const data = JSON.parse(res.getContentText());
    if (!data.ok && !data.error_code) data.error_code = res.getResponseCode();
    return data;
  } catch (err) {
    return { ok: false, error_code: res.getResponseCode(), description: 'Zalo trả về dữ liệu lạ' };
  }
}

function zaloToken_() { return (PropertiesService.getScriptProperties().getProperty('ZALO_BOT_TOKEN') || '').trim(); }
function zaloChatIds_() {
  return (PropertiesService.getScriptProperties().getProperty('ZALO_CHAT_IDS') || '').split(',')
    .map(function (s) { return s.trim(); }).filter(String);
}
// Lỗi mạng của Google có kèm cả link gọi → che token trước khi ghi nhật ký
function hideToken_(err) { const t = zaloToken_(); return t ? String(err).split(t).join('***') : String(err); }
// Chấp nhận "kết nối", "Ket noi", "KẾT NỐI"…
function isPairText_(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase() === 'ket noi';
}

function sendMail_(o, items, quote) {
  const url = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  const esc = function (s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  const html =
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#4a2a17">' +
    '<h2 style="color:#a8231c;margin:0 0 8px">Mã đơn hàng: ' + esc(o.code) + '</h2>' +
    '<p style="margin:0 0 12px"><b>' + esc(o.name) + '</b> · <a href="tel:' + esc(o.phone) + '">' + esc(o.phone) + '</a></p>' +
    '<p style="margin:0">' + (o.method === 'ship' ? '🛵 <b>Giao tận nơi:</b> ' + esc(o.address) : '🏠 <b>Tự đến quán lấy</b>') + '</p>' +
    '<p style="margin:0">⏰ <b>Giờ nhận:</b> ' + esc(o.time) + '</p>' +
    '<p style="margin:0 0 12px">🚚 <b>Ship:</b> ' + esc(quote.text).replace(/\n/g, '<br>') +
    (quote.mapUrl ? ' · <a href="' + esc(quote.mapUrl) + '">Xem đường</a>' : '') + '</p>' +
    '<div style="background:#fff8ea;border:1px dashed #ecd8b6;border-radius:10px;padding:10px 14px">' +
    items.map(esc).join('<br>') +
    '<hr style="border:0;border-top:1px dashed #ecd8b6">Tiền món: <b>' + money_(Number(o.total)) + '</b>' +
    (quote.totalText
      ? '<br><b style="color:#a8231c;font-size:17px">💰 Tổng thu khách: ' + esc(quote.totalText) + '</b>'
      : o.method === 'ship' ? '<br><b>Chưa gồm phí ship</b>' : '<br><b>💰 Tổng thu khách: ' + money_(Number(o.total)) + '</b>') +
    '</div>' +
    (o.note ? '<p>📝 <b>Ghi chú:</b> ' + esc(o.note) + '</p>' : '') +
    '<p><a href="tel:' + esc(o.phone) + '" style="background:#4f7d32;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none">📞 Gọi khách</a> ' +
    '&nbsp;<a href="' + url + '">Mở bảng đơn hàng</a></p></div>';
  MailApp.sendEmail({
    to: notifyTo_(),
    subject: 'Mã đơn hàng: ' + clean_(o.code, 20) + ' – ' + clean_(o.name, 40),
    htmlBody: html,
  });
}

function notifyTo_() { return NOTIFY_EMAIL || Session.getEffectiveUser().getEmail(); }
function money_(k) { return String(Math.round(k * 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function clean_(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B-\u001F]/g, '').trim().slice(0, max); }
// Chặn chèn công thức vào Google Sheets (ô bắt đầu bằng = + - @)
function safe_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
