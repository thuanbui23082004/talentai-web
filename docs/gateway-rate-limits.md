# Chẩn đoán 429, 503 và React #441

## Nguyên nhân đã kiểm tra ngày 01/12/2026

Gateway tại `BACKEND_API_URL` trả header `RateLimit-Limit: 100`,
`RateLimit-Remaining: 0`, `RateLimit-Policy: 100;w=60`.
Code backend `gateway/src/index.js` gắn `express-rate-limit` lên toàn bộ `/api/`,
mặc định 100 request mỗi 60 giây theo IP.

Nhiều request backend của web xuất phát từ cùng BFF nên có thể chung một IP.
Trước bản sửa, một lần chuyển trang có xác thực proxy, guard server và các request dữ liệu.
Prefetch các menu khiến route chưa mở cũng có thể phát sinh request.
Vì vậy giới hạn gateway không tương đương số lần người dùng chuyển trang.

Trước bản sửa, adapter việc làm/công ty công khai đổi 429 thành 503.
Guard công ty ném lỗi chung khi dịch vụ trả 503; xác thực có thể bị giới hạn
giữa proxy và render. Lỗi không được xử lý trong Server Components sẽ hiện mã
[React #441](https://react.dev/errors/441) ở production; mã này không xác định
riêng nguyên nhân gốc, cần đối chiếu log và status upstream.

## Các thay đổi ở frontend/BFF

- Tắt prefetch nền trên menu recruiter và candidate. Kiểm tra session phía server vẫn giữ nguyên.
- Bỏ HTTP `/auth/me` ở proxy; chỉ refresh nếu thiếu access cookie. Guard vẫn kiểm tra
  danh tính/quyền trên server, chia sẻ kết quả trong cùng render. Mỗi API độc lập
  vẫn có kiểm tra riêng; không tin cookie hoặc cache danh tính giữa request.
- Bỏ `/me` trước mỗi thao tác ghi của client. Chuẩn bị CSRF và refresh nếu thiếu
  access cookie, rồi gửi thao tác đúng một lần để BFF xác thực/kiểm tra quyền.
- Gộp các GET công khai cùng URL đang chạy; dùng Next Data Cache cho danh mục 5 phút,
  danh sách công khai 10 giây. Chỉ gửi `Accept`, không gửi cookie/token vào helper này.
- Chi tiết tin/công ty vẫn `no-store`; kiểm tra tin đã đóng khi chia sẻ vẫn đọc mới.
- Giữ status 429 và `Retry-After` của gateway thay vì báo thành 503. Không retry 429.
- Client `/me` tôn trọng thời gian chờ, không lặp request xác thực trong thời gian đó;
  không đăng xuất hoặc tự xóa cookie. Đăng nhập lại thành công xóa cooldown cũ.
- Guard session và công ty chuyển sang trang phục hồi khi gặp 429/5xx, giữ đường dẫn
  và bộ lọc; không cấp quyền truy cập khi không xác thực được và không cache danh tính thành công giữa request.

Cache công khai chỉ giữ phản hồi thành công theo Next Data Cache. Danh sách có thể
chậm cập nhật tối đa 10 giây; dữ liệu riêng và request ghi không dùng cache này.

## Cấu hình gateway khi demo nhiều trang

Thay đổi ở web không tăng được hạn mức gateway đang chạy. Với môi trường demo local,
có thể cấu hình gateway riêng:

```dotenv
GATEWAY_RATE_LIMIT_WINDOW_MS=60000
GATEWAY_RATE_LIMIT_MAX=1000
```

Đây là biến của **backend gateway**, không phải `.env.local` của Next.js.
Compose/container phải truyền hai biến này vào gateway và tạo lại container nếu
thay đổi môi trường. Kiểm tra header phản hồi sau khi khởi động để xác nhận cấu hình
đã có hiệu lực. Không tắt rate limiter hoặc tin `X-Forwarded-For` do client tự gửi.

Khi triển khai nhiều người dùng, backend cần thiết kế quota theo danh tính đã được
xác thực và nhóm endpoint; không chỉ tăng một quota IP chung cho mọi request BFF.
Repository web không tự sửa hoặc khởi động lại gateway ngoài workspace.

## Kiểm tra bản sửa

Typecheck, lint và production build đạt. Unit test và sáu E2E Chromium đạt,
gồm kiểm tra số request, quyền thay đổi giữa các request, token giả, refresh cookie
bị thiếu, cập nhật avatar, chia sẻ tin và auth bị giới hạn khi guard render.
Đo trực tiếp trên production test: request HTML `/recruiter/jobs` chỉ gọi
`/auth/me` một lần, chia sẻ giữa các guard, thay vì proxy + guard. Đây là số đo
riêng request render, không phải tổng request của mọi API client tải sau đó.
Luồng bị giới hạn chuyển đúng sang trang phục hồi, giữ cookie và URL/bộ lọc,
không xuất hiện lỗi React trên trang.

Nếu đang chạy bản production bằng `npm run start`, cần dừng tiến trình web cũ,
build lại rồi khởi động lại để sử dụng code mới. Khi dùng `npm run dev`, lưu ý
khởi động lại nếu đã thay biến môi trường. Bản build kiểm thử dùng `.next-e2e`
để không ghi đè bản `.next` đang phục vụ phiên làm việc của người dùng.
