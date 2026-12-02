# Rà soát API của giao diện Admin hiện có — 2026-11-29

> Cập nhật mới nhất: [CRUD địa điểm Company — 02/12/2026](#admin-locations-20261202). Giữ toàn bộ lịch sử các đợt trước.

> Cập nhật mới nhất: [Khôi phục local và hoàn thiện Admin 01/12/2026](#admin-local-restore-20261201). Môi trường hiện tại là local8000, không phải VPS.

> Lịch sử nghiệm thu trước đợt khôi phục local:  [Backend test mới và kết quả nghiệm thu local](#admin-local-runtime-20261201). Users/jobs/đình chỉ–khôi phục doanh nghiệp đã chạy qua Backend thật; 588 unit test và 2 browser test PASS. Frontend3100, Gateway8000 dùng database test riêng. Các kết luận cũ bên dưới là lịch sử.

## Bổ sung giao diện tra cứu đăng ký kinh doanh — 2026-11-29

Theo yêu cầu mới cho phép bổ sung giao diện trước khi đội backend hoàn thiện các
module đang thiếu, hai API từng được đánh dấu BACKEND_ONLY bên dưới đã có UI
trong **Chi tiết doanh nghiệp**. Mục này cập nhật trạng thái mới nhất; giữ nguyên
lịch sử rà soát trước đó. Không bổ sung module người dùng/tin tuyển dụng/giám sát.

- Backend `main/b55266b`, frontend `feat/admin-interface/74f8d82`; giữ mọi thay đổi
  local, không pull/commit/push/reset. Không thay đổi cấu hình môi trường hoặc logic backend.
- Vào `http://localhost:3100/admin/companies` → chọn doanh nghiệp → **Tra cứu đăng
  ký kinh doanh**. Có MST hợp lệ trong hồ sơ mới bật nút **Tra cứu ngành nghề**.
- Mở **Tra cứu hộ kinh doanh** → nhập mã 10–13 chữ số → tra cứu. Kết quả gồm mã,
  tên, chủ hộ, địa chỉ, cơ quan thuế và trạng thái API trả về. Chỉ đọc, không tự
  thay đổi loại hình, ngành nghề hoặc trạng thái xác minh của hồ sơ.
- Có loading, empty, validation, lỗi, thử lại; sửa mã hộ kinh doanh xóa kết quả
  cũ, tải lại trang xóa kết quả tra cứu. Bảng ngành nghề cuộn ngang trên mobile.

| Giao diện mới | BFF GET, prefix `/api/bff` | Gateway GET, prefix `/api/v1` | Kết quả |
| --- | --- | --- | --- |
| Ngành nghề theo MST trong hồ sơ | `/admin/tax-lookup/industries/{taxCode}` | `/tax-lookup/{taxCode}/industries` | Đã nối và đối chiếu response HTTP local |
| Hộ kinh doanh theo mã nhập | `/admin/tax-lookup/household-business/{code}` | `/tax-lookup/household-business/{code}` | Đã nối và đối chiếu response HTTP local |

### Giới hạn nguồn dữ liệu cần backend xử lý

Phát hiện trong `CassoTaxLookupService`: thiếu Casso API key hoặc nhà cung cấp
lỗi có thể trả dữ liệu minh họa, gồm `isActive=true`, nhưng DTO không đánh dấu
nguồn/fallback. Có cả giá trị mặc định khi parse dữ liệu nhà cung cấp. Vì vậy
**HTTP local thành công không chứng minh dữ liệu đăng ký là thật hoặc đã xác
minh pháp lý**. Dữ liệu hộ kinh doanh dùng mã `0000000000` chỉ để kiểm tra vận
chuyển/hiển thị, không đại diện hộ kinh doanh thật.

UI mới và phần tra MST cũ hiển thị cảnh báo dữ liệu tham khảo/chưa xác nhận;
không dùng kết quả mới để duyệt hoặc tự sửa hồ sơ. Chế độ real của BFF không
fallback sang fixture frontend; fallback nói trên nằm trong backend.

Backend cần trả thông tin nguồn, trạng thái xác minh hoặc lỗi nhà cung cấp rõ
ràng thay vì trả minh họa như dữ liệu xác thực. Nghiệm thu với nguồn đăng ký
chính thức còn **BLOCKED**; chưa thay đổi nghiệp vụ xác minh hiện có trong đợt UI này.

### Quyền và contract

- BFF xác minh phiên qua Auth, chỉ cho ADMIN, forward bearer, no-store, timeout,
  validate mã/request/response, chỉ trả trường DTO cần thiết. GET-only; POST trả 405.
- Endpoint tax lookup phía company-service hiện là GET public (`permitAll`);
  không khẳng định backend chặn tài khoản thường ở API công khai này. Kiểm tra
  candidate/recruiter bị từ chối 403 tại BFF Admin đã PASS.
- OpenAPI thêm hai đường dẫn/schema/example có ghi rõ giới hạn nguồn. Generated
  types được tạo bằng `npm.cmd run gen:api`; không sửa generated types bằng tay.
- Mock preview có dữ liệu ghi nhãn minh họa và trạng thái empty/not-found; không
  dùng để kết luận Gateway hoặc nguồn đăng ký hoạt động thật. Giữ nguyên các mode local.

### Kiểm thử trong đợt này

- PASS: `contract:lint` (4 warning cũ), `gen:api`, `typecheck`, lint toàn repo
  (0 lỗi/10 warning cũ) và lint riêng phần mới (0 lỗi/0 warning).
- PASS: 78 file / **541 unit test**, tăng 20 so với 521 test trước đợt UI này.
  Có mã hợp lệ/sai, schema, mapping, nullable fields, role, session, method, lỗi
  upstream, mismatch mã trả về, response sai và không fallback khi real.
- PASS: **29 kiểm tra HTTP local**, gồm đối chiếu hai response Gateway/BFF, mã sai,
  query không hỗ trợ, anonymous/candidate/recruiter bị từ chối, GET-only và regression
  doanh nghiệp, vị trí, đơn hàng, báo cáo, tổng quan. Đã logout các phiên test riêng.
- PASS: Playwright 1 composite test / 2 nhóm kiểm tra; response local hiển thị đúng, desktop/mobile 375px không tràn trang, mã sai, xóa kết quả cũ, tải lại và không có lỗi React console. Loading/empty/503/404/retry được inject riêng cho UI, không tính là kết quả backend thật. Một lần chạy lại gặp lỗi tải integration khi các kiểm tra nặng chạy cùng lúc; chạy tuần tự sau build đã PASS.
- PASS: production build (Next.js 16.4.5, TypeScript, 53 trang prerender).
- Cả 7 container admin healthy: gateway, auth, company, jobs, payment, redis, kafka.
  Gateway 8000, frontend dev 3100; không khởi động thêm Next dev trùng cổng.
- Không ghi dữ liệu doanh nghiệp hoặc gọi xác minh/hoàn tiền; chỉ login/logout
  phiên test và GET nghiệp vụ. Không thay đổi thiết kế điều hướng hoặc tạo backend API.

### File thay đổi của đợt UI này

- `src/features/admin/components/companies/company-business-lookups.tsx`: UI mới
  trong chi tiết doanh nghiệp; `admin-company-detail.tsx`: gắn component.
- `src/features/admin/components/admin.css`: khoảng cách, form và cảnh báo theo token hiện có.
- `src/features/admin/company-tax-messages.ts`: nhãn tiếng Việt; `company-tax-lookup.tsx`:
  cảnh báo nguồn cho tra MST hiện có.
- `src/features/admin/services/companies.ts`, `schemas/companies.ts`, `query-keys.ts`:
  client, validation, query riêng cho hai tra cứu.
- `src/server/bff/admin/tax-lookup-service.ts`, `handler.ts`: adapter real và định tuyến;
  `admin/admin-companies-handler.ts`, `src/mocks/fixtures/admin-tax-lookups.ts`: preview mock rõ ràng.
- `contracts/openapi.yaml`, hai example `admin-tax-industries.json` và
  `admin-household-business.json`, `src/lib/api/generated/schema.d.ts`: contract/types.
- `tests/unit/admin-tax-lookups.test.ts`, `tests/integration/admin-tax-lookups.spec.ts`:
  unit và browser acceptance; tài liệu này và tài liệu trạng thái/audit liên quan.

Tiếp theo: backend làm rõ nguồn dữ liệu thuế và hoàn thiện các API còn thiếu
đã gửi đội backend. Không cần tạo thêm trang cho hai chức năng tra cứu trên.


## Phạm vi và bằng chứng

- Backend: main / b55266b; frontend: feat/admin-interface / 74f8d82, cùng các thay đổi local trước đợt này.
- Đi từ route, tab, bảng, form, nút, bộ lọc và phần chi tiết đang có trong source FE. Không dùng SRS để mở rộng.
- Không thêm trang/tab/nghiệp vụ backend. Không pull, chuyển nhánh, commit, push hoặc xóa dữ liệu.
- Gateway http://localhost:8000/api/v1; frontend http://localhost:3100.
- Docker admin gồm api-gateway, auth-service, company-service, job-posting-service, payment-service, redis, kafka.
- Không truy cập Swagger online. Controller + DTO + service + SecurityConfig + gateway local là bằng chứng contract backend.
- Phân loại source không đồng nghĩa đã nghiệm thu HTTP. Kết quả chạy trong đợt này ghi riêng bên dưới.

## Ma trận UI → service → BFF → gateway → backend

Prefix BFF là /api/bff; prefix backend là /api/v1. Các endpoint trong bảng đều được kiểm tra từ source, không phải đề xuất API mới.

| Module | Thành phần giao diện hiện có / truy vết | API backend tương ứng | Trước đợt này | Sau đợt này | Kiểm thử |
| --- | --- | --- | --- | --- | --- |
| Xác thực Admin | admin-login.tsx → services.ts → auth handler; server session/layout và nút Đăng xuất | POST auth/login, auth/refresh, auth/logout; GET auth/me | Đã nối real | Giữ nguyên; token/cookie phía server | HTTP admin/candidate/recruiter login/logout trong đợt này |
| Dashboard | Thẻ số liệu, ngày lọc, biểu đồ, nhật ký gần đây → services.ts → dashboard-service.ts | GET admin/companies (verificationStatus); admin/reports; jobs (ACTIVE); admin/orders/statistics; admin/audit-logs | Real một phần | Thêm số công ty VERIFIED từ bộ lọc thật; không giả lập số người dùng/tin chờ duyệt | HTTP đối chiếu VERIFIED và chuỗi ngày/tuần/tháng; unit |
| Người dùng | Danh sách/tìm/lọc/phân trang → chi tiết → khóa/mở khóa → lịch sử, services/users.ts | Chưa có REST API Admin tương ứng trong auth-service hoặc route gateway | BLOCKED_BACKEND | Giữ chặn real; không fallback mock | HTTP 503; unit quyền/không fallback |
| Doanh nghiệp | admin-companies.tsx → services/companies.ts → company-verification-service.ts; tìm/lọc/phân trang FE trên các trang đã tải | GET admin/companies; GET admin/companies/{id}/documents | Đã nối real; BFF ghép chi tiết từ danh sách và tài liệu | Giữ nguyên | HTTP regression danh sách; kết quả ghi cũ là lịch sử |
| Xác minh doanh nghiệp | Chi tiết → tài liệu → tra MST → verify/reject | PATCH admin/companies/{id}/verification; GET tax-lookup/{taxCode} | Đã nối, chưa đủ fixture pháp lý để nghiệm thu VERIFIED | Giữ nguyên; không gọi nhà cung cấp thuế chỉ để tạo dữ liệu thử | Unit regression; ghi xác minh thành công NOT RUN đợt này |
| Tài liệu doanh nghiệp | Nút xem/tải, khung iframe, duyệt/từ chối tài liệu | GET metadata qua admin/companies/{id}/documents; byte Cloudinary đã kiểm tra host; PATCH admin/documents/{id}/verification | PDF/PNG/JPEG nối; WebP backend hỗ trợ nhưng BFF từ chối | Hoàn thiện nhận image/webp cho trình xem hiện có; giữ whitelist host, không forward bearer ra storage, nosniff và giới hạn 10MB | Unit WebP PASS; chưa có fixture WebP được xác minh để chạy HTTP riêng |
| Thao tác doanh nghiệp khác | Nút đình chỉ/khôi phục, ghi chú/lịch sử mẫu; owner/jobCount/verifiedAt khi có dữ liệu | Thiếu API suspension/restore; DTO verification chỉ status, CompanyResponse không có đủ trường ghi chú/owner/count/verifiedAt | BLOCKED_BACKEND phần thiếu | Giữ capability ẩn/chặn, không suy diễn dữ liệu từ log | Source; không ghi vào doanh nghiệp thật |
| Tin tuyển dụng | admin-jobs.tsx → services/jobs.ts → chi tiết/form duyệt/từ chối/ẩn/khóa/xóa/lịch sử | Chỉ có GET jobs công khai và CRUD recruiter theo chủ sở hữu; chưa có Admin API phù hợp | BLOCKED_BACKEND | Giữ nguyên, không dùng API recruiter để vượt quyền | HTTP BFF 503, unit không mock |
| Báo cáo real | features/reports list/detail → services/admin-reports.ts → violation-reports-service.ts; lọc đối tượng/trạng thái/phân trang, ghi chú và chuyển trạng thái | GET admin/reports, GET/PATCH admin/reports/{id}; GET jobs/{id} cho tin còn công khai | Đã nối real | Giữ nguyên | HTTP regression danh sách; không sửa báo cáo hiện có |
| Báo cáo - chế tài mẫu | Form mẫu có hướng xử lý tài khoản/tin; kết quả xử lý, lịch sử | Chưa có API thực thi Admin hide/lock/delete liên kết báo cáo; backend chỉ JOB/COMPANY và status/adminNote | BLOCKED_BACKEND phần chế tài | Không coi đổi trạng thái báo cáo là đã khóa tin | Source; không tạo chế tài giả |
| Danh mục ngành | Bảng, tìm kiếm, phân trang, thêm/sửa/xóa → services/content.ts → catalog-service.ts | GET/POST admin/industries; PUT/DELETE admin/industries/{id} | Đã nối real | Giữ nguyên; không bật status/alias mà backend không lưu | HTTP regression, unit CRUD |
| Danh mục vị trí | Bảng, tìm/lọc, phân trang, form tên/mô tả/ngành tùy chọn/bật tắt → job-categories-service.ts | GET/POST admin/job-categories; PUT/DELETE admin/job-categories/{id}; GET industries | Đã nối real | Giữ nguyên | Unit regression; browser CRUD test hiện có được chạy riêng nếu đủ điều kiện |
| Danh mục kỹ năng | Bảng, tìm kiếm, phân trang, thêm/sửa/xóa → catalog-service.ts | GET/POST skills; PUT/DELETE skills/{id} | Đã nối real | Giữ nguyên; chỉ ghi skillName | HTTP regression và unit |
| Danh mục địa điểm - đọc | Tab/bảng/tìm kiếm/phân trang đã tồn tại → services/content.ts → catalog-service.ts | GET locations (LocationResponse: id/name/region) | Toàn bộ real trả 503 dù backend có danh sách | Vừa nối GET danh sách/tìm/lọc tên/phân trang; ID số → chuỗi; bảng không suy diễn region thành cấp cha | HTTP đối chiếu tên/ID/tổng, tìm/empty/page; browser |
| Danh mục địa điểm - ghi | Nút thêm/sửa/xóa/form cấp cha đã có trong mock | Chưa có API CRUD/quản lý phân cấp/status | BLOCKED_BACKEND | Vẫn chặn server và vô hiệu hóa nút ghi trên bảng real | HTTP POST không CSRF 403; có CSRF 503; unit |
| Đơn hàng | admin-orders.tsx → services/orders.ts → orders-service.ts; danh sách/filter/page/detail/stats | GET admin/orders, admin/orders/statistics; GET orders/{id} | Đã nối real, đủ 8 status | Giữ nguyên; sửa đường dẫn hiện có /admin/payments/{id} để mở đúng đơn thay vì chỉ mở danh sách | HTTP list/stats; browser URL trực tiếp và reload |
| Hủy đơn / giao dịch | Chi tiết hiện có, xác nhận hủy và bảng lịch sử giao dịch | POST orders/{id}/cancel; GET orders/{id}/transactions; service cho phép chủ sở hữu hoặc ADMIN | Đã nối | Giữ nguyên | Không hủy thêm đơn trong đợt audit; kiểm thử ghi cũ không tính là chạy mới |
| Hoàn tiền | Tab danh sách, lịch sử theo đơn, form refund/manual và dialog xác nhận | GET admin/orders/refunds, admin/orders/{id}/refunds; POST admin/orders/{id}/refund, .../refund/complete-manual | Đã nối, thiếu PAID sandbox/chứng từ thật để nghiệm thu thành công | Giữ nguyên; không gửi tài chính thật | HTTP list/stats regression; positive financial BLOCKED |
| Thanh toán mẫu cũ | admin-payments.tsx/admin-payment-detail.tsx: đối soát, quyền lợi, xuất dữ liệu mẫu | Không có API cùng nghiệp vụ đầy đủ; endpoint manual refund không phải đối soát | Chỉ mock; real dùng module orders hiện có | Không nối nhầm reconcile sang refund. Giữ đóng BFF không có backend | Source; không báo thành công giả |
| Nhật ký - danh sách | system/admin-activity-logs.tsx → services/activity-logs.ts → dashboard-service.ts | GET admin/audit-logs?actorId/action/resourceType/page/size | Đã nối company audit, lọc/ngày/page tổng hợp BFF và FE | Giữ nguyên | HTTP regression và unit |
| Nhật ký - khung chi tiết | Nút Xem chi tiết, khung có sẵn → query activityLog(id) → getAdminActivityLog | GET admin/audit-logs/{id}, BFF GET admin/activity-logs/{logId} | Chỉ dùng dòng từ danh sách, chưa gọi detail | Vừa nối detail thật, role ADMIN, UUID, no-store, loading/error/retry, focus; chỉ map trường hiện có dùng | HTTP so sánh detail, 404/422/403 và unit; browser |
| Giám sát | system/admin-monitoring.tsx → services/monitoring.ts; logs → detail; anomalies → detail → reviewed/dismissed | Chưa có API system-logs, anomalies hoặc review tương ứng | BLOCKED_BACKEND | Giữ nguyên, không dùng health làm log/cảnh báo | HTTP unavailable; unit |
| Thống kê - phần khả dụng | system/admin-statistics.tsx → use-admin-statistics.ts → services/statistics.ts/services.ts → dashboard-service.ts | GET admin/companies có lọc; GET jobs ACTIVE; chuỗi tính từ createdAt thật | Shell chặn toàn màn dù tổng quan và công ty mới có dữ liệu | Mở màn một phần bằng capability real; thêm VERIFIED; biểu đồ công ty nhóm day/week/month; menu chỉ số chỉ mở chỉ số thật khả dụng | HTTP đối chiếu nhóm; unit; browser |
| Thống kê - phần thiếu | Bảng ứng tuyển/ngành/tuyển dụng, system metrics, chỉ số người dùng/jobs mọi trạng thái | Chưa có API thống kê phù hợp; auth/admin-dashboard chỉ test quyền, không trả số liệu | BLOCKED_BACKEND | Từng phần thiếu hiện error rõ, không dựng số 0/mock; không chặn phần khả dụng | HTTP 503 và unit |
| Tài khoản Admin | Header chỉ nhãn vai trò/brand; màn đăng nhập, đăng xuất và session đã có | Auth login/logout/me đã nối | Không có trang/form sửa hồ sơ/đổi mật khẩu riêng trong Admin | Không thêm giao diện để dùng API auth khác | Source và HTTP auth |

Tìm kiếm/lọc/phân trang đang xử lý tại FE trên toàn bộ dữ liệu đã tải không được ghi nhầm là backend hỗ trợ bộ lọc đó. Giữ nguyên cách này ở các bảng đã hoạt động; backend paging được chuyển 0-based ↔ 1-based tại BFF.

## Phân loại kết quả

- Đã nối từ trước, giữ nguyên: auth, doanh nghiệp/tài liệu, báo cáo cơ bản, CRUD ngành/vị trí/kỹ năng, đơn hàng/giao dịch/hủy/refund, dashboard và danh sách company audit theo giới hạn đã nêu.
- Có UI + API, vừa nối: detail audit và danh sách địa điểm chỉ đọc.
- Có UI + API, vừa hoàn thiện: thẻ VERIFIED, mở phần thống kê khả dụng/biểu đồ công ty tuần-tháng, viewer WebP, URL chi tiết đơn hàng đã có.
- BLOCKED_BACKEND: users, Admin jobs/moderation, company suspend/restore/ghi chú, chế tài từ báo cáo, location CRUD, monitoring và chỉ số thống kê chưa có API. Không dùng số liệu mock để lấp chỗ thiếu.
- BACKEND_ONLY: hai API tra cứu ngành MST/hộ kinh doanh; payload audit trước/sau, IP/user-agent chưa có vị trí UI; các API auth khác không có form Admin tương ứng. Không thêm UI để dùng chúng.
- INTEGRATED_NOT_VERIFIED: WebP chỉ có unit; company approval/MST hợp lệ và positive refund/manual cần fixture/chứng từ/sandbox. Kết quả ghi cũ không được tính là đã chạy lại.

## Ba API được yêu cầu kiểm tra lại

| Backend API | UI hiện có | Quyết định |
| --- | --- | --- |
| GET /api/v1/admin/audit-logs/{id} | Có khung chi tiết, trước chỉ lấy từ list | INTEGRATED: thêm BFF detail và service/query cho khung hiện có |
| GET /api/v1/tax-lookup/{taxCode}/industries | Không có bảng/nút tra cứu ngành đăng ký theo MST. Tab CRUD ngành không phải cùng chức năng | BACKEND_ONLY; không thêm UI, không gọi nhà cung cấp bên ngoài |
| GET /api/v1/tax-lookup/household-business/{code} | Không có form hộ kinh doanh | BACKEND_ONLY; không thêm UI |

oldValue/newValue, ipAddress/userAgent của audit backend không có vị trí hiển thị trong khung hiện tại. Không dump JSON hay thêm trường UI để dùng chúng. BFF detail chỉ trả những trường hiện có cần; đề xuất cũ về thêm hiển thị trước/sau không được triển khai trong phạm vi đợt này.

## Bảo mật và giới hạn

- Browser chỉ gọi BFF. BFF xác thực session qua cơ chế sẵn có, role ADMIN, forward bearer tới gateway.
- Detail audit chỉ chấp nhận UUID, từ chối query lạ, trả no-store, không fallback khi 404/503.
- Endpoint ghi giữ Origin/CSRF; location CRUD vẫn 503 khi CSRF hợp lệ, không giả thành công.
- Không thêm API backend, không sửa security hay route gateway vì các route cần dùng đã có.
- Không mở URL thanh toán, không webhook, không refund/cancel tài chính trong đợt này.
- Không đổi .env/.env.local; các biến real hiện có được giữ. Mock chỉ dùng trong tiến trình unit hoặc test UI âm, ghi rõ loại test.
- Mọi thay đổi mới có bản sao trước chỉnh và hash tại backend tmp/admin-audit-20261129/before và manifest.json.
- Giữ lịch sử project-status.md. Các báo cáo ngày 27/11 là lịch sử, không thay kết quả chạy mới.

## Kết quả kiểm thử đợt này

- PASS: 521/521 unit test, 77 file (trước đợt: 499/76); thêm 22 test.
- PASS: 41 HTTP kiểm tra local gateway/BFF, 0 FAIL. Có so sánh audit detail, location IDs/names/tổng/search/page/empty, VERIFIED count, nhóm tuần/tháng; các API thiếu vẫn 503.
- PASS: candidate/recruiter bị 403 tại BFF Admin; gateway audit detail cũng 403. Thiếu CSRF 403; location ghi có CSRF vẫn 503, không tạo bản ghi.
- PASS: Playwright 1 test gồm 4 nhóm: audit detail; locations chỉ đọc/search/empty; thống kê một phần/chart tuần-tháng; URL chi tiết order và reload. Trong nhóm audit có thử loading/error bằng cách inject 503 phía trình duyệt, sau đó retry lại backend thật. Phần inject chỉ kiểm tra UI lỗi, không tính là backend thật trả 503.
- PASS: đã xem ảnh desktop/mobile 375px; không cuộn ngang toàn trang trong bước audit mobile.
- PASS: contract:lint (0 lỗi, 4 warning cũ), gen:api (script), typecheck, lint (0 lỗi, 10 warning cũ).
- PASS: production build (Next.js 16.4.5), gồm TypeScript và 53 trang prerender.
- NOT RUN: WebP HTTP/browser riêng do chưa có fixture WebP thật được xác minh; proxy/schema có unit test. Không upload thêm tài liệu chỉ để tạo bằng chứng.
- NOT RUN/BLOCKED: xác minh pháp lý/MST hợp lệ, refund thành công/manual completion: thiếu fixture và điều kiện sandbox/chứng từ; không gửi giao dịch tài chính.
- Backend không sửa source nghiệp vụ nên không chạy lại Maven. Không có API backend mới.
- Lượt focused đầu có assertion đếm cả auth/me, đã sửa assertion; full suite cuối PASS. Lượt browser đầu timeout 30s ở route detail, đã tăng thời gian chờ test (không đổi timeout API); lượt cuối PASS.


## File thay đổi trong đợt này


**Contract và generated types**

- [contracts/openapi.yaml](../contracts/openapi.yaml)
- [contracts/examples/admin-activity-log.json](../contracts/examples/admin-activity-log.json)
- [src/lib/api/generated/schema.d.ts](../src/lib/api/generated/schema.d.ts)

**BFF/API adapters**

- [src/server/bff/admin/dashboard-service.ts](../src/server/bff/admin/dashboard-service.ts)
- [src/server/bff/admin/catalog-service.ts](../src/server/bff/admin/catalog-service.ts)
- [src/server/bff/admin/company-verification-service.ts](../src/server/bff/admin/company-verification-service.ts)
- [src/server/bff/admin/integration-service.ts](../src/server/bff/admin/integration-service.ts)
- [src/server/bff/admin/admin-activity-handler.ts](../src/server/bff/admin/admin-activity-handler.ts)
- [src/server/bff/admin/admin-handler.ts](../src/server/bff/admin/admin-handler.ts)

**Service/query/UI hiện có**

- [src/features/admin/services/activity-logs.ts](../src/features/admin/services/activity-logs.ts)
- [src/features/admin/query-keys.ts](../src/features/admin/query-keys.ts)
- [src/features/admin/components/system/admin-activity-logs.tsx](../src/features/admin/components/system/admin-activity-logs.tsx)
- [src/features/admin/components/system/admin-statistics.tsx](../src/features/admin/components/system/admin-statistics.tsx)
- [src/features/admin/components/content/admin-catalog.tsx](../src/features/admin/components/content/admin-catalog.tsx)
- [src/features/admin/components/payments/admin-orders.tsx](../src/features/admin/components/payments/admin-orders.tsx)

**Kiểm thử**

- [tests/unit/admin-audit-detail.test.ts](../tests/unit/admin-audit-detail.test.ts)
- [tests/unit/admin-dashboard-service.test.ts](../tests/unit/admin-dashboard-service.test.ts)
- [tests/unit/admin-catalog-service.test.ts](../tests/unit/admin-catalog-service.test.ts)
- [tests/integration/admin-api-audit.spec.ts](../tests/integration/admin-api-audit.spec.ts)

**Tài liệu**

- [docs/project-status.md](../docs/project-status.md)
- [docs/admin-api-audit.md](../docs/admin-api-audit.md)


## Chạy lại local

Backend đã chạy: giữ nguyên bộ admin, chỉ khởi động nếu cần:

~~~powershell
cd 'E:\PBL_Backend\BE_TALENT_AI'
.\scripts\start-admin.ps1 -SkipBuild
~~~

Frontend nếu chưa có tiến trình ở 3100:

~~~powershell
cd 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
npm.cmd run dev -- --port 3100
~~~

Giữ BACKEND_API_URL=http://localhost:8000/api/v1; DATA_MODE=mock và các cờ ADMIN_DATA_MODE/COMPANY_DATA_MODE/ADMIN_CATALOG_DATA_MODE=real.

## Công việc tiếp theo

1. Backend cung cấp API phù hợp cho users/jobs/chế tài/location CRUD/monitoring/statistics; đối chiếu nhánh/commit trước khi tạo trùng.
2. Chuẩn bị fixture pháp lý/MST và PAID sandbox/chứng từ để nghiệm thu luồng đã nối còn thiếu điều kiện.
3. Hai API thuế BACKEND_ONLY chỉ triển khai khi nhóm chủ động yêu cầu giao diện; không nằm trong danh sách cần nối của UI hiện có.


<a id="admin-api-20261201"></a>

## 2026-12-01 — Kế thừa tích hợp Admin, nối contract mới (không thay Backend)

### Phiên bản và phạm vi xác minh

- Frontend: `feat/admin-interface`, HEAD `badc4cfb9578fa1a1e9ff2560b04c3171c5e25a0`; sạch trước đợt này.
- Backend local: `feat/admin-local-integration`, HEAD `b9eb118741ef3cf1fbca226f7419e6228caf9f4d`; giữ nguyên các test/demo untracked có sẵn.
- Remote Backend `main`: `2de0d1b2ee15d3bea6f23a55829d4a40c314a57d` qua `ls-remote` và bare snapshot trong Frontend tmp. Không pull/merge/chuyển nhánh của hai repo.
- Đã đọc đầy đủ hai contract `contracts/admin-user-management.openapi.yaml`, `contracts/admin-job-moderation.openapi.yaml`, Admin OpenAPI cùng controller/DTO/service/security và gateway routes trong snapshot remote. Bản Backend local chưa có các controller/route mới này.
- VPS: ban đầu 502; kiểm tra cuối `/health` 200, `/docs/openapi/admin` 401 với `SWAGGER_UNAUTHORIZED` (yêu cầu `/docs/login`). Không có phiên Swagger VPS; không xác nhận SHA triển khai hoặc gán endpoint là đã chạy thành công trên VPS.
- Chỉ sửa Frontend. Không chỉnh Backend, file môi trường, dữ liệu nghiệp vụ; không commit/push. Không gọi ghi VPS hoặc giao dịch tài chính.

### Bảng đối chiếu và trạng thái

Các URL BFF dưới đây có prefix `/api/bff`; backend có prefix `/api/v1` qua gateway. Tất cả yêu cầu ADMIN; thao tác BFF POST giữ cookie HttpOnly, Origin và CSRF, chuyển thành phương thức Backend tương ứng.

| UI hiện có | BFF | Backend | Request/response và trạng thái |
| --- | --- | --- | --- |
| Người dùng: bảng, tìm kiếm, vai trò/trạng thái, phân trang | GET `/admin/users` | GET `/admin/users` | q 2–100; role/status; page FE 1-based → BE 0-based; size ≤100; `{items,meta}` từ auth `{success,data:{items,page,size,totalElements,totalPages}}`. NEWLY_CONNECTED + NOT_TESTED với API mới thật. |
| Chi tiết người dùng | GET `/admin/users/{id}` | GET `/admin/users/{id}` | UUID; tên/email/phone/address/roles/status/createdAt/lockedReason; không trả password/token/snapshot. NEWLY_CONNECTED. |
| Form khóa | POST `/admin/users/{id}/lock` | PATCH `/admin/users/{id}/lock` | `{reason}` 5–500; unwrap `{user,ownedCompanyIds}`; kiểm tra đúng ID và DISABLED/lockedAt trước thành công. NEWLY_CONNECTED. |
| Form mở khóa | POST `/admin/users/{id}/unlock` | PATCH `/admin/users/{id}/unlock` | `{note}` → `{reason}` 5–500; xác nhận ACTIVE/không lockedAt. DISABLED không do Admin khóa không bật nút mở khóa. NEWLY_CONNECTED. |
| Lịch sử xử lý tài khoản | GET `/admin/users/{id}/activity` | GET `/admin/users/{id}/history` | Phân trang; LOCK/UNLOCK/ROLE_UPDATE; hành động/người/lý do/thời gian. Client đọc đủ trang, lỗi nếu vượt giới hạn, bỏ oldValue/newValue. NEWLY_CONNECTED. |
| Tin: bảng, tìm theo tiêu đề, lọc doanh nghiệp/trạng thái, phân trang | GET `/admin/jobs` | GET `/admin/jobs` | Một status, companyId, q ≤100; map ACTIVE→open, EXPIRED→expired; không lẫn bản ghi xóa mềm vào danh sách mặc định. NEWLY_CONNECTED. |
| Chi tiết tin và lịch sử đã có | GET `/admin/jobs/{id}` | GET `/admin/jobs/{id}` + GET `/admin/jobs/{id}/history` | Map dữ liệu draft nullable, enum EXPERT; lấy tên công ty/kỹ năng từ các API hiện có; giữ ID nếu danh mục không chứa đối tượng. NEWLY_CONNECTED (2 API). |
| Form duyệt | POST `/admin/jobs/{id}/approve` | PATCH `/admin/jobs/{id}/approve` | `{note?}` → `{reason?}`, tối đa 500; PENDING_REVIEW→ACTIVE; kiểm tra response. NEWLY_CONNECTED. |
| Form từ chối | POST `/admin/jobs/{id}/reject` | PATCH `/admin/jobs/{id}/reject` | `{reason}` 5–500; PENDING_REVIEW→REJECTED. NEWLY_CONNECTED. |
| Nút ẩn/khóa đang có | POST `/admin/jobs/{id}/hide` hoặc `/lock` | PATCH `/admin/jobs/{id}/hide` | Cả hai dùng HIDDEN theo nghiệp vụ Backend; không tạo trạng thái khóa riêng; HIDDEN không lặp hai thao tác. NEWLY_CONNECTED (1 API). |
| Form xóa tin | POST `/admin/jobs/{id}/soft-delete` | POST `/admin/jobs/{id}/soft-delete` | Lý do trong body, không nằm URL; xác nhận `isDeleted=true` trước 204. Legacy DELETE chỉ giữ tương thích mock cũ, không chuyển sang xóa cứng Backend. NEWLY_CONNECTED. |
| Nút đình chỉ doanh nghiệp đang có | POST `/admin/companies/{id}/suspend` | PATCH `/admin/companies/{id}/suspend` | `{reason}` 5–500; status SUSPENDED độc lập verificationStatus; chỉ bật khi response Backend mới cung cấp status. NEWLY_CONNECTED. |
| Nút khôi phục doanh nghiệp đang có | POST `/admin/companies/{id}/restore` | PATCH `/admin/companies/{id}/restore` | `{note}`→`{reason}`; xác nhận ACTIVE, giữ verification thực từ response. NEWLY_CONNECTED. |
| Các thẻ Dashboard/Thống kê có sẵn | GET `/admin/stats/overview` | GET `/admin/users` (total/role), GET `/admin/jobs` (total/PENDING_REVIEW) | Tận dụng totalElements; không cộng hai nhóm vai trò thành tổng vì tài khoản có thể nhiều vai trò. Thiếu nguồn không đổi thành số 0. NEWLY_CONNECTED, không thêm UI/API. |

Tổng cộng **14 endpoint Backend mới được nối với UI**, các thẻ thống kê tái sử dụng hai endpoint danh sách. Đây là hoàn thành mã tích hợp theo contract; chưa phải nghiệm thu API mới trên Backend thật.

### Giữ nguyên phần đã nối

ALREADY_CONNECTED: auth/login/logout/session/ADMIN; doanh nghiệp/danh sách/chi tiết/xác minh/tài liệu; báo cáo và cập nhật cơ bản; ngành/vị trí/kỹ năng CRUD; bật/tắt vị trí; địa điểm đọc; orders/filters/pagination/detail/transactions/cancel/refunds/manual; audit list/detail; tra ngành theo MST/hộ kinh doanh đã có UI ở đợt trước; company statistics/timeseries và Dashboard theo nguồn cũ.

Không chạy lại thao tác tài chính, xác minh pháp lý hay gọi nhà cung cấp thuế để tạo fixture. Các giới hạn sandbox/MST/chứng từ của những lần trước vẫn còn.

### BACKEND_ONLY, PARTIAL và BLOCKED

- BACKEND_ONLY: PUT `/admin/users/{id}/roles` đã có Backend, nhưng giao diện hiện tại chỉ hiển thị vai trò, không có form đổi quyền. Không thêm form hoặc nối legacy contract một cách giả định.
- BACKEND_ONLY: PATCH `/admin/jobs/{id}/unhide` có Backend, HIDDEN→PAUSED, nhưng UI hiện tại không có nút mở ẩn. Không tạo mới.
- NOT_TESTED cho 14 API mới: Backend local chưa có bản triển khai; danh sách users/jobs qua gateway 404, BFF trả 503 khi thiếu collection route. Chi tiết/ghi/lịch sử thật không đủ điều kiện; không gửi ghi để dò trên tài khoản/đơn thật.
- REMOTE_ONLY: chưa xác nhận được endpoint đang triển khai trên VPS vì tài liệu yêu cầu đăng nhập. Đã xác minh **source Git remote có API**, không đồng nhất việc này với VPS đã chạy đúng bản.
- PARTIAL/BLOCKED_BACKEND giữ nguyên: địa điểm thêm/sửa/xóa; bật/tắt ngành; alias/bật/tắt kỹ năng; xử lý báo cáo liên kết với hành động tin; hợp nhất audit Auth/Jobs/Payment vào company audit; log hệ thống/cảnh báo/xử lý cảnh báo.
- Thống kê mới chỉ tận dụng tổng tài khoản/role, tổng tin/pending. Chuỗi người dùng/tin/ứng tuyển/đăng nhập/AI, tuyển dụng thực tế và chỉ số hệ thống chưa có API thống kê phù hợp được xác minh; không tự suy ra tuyển thành công.
- Các trường thống kê cá nhân/lastLogin chưa được user DTO cung cấp vẫn thiếu giá trị; không tạo số liệu giả.

### Quy tắc và an toàn

- UI → service/query → BFF → gateway; browser không nhận bearer Backend.
- BFF xác minh phiên ADMIN, kiểm tra Origin/CSRF khi ghi, validate request/response/UUID/enum, chuẩn hóa lỗi không lộ body nhạy cảm.
- Không retry ghi; khóa xử lý đồng thời theo đối tượng trong một process BFF. Đây không phải idempotency bền vững giữa nhiều process.
- Sau ghi xác nhận trạng thái thực rồi cập nhật/invalidate user/job/company/history/overview/log queries liên quan. Hủy/lỗi không thông báo thành công.
- Chặn tự khóa/khóa ADMIN ở UI theo quyền hiện có; Backend mới là nguồn kiểm tra nghiệp vụ cuối cùng và thu hồi phiên.
- Backend cũ không có status company: không hiện đình chỉ/khôi phục giả. Khôi phục không đổi verification sang verified tự đặt.
- Không thay layout, navigation, tạo trang/tab/nút/form mới hoặc API Backend.

### Kiểm thử đợt này

| Kiểm tra | Kết quả | Phạm vi thực tế |
| --- | --- | --- |
| `npm.cmd run contract:lint` | PASS, 4 warning cũ | Không còn warning component mới bỏ dùng. |
| `npm.cmd run gen:api` | PASS | Types sinh bằng script, không sửa tay. |
| `npm.cmd run typecheck` | PASS | Bao gồm source và test mới. |
| `npm.cmd run lint` | PASS, 0 lỗi/10 warning cũ | Lỗi tên biến trong test đã sửa; không bỏ rule. |
| `npm.cmd run test -- --maxWorkers=1 --pool=threads --reporter=dot` | **586/586 PASS, 79 file** | Baseline trước đợt: 541/78; thêm 45 ca. Adapter mới dùng upstream fixture/unit, không tính là Backend thật. |
| Focused Admin regression | 62/62 PASS ở lượt kiểm tra riêng | Mapping/enums/roles/CSRF/Origin/validation/malformed response/no fallback/concurrent write/confirmed result. |
| Playwright `admin-api-audit.spec.ts admin-moderation.spec.ts` | 3/3 PASS | 1 hồi quy UI dữ liệu thật audit/detail/location/statistics/order-reload; 1 hiển thị lỗi local thiếu users/jobs; 1 UI simulation khóa/mở khóa, phân trang, duyệt/xóa mềm, reload và mobile. Chạy lại riêng moderation sau chỉnh sửa cuối: 2/2 PASS. |
| Gateway/BFF local private Admin session | 18 kiểm tra đúng kỳ vọng; 4 BLOCKED phiên bản | Login, integration, dashboard, companies/detail, reports, industries/positions/skills/locations, orders/detail, refunds, audit/detail, CSRF và logout. Users/jobs Gateway404, BFF503, không có dữ liệu mock. |
| Backend/Frontend runtime | PASS | 7 container healthy: gateway8000, Auth, Company, Jobs, Payment, Kafka, Redis; Frontend3100 tiếp tục chạy. |
| API mới: positive real reads/writes, account non-ADMIN thật | NOT_TESTED/BLOCKED_LOCAL_VERSION | Local chưa triển khai; VPS docs401. Không tạo/cập nhật dữ liệu thật để dò endpoint. |
| Financial writes/legal verification/external tax | NOT RUN đợt này | Giữ giới hạn sandbox/chứng từ/fixture các đợt trước. |
| Production build / Backend unit tests | NOT RUN đợt này | Backend không sửa; kiểm tra FE bằng typecheck/lint/unit/dev/browser. |
| Git | PASS | `git diff --check`; Backend tracked diff rỗng, branch/HEAD và các untracked cũ giữ nguyên. Không commit/push. |

Không báo PASS Backend mới từ UI simulation hoặc unit test. Ảnh Playwright trong `test-results/admin-real/` là artifact local được ignore; ảnh tin có nhãn fixture UI Test. Snapshot source remote và kết quả đọc local nằm trong `tmp/admin-api-20261201/`, cũng được ignore, không đưa secret lên Git.

Lệnh kiểm thử trình duyệt (cần backend local và frontend3100 đang chạy):

~~~powershell
$env:TALENTAI_ADMIN_ENV_FILE='E:\PBL_Backend\BE_TALENT_AI\.env.admin.local'
$env:TALENTAI_FRONTEND_URL='http://localhost:3100'
npm.cmd run test:admin-real -- admin-api-audit.spec.ts admin-moderation.spec.ts
~~~


### File Frontend thay đổi

- `contracts/openapi.yaml`
- `src/features/admin/components/companies/company-moderation-form.tsx`
- `src/features/admin/components/jobs/admin-job-detail.tsx`
- `src/features/admin/components/jobs/admin-jobs.tsx`
- `src/features/admin/components/jobs/job-moderation-form.tsx`
- `src/features/admin/components/jobs/jobs-shared.tsx`
- `src/features/admin/components/users/admin-user-detail.tsx`
- `src/features/admin/components/users/admin-users.tsx`
- `src/features/admin/job-messages.ts`
- `src/features/admin/schemas/jobs.ts`
- `src/features/admin/schemas/users.ts`
- `src/features/admin/services/jobs.ts`
- `src/features/admin/services/users.ts`
- `src/features/admin/user-messages.ts`
- `src/lib/api/generated/schema.d.ts`
- `src/server/bff/admin/admin-jobs-handler.ts`
- `src/server/bff/admin/company-verification-service.ts`
- `src/server/bff/admin/dashboard-service.ts`
- `src/server/bff/admin/integration-service.ts`
- `src/server/bff/handler.ts`
- `tests/integration/admin-real.spec.ts`
- `tests/unit/admin-dashboard-service.test.ts`
- `tests/unit/admin-integration-service.test.ts`
- `tests/unit/admin-jobs.test.ts`
- `contracts/examples/admin-job-moderation.json`
- `src/server/bff/admin/jobs-service.ts`
- `src/server/bff/admin/moderation-upstream.ts`
- `src/server/bff/admin/users-service.ts`
- `tests/integration/admin-moderation.spec.ts`
- `tests/unit/admin-moderation-service.test.ts`

### Cách nghiệm thu tiếp theo

1. Đội Backend cung cấp môi trường local/test chạy đúng bản Admin API mới, hoặc xác minh bản VPS qua tài liệu được cấp quyền. Không tự pull trong đợt này.
2. Giữ `BACKEND_API_URL=http://localhost:8000/api/v1`; DATA_MODE=mock, ADMIN_DATA_MODE/COMPANY_DATA_MODE/ADMIN_CATALOG_DATA_MODE=real. Frontend vẫn `http://localhost:3100`; không chạy thêm server nếu cổng đang có tiến trình.
3. Dùng tài khoản candidate/recruiter test riêng: `/admin/users` → search/filter/page → detail/history → khóa → reload và kiểm tra đăng nhập bị chặn → mở khóa → reload. Kiểm tra non-ADMIN nhận 403.
4. Dùng tin test: `/admin/jobs` → lọc/status/page → detail/history; duyệt/từ chối chỉ PENDING_REVIEW, ẩn/khóa HIDDEN, xóa mềm giữ bằng chứng. Đọc lại sau reload.
5. Dùng doanh nghiệp test: đình chỉ → reload → thử nghiệp vụ recruiter theo Backend; khôi phục → reload, xác minh không tự đổi kết quả xác minh/tự công khai tin đã xử lý riêng.
6. Chạy lại kiểm thử integration và thống kê khi có API thật; unit/UI simulation không thay thế bước nghiệm thu này.

<a id="admin-local-runtime-20261201"></a>
## Chạy Admin API mới bằng Backend test riêng — 01/12/2026

Mục tiêu đợt tiếp theo: cho các kết nối vừa triển khai hoạt động với Backend local đúng phiên bản, giữ nguyên source và dữ liệu gốc. Người dùng đã chọn **giữ Backend mới với database test riêng**. Các kết quả NOT_TESTED/BLOCKED_LOCAL_VERSION ở mục trước là lịch sử; trạng thái mới nhất nằm tại đây.

### Phiên bản và runtime đang dùng

- Backend repository gốc: `feat/admin-local-integration/b9eb118741ef3cf1fbca226f7419e6228caf9f4d`; tracked diff vẫn rỗng, các thư mục test untracked cũ giữ nguyên. Không pull/merge/chuyển nhánh/commit/push, không đổi `.env` gốc.
- Frontend: `feat/admin-interface/badc4cfb9578fa1a1e9ff2560b04c3171c5e25a0`; giữ toàn bộ thay đổi local đợt trước.
- Runtime mới dùng snapshot Backend `main/2de0d1b2ee15d3bea6f23a55829d4a40c314a57d` đã lưu từ remote trước đó; không phải HEAD của repository Backend gốc. Auth, Company, Jobs và Gateway dựng từ snapshot; Payment dùng lại image baseline local hiện có.
- Compose project `talentai-admin-next`: **8 service healthy** gồm Gateway, Auth, Company, Jobs, Payment, PostgreSQL 18, Kafka, Redis. Gateway `127.0.0.1:8000` → container3000. Các DB không publish cổng ra host.
- Frontend đã khởi động lại, tiếp tục chạy tại `http://localhost:3100`. `.env.local` giữ `BACKEND_API_URL=http://localhost:8000/api/v1`, `DATA_MODE=mock`, `ADMIN_DATA_MODE=real`, `COMPANY_DATA_MODE=real`, `ADMIN_CATALOG_DATA_MODE=real`.
- Stack cũ `talentai-admin` đã dừng để tránh trùng cổng8000; container, database và volume cũ được giữ nguyên. Không chạy đồng thời hai stack.
- Cấu hình runtime, snapshot, dump, logs và fixture manifest nằm trong `E:\PBL_Backend\BE_TALENT_AI\tmp\admin-runtime-20261201`, đã Git ignore. Không commit folder này, dump hoặc file env. Snapshot tạm nằm trong Frontend đã được chuyển sang Backend/tmp để typecheck không quét nhầm source AI của Backend.

### Cách ly dữ liệu và giới hạn môi trường

Database được sao chép bằng `pg_dump` với transaction read-only từ dữ liệu đang có. Tất cả thao tác thử được thực hiện trên bản sao Postgres local, chỉ với hai tài khoản, một doanh nghiệp và bốn tin tổng hợp mang nhãn `TEST API ADMIN 9d15b8f2`. Không cập nhật nguồn dữ liệu gốc. Auth sử dụng DB `auth_test`; Company/Jobs/Payment dùng DB riêng trong volume test.

Java service và DB chỉ nối mạng Docker `internal`; riêng Gateway có thêm bridge để host truy cập. Các khóa nhà cung cấp thanh toán, SMTP và upload ngoài không dùng trong runtime test. Không thử giao dịch tài chính, hoàn tiền hoặc xác nhận pháp lý thật. Tác vụ định kỳ Jobs/Payment bị tắt; Company/Jobs dùng cấu hình PostgreSQL read-store chính thức, CDC consumer bị tắt, Jobs gRPC tắt. Đây là môi trường nghiệm thu Admin đồng bộ, chưa nghiệm thu toàn bộ AI, CDC/Kafka hoặc các luồng tuyển dụng công khai.

### API mới đã kiểm tra với Backend thật

Tất cả URL Backend dưới đây có prefix `/api/v1`; BFF có prefix `/api/bff`. Quyền ADMIN, Bearer token server-side, HttpOnly cookie, Origin/CSRF cho thao tác ghi được giữ nguyên.

| Giao diện/chức năng | BFF | Backend | Kết quả |
| --- | --- | --- | --- |
| Người dùng: danh sách/tìm/lọc/phân trang | GET `/admin/users` | GET `/admin/users` | PASS; page1→0, role/status mapping. |
| Chi tiết người dùng | GET `/admin/users/{id}` | GET `/admin/users/{id}` | PASS; không lộ password/token. |
| Khóa tài khoản | POST `/admin/users/{id}/lock` | PATCH `/admin/users/{id}/lock` | PASS; reload giữ khóa, phiên cũ bị từ chối, đăng nhập bị chặn. |
| Mở khóa tài khoản | POST `/admin/users/{id}/unlock` | PATCH `/admin/users/{id}/unlock` | PASS; `note`→`reason`, reload active, đăng nhập lại được. |
| Lịch sử xử lý tài khoản | GET `/admin/users/{id}/activity` | GET `/admin/users/{id}/history` | PASS; LOCK/UNLOCK thực tế được lưu. |
| Tin: danh sách/tìm/lọc/phân trang | GET `/admin/jobs` | GET `/admin/jobs` | PASS cả danh sách toàn cục và fixture sau sửa adapter, không fallback mock. |
| Chi tiết + lịch sử tin | GET `/admin/jobs/{id}` | GET `/admin/jobs/{id}` và GET `/admin/jobs/{id}/history` | PASS; trạng thái và lịch sử từ DB. |
| Duyệt tin | POST `/admin/jobs/{id}/approve` | PATCH `/admin/jobs/{id}/approve` | PASS; PENDING_REVIEW→ACTIVE, đọc lại sau ghi. Duyệt lặp bị từ chối. |
| Từ chối tin | POST `/admin/jobs/{id}/reject` | PATCH `/admin/jobs/{id}/reject` | PASS; PENDING_REVIEW→REJECTED, lưu lý do. |
| Ẩn/khóa tin | POST `/admin/jobs/{id}/hide` hoặc `/lock` | PATCH `/admin/jobs/{id}/hide` | PASS; HIDDEN, lưu lịch sử; khóa là alias, không tạo trạng thái khác. |
| Xóa mềm tin | POST `/admin/jobs/{id}/soft-delete` | POST `/admin/jobs/{id}/soft-delete` | PASS; loại khỏi danh sách, giữ chi tiết/isDeleted/lịch sử, không xóa vật lý. |
| Đình chỉ doanh nghiệp | POST `/admin/companies/{id}/suspend` | PATCH `/admin/companies/{id}/suspend` | PASS; reload suspended, thao tác hồ sơ recruiter bị403. |
| Khôi phục doanh nghiệp | POST `/admin/companies/{id}/restore` | PATCH `/admin/companies/{id}/restore` | PASS; recruiter truy cập lại, không tự thay trạng thái xác minh. |

Có **14 endpoint Backend khác nhau** trong bảng (danh sách/chi tiết/lịch sử và thao tác); hai nút ẩn/khóa cùng dùng một endpoint. Kiểm tra tài khoản thường ở BFF/Gateway nhận403; thiếu CSRF nhận403, lý do/trạng thái sai bị từ chối; Admin tự khóa bị từ chối. Tài khoản test và doanh nghiệp test được khôi phục active sau nghiệm thu, tin test giữ kết quả kiểm duyệt làm bằng chứng.

### Sửa lỗi phát hiện khi chạy dữ liệu thật

- `src/server/bff/admin/jobs-service.ts`: lấy tên kỹ năng từ response phân trang thực tế; xử lý cả dạng mảng legacy, không dùng mock. UUID doanh nghiệp theo định dạng canonical Java, vẫn từ chối chuỗi sai; DTO cho phép bản nháp chưa có title nên dùng nhãn `Chưa có tiêu đề`. Không đổi enum lạ thành trạng thái hợp lệ.
- `src/features/admin/schemas/jobs.ts`, `contracts/openapi.yaml`, generated types: đồng bộ định dạng mã doanh nghiệp của AdminJob, giữ UUID kiểm tra chặt ở các đối tượng khác. Types sinh bằng `npm.cmd run gen:api`.
- `src/server/bff/admin/dashboard-service.ts`: lấy số tin ACTIVE qua API Admin khi có. Không phụ thuộc truy vấn public jobs cũ trong trường hợp Backend đã cung cấp Admin API; khi thiếu số liệu không thay bằng mock. ACTIVE là trạng thái tin, không tự suy ra tin đang công khai/đủ điều kiện nhận ứng tuyển.
- `tests/unit/admin-moderation-service.test.ts`, `tests/unit/admin-dashboard-service.test.ts`: thêm ca response kỹ năng phân trang, bản nháp null title, UUID legacy và Dashboard không phụ thuộc public jobs401.
- `tests/integration/admin-moderation-live.spec.ts`: kiểm thử UI thật với fixture manifest riêng, không stub dữ liệu nghiệp vụ; đọc danh sách, search, khóa/mở khóa qua dialog, reload, lịch sử, tin đã xử lý, mobile và nút đình chỉ doanh nghiệp.
- `tests/integration/admin-api-audit.spec.ts`: chờ response overview thật trước khi kiểm tra snapshot, phù hợp dev cold start; vẫn bắt buộc HTTP200 và dữ liệu UI đúng.

### Kết quả kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| `contract:lint` / `gen:api` | PASS; 4 warning contract cũ; generated types bằng script. |
| `typecheck` | PASS. Lượt đầu quét nhầm source Backend trong tmp; đã chuyển artifact ra ngoài Frontend rồi chạy lại. |
| `lint` | PASS, 0 lỗi/10 warning cũ. Lượt scan trùng lúc di chuyển artifact gặp ENOENT; đã chạy lại sau khi hoàn tất. |
| Full unit test | **588/588 PASS, 79 file**; baseline đợt trước586, thêm2 ca. Đây là unit test, không tính thành nghiệm thu Backend thật. |
| HTTP thật: thao tác tài khoản/tin/doanh nghiệp và bảo mật | 77 kiểm tra PASS ở lượt đầu; 2 lỗi Dashboard được sửa rồi kiểm tra lại ở lượt cuối. Không đổi kết quả file cũ thành PASS giả. |
| HTTP thật: kiểm tra lại sau sửa, chỉ đọc | 37/38 đúng kỳ vọng. Probe Admin Gateway users gửi Origin3100 trực tiếp bị CORS403 (Auth chỉ cho Origin3000); BFF không forward Origin nên luồng thật vẫn200. Đã sửa probe cho giống header BFF, kiểm tra lại **10/10 PASS**: Admin Gateway users/jobs200, candidate403, login/CSRF/logout đúng. Không nới CORS/security Backend. Kết quả cũ và recheck được lưu riêng, không sửa lịch sử thành PASS. |
| Playwright dữ liệu thật | **2/2 PASS**: `admin-moderation-live.spec.ts` và `admin-api-audit.spec.ts`, lượt cuối4.3phút. Gồm bảng toàn cục/search/chi tiết, UI khóa/mở khóa + reload/history, danh sách tin test/loại tin xóa mềm, nút đình chỉ, Dashboard, mobile375px và hồi quy audit/detail/location/day-week-month/order-reload. Các thao tác duyệt/từ chối/ẩn/xóa mềm/đình chỉ/khôi phục đã thử qua HTTP BFF thật; không quy các bước đó thành click UI thật nếu bài browser chỉ đọc trạng thái. |
| Backend | JAR/image dựng được; 8 healthcheck PASS. Không sửa logic Backend, chưa chạy Backend unit suite trong đợt runtime này. |
| Giao dịch tài chính, tra cứu thuế bên ngoài, AI/CDC end-to-end | NOT RUN/BLOCKED điều kiện môi trường. Không ghi dữ liệu trên VPS. |

### Xem kết quả ngay

1. Mở `http://localhost:3100/admin/login`; đăng xuất/đăng nhập lại nếu còn phiên của môi trường cũ. Dùng thông tin trong Backend `.env.admin.local`, không đổi mật khẩu bằng cách sửa file env.
2. `/admin/users`: tìm `TEST API ADMIN 9d15b8f2` → mở ứng viên test → khóa/mở khóa → tải lại → xem lịch sử. Chỉ thử ghi lên tài khoản test này.
3. `/admin/jobs`: tìm cùng nhãn → thấy ba tin (đang đăng/đã từ chối/đã ẩn). Tin thứ tư đã xóa mềm nên không có trong danh sách; chi tiết và lịch sử vẫn được giữ.
4. `/admin/companies`: tìm cùng nhãn → mở doanh nghiệp test → thấy nút đình chỉ. Trạng thái hiện tại đã được khôi phục, xác minh vẫn VERIFIED từ dữ liệu fixture, không phải kết quả xác minh pháp lý mới.
5. `/admin/dashboard`: các tổng user/job mới có nguồn thật. Thống kê sâu/giám sát vẫn thể hiện giới hạn API.

Backend mới đang chạy, không cần khởi động thêm server. Lần sau, nếu đã dừng, chạy:

~~~powershell
Set-Location -LiteralPath 'E:\PBL_Backend\BE_TALENT_AI'
docker compose --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml up -d --no-build
docker compose --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml ps
Set-Location -LiteralPath 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
npm.cmd run dev -- --port 3100
~~~

Nếu cổng3100 đang có Next.js thì dùng server hiện có, không chạy thêm. Không dùng script stack cũ trong lúc giữ runtime mới. Cấu hình này dựa vào snapshot/image private đang có trên máy; teammate cần môi trường Backend tương ứng, không lấy folder env/dump này đưa lên Git.

Chạy test UI thật (chỉ môi trường local riêng, fixture đã chuẩn bị):

~~~powershell
$env:TALENTAI_ADMIN_ENV_FILE='E:\PBL_Backend\BE_TALENT_AI\.env.admin.local'
$env:TALENTAI_ADMIN_FIXTURE_FILE='E:\PBL_Backend\BE_TALENT_AI\tmp\admin-runtime-20261201\fixtures.json'
$env:TALENTAI_FRONTEND_URL='http://localhost:3100'
npm.cmd run test:admin-real -- admin-moderation-live.spec.ts admin-api-audit.spec.ts
~~~

### Phần còn lại

- **BACKEND_ONLY**: đổi vai trò tài khoản và mở ẩn tin đã có Backend, nhưng chưa có form/nút tương ứng trong UI hiện tại; không tạo thêm giao diện trong đợt này.
- **BLOCKED_BACKEND/PARTIAL**: thống kê ứng tuyển/tuyển dụng/chỉ số hệ thống và giám sát log/cảnh báo theo audit trước; không dùng dữ liệu mock để lấp chỗ trống.
- **NOT RUN**: hoàn tiền thực, chứng từ thanh toán, AI, tra cứu thuế nhà cung cấp và kiểm tra toàn bộ việc lan truyền khóa/đình chỉ qua Kafka/CDC tới các luồng công khai. Kafka có cảnh báo consumer coordinator trong log; healthcheck không chứng minh các luồng sự kiện đã được nghiệm thu.
- Quan sát riêng: truy vấn public Jobs cũ `GET /api/v1/jobs?sort=publishedAt,desc&page=0&size=1` trả401 trong runtime mới. Không sửa security Backend hoặc tuyên bố public/recruiter flow đã hoàn thiện; Dashboard đã chuyển sang API Admin phù hợp. Cần đối chiếu riêng khi nghiệm thu luồng công khai.
- Giữ nguyên các giới hạn đã ghi trong lịch sử. Không commit/push hoặc chỉnh source Backend gốc.

### Bằng chứng kiểm thử local

- `E:\PBL_Backend\BE_TALENT_AI\tmp\admin-runtime-20261201\real-results.json`: lượt HTTP ghi/đọc đầu tiên, giữ nguyên kết quả ban đầu.
- Cùng folder: `final-read-results.json` (đọc lại dữ liệu sau sửa), `gateway-policy-results.json` (xác minh quyền với header đúng), `fixtures.json` (ID dữ liệu test). Tất cả local/ignored.
- Frontend `test-results/admin-real/admin-moderation-live-isol-e1bd2-ions-and-moderation-history-chromium/`: `real-user-detail.png`, `real-jobs-list.png`, `real-job-detail.png`, `real-job-mobile.png`. Đã xem ảnh desktop/mobile: nội dung đúng dữ liệu test, không tràn trang375px.
- Backend repository gốc `git diff --quiet`: exit0. Gateway health200, Frontend login200; stack cũ7container exited, stack mới8container healthy ở kiểm tra cuối.
- Không còn lỗi tích hợp Admin đã xác định trong phạm vi runtime mới sau các lượt sửa/recheck. Các phần BLOCKED/NOT RUN nêu trên vẫn chưa được nghiệm thu.


<a id="admin-local-restore-20261201"></a>
## Khôi phục local và hoàn thiện kết nối Admin — 01/12/2026

Mục này thay thế kết luận môi trường của các lượt cũ; lịch sử bên dưới/trước đó được giữ nguyên. Không đối chiếu SRS.

### Phiên bản, môi trường và phạm vi thay đổi

- Backend `feat/admin-local-integration/de85f15`, đã chứa `origin/main/2de0d1b`; frontend `feat/admin-interface/badc4cf` và toàn bộ thay đổi local trước lượt này. Không pull/merge/chuyển branch/reset/commit/push.
- Backend tracked diff vẫn rỗng. Không sửa Java, controller, gateway source, nghiệp vụ hoặc tạo API Backend. Giữ các test untracked của người dùng.
- Runtime local là project `talentai-admin-next`: Auth, Company, Jobs, Payment, Gateway, PostgreSQL, Redis, Kafka. Tám container healthy, chỉ Gateway publish `127.0.0.1:8000`. Các datasource **và Flyway** đều trỏ PostgreSQL trong mạng container riêng; không sử dụng `.env` Neon gốc để khởi động stack này.
- Images Auth/Company/Jobs/Gateway vẫn snapshot `2de0d1b`, Payment baseline; chưa rebuild từ merge commit `de85f15`. Database/volume riêng và dữ liệu hiện có được giữ lại.
- `.env.local` chỉ thay `BACKEND_API_URL`: VPS → `http://localhost:8000/api/v1`, và `BACKEND_TIMEOUT_MS`: 20000 → 60000 để phù hợp local chậm. Có bản sao private trước sửa, không ghi đè toàn file.
- Giữ nguyên `DATA_MODE=mock`; `ADMIN_DATA_MODE`, `COMPANY_DATA_MODE`, `ADMIN_CATALOG_DATA_MODE`, `JOB_DATA_MODE=real`; `PROFILE_DATA_MODE`, `APPLICATION_DATA_MODE`, `MATCHING_DATA_MODE=mock`. Auth luôn dùng Gateway thật. Không dùng mock để kết luận Backend hoạt động.
- Runtime private chỉnh `APP_SERVICES_COMPANY_URL=http://company-service:3003` đúng property Auth đang đọc; Gateway timeout proxy65s/request70s. Không thay credential/database hoặc logic nghiệp vụ.
- Frontend được build và chạy ở `http://localhost:3100`. Kiểm tra PID của chính repo trước khi restart, không mở hai Next server cùng cổng. Môi trường này dùng một bộ source; xem [hướng dẫn chuyển môi trường](admin-environments.md).

### Sự cố Docker khi phục hồi — cần lưu lại

Docker Engine ban đầu lỗi500, Desktop không sẵn sàng. Khi Docker Desktop khởi động lại, chính sách restart cũ tự bật stack `talentai-admin` dùng cấu hình database nhóm. Ngay khi phát hiện đã dừng cả stack cũ và đặt `restart=no`, giữ nguyên container/volume; hiện stack cũ không chạy.

Không chủ động thực hiện SQL/migration trên database nhóm. Log Auth/Jobs/Payment của lần tự bật ghi schema đã hiện hành, không cần migration; log Company đã kiểm tra chưa đủ chứng minh toàn bộ tác động. Vì vậy **không khẳng định database nhóm chưa từng bị kết nối trong sự cố tự khởi động**. Mọi fixture và thao tác nghiệp vụ kiểm thử của lượt này chỉ dùng database test có kiểm tra đích trước khi ghi.

### Những kết nối vừa hoàn thiện

Trong bảng, BFF có prefix `/api/bff`, Backend có prefix `/api/v1`. Tất cả thao tác Admin dùng phiên thật, ADMIN authorization, bearer phía server, HttpOnly cookie, Origin/CSRF và response validation; không fallback mock khi real.

| Module/thành phần | BFF → Backend | Trước → sau | Kiểm chứng |
|---|---|---|---|
| Báo cáo → xem tin bị báo cáo | GET `/admin/jobs/{id}` → GET `/admin/jobs/{id}` | Preview dùng API/link công khai → dùng chi tiết Admin và link `/admin/jobs/{id}`, xem được tin ẩn | HTTP chi tiết tin ẩn và báo cáo local200; unit kiểm tra không gọi public API; browser kết quả ghi bên dưới |
| Doanh nghiệp → số tin | GET `/admin/companies/{id}` → GET `/admin/jobs?companyId={id}&page=0&size=1` | Ô trống → `totalElements` thật, mặc định **không tính tin xóa mềm** | HTTP đối chiếu tổng Gateway/BFF khớp; lỗi không tự gán0 |
| Doanh nghiệp → lịch sử xử lý | GET `/admin/companies/{id}` → GET `/admin/audit-logs?resourceType=COMPANY&page=...&size=100` | Bị ẩn vì không hỗ trợ note xác minh → hiển thị audit theo đúng resourceId, thời gian/lý do/action/actorId | HTTP đọc lại lịch sử SUSPEND/RESTORE; đọc đủ trang, quá giới hạn100trang báo không khả dụng |
| Nhật ký → tên hành động | GET list/detail `/admin/activity-logs` → `/admin/audit-logs` | Raw SUSPEND/RESTORE/VERIFY… hiện other → chuẩn hóa `company.suspend`, `company.restore`,… theo resourceType | Unit mapping/filter; list/detail thật đã có từ trước |
| Người dùng → **UI đổi vai trò mới** | PUT `/admin/users/{id}/role` → PUT `/admin/users/{id}/roles` | Backend có nhưng chưa có form/adapter → chọn tập vai trò, lý do5–500, xác nhận trước/sau, lỗi nghiệp vụ, không gửi đồng thời/retry ghi | HTTP đổi fixture candidate↔candidate+ADMIN, đọc lại, phiên cũ401, khôi phục vai trò ban đầu; quyền/CSRF403 |
| Tin → **nút và form mở ẩn mới** | POST `/admin/jobs/{id}/restore` `{note}` → PATCH `/admin/jobs/{id}/unhide` `{reason}` | Backend có chưa nối → nút chỉ khi HIDDEN, lý do, xác nhận, lấy trạng thái Backend | HTTP HIDDEN→PAUSED và history, reload đúng, đã đưa fixture về HIDDEN; không tự công khai ACTIVE |

`historyAvailable` và `jobCountAvailable` phân biệt rỗng/0 thật với upstream chưa đọc được. Lỗi401/403 không bị che thành dữ liệu phụ thiếu. Mutation đình chỉ/khôi phục dùng response đã xác nhận từ Backend để tránh projection cũ ghi đè trạng thái vừa lưu.

Đổi vai trò gửi **toàn bộ tập roles**, enum chuyển uppercase tại BFF. Backend kiểm tra self-demotion, Admin cuối cùng và điều kiện hồ sơ/doanh nghiệp khi bỏ RECRUITER; Frontend không tự nới các quy tắc đó. Lịch sử Auth/Jobs vẫn là feed riêng từng đối tượng, không giả là đã có global audit liên dịch vụ.

### Bảo toàn và hồi quy các phân hệ

URL Backend dùng chung cho Auth và các module real của Candidate/Employer, nên chuyển VPS trước đó có ảnh hưởng nguồn dữ liệu của cả hai phân hệ. Lần này chỉ trả lại local và giữ nguyên mọi mode; không sửa UI/nghiệp vụ Candidate/Employer.

Ba adapter đọc Jobs public, Candidate saved-jobs và Recruiter jobs dùng `getBackendTimeoutMs(5000)` thay timeout5s cố định; mặc định5s vẫn giữ nếu không cấu hình. Unit hồi quy49/49PASS. Không thay endpoint, schema, phân quyền hoặc cơ chế retry ghi.

Fixture có hai tài khoản riêng, một doanh nghiệp và bốn tin mang marker test. Phát hiện bốn tin thiếu category_id gây lỗi mapper công khai; đã gán danh mục đang hoạt động **chỉ cho bốn tin này** sau khi kiểm tra ID/company/creator/marker. Không sửa tin sao chép khác hoặc Backend mapper. Một báo cáo test liên kết tin HIDDEN phục vụ preview. Đổi quyền/mở ẩn đã được đọc lại rồi khôi phục trạng thái ban đầu.

### Kết quả kiểm thử mới của lượt này

- **PASS** `contract:lint` (4 warning cũ), `gen:api` bằng script, `typecheck`, `lint` (0error/10warning cũ), production build53trang.
- **PASS 605/605 unit test, 80file**; tăng17 so với588 của lượt trước. Sau thay timeout, chạy thêm3file hồi quy **49/49PASS**. Lượt full đầu604/605 đã phát hiện response trạng thái doanh nghiệp bị đọc đè; đã sửa và full suite chạy lại PASS.
- HTTP Backend thật: Admin login/session/logout; users/jobs/companies/reports/catalog/orders/refunds/audit/overview/company-series; company count đối chiếu; role mutation+session revocation; unhide+history; candidate/recruiter bị từ chối403 ở BFF và Gateway. Thiếu CSRF bị403. Không thực hiện giao dịch tài chính.
- Candidate profile/CV/applications và Employer stats vẫn **mock theo cấu hình cũ**; chỉ xác nhận hồi quy vận chuyển/role, không nghiệm thu Backend thật cho các phần đó.
- Các lượt cold timeout503 và lỗi trình duyệt đầu được giữ là thất bại, không đổi thành PASS dựa trên health. Chi tiết lượt cuối bổ sung ở mục nghiệm thu cuối dưới đây.

### Kết quả VPS được giữ lại, không kiểm thử ghi

Lượt chuyển VPS trước đó có health/docs phản hồi, login200, me200, audit200; `GET /api/v1/companies?page=0&size=1` trả **503 COMPANY_SEARCH_UNAVAILABLE**; Dashboard/company-series503 vì phụ thuộc Company search/projection. Industries/skills public200. Lần này không đổi lại VPS và không gọi thao tác ghi trên VPS. Không xem local PASS là chứng minh VPS đã được sửa.

### Phần còn thiếu hoặc chưa đủ điều kiện nghiệm thu

- BLOCKED_BACKEND: thống kê applications/recruitment/system-metrics và chuỗi thời gian users/jobs/applications/logins/AI chưa có API tổng hợp phù hợp được xác minh; giám sát logs/alerts/resolve chưa có API tương ứng. Không chế số liệu từ mock/metrics suy diễn.
- BLOCKED_BACKEND: CRUD/bật tắt địa điểm; bật/tắt ngành; aliases/bật tắt kỹ năng; metric sử dụng thiếu trong DTO. CRUD hiện có vẫn giữ nguyên.
- PARTIAL: lý do verify/reject cấp hồ sơ, verifiedAt/owner công ty, lastLogin/counters người dùng thiếu DTO; audit toàn hệ thống chưa tổng hợp Auth/Jobs/Payment; chưa có workflow ràng buộc chế tài với báo cáo. Không tạo endpoint trùng.
- BLOCKED: nguồn tra cứu thuế có fallback minh họa phía Backend, cần provider/metadata; Cloudinary/provider ngoài mạng không được nghiệm thu đầy đủ trong mạng test cách ly.
- NOT RUN ghi tài chính: hoàn tiền thành công/xác nhận thủ công/hủy cần dữ liệu sandbox và bằng chứng nghiệp vụ phù hợp. Adapter/UI cũ được giữ; không gọi trên VPS hoặc tiền thật.
- NOT TESTED đầy đủ: lan truyền khóa user/đình chỉ doanh nghiệp qua Kafka/CDC tới mọi service. Health8container không thay thế nghiệm thu stack Candidate/Employer đầy đủ; Profile/Application/Matching ngoài stack vẫn giữ mock.

### File của đợt này

- Contract/types: `contracts/openapi.yaml`, `contracts/examples/admin-user-roles.json`, `admin-job-unhide.json`, `src/lib/api/generated/schema.d.ts` (generated bằng script).
- Adapter: `src/server/bff/admin/users-service.ts`, `jobs-service.ts`, `company-verification-service.ts`, `dashboard-service.ts`, `integration-service.ts`; `admin-users-handler.ts`, `admin-jobs-handler.ts` cho preview mock cùng contract.
- UI/schema/client: `src/features/admin/components/users/user-roles-form.tsx`, `admin-user-detail.tsx`, `admin-users.tsx`; `components/companies/admin-company-detail.tsx`, `company-moderation-form.tsx`; `components/jobs/job-moderation-form.tsx`; `schemas/users.ts`, `companies.ts`, `jobs.ts`; `services/users.ts`, `jobs.ts`; `user-messages.ts`, `job-messages.ts`, `job-rules.ts`, `activity-rules.ts`, `index.ts`.
- Báo cáo: `src/features/reports/services/admin-reports.ts`, `components/admin-report-detail.tsx`.
- Timeout hồi quy: `src/server/bff/public/job-service.ts`, `candidate/saved-jobs-service.ts`, `recruiter/job-posting-service.ts`.
- Kiểm thử/cấu hình: `tests/unit/admin-completion.test.ts`, `admin-moderation-service.test.ts`; `tests/integration/admin-completion-live.spec.ts`, `scripts/set-backend.mjs`, tài liệu trạng thái/audit/môi trường. Các thay đổi khác có sẵn trong Git diff vẫn được bảo toàn, không nhận là toàn bộ do lượt này tạo.
- Local-only: `.env.local`, snapshot/backup/log/test evidence, Compose runtime private dưới `BE_TALENT_AI/tmp/`. Không commit file chứa secret.

### Kiểm tra thủ công

1. Mở `http://localhost:3100/admin/login`, đăng nhập tài khoản **local** từ file private. Cookie VPS không dùng cho database test.
2. `/admin/users` → chọn tài khoản test → Đổi vai trò → chọn roles → nhập lý do → Tiếp tục → Xác nhận → reload → kiểm tra vai trò/lịch sử. Khôi phục role test ban đầu.
3. `/admin/jobs` → lọc tin test HIDDEN → Mở ẩn tin → lý do/xác nhận → reload phải PAUSED. Không xem đó là tin công khai; có thể ẩn lại dữ liệu test.
4. `/admin/companies` → doanh nghiệp test → so số tin với Admin jobs lọc company; xem lịch sử có đình chỉ/khôi phục, không tự giả ghi chú xác minh.
5. `/admin/reports` → báo cáo test của tin HIDDEN → preview phải đọc chi tiết Admin và mở `/admin/jobs/{id}`.
6. Kiểm tra Candidate/Recruiter ở phiên trình duyệt riêng để cookie mỗi role không ghi đè nhau. Không dùng tài khoản/đơn hàng thật để thử thao tác ghi.


### Nghiệm thu cuối — bổ sung sau khi xử lý hồi quy Employer

**PASS 611/611 unit test, 80file**, tăng23 so với588 trước đợt này. Full suite cuối chạy sau bản sửa trạng thái Employer. Bộ605/605 ở bước trước cũng đã PASS; kiểm tra riêng ba adapter đọc49/49 và nhóm posting/management44/44PASS. Contract lint4warning cũ, generate theo script, typecheck, lint0error/10warning cũ và **build cuối53trang đều PASS**.

**PASS 6/6 Playwright composite test trên bản production build local**, gồm audit detail/catalog/statistics/orders cũ; Admin roles/unhide/company-count/history/report-preview; Candidate auth/role-routing/logout; Recruiter auth/role-routing/logout; các API đọc thật Candidate/Recruiter và chuyển quyền bị cấm; users/jobs moderation cũ. Sau đó restart Next dev và chạy lại **3/3 browser test Admin/Candidate/Recruiter PASS**. Frontend được giữ chạy **Next dev3100** sau nghiệm thu, Gateway8000 và8container test vẫn hoạt động. Không mở thêm server trùng cổng.

| Phân hệ / kiểm tra | Nguồn | Kết quả cuối |
|---|---|---|
| Admin login/session/logout, users/jobs/company/report/catalog/order/refund/audit/overview/company-series | Gateway/BFF local thật | PASS; không ghi tài chính |
| Đổi role và mở ẩn | Chỉ fixture riêng | PASS; reload thấy trạng thái đã lưu; role cũ/hidden được khôi phục |
| Danh sách tin công khai Candidate | Jobs/Company local thật | PASS200 sau sửa category của fixture |
| Candidate saved-jobs | `/api/bff/candidate/saved-jobs` → `/api/v1/saved-jobs` | PASS200; route probe `/api/bff/saved-jobs` ban đầu sai, không coi lỗi đó là lỗi sản phẩm |
| Employer company/jobs | Company/Jobs local thật | PASS200 sau đồng bộ schema/mapper trạng thái kiểm duyệt |
| Candidate profile/CVs/application-tracking; Employer overview/funnel | Mock theo mode cũ | PASS hồi quy UI/vận chuyển; **không phải PASS Backend thật** |
| Candidate/Recruiter vào Admin | BFF và Gateway | 403, browser điều hướng về đăng nhập Admin |
| Thiếu CSRF / Origin sai | Request ghi Admin thật | 403, không thay đổi dữ liệu |
| Gỡ RECRUITER khi còn sở hữu doanh nghiệp | Auth→Company internal local thật | 409, vai trò giữ nguyên; xác nhận cấu hình URL nội bộ đã dùng đúng |
| Phiên cũ sau đổi quyền; phiên sau logout | Auth local thật | 401 |
| Loading/error/retry audit drawer | Inject response503 riêng trong test UI | PASS UI, không tính là dữ liệu Backend thật |
| Hoàn tiền/xác nhận thủ công/hủy tài chính | Thiếu sandbox/bằng chứng test phù hợp | NOT RUN/BLOCKED; không giao dịch thật |

Hồi quy Employer phát hiện: Backend trả PENDING_REVIEW/REJECTED/HIDDEN hợp lệ nhưng JobPostingRecord, schema và mapper cũ chỉ chấp nhận5trạng thái. Đã đồng bộ **8enum Backend** ở OpenAPI, Zod, bộ lọc và mapper; giữ nguyên các trạng thái cũ và hành vi EXPIRED→closed đã có. UI Recruiter đã có nhãn cho ba trạng thái mới nên không thiết kế lại giao diện, không đổi quy tắc publish/pause/reopen. Enum không biết vẫn bị từ chối, không ép về trạng thái hợp lệ.

File thêm vào danh sách thay đổi ở trên: `src/lib/api/job-posting-schemas.ts`, `src/lib/jobs/recruiter-filters.ts`, `src/server/bff/recruiter/job-posting-mapper.ts`, `tests/unit/job-posting-service.test.ts`; contract/generated types được sinh lại theo script.

ALREADY_CONNECTED: giữ login/auth/CSRF, user list/detail/lock/unlock/history, job list/detail/approve/reject/hide/soft-delete/history, company verification/documents/suspend/restore, reports status/note, các CRUD danh mục đã có, orders/refunds/transactions/cancel, audit list/detail và UI tax lookup. NEWLY_CONNECTED/hoàn thiện phần còn thiếu: sáu mục ưu tiên trong bảng phía trên. BLOCKED_BACKEND/PARTIAL/NOT RUN: giữ đúng các giới hạn đã liệt kê; không tuyên bố Admin đã hoàn thiện100% hay các service ngoài stack đã được nghiệm thu.

Các lỗi dev/Suspense/timeout ở lượt đầu và503 Employer trước sửa không được tính PASS. Sau khi build/restart môi trường sạch, các lượt production và dev cuối đã PASS. Đây không phải bằng chứng nguyên nhân nội bộ Next.js đã được xác định hoàn toàn; nếu lỗi render tái diễn cần giữ log và kiểm tra tài nguyên/Next dev, không đổi real sang mock để che lỗi.

Log của tiến trình chạy nền đã được chuyển từ cây Frontend sang thư mục private Backend `tmp/admin-complete-20261201/frontend-runtime`, tránh ghi file liên tục dưới cây được dev watcher theo dõi. Lượt test bị restart giữa chừng được ghi FAIL/ECONNRESET; nghiệm thu dev cuối chạy mới từ đầu, không tính lần bị ngắt là PASS.

Playwright ở lượt lỗi đầu có đưa header cookie vào báo lỗi. Đã thêm bộ lọc JWT/Cookie/Authorization trước khi in log, làm sạch artifact private, tắt trace/video và screenshot lỗi. Access token cũ đã hết hạn; refresh session tương ứng được xác nhận không còn hiệu lực trong Auth test DB (lọc đúng tài khoản private và cửa sổ phát hành của lượt test, không thu hồi phiên khác). Không có thao tác nào trên phiên VPS.

## Khôi phục cổng Gateway local — 2026-12-01

- Sau khi khởi động lại môi trường, `Test-NetConnection localhost -Port 8000` thất bại. Gateway có cấu hình publish8000 nhưng Docker không tạo được listener; tạo lại riêng Gateway trả lỗi Windows socket access forbidden. `netsh interface ipv4/ipv6 show excludedportrange protocol=tcp` xác nhận8000 thuộc dải Windows dành riêng7947–8046. Đây là lỗi cổng host, không phải thiếu API hay mất database.
- Chọn Gateway **http://localhost:18000/api/v1** sau khi kiểm tra bind thành công; không xóa dải cổng Windows hoặc restart dịch vụ mạng toàn máy. Runtime private `tmp/admin-runtime-20261201/runtime.env` chỉ đổi `GATEWAY_PORT=18000`; tạo lại riêng container Gateway. Tất cả8container test healthy. Bốn datasource và Flyway URL vẫn trỏ PostgreSQL test nội bộ, không dùng Neon gốc.
- Frontend vẫn **http://localhost:3100**, `.env.local` chỉ đổi `BACKEND_API_URL` từ8000→18000 trong lượt sửa cổng; giữ nguyên mọi data-mode/secret/timeout. Bản sao private trước thay đổi ở Backend `tmp/admin-complete-20261201/port-recovery-before`.
- Script `scripts/set-backend.mjs` bổ sung `local --port 18000`; mặc định8000 vẫn giữ cho máy khác. Từ nay trên máy này dùng `node scripts/set-backend.mjs local --port 18000`, tránh lệnh local mặc định đưa URL về cổng đang bị giữ. Test integration chấp nhận hai cổng local8000/18000; contract, BFF, UI và nghiệp vụ không đổi.
- Kiểm thử sau phục hồi: **19/19 smoke check PASS** qua BFF/Gateway thật: Admin/Candidate login/session/CSRF,6API đọc Admin(users/jobs/companies/orders/overview/audit), Candidate bị403 tại BFF và Gateway, thao tác thiếuCSRF bị403, logout và phiên sau logout401. Không ghi dữ liệu nghiệp vụ hay thực hiện giao dịch tài chính.
- Typecheck PASS; lint PASS (các warning cũ được giữ); unit **611/611 PASS**. Script --check đúng cổng và4tham số port không hợp lệ được kiểm tra; không thay contract nên không cần generate. Không chạy lại toàn bộ browser/mutation suite trong lượt sửa cổng; kết quả browser cũ ở trên thuộc lượt nghiệm thu trước.
- Khi kiểm tra ban đầu, stack cũ `talentai-admin` đang chạy trở lại; đã dừng đúng project và đặt restart=no cho7container, giữ nguyên volumes. Không suy đoán nguyên nhân stack này được bật lại; không kết luận nó chưa từng kết nối database nhóm trước thời điểm dừng. Không chạy Compose root hoặc `scripts/start-admin.ps1` để khởi động môi trường test này.
- Backend source không thay đổi; chỉ runtime private và các file Frontend cấu hình/tool/test/tài liệu liên quan cổng. Không commit/push/reset/pull, không xóa database/volume.

Lệnh kiểm tra hiện tại: `Test-NetConnection localhost -Port 18000`. Khởi động lại đúng stack bằng `docker compose --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml up -d --no-build --wait`. Giữ Frontend3100 hoạt động; không mở thêm instance cùng repo.

## Khôi phục đúng Gateway8000 theo yêu cầu — 2026-12-01

- Thay thế cấu hình cổng18000 ở mục trước: **Gateway hiện tại http://localhost:8000/api/v1**, Frontend vẫn http://localhost:3100. `GATEWAY_PORT=8000` trong runtime test private và `BACKEND_API_URL=http://localhost:8000/api/v1` trong `.env.local`; chỉ hai giá trị cổng/URL được đổi, các data-mode/secret/database được giữ nguyên.
- Xác minh IPv4 và IPv6 đều có TCP dynamic range1024–65534, khác mặc định Windows49152–65535. Đã chạy PowerShell Administrator qua UAC để khôi phục cả hai TCP dynamic range về start49152/count16384 và stop/start riêng WinNAT. Không restart HNS/Docker Desktop/Windows, không xóa port exclusion thủ công. Sau đó không còn exclusion7947–8046 và bind127.0.0.1:8000 thành công. Tham khảo [Microsoft: default dynamic TCP port range](https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/tcp-ip-port-exhaustion-troubleshooting).
- Backup tham số Windows cũ ở Backend private `tmp/admin-complete-20261201/windows-port-8000/before.json`; transcript và kết quả sửa cũng ở thư mục đó. Cấu hình trước chuyển lại8000 được lưu private trong `tmp/admin-complete-20261201/before-restore-8000`. Không đưa runtime.env/credential vào Git.
- Chỉ tạo lại Gateway của project `talentai-admin-next`, giữ7container còn lại và toàn bộ volumes. Gateway publish127.0.0.1:8000→container3000, HTTPhealth200; cả8container test healthy. Stack cũ `talentai-admin` vẫn dừng/restart=no. Frontend Next dev3100 đã restart, dùng Gateway8000, không chuyển sang VPS/Neon.
- **19/19 smoke check PASS mới trên8000**: Admin/Candidate login/session/CSRF;6API đọc Admin(users/jobs/companies/orders/overview/audit); tài khoản thường bị403 ở cả BFF/Gateway; thiếuCSRF bị403; logout204 và session sau logout401. Không có ghi dữ liệu nghiệp vụ hoặc giao dịch tài chính.
- Lượt này chỉ đổi môi trường và tài liệu, không đổi contract/logic ứng dụng. Typecheck/lint và611unit test đã PASS ở lượt sửa cổng ngay trước, không chạy lại cùng bộ khi không có thay đổi source mới. Không coi kết quả browser/mutation trước đó là đã chạy lại trong lượt chuyển cổng này.
- Dùng lại `node scripts/set-backend.mjs local --check` / `node scripts/set-backend.mjs local` (mặc định8000). Không cần `--port 18000`. Kiểm tra `Test-NetConnection localhost -Port 8000`. Backend source vẫn không thay đổi; không commit/push/reset/pull, không xóa database/volume.

<a id="admin-full-20261201"></a>
## Hoàn thiện Admin từ giao diện và API thực tế — 01/12/2026

### Phạm vi, môi trường và bảo toàn

- Backend `feat/admin-local-integration/de85f15`; Frontend `feat/admin-interface/badc4cf`. Không pull/merge/reset/commit/push. Backend tracked source và các test/demo untracked giữ nguyên; chỉ sửa Frontend. Toàn bộ thay đổi Frontend trước đợt này đã sao lưu private.
- Gateway8000, Frontend3100; Compose project `talentai-admin-next`,8container healthy. Datasource **và Flyway URL của cả4Java service** trỏ PostgreSQL test nội bộ; không Neon/migration chung. Source HEAD không đồng nhất tên tag image: Auth/Company/Jobs/Gateway đang dùng2de0d1b, Paymentbaseline. Đối chiếu12file controller/gateway liên quan với snapshot source đều khớp và đã gọi API thật; không tuyên bố toàn bộ image là bản build de85f15.
- `.env.local` giữ nguyên byte so với trước đợt này: `BACKEND_API_URL=http://localhost:8000/api/v1`, DATA_MODE mock; ADMIN/COMPANY/ADMIN_CATALOG/JOB real; PROFILE/APPLICATION/MATCHING mock. Auth luôn thật. Không đổi nguồn Candidate/Employer, không chuyển VPS. Swagger VPS không truy cập được bằng công cụ tham khảo; kết luận dựa source/OpenAPI local và Gateway thật.
- ALREADY_CONNECTED: giữ auth, users list/detail/lock/unlock/roles/history; jobs list/detail/moderation/unhide/history; Company verification/documents/suspend/restore/jobCount/history/tax lookups; CRUD industry/position/skill; orders/refunds/transactions/cancel; Company audit list/detail. Không xây lại các phần này.

### Phân loại trước và sau

| Thành phần | Trước | Sau |
|---|---|---|
| Monitoring health/metrics Gateway | BACKEND_ONLY / API_AVAILABLE_NOT_CONNECTED; toàn màn bị chặn | Nối BFF ADMIN và UI health, metrics trong statistics; phần log/cảnh báo vẫn BACKEND_MISSING |
| Chi tiết3danh mục và Company location lookup | API_AVAILABLE_NOT_CONNECTED | BFF GET + panel chi tiết, region đúng mô hình; mutation cũ giữ nguyên |
| Địa giới Jobs | BACKEND_ONLY | Cây chỉ đọc PROVINCE→WARD, tìm trong cấp/phân trang cấp đang xem; ID riêng |
| Bộ lọc ngành vị trí | PARTIALLY_CONNECTED | Bộ lọc UI dùng industryId thật trên danh mục đã tải đầy đủ |
| Snapshot vai trò/trạng thái/doanh nghiệp/ngành/tin/Payment | PARTIALLY_CONNECTED | BFF count bounded + panel thống kê; lỗi từng nhóm độc lập, snapshot toàn thời gian |
| Tin xóa mềm/list/counters | PARTIALLY_CONNECTED | includeDeleted từ UI→BFF→Gateway, đọc bằng chứng và counters thật, không có action cho tin đã xóa |
| Lọc người dùng ADMIN | API_AVAILABLE_NOT_CONNECTED ở UI | Thêm lựa chọn; dùng adapter/contract role hiện có |
| Audit trước/sau | PARTIALLY_CONNECTED | Hiển thị mã trạng thái được xác minh; không trả snapshot tự do chứa secret |
| Outage Dashboard/timezone/scan | PARTIALLY_CONNECTED | Cách ly source lỗi, không giả0; company series theo Asia/Ho_Chi_Minh, chặn trên1000record |
| Location CRUD/status/usage, App/recruitment stats, global logs/alerts/audit | BACKEND_MISSING | Ghi đúng service/controller/DTO/routing cần bổ sung, không tạo API giả |

### Các kết nối mới hoặc hoàn thiện

| Giao diện/BFF GET (prefix `/api/bff`) | Gateway/Backend GET | Mapping và nguồn | Kết quả |
|---|---|---|---|
| `/admin/monitoring/health` | `/health`, `/health/ready` | Gateway liveness + Redis ping; UP/DOWN/UNKNOWN/UNAVAILABLE, checkedAt, latency Gateway; không trả circuits | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/stats/system-metrics` | `/metrics` | Allowlist counter Gateway; requestCount, HTTP5xx percentage, mean latency, collectedAt; process-lifetime, không p95 giả | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/stats/breakdown` | `/api/v1/admin/users`, `/admin/companies`, `/admin/jobs`, `/admin/industries`, `/admin/orders/statistics` (các path sau cùng prefix `/api/v1`) | 23 truy vấn count size1 +2nguồn ngành/Payment; nhóm lỗi độc lập; không cộng roles để suy tổng; không quét tài khoản/tin | PASS_REAL_BACKEND, đối chiếu Gateway; partial outage PASS_UNIT_TEST |
| `/admin/catalog/administrative-locations?parentId` | `/api/v1/job-locations?parentId` | Số→chuỗi ID; code/name/PROVINCE hoặc WARD/parentId; chỉ cấp đang xem, không ghép ID Company | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/catalog/industries/{id}` | `/api/v1/admin/industries/{id}` | Tên/mô tả/companyCount; khớp ID, giữ ràng buộc xóa cũ | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/catalog/positions/{id}` | `/api/v1/admin/job-categories/{id}` | categoryId/name/industryId/isActive; form CRUD cũ giữ nguyên | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/catalog/skills/{id}` | `/api/v1/skills/{id}` | skillId/skillName; không giả alias/status/count | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/catalog/locations/{id}` | `/api/v1/locations` | Lookup chính xác ID từ danh sách tham chiếu đầy đủ, trả tên/vùng;404 nếu không có | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/jobs?includeDeleted=true` | `/api/v1/admin/jobs?includeDeleted=true` | boolean strict, mặc địnhfalse; giữ paging1→0; record xóa mềm không có action | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/jobs/{id}` | `/api/v1/admin/jobs/{id}` | Bổ sung stats.viewCount/applicationCount, giữ0 thật, null là chưa có; không dùng làm aggregate Applications toàn hệ thống | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/users?role=admin` | `/api/v1/admin/users?role=ADMIN` | Tùy chọn UI mới; BFF đã hỗ trợ trước, giữ tài khoản nhiều vai trò | PASS_REAL_BACKEND / PASS_BROWSER_TEST |
| `/admin/activity-logs/{id}` | `/api/v1/admin/audit-logs/{id}` | Chỉ thêm stateChange từ mã trạng thái allowlist; không dump old/new snapshot/IP/userAgent | PASS_REAL_BACKEND; UI regression PASS_BROWSER_TEST |


Tất cả BFF mới kiểm tra phiên và ADMIN, no-store, response validation, lỗi chuẩn. Request ghi hiện có giữ CSRF/Origin và bearer forwarding, không retry ghi. Browser không gọi trực tiếp Backend; health/metrics chỉ fixed path tại Gateway cấu hình, không URL do client truyền, không Actuator/Docker socket/cổng public mới. Nhóm snapshot dùng cố định25request; Gateway local giới hạn100/phút, nên test tôn trọng cửa sổ rate limit. Nguồn quy mô lớn cần aggregate Backend, không tăng giới hạn hoặc quét DB để lấp số liệu.

Các giá trị0 chỉ hiển thị khi Backend thực trả0. Field/nhóm lỗi hoặc chưa có nguồn hiển thị chưa có dữ liệu, không fallback mock. Snapshot không nhận lọc ngày; charts còn dùng bộ lọc thời gian riêng; mean Gateway không phải p95, điểm đo hiện tại không phải uptime hoặc CPU/RAM toàn cụm. Counts job theo bộ lọc Backend có ghi rõ giới hạn persisted/effective status khi deadline đã qua.

### Kết quả kiểm thử trong đợt này

| Phân loại | Kết quả |
|---|---|
| PASS_REAL_BACKEND baseline | 19/19 kiểm tra auth, API Admin cũ, non-ADMIN và CSRF trước khi sửa |
| PASS_REAL_BACKEND mới | 54/54 core checks;15/15 bổ sung includeDeleted/counters/ADMIN filter; tất cả chỉ đọc nghiệp vụ, đối chiếu Gateway thật |
| PASS_REAL_BACKEND hồi quy3vai trò | 29/29 HTTP checks trên bản build3100: auth/logout/session; Candidate jobs/saved-jobs, Employer jobs theo mode thực; role/CSRF denied. Origin khác hoặc sec-fetch-site=cross-site với CSRF hợp lệ bị403. Company Employer được nghiệm thu trong browser hồi quy |
| PASS_UNIT_TEST | **650/650 test,81file**, trước đợt611/80file; thêm39test. Có invalid schema, enum/count, partial outage, auth/CSRF, no mock fallback, date +07:00, bounded scan, deleted read-only |
| PASS_BROWSER_TEST | **10case khác nhau**:4case mới và6case hồi quy có sẵn, không phải cùng một invocation. Case danh mục375px lỗi tràn ngang ở lượt đầu; đã sửa grid min-width/table scroll và chạy lại chính case đó PASS. Lượt hồi quy đầu5PASS, case cuối bị ngắt vì3100 ngừng phản hồi; chạy lại Turbopack gặp HMR liên tục/timeout. Webpack dev có cold compile vượt30s và sau đó tự restart do giới hạn heap1536MB; máy có7,7GB RAM, không tăng heap làm quá tải máy. Ca cuối đã chạy lại PASS trên bản build production với assertion giữ nguyên. Không tính lượt thất bại là PASS; chưa xác định nguyên nhân tiến trình production trước đó thoát |
| Browser ghi test | Khóa/mở khóa account riêng, đổi role roundtrip, unhide→PAUSED→hide cleanup, reload đọc lại; fixtures được kiểm tra về role cũ/hidden/company ACTIVE |
| UI state test | Loading/empty/503/retry được inject **riêng trong browser test UI**; không tính payload inject là dữ liệu Backend thật |
| Contract/types/code | contract:lint PASS(4warning cũ), gen:api bằng script, typecheck PASS, lint0error/10warning cũ; build PASS53static pages |
| NOT_TESTED / BLOCKED | Không hoàn tiền/manual complete/hủy tài chính trên tiền thật; không có sandbox/chứng từ xác minh. Không nghiệm thu lại quyết định pháp lý bằng hồ sơ không phải test |
| Candidate/Employer giới hạn | Profile/CV/application-tracking và một số recruiter stats giữ mock như trước; không gọi các luồng đó là PASS Backend thật. Application/Profile/AI không nằm trong stack8container này |

Lưu ý kiểm thử Origin: cơ chế dùng chung `auth/cookies.ts:isTrustedOrigin` cho phép client không gửi Origin khi không khai báo cross-site, nhưng vẫn bắt buộc CSRF hợp lệ. Probe với ID không tồn tại trả404 đúng policy đó; không coi là đã bị403, không sửa policy dùng chung của Candidate/Employer trong đợt Admin. Lượt test đầu từng giả định thiếu Origin luôn403 đã FAIL kỳ vọng; sau đối chiếu source, sửa đúng kỳ vọng và bổ sung ca `Sec-Fetch-Site: cross-site` + CSRF hợp lệ phải403. Đây là kiểm thử bảo toàn hành vi cũ, không nới validation hoặc bỏ CSRF.

### Tổng hợp checklist giao diện

Số dưới là **nhóm chức năng có tên trong [checklist chi tiết](admin-api-inventory.md)**, không phải số endpoint hoặc tỷ lệ SRS. Đã nối không đồng nghĩa positive write vừa nghiệm thu lại. Cột nghiệm thu thật chỉ tính phạm vi có bằng chứng HTTP/browser trong đợt này; mục chỉ unit hoặc thiếu dữ liệu được ghi rõ.

| Phân hệ | Tổng nhóm đã xác định | Đã nối | Nghiệm thu thật lượt này | Còn thiếu kết nối/Backend | Giới hạn / blocker |
|---|---:|---:|---:|---:|---|
| Xác thực | 4 | 4 | 4 | 0 | Không có blocker mới |
| Dashboard | 4 | 4 | 3 | 0 | Đã sửa và PASS_UNIT_TEST; không cố ý dừng service để thử outage thật. |
| Người dùng | 10 | 6 | 6 | 4 | AdminUserDetailResponse không có dữ liệu và chưa có API ADMIN aggregate phù hợp. |
| Doanh nghiệp | 11 | 8 | 5 | 3 | Giữ integration; không tạo bằng chứng pháp lý hoặc ghi vào hồ sơ không phải test để nghiệm thu lại.; Transport/UI đã nối; Backend provider có fallback minh họa, chưa nghiệm thu nguồn đăng ký thật.; CompanyResponse/verification DTO thiếu field hoặc không lưu ghi chú; xem yêu cầu Backend. |
| Tin tuyển dụng | 8 | 8 | 6 | 0 | Nghiệp vụ đã nối; unit/regression giữ nguyên, không lặp hành động không thể hoàn nguyên trên fixture đã xử lý. |
| Báo cáo vi phạm | 4 | 3 | 2 | 1 | Không sửa kết luận báo cáo đã có chỉ để thử lại phần không thay đổi.; Thiếu command reportId/actionId/idempotency và lưu kết quả liên kết. |
| Danh mục | 19 | 13 | 10 | 6 | Giữ mutation đã hoàn thiện; không chạy lại toàn bộ CRUD trong lượt bổ sung phần đọc.; DTO/model hiện không có field/count hoặc bộ lọc aggregate đủ để BFF tính chính xác.; Company và Jobs chỉ có API đọc; hai bộ ID riêng, không ghép bừa. |
| Tài chính | 7 | 7 | 4 | 0 | NOT_TESTED positive write trong lượt này; không có sandbox/chứng từ xác minh an toàn. Không thiếu integration. |
| Nhật ký quản trị | 4 | 3 | 3 | 1 | Có history theo đối tượng, chưa có global list/detail nhiều service. |
| Giám sát | 6 | 2 | 2 | 4 | Chưa có nguồn/route ADMIN an toàn đầy đủ. Không proxy Actuator/Docker socket hoặc coi circuit CLOSED là healthy. |
| Thống kê | 10 | 7 | 7 | 3 | Giới hạn1000 bản ghi và timezone +07:00; quy mô lớn cần aggregate Backend.; Thiếu API Admin tổng hợp theo thời gian; không quét toàn DB hoặc dùng API ownership của Candidate/Recruiter. |
| Thông báo Admin | 1 | 0 | 0 | 1 | Notification Service/Mongo không thuộc runtime test8container; tạo201 còn phụ thuộc preferences để thực sự insert. Chưa có nghiệp vụ gửi thủ công và xác nhận lưu/delivery đầy đủ; không gửi thông báo thật. |

### Backend cần bổ sung và công việc tiếp theo

Đọc [yêu cầu Backend cụ thể](admin-backend-requirements.md). Các phần chính: CRUD/status/usage địa điểm cho đúng2mô hình; metadata danh mục; API Admin App/recruitment theo industry/time; aggregate users/jobs/company quy mô lớn; per-service health/log/alert/global metrics/audit; metadata User và Company; command chế tài gắn report. Tax provider cần source/failure contract rõ. Không yêu cầu tạo lại các API đã có.

BACKEND_ONLY/RUNTIME_BLOCKED đáng chú ý: `NotificationController POST /api/v1/notifications` có ADMIN; service/Mongo không nằm trong runtime test8container. Source `create` có thể trả đối tượng201 mà không insert khi preferences tắt in-app, nên chưa thể bảo đảm điều kiện đã lưu hoặc đã gửi bằng response hiện tại. Không tự thêm form gửi hoặc gửi thử cho tài khoản thật khi chưa xác minh nghiệp vụ/delivery. API đã tồn tại, không yêu cầu tạo trùng. Một số self-service/generic auth/account/plans không phải chức năng quản trị toàn hệ thống. Trong các module chính bên trên, API đủ contract/runtime đã được nối; phần thiếu DTO/aggregate được ghi riêng. Không suy ra API mới có trên VPS khi Swagger không xác minh được.

### File Frontend thay đổi riêng trong đợt này

- `contracts/examples/admin-administrative-locations.json`
- `contracts/examples/admin-health.json`
- `contracts/examples/admin-status-breakdown.json`
- `contracts/openapi.yaml`
- `docs/admin-api-audit.md`
- `docs/admin-api-inventory.md`
- `docs/admin-backend-requirements.md`
- `docs/project-status.md`
- `src/features/admin/components/admin.css`
- `src/features/admin/components/content/admin-catalog.tsx`
- `src/features/admin/components/content/catalog-read-panels.tsx`
- `src/features/admin/components/jobs/admin-job-detail.tsx`
- `src/features/admin/components/jobs/admin-jobs.tsx`
- `src/features/admin/components/system/admin-activity-logs.tsx`
- `src/features/admin/components/system/admin-monitoring.tsx`
- `src/features/admin/components/system/admin-statistics.tsx`
- `src/features/admin/components/system/gateway-health-panel.tsx`
- `src/features/admin/components/system/status-breakdown-panel.tsx`
- `src/features/admin/components/users/admin-users.tsx`
- `src/features/admin/job-messages.ts`
- `src/features/admin/query-keys.ts`
- `src/features/admin/schemas/activity-logs.ts`
- `src/features/admin/schemas/content.ts`
- `src/features/admin/schemas/expansion.ts`
- `src/features/admin/schemas/statistics.ts`
- `src/features/admin/services/expansion.ts`
- `src/features/admin/services/jobs.ts`
- `src/lib/api/generated/schema.d.ts`
- `src/server/bff/admin/admin-catalog-handler.ts`
- `src/server/bff/admin/admin-jobs-handler.ts`
- `src/server/bff/admin/admin-jobs-store.ts`
- `src/server/bff/admin/administrative-locations-service.ts`
- `src/server/bff/admin/catalog-service.ts`
- `src/server/bff/admin/dashboard-service.ts`
- `src/server/bff/admin/integration-service.ts`
- `src/server/bff/admin/job-categories-service.ts`
- `src/server/bff/admin/jobs-service.ts`
- `src/server/bff/admin/observability-service.ts`
- `src/server/bff/admin/status-breakdown-service.ts`
- `src/server/bff/handler.ts`
- `tests/integration/admin-api-audit.spec.ts`
- `tests/integration/admin-expansion-live.spec.ts`
- `tests/unit/admin-expansion.test.ts`
- `tests/unit/admin-job-categories-service.test.ts`
- `tests/unit/admin-jobs.test.ts`
- `tests/unit/admin-moderation-service.test.ts`

### Kiểm thử thủ công

1. Vào `http://localhost:3100/admin/login`, dùng tài khoản **local test** trong file private, không dùng tài khoản VPS. Mở monitoring: Gateway và Redis có trạng thái/checkedAt thật; log/cảnh báo chưa có API vẫn ghi rõ giới hạn.
2. Mở `/admin/catalog`: xem chi tiết ngành/vị trí/kỹ năng/địa điểm; lọc ngành ở vị trí. Tab Địa điểm: Company reference riêng; cây Jobs chọn cấp gốc→Xem cấp con→tìm trong cấp→Về cấp gốc. Nút CRUD địa điểm vẫn khóa đúng vì thiếu API; viewport375px chỉ bảng cuộn ngang, không cả trang.
3. Mở `/admin/statistics`: panel trạng thái có users/roles/companies/jobs/finance, doanh nghiệp theo ngành và timestamp; charts Company đổi day/week/month. Snapshot và metrics Gateway không thay đổi nghĩa theo form lọc ngày. Các khối Applications/Recruitment vẫn báo chưa có Backend, không0giả.
4. `/admin/jobs`: bật Bao gồm tin đã xóa mềm, mở fixture đã xóa; badge/availableActions chỉ đọc, counters từ Jobs có nguồn rõ. `/admin/users`: chọn Quản trị viên trong bộ lọc. Không dùng số CV/application chưa có API để suy tài khoản thiếu dữ liệu.
5. Account thường vào Admin bị từ chối. Chỉ dùng manifest fixture riêng để thử lock/roles/unhide; mọi thay đổi phải đọc lại sau reload và cleanup. Không bấm refund/manual complete trên dữ liệu không có sandbox/chứng từ phù hợp.

### Khởi động sau mỗi lần bật máy

Trên máy đã có runtime test private và image này; không chia sẻ credential/backup lên Git, không thay env-file bằng `.env` Neon gốc:

```powershell
Set-Location 'E:\PBL_Backend\BE_TALENT_AI'
docker info
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml config --quiet
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml up -d --no-build --wait
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml ps
Test-NetConnection localhost -Port 8000
```

Không chạy Compose mặc định hoặc `scripts/start-admin.ps1` với `.env` gốc của nhóm cho môi trường test này. Không `down -v`/prune/reset DB. File runtime dưới tmp đang cần để vận hành; không dọn trước khi có môi trường thay thế.

```powershell
Set-Location 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
node scripts/set-backend.mjs local --check
Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
# Nếu Next của repo đã chạy3100 thì dùng instance đó. Khi chưa chạy,
# bản build nhẹ hơn dev trên máy8GB, giữ nguyên .env.local:
$env:NODE_OPTIONS='--max-old-space-size=1536'
npm.cmd run build
npm.cmd run start -- --port 3100
# Khi cần hot reload và đã dừng đúng instance3100: npm.cmd run dev -- --port 3100 --webpack
```

Kết thúc để Next start3100 và Backend8000 hoạt động. Bản build được dùng để giảm tải trên máy8GB. Webpack là lựa chọn dev khi có đủ tài nguyên vì đã quan sát Turbopack HMR liên tục trên workspace này; không sửa package.json/next.config để áp đặt lên nhóm. Webpack dev dưới heap1536MB cũng từng tự restart; không tuyên bố dev đã ổn định. Chưa kết luận nguyên nhân HMR hoặc tiến trình production đầu tiên thoát; nếu tái diễn cần đối chiếu filesystem watcher/OneDrive và tiến trình Windows. Không chuyển VPS; `.env.local` nguyên byte, nguyên per-module mode. Có backup và kết quả private trong Backend tmp/admin-full-20261201, không đưa các file đó lên Git.

<a id="admin-notifications-20261202"></a>
## Notification Admin bằng Backend thật — 02/12/2026

### Phạm vi và môi trường

- Backend `feat/admin-local-integration/de85f15`, Frontend `feat/admin-interface/badc4cf`; giữ toàn bộ thay đổi local trước đợt này, không pull/merge/reset/commit/push. `.env.local` giữ nguyên byte, Gateway8000 và Frontend3100; không VPS/Neon/database chung.
- ALREADY_CONNECTED: adapter hộp thư Candidate/Recruiter và các chức năng Admin khác được giữ nguyên. NEWLY_CONNECTED: năm luồng Notification cho ADMIN, màn Hệ thống → Thông báo, chuông/popover và form gửi một người nhận.
- Từ8 thành **10 container healthy**: thêm `notification-service` và `notification-mongo`, cùng project `talentai-admin-next`. Mongo database `notifications_test`, volume `notification_mongo_data` do Compose tạo riêng; không public port Mongo hoặc Notification. Chỉ Gateway publish127.0.0.1:8000. Bốn datasource/Flyway Java cũ vẫn PostgreSQL test nội bộ.
- Mail/Firebase bị tắt bằng cấu hình literal; SMTP trỏ loopback; Notification chỉ nối mạng internal. Không dùng secret/provider nhóm, không gửi email/SMS/push. Kafka/Redis dùng đúng broker/cache test của project hiện có.
- Image Notification mới `talentai-admin-next-notification-service:local-20261202` được build từ HEAD và bản sửa wiring local; JAR digest được lưu trong manifest private. Image các service cũ giữ nguyên, không tuyên bố chúng là bản build lại từ HEAD.

### Contract và nghiệp vụ đã xác minh

| Chức năng | BFF | Gateway → Notification | Quyền / kết quả |
|---|---|---|---|
| Tạo yêu cầu | POST `/api/bff/admin/notifications` | POST `/api/v1/notifications` | ADMIN; xác minh recipient bằng Auth Admin detail; CSRF/Origin;201 `accepted`, storage/delivery `unverified` |
| Hộp thư cá nhân | GET `/api/bff/notifications` | GET `/api/v1/notifications` | Candidate/Recruiter giữ nguyên, bổ sung ADMIN; bearer principal quyết định người nhận |
| Số chưa đọc | GET `/api/bff/notifications/unread-count` | GET `/api/v1/notifications/unread-count` | Chỉ số của tài khoản hiện tại; lỗi không thành0 |
| Đọc một thông báo | PATCH `/api/bff/notifications/{id}/read` | PATCH `/api/v1/notifications/{id}/read` | Session/CSRF/Origin; foreign ID404; ADMIN BFF kiểm tra thêm recipientId trả về |
| Đọc tất cả | POST `/api/bff/notifications/read-all` | PATCH `/api/v1/notifications/read-all` | Giữ method BFF cũ để không phá Candidate/Recruiter; invalidate list/count sau xác nhận |


POST BFF nhận duy nhất `recipientId` UUID, `type` thuộc22 mã Backend, `channel=in_app`, `title` và `body`. BFF trim/validate, giới hạn title 200/body 10000 ký tự, map `title`→`subject`; không chấp nhận broadcast, danh sách recipients, email/push, metadata tùy ý hoặc recipientEmail do client cung cấp. Picker tìm qua Admin Users hiện có, tối đa10 kết quả mỗi lần; BFF kiểm tra lại người nhận tồn tại. Không tự đặt quy tắc cấm gửi tài khoản khóa khi Backend chưa quy định.

Backend `NotificationApplicationService.create` có thể trả201 nhưng không insert khi preferences của người nhận tắt in-app. UI và BFF vì vậy chỉ báo **API tiếp nhận**; `persistence=unverified`, `delivery=unverified`, không suy diễn đã lưu/đã giao/đã đọc. Trong test đã đối chiếu ba thông báo được lưu bằng Mongo thật; trường hợp tắt preference chỉ trên Candidate fixture trả201 và Mongo không có record, sau đó phục hồi preference ban đầu.

Không có API lịch sử toàn bộ thông báo do Admin gửi: không dựng danh sách giả từ hộp thư cá nhân. Không retry ghi tự động; có guard đồng thời trên UI và process-local guard tại BFF. Guard này không phải idempotency bền vững; nếu timeout phải kiểm tra người nhận trước khi gửi lại.22 mã Backend được dùng để tạo; bổ sung `subscription_activated`/`subscription_expired` cho read/label/contract, giữ mã mock cũ để không phá contract hiện hữu.

### Giao diện và realtime

- `/admin/notifications`: thông báo cá nhân có all/unread, pagination Backend, loading/empty/error/retry/làm mới; chọn một người nhận, nhập nội dung, xác nhận rồi mới gửi. Kết quả gửi không giả lập lịch sử đã gửi.
- Chuông ở header Admin: badge thật, popover5 thông báo gần đây, đánh dấu một/tất cả đã đọc, link xem toàn bộ. Lỗi count hiển thị trạng thái lỗi, không 0 giả. List và count được invalidate sau khi Backend xác nhận.
- Poll/refetch 30 giây khi tab hiển thị và refetch khi focus; query key có userId, không chia cache giữa tài khoản. Candidate/Recruiter giữ nguyên hành vi/polling/UI trước đó.
- Backend có `/ws/notifications`, STOMP CONNECT bearer và subscribe duy nhất `/user/queue/notifications`; Gateway có WS routing. Browser/BFF hiện không có cầu nối STOMP giữ token HttpOnly, nên **chưa nối WebSocket trực tiếp**. Không đưa bearer ra client/localStorage hoặc tạo endpoint WS mới. Polling là cơ chế thay thế đã triển khai; reconnect streaming/độ trễ realtime WS chưa nghiệm thu.
- Đã kiểm tra desktop và375 px bằng browser/screenshot. Không thay layout hoặc thiết kế Candidate/Recruiter.

### Lỗi Backend startup đã sửa

Source Notification chưa chạy được nguyên trạng do chuỗi phụ thuộc broker → config/interceptor → registry → TaskScheduler của broker tạo vòng. Đồng thời heartbeat của simple broker cần scheduler được gán rõ.

- Mới `config/NotificationSchedulingConfig.java`: scheduler độc lập2 thread, alias `notificationTaskScheduler`/`taskScheduler`.
- Sửa `security/WebSocketConnectionRegistry.java`: qualifier đúng scheduler độc lập.
- Sửa `config/NotificationWebSocketConfig.java`: inject scheduler và gán vào broker heartbeat.
- Mới `src/test/.../config/NotificationWebSocketStartupTest.java`: khởi tạo context thật với broker/registry/fanout, các dependency bên ngoài được mock, xác nhận broker start không có vòng.

Đây là wiring/lifecycle, không thay controller, DTO, quyền, nghiệp vụ gửi, REST endpoint hoặc migration. Không bật allow-circular-references để che lỗi. Test SMTP thật `RealEmailSendTest` luôn bị loại trừ.

### Kiểm thử và phạm vi bằng chứng

| Phân loại | Kết quả |
|---|---|
| PASS_UNIT_TEST Frontend | **684/684,82 file**, baseline650, tăng34; gồm schema, ownership, role, CSRF/Origin, lỗi, response không khớp, không fallback, chặn ghi đồng thời; không gọi đây là bằng chứng Backend thật |
| PASS_UNIT_TEST Backend | **25/25**, gồm test khởi động WebSocket mới; loại trừ RealEmailSendTest, mail/push tắt |
| PASS_REAL_BACKEND |73 kiểm tra luồng đầu đạt;6 probe Mongo dùng nhầm field DTO đã được sửa và xác minh lại chỉ bằng ID bản ghi cũ, không gửi lại.11 kiểm tra revalidation/Origin đạt, không còn lỗi chưa giải quyết |
| PASS_REAL_BACKEND outage |9/9: dừng riêng Notification và Mongo test lần lượt, list trả503 không mock; tự khởi động lại, đọc dữ liệu cũ được; cả hai healthy |
| PASS_REAL_BACKEND pagination |8/8: đọc trang1/2 size1 từ hai record hiện có, số trang/tổng/ID khác nhau; không tạo hàng loạt dữ liệu để bật nút UI |
| PASS_REAL_BACKEND regression |16/16 smoke: Auth, Users, Companies, Jobs, Reports, bốn Catalog, Orders/Refunds, Audit, Dashboard đọc thật; không lặp nghiệp vụ ghi ngoài Notification |
| PASS_BROWSER_TEST |4 case riêng biệt: Admin gửi/đọc/reload/cache+badge/375 px; UI loading/error riêng bằng injection; Candidate và Recruiter hiển thị chính thông báo thật đã gửi; Admin đánh dấu tất cả với một thông báo chưa đọc thật, xác nhận count về 0 và trạng thái được lưu sau reload. Lượt đầu2PASS, case3 lỗi locator trùng vùng toast; đã scope đúng popover và chạy lại riêng case3 PASS; case4 PASS |
| Contract/types/code |contract lint PASS4 warning cũ; gen bằng script; typecheck/lint PASS10 warning cũ; production build PASS. Lượt build đầu lỗi vị trí use-client đã sửa; lint contract từng gặp Node UV Windows khi thoát, chạy lại PASS |
| NOT_TESTED / giới hạn |Email/push/SMS không được bật hoặc gửi thật. Không nghiệm thu delivery/read receipt ngoài trường read của mailbox. WS streaming chưa nối; chưa click UI pagination với hơn 10 record, BFF pagination thật đã kiểm tra. Auth/Candidate/Employer ngoài các scope trên giữ nguyên mode cũ |

Chi tiết probe Mongo: DTO dùng `recipientId/read/readAt`, còn `@Field` lưu `recipient_id/is_read/read_at`. Lượt đầu API và UI đọc đúng nhưng6 assertion database sai tên field. Giữ kết quả lỗi ban đầu trong bằng chứng private, đọc lại đúng physical fields bằng ID đã có, xác nhận owner/subject và read_at thật; không đổi code nghiệp vụ hoặc dùng mock để đổi FAIL thành PASS.

### File Frontend trong đợt này

- `contracts/openapi.yaml`
- `docs/admin-api-audit.md`
- `docs/admin-api-inventory.md`
- `docs/admin-backend-requirements.md`
- `docs/project-status.md`
- `src/app/(admin)/admin/notifications/page.tsx`
- `src/features/admin/components/admin-shell.tsx`
- `src/features/admin/components/admin.css`
- `src/features/admin/components/notifications/admin-notifications.tsx`
- `src/features/admin/hooks/use-admin-notifications.ts`
- `src/features/admin/messages.ts`
- `src/features/admin/schemas/notifications.ts`
- `src/features/admin/services/notifications.ts`
- `src/features/notifications/index.ts`
- `src/features/notifications/labels.ts`
- `src/lib/api/generated/schema.d.ts`
- `src/server/bff/admin/notifications-service.ts`
- `src/server/bff/handler.ts`
- `src/server/bff/notifications/service.ts`
- `tests/integration/admin-notifications-live.spec.ts`
- `tests/unit/admin-notifications.test.ts`

Backend có bốn file wiring/test nêu trên và ghi chú bàn giao repository. Cấu hình private thay đổi tại `tmp/admin-runtime-20261201/compose.yml` và `runtime.env`; đã backup trước khi sửa, chỉ thêm Mongo credential local và service test. Không commit các file runtime/evidence/env/backup.

### Các phần còn cần Backend

Không phát hiện API mới cho CRUD địa điểm, thống kê application/recruitment theo ngành/toàn hệ thống, system log, cảnh báo hoặc global audit; source nghiệp vụ Backend vẫn ở cùng commit. Giữ BACKEND_MISSING và yêu cầu cụ thể ở `admin-backend-requirements.md`, không tạo dữ liệu giả.

Notification tạo/list/count/read/read-all đã NEWLY_CONNECTED và nghiệm thu local. API preferences/devices/subscriptions là tính năng phụ ngoài năm luồng được triển khai trong đợt này; chưa thêm giao diện Admin hoặc nhận quyền đọc hộp thư người khác. Nếu cần lịch sử gửi và kết quả stored/skipped/delivery rõ hơn, Backend cần contract riêng, không dùng mailbox để thay thế.

### Khởi động lần sau và kiểm thử thủ công

Các lệnh sau đã kiểm tra với image/private runtime hiện tại. Không chạy Compose mặc định hoặc scripts/start-admin.ps1 dùng `.env` gốc của nhóm cho môi trường test này. Không xóa volume hoặc thư mục runtime trước khi có cấu hình thay thế được xác minh.

```powershell
Set-Location 'E:\PBL_Backend\BE_TALENT_AI'
docker info
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml config --quiet
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml up -d --no-build --wait --wait-timeout 300
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml ps
Test-NetConnection localhost -Port 8000
```

```powershell
Set-Location 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
node scripts/set-backend.mjs local --check
Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
# Nếu instance repo đã chạy3100, dùng instance đó. Khi chưa có instance:
$env:NODE_OPTIONS='--max-old-space-size=1536'
npm.cmd run build
npm.cmd run start -- --port 3100
```


Nếu sửa Backend wiring và cần build lại image trên máy hiện tại: `python tmp/admin-notification-20261202/work.py build-notification` rồi `python tmp/admin-notification-20261202/work.py runtime`; helper chỉ dùng runtime test đã guard, không tạo API. Không đưa private helper/env/evidence lên Git như cấu hình dùng chung.

Thử thủ công: đăng nhập Admin local → Hệ thống → Thông báo → Tạo thông báo → tìm đúng tài khoản test hoặc chính Admin → nhập title/body → Tiếp tục → xác nhận. Chỉ kỳ vọng receipt tiếp nhận. Đăng nhập người nhận bằng context riêng → xem mailbox/count → đánh dấu đã đọc → reload. Đừng dùng tài khoản nhóm/VPS để thử. Mở chuông từ header để xem thông báo cá nhân; badge/error/empty có nguồn thật. Kết thúc giữ Backend8000 và Next start3100 hoạt động,10 container healthy.

<a id="admin-locations-20261202"></a>
## CRUD địa điểm Company đã nối thật — 02/12/2026

- NEWLY_CONNECTED / PASS_REAL_BACKEND: sáu API địa điểm được xác minh trong `tmp/company.json` và `tmp/admin-openapi-latest.json`; không còn kết luận thiếu CRUD Company từ source local cũ. UI hiện có `/admin/catalog` → Địa điểm mở thêm/sửa/xóa, nhập vùng, detail và kiểm tra sử dụng. Cây địa giới Jobs vẫn tách ID và chỉ đọc; bật/tắt Company location vẫn BACKEND_MISSING.
- Repo giữ `feat/admin-local-integration/de85f15` và `feat/admin-interface/badc4cf`, bảo toàn local diff; chỉ fetch remote để đọc, không pull/merge/checkout/commit/push. `origin/main` lúc fetch là `c9dba98`. Source API địa điểm lấy đúng upstream merge `0aae146` (#56), export vào private tmp, không tự tạo API hoặc sửa nghiệp vụ Backend.
- Runtime Company dùng image `talentai-admin-next-company-service:locations-0aae146`. Gateway dùng overlay `talentai-admin-next-gateway:locations-0aae146`, chỉ thay hai file upstream `routes.js` và Admin OpenAPI trên image cũ; không tuyên bố toàn bộ Gateway là latest main. Notification và các image còn lại giữ nguyên. 10/10 container healthy; Gateway8000, Next production3100.
- `.env.local`, runtime.env và environment của mọi service nguyên byte/giá trị. Company/Flyway vẫn database `company` ở PostgreSQL test nội bộ. Không kết nối VPS hoặc Neon, không public cổng mới. Compose private chỉ thay image/build context của Company/Gateway.

### API và giao diện

| BFF | Backend | Mapping |
|---|---|---|
| GET `/api/bff/admin/catalog/locations` | GET `/api/v1/admin/locations` | Danh sách đầy đủ; BFF tìm theo tên/phân trang; giữ region, ID số thành chuỗi |
| GET `/api/bff/admin/catalog/locations/{id}` | GET `/api/v1/admin/locations/{id}` + GET `/{id}/usage` | Detail và companyCount→usageCount; kiểm tra ID và inUse/count nhất quán |
| POST `/api/bff/admin/catalog/locations` | POST `/api/v1/admin/locations` | name/region, bỏ các trường UI tương thích; không giả lưu status/parent;201 |
| PUT `/api/bff/admin/catalog/locations/{id}` | PUT `/api/v1/admin/locations/{id}` | region rỗng→null; kiểm tra ID/nội dung phản hồi |
| DELETE `/api/bff/admin/catalog/locations/{id}` | DELETE `/api/v1/admin/locations/{id}` | Backend200/code200→BFF204;409 giữ nguyên khi đang dùng |


Form nhận tên 1–255 ký tự, vùng tùy chọn tối đa100 ký tự; không hiển thị cấp cha hoặc bật/tắt khi contract không có. Danh sách giữ region; lượt sử dụng lấy chính xác ở detail và kiểm tra trước xóa, không N+1 cho toàn danh sách. Backend vẫn kiểm tra ràng buộc cuối cùng khi DELETE để xử lý race. Danh mục khác giữ giới hạn cũ; catalog mode độc lập với ADMIN_DATA_MODE. Session/ADMIN/HttpOnly/bearer/CSRF/Origin/no-store giữ nguyên; writes không retry tự động và có guard gửi đồng thời. Real không fallback mock.

### Dữ liệu test và lỗi môi trường đã xử lý

File V5 upstream tạo unique index tên chuẩn hóa. Runtime test cũ tắt Flyway, vì vậy đã áp dụng riêng SQL V5 upstream trực tiếp trên Company test và kiểm tra index thực sự tồn tại; không bật toàn bộ migration hoặc tạo lịch sử Flyway giả. Preflight phát hiện ba tên seed trùng: Hải Phòng, Đà Nẵng, Cần Thơ. Đã tạo dump đầy đủ Company test trước thay đổi; chỉ đổi tên ba bản sao **chưa có doanh nghiệp liên kết** (ID13/21/33) bằng hậu tố `[test legacy #ID]`; không xóa/gộp hàng hoặc đổi ID/liên kết. Giá trị cũ lưu private `before/duplicate-seeds.json`; các địa điểm đang được sử dụng giữ nguyên.

Lượt tạo thật đầu tiên trả409 do sequence seed cũ ở8 trong khi max ID34. Đã tăng sequence tiến tới34 bằng lock/transaction, không giảm/reset ID và không xóa dữ liệu. Lượt lỗi API/browser được giữ riêng trong evidence private; sau sửa đã chạy lại thành công. Chỉ xóa các địa điểm test có prefix do chính bài test tạo.

### Kiểm thử

- PASS_UNIT_TEST Frontend: **712/712,83 file**, baseline684, tăng28 test. Lượt đầy đủ đầu708PASS/3FAIL do test dùng route public cũ và guard catalog chưa độc lập; đã cập nhật route/mode/CSRF và chạy lại toàn bộ PASS, không bỏ assertion.
- PASS_UNIT_TEST Backend: **21/21 LocationAdminApiTests** từ upstream, H2 riêng; build Maven package PASS. Không chạy migration chung.
- PASS_REAL_BACKEND: **49/49 kiểm tra**, gồm Gateway/BFF, tạo/sửa/đọc lại/tìm kiếm/phân trang/usage/xóa, trùng tên409, địa điểm đang dùng409, thiếu CSRF403, Candidate/Recruiter403, hồi quy Admin và API đọc Candidate/Recruiter cùng Notification count. Không gọi mock là Backend thật.
- PASS_BROWSER_TEST:1 composite case Chromium với thao tác thật create/update/reload/detail/delete, chặn nút xóa linked location và375px không tràn trang. Đã xem ảnh desktop/mobile; dùng class hiển thị vùng thành dòng riêng. Lượt browser đầu trùng sequence đã được sửa và chạy lại; không tính lần lỗi là PASS.
- Contract lint/gen/typecheck/lint/build PASS. Giữ4 cảnh báo contract và10 cảnh báo lint cũ. Generated types sinh bằng script, không sửa tay.
- NOT_TESTED: VPS writes, dữ liệu nhóm, CRUD Jobs geography, bật/tắt địa điểm (chưa có contract), không thử xóa dữ liệu hiện có. Các thiếu Backend ngoài nhóm này giữ nguyên.

### File trong đợt này

- `src/server/bff/admin/catalog-service.ts`
- `src/features/admin/schemas/content.ts`
- `src/server/bff/admin/integration-service.ts`
- `src/features/admin/components/content/admin-catalog.tsx`
- `contracts/openapi.yaml`
- `tests/unit/admin-integration-service.test.ts`
- `tests/unit/admin-expansion.test.ts`
- `src/server/bff/admin/locations-service.ts`
- `tests/unit/admin-locations.test.ts`
- `tests/integration/admin-locations-live.spec.ts`
- `src/server/bff/admin/moderation-upstream.ts`
- `tests/unit/admin-audit-detail.test.ts`
- `tests/unit/admin-catalog-service.test.ts`
- `contracts/examples/admin-company-location.json`
- `src/lib/api/generated/schema.d.ts`
- `docs/project-status.md`
- `docs/admin-api-audit.md`
- `docs/admin-api-inventory.md`
- `docs/admin-backend-requirements.md`

Backend business source đang mở không thay đổi trong đợt này; chỉ cập nhật ghi chú handoff. Source snapshot, config, database dump và evidence trong tmp là private/ignored; không đưa lên Git. Không xóa tmp runtime khi chưa có cấu hình thay thế.

### Demo và khởi động

Mở http://localhost:3100/admin/catalog → Địa điểm → Thêm danh mục → nhập tên và vùng → Lưu. Tìm lại tên vừa tạo → Chỉnh sửa → Lưu → tải lại để kiểm tra. Xem chi tiết để thấy số doanh nghiệp liên kết. Chỉ xóa địa điểm test tự tạo và chưa sử dụng; địa điểm còn liên kết sẽ bị chặn. Cây địa giới Jobs nằm phía trên danh sách Company, không phải cùng danh mục CRUD.

```powershell
Set-Location 'E:\PBL_Backend\BE_TALENT_AI'
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml up -d --no-build --wait --wait-timeout 300
docker compose -p talentai-admin-next --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml ps

Set-Location 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
# Nếu instance của repo đã chạy thì dùng ngay, không mở thêm server.
# Khi chưa chạy và đã có build:
npm.cmd run start -- --port 3100
```

<a id="admin-application-jobs-contract-review-20261202"></a>
## Đối chiếu Application/Jobs OpenAPI vừa tải — 02/12/2026

Đã đọc toàn bộ paths/operations, request/response và security của `BE_TALENT_AI/tmp/application.json` và `tmp/jobs.json`, đối chiếu BFF, UI và ApplicationController local. Repo vẫn Backend `feat/admin-local-integration/de85f15`, Frontend `feat/admin-interface/badc4cf`; không đổi branch, merge, pull, commit hoặc push. Giữ nguyên mọi local diff. File Swagger tải từ VPS chỉ là contract, không được coi là nghiệm thu runtime VPS.

### Kết quả theo nhóm

| Contract/nhóm | Số thao tác | Kết quả | Bằng chứng Frontend |
|---|---:|---|---|
| Application: thao tác nghiệp vụ | 8 | OUTSIDE_ADMIN_SCOPE: chỉ Candidate sở hữu hồ sơ hoặc Recruiter của đúng công ty; không có API tổng hợp Admin | `services/application-service/src/main/java/com/searchjob/application/interfaceadapter/controller/rest/ApplicationController.java` kiểm tra vai trò/authority và ownership; không lấy dữ liệu một tài khoản làm thống kê toàn hệ thống |
| Application: health/ready | 2 | SERVICE_HEALTH_ONLY; không phải API thống kê, log hoặc cảnh báo; không có route Gateway riêng cho phép Admin theo dõi service này | Không tự expose endpoint nội bộ hoặc đổi phạm vi health hiện tại |
| Jobs: danh sách/chi tiết/lịch sử và 5 thao tác kiểm duyệt | 8 | ALREADY_CONNECTED | `src/server/bff/admin/jobs-service.ts`; `src/features/admin/components/jobs/`; BFF `/admin/jobs`, `/{id}`, `/{id}/approve`, `/reject`, `/hide`, `/restore`, `/soft-delete`; history lấy từ API thật khi đọc detail |
| Jobs: CRUD vị trí việc làm | 5 | ALREADY_CONNECTED; bật/tắt qua PUT isActive, ngành cha qua industryId | `src/server/bff/admin/job-categories-service.ts`; BFF `/admin/catalog/positions` và `/{id}` |
| Jobs: CRUD kỹ năng | 5 | ALREADY_CONNECTED; response chỉ skillId/skillName, chưa có alias/active/usage | `src/server/bff/admin/catalog-service.ts`; BFF `/admin/catalog/skills` và `/{id}` |
| Jobs: địa giới tỉnh/phường | 1 | ALREADY_CONNECTED, chỉ đọc; không phải CRUD Company location | `src/server/bff/admin/administrative-locations-service.ts`; `catalog-read-panels.tsx` |
| Jobs: các API khác | 18 | Candidate/Recruiter/Public hoặc health; không dùng sai phạm vi làm API Admin | Không thêm module hoặc thay đổi hành vi hai phân hệ |

Tổng Jobs 37 thao tác, trong đó 19 thao tác phù hợp Admin đã có kết nối. Application tổng 10 thao tác. So với snapshot Swagger cũ trong tmp: Application không thêm operation; Jobs thêm 8 operation kiểm duyệt Admin nhưng cả 8 đã được nối trong các lần trước. NEWLY_CONNECTED trong đợt đối chiếu này: **0**. Không tạo adapter trùng hoặc tự bổ sung API Backend.

### Các phần vẫn thiếu contract Backend

- Thống kê hồ sơ ứng tuyển: chưa có endpoint ADMIN trả tổng số, nhóm trạng thái và chuỗi theo khoảng thời gian. API `/api/v1/applications` chỉ trả hồ sơ của Candidate đang đăng nhập.
- Ứng tuyển theo ngành: chưa có endpoint ADMIN tổng hợp số hồ sơ theo ngành và thời gian. Không dùng số tin hoặc applicationCount của trang đầu thay cho dữ liệu này.
- Tình hình tuyển dụng theo ngành: chưa có endpoint ADMIN trả số tin/doanh nghiệp/hồ sơ/số hired theo ngành; không thể suy ra kết quả tuyển từ trạng thái tin hoặc payment.
- Nhật ký vận hành và cảnh báo bất thường: cả hai contract không có API danh sách, chi tiết, bộ lọc/phân trang hoặc ghi nhận kết quả xử lý. Company audit không thay thế system logs.
- Jobs địa giới chỉ GET; kỹ năng chưa có alias/bật-tắt/usage; vị trí việc làm chưa có usageCount trong DTO. Company location CRUD đã hoàn thành trước đó, không đưa lại vào danh sách thiếu.

Yêu cầu gửi Backend: công bố endpoint ADMIN tổng hợp Application/Recruitment với bộ lọc from/to, timezone, nhóm ngày/tuần/tháng/ngành và DTO số liệu rõ định nghĩa; thống kê hired phải lấy trạng thái application thực tế, xử lý đầy đủ dữ liệu phía service/projection. Cung cấp API ADMIN system-log/alert riêng với lọc/phân trang/chi tiết và lưu người xử lý/thời gian/ghi chú; expose đúng Gateway, che dữ liệu nhạy cảm. Đây là yêu cầu cần bổ sung, chưa phải endpoint đã tồn tại. Không triển khai tổng hợp bằng cách quét toàn bộ database qua API phân trang hoặc vượt ownership.

### Kiểm thử đợt này

- PASS_UNIT_TEST: **118/118 test hiện có, 6 file** (Jobs/moderation, catalog, job categories, expansion/monitoring và integration). Không thêm test hoặc thay đổi source trong lần này; 712/712 là kết quả toàn bộ suite của đợt Location trước, không chạy lại toàn bộ trong đợt rà soát docs-only.
- Typecheck và lint PASS; lint giữ các cảnh báo cũ, không có lỗi.
- Kiểm tra local Gateway/BFF: **46 kiểm tra đạt kỳ vọng, 0 sai khác**, gồm ba vai trò đăng nhập/session/logout, danh sách/chi tiết/tìm kiếm/phân trang kỹ năng-vị trí, chi tiết tin hidden và lịch sử thật, lọc tin, địa giới, health/metrics, từ chối non-ADMIN và hồi quy API đọc Candidate/Recruiter.
- **BLOCKED_BACKEND**: BFF `/api/bff/admin/stats/applications`, `/stats/recruitment`, `/system-logs`, `/anomalies` trả503 như hiện trạng. Bốn probe503 chỉ xác minh blocker, **không tính là chức năng đã nghiệm thu thành công**. Ba thẻ thống kê trên UI phụ thuộc hai endpoint stats đầu tiên.
- NOT_TESTED trong đợt này: thao tác ghi nghiệp vụ, browser mới, VPS/runtime của các API Application. Các thao tác Jobs đã có unit/regression từ các đợt trước; không tuyên bố đã kiểm thử lại toàn bộ mutation bằng Backend thật lần này.
- Contract, generated types, source, test và `.env.local` không thay đổi; không cần gen:api/build/contract lint lại cho thay đổi chỉ ở tài liệu. Không tạo dữ liệu demo hoặc fallback mock, không đổi sang VPS. Không chỉnh sửa Backend business source hoặc dữ liệu nghiệp vụ; chỉ đăng nhập/đăng xuất các tài khoản test để kiểm tra đọc.

Evidence private: `BE_TALENT_AI/tmp/admin-contract-review-20261202/contract-audit.json`, `live-results.json`, `live-summary.json`, `test.log`, `typecheck.log`, `lint.log`. Không đưa private env/evidence có thể liên quan dữ liệu test lên Git. Backend8000/Frontend3100 tiếp tục dùng môi trường local hiện có.

<a id="admin-auth-contract-review-20261202"></a>
## Đối chiếu Auth OpenAPI vừa tải — 02/12/2026

Đã đọc toàn bộ 20 operation trong `BE_TALENT_AI/tmp/auth.json` và DTO, đối chiếu `AdminUserController.java`, BFF `users-service.ts`, `status-breakdown-service.ts` và giao diện Admin đang chạy local. Sáu operation Admin đều **ALREADY_CONNECTED**, không có API Admin mới cần tạo kết nối trùng.

| Backend | BFF | Hiện trạng |
|---|---|---|
| GET `/api/v1/admin/users` | GET `/api/bff/admin/users` | Danh sách, q, role, status, pagination/sort đã nối |
| GET `/api/v1/admin/users/{id}` | GET `/api/bff/admin/users/{id}` | Chi tiết thật đã nối |
| PATCH `/api/v1/admin/users/{id}/lock` | POST `/api/bff/admin/users/{id}/lock` | Đã nối từ trước, nhập reason, session/ADMIN/CSRF/Origin |
| PATCH `/api/v1/admin/users/{id}/unlock` | POST `/api/bff/admin/users/{id}/unlock` | Đã nối từ trước, note của UI đổi thành reason |
| PUT `/api/v1/admin/users/{id}/roles` | PUT `/api/bff/admin/users/{id}/role` | Đã có form và xác nhận; roles viết hoa + reason, Backend kiểm tra ràng buộc |
| GET `/api/v1/admin/users/{id}/history` | GET `/api/bff/admin/users/{id}/activity` | Lịch sử xử lý thật và phân trang đã nối; không gọi là toàn bộ lịch sử đăng nhập |

**Thống kê người dùng snapshot đã hoạt động:** BFF GET `/api/bff/admin/stats/breakdown` lấy chính xác `totalElements` bằng bảy query size=1 trên API Admin users: tổng, CANDIDATE, RECRUITER, ADMIN, ACTIVE & locked=false, locked=true, DISABLED. Không tải toàn bộ tài khoản hoặc đếm trang đầu, không cộng các vai trò để suy ra tổng vì tài khoản có thể nhiều quyền. Snapshot toàn thời gian, không áp bộ lọc ngày của biểu đồ.

**Vẫn BACKEND_MISSING trong contract đã cung cấp:** biểu đồ người dùng mới theo ngày/tuần/tháng, thống kê số lần đăng nhập và người dùng đồng thời. User DTO cũng chưa có lastLoginAt, số CV, số hồ sơ ứng tuyển, số vi phạm. Không dùng createdAt của một trang danh sách để dựng biểu đồ toàn hệ thống. Schema `DashboardResult` là response test phân quyền/thông điệp chào, không phải số liệu Dashboard; không có path thống kê sử dụng schema này trong file tải về.

Auth contract không bổ sung API cho ba khối thống kê ứng tuyển/tuyển dụng theo ngành, nhật ký vận hành hoặc cảnh báo bất thường. Những blocker đã ghi ở lần đối chiếu Application/Jobs giữ nguyên. Không đề nghị tải các service không liên quan để tìm thay thế; cần Backend cung cấp endpoint cụ thể hoặc OpenAPI cập nhật nếu đã triển khai.

**Kiểm thử lần này:** 41/41 kiểm tra local Gateway/BFF đạt, 0 lỗi. Bao gồm đăng nhập/session/logout ba vai trò, danh sách/chi tiết/history, tìm kiếm/lọc/phân trang, non-ADMIN bị từ chối, và đối chiếu cả bảy số thống kê BFF với totalElements Gateway thật. 101/101 unit test hiện có PASS (users/moderation/expansion). Không thử lại thao tác ghi khóa/đổi quyền trên dữ liệu có sẵn; không nhận kết quả unit là nghiệm thu thật mutation. Typecheck/lint đã PASS ở lượt ngay trước trong cùng phiên; source không thay đổi nên không chạy lặp lại. Contract/gen/build không cần chạy lại cho thay đổi chỉ ở tài liệu.

Lần này không có NEWLY_CONNECTED; chỉ cập nhật `docs/project-status.md` và `docs/admin-api-audit.md`. Source, generated types, contract, tests, `.env.local`, Backend diff và dữ liệu nghiệp vụ giữ nguyên. Không đổi VPS, không gọi database nhóm, không commit/push. Backend8000 và Frontend3100 giữ hoạt động. Evidence private nằm trong `BE_TALENT_AI/tmp/admin-auth-review-20261202/` (contract-audit.json, live-summary.json và test.log).

<a id="admin-notification-bell-fix-20261202"></a>
## Sửa chuông thông báo trong suốt và khôi phục Notification local — 02/12/2026

- Người dùng thấy bảng thông báo bị nội dung trang bên dưới xuyên qua và báo lỗi tải mailbox/count. Đã tái hiện bằng Chromium trên build cũ: computed background-color của popup là `rgba(0,0,0,0)`, regression test thất bại đúng assertion nền trắng. Nguyên nhân Popover.Portal mặc định gắn vào body, nằm ngoài `.admin-app`, mất biến màu và font Admin.
- Đã chuyển portal vào container ref thuộc Header Admin, giữ nguyên Base UI positioning/collision/focus/keyboard/Escape. Popup kế thừa đúng theme/font, nền trắng đục và màu chữ rõ. Thu gọn padding trạng thái và thêm phân cách link xem toàn bộ; không đổi global theme của Candidate/Recruiter, không thay API hoặc auth.
- Lỗi dữ liệu là vấn đề runtime riêng: Notification Mongo unhealthy và từng OOM; nhiều tiến trình mongosh bị probe timeout để lại. Kafka cũng tích tụ tiến trình Java của health probe. Đã bổ sung `exec` vào đúng hai shell health probe trong compose test private và recreate **chỉ** notification-mongo/kafka. Health timeout giờ kết thúc tiến trình probe trực tiếp; không thay image, giới hạn RAM, URL database, env, port hoặc volume. Không xóa dữ liệu/volume, không chạy migration hay đổi VPS. Mongo/Kafka hồi phục và cuối lượt kiểm tra 10 container healthy.

### Kết quả nghiệm thu

- PASS_BROWSER_TEST: **2/2 Chromium** trên bản production mới tại localhost3100. Kiểm tra nền trắng/màu chữ/theme, desktop và375px, không tràn viewport, không hiển thị số0 giả khi API lỗi, vô hiệu đọc tất cả khi count chưa tải, nút thử lại từ503 giả lập phục hồi về **HTTP200 từ Backend thật**, Escape trả focus và link xem toàn bộ hoạt động. Test thứ hai không intercept: đọc mailbox cá nhân thật và mở `/admin/notifications`. Không tạo/gửi/sửa thông báo trong lần sửa này.
- PASS_UNIT_TEST: **34/34** test Notification hiện có. Typecheck, lint và build PASS; lint vẫn10 cảnh báo cũ. Không chạy lặp toàn bộ suite; không thay contract nên không cần gen:api/contract lint lại.
- Bằng chứng trước sửa thất bại và sau sửa đạt được giữ riêng trong private `tmp/admin-bell-fix-20261202/browser-before.log`, `browser-after.log`, screenshot desktop/mobile. Đã xem trực tiếp ảnh kết quả; không coi phần503 giả lập là nghiệm thu Backend.

### File thay đổi trong lượt này

- `src/features/admin/components/notifications/admin-notifications.tsx`: portal container ref nằm trong Admin theme.
- `src/features/admin/components/admin.css`: khoảng cách popup và phân cách xem toàn bộ.
- `tests/integration/admin-notification-bell-live.spec.ts`: hai bài hồi quy trình duyệt, dùng credential/fixture local riêng; không ghi secret vào source hoặc artifact.
- `docs/project-status.md`, `docs/admin-api-audit.md`: bổ sung kết quả này, giữ lịch sử trước đó.
- Private runtime `BE_TALENT_AI/tmp/admin-runtime-20261201/compose.yml`: chỉ đổi hai lệnh health sang exec. Backup nguyên bản tại `tmp/admin-bell-fix-20261202/before/compose.yml`; không đưa env/runtime/evidence private lên Git.

`.env.local` và runtime.env giữ nguyên byte; Backend business source không chỉnh sửa, không commit/push. Frontend đã restart bằng bản build mới ở3100, Gateway8000 giữ nguyên. Người dùng Ctrl+F5 rồi mở chuông; nội dung phải có nền trắng và dữ liệu thông báo cá nhân. Khởi động lần sau vẫn dùng lệnh Compose project talentai-admin-next/env-file/runtime compose đã ghi ở mục môi trường local, không dùng Compose mặc định trỏ database nhóm.

<a id="admin-demo-copy-20261202"></a>
## Dọn ghi chú kỹ thuật trên giao diện Admin để demo — 02/12/2026

- Bỏ banner giải thích tích hợp/API ở đầu các màn Admin real và đoạn capability message trong danh mục. Cơ chế capability vẫn quyết định nút/form như trước; không thay API hoặc giả lập chức năng còn thiếu. Chế độ minh họa vẫn có nhãn rõ việc thay đổi không được lưu.
- Đổi lời mô tả đơn hàng/hoàn tiền, thống kê, địa giới, vai trò, tra cứu và thông báo thành ngôn ngữ nghiệp vụ ngắn gọn. Bỏ thuật ngữ Backend, contract, DTO, service nội bộ và enum kỹ thuật trong các ghi chú này. Các điều kiện hoàn tiền, chứng từ thủ công, cảnh báo dữ liệu tra cứu chưa xác thực, xác nhận thao tác, lỗi tải dữ liệu, phân quyền và trạng thái chưa có dữ liệu vẫn được giữ đúng nghĩa.
- Đồng bộ kỳ vọng câu chữ trong ba file integration test hiện có, không giảm assertion về dữ liệu/quyền/thao tác. Không thêm unit test chỉ để kiểm tra nội dung tĩnh; không đổi contract nên không cần gen:api.
- Typecheck, lint, production build PASS (lint giữ10 cảnh báo cũ). Kiểm tra Chromium local: Dashboard, danh mục và tài chính không còn các ghi chú trong ảnh; API đọc vẫn hoạt động, catalog375px không tràn và chuông vẫn có nền trắng. 6 kiểm tra trình duyệt đạt; đã chụp và xem ảnh kết quả. Không gửi/sửa dữ liệu nghiệp vụ khi kiểm tra.
- Chỉ sửa copy/render thông báo Admin, không chỉnh Backend business source, BFF adapter, cấu hình môi trường hoặc dữ liệu. `.env.local` giữ nguyên, không đổi VPS, không commit/push. Frontend đã build/restart ở3100; người dùng Ctrl+F5 để xem bản mới. Danh sách16 file thay đổi, backup và ảnh private ở `BE_TALENT_AI/tmp/admin-demo-copy-20261202/`; mọi blocker/API còn thiếu vẫn được giữ trong audit trước đó.

<a id="admin-remove-unavailable-statistics-20261202"></a>
## Gỡ ba mục thống kê ứng tuyển/tuyển dụng theo yêu cầu — 02/12/2026

- Đã gỡ khỏi `/admin/statistics`: Thống kê hồ sơ ứng tuyển, Ứng tuyển theo ngành nghề, Tình hình tuyển dụng theo ngành. Bỏ hai query applications/recruitment khỏi `useAdminStatistics`; tải trang, thay bộ lọc và Làm mới không gọi hai BFF endpoint chưa khả dụng nữa.
- Giữ số liệu tổng quan, thống kê trạng thái, biểu đồ theo thời gian, bộ lọc và chỉ số hệ thống hiện có. Không đổi BFF/contract, chế độ dữ liệu, database hoặc nghiệp vụ Backend. Contract/helper/mock chưa có người dùng trên UI giữ nguyên, không xóa các thay đổi tích hợp trước đó.
- Đồng bộ các kiểm thử giao diện hiện có để không còn kỳ vọng ba mục đã gỡ. Typecheck/lint/build PASS (lint10 cảnh báo cũ). Kiểm tra Chromium local6/6: bốn nguồn thống kê còn lại HTTP200 thật, ba mục không có trên DOM, bộ lọc biểu đồ và Làm mới hoạt động, không gọi endpoint đã bỏ,375px không tràn và không có lỗi runtime. Lượt browser đầu timeout30s sau khởi động; đã giữ log riêng và kiểm tra lại với thời gian chờ90s, không sửa contract hoặc bỏ assertion. Không thực hiện thao tác ghi nghiệp vụ; không chạy lại toàn bộ suite hoặc mock E2E.
- File: `src/features/admin/components/system/admin-statistics.tsx`, `src/features/admin/hooks/use-admin-statistics.ts`, `tests/e2e/admin-statistics.spec.ts`, `tests/integration/admin-expansion-live.spec.ts`, `tests/integration/admin-api-audit.spec.ts` và hai tài liệu tiến độ/audit. Backup/evidence private: `BE_TALENT_AI/tmp/admin-remove-statistics-20261202/`.
- `.env.local` giữ nguyên; không sửa Backend, không chuyển VPS, không commit/push. Frontend build mới đã chạy ở3100, Gateway8000. Đây là thay đổi phạm vi giao diện theo yêu cầu, không phải đã bổ sung API thống kê còn thiếu; audit Backend trước đó vẫn được giữ trong lịch sử.

## Trình bày lại thống kê tài khoản — 02/12/2026

- `/admin/statistics`: thay bảy ô tím rời bằng hai thẻ trắng có viền, theo phong cách Tổng quan hiện tại. Thẻ Tổng tài khoản có tổng nổi bật và ba dòng vai trò; thẻ Đang hoạt động có số nổi bật và hai dòng khóa/vô hiệu hóa. Giữ đủ bảy số liệu, không cộng các vai trò hoặc trạng thái thành tổng suy diễn. Hai cột trên desktop, một cột trên màn hình nhỏ; số 0 và dữ liệu chưa khả dụng vẫn phân biệt.
- Chỉ sửa `src/features/admin/components/system/status-breakdown-panel.tsx`, CSS Admin và locator tổng tài khoản trong `tests/integration/admin-expansion-live.spec.ts`. Không đổi query, BFF, contract, môi trường, dữ liệu hay Backend; giữ các thay đổi trước đó.
- Typecheck/lint/build PASS (10 cảnh báo lint cũ giữ nguyên); unit test83 file/712 test PASS với hai worker. Chromium với Backend local thật4/4: cả bảy số liệu khớp response BFF, giao diện hai cột/di động một cột, không tràn ngang và không lỗi JavaScript. Ảnh và log riêng: `BE_TALENT_AI/tmp/admin-account-cards-20261202/`. Không chạy lại toàn bộ E2E; không thực hiện thao tác ghi nghiệp vụ. Frontend giữ ở3100, Gateway8000; không commit/push.

## Hợp nhất bố cục thống kê, bỏ lặp số liệu — 02/12/2026

- Thay hai khối tổng quan/trạng thái trùng nhau bằng một hàng ba thẻ trắng: Tổng tài khoản, Tổng doanh nghiệp, Tổng tin chưa xóa mềm. Mỗi thẻ có ba dòng chính và Chi tiết trạng thái mở rộng; giữ đủ7 chỉ số tài khoản,6 chỉ số doanh nghiệp và toàn bộ8 trạng thái tin cùng số xóa mềm/tổng bao gồm xóa. Không cộng vai trò, trạng thái doanh nghiệp hoặc suy diễn tổng. Trạng thái ACTIVE lấy từ snapshot lưu trữ; không thay bằng số tin công khai đang tuyển có quy tắc hạn đăng khác.
- Bỏ phần thẻ cũ của overview trên trang; query overview vẫn cấp availableMetrics cho biểu đồ. Breakdown đưa vào hook chung để nút Làm mới cập nhật toàn bộ trang, không còn nút làm mới riêng. Bảng doanh nghiệp theo ngành và tài chính tách thành các phần rõ ràng; ô tài chính nền trắng có viền đồng nhất. Không xóa API, không đổi dữ liệu/contract/BFF hoặc môi trường.
- Typecheck/lint/build PASS (10 cảnh báo lint cũ);83 file/712 unit test PASS. Chromium local thật đối chiếu đủ số liệu ba thẻ với response, mở/đóng chi tiết, Làm mới, không trùng phần tổng quan,375px không tràn ngang và không lỗi JavaScript. Lượt đầu làm mới ngay gặp snapshot thiếu nhóm, dẫn tới assertion mở chi tiết tin timeout; kiểm tra Gateway cho thấy hạn mức Admin mặc định60/phút, snapshot dùng25 lượt đọc đếm. Giữ log lần đầu và chạy lại với cửa sổ chờ60s trước Làm mới, yêu cầu unavailableSections rỗng. Không đổi giới hạn hoặc cấu hình Backend. Không thực hiện thao tác ghi nghiệp vụ. Bằng chứng private: `BE_TALENT_AI/tmp/admin-statistics-unify-20261202/`.
- File: `status-breakdown-panel.tsx`, `admin-statistics.tsx`, `use-admin-statistics.ts`, `admin.css`, locator trong `tests/integration/admin-expansion-live.spec.ts` và hai tài liệu tiến độ. `.env.local` giữ nguyên, không sửa Backend, không commit/push. Frontend3100 và Gateway8000 giữ hoạt động.

## Gỡ phần thông báo khỏi giao diện Admin theo phạm vi đề tài — 02/12/2026

- Theo yêu cầu người dùng, gỡ tab Thông báo khỏi Hệ thống, trang `/admin/notifications`, chuông/popover trên header và form tạo/gửi, inbox cá nhân Admin. Xóa component, hook, client service và CSS riêng không còn sử dụng. Truy cập đường dẫn cũ trả404; Admin không còn khởi chạy query/polling thông báo.
- Không thay đổi Notification Service, MongoDB, dữ liệu, container, BFF notification dùng chung hoặc contract/backend capability. BFF gửi Admin và schema vẫn được giữ ở tầng kỹ thuật cùng kiểm thử API hiện có; không có giao diện Admin gọi vào đó. Phạm vi lần này là gỡ nghiệp vụ trên giao diện Admin theo ảnh, không thu hồi API Backend dùng chung của đội.
- Xóa hai bài browser test dành riêng cho giao diện Admin đã gỡ; chuyển bài regression Candidate/Recruiter sang `tests/integration/notifications-regression-live.spec.ts`, giữ kiểm thử API phía server. Hash xác nhận toàn bộ `src/features/notifications`, `src/server/bff/notifications/service.ts` và `.env.local` không đổi.
- Typecheck/lint/build, unit test và Chromium local thật PASS. Kiểm tra Admin chỉ còn ba tab Hệ thống, không chuông/form, không gọi endpoint thông báo và trang cũ404; Candidate/Recruiter vẫn đọc được hộp thư test qua API thật HTTP200. Lượt browser đầu gặp503 ở nguồn thông báo Candidate khi các kiểm tra đang chạy đồng thời; giữ log lần đầu và chạy lại sau typecheck/lint,6/6 kiểm tra đạt mà không sửa source hoặc cấu hình dùng chung. Bằng chứng/backup riêng: `BE_TALENT_AI/tmp/admin-remove-notifications-20261202/`.
- Không sửa Backend, không chuyển VPS, không thay cấu hình môi trường, không xóa dữ liệu/volume, không commit/push. Frontend3100/Gateway8000 giữ chạy. Mục tiến độ này thay thế các ghi nhận giao diện Admin Notification trước đây; lịch sử audit giữ nguyên để truy vết.

## Thu gọn bảng doanh nghiệp theo ngành nghề — 02/12/2026

- `/admin/statistics`: mục Doanh nghiệp theo ngành nghề mặc định thu gọn, bấm tiêu đề/mũi tên để mở hoặc đóng. Dùng details/summary native hỗ trợ bàn phím, icon xoay theo trạng thái; khi mở, bảng cuộn nội bộ tối đa360px với tiêu đề cột cố định, không đẩy cả trang thành danh sách dài. Giữ nguyên toàn bộ dữ liệu, loading/error/empty state, số0 và giá trị chưa khả dụng.
- Chỉ sửa `src/features/admin/components/system/status-breakdown-panel.tsx` và `src/features/admin/components/admin.css`; không đổi API, hook, contract, Backend hoặc môi trường. Hai tài liệu tiến độ cập nhật phạm vi giao diện.
- Typecheck/lint/build PASS; chạy suite unit liên quan `tests/unit/admin-expansion.test.ts` PASS, không chạy lại toàn bộ suite cho thay đổi trình bày này. Chromium local với dữ liệu thật: mặc định bảng ẩn, mở đủ số dòng/số liệu khớp BFF, đóng/mở bằng chuột và bàn phím, cuộn nội bộ và375px không tràn. Log/ảnh private: `BE_TALENT_AI/tmp/admin-collapse-industries-20261202/`.
- Frontend3100 và Gateway8000 giữ hoạt động, `.env.local` không đổi; không commit/push.

## Rà soát và cân đối toàn bộ giao diện Admin — 02/12/2026

- Đã rà soát source route Admin, ảnh desktop/mobile, trang chi tiết, bốn tab danh mục/form, đổi vai trò/khóa, xử lý doanh nghiệp/tin, đơn hàng/hoàn tiền, nhật ký, giám sát và thống kê. Sửa selector nút sang `.ui-button` để style thực sự áp dụng; cân đối toolbar, tab đang chọn, thẻ số liệu, checkbox/nhãn hợp lệ, bảng ngành trên mobile và nhóm lọc đơn hàng/nhật ký. Giữ mọi chức năng và số liệu hiện có.
- Phát hiện các nhóm thống kê D1–D5: doanh nghiệp chờ xác minh lặp ngay Dashboard; doanh thu hiện ở ba màn hình; bốn số lượng đơn hàng lặp; biểu đồ doanh nghiệp mới lặp; các chỉ số tổng quan lặp giữa Dashboard và Thống kê. **Chưa xóa mục nào**, chờ người dùng duyệt cụ thể. Bảng so sánh, đề xuất và các trường hợp không phải trùng xem `docs/admin-ui-review.md`.
- Sửa 6 file source Admin (CSS, `admin-orders.tsx`, `admin-catalog.tsx`, `admin-companies.tsx`, `user-roles-form.tsx`, `admin-jobs.tsx`). Backend/BFF/contract/`.env.local` và source Candidate/Recruiter/thông báo dùng chung không đổi, xác minh bằng hash. Không ghi dữ liệu, không commit/push.
- Typecheck/lint/build PASS, 83 file / 712 unit test PASS. Chromium 68 ảnh desktop/mobile bản cuối, không lỗi JavaScript hoặc tràn ngang trong các trạng thái đã chụp; không phát sinh thao tác ghi. Lượt đầu và lượt trung gian giữ log/ảnh riêng. System log và cảnh báo vẫn 503, chỉ kiểm tra giao diện trạng thái lỗi; không báo hoàn thành nguồn dữ liệu đó.
- Evidence private: `BE_TALENT_AI/tmp/admin-ui-review-20261202/`. Giữ Frontend 3100 và Gateway 8000 hoạt động. Các API/contract/query/biểu đồ không bị gỡ. Việc thu gọn khối tra cứu địa giới và thay lưới thẻ mobile chỉ đổi trình bày, giữ đầy đủ nội dung khi mở.

## Xử lý thống kê trùng D1–D3 theo xác nhận — 02/12/2026

- D1: bỏ thẻ Doanh nghiệp chờ xác minh trên hàng đầu Dashboard; giữ dòng trong Việc chờ xử lý và thẻ doanh nghiệp ở Thống kê. Hàng Dashboard còn ba thẻ, desktop chia đều ba cột, màn hình nhỏ thẻ đầu rộng hai cột.
- D2: bỏ doanh thu đã thanh toán ở Thống kê; giữ nguồn doanh thu và hiển thị tại Dashboard/Đơn hàng.
- D3: bỏ bốn ô Tổng đơn hàng/Đã thanh toán/Chờ hoàn tiền/Đã hoàn tiền tại Thống kê. Giữ đủ năm thẻ Đơn hàng và ba chỉ số riêng Chờ thanh toán/Đã hủy/Thất bại tại Thống kê; ba cột desktop, một cột mobile.
- Sửa ba file source `admin-dashboard.tsx`, `system/status-breakdown-panel.tsx`, `admin.css`; cập nhật selector hai test E2E doanh nghiệp/tin từ vị trí ô sang tên chỉ số, vì đã bỏ một thẻ Dashboard. D4–D5, hook `use-admin-statistics.ts`, API/BFF/contract và cấu hình không thay đổi. Xác minh hash toàn bộ source, contract và `.env.local`; Backend/Candidate/Recruiter không chỉnh sửa. Không ghi dữ liệu nghiệp vụ, không commit/push.
- Typecheck/lint/build PASS; 83 file / 712 unit test PASS, lint còn 10 cảnh báo cũ. Browser thật local: 9 ảnh ở 1366/768/375px, xác nhận vị trí gỡ/giữ, ba giá trị tài chính còn lại khớp API thật; không lỗi JavaScript/tràn ngang/thao tác ghi nghiệp vụ.
- Không chạy lại toàn bộ các kịch bản E2E mock có thao tác ghi; nghiệm thu lần này bằng browser đọc dữ liệu Backend local thật.
- Evidence private: `BE_TALENT_AI/tmp/admin-deduplicate-20261202/`. Giữ Frontend localhost:3100 và Gateway localhost:8000 hoạt động. Chi tiết danh sách thống kê: `docs/admin-ui-review.md`.

## Dọn file tạm trước khi chia sẻ Git — 03/12/2026

- Source, BFF, hook/schema/adapter, contract và generated API types, toàn bộ test và fixture nghiệp vụ được giữ nguyên. Kiểm tra import TypeScript: cả 15 file source mới chưa tracked đều có nơi tham chiếu; không xóa vì nhầm là file rác. Các module thông báo dùng chung/BFF còn được code và test sử dụng dù đã gỡ màn hình Admin.
- Xóa cache `.next-e2e` không có server sử dụng (873,14 MiB). Chuyển 94 mục, khoảng 204,53 MiB, ra ngoài hai repo: ảnh/log/test-results, source snapshot, script điều tra/merge cũ, Swagger JSON tải về, output báo cáo tạm, kết quả unit-test-demo và ba file gói ZIP tuyển dụng cũ. Đây là lưu trữ local có thể khôi phục, không xóa bản sao dữ liệu. Giữ lịch sử `reviews/`, source của unit-test-demo và Java test chưa tracked.
- Nơi lưu riêng: `E:/PBL_Backend/TalentAI-local-archive/repo-cleanup-20261203/`; giữ cấu trúc `BE/` và `FE/`, có manifest thao tác. Một số bản sao private chứa cấu hình/tài khoản/dump, không đưa thư mục này lên Git. Bằng chứng cũ trỏ `tmp/<tên-lượt>` đã lưu theo cùng đường dẫn tương đối trong archive, trừ các thư mục runtime giữ tại chỗ.
- Các thư mục Backend `tmp/admin-runtime-20261201`, `tmp/admin-location-20261202`, `tmp/admin-notification-20261202`, `tmp/admin-complete-20261201` còn phục vụ Compose/build context/fixture/log và khôi phục môi trường, được bảo toàn. Không xóa toàn bộ tmp. Thư mục `tmp/repo-cleanup-20261202` là manifest/kiểm tra của lượt này, đã ignore. `.next` đang phục vụ Frontend và `node_modules`/JAR/cache Maven được giữ.
- Hash bảo toàn 4.131 file private/runtime/index (bỏ qua log có thể tăng khi server chạy); toàn bộ source/contract/test của cả hai repo giữ nguyên. `.env`, `.env.admin.local`, `.env.admin-test.local`, Frontend `.env.local` không đổi và vẫn Git ignore; `.env.example` giữ để nhóm cấu hình. Git index không bị stage/reset. Kiểm tra literal private không phát hiện giá trị mới được đưa vào file chia sẻ so với HEAD; các literal mặc định/test đã có trong HEAD không bị tự thay đổi. Đây không phải quét toàn bộ lịch sử Git.
- Typecheck, lint, contract lint và 83 file / 712 unit test PASS sau dọn. Lint còn 10 cảnh báo cũ; contract lint còn 4 cảnh báo cũ. Browser thật local: đăng nhập Admin, 5 API đọc (users, companies, jobs, industries, orders) và Dashboard desktop/mobile PASS; không ghi nghiệp vụ hoặc fallback mock. Không build lại vì source/contract không đổi; `.next` hiện tại được giữ, Frontend3100/Gateway8000 HTTP200.
- Không chỉnh nghiệp vụ Backend/Candidate/Recruiter, không chạy migration, không xóa database hoặc Docker volume, không commit/push/pull/merge hoặc chuyển branch.

### Chuẩn bị commit/push

Frontend cần đưa source/BFF, contract + examples + generated types, test, docs Admin, script chuyển môi trường và thay đổi `.gitignore` cùng ba file artifact đã xóa vào review. Backend còn sửa wiring Notification, test Java mới và `unit-test-demo/` của các lượt trước; đó là công việc thật, nên review/commit theo nhóm phù hợp, không bỏ chỉ vì đang untracked.

Ở từng repo, dùng `git status --short`, `git diff --stat`, `git diff --check`, `git ls-files --others --exclude-standard` để kiểm tra trước khi stage. `pull` lấy code về, `push` đưa commit lên remote. Chưa chạy lệnh nào trong hai việc đó ở lượt dọn này. Không dùng force-add `.env*`, `tmp`, archive, log hoặc output build. Máy khác tự cấu hình từ template; không copy database test/private env lên Git.
