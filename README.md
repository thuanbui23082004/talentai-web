# TalentAI Web

Trước khi chia sẻ code, xem [phân loại file và bàn giao cấu hình](docs/repository-handoff.md).

TalentAI Web là ứng dụng web tuyển dụng cho khách tìm việc, ứng viên, nhà tuyển dụng và quản trị viên. Repository này chứa **frontend Next.js và lớp BFF** (Backend for Frontend); các dịch vụ xác thực, việc làm, công ty, hồ sơ và ứng tuyển chạy riêng.

Ứng viên có thể tìm việc, xem chi tiết, quản lý hồ sơ và CV, nộp và theo dõi hồ sơ ứng tuyển. Nhà tuyển dụng quản lý công ty, tin tuyển dụng và ứng viên. Khu vực quản trị phục vụ quản lý hệ thống. Một số màn hình AI và nghiệp vụ đang phát triển; xem [trạng thái triển khai](docs/project-status.md) trước khi giới thiệu một chức năng là đã hoàn thiện.

Chuẩn bị demo/review: bắt đầu từ [bản đồ code và các luồng chính](docs/code-review-guide.md).

## Công nghệ

- Next.js App Router, React, TypeScript, Tailwind CSS và Base UI cho giao diện.
- TanStack Query quản lý dữ liệu phía client; `openapi-fetch` gọi API có kiểu.
- Zod kiểm tra form, tham số URL và phản hồi ở ranh giới BFF.
- Vitest, Playwright, ESLint và TypeScript phục vụ kiểm tra mã nguồn.
- [contracts/openapi.yaml](contracts/openapi.yaml) là nguồn sự thật về API. `src/lib/api/generated/schema.d.ts` được sinh tự động, không sửa tay.

Trình duyệt chỉ gọi API cùng origin tại `/api/bff/*`. Frontend không gọi trực tiếp backend hoặc nhà cung cấp AI.

## Các khu vực

| Khu vực | Route chính | Nội dung |
| --- | --- | --- |
| Công khai | `/`, `/jobs`, `/jobs/[jobId]`, `/companies`, `/companies/[companyId]` | Trang chủ, tìm kiếm và xem việc làm/công ty. |
| Tài khoản | `/login`, `/register` | Đăng nhập, đăng ký và khôi phục mật khẩu. |
| Ứng viên | `/candidate/*` | Dashboard, hồ sơ, tiêu chí tìm việc, CV, việc đã lưu và ứng tuyển. |
| Nhà tuyển dụng | `/recruiter/*` | Hồ sơ công ty, tin tuyển dụng và quản lý ứng viên. |
| Quản trị | `/admin/*` | Quản lý hệ thống và báo cáo. |

`src/app/layout.tsx` đặt provider dùng chung. Các nhóm route có layout riêng. Layout ứng viên gọi `requireRole("candidate")` trước khi render; layout nhà tuyển dụng kiểm tra role và công ty. `SessionProvider` cung cấp trạng thái tài khoản cho giao diện client; quyền truy cập route và API được kiểm tra phía server.

## Pipeline kiến trúc khi ứng dụng chạy

```mermaid
flowchart LR
    Page["Page / Feature component"] --> Hook["Hook · TanStack Query"]
    Hook --> Service["Feature service"]
    Service --> Client["openapi-fetch · /api/bff"]
    Client --> Route["Next.js API route"]
    Route --> BFF["BFF handler"]
    BFF --> Backend["Backend service"]
    Backend --> BFF
    BFF --> Page
```

1. `src/app/` ghép trang và layout. Logic giao diện theo nghiệp vụ nằm trong `src/features/`; thành phần dùng chung nằm trong `src/components/`.
2. Component tương tác gọi hook. Hook dùng TanStack Query cho loading, lỗi, cache và tải lại. Service gọi `src/lib/api/client.ts` bằng kiểu sinh từ OpenAPI.
3. API client gọi `/api/bff/*`. Route `src/app/api/bff/[...path]/route.ts` chuyển request đến `src/server/bff/handler.ts`.
4. BFF kiểm tra yêu cầu, ánh xạ tham số và chuyển tiếp đến dịch vụ backend được cấu hình trên server.
5. Phản hồi được chuẩn hóa theo contract frontend; component hiển thị dữ liệu cùng trạng thái loading, empty hoặc error.

