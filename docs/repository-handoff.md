# Chia sẻ code và cấu hình frontend — 2026-11-29

Frontend `feat/admin-interface/74f8d82`, backend `main/b55266b`, có thay đổi local
chưa commit. Không tự commit/push, không reset, không đổi nhánh, không xóa code,
database hoặc file môi trường. Xem thêm `BE_TALENT_AI/REPOSITORY-HANDOFF.md`.

## Giữ và commit

- `src/` gồm UI, hook/service/schema, BFF real và mock preview cần cho module
  chưa có backend. Không xóa mock vì một số màn đã nối API thật.
- `contracts/openapi.yaml`, `contracts/examples/`, `src/lib/api/generated/schema.d.ts`.
  Generated types phải được commit vì CI chạy `gen:api` và kiểm tra diff.
- `package.json`, `package-lock.json`, config Next/TS/Vitest/Playwright, test unit
  và integration, README, `docs/project-status.md`, `docs/admin-api-audit.md`,
  `docs/admin-orders-refunds.md`, tài liệu này.
- `playwright.admin-real.config.ts` và `tests/integration/` đang là file mới, cần
  đi cùng script `test:admin-real` trong package.json. Test dùng đường dẫn env
  ngoài Git, không chép mật khẩu vào source.
- Ảnh/logo trong `public/` đang là tài nguyên UI; không xóa theo dung lượng.
- `.env.example` là template công khai, không chứa password/token.

## Giữ local, không commit

| File/thư mục | Vai trò và xử lý |
| --- | --- |
| `.env.local` | URL gateway/mode/config riêng. Đã ignore; không gộp với `.env` backend |
| `node_modules/` | Dependencies npm, tái tạo từ lockfile; không xóa khi còn cần chạy offline |
| `.next/`, `.next-e2e/`, `out/`, `build/`, coverage | File build/cache, không commit; chỉ dọn khi dừng tiến trình tương ứng |
| `test-results/`, `playwright-report/`, `*.log`, `tmp/` | Kết quả/screenshot/log tạm; không phải source |
| `next-env.d.ts`, `tsconfig.tsbuildinfo` | File Next/TS sinh, đang ignore |

## Các file có thể lưu riêng nhưng chưa tự xóa

- `artifacts/talentai-recruiter-ui.zip` là gói bàn giao cũ, không dùng khi chạy
  Next.js. Đã tracked từ trước; nếu nhóm thống nhất bỏ, cần bỏ theo dõi bằng một
  commit riêng. Thêm `.gitignore` không tự gỡ file đã tracked.
- `reviews/` là lịch sử review của nhóm; có thể hợp nhất phần kết luận vào docs
  trong công việc riêng. Không xóa để tránh mất bằng chứng/ghi chú.
- `.agent/`, `.agents/` và `AGENTS.md` đã tracked, dùng làm hướng dẫn công cụ.
  Không phải dependency runtime; không tự xóa thư mục skill có file giống nhau.
- Không xóa file test/config cùng tên ở các module chỉ vì nội dung giống nhau.

## Thiết lập cho máy mới

Không chép đè `.env.local` nếu đã có. Điền từ `.env.example` hoặc chạy script
`configure-admin-frontend.ps1` ở backend cho đúng thư mục frontend.
Mode của phiên đang nghiệm thu:

```dotenv
DATA_MODE=mock
ADMIN_DATA_MODE=real
COMPANY_DATA_MODE=real
ADMIN_CATALOG_DATA_MODE=real
JOB_DATA_MODE=real
BACKEND_API_URL=http://localhost:8000/api/v1
```

Các mode không chứa secret nhưng vẫn là cấu hình local. Hai port khác nhau:
Gateway 8000, frontend 3100. Chỉ chạy một Next dev cho cùng checkout.

```powershell
npm.cmd ci
npm.cmd run dev -- --port 3100
```

Tài khoản dev Admin ở backend `.env.admin.local`, tài khoản/ID fixture test ở
`.env.admin-test.local`. Giữ hai file này riêng; thành viên mới không cần chúng
được commit. Script backend tạo tài khoản dev riêng, còn fixture ghi chỉ tạo khi
chạy test ghi được chủ động cho phép. Không chạy ghi tài chính thật.

## Trước khi commit

1. Review `git status --short`, diff source và untracked; không commit các file
   local không biết nguồn gốc. FE chưa có file staged ở thời điểm bắt đầu rà soát.
2. Stage đúng nhóm source/contract/types/test/docs; không chỉ stage các file
   đã tracked rồi bỏ sót adapter/test mới.
3. Chạy `contract:lint`, `gen:api` nếu contract đổi, `typecheck`, `lint`, `test`;
   kiểm tra integration theo phạm vi. Không báo kết quả cũ là lần chạy mới.
4. Không commit/push backend trước khi chủ tài khoản xử lý app password SMTP
   đã có trong source/lịch sử. Source mới đã bỏ literal nhưng lịch sử vẫn tồn tại.
5. Nội dung `project-status.md` và `admin-api-audit.md` là nơi theo dõi Admin
   đã nối, BLOCKED_BACKEND và điều kiện kiểm thử còn thiếu cho ngày mai.

Quét nội dung text và gói ZIP frontend không phát hiện khớp secret local dài đã
chọn. Chuỗi user/password giả trong `tests/unit/env.test.ts` dùng kiểm tra từ chối
URL có credentials, không phải tài khoản thật. Đây không phải chứng nhận toàn bộ
lịch sử Git hoặc tài liệu nhị phân an toàn để công khai.

Đợt phân loại file đã chạy PASS `typecheck`, `lint` (0 lỗi/10 warning cũ) và
`git diff --check`. Không chạy lại toàn bộ unit/integration/build vì không đổi
logic frontend. Hash `.env.local` không đổi; không có lệnh stage/commit/push.
Backend kiểm tra template Compose bằng env giả, không khởi động lại service;
test SMTP biên dịch được nhưng 1 test SKIPPED, không gửi email thật.

## 2026-11-30 — Bàn giao bằng commit/nhánh Git

Người dùng đã yêu cầu commit/push trực tiếp phần Admin đã kiểm thử. Backend được
đưa lên `feat/admin-local-integration/b9eb118`; frontend tiếp tục dùng nhánh
`feat/admin-interface`. Không tự merge vào main. Xem mục 2026-11-30 trong
`docs/project-status.md` về phạm vi và kết quả kiểm tra trước push.
Các nhắc nhở thu hồi secret cũ vẫn áp dụng; không đưa file env thật vào Git.
