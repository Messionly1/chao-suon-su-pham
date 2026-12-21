# Hướng dẫn: nhận đơn tự động vào Google Sheets + Zalo

Khi khách bấm **"Hoàn tất đơn"** trên web, đơn sẽ tự:
1. Ghi thành 1 dòng trong bảng Google Sheets (có cột **Trạng thái** để đánh dấu Mới / Đã gọi / Đang giao / Xong / Huỷ).
2. Nhắn **Zalo** cho quán qua Zalo Bot: tên, SĐT, địa chỉ, món, tổng tiền. Nếu Zalo lỗi hoặc chưa kết nối, đơn được báo qua Gmail để không bị sót.
3. Tự đo quãng đường từ quán tới khách và **gợi ý phí ship** ở cột **Ship** (có cả trong tin Zalo).

Khách vẫn gọi xác nhận như cũ; quán nhìn cột Ship để báo phí.

---

## Bước 1. Tạo bảng tính
1. Đăng nhập tài khoản Google sẽ giữ bảng đơn, mở **https://sheets.new**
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
4. Kiểm tra: bảng tính có trang **"Đơn hàng"** với dòng tiêu đề đỏ, và Gmail nhận được email *"✅ Đã kết nối nhận đơn"* (Zalo sẽ kết nối ở phần dưới)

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

## Kết nối Zalo Bot

**1. Tạo bot** (làm trên điện thoại, miễn phí)
1. Mở Zalo, tìm **Zalo Bot Manager** → vào khung chat → menu **Tạo bot**.
2. Đặt tên bắt đầu bằng chữ "Bot", ví dụ `Bot Cháo Sườn` → **Tạo Bot**.
3. Zalo nhắn lại một dãy **Bot Token**. Đây là mật khẩu của bot: không gửi cho người lạ, không đưa lên GitHub.

**2. Dán token**
1. Mở bảng đơn → **Tiện ích mở rộng → Apps Script** (nếu đang dùng bản cũ thì cập nhật mã trước, xem bên dưới).
2. Bấm ⚙️ **Cài đặt dự án** ở cột trái → kéo xuống **Thuộc tính tập lệnh** → **Thêm thuộc tính tập lệnh**.
3. Thuộc tính: `ZALO_BOT_TOKEN`, Giá trị: dán token → **Lưu**.

**3. Kết nối Zalo của chị**
1. Quay lại phần **Trình chỉnh sửa** `<>`, chọn hàm `ketNoiZalo` → **▶ Chạy** (Google hỏi quyền thì cho phép).
2. Trong vòng 2 phút, chị mở khung chat với bot và nhắn: `ket noi`
3. Bot trả lời *"✅ Đã kết nối!"* là xong. Xem **Nhật ký thực thi** để chắc đúng tên chị.
4. Muốn thêm người nhận thì chạy lại `ketNoiZalo`. Lỡ kết nối nhầm thì chạy `xoaNguoiNhanZalo` rồi kết nối lại.

**4. Áp dụng cho web:** nếu vừa thay mã, bấm **Triển khai → Quản lý triển khai → ✏️ → Phiên bản mới → Triển khai**, rồi đặt thử 1 đơn trên web.

Nhớ bật thông báo Zalo và đừng tắt tiếng khung chat với bot.

---

## Phí ship tự tính

Dòng đầu cột **Ship** là `💰 TỔNG THU`: số tiền khách phải trả, đã gồm tiền món và ship. Bên dưới là phí ship:
- `🛵 Phí ship ~27.000đ (4,1km)`: chỉ riêng tiền ship, chưa gồm tiền món.
- `⚠️ Hỏi lại địa chỉ…`: Google không chắc địa chỉ. So dòng 📍 với địa chỉ khách ghi, hoặc bấm **🗺️ Xem đường**.

**Khách ghi sai địa chỉ?** Sửa ngay ô **Địa chỉ** trong bảng, vài giây sau phí ship tự tính lại.

**Đổi giá ship?** Mở trang **"Giá ship"** (tab phía dưới bảng) và sửa số. Đơn mới sẽ tính theo giá mới. Giá ban đầu tính theo GrabExpress Nhanh ở Hà Nội: 17.000đ cho 2km đầu (đã gồm phí dịch vụ), mỗi km sau 4.500đ.

Đây là giá **ước tính**, không phải giá trực tiếp từ Grab/Ahamove: giờ cao điểm hoặc trời mưa app có thể lấy cao hơn.

**Đang dùng bản cũ, muốn cập nhật?**
1. Nếu đã điền `NOTIFY_EMAIL`, ghi lại email đó.
2. Mở bảng → **Tiện ích mở rộng → Apps Script**, thay toàn bộ mã bằng [`Code.gs`](apps-script/Code.gs) mới, điền lại `NOTIFY_EMAIL`, rồi **Lưu**.
3. Chọn hàm `setup` → **▶ Chạy** (cho phép nếu Google hỏi). Bước này bắt buộc: bản mới cần thêm quyền để nhắn Zalo.
4. **Triển khai → Quản lý triển khai → ✏️ → Phiên bản mới → Triển khai** (link giữ nguyên, không phải sửa web).

---

## Câu hỏi thường gặp

**Đổi email dự phòng / giao bảng đơn cho chị?**
- Cách nhanh: trong `Code.gs` sửa `const NOTIFY_EMAIL = 'gmail-cua-chi@gmail.com';` → Lưu → **Triển khai → Quản lý triển khai → ✏️ → Phiên bản: Phiên bản mới → Triển khai** (link giữ nguyên). Đồng thời bấm **Chia sẻ** bảng tính cho chị với quyền *Người chỉnh sửa*.
- Cách gọn nhất: chị làm lại từ Bước 1 bằng Gmail của chị, rồi thay link ở Bước 5.

**Sửa Code.gs xong mà web không đổi?** Phải tạo *Phiên bản mới* như trên, chỉ Lưu thôi là chưa có hiệu lực.

**Giới hạn?** Gói Zalo Bot miễn phí cho gửi 3.000 tin/tháng; mỗi đơn tốn 1 tin cho mỗi người nhận. Hết lượt thì đơn tự chuyển sang báo qua email.

**Không thấy tin Zalo mà lại có email?** Trong Apps Script mở **Lượt thực thi** ở cột trái để xem Zalo báo lỗi gì. Thường do token đã đổi (dán lại `ZALO_BOT_TOKEN`) hoặc chưa kết nối (chạy lại `ketNoiZalo`).

**Kiểm tra script còn chạy không?** Mở link `/exec` trên trình duyệt, thấy `"ok":true` là được.
