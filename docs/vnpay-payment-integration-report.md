# Báo cáo tích hợp VNPay Sandbox và đồng bộ xác nhận thanh toán FE

Ngày hoàn thành: 11/12/2026. Phạm vi: Frontend Web (`talentai-web`) cho luồng đăng ký gói dịch vụ nhà tuyển dụng và lọc đơn hàng quản trị.

## 1. Kết quả kiểm tra hiện trạng trước khi sửa

1. **Hiển thị phương thức và nhãn còn gắn với VietQR**:
   - `PaymentMethodPicker` dùng radio `value: "BANK"`, nhãn `"VietQR"` và logo `/payment-logos/vietqr.png`; `checkout-order.ts` bỏ `paymentMethod` khi `attempt.method === 'BANK'` để backend dùng mặc định.
   - `CheckoutDialog` và `CheckoutResume` hiển thị `"VietQR / Chuyển khoản"`.
   - `paymentProviderLabels` chưa có khóa `VNPAY` (nên lịch sử thanh toán hiển thị `"Cổng thanh toán khác"` khi backend trả `paymentProvider: "VNPAY"`).
   - Bộ lọc `provider` ở `AdminOrders` và `src/server/bff/admin/orders-service.ts` chưa có `VNPAY`.
2. **Xử lý response `POST /api/v1/orders` bị giữ ở trang QR nội bộ thay vì redirect `paymentUrl`**:
   - `useCheckout().proceed()` kiểm tra `isVietQrPayment(value.paymentProvider ?? readCheckoutAttempt()?.method)`. Khi người dùng chọn phương thức mặc định (`BANK`) hoặc backend trả alias tương thích ngược (`VIETQR`, `BANK`, `BANK_QR`, `PAYOS`) kèm `paymentUrl` của VNPay và `qrCodeUrl: ""`, FE vẫn điều hướng vào `/recruiter/billing/result` thay vì redirect sang `paymentUrl`.
   - `PaymentInstructions` kiểm tra `bankTransfer = isVietQrPayment(paymentProvider) || Boolean(qr && paymentUrl === qrCodeUrl)` và ẩn nút `"Tiếp tục thanh toán"` khi `bankTransfer = true`. Vì `qrCodeUrl: ""` không phải ảnh QR hợp lệ, người dùng thấy thông báo thiếu hướng dẫn thanh toán thay vì nút tiếp tục sang VNPay.
3. **Chưa forward query string `returnUrl` về backend xác thực chữ ký HMAC-SHA512**:
   - Khi VNPay redirect trình duyệt về `/recruiter/billing/result?checkout=...&result=return&vnp_Amount=...&vnp_TxnRef=...&vnp_SecureHash=...`, `PaymentResultPage` chỉ đọc `checkout`/`orderId`, bỏ qua toàn bộ `vnp_*` và gọi `router.replace('/recruiter/billing/result?orderId=...')` ngay lập tức.
   - OpenAPI contract và BFF chưa có tuyến `GET /api/bff/webhooks/vnpay/return`.

---

## 2. Chức năng đã triển khai & Lý do thiết kế

1. **Chuyển phương thức mặc định sang VNPay (giữ tương thích ngược)**:
   - Đổi phương thức mặc định trên UI (`PaymentMethodPicker`, `CheckoutDialog`) sang `VNPAY`, nhãn `"VNPay"` và logo vector cục bộ `public/payment-logos/vnpay.svg`.
   - `createCheckoutOrder` gửi `paymentMethod: attempt.method` (`VNPAY | MOMO | ZALOPAY`), đồng thời giữ alias `VIETQR`/`BANK`/`BANK_QR`/`PAYOS` trong `paymentProviderLabels` cho lịch sử giao dịch cũ và tự chuẩn hóa dữ liệu `sessionStorage` cũ từ `'BANK'` sang `'VNPAY'` trong `checkout-storage.ts`.
