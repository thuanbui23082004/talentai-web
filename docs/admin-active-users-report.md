# Báo Cáo Triển Khai Widget Người Dùng Đang Hoạt Động (CCU) — Admin Dashboard

> **Ngày thực hiện:** 18/12/2026  
> **Phạm vi:** Tích hợp `GET /api/v1/admin/active-users` qua BFF `GET /api/bff/admin/active-users` và hiển thị widget CCU 4 KPI card trên trang **Admin Dashboard** (`/admin/dashboard`).

---

## 1. Các Chức Năng Đã Xây Dựng

### 1.1. Contract & BFF (`GET /api/bff/admin/active-users`)
- Bổ sung endpoint `GET /admin/active-users` và schema `ActiveWindowCount`, `ActiveUsersData` vào `contracts/openapi.yaml`, ví dụ `contracts/examples/admin-active-users.json` và sinh lại `src/lib/api/generated/schema.d.ts`.
- Đặt `export const dynamic = "force-dynamic"` tại catch-all BFF route (`src/app/api/bff/[...path]/route.ts`) kết hợp `cache: 'no-store'` và `Cache-Control: private, no-store` để Next.js không cache số liệu CCU cũ.
- Adapter real (`active-users-service.ts`): xác thực phiên `ADMIN`, từ chối query params (`422`) và method ngoài `GET` (`405`), chuyển tiếp `Authorization: Bearer <accessToken>` tới `GET /api/v1/admin/active-users`, unwrap `{ success: true, data }`, giữ header `Retry-After` (giới hạn an toàn `5..300s`) khi Gateway trả `429`, và trả `503` an toàn không lộ thông điệp nội bộ khi Redis/Gateway gián đoạn.
- Adapter mock (`admin-monitoring-handler.ts` + `mockActiveUsers`): trả dữ liệu mẫu khớp contract, hỗ trợ kịch bản `x-mock-scenario: empty` (`enabled: false`).

### 1.2. Widget CCU trên Admin Dashboard (`ActiveUsersWidget`)
- **4 KPI card** trong một khối nổi bật ngay dưới 3 thẻ tổng quan:
  1. **Đang hoạt động** (`total`) — số lớn nhất kèm chấm xanh nhịp thở (`live`).
  2. **Đã đăng nhập** (`authenticated`) — số user đã xác thực riêng biệt.
  3. **Khách** (`guests`) — số IP khách vãng lai riêng biệt.
  4. **Request đang xử lý** (`inFlightRequests`) — chỉ báo tải tức thời của API Gateway.
- **Bộ chuyển cửa sổ:** `1 phút` | `5 phút` (mặc định) | `15 phút`.
- **Metadata & Tooltip:** Hiển thị `Cập nhật lúc HH:mm:ss` theo giờ Việt Nam (`Asia/Ho_Chi_Minh`) và nút thông tin kèm giải thích cách tính CCU (Web & Mobile, cập nhật mỗi 15 giây).
- **Polling an toàn rate-limit:**
  - Tự động cập nhật mỗi **20 giây** (`30 giây` khi `enabled === false`), tạm dừng khi ẩn tab (`refetchIntervalInBackground: false`).
  - Nút **Làm mới** thủ công có khóa chờ **3 giây** sau khi bấm để tránh spam click.
- **Đủ 5 trạng thái:**
  - `200 & enabled === true`: hiển thị số liệu bình thường + chấm xanh.
  - `200 & enabled === false`: hiển thị badge `"Theo dõi CCU đang tạm tắt"`.
  - `401 / 403`: dừng polling, hiển thị thông báo hết phiên + liên kết đăng nhập lại.
  - `429`: tự động tạm dừng polling đúng theo `Retry-After` (giây) + hiển thị cảnh báo nhẹ, giữ số liệu cũ.
  - `503`: giữ số liệu gần nhất (nếu có) + cảnh báo nhẹ Redis gián đoạn; không làm lỗi các khối khác của Dashboard.

---

## 2. Danh Sách Tệp & Vị Trí Hàm Đã Tạo / Chỉnh Sửa

