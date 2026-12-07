# Giám sát hệ thống — phạm vi API

Đối chiếu ngày 07/12/2026 với wiring BFF và contract hiện tại.

| Phần giao diện | API frontend gọi | Nguồn ở chế độ thật | Tình trạng |
| --- | --- | --- | --- |
| Kết nối Gateway | `GET /api/bff/admin/monitoring/health` | Gateway `GET /health` | Đã nối |
| Kết nối Redis | Cùng snapshot health | Gateway `GET /health/ready`, trường `redis` | Đã nối, không có phép đo độ trễ Redis riêng |
| Nhật ký hệ thống | `GET /api/bff/admin/system-logs` | Chưa có adapter/backend tương ứng | Chỉ mock; real trả 503 |
| Cảnh báo bất thường | `GET /api/bff/admin/anomalies` | Chưa có adapter/backend tương ứng | Chỉ mock; real trả 503 |
| Xem xét cảnh báo | `PATCH /api/bff/admin/anomalies/{id}` | Chưa có adapter/backend tương ứng | Chỉ mock; real trả 503 |

Kiểm tra HTTP trực tiếp Gateway được cấu hình trong phiên này: `/health` trả 200,
`status=ok`; `/health/ready` trả 200, `status=ready`, `redis=up`. Đây là kiểm tra
hai nguồn trên; không phải nghiệm thu health của toàn bộ microservice hoặc nguồn
nhật ký/cảnh báo. Chưa thực hiện thao tác ghi với backend thật trong phiên này.

Giao diện hiển thị từng nguồn độc lập. Khi nguồn nhật ký/cảnh báo trả 503, hiển thị
thông báo chưa sẵn sàng, không dựng bộ lọc hoặc các ô số liệu thiếu dữ liệu. Bản
ghi rỗng khi tải thành công vẫn là trạng thái rỗng hợp lệ. Nút Làm mới kiểm tra lại
cả health, nhật ký và cảnh báo. Khi nguồn phục hồi, bộ lọc và số liệu xuất hiện lại.

Nguồn đối chiếu: `src/server/bff/handler.ts`,
`src/server/bff/admin/observability-service.ts`,
`src/server/bff/admin/integration-service.ts`,
`src/server/bff/admin/admin-monitoring-handler.ts` và các paths Admin Monitoring
trong `contracts/openapi.yaml`. Chưa bổ sung endpoint hoặc thay đổi contract.

Kiểm thử frontend: typecheck, lint, production build và 935 unit test pass. Ba
kịch bản Playwright chạy trên production build với auth stub và dữ liệu mock
pass: lọc/xem nhật ký và phục hồi sau lỗi; xem xét cảnh báo và kiểm tra nhật ký
quản trị; nguồn 503, làm mới health, ẩn số liệu/bộ lọc thiếu dữ liệu và phục hồi.
Đã kiểm tra ảnh desktop/mobile và không tràn ngang ở 360–375px. Các kịch bản
Playwright này không được tính là nghiệm thu nguồn nhật ký/cảnh báo thật.