Với dữ liệu cần có ngay khi mở trang, Server Component có thể gọi BFF nội bộ rồi truyền dữ liệu ban đầu cho Client Component. Trang chủ dùng `src/server/bff/public/home.ts` để tải việc làm và công ty theo cách này.

### Ví dụ: tìm kiếm việc làm

```text
Ô tìm kiếm trên / hoặc /jobs
  → JobSearch tạo URL /jobs?q=...&provinceCode=...&jobType=...
  → JobList đọc và kiểm tra tham số URL
  → useJobs → getJobs → GET /api/bff/jobs
  → BFF chuyển bộ lọc sang job service
  → JobList hiển thị JobCard, tổng số kết quả và phân trang
```

Bộ lọc nằm trong URL để tải lại trang, dùng Back/Forward và chia sẻ liên kết mà vẫn giữ tiêu chí. Trang kết quả kiểm tra URL bằng Zod trước khi gọi API. Đổi sắp xếp hoặc trang làm đổi query key và tải danh sách tương ứng. Code chính nằm ở `src/features/jobs/components/job-search.tsx`, `job-list.tsx`, `src/lib/jobs/validation.ts` và `src/server/bff/public/job-service.ts`.

### Ví dụ: xác thực và phân quyền

```text
Form đăng nhập → auth service frontend → /api/bff/auth/*
  → BFF auth → auth service Java → BFF đặt cookie HttpOnly
  → server layout kiểm tra session/role trước khi render trang riêng
  → SessionProvider gọi /me để hiển thị tài khoản trong giao diện
```

Dịch vụ xác thực xử lý đăng nhập qua gateway. BFF không tin role do trình duyệt tự khai báo để cấp quyền. Request thay đổi dữ liệu cần kiểm tra phiên và CSRF. Xem [luồng xác thực](docs/auth-flow.md) và [làm mới phiên](docs/session-refresh.md).

## Chạy ở máy cá nhân

Yêu cầu Node.js 22 và npm. Trên PowerShell:

```powershell
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Trong `.env.local`, đặt `BACKEND_API_URL` trỏ đến gateway, ví dụ `http://localhost:8000/api/v1`. Đặt `DATA_MODE=real` và kiểm tra các biến `*_DATA_MODE` của từng dịch vụ cần kết nối. Cấu hình riêng của dịch vụ được ưu tiên hơn cấu hình chung.

Khởi động frontend sau khi lưu cấu hình.

```powershell
npm.cmd run dev
```

Mở `http://localhost:3000`. Trang tìm việc ở `/jobs`, bộ UI dùng chung ở `/ui`. Đăng nhập và đăng ký cần gateway và dịch vụ xác thực. Frontend và gateway phải dùng hai cổng khác nhau. Khi đổi cấu hình trong `.env.local`, khởi động lại Next.js. Không commit file môi trường cá nhân. Nếu PowerShell cho phép chạy `npm.ps1`, có thể dùng `npm` thay `npm.cmd`.

## Cấu trúc thư mục

```text
src/
├── app/                 Route, page, layout và API route của Next.js
├── components/          UI và thành phần dùng chung
├── features/            Component, hook, service, schema theo nghiệp vụ
├── lib/                 API client, auth, helper và kiểu dùng chung
├── providers/           Query, session, theme và provider giao diện
└── server/bff/          Auth, proxy và adapter backend
contracts/              OpenAPI contract và ví dụ request/response
docs/                   Tài liệu từng luồng và trạng thái tích hợp
tests/                  Unit test và E2E
```

Hướng phụ thuộc chính: `app → features → components/lib`; `server/bff → lib`. Feature khác được dùng qua `index.ts` của feature đó. Code chỉ chạy trên server không được import vào Client Component.

