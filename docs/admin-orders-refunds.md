# Tích hợp đơn hàng và hoàn tiền Admin — 2026-11-27

Backend: `main/b55266b`; frontend: `feat/admin-interface/74f8d82` và các thay đổi local.
Không pull, đổi nhánh, commit hoặc push. Không sửa Java, security hoặc gateway backend.
Giữ frontend `http://localhost:3100`, gateway `http://localhost:8000/api/v1`.
Không thay file môi trường, cấu hình thanh toán hoặc sử dụng production cho nghiệp vụ.

## Phạm vi và nguồn đối chiếu

Đã đọc OpenAPI Payment công khai tại https://api.talentai.me/docs/openapi/pay và so với
`AdminOrderController`, `OrderController`, `OrderService`, `RefundService`, DTO, enum,
`SecurityConfig` và `gateway/src/config/routes.js` của backend local. Việc đọc Swagger
không được tính là kiểm thử nghiệp vụ production. Các kiểm thử nghiệp vụ chỉ gọi localhost.

Có 9 ánh xạ API trong module: nâng cấp 2 API đã có và thêm 7 API. Tám hạng mục triển
khai: trạng thái, danh sách hoàn tiền, lịch sử hoàn tiền, yêu cầu hoàn tiền, xác nhận
thủ công, giao dịch, hủy đơn và thống kê. Không thiếu API trong phạm vi này; hai luồng
ghi tài chính thành công chưa đủ điều kiện kiểm thử thật.

## Ánh xạ API

Các đường dẫn BFF dưới đây có prefix `/api/bff`; backend có prefix `/api/v1`.
Tất cả BFF yêu cầu phiên ADMIN. Backend `/admin/*` yêu cầu ADMIN; `/orders/{id}`,
`/transactions`, `/cancel` cho phép chủ sở hữu RECRUITER hoặc ADMIN. BFF giữ quyền
ADMIN cho màn quản trị. POST kiểm tra Origin và CSRF; bearer token chỉ ở phía server.

| Method | BFF | Backend | Request → response | Kiểm thử thật local |
| --- | --- | --- | --- | --- |
| GET | `/admin/orders` | `/admin/orders` | page/pageSize, status, userId, provider, sort → AdminOrderPage | PASS; đối chiếu tổng/ID và 8 bộ lọc |
| GET | `/admin/orders/{orderId}` | `/orders/{id}` | UUID → AdminOrder | PASS; đọc lại CANCELLED sau ghi |
| GET | `/admin/orders/statistics` | `/admin/orders/statistics` | không body → AdminOrderStatistics | PASS; so toàn bộ dữ liệu với gateway |
| GET | `/admin/orders/refunds` | `/admin/orders/refunds` | page/pageSize, status, sort → AdminRefundPage | PASS; dữ liệu hiện rỗng |
| GET | `/admin/orders/{orderId}/refunds` | `/admin/orders/{id}/refunds` | UUID → AdminRefund[] | PASS; lịch sử test rỗng |
| POST | `/admin/orders/{orderId}/refund` | `/admin/orders/{id}/refund` | reason bắt buộc, amount tùy chọn → AdminRefund | Từ chối sai trạng thái PASS; hoàn thành thật BLOCKED |
| POST | `/admin/orders/{orderId}/refund/complete-manual` | `/admin/orders/{id}/refund/complete-manual` | providerRefundId bắt buộc, note tùy chọn → AdminRefund | Từ chối sai trạng thái PASS; hoàn thành thật BLOCKED |
| GET | `/admin/orders/{orderId}/transactions` | `/orders/{id}/transactions` | UUID → AdminOrderTransaction[] | PASS; giao dịch test rỗng |
| POST | `/admin/orders/{orderId}/cancel` | `/orders/{id}/cancel` | không body → AdminOrder | PASS; đơn test mới, đọc lại qua BFF/gateway |

BFF chuyển page bắt đầu 1 thành page bắt đầu 0, pageSize thành size, newest/oldest
thành `createdAt,desc`/`createdAt,asc`, mã đơn số thành chuỗi và refundId thành id.
GET `/orders/{id}/status` của backend là API đọc riêng; màn chi tiết đã lấy trạng thái
từ GET `/orders/{id}`, nên không tạo thêm BFF trùng chức năng. Các alias `/payments/*`
của backend cũng không tạo thêm route frontend.

## Quy tắc nghiệp vụ đã xác minh