| STT | Tệp | Hàm / Thành phần | Mô tả |
| :---: | :--- | :--- | :--- |
| **1** | [`contracts/openapi.yaml`](../contracts/openapi.yaml) | `paths['/admin/active-users']`, `ActiveWindowCount`, `ActiveUsersData` | Khai báo contract OpenAPI cho CCU. |
| **2** | [`contracts/examples/admin-active-users.json`](../contracts/examples/admin-active-users.json) | Ví dụ JSON | Dữ liệu ví dụ khớp schema. |
| **3** | [`src/lib/api/generated/schema.d.ts`](../src/lib/api/generated/schema.d.ts) | Auto-generated via `npm run gen:api` | Sinh lại TypeScript types. |
| **4** | [`src/app/api/bff/[...path]/route.ts`](../src/app/api/bff/%5B...path%5D/route.ts) | `dynamic = "force-dynamic"` | Ngăn Next.js cache các route BFF động. |
| **5** | [`src/server/bff/admin/active-users-service.ts`](../src/server/bff/admin/active-users-service.ts) | `isAdminActiveUsersRequest`, `handleAdminActiveUsers`, `parseRetryAfterSeconds` | Adapter BFF real gọi Gateway `/api/v1/admin/active-users` (`no-store`, `Retry-After`, RBAC `ADMIN`). |
| **6** | [`src/server/bff/handler.ts`](../src/server/bff/handler.ts) | `handleBffRequest` | Định tuyến `/api/bff/admin/active-users` sang `handleAdminActiveUsers` khi chạy real. |
| **7** | [`src/mocks/fixtures/admin-monitoring.ts`](../src/mocks/fixtures/admin-monitoring.ts) | `mockActiveUsers` | Fixture mẫu cho chế độ mock. |
| **8** | [`src/server/bff/admin/admin-monitoring-handler.ts`](../src/server/bff/admin/admin-monitoring-handler.ts) | `handleAdminMonitoring` | Xử lý mock `GET admin/active-users` và kịch bản `enabled: false`. |
| **9** | [`src/features/admin/schemas/active-users.ts`](../src/features/admin/schemas/active-users.ts) | `activeWindowCountSchema`, `activeUsersDataSchema`, `activeWindowKeys` | Schema Zod và re-export types từ OpenAPI. |
| **10** | [`src/features/admin/services/active-users.ts`](../src/features/admin/services/active-users.ts) | `getActiveUsers`, `ActiveUsersError`, `parseClientRetryAfter` | Service gọi `/admin/active-users` (`cache: 'no-store'`), trích xuất `Retry-After` khi gặp `429`. |
| **11** | [`src/features/admin/query-keys.ts`](../src/features/admin/query-keys.ts) | `adminKeys.activeUsers` | Query key cho React Query. |
| **12** | [`src/features/admin/active-users-messages.ts`](../src/features/admin/active-users-messages.ts) & [`admin-provider.tsx`](../src/features/admin/components/admin-provider.tsx) | `adminActiveUsersMessages` | Bản dịch tiếng Việt và đăng ký vào `NextIntlClientProvider`. |
| **13** | [`src/features/admin/components/system/active-users-widget.tsx`](../src/features/admin/components/system/active-users-widget.tsx) & [`active-users-widget.css`](../src/features/admin/components/system/active-users-widget.css) | `ActiveUsersWidget` | Widget 4 KPI CCU, chuyển cửa sổ `1m/5m/15m`, polling 20s, cooldown 3s, responsive 360px–1920px. |
| **14** | [`src/features/admin/components/admin-dashboard.tsx`](../src/features/admin/components/admin-dashboard.tsx) | `AdminDashboard` | Nhúng `<ActiveUsersWidget />` trên Dashboard Admin. |
| **15** | [`tests/unit/admin-active-users.test.ts`](../tests/unit/admin-active-users.test.ts) | 6 unit tests | Kiểm thử mock/real BFF, `no-store`, `Retry-After` 429, `503` an toàn và RBAC `ADMIN`. |

---

## 3. Kết Quả Kiểm Thử

- **`npm run contract:lint` & `npm run gen:api`:** Pass.
- **`npm run typecheck`:** Pass (0 errors).
- **`npm run lint`:** Pass (0 errors).
- **`vitest` (`admin-active-users`, `admin-monitoring`, `admin-integration-service`, `architecture`):** Pass.
- **`npm run build`:** Pass.