## Pipeline phát triển và kiểm tra

Khi thêm hoặc thay đổi API:

```text
OpenAPI contract → ví dụ API → gen:api → adapter BFF
                 → feature service → hook → UI → kiểm tra
```

Đọc [AGENTS.md](AGENTS.md) và workflow trong `.agent/workflows/`. Không sửa trực tiếp kiểu API tự sinh hoặc tạo phản hồi thành công giả cho endpoint chưa có.

| Lệnh | Mục đích |
| --- | --- |
| `npm.cmd run dev` | Chạy ứng dụng ở chế độ phát triển. |
| `npm.cmd run typecheck` | Kiểm tra kiểu TypeScript. |
| `npm.cmd run lint` | Kiểm tra ESLint và ranh giới import. |
| `npm.cmd run audit:source` | Kiểm kê file/dependency cần rà lại; không tự xóa. |
| `npm.cmd run test` | Chạy Vitest. |
| `npm.cmd run test:e2e` | Chạy Playwright. |
| `npm.cmd run build` | Tạo production build. |
| `npm.cmd run start` | Chạy production build đã tạo. |
| `npm.cmd run contract:lint` | Kiểm tra OpenAPI contract. |
| `npm.cmd run gen:api` | Sinh lại kiểu API từ contract. |

CI trong `.github/workflows/ci.yml` chạy khi push hoặc mở pull request: cài dependencies → lint contract → sinh và kiểm tra API types → typecheck → lint → unit test → build → E2E Chromium. Đây là pipeline kiểm tra mã nguồn; nghiệm thu với backend thật vẫn cần làm riêng theo từng dịch vụ.

## Tài liệu liên quan

- [Trạng thái triển khai](docs/project-status.md) và [kiến trúc BFF](src/server/bff/README.md).
- [Luồng xác thực](docs/auth-flow.md), [tích hợp job service](docs/job-posting-integration.md), [tích hợp company service](docs/company-service-integration.md).
- [Theo dõi hồ sơ ứng tuyển](docs/candidate-application-tracking.md), [hồ sơ ứng viên](docs/candidate-profile-integration.md), [quản lý CV](docs/cv-integration.md).
- [Quy chuẩn giao diện](docs/ui-spec.md).

## Tích hợp API admin local

Bật `ADMIN_DATA_MODE=real`, `COMPANY_DATA_MODE=real` và
`ADMIN_CATALOG_DATA_MODE=real` trong `.env.local`, gateway ở cổng 8000. Có thể đặt
`BACKEND_TIMEOUT_MS=20000` khi dùng database remote; biến này server-only và có
giới hạn 1000–60000 ms. Auth vẫn dùng gateway thật. Xem đầu
[docs/project-status.md](docs/project-status.md) để biết kết quả nghiệm thu và API còn thiếu.

Các thao tác kiểm duyệt người dùng và tin đăng chưa được backend hỗ trợ sẽ trả lỗi chưa sẵn sàng.
Màn đơn hàng dùng API thật cho danh sách/chi tiết, thống kê, giao dịch, lịch sử hoàn tiền, hủy đơn và thao tác hoàn tiền. Xác nhận hoàn thủ công chỉ dùng sau khi có chứng từ chuyển khoản. Ngành/vị trí/kỹ năng có CRUD thật. Cơ chế
session, HttpOnly cookie và CSRF được giữ, trình duyệt chỉ gọi `/api/bff/*`.

Chạy test trình duyệt thật với stack local đang chạy:

```powershell
$env:TALENTAI_ADMIN_ENV_FILE='E:\PBL_Backend\BE_TALENT_AI\.env.admin.local'
npm.cmd run test:admin-real
```

Không truyền password/token vào lệnh hoặc commit file môi trường. Test dùng tài
khoản dev riêng và chỉ xóa vị trí test vừa tạo. Với máy 8 GB RAM, chạy bộ unit/build
và trình duyệt tuần tự để giảm tải cho máy.
