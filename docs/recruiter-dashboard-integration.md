# Dashboard nhà tuyển dụng — tích hợp backend

## Phạm vi

Backend đã bổ sung trong commit `8af1cf6`, merge `564bd5b` (#80).

| Frontend/BFF | Gateway backend | Dữ liệu |
| --- | --- | --- |
| `GET /api/bff/recruiter/dashboard/summary` | `GET /api/v1/recruiter/dashboard/summary` | `totalApplications`, `reviewing`, `hired`, `rejected` |
| `GET /api/bff/recruiter/dashboard/application-trends?period=6m` | `GET /api/v1/recruiter/dashboard/application-trends?period=6m` | Kỳ, cách nhóm, múi giờ, cận thời gian, tổng hồ sơ và các bucket |

Client gọi service, hook TanStack Query, BFF rồi Gateway. BFF lấy token từ phiên
hiện tại và chỉ chuyển tiếp đến hai đường cố định; không nhận token/companyId từ
query. Backend xác định công ty theo người đăng nhập. Không thay dữ liệu lỗi bằng
mock hoặc số 0. Payload được kiểm tra schema, tổng bucket, thứ tự ngày và kỳ trả về.

## Cấu hình

Dùng `APPLICATION_DATA_MODE=real` cùng `BACKEND_API_URL` hiện có. Khi không đặt mode
riêng, kế thừa `DATA_MODE`. Không cần biến public, không đổi mode của các feature
khác. Mock dùng cùng contract, lọc hồ sơ theo công ty của phiên và dùng clock cố
định trong fixture. Không tự động fallback từ real sang mock.

## Ý nghĩa số liệu và giao diện

- Bốn thẻ luôn là toàn bộ thời gian, bao gồm hồ sơ đã rút. Đếm đơn ứng tuyển,
  không đếm ứng viên duy nhất; ba trạng thái chi tiết không bao phủ tổng hồ sơ.
- Biểu đồ đếm thời điểm nộp, không đếm thời điểm chuyển trạng thái. `1m` là tháng
  hiện tại theo ngày; `2m`, `3m`, `6m`, `1y` bao gồm tháng hiện tại và các tháng
  trước, nhóm theo tháng. `all` từ tháng đầu có hồ sơ đến hiện tại.
- Giờ Việt Nam; backend bổ sung bucket bằng 0. Dữ liệu Elasticsearch có độ trễ CDC.
- Bỏ lọc ngày tự do, lọc tin và chọn metric/interval cũ vì API mới không hỗ trợ.
- Không gọi ba API `/recruiter/stats/*` cũ từ dashboard. Các service cũ được giữ
  để bảo toàn contract/mock và các bài kiểm thử độc lập, không dùng trong trang mới.
- Danh sách vị trí đang tuyển tiếp tục dùng API recruiter jobs hiện có. Hồ sơ
  theo từng tin được mở qua trang Ứng viên; không gọi danh sách toàn cục mock cũ.
- API dashboard chưa cung cấp lịch phỏng vấn, phễu chuyển đổi, tỷ lệ tuyển hoặc
  xếp hạng tin; không dựng các số liệu này từ mẫu. Giao diện ghi rõ giới hạn đó.
- Khôi phục khối Lịch trình qua service lịch phỏng vấn hiện có, độc lập với hai
  API dashboard; lỗi nguồn lịch hiển thị riêng. Khối Bắt đầu tuyển dụng gồm cả
  Đăng tin tuyển dụng và Tìm ứng viên. Tiêu đề chart hiển thị tháng/năm hoặc
  khoảng tháng theo bucket API, cùng nhãn Theo ngày/Theo tháng.
- Có loading, empty, lỗi từng nguồn, thử lại, làm mới. Lỗi chart không làm mất
  summary; thay đổi kỳ không lọc summary. Cache tách theo tài khoản/công ty/kỳ.

## Kiểm chứng

- Contract lint pass (4 cảnh báo có sẵn); generated types được sinh bằng gen:api.
- Typecheck, lint, production build, 945 unit test pass. 10 test mới kiểm tra BFF:
  quyền, token, query, cô lập company, envelope, lỗi upstream, dữ liệu sai và mock.
- Playwright production với auth stub/mock: kiểm tra các kỳ, tổng quan không đổi,
  không gọi API cũ, lỗi riêng chart, phục hồi, dữ liệu rỗng, desktop và 375px.
- OpenAPI runtime trực tiếp tại application-service localhost:3005 trả HTTP 200
  và chứa cả hai endpoint mới. Đây chưa phải nghiệm thu GET dữ liệu doanh nghiệp
  thật qua BFF: chưa có phiên/tài khoản recruiter thật để đối chiếu số liệu trong
  lượt này. Không đăng ký tài khoản hoặc ghi dữ liệu nghiệp vụ lên backend thật.

Khi nghiệm thu thật, đăng nhập recruiter có công ty, so sánh bốn thẻ với summary,
so sánh tổng chart/bucket với trends cho từng kỳ, thử công ty rỗng và kiểm tra
không rò dữ liệu giữa hai tài khoản. Không tính kết quả mock là nghiệm thu thật.
