# Giám sát hệ thống — phạm vi API

Cập nhật ngày 17/12/2026 theo triển khai API Gateway + Elasticsearch mới (`gateway/src/openapi/admin-api.yaml`).

| Phần giao diện | API frontend gọi (BFF) | Nguồn ở chế độ thật (Gateway) | Tình trạng |
| --- | --- | --- | --- |
| Kết nối Gateway | `GET /api/bff/admin/monitoring/health` | Gateway `GET /health` | Đã nối |
| Kết nối Redis | Cùng snapshot health | Gateway `GET /health/ready`, trường `redis` | Đã nối, không có phép đo độ trễ Redis riêng |
| Nhật ký hệ thống | `GET /api/bff/admin/system-logs` | Gateway `GET /api/v1/admin/system-logs` | Đã nối (real + mock), lọc & phân trang server-side kèm `summary.byLevel` |
| Cảnh báo bất thường | `GET /api/bff/admin/anomalies` | Gateway `GET /api/v1/admin/anomalies` | Đã nối (real + mock), chỉ đọc, lọc & phân trang server-side kèm `summary.bySeverity` |
| Thống kê cảnh báo bất thường | `GET /api/bff/admin/anomalies/summary` | Gateway `GET /api/v1/admin/anomalies/summary` | Đã nối (real + mock), tổng hợp `bySeverity` và `byType` |

## Ghi chú kiến trúc & hành vi

- **Bỏ luồng xem xét/bỏ qua (`PATCH /admin/anomalies/{id}`):** Đồng bộ hoàn toàn theo backend chỉ đọc hiện tại (6 luật cửa sổ trượt: `AUTH_BRUTE_FORCE`, `UNAUTHORIZED_ADMIN_ACCESS`, `SERVER_ERROR_SPIKE`, `WEBHOOK_ANOMALY`, `RATE_LIMIT_ABUSE`, `SUSPICIOUS_4XX_BURST`).
- **Lọc & phân trang server-side:** FE truyền trực tiếp `level`, `service`, `category`, `statusCode`, `keyword`, `from`, `to`, `severity`, `type`, `page`, `pageSize`; BFF chuyển `page` (1-based) sang `page - 1` (0-based) và `pageSize` sang `size`, đồng thời unwrap `ServiceEnvelope { code, message, data }`.
- **An toàn lỗi & độc lập nguồn:** Khi nguồn nhật ký/cảnh báo trả `503` (Elasticsearch tạm gián đoạn) hoặc `404` (Gateway phiên bản cũ), BFF trả `503 SERVICE_UNAVAILABLE` không lộ thông điệp backend thô; UI hiển thị trạng thái chưa sẵn sàng độc lập với `GatewayHealthPanel` và cho phép kiểm tra lại từng nguồn.
- **Phân quyền:** Mọi request real đều xác thực phiên `ADMIN` qua `moderationContext` trước khi gọi Gateway; mock kiểm tra session admin qua `handleAdminRequest`.
