# Rà soát luồng phỏng vấn TalentAI

Phạm vi theo yêu cầu hiện tại: hoàn thiện luồng ứng viên/nhà tuyển dụng, giảm
request thừa, bố cục rõ ràng và dùng ảnh đại diện thực tế khi dữ liệu cung cấp.
Nghiệp vụ/API tiếp tục theo `contracts/openapi.yaml`; không thêm endpoint hoặc
quy tắc chuyển trạng thái hồ sơ ngoài contract.

## Luồng và các điểm kiểm soát

| Thao tác | Hành vi |
|---|---|
| Chọn vị trí → ứng viên | Chỉ hồ sơ đã sàng lọc hoặc đang phỏng vấn; đổi vị trí xóa ứng viên cũ, giữ ngày giờ |
| Lưu nháp | Ứng viên không thấy bản nháp; cùng payload thử lại dùng cùng Idempotency-Key |
| Chỉnh nội dung sau lỗi tạo | Payload mới dùng khóa mới; không tái sử dụng khóa của yêu cầu khác |
| Gửi lời mời | Dùng version đã quan sát, chuyển sang chờ phản hồi theo API |
| Ứng viên xác nhận/từ chối | Gửi version + invitationRevision, không tự chuyển trạng thái hồ sơ |
| Đổi thời gian/hình thức/địa điểm/vòng | API quyết định revision mới và yêu cầu ứng viên xác nhận lại |
| Xung đột phiên bản | Giữ dữ liệu nhập; tải bản mới và xác nhận đã kiểm tra trước khi gửi/hủy/sửa lại |
| Tải lại gặp lỗi | Giữ form đang mở và lý do/ghi chú; lỗi quyền 401/403/404 đóng dữ liệu riêng tư |
| Hủy lịch | Lý do bắt buộc; ứng viên không thể phản hồi sau khi lịch đã hủy |
| Ghi kết quả | Chỉ lịch đã xác nhận và đã kết thúc; giữ nguyên hành vi trạng thái hồ sơ hiện có |
| Ghi chú nội bộ | Chỉ phía nhà tuyển dụng; whitelist DTO ứng viên loại `resultNote` |
| Tham gia họp | URL HTTP/HTTPS hợp lệ, lịch online đã xác nhận và chưa kết thúc |

## Đường đi dữ liệu để review

`component → hook → service → apiClient → BFF → mock/Gateway`.

- `services/read-all-pages.ts`: metadata trang đầu, tối đa ba trang sau chạy song
  song trong mỗi collection; giữ thứ tự, truyền AbortSignal, không trả kết quả
  thiếu trang khi có lỗi. Hai nhóm ứng viên đủ điều kiện tải độc lập song song.
- `components/schedule-workspace.tsx`: hợp khoảng ngày của lịch tháng nhỏ và lịch
  chính để dùng một query. Lọc trạng thái/vị trí/từ khóa trong tập ngày đã tải;
  bộ lọc không tạo thêm request lịch. Dấu chấm tháng nhỏ không mất theo bộ lọc.
- `services/interview-identities.ts`: ảnh ứng viên lấy từ collection hồ sơ thuộc
  doanh nghiệp, logo lấy từ các hồ sơ ứng tuyển của chính ứng viên. Không gọi
  detail cho từng card. Cache theo vai trò/tài khoản trong 5 phút, lỗi ảnh không
  chặn thao tác lịch; nguồn chưa có ảnh thì dùng fallback của component Avatar.
- `hooks/use-schedule.ts`, `hooks/use-candidate-interviews.ts`: ghi snapshot đã
  xác nhận vào cache ngay, sau đó làm mới các query liên quan song song ở nền.
  Không chờ chuỗi GET xong mới đóng form; không tự retry mutation.
- `components/schedule-action-dialog.tsx`: tách xác nhận gửi/hủy, giữ version đã
  xem và nội dung lý do, kiểm tra lại rõ ràng khi bản ghi thay đổi.
- `components/schedule-form.tsx`: giữ dữ liệu khi đổi màn chọn hoặc khi lỗi;
  khóa tạo lịch theo payload, xử lý xung đột sửa lịch và khung giờ qua nửa đêm.
- `lib/api/interview-query-metadata.ts`: thông báo phỏng vấn làm mới query của đúng tài khoản; dùng cơ
  chế thông báo hiện có, không mở thêm polling lịch riêng.

Ở Danh sách có dữ liệu trong một trang, phần lịch nhà tuyển dụng có một request lịch,
một request vị trí và một request collection ảnh, khởi tạo độc lập. Phía ứng viên
có một request lịch và một request collection logo. Đây không bao gồm request
session/thông báo hoặc dữ liệu khác của layout chung. Ngày trống có thể tải thêm
query tìm lịch tiếp theo. Thứ tự và kiểm tra trùng lịch dùng thời điểm thực tế,
không so sánh chuỗi ISO khi API trả nhiều dạng UTC offset.

## Mock xuyên suốt và nghiệm thu

`server/bff/interviews/mock-store.ts` dùng cùng bản ghi giữa hai vai trò, ràng
buộc candidate ID lấy từ phiên. Bản nháp bị ẩn; phản hồi có lịch sử và actor thực;
đổi lịch bỏ lý do từ chối của revision cũ. Mốc nghiệp vụ mock dùng chung đồng hồ
xác định của fixture nhà tuyển dụng; kiểm thử có thể tiến thời gian để kiểm tra
ghi kết quả, không cần chờ thời gian thực. Các fixture minh họa riêng của ứng viên
vẫn được giữ để không thay đổi các trang demo hiện có.

Các ca mới nằm trong `tests/unit/interview-lifecycle.test.ts`,
`tests/unit/interview-pagination.test.ts` và
`tests/e2e/interview-flow-hardening.spec.ts`. Chạy bằng các script npm hiện có;
E2E dùng `playwright.interviews.config.ts` sau production build.

Kiểm thử mock không thay thế nghiệm thu backend có xác thực, email và hệ thống
thông báo thật. Không gửi lời mời hoặc phản hồi vào lịch thật trong lượt rà soát.

Build cuối đã pass typecheck, lint, production build, 126 file / 1.039 unit test
và 36 E2E. Frontend 5173 nạp build mới; các route lịch ứng viên/nhà tuyển dụng
trả HTTP 200 (không có phiên thì chuyển qua đăng nhập theo layout hiện có).
Bản xem trước tổng hợp: `artifacts/interview-flow/index.html`.

Giao diện dùng icon có chọn lọc: giữ điều hướng, tìm kiếm, lọc, sao chép, CV và
vào họp; badge trạng thái dùng chữ/màu, tiêu đề nhóm và nút đã rõ nghĩa không
thêm icon lặp. Các thay đổi được tách commit theo API/BFF, giao diện, kiểm thử
và tài liệu/ảnh; phần ngoài phỏng vấn trong workspace được giữ riêng.
