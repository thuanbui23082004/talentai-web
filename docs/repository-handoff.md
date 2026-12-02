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

## Gói bàn giao cũ và tài liệu cần giữ

- Gói `artifacts/talentai-recruiter-ui.zip` và hai file mô tả gói cũ đã được lưu riêng ngoài repository ngày 03/12/2026; không dùng để chạy Next.js. Chia sẻ source hiện tại qua Git thay vì ZIP snapshot cũ. Thay đổi xóa ba file đã tracked cần được đưa vào commit của người dùng. ZIP sinh lại trong `artifacts/` đã được ignore.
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
