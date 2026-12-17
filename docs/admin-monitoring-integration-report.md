# Báo Cáo Cập Nhật Giám Sát Hệ Thống Admin Theo Backend (Frontend + BFF)

> **Ngày thực hiện:** 17/12/2026  
> **Phạm vi:** Đồng bộ hoàn toàn phân hệ Admin Monitoring (`Nhật ký hệ thống` và `Hoạt động bất thường`) theo 3 API mới của `api-gateway` (`GET /api/v1/admin/system-logs`, `GET /api/v1/admin/anomalies`, `GET /api/v1/admin/anomalies/summary`), chuyển sang chế độ **chỉ đọc** và **lọc/phân trang server-side**.

---

## 1. Các Chức Năng Đã Xây Dựng & Chỉnh Sửa

### 1.1. Đồng Bộ Contract OpenAPI & Generated Types
- Cập nhật `GET /admin/system-logs` với bộ lọc mới: `level` (`ERROR | WARN | INFO`), `service`, `category` (`AUTH | ADMIN | SECURITY | PAYMENT | SYSTEM`), `statusCode` (`100..599`), `keyword`, `from`, `to`, `page`, `pageSize`; response `SystemLogPage` có đầy đủ `items`, `meta`, `summary.byLevel`.
- Cập nhật `GET /admin/anomalies` với bộ lọc mới: `severity` (`HIGH | MEDIUM | LOW`), `type` (`AUTH_BRUTE_FORCE | UNAUTHORIZED_ADMIN_ACCESS | SERVER_ERROR_SPIKE | WEBHOOK_ANOMALY | RATE_LIMIT_ABUSE | SUSPICIOUS_4XX_BURST`), `service`, `keyword`, `from`, `to`, `page`, `pageSize`; response `AnomalyPage` có `items`, `meta`, `summary.bySeverity`.
- Bổ sung `GET /admin/anomalies/summary` (`service`, `from`, `to`) trả `AnomalySummary` (`total`, `bySeverity`, `byType`).
- Loại bỏ `PATCH /admin/anomalies/{anomalyId}` và `AnomalyUpdateRequest` theo đặc tả backend chỉ đọc.
- Bổ sung 3 file ví dụ trong `contracts/examples/` và sinh lại `src/lib/api/generated/schema.d.ts` bằng `npm run gen:api`.

### 1.2. BFF Real Adapter & Mock Adapter
- **Real Adapter (`monitoring-service.ts`):**
  - Kiểm tra phiên & quyền `ADMIN` qua `moderationContext` (chỉ bật khi `ADMIN_DATA_MODE ?? DATA_MODE === 'real'`).
  - Kiểm tra chặt query params (chặn tham số trùng lặp, kiểm tra `from <= to`, `statusCode 100..599`, enum hợp lệ) trước khi gọi upstream.
  - Ánh xạ phân trang `1`-based (`page`, `pageSize`) sang `0`-based (`page = page - 1`, `size = pageSize`) của API Gateway.
  - Unwrap `{ success: true, data }` (định dạng runtime thực tế của API Gateway, đồng thời tương thích `{ code: 200, message, data }`), làm tròn `durationMs` nếu là số thực, chuẩn hóa các trường nullable (`actorId`, `actorRole`, `correlationId`) và mặc định `0` cho các bucket tổng hợp còn trống.
  - Ánh xạ lỗi upstream an toàn (`400 -> 422`, `404/503 -> 503 SERVICE_UNAVAILABLE`), không làm lộ thông điệp lỗi thô.
- **Mock Adapter (`admin-monitoring-handler.ts`) & Fixtures (`admin-monitoring.ts`):**
  - Hỗ trợ đủ 3 endpoint `GET`, lọc & phân trang giống hệt backend, tính `summary.byLevel`, `summary.bySeverity`, `byType`, hỗ trợ `x-mock-scenario: empty`.
- **Cấu hình tích hợp (`integration-service.ts` & `handler.ts`):**
  - Định tuyến `/api/bff/admin/system-logs`, `/api/bff/admin/anomalies`, `/api/bff/admin/anomalies/summary` sang `handleAdminMonitoringService` khi chạy real.
  - Cập nhật mô tả vùng `monitoring` trong `adminIntegration()`.