- Đơn hàng: CREATED, PENDING, PAID, FAILED, CANCELLED, EXPIRED, REFUND_PENDING, REFUNDED.
  Bộ lọc/bảng/chi tiết/schema đều giữ đủ tám trạng thái, không ép enum lạ sang enum hợp lệ.
- Hoàn tiền: PENDING, COMPLETED, MANUAL_REQUIRED, FAILED. Mô tả parameter Swagger có
  nhắc PROCESSING nhưng enum thực thi và schema response không có; frontend không gửi giá trị này.
- Backend nhận yêu cầu hoàn tiền khi PAID hoặc REFUND_PENDING, từ chối REFUNDED/trạng thái
  khác. Hiện chỉ hỗ trợ toàn phần: amount bỏ trống dùng toàn bộ giá trị đơn; số tiền khác
  giá trị đơn bị REFUND_AMOUNT_MISMATCH. Lý do bắt buộc, tối đa 500 ký tự.
- MoMo/ZaloPay có thể gọi cổng hoàn tiền. VietQR không tự chuyển tiền: trả MANUAL_REQUIRED,
  đơn chuyển REFUND_PENDING. PENDING/MANUAL_REQUIRED không được hiển thị như đã hoàn tất.
- Xác nhận thủ công chỉ dành cho REFUND_PENDING, kể cả trường hợp Saga cần bù trừ.
  providerRefundId bắt buộc (tối đa 150), note tùy chọn (tối đa 500). Backend ghi COMPLETED,
  REFUNDED, giao dịch hoàn tiền và outbox. UI yêu cầu người thao tác xác nhận đã đối chiếu
  chứng từ; không gọi tự động hoặc tạo chứng từ giả.
- Hủy đơn chỉ cho CREATED/PENDING. Controller không nhận DTO lý do; không tạo ô nhập lý do
  rồi bỏ dữ liệu. Hủy đơn không được đồng nhất với hoàn tiền.
- Backend khóa bản ghi đơn khi ghi, từ chối đơn đã hoàn; chưa có idempotency key cho refund.
  UI/client/BFF chặn thao tác đồng thời trên cùng đơn trong phạm vi tiến trình, không tự retry
  POST. Đây không phải idempotency bền vững xuyên nhiều tiến trình hoặc sau timeout/restart.
- UI không mở yêu cầu hoàn trùng khi lịch sử có PENDING/MANUAL_REQUIRED/COMPLETED. Có thể
  yêu cầu lại sau FAILED khi trạng thái đơn cho phép. Sau mọi kết quả ghi, kể cả lỗi chưa rõ
  kết quả, query Admin bị invalidate để đọc lại đơn, giao dịch, hoàn tiền và Dashboard.
- Chuẩn hóa INVALID_ORDER_STATE thành 409/CONFLICT, REFUND_AMOUNT_MISMATCH thành
  422/VALIDATION_FAILED, lỗi cổng/thời gian chờ thành 503. Không trả thông điệp thô, payment
  URL, QR URL, rawResponse, token hoặc thông tin tài khoản ngân hàng ra client.

## Giao diện

Giữ màn `/admin/payments` và bố cục Admin. Thêm tab Yêu cầu hoàn tiền, thống kê,
bộ lọc trạng thái/cổng/người mua UUID và sắp xếp. Không thêm tìm kiếm tự do vì backend
chưa hỗ trợ từ khóa/mã đơn. Refund chỉ lọc trạng thái và sắp xếp/phân trang theo API.

Chi tiết dùng `?orderId=...` để tồn tại sau reload; có lịch sử hoàn tiền, giao dịch và
dialog xác nhận riêng cho từng thao tác. Mọi danh sách có loading, empty, error và tải lại.
Không có completedAt trong RefundResponse: chỉ hiển thị thời gian tạo/cập nhật, không gọi
updatedAt là thời điểm chuyển tiền. Người thực hiện hiển thị UUID, không bịa tên người dùng.

## Kiểm thử

- PASS: contract:lint, 0 lỗi, 4 warning có sẵn ngoài phần mới; gen:api sinh types bằng script.
- PASS: typecheck; lint 0 lỗi, 10 warning có sẵn; production build Next.js.
- PASS: 76 file / 499 unit test, trước đợt này 74 file / 430 test. Ba file đơn hàng có 73 test
  cho schema, quyền, CSRF/Origin, DTO, mapping, enum lạ, lỗi backend, không fallback mock,
  chống gửi đồng thời và không retry ghi.
