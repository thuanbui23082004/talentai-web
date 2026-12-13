# Lịch phỏng vấn nhà tuyển dụng

## Phạm vi và contract

Đối chiếu Swagger runtime `http://localhost:3005/v3/api-docs` ngày 12/12/2026.
Snapshot liên quan: `contracts/upstream/recruiter-interviews.openapi.json`.
Contract của trình duyệt nằm trong `contracts/openapi.yaml`; mọi request đi qua BFF.

| BFF | Backend qua Gateway |
| --- | --- |
| GET, POST `/recruiter/interviews` | GET, POST `/api/v1/recruiter/interviews` |
| GET, PATCH `/recruiter/interviews/{id}` | GET, PATCH `/api/v1/recruiter/interviews/{id}` |
| POST `/recruiter/interviews/{id}/send-invitation` | POST cùng đường dẫn backend |
| POST `/recruiter/interviews/{id}/cancel` | POST cùng đường dẫn backend |
| PUT `/recruiter/interviews/{id}/result` | PUT cùng đường dẫn backend |
| GET `/recruiter/interviews/{id}/history` | GET cùng đường dẫn backend |
| GET `/recruiter/applications/{id}/interviews` | GET cùng đường dẫn backend |

Dùng `APPLICATION_DATA_MODE`, kế thừa `DATA_MODE` khi không cấu hình riêng.
Real dùng `BACKEND_API_URL` qua Gateway. Không thêm URL public hoặc thay `.env.local`.
DTO của các endpoint này trả trực tiếp, không có envelope `success/data`.
Backend xác định công ty theo token; BFF không nhận `companyId` từ trình duyệt.

## Giao diện

Route `/recruiter/interviews` có danh sách theo ngày, lịch ngày, tuần và tháng.
Lịch tuần chia cột các buổi giao nhau; buổi qua nửa đêm xuất hiện ở cả hai ngày.
Lịch tháng tải đủ 42 ô, kể cả ngày đầu/cuối thuộc tháng liền kề.
Múi giờ hiển thị là Việt Nam. Form chuyển giờ địa phương sang UTC theo múi giờ được chọn.

Lịch nhỏ và các bộ lọc nằm ở sidebar, thu gọn trên mobile. Tìm kiếm tên ứng viên,
vị trí, vòng và người phỏng vấn chỉ trong khoảng đang xem, sau khi tải đủ phân trang.
Số lượng trạng thái cũng chỉ tính trong phạm vi đó. Bộ lọc/ngày/chế độ xem và chi tiết
lưu trong URL bằng native History API của Next, không tải lại server layout khi gõ tìm kiếm.

Drawer chi tiết hiển thị ứng viên, CV đã nộp, vị trí, vòng, ngày giờ, hình thức,
địa điểm/link họp, người phỏng vấn, lời nhắn, lý do hủy/từ chối, kết quả và audit.
Link CV dùng BFF/preview hiện có. Chỉ hiển thị Tham gia họp cho buổi scheduled,
accepted, online và liên kết HTTP(S) hợp lệ.

## Thao tác và quyền

- Đặt lịch từ trang lịch hoặc hồ sơ ứng viên có trạng thái shortlisted/interview_scheduled.
  Chọn vị trí rồi tải các ứng viên đủ điều kiện qua API danh sách theo tin.
- Khi chuyển hồ sơ sang `interview_scheduled` từ bảng kéo thả, menu hoặc chi tiết,
  mở `ScheduleFormDialog` với vị trí/ứng viên cố định, dùng avatar và email thật từ DTO.
  Dùng chung query hồ sơ theo tài khoản; không tải toàn bộ tin hoặc ứng viên để chọn lại.
  Luồng chi tiết cũ cũng mở cùng dialog sau khi đọc hồ sơ chuẩn theo ID.
- Không PATCH trạng thái riêng trước/sau khi đặt lịch. POST tạo lịch với
  `sendInvitation=true` thực hiện việc gửi và chuyển hồ sơ trong giao dịch backend.
  Đóng form, lưu nháp và lỗi tạo lịch không chuyển trạng thái. Form giữ nội dung khi lỗi.
