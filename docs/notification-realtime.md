# Notification realtime

Luồng triển khai theo yêu cầu nối thông báo realtime; đây không phải yêu cầu SRS bổ sung.

```text
Notification Service → Redis fanout → /user/queue/notifications
                                      ↓ STOMP / WebSocket
                              Next.js BFF (cookie HttpOnly)
                                      ↓ SSE /notifications/stream
                              FE → invalidate list + unread count → REST
```

## Các file cần review

| File | Trách nhiệm |
| --- | --- |
| `src/server/bff/notifications/stomp-connection.ts` | Mở STOMP, gửi bearer phía server, subscribe queue cá nhân, lọc recipient, heartbeat và đóng socket. |
| `src/server/bff/notifications/stream.ts` | Xác thực session/origin, chờ STOMP kết nối rồi trả SSE, heartbeat HTTP, giới hạn tuổi kết nối và dọn tài nguyên. |
| `src/app/api/bff/notifications/stream/route.ts` | Ghép route Node.js với BFF. Không chứa logic nghiệp vụ. |
| `src/lib/api/event-stream.ts` | Đọc SSE theo chunk, hỗ trợ UTF-8/CRLF, giới hạn kích thước frame và hủy reader. |
| `src/features/notifications/services/notification-stream.ts` | Nhận stream qua API client hiện có, xử lý tín hiệu và reconnect có backoff. |
| `src/features/notifications/hooks/use-notification-realtime.ts` | Gộp sự kiện trong 150 ms, invalidate cache theo userId, đối soát REST mỗi 15 giây khi tab hiển thị, phát phản hồi khi có ID thông báo mới, cleanup khi đổi phiên. |
| `src/features/notifications/attention-store.ts` | Trạng thái hiệu ứng ngắn, dùng chung cho chuông desktop/mobile và tự dọn sau 2,4 giây. |
| `src/features/notifications/components/notification-bell.css` | Lắc chuông, vòng sáng và nhấn badge với số vòng hữu hạn; hỗ trợ reduced motion. |
| `src/features/notifications/components/notification-realtime.tsx` | Mount hook một lần dưới SessionProvider và QueryProvider trong `src/providers/index.tsx`. |

## Xác thực và vòng đời

- Access token nằm trong cookie HttpOnly. BFF xác minh session với Auth Service trước khi mở socket. Token chỉ xuất hiện trong STOMP CONNECT ở server.
- Browser không chọn upstream URL, recipient hoặc queue. BFF chỉ subscribe `/user/queue/notifications`, đối chiếu `recipientId` với user đã xác thực.
- SSE chỉ chứa `{"type":"notifications.changed"}`. Danh sách và số chưa đọc vẫn lấy qua REST hiện có, tránh hai nguồn dữ liệu hoặc ghi đè trạng thái đã đọc từ một message cũ.
- BFF gửi một tín hiệu sau mỗi lần kết nối để khôi phục các thông báo bị lỡ lúc offline. Không coi một kết nối là lịch sử sự kiện đầy đủ.
- Mỗi tab đã đăng nhập có một stream, độc lập số chuông desktop/mobile. Đăng xuất, đổi user hoặc unmount sẽ abort request và dọn timer. Các query key luôn có userId.
- STOMP không tự reconnect bằng token cũ. Khi socket đóng, HTTP stream đóng; service browser mở request mới qua API client có sẵn cơ chế refresh cookie.
- Browser reconnect với backoff 1, 2, 4… tối đa 30 giây. Lỗi 401/403 sau xử lý của API client dừng reconnect. Kết nối BFF xoay vòng sau 60 giây để xác thực phiên lại.
- Heartbeat STOMP 10 giây; heartbeat SSE 15 giây. Hook đối soát REST mỗi 15 giây khi tab hiển thị, kể cả lúc stream kết nối, để khôi phục sự kiện bị lỡ. Lỗi stream không vô hiệu hóa thao tác đọc/đánh dấu đã đọc.
- Sau ứng tuyển thành công, FE invalidate thêm cache thông báo của đúng user. Badge tải lại khi mount, lấy lại focus và mở chuông; luôn hiển thị số backend xác nhận.
- Một query lấy thông báo mới nhất giúp phân biệt lần tải đầu/reconnect với thông báo mới. Khi ID mới chưa đọc xuất hiện, hiện toast và hiệu ứng chuông ngắn. Không lắc lại vì đánh dấu đã đọc hoặc reconnect với cùng ID. Hiệu ứng dùng transform/opacity, không đổi bố cục và tắt khi người dùng chọn giảm chuyển động.
- Thông báo luôn dùng backend thật, kể cả `DATA_MODE=mock`, theo luồng thông báo hiện có. Ví dụ payload trong contract chỉ mô tả protocol; không phát thông báo giả cho người dùng.

