# Hướng dẫn: nhận đơn tự động vào Google Sheets + Gmail

Khi khách bấm **"Hoàn tất đơn"** trên web, đơn sẽ tự:
1. Ghi thành 1 dòng trong bảng Google Sheets (có cột **Trạng thái** để đánh dấu Mới / Đã gọi / Đang giao / Xong / Huỷ).
2. Gửi email **"🍲 Đơn mới CSP-xxxx – 120.000đ – Tên khách"** về Gmail (bật thông báo app Gmail trên điện thoại để nhận ngay).

3. Tự đo quãng đường từ quán tới khách và **gợi ý phí ship** ở cột **Ship** (có cả trong email).

Khách vẫn gọi xác nhận như cũ; quán nhìn cột Ship để báo phí.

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

## Phí ship tự tính

Dòng đầu cột **Ship** là `💰 TỔNG THU`: số tiền khách phải trả, đã gồm tiền món và ship. Bên dưới là phí ship:
- `🎁 FREESHIP (2,4km)`: đơn từ 100k và trong 3km.
- `🛵 Phí ship ~35.000đ (4,1km)`: chỉ riêng tiền ship, chưa gồm tiền món.
- `⚠️ Hỏi lại địa chỉ…`: Google không chắc địa chỉ. So dòng 📍 với địa chỉ khách ghi, hoặc bấm **🗺️ Xem đường**.

**Khách ghi sai địa chỉ?** Sửa ngay ô **Địa chỉ** trong bảng, vài giây sau phí ship tự tính lại.

**Đổi giá ship?** Mở trang **"Giá ship"** (tab phía dưới bảng) và sửa số. Đơn mới sẽ tính theo giá mới. Giá ban đầu: 20.000đ cho 2km đầu, mỗi km sau 7.000đ.

Đây là giá **ước tính**, không phải giá trực tiếp từ Grab/Ahamove: giờ cao điểm hoặc trời mưa app có thể lấy cao hơn.

**Đang dùng bản cũ, muốn cập nhật?**
1. Nếu đã điền `NOTIFY_EMAIL`, ghi lại email đó.
2. Mở bảng → **Tiện ích mở rộng → Apps Script**, thay toàn bộ mã bằng [`Code.gs`](apps-script/Code.gs) mới, điền lại `NOTIFY_EMAIL`, rồi **Lưu**.
3. Chọn hàm `setup` → **▶ Chạy** (cho phép nếu Google hỏi). Bảng sẽ có thêm trang "Giá ship".
4. **Triển khai → Quản lý triển khai → ✏️ → Phiên bản mới → Triển khai** (link giữ nguyên, không phải sửa web).

---

## Câu hỏi thường gặp

**Sau này đổi sang Gmail của chị?**
- Cách nhanh: trong `Code.gs` sửa `const NOTIFY_EMAIL = 'gmail-cua-chi@gmail.com';` → Lưu → **Triển khai → Quản lý triển khai → ✏️ → Phiên bản: Phiên bản mới → Triển khai** (link giữ nguyên). Đồng thời bấm **Chia sẻ** bảng tính cho chị với quyền *Người chỉnh sửa*.
- Cách gọn nhất: chị làm lại từ Bước 1 bằng Gmail của chị, rồi thay link ở Bước 5.

**Sửa Code.gs xong mà web không đổi?** Phải tạo *Phiên bản mới* như trên, chỉ Lưu thôi là chưa có hiệu lực.

**Giới hạn?** Gmail cá nhân gửi được khoảng 100 email/ngày – thừa cho quán. Bảng tính vẫn ghi đơn kể cả khi hết lượt email.

**Kiểm tra script còn chạy không?** Mở link `/exec` trên trình duyệt, thấy `"ok":true` là được.