- Sau phản hồi gửi thành công, cập nhật lịch ngay và đọc hồ sơ ở nền để lấy version thật.
  Nếu projection vẫn cũ, đọc tối đa hai lần nữa sau 500/1.500ms; không retry GET bị lỗi
  hay ghi lại thao tác. Cache giữ version mới hơn và tôn trọng trạng thái kết thúc
  được cập nhật đồng thời. Nếu chưa đồng bộ, báo thông tin để người dùng làm mới.
- Lưu nháp dùng `sendInvitation=false`; gửi ngay có bước kiểm tra lại thông tin.
- Chỉnh sửa, gửi lời mời, hủy và ghi kết quả gửi đúng `version` đã xem.
  Gửi lại chỉ dành cho draft/pending. Đổi lịch đã gửi yêu cầu ứng viên phản hồi lại.
- Hủy lịch bắt buộc lý do; không tự từ chối hồ sơ. Kết quả chỉ được ghi khi buổi
  accepted, chưa hủy và đã qua endTime; ghi chú là nội bộ, không tự đổi trạng thái hồ sơ.
- BFF kiểm tra session recruiter, CSRF/Origin cho mọi lần ghi, schema, UUID và query.
  Không retry ghi. Tạo lịch có Idempotency-Key để chống trùng khi kết quả mạng chưa rõ.
- Lỗi nghiệp vụ được ánh xạ tiếng Việt; không hiển thị lỗi SQL/nội dung lỗi thô.
  Khi xung đột giữ nội dung đang nhập; người dùng đọc lại phiên bản trước khi lưu lại.
- Sau mutation cập nhật cache theo tài khoản và các query hồ sơ/pipeline liên quan.
  Giữ snapshot đã được backend xác nhận khi projection CDC trả phiên bản cũ hoặc
  chưa nhìn thấy bản vừa tạo; nhận lại dữ liệu khi projection bắt kịp.

## Mock và kiểm chứng

Fixture `src/mocks/fixtures/recruiter-interviews.ts` có clock cố định và đủ trạng thái.
Mock lưu theo công ty, idempotency theo người thực hiện; kiểm tra quyền, phiên bản,
đủ điều kiện ứng viên, giao thời gian của cùng ứng viên và lịch sử thay đổi.
Nguồn thật không tự chuyển sang mock khi lỗi.

Lệnh kiểm tra:

```powershell
npm.cmd run contract:lint
npm.cmd run gen:api
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test -- --maxWorkers=2 --configLoader=native
npm.cmd run build
npm.cmd run test:e2e -- --config playwright.interviews.config.ts
```

E2E chạy production trên cổng 3100, auth stub riêng tại 3388 và fixture doanh nghiệp
được nạp bằng `tests/support/interview-workspace-preload.mjs`. Preload chỉ chuẩn bị
dữ liệu doanh nghiệp, không tạo session hay bỏ kiểm tra bearer token. Nó không nằm
trong lệnh dev/start hoặc module production. `PLAYWRIGHT_TEST=0` buộc dùng build
`.next` mới, tránh vô tình mở build `.next-e2e` cũ.

Đã kiểm tra Swagger thật và xác nhận cả Gateway 3000 lẫn application-service 3005
trả 401 cho truy vấn không đăng nhập. Các thao tác nghiệp vụ được kiểm tra bằng
auth stub/mock và test BFF. Chưa nghiệm thu tạo/sửa/gửi thư với tài khoản và hồ sơ
thật; không gửi lời mời hoặc email tới ứng viên thật trong lượt triển khai này.

Lượt kiểm tra cuối ngày 2026-12-12: typecheck, lint, build, 123 file / 1.020 unit
test và 6 E2E đều pass. Contract lint chỉ còn 4 cảnh báo có sẵn. Các ảnh E2E nằm
trong `tmp/interview-redesign/results/`, bao gồm desktop, tablet, mobile, lịch tuần
và drawer kết quả. Frontend ở cổng 5173 đã nạp production build mới, không dùng
preload kiểm thử. Đã đối chiếu cấu hình Gateway: prefix `/api/v1/recruiter` chuyển
đến application-service, sau các route riêng của công ty và tin tuyển dụng.