2. **Điều hướng `paymentUrl` dựa trên nội dung thực tế thay vì tên provider**:
   - Thêm helper `shouldDisplayInlineQr(payment)` trong `payment-presentation.ts`: chỉ giữ luồng QR nội bộ khi backend thực sự trả `qrCodeUrl` hợp lệ (HTTPS hoặc raster data URI) cho provider ngân hàng/QR (hoặc `paymentUrl === qrCodeUrl`).
   - Khi response `POST /api/v1/orders` trả `paymentProvider: "VNPAY"` (hoặc thậm chí alias `VIETQR` từ backend cũ), `paymentUrl: "https://sandbox.vnpayment.vn/..."` và `qrCodeUrl: ""`:
     - `useCheckout().proceed()` kiểm tra URL an toàn qua `safePaymentUrl` và redirect trình duyệt bằng `window.location.assign(target)`.
     - Nếu đơn còn `PENDING`/`CREATED` và người dùng quay lại `/recruiter/billing/result?orderId=...`, `PaymentInstructions` hiển thị tiêu đề `"Thanh toán qua VNPay"` và nút `"Tiếp tục thanh toán qua VNPay"`.
3. **Forward toàn bộ `vnp_*` query string sang `GET /api/v1/webhooks/vnpay/return?...`**:
   - Trên trang `/recruiter/billing/result`, `extractVnpayReturnQuery(window.location.search)` trích xuất nguyên văn các cặp `vnp_*` (giữ nguyên encoding `+`/`%20`, loại bỏ `checkout`, `result`, `orderId`).
   - `useVnpayReturnConfirmation` gọi `paymentApi.confirmVnpayReturn(...)` qua `apiClient.GET('/webhooks/vnpay/return', { querySerializer: () => rawVnpayQuery })` **trước khi** dọn URL (`router.replace`) và **trước khi** khởi động `usePaymentResult` polling, để trang nhận ngay trạng thái `PAID` nếu chữ ký hợp lệ và tránh remount cắt ngang request.
   - BFF `handleVnpayReturnWebhook` kiểm tra session (`recruiter`), validate raw query (chỉ cho phép `^vnp_[A-Za-z0-9_]+$`, không trùng key, bắt buộc `vnp_TxnRef` và `vnp_SecureHash`, giới hạn kích thước), và forward nguyên chuỗi query sang `${BACKEND_API_URL}/webhooks/vnpay/return?...` **không đính kèm `Cookie` hay `Authorization`**.
   - Kết quả từ URL không bao giờ tự kích hoạt trạng thái `PAID` trên UI: nếu chữ ký sai (`400`) hoặc lỗi đồng bộ (`503`), FE hiển thị cảnh báo nhẹ và tiếp tục đối soát bằng `GET /api/bff/orders/{id}/status`.

---

## 3. Danh sách file và vị trí hàm đã tạo/chỉnh sửa