- Lượt hồi quy đầu chạy HTTP và Playwright đồng thời gây 429 theo rate limit 100 request/phút. Đã dừng lượt đó, giữ nguyên limiter và thêm nhịp gọi chỉ trong test, rồi chạy lại tuần tự.
- Unit chạy một worker thread vì máy ít RAM. Các biến mock chỉ nằm trong tiến trình test;
  không sửa `.env.local`. Lượt mặc định bị dừng do thiếu tài nguyên, sau đó chạy đủ và PASS.
- PASS: 31 kiểm tra HTTP local thật, 0 FAIL; có 1 nhóm BLOCKED là hoàn tiền thành công.
  Candidate/recruiter bị từ chối ở BFF và backend admin APIs. Thiếu CSRF/DTO sai bị từ chối.
  Tạo một đơn VietQR riêng chưa thanh toán (adapter chỉ ghép URL, không gọi provider), hủy qua
  BFF, đọc lại gateway/BFF đúng CANCELLED, hủy lại/hoàn tiền sai trạng thái bị từ chối.
- Script kiểm thử ban đầu chờ logout 200, thực tế API trả đúng 204. Đã sửa assertion và chạy
  lại 6 kiểm tra logout trên phiên test mới; đều PASS. Kết quả cuối ở
  `BE_TALENT_AI/tmp/orders-refunds-20261127/real-final-results.json`.
- PASS: Playwright chạy tách lượt: 1 hồi quy Admin thật (CRUD vị trí/reload/375px) và 2 kiểm tra mới. Trong 2 kiểm tra mới, 1 đọc đơn hàng/hoàn tiền/giao dịch thật và reload/1280px/375px; 1 mô phỏng UI xác nhận hoàn tiền, chặn gửi trùng và checkbox chứng từ, chặn toàn bộ request tài chính. Mô phỏng không được tính là hoàn tiền backend thật thành công.
- PASS: kiểm tra lại 13/13 HTTP hồi quy Admin qua gateway/BFF thật, chạy tuần tự sau Playwright; không còn lỗi rate limit trong lượt cuối.
- Không sửa backend business code; không chạy lại Maven cho thay đổi tài liệu.

## Giới hạn dữ liệu và blocker

Database hiện chỉ có đơn CANCELLED khi bắt đầu kiểm tra; không có bản ghi CREATED,
REFUND_PENDING, REFUNDED hoặc PAID. GET các bộ lọc mới đã chạy thật nhưng trả rỗng;
render các trạng thái được phủ bằng unit và mô phỏng UI. Refund/giao dịch non-empty
chưa được nghiệm thu thật. Không sửa database, tự tạo PAID, gọi webhook hoặc chuyển tiền
để vượt qua giới hạn fixture.

BLOCKED: kiểm thử yêu cầu hoàn tiền thành công cần đơn test đã thanh toán và payment
sandbox được xác minh. BLOCKED: xác nhận hoàn thủ công thật cần chứng từ chuyển khoản
hợp lệ. Chưa kiểm thử MoMo/ZaloPay/VietQR chuyển tiền; không dùng tài khoản local để
gọi nghiệp vụ production. Backend vẫn thiếu idempotency key cho refund; cần đội backend
bổ sung cơ chế đó trước khi muốn bảo đảm chống gửi trùng xuyên nhiều tiến trình.

Không triển khai users/jobs; không thay đổi trạng thái blocker của các module khác.

## File thay đổi trong đợt này

Frontend: 21 file; giữ các thay đổi đã có ở file khác.