## Đồng bộ trạng thái đọc

- Chuông và danh sách năm mục mới nhất dùng chung một truy vấn. Trường `unreadCount` của danh sách lấy trực tiếp từ dữ liệu hiện tại. BFF cũng dùng trường này cho `/notifications/unread-count` do số đếm riêng ở dịch vụ có thể còn trong cache.
- Sau khi đọc thành công một mục hoặc toàn bộ hộp thư, BroadcastChannel theo tài khoản báo cho tab khác tải lại qua REST. Tín hiệu không chứa nội dung thông báo. Khi có mạng trở lại hoặc quay về tab, trình duyệt đối soát ngay.
- Trang nhà tuyển dụng dùng chung QueryProvider với luồng cập nhật để chuông và hộp thông báo nhận thay đổi dù đang mở.
- Chạy `npm run test:admin-real -- tests/integration/notification-tabs-live.spec.ts` với `TALENTAI_FRONTEND_URL`, `QA_CANDIDATE_EMAIL`, `QA_RECRUITER_EMAIL` và `QA_PASSWORD` chung của hai tài khoản kiểm thử riêng. Đặt `QA_UNREAD_NOTIFICATION_ID` cho một thông báo chưa đọc trong mười mục gần nhất của ứng viên và `QA_RECRUITER_NOTIFICATION_ID` cho một phản hồi phỏng vấn chưa đọc trong năm mục gần nhất của nhà tuyển dụng. Mỗi bài kiểm tra đánh dấu đã đọc một thông báo chỉ định.

## Cấu hình chạy

- Node.js 22 trở lên để BFF có WebSocket native; dùng `@stomp/stompjs` ở server.
- `BACKEND_API_URL=http://localhost:3000/api/v1` → socket `ws://localhost:3000/ws/notifications`. HTTPS tự chuyển thành WSS.
- Gateway phải route WebSocket upgrade tới notification-service. Notification-service, Redis và Auth Service phải hoạt động; JWT phải thống nhất giữa các service.
- Reverse proxy của Next.js phải hỗ trợ response streaming và tắt buffering cho `/api/bff/notifications/stream`. BFF trả `X-Accel-Buffering: no`; proxy khác cần cấu hình tương đương.
- Không cần thêm biến `NEXT_PUBLIC_*`, không sửa backend API hoặc schema database. Contract SSE trong repo là endpoint riêng của BFF.

## Kiểm tra

Backend local cần một sửa wiring: `WebSocketConnectionRegistry` inject `@Lazy @Qualifier("notificationBrokerTaskScheduler") TaskScheduler`. Có hai bean scheduler sau khi cấu hình broker heartbeat; inject theo kiểu chung gây `NoUniqueBeanDefinitionException` khi STOMP CONNECT lên lịch hết hạn token, dù REST vẫn trả 200. Lỗi đã được tái hiện với hai scheduler trước khi sửa. Giữ `@Lazy` để tránh vòng phụ thuộc khi khởi động broker.

Đã kiểm tra quyền/origin, token không đi xuống browser, lọc recipient, handshake lỗi/timeout, cleanup/rotation, SSE phân mảnh/UTF-8, reconnect/backoff và dừng khi abort hoặc hết quyền. Các file test mới và fixture kiểm thử đã được bỏ theo yêu cầu để giữ diff tập trung vào code chức năng.

Kết quả local ngày 2026-12-03, trước khi bỏ các file test mới: 871 unit test FE pass, 3 test wiring/bảo mật STOMP backend pass; typecheck, lint và production build pass. Probe với tài khoản kiểm thử thật qua BFF nhận HTTP 200 `text/event-stream`, tín hiệu khởi đầu và heartbeat; không có credential trong stream, sau đó đóng kết nối và đăng xuất. Probe này kiểm tra kết nối và vòng đời; không tạo thông báo nghiệp vụ mới.

```powershell
npm.cmd run typecheck
npm.cmd run lint
```

Khi kiểm tra tích hợp, mở Network trên một trang đã đăng nhập: `/api/bff/notifications/stream` trả `text/event-stream`, có tín hiệu khởi đầu và heartbeat. Tạo thông báo cho tài khoản kiểm thử ở backend để kiểm tra badge/list cập nhật; đăng xuất để xác nhận stream đóng. Mất mạng rồi kết nối lại phải tải lại REST để khôi phục phần bị lỡ.

Phản hồi chuông đã kiểm tra trên build production bằng response mô phỏng chỉ trong browser: badge 1 → 2, hiện toast và lắc chuông, tự dừng hiệu ứng, không nhắc lại khi reconnect cùng ID; reduced motion tắt lắc nhưng vẫn cập nhật badge/toast. Không tạo ứng tuyển hay thông báo thật trong lượt kiểm tra UI này; không thêm file test vào diff.