| File | Hàm / Thành phần đã tạo hoặc sửa | Nội dung thay đổi |
| --- | --- | --- |
| `public/payment-logos/vnpay.svg` | SVG asset mới | Logo VNPay cục bộ (`128x32`) dùng trong `PaymentMethodPicker` |
| `public/payment-logos/README.md` | Tài liệu asset | Bổ sung ghi chú cho `vnpay.svg` và đánh dấu `vietqr.png` legacy |
| `contracts/openapi.yaml` | `confirmVnpayReturn`, `VnpayReturnResult`, `CreateSubscriptionOrder`, `/admin/orders` | Thêm `GET /webhooks/vnpay/return`, đổi enum `paymentMethod` sang `[VNPAY, MOMO, ZALOPAY]`, thêm `VNPAY` vào filter `provider` |
| `contracts/examples/vnpay-return-result.json` | Example mới | Ví dụ JSON phản hồi xác thực returnUrl VNPay |
| `contracts/examples/subscription-order.json` | Example | Cập nhật `paymentProvider: "VNPAY"`, `qrCodeUrl: ""` |
| `src/lib/api/generated/schema.d.ts` | Generated types | Sinh tự động qua `npm.cmd run gen:api` |
| `src/lib/api/subscription-schemas.ts` | `createSubscriptionOrderSchema`, `vnpayReturnResultSchema` | Mở rộng enum `paymentMethod` sang `VNPAY` và thêm schema phản hồi returnUrl |
| `src/server/bff/recruiter/vnpay-return.ts` | `isVnpayReturnWebhookRequest`, `validateVnpaySearch`, `asRecord`, `parseVnpayUpstreamBody`, `handleVnpayReturnWebhook` | File mới: validate phiên recruiter + raw `vnp_*` query, proxy sang `GET /webhooks/vnpay/return` hoặc mock |
| `src/server/bff/recruiter/subscription-checkout-mock.ts` | `handleMockCheckout`, `activateMockSubscription`, `handleMockVnpayReturn` | Đổi provider mặc định sang `VNPAY` với `qrCodeUrl: ""`, thêm giả lập xác nhận `PAID`/`CANCELLED`/`FAILED` và từ chối chữ ký `invalid` |
| `src/server/bff/handler.ts` | `handleBffRequest` | Định tuyến `/api/bff/webhooks/vnpay/return` tới `handleVnpayReturnWebhook` |
| `src/server/bff/admin/orders-service.ts` | `filters` | Cho phép lọc `provider=VNPAY` |
| `src/features/recruiter-services/types.ts` | `PaymentMethod`, `VnpayReturnResult` | Bỏ `'BANK'`, xuất `VnpayReturnResult` từ schema |
| `src/features/recruiter-services/query-keys.ts` | `subscriptionPlanKeys.vnpayReturn` | Thêm query key cho request xác thực returnUrl VNPay |
| `src/features/recruiter-services/messages.ts` | `paymentInstructionMessages` | Thêm `vnpayTitle`, `continueVnpay`, `vnpaySyncWarning` |
| `src/features/recruiter-services/payment-presentation.ts` | `paymentProviderLabels`, `shouldDisplayInlineQr`, `extractVnpayReturnQuery` | Thêm nhãn `VNPAY: 'VNPay'`, quyết định hiển thị QR nội bộ và trích xuất raw `vnp_*` params |
| `src/features/recruiter-services/checkout-storage.ts` | `storedMethodSchema`, `attemptSchema`, `resolveCheckoutOrder` | Chuẩn hóa `'BANK'` → `'VNPAY'`, lưu `orderCode` và hỗ trợ đối chiếu qua `vnpTxnRef` |
| `src/features/recruiter-services/services/payment-api.ts` | `paymentApi.confirmVnpayReturn` | Gọi `apiClient.GET('/webhooks/vnpay/return')` kèm `querySerializer` giữ nguyên raw query |
| `src/features/recruiter-services/services/checkout-order.ts` | `createCheckoutOrder` | Gửi `paymentMethod` rõ ràng và lưu `orderCode` vào `sessionStorage` |
| `src/features/recruiter-services/hooks/use-checkout.ts` | `useCheckout` (`proceed`) | Chuyển từ kiểm tra tên provider sang `shouldDisplayInlineQr(value)` để redirect `paymentUrl` |
| `src/features/recruiter-services/hooks/use-payment-result.ts` | `useVnpayReturnConfirmation` | Hook TanStack Query đồng bộ kết quả returnUrl VNPay một lần |
| `src/features/recruiter-services/components/payment-method-picker.tsx` | `PAYMENT_METHODS` | Đổi lựa chọn đầu thành `VNPAY` / `"VNPay"` / `/payment-logos/vnpay.svg` |
| `src/features/recruiter-services/components/checkout-dialog.tsx` | `CheckoutDialog` | Đặt phương thức mặc định `"VNPAY"` và hiển thị nhãn từ `paymentProviderLabels` |
| `src/features/recruiter-services/components/checkout-resume.tsx` | `CheckoutResume` | Hiển thị tên phương thức từ `paymentProviderLabels` |
| `src/features/recruiter-services/components/payment-instructions.tsx` | `PaymentInstructions` | Dùng `shouldDisplayInlineQr`, hiển thị tiêu đề và nút `"Tiếp tục thanh toán qua VNPay"` khi redirect |
| `src/features/recruiter-services/components/payment-result-page.tsx` | `ResolvedPaymentResultPage` (`handleRestart`) | Trích xuất `vnp_*`, gọi `useVnpayReturnConfirmation`, đợi xác thực xong mới polling và dọn URL |
| `src/features/admin/components/payments/admin-orders.tsx` | `AdminOrders` | Thêm `VNPAY` vào select lọc `Cổng thanh toán` |
| `tests/unit/payment-presentation.test.ts` | Unit tests | Kiểm tra `shouldDisplayInlineQr`, `extractVnpayReturnQuery`, legacy `'BANK'`, `resolveCheckoutOrder` |
| `tests/unit/subscription-checkout.test.ts` | Unit tests | Bổ sung suite `vnpay return webhook forwarding` (real & mock) |
| `tests/unit/reconcile-checkout.test.ts` | Unit tests | Cập nhật `VNPAY` và kiểm tra lưu `orderCode` |
| `tests/unit/admin-orders-service.test.ts` | Unit tests | Kiểm tra lọc `provider=VNPAY` |
| `tests/e2e/subscription-checkout.spec.ts` | E2E tests | Cập nhật `VNPay`, giữ test legacy `VIETQR`, thêm 3 kịch bản VNPay redirect/return/invalid-signature |