### 1.3. Giao Diện Admin Monitoring (Server-Side)
- Chuyển `AdminMonitoring` sang lọc & phân trang **server-side** với debounce `250ms` cho các ô nhập (`keyword`, `service`, `statusCode`), giữ dữ liệu trang cũ khi đang chuyển trang (`keepPreviousData`) và inline validation (`from <= to`, `statusCode 100..599`).
- Hiển thị thẻ thống kê tổng hợp trực tiếp từ máy chủ (`ERROR`, `WARN`, `INFO`, `HIGH`, `MEDIUM`, `LOW`).
- Bổ sung dải chip phân bố cảnh báo theo loại (`byType` từ `/admin/anomalies/summary`), hỗ trợ bấm để lọc nhanh theo từng loại bất thường.
- Cập nhật bảng Nhật ký hệ thống (hiển thị `method`, `path`, `statusCode`, `durationMs`, `category`, `service`, `level`) và bảng Hoạt động bất thường (`type`, `severity`, `service`, `sourceIp`, `occurrenceCount / windowSeconds`).
- Cập nhật hộp thoại chi tiết cho cả hai loại bản ghi ở chế độ chỉ đọc (bỏ form xem xét cũ; hiển thị liên kết tới `/admin/users/{actorId}` khi `actorId` là UUID hợp lệ).
- Giữ nguyên sự độc lập với `GatewayHealthPanel` và cơ chế hiển thị trạng thái chưa sẵn sàng khi nguồn trả `503`.

---

## 2. Danh Sách Tệp & Vị Trí Hàm Đã Tạo / Chỉnh Sửa

