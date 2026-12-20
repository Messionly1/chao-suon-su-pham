# Hướng dẫn: nhận đơn tự động vào Google Sheets + Gmail

Khi khách bấm **"Hoàn tất đơn"** trên web, đơn sẽ tự:
1. Ghi thành 1 dòng trong bảng Google Sheets (có cột **Trạng thái** để đánh dấu Mới / Đã gọi / Đang giao / Xong / Huỷ).
2. Gửi email **"🍲 Đơn mới CSP-xxxx – 120.000đ – Tên khách"** về Gmail (bật thông báo app Gmail trên điện thoại để nhận ngay).

Bước khách gọi xác nhận và quán báo phí ship vẫn giữ nguyên.

---

## Bước 1. Tạo bảng tính
1. Đăng nhập Gmail sẽ dùng để nhận đơn, mở **https://sheets.new**
2. Đặt tên bảng (góc trên bên trái), ví dụ: `Đơn hàng Cháo Sườn Sư Phạm`

## Bước 2. Dán mã
1. Trên menu bảng tính chọn **Tiện ích mở rộng → Apps Script**
2. Xoá hết đoạn `function myFunction() {...}` có sẵn
3. Mở file [`apps-script/Code.gs`](apps-script/Code.gs), copy **toàn bộ** rồi dán vào
4. Bấm biểu tượng 💾 **Lưu** (hoặc Ctrl + S)

## Bước 3. Chạy thử & cấp quyền
1. Trên thanh công cụ, ô chọn hàm đang là `setup` → bấm **▶ Chạy**
2. Google hỏi quyền → **Xem xét quyền** → chọn tài khoản Gmail của bạn
3. Hiện cảnh báo *"Google chưa xác minh ứng dụng này"* (vì đây là script tự viết) → bấm **Nâng cao** → **Đi tới … (không an toàn)** → **Cho phép**
4. Kiểm tra: bảng tính có trang **"Đơn hàng"** với dòng tiêu đề đỏ, và Gmail nhận được email *"✅ Đã kết nối nhận đơn"*

## Bước 4. Triển khai thành ứng dụng web
1. Góc trên bên phải: **Triển khai → Tùy chọn triển khai mới**
2. Bấm biểu tượng ⚙️ cạnh "Chọn loại" → **Ứng dụng web**
3. Điền:
   - Mô tả: `v1`
   - Thực thi với tư cách: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**
4. Bấm **Triển khai** → copy **URL ứng dụng web** (dạng `https://script.google.com/macros/s/AKfy.../exec`)

## Bước 5. Gắn link vào web
Mở `assets/js/menu.js`, dán link vào dòng:
```js
orderEndpoint: 'https://script.google.com/macros/s/AKfy.../exec',
```
rồi đẩy lên GitHub (hoặc gửi link cho người làm web).

---

## Câu hỏi thường gặp

**Sau này đổi sang Gmail của chị?**
- Cách nhanh: trong `Code.gs` sửa `const NOTIFY_EMAIL = 'gmail-cua-chi@gmail.com';` → Lưu → **Triển khai → Quản lý triển khai → ✏️ → Phiên bản: Phiên bản mới → Triển khai** (link giữ nguyên). Đồng thời bấm **Chia sẻ** bảng tính cho chị với quyền *Người chỉnh sửa*.
- Cách gọn nhất: chị làm lại từ Bước 1 bằng Gmail của chị, rồi thay link ở Bước 5.

**Sửa Code.gs xong mà web không đổi?** Phải tạo *Phiên bản mới* như trên, chỉ Lưu thôi là chưa có hiệu lực.

**Giới hạn?** Gmail cá nhân gửi được khoảng 100 email/ngày – thừa cho quán. Bảng tính vẫn ghi đơn kể cả khi hết lượt email.

**Kiểm tra script còn chạy không?** Mở link `/exec` trên trình duyệt, thấy `"ok":true` là được.
