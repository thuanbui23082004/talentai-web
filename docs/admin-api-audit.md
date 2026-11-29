# Rà soát API của giao diện Admin hiện có — 2026-11-29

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