| STT | Tệp | Hàm / Thành phần | Mô tả |
| :---: | :--- | :--- | :--- |
| **1** | [`contracts/openapi.yaml`](../contracts/openapi.yaml) | `paths` (`/admin/system-logs`, `/admin/anomalies`, `/admin/anomalies/summary`), `components.schemas` (`SystemLog*`, `Anomaly*`) | Đồng bộ đặc tả OpenAPI BFF theo API Gateway mới; bỏ `PATCH /admin/anomalies/{anomalyId}`. |
| **2** | [`contracts/examples/admin-system-logs.json`](../contracts/examples/admin-system-logs.json), [`admin-anomalies.json`](../contracts/examples/admin-anomalies.json), [`admin-anomalies-summary.json`](../contracts/examples/admin-anomalies-summary.json) | Ví dụ JSON | Thêm dữ liệu ví dụ chuẩn khớp với OpenAPI contract. |
| **3** | [`src/lib/api/generated/schema.d.ts`](../src/lib/api/generated/schema.d.ts) | Auto-generated via `npm run gen:api` | Sinh lại TypeScript types cho các endpoint và schema mới. |
| **4** | [`src/server/bff/admin/monitoring-service.ts`](../src/server/bff/admin/monitoring-service.ts) | `isAdminMonitoringRequest`, `handleAdminMonitoringService`, `mapSystemLog`, `mapAnomalyAlert`, `serviceData` | Adapter BFF chế độ real gọi API Gateway (`/api/v1/admin/system-logs`, `/anomalies`, `/anomalies/summary`). |
| **5** | [`src/server/bff/admin/moderation-upstream.ts`](../src/server/bff/admin/moderation-upstream.ts) | `moderationContext` (L36) | Ánh xạ `404` từ Gateway cũ ở `system-logs`/`anomalies` sang `503`. |
| **6** | [`src/server/bff/handler.ts`](../src/server/bff/handler.ts) | `handleBffRequest` (L3, L81–L82) | Định tuyến 3 endpoint monitoring sang `handleAdminMonitoringService` khi `ADMIN_DATA_MODE=real`. |
| **7** | [`src/server/bff/admin/integration-service.ts`](../src/server/bff/admin/integration-service.ts) | `adminIntegration` (L26) | Cập nhật thông điệp trạng thái tích hợp của vùng `monitoring`. |
| **8** | [`src/server/bff/admin/admin-monitoring-handler.ts`](../src/server/bff/admin/admin-monitoring-handler.ts) | `handleAdminMonitoring`, `hasDuplicateParams` | Mock BFF hỗ trợ đầy đủ 3 endpoint `GET`, lọc, phân trang và `summary`. |
| **9** | [`src/server/bff/admin/admin-handler.ts`](../src/server/bff/admin/admin-handler.ts) | `handleAdminRequest` (L104) | Cập nhật lời gọi `handleAdminMonitoring(request, path)`. |
| **10** | [`src/mocks/fixtures/admin-monitoring.ts`](../src/mocks/fixtures/admin-monitoring.ts) | `mockSystemLogs`, `mockAnomalies` | Fixture deterministic đúng kiểu generated phủ đủ enum level, category, severity và 6 loại bất thường. |
| **11** | [`src/features/admin/schemas/monitoring.ts`](../src/features/admin/schemas/monitoring.ts) | `systemLogSchema`, `systemLogPageSchema`, `anomalyAlertSchema`, `anomalyPageSchema`, `anomalySummarySchema`, `*QuerySchema` | Schema Zod và re-export types từ generated schema. |
| **12** | [`src/features/admin/monitoring-rules.ts`](../src/features/admin/monitoring-rules.ts) | `monitoringDateRangeSchema`, `monitoringStatusCodeInputSchema`, `buildSystemLogQuery`, `buildAnomalyQuery`, `buildAnomalySummaryQuery`, `toStartOfDayIso`, `toEndOfDayIso`, `isUuidActor` | Quy tắc kiểm tra bộ lọc client-side và tạo query server-side theo múi giờ `+07:00`. |
| **13** | [`src/features/admin/query-keys.ts`](../src/features/admin/query-keys.ts) | `adminKeys.systemLogs`, `adminKeys.anomalies`, `adminKeys.anomaliesSummary` | Query key factory theo tham số lọc/phân trang server-side. |
| **14** | [`src/features/admin/services/monitoring.ts`](../src/features/admin/services/monitoring.ts) | `getSystemLogs`, `getAnomalies`, `getAnomaliesSummary` | Service gọi `/api/bff/admin/*` qua `apiClient` (server-side query). |
| **15** | [`src/features/admin/monitoring-messages.ts`](../src/features/admin/monitoring-messages.ts) | `adminMonitoringMessages` | Bản dịch tiếng Việt cho toàn bộ enum mới, bộ lọc, bảng và hộp thoại chi tiết. |
| **16** | [`src/features/admin/components/system/admin-monitoring.tsx`](../src/features/admin/components/system/admin-monitoring.tsx) | `AdminMonitoring`, `MonitoringBadge`, `StatusCodeBadge`, `SystemLogDetailDialog`, `AnomalyDetailDialog` | Giao diện giám sát hệ thống server-side, thống kê `byLevel`/`bySeverity`/`byType` và chi tiết chỉ đọc. |
| **17** | [`src/features/admin/components/system/admin-monitoring.css`](../src/features/admin/components/system/admin-monitoring.css) | `.admin-monitoring-type-*`, `.admin-monitoring-endpoint`, `.admin-badge.warning` | Style chip phân bố loại bất thường, cột method/path và màu cảnh báo từ design token. |
| **18** | [`tests/unit/admin-monitoring.test.ts`](../tests/unit/admin-monitoring.test.ts) | 6 unit/integration tests | Kiểm thử schema, query builder, mock BFF và real BFF adapter (bao gồm RBAC, 0-based paging, mapping lỗi 400/404/503). |
| **19** | [`tests/unit/admin-integration-service.test.ts`](../tests/unit/admin-integration-service.test.ts) | Test real dispatch | Bổ sung kiểm tra `system-logs`, `anomalies`, `anomalies/summary` gọi upstream ở chế độ real. |
| **20** | [`tests/e2e/admin-monitoring.spec.ts`](../tests/e2e/admin-monitoring.spec.ts) | 3 E2E Playwright specs | Cập nhật kịch bản lọc server-side, chip `byType`, chi tiết chỉ đọc, lỗi 500/503 và responsive 360–375px. |
| **21** | [`docs/admin-monitoring-api-status.md`](admin-monitoring-api-status.md), [`docs/project-status.md`](project-status.md) | Tài liệu trạng thái API & dự án | Ghi nhận đã nối đủ 3 nguồn monitoring mới. |

---

## 3. Kết Quả Kiểm Thử

- **`npm run contract:lint`:** Pass (0 errors, 4 warnings sẵn có của repo).
- **`npm run gen:api`:** Pass.
- **`npm run typecheck`:** Pass (0 errors).
- **`npm run lint`:** Pass (0 errors, 4 warnings sẵn có tại `.github/modernize`).
- **`npm run test`:** **117/117 test files passed, 981/981 tests passed**.
- **`npm run build`:** Pass (Turbopack production build, 58/58 static pages).