---

## 4. Cấu hình xác nhận đơn `PAID` sau khi thanh toán trên VNPay Sandbox

1. **Cơ chế 1 (Server-to-Server — khuyến nghị chính thức trên Sandbox/Staging)**:
   - Trên cổng quản trị VNPay Sandbox, cấu hình **IPN URL** trỏ trực tiếp về backend:
     `GET https://<domain-api-staging>/api/v1/webhooks/vnpay`
   - Backend (`WebhookController.java`) nhận IPN, kiểm tra chữ ký HMAC-SHA512, cập nhật đơn sang `PAID` và phát sự kiện kích hoạt gói.
2. **Cơ chế 2 (Browser Return URL qua Web FE — hoạt động song song cả local lẫn staging)**:
   - Khi tạo đơn qua `POST /api/v1/orders`, FE gửi `returnUrl = <origin FE>/recruiter/billing/result?checkout=<UUID>&result=return`.
   - Khi VNPay redirect trình duyệt về `returnUrl` kèm các tham số `vnp_*`, FE tự động forward nguyên bản toàn bộ các tham số `vnp_*` sang `GET /api/bff/webhooks/vnpay/return?...` → BFF proxy sang `GET <BACKEND_API_URL>/webhooks/vnpay/return?...` để backend xác thực HMAC-SHA512 và cập nhật đơn sang `PAID` ngay cả khi môi trường local chưa nhận được IPN từ Internet.
   - Lưu ý cấu hình BFF real: đặt `SUBSCRIPTION_DATA_MODE=real` (hoặc `DATA_MODE=real`) và `BACKEND_API_URL=https://<domain-api-staging>/api/v1` (hoặc gateway local) rồi khởi động lại server Next.js.

---

## 5. Kết quả kiểm thử đã chạy

| Kiểm tra | Phạm vi & điều kiện | Kết quả |
| --- | --- | --- |
| `npm.cmd run contract:lint` | OpenAPI contract `contracts/openapi.yaml` | **Pass** (0 lỗi; 4 warnings sẵn có ngoài phạm vi) |
| `npm.cmd run gen:api` | Sinh `src/lib/api/generated/schema.d.ts` | **Pass** |
| `npm.cmd run typecheck` | Toàn bộ TypeScript (`tsc --noEmit`) sau chỉnh sửa cuối | **Pass** (0 lỗi) |
| `npm.cmd run lint` | Toàn bộ ESLint sau chỉnh sửa cuối | **Pass** (0 lỗi; 4 warnings sẵn có ngoài phạm vi) |
| `npm.cmd run test -- --configLoader runner --pool=threads --maxWorkers=2 --testTimeout=30000` | Toàn bộ unit test suite sau chỉnh sửa cuối | **Pass** (117/117 files, 979/979 tests) |
| `npm.cmd run build` (Turbopack, ngoài sandbox) | Production build Next.js 16.4.5 | **Pass** (0 lỗi, 58 trang prerender) |
| Playwright E2E `tests/e2e/subscription-checkout.spec.ts` | Chạy trên bản build Turbopack (`next start` cổng 3100, `SUBSCRIPTION_DATA_MODE=mock`, `SUBSCRIPTION_E2E_AUTH_STUB=1`, Google Chrome hệ thống qua scratch config) | **Pass** (17/17 kịch bản) |

> Lưu ý: Các kiểm thử E2E và unit test sử dụng mock/auth stub cục bộ (`DATA_MODE=mock`). Chưa thực hiện giao dịch VNPay Sandbox thật tới backend staging trong phiên này; cần nghiệm thu thêm luồng `SUBSCRIPTION_DATA_MODE=real` với backend `OrderApplicationService` / `WebhookController` đang chạy.
