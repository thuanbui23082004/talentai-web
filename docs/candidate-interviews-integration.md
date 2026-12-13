# Phỏng vấn dành cho ứng viên

Nguồn API: nhóm “Phỏng vấn - Ứng viên” tại Application Service 3005, Swagger
được lưu tại `contracts/upstream/candidate-interviews.openapi.json`.
Yêu cầu giao diện và các điểm chèn được thực hiện theo task hiện tại, không gán
thêm yêu cầu cho SRS chưa có trong repo.

## Route giao diện

- `/candidate/interviews`: mặc định Danh sách, nhóm ngày; có Ngày/Tuần/Tháng,
  lịch tháng nhỏ, tìm vị trí/công ty/vòng và lọc trạng thái/doanh nghiệp.
- `/candidate/interviews/[interviewId]`: chi tiết mở trực tiếp/tải lại được;
  liên kết quay lại giữ trạng thái xem lịch qua `returnTo` giới hạn route.
- `CandidateUpcomingInterviews`: khối lịch sắp tới trên Tổng quan và lịch theo
  `applicationId` trên chi tiết hồ sơ. Ưu tiên lịch sắp diễn ra, rồi lịch sử gần nhất.
- Menu ứng viên có Lịch phỏng vấn. Thông báo `interview_*` mở đúng lịch khi có
  `data.interviewId` hợp lệ; trường hợp thiếu tham chiếu mở trang lịch.

## API và ranh giới dữ liệu

| Frontend/BFF | Upstream Gateway | Chức năng |
|---|---|---|
| `GET /api/bff/candidate/interviews` | `GET /api/v1/candidate/interviews` | Phân trang, lọc theo hồ sơ/vị trí/trạng thái/ngày/múi giờ |
| `GET /api/bff/candidate/interviews/{id}` | `GET /api/v1/candidate/interviews/{id}` | Chi tiết lời mời đã gửi |
| `POST /api/bff/candidate/interviews/{id}/respond` | `POST /api/v1/candidate/interviews/{id}/respond` | Xác nhận hoặc từ chối |

Frontend chỉ dùng `apiClient`; BFF lấy bearer token từ phiên, kiểm tra vai trò
ứng viên, CSRF/origin của POST, UUID, query và giới hạn nội dung. Dữ liệu real đi
qua Gateway theo `APPLICATION_DATA_MODE`, không fallback mock khi real lỗi.
Mọi response được kiểm tra qua whitelist của `CandidateInterview`; ghi chú nội
bộ `resultNote` và trường lạ không được trả ra browser. Bản nháp bị loại khỏi
danh sách, chi tiết bản nháp trả 404. Response private/no-store.

Contract cập nhật DTO ứng viên riêng, metadata phân trang, query theo Swagger,
`version` và `invitationRevision` bắt buộc trong `InterviewRespondRequest`, cùng
các mã lỗi `STALE_INVITATION`/`INTERVIEW_RESPONSE_CLOSED`. Generated types được
sinh bằng `npm run gen:api`. Không sửa trực tiếp generated file.

## Phản hồi và đồng bộ

- Form gửi đúng hai phiên bản đã quan sát, kèm Idempotency-Key ổn định cho cùng
  một lần gửi/thử lại. Mutation không tự retry khi lỗi mạng.
- 409 giữ lý do đang nhập. Người dùng tải lịch mới nhất, kiểm tra và xác nhận
  đã xem trước khi gửi lại bằng phiên bản mới; không tự chấp nhận một lịch đã đổi.
- API quyết định lời mời có còn nhận phản hồi. UI chỉ cung cấp phản hồi cho lịch
  đang chờ, chưa kết thúc, đã gửi; các lỗi trạng thái được hiển thị rõ.
- Phản hồi không tự chuyển trạng thái hồ sơ ứng tuyển. Mock cũng giữ nguyên hồ sơ.
- Cache theo user, giữ snapshot đã xác nhận có version mới hơn để tránh projection
  CDC cũ ghi đè. Lấy đủ các trang, không bỏ sót lời mời ở trang sau.
- Link tham gia chỉ hiện với lịch online đã xác nhận và chưa kết thúc, URL được
  kiểm tra HTTP/HTTPS. Tải file `.ics` dùng đúng thời điểm UTC của bản ghi, giữ
  nguyên thời lượng; nội dung escape và fold theo byte, không gồm ghi chú nội bộ.

## Kiểm chứng real và giới hạn

Đã đọc Swagger trực tiếp trên 3005. GET không xác thực tới cả Application Service
3005 và Gateway 3000 trả 401. Đây là kiểm chứng endpoint/bảo vệ phiên, không phải
nghiệm thu nghiệp vụ với tài khoản backend thật. Các luồng ghi, xung đột và UI
được kiểm thử bằng mock và upstream auth dành riêng cho E2E; không gửi phản hồi
vào lịch thật của người dùng. `.env.local` không bị thay đổi.

Fixture giao diện ứng viên lấy mốc 13/12/2026, có chờ phản hồi, xác nhận, từ chối,
hủy, hoàn thành và lời mời revision 2. Lịch được tạo bởi nhà tuyển dụng dùng chung
bản ghi và đồng hồ nghiệp vụ mock giữa hai vai trò, ràng buộc candidate ID trong
phiên. Các fixture minh họa riêng vẫn tách theo user; idempotency/version/revision
được kiểm tra. Chi tiết rà soát và tối ưu API: `docs/interview-flow-review.md`.
Bản xem trước nằm tại `artifacts/candidate-interviews/` và `artifacts/interview-flow/`.