| File trong talentai-web | Mục đích |
| --- | --- |
| `contracts/openapi.yaml` | Đủ trạng thái và 9 API request/response. |
| `src/features/admin/query-keys.ts` | Key cho đơn, hoàn tiền, giao dịch và thống kê. |
| `src/server/bff/admin/integration-service.ts` | Thông báo capability đúng chức năng đã hỗ trợ. |
| `contracts/examples/admin-refund.json` | Ví dụ contract tổng hợp, không phải dữ liệu thật. |
| `src/server/bff/admin/orders-service.ts` | Mapping, validation, session/ADMIN, CSRF, lỗi và chặn ghi đồng thời. |
| `src/features/admin/order-messages.ts` | Nhãn tiếng Việt, lỗi an toàn và điều kiện thao tác. |
| `src/features/admin/hooks/use-order-action.ts` | Mutation không retry và invalidate dữ liệu liên quan. |
| `src/features/admin/schemas/orders.ts` | Zod request/response, DTO và enum. |
| `src/features/admin/services/orders.ts` | Typed client và chống gửi trùng trong cùng phiên client. |
| `src/features/admin/components/payments/admin-orders.tsx` | Danh sách, lọc, thống kê và tab hoàn tiền. |
| `src/features/admin/components/payments/order-detail.tsx` | Chi tiết, lịch sử, giao dịch và dialog xác nhận. |
| `src/features/admin/components/payments/refund-table.tsx` | Bảng hoàn tiền tái sử dụng. |
| `tests/unit/admin-order-rules.test.ts` | Test schema và điều kiện thao tác. |
| `tests/unit/admin-orders-service.test.ts` | Test adapter/BFF, quyền, CSRF, lỗi, enum và concurrency. |
| `tests/integration/admin-real.spec.ts` | Đọc thật, hồi quy, mô phỏng UI tài chính và nhịp gọi dưới rate limit. |
| `tests/unit/admin-order-client.test.ts` | Test validation client, lỗi và chống gửi đồng thời. |
| `README.md` | Mô tả module hiện tại và điều kiện xác nhận thủ công. |
| `docs/admin-orders-refunds.md` | Báo cáo chi tiết và hướng dẫn kiểm thử. |
| `docs/project-status.md` | Tiến độ mới, giữ nguyên lịch sử. |
| `playwright.admin-real.config.ts` | Timeout thao tác và điều hướng để lỗi hiển thị rõ ràng. |
| `src/lib/api/generated/schema.d.ts` | Types sinh bằng npm run gen:api. |

Backend chỉ sửa `README.md` để cập nhật mô tả module. Không sửa Java, security, gateway, cấu hình môi trường hoặc database. Script/bằng chứng tạm ở `BE_TALENT_AI/tmp/orders-refunds-20261127/`; bản gốc frontend được sao lưu trong `before/`.

## Kiểm thử thủ công

1. Giữ backend local chạy, mở http://localhost:3100/admin/login. Dùng tài khoản test trong
   backend `.env.admin.local`; không chép mật khẩu vào báo cáo hoặc source.
2. Vào http://localhost:3100/admin/payments. Kiểm tra đủ tám bộ lọc trạng thái, cổng thanh
   toán, mã người mua UUID và sắp xếp. Không có dữ liệu phải hiển thị empty state.
3. Xem chi tiết: URL có orderId; tải lại trang vẫn đúng đơn. Kiểm tra giao dịch, lịch sử hoàn
   tiền và nút tải lại; đơn CANCELLED không có nút hủy hoặc yêu cầu hoàn tiền.
4. Tab Yêu cầu hoàn tiền: lọc bốn trạng thái, phân trang, sắp xếp. Chỉ xem đơn khi có dữ liệu.
5. Hủy: chỉ dùng đơn VietQR test mới chưa thanh toán. Xác nhận dialog, kiểm tra CANCELLED sau
   reload. Không thử hủy đơn của khách thật hoặc cổng thanh toán chưa xác minh.
6. Refund: chỉ khi đã có sandbox và đơn PAID test. Nhập lý do; VietQR phải chờ xử lý thủ công,
   không báo đã chuyển tiền. Không lặp lại yêu cầu khi chưa rõ kết quả sau timeout.
7. Manual: chỉ trên REFUND_PENDING và có chứng từ chuyển khoản thật. Điền mã tham chiếu,
   kiểm tra chứng từ, xác nhận checkbox. Chỉ coi hoàn tất khi backend trả COMPLETED và
   reload đơn thành REFUNDED. Nếu thiếu điều kiện, dừng thao tác tài chính tại đây.

## Lệnh kiểm tra

```powershell
cd 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
npm.cmd run contract:lint
npm.cmd run gen:api
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test -- --maxWorkers=1 --pool=threads
npm.cmd run build
$env:TALENTAI_FRONTEND_URL='http://localhost:3100'
$env:TALENTAI_ADMIN_ENV_FILE='E:\PBL_Backend\BE_TALENT_AI\.env.admin.local'
npm.cmd run test:admin-real -- --timeout=360000
```

Frontend đang chạy thì không khởi động thêm. Khi chưa chạy, dùng `npm.cmd run dev -- --port 3100`.
Backend khởi động bằng `scripts/start-admin.ps1 -SkipBuild`; không cần đổi cấu hình AI để chạy Admin.
