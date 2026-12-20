/**
 * CHÁO SƯỜN SƯ PHẠM – Nhận đơn từ website
 * ------------------------------------------------------------
 * Mỗi đơn khách bấm "Hoàn tất đơn" trên web sẽ:
 *   1. Ghi thành 1 dòng trong trang tính "Đơn hàng"
 *   2. Gửi email báo đơn mới
 *
 * Cách cài: xem file HUONG-DAN-NHAN-DON.md trong cùng repo.
 */

// Email nhận thông báo đơn mới. Để trống '' = gửi về Gmail của chính tài khoản
// đang cài script này. Muốn gửi cho nhiều người: 'a@gmail.com,b@gmail.com'
const NOTIFY_EMAIL = '';

const SHEET_NAME = 'Đơn hàng';
const HEADERS = [
  'Thời gian đặt', 'Mã đơn', 'Trạng thái', 'Tên khách', 'SĐT', 'Hình thức',
  'Địa chỉ', 'Giờ muốn nhận', 'Món', 'Tạm tính', 'Ship', 'Ghi chú',
];
const STATUSES = ['🆕 Mới', '📞 Đã gọi xác nhận', '🛵 Đang giao', '✅ Xong', '❌ Huỷ'];

/** Chạy hàm này 1 lần (nút ▶ Chạy) để cấp quyền + tạo bảng + gửi email thử. */
function setup() {
  getSheet_();
  MailApp.sendEmail({
    to: notifyTo_(),
    subject: '✅ Đã kết nối nhận đơn – Cháo Sườn Sư Phạm',
    htmlBody: 'Từ giờ mỗi đơn đặt trên website sẽ được ghi vào bảng tính và báo về email này.<br>' +
      '<a href="' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '">Mở bảng đơn hàng</a>',
  });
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
    const ship = o.method === 'ship'
      ? (o.freeShip ? 'FREESHIP nếu ≤ ' + Number(o.freeShipKm) + 'km' : 'Quán báo phí ship')
      : 'Tự đến lấy';

    const sh = getSheet_();
    // Chống ghi trùng: khách bấm "Thử gửi lại" khi lần trước thực ra đã tới nơi
    const code = clean_(o.code, 20);
    if (sh.getLastRow() > 1) {
      const codes = sh.getRange(Math.max(2, sh.getLastRow() - 199), 2, Math.min(200, sh.getLastRow() - 1), 1).getValues();
      if (codes.some(function (r) { return String(r[0]) === code; })) return json_({ ok: true, code: code, duplicate: true });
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
      ship,
      safe_(clean_(o.note, 500)),
    ]);
    const row = sh.getLastRow();
    sh.getRange(row, 10).setNumberFormat('#,##0"đ"');
    sh.getRange(row, 3).setDataValidation(statusRule_()); // ô Trạng thái luôn có danh sách chọn
    sh.getRange(row, 1, 1, HEADERS.length).setVerticalAlignment('top').setWrap(true);

    sendMail_(o, items, ship);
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
    [150, 120, 150, 140, 110, 120, 240, 150, 280, 100, 150, 220]
      .forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
    sh.getRange('A:A').setNumberFormat('dd/MM HH:mm');
    // Cột Trạng thái: danh sách chọn
    sh.getRange(2, 3, 1000, 1).setDataValidation(statusRule_());
    // Tô màu theo trạng thái
    const r = sh.getRange('A2:L');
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

function sendMail_(o, items, ship) {
  const url = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  const esc = function (s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  const html =
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#4a2a17">' +
    '<h2 style="color:#a8231c;margin:0 0 8px">🍲 Đơn mới ' + esc(o.code) + '</h2>' +
    '<p style="margin:0 0 12px"><b>' + esc(o.name) + '</b> · <a href="tel:' + esc(o.phone) + '">' + esc(o.phone) + '</a></p>' +
    '<p style="margin:0">' + (o.method === 'ship' ? '🛵 <b>Giao tận nơi:</b> ' + esc(o.address) : '🏠 <b>Tự đến quán lấy</b>') + '</p>' +
    '<p style="margin:0">⏰ <b>Giờ nhận:</b> ' + esc(o.time) + '</p>' +
    '<p style="margin:0 0 12px">🚚 <b>Ship:</b> ' + esc(ship) + '</p>' +
    '<div style="background:#fff8ea;border:1px dashed #ecd8b6;border-radius:10px;padding:10px 14px">' +
    items.map(esc).join('<br>') +
    '<hr style="border:0;border-top:1px dashed #ecd8b6"><b>Tạm tính: ' + money_(Number(o.total)) + '</b></div>' +
    (o.note ? '<p>📝 <b>Ghi chú:</b> ' + esc(o.note) + '</p>' : '') +
    '<p><a href="tel:' + esc(o.phone) + '" style="background:#4f7d32;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none">📞 Gọi khách</a> ' +
    '&nbsp;<a href="' + url + '">Mở bảng đơn hàng</a></p></div>';
  MailApp.sendEmail({
    to: notifyTo_(),
    subject: '🍲 Đơn mới ' + o.code + ' – ' + money_(Number(o.total)) + ' – ' + clean_(o.name, 40),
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
