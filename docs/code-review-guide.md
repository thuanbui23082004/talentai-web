# Bản đồ code để demo và review

Tài liệu mô tả code trong repository. Xem [trạng thái triển khai](project-status.md) trước khi giới thiệu một tính năng là đã tích hợp backend thật.

## Thứ tự đọc

1. [README](../README.md): sản phẩm, cách chạy và công nghệ.
2. [Root layout](../src/app/layout.tsx) và [providers](../src/providers/index.tsx): font, Query, session, toast.
3. Một `page.tsx` trong `src/app/`: route, guard và feature được render.
4. Component của feature → hook → service → [API client](../src/lib/api/client.ts).
5. [BFF route](../src/app/api/bff/[...path]/route.ts) → [dispatcher](../src/server/bff/handler.ts) → handler nghiệp vụ.
6. [OpenAPI](../contracts/openapi.yaml), adapter backend/mock và test tương ứng.

```text
page/layout → feature component → hook → service → API client
                                                ↓
                             /api/bff → handler → backend hoặc mock
```

Server Component có thể lấy dữ liệu ban đầu qua helper server. Quyền được kiểm tra ở server; ẩn nút theo role trên client chỉ phục vụ giao diện.

## Trách nhiệm thư mục

| Thư mục | Trách nhiệm |
| --- | --- |
| `src/app/` | Route, layout, loading/error boundary, API route; không chứa form lớn |
| `src/features/` | Giao diện, hook, service và schema theo nghiệp vụ |
| `src/components/ui/` | Button, modal, input, toast; không phụ thuộc feature |
| `src/components/shared/` | Heading, avatar, loading, preview CV dùng lại giữa các màn |
| `src/components/layout/` | Header, footer, sidebar dùng chung |
| `src/providers/` | Các React context toàn ứng dụng |
| `src/lib/` | API client, kiểu sinh, auth facade, helper dùng chung |
| `src/server/bff/` | Auth, quyền sở hữu, CSRF, điều phối, proxy, ánh xạ backend |
| `src/mocks/fixtures/` | Dữ liệu giả theo contract |
| `contracts/` | OpenAPI và ví dụ request/response |
| `tests/unit/`, `tests/e2e/`, `tests/support/` | Logic, luồng trình duyệt, fixture/server hỗ trợ test |
| `docs/` | Hướng dẫn hiện hành và trạng thái tích hợp |
| `reviews/` | Ghi chú review cũ; đường dẫn/hành vi có thể thuộc phiên bản trước |

`.next/`, `.next-e2e/`, `node_modules/`, `playwright-report/`, `test-results/` là thư mục sinh bởi công cụ, không phải source cần trình bày. Chúng đã được gitignore. `.env.local` là cấu hình cá nhân; dùng `.env.example` khi giải thích cấu hình.

Trong feature lớn, đọc theo `components/ → hooks/ → services/ → schemas/`. Helper nhỏ như `calendar.ts`, `query-keys.ts`, `messages.ts`, `errors.ts` có thể nằm ở gốc feature. Không tạo thư mục/file rỗng để đủ mẫu. Feature khác được import qua `index.ts`; nội bộ nên import trực tiếp file để tránh vòng phụ thuộc qua index của chính mình.

Feature `jobs` nhóm các file hỗ trợ theo trách nhiệm để thư mục gốc dễ đọc:

```text
src/features/jobs/
├── components/   Giao diện, gồm components/recruiter/ cho nhà tuyển dụng
├── hooks/        React hooks và quản lý query/mutation
├── schemas/      Schema validation và chuyển dữ liệu form
├── services/     Gọi API, xử lý lỗi API và chia sẻ tin
├── constants/    Nhãn, thông báo và lựa chọn bộ lọc
├── utils/        Hàm xử lý trạng thái, tìm địa điểm và dữ liệu hiển thị
├── index.ts      Public API của feature
├── types.ts      Kiểu dữ liệu lấy từ API contract
└── query-keys.ts Khóa cache dùng chung trong feature
```

Đây là kiến trúc chia theo feature, bên trong nhóm theo trách nhiệm. `constants/` và `utils/` chỉ tạo khi có nội dung cần nhóm; không bắt buộc thêm vào mọi feature. Helper chỉ phục vụ `jobs` vẫn nằm trong `jobs`, không chuyển lên `src/lib/` chỉ vì có nhiều component cùng dùng. Khi chuyển file nội bộ, cập nhật import và giữ tên export qua `index.ts` để các feature khác không phải phụ thuộc đường dẫn bên trong.

## Bản đồ feature

| Feature | Phạm vi |
| --- | --- |
| `auth` | Đăng nhập, đăng ký, khôi phục mật khẩu, session client |
| `account` | Cài đặt thông tin và ảnh tài khoản |
| `profile` | Hồ sơ nghề nghiệp, học vấn, kinh nghiệm, kỹ năng |
| `cv` | CV upload và thư viện/editor template |
| `cv-analysis` | Theo dõi tiến trình tác vụ phân tích AI |
| `jobs` | Tìm/lưu việc, tạo/sửa/quản lý tin của recruiter |
| `companies` | Danh sách và trang công ty công khai |
| `company` | Công ty của recruiter đang đăng nhập: onboarding, chỉnh sửa, upload |
| `applications` | Nộp/theo dõi hồ sơ, danh sách/chi tiết ứng viên, pipeline |
| `matching` | Đối sánh, kết quả và gợi ý AI |
| `interviews` | Lịch, chi tiết và kết quả phỏng vấn |
| `notifications` | Thông báo và trạng thái đã đọc |
| `inbox` | Hộp thư hiện có; kiểm tra giới hạn tích hợp trước khi demo |
| `recruiter` | Khung trang, menu, tìm kiếm header, theme/layout recruiter |
| `recruiter-stats` | Dashboard, bộ lọc và biểu đồ |
| `recruiter-services` | Dịch vụ, gói, đăng ký, thanh toán và lịch sử |
| `recruiter-help` | Trợ giúp nhà tuyển dụng |
| `reports` | Báo cáo vi phạm |
| `admin` | Các màn quản trị |

`company` và `companies` phục vụ hai phạm vi quyền khác nhau, không phải hai bản sao của cùng page.

## Các luồng nên mở khi review

### Xác thực

```text
auth/components/login-form.tsx → auth/services/auth.ts
  → /api/bff/auth/login → server/bff/auth/handler.ts → auth/backend.ts
  → auth service qua gateway → cookie HttpOnly
```

Sau đó mở `lib/auth/require-role.ts` và layout riêng từng role. Auth dùng backend thật kể cả khi nghiệp vụ chạy mock. UI không giữ backend token hoặc tự quyết định quyền từ role gửi lên. Xem [auth-flow.md](auth-flow.md).

### Quản lý tin

```text
app/(recruiter)/recruiter/jobs/page.tsx
  → jobs/components/recruiter/recruiter-jobs.tsx
  → jobs/hooks/use-create-job.ts + use-recruiter-job-counts.ts
  → jobs/services/recruiter-jobs.ts
  → /recruiter/jobs và /recruiter/jobs/counts
  → server/bff/recruiter/job-posting-service.ts hoặc adapter mock
```

Chi tiết tin: `job-detail-loader.tsx → recruiter-job-detail.tsx` trong cùng `jobs/components/recruiter/`. Form tạo/sửa: `job-posting-form.tsx`. `use-create-job.ts` hiện chứa cả query và mutation tin, không chỉ thao tác tạo. Khi giải thích schema form, đọc file component đang import; helper `schemas/create-job.ts` còn dùng cho dữ liệu test của luồng cũ.

### Ứng viên, CV và pipeline

```text
app/(recruiter)/recruiter/candidates/[applicationId]/page.tsx
  → applications/components/recruiter/job-applicant-detail.tsx
  → applications/hooks/use-recruiter-applications.ts
  → applications/services/recruiter-applications.ts
  → /recruiter/job-applications/{id}, /cv, /resume
  → server/bff/recruiter/job-application-detail-service.ts
```

Chuyển trạng thái: `use-job-pipeline.ts → job-applicant-status-service.ts`, kiểm tra bước chuyển và `version`. Quy tắc hiện hành: `lib/api/job-applicant-transitions.ts`. Bảng hiện hành: `job-pipeline-view.ts`, `recruiter-pipeline.tsx`.

Route còn nhánh tương thích hồ sơ cũ và vẫn có nơi dùng. Vì vậy giữ `candidate-detail.tsx`, service/schema liên quan; không trộn enum của API cũ với API `job-applications`.

Preview PDF: `job-applicant-cv-dialog.tsx` và `components/shared/cv-file-preview.tsx`. Ảnh ứng viên lấy URL API, thiếu/tải lỗi thì fallback chữ viết tắt. Kết quả thao tác dùng toast chung góc phải dưới.

### Dashboard

```text
app/(recruiter)/recruiter/dashboard/page.tsx
  → recruiter-stats/components/statistics-dashboard.tsx
  → recruiter-stats/hooks/use-recruiter-stats.ts
  → query-keys.ts + services/index.ts
  → /recruiter/stats/overview, /funnel, /timeseries
```

Query key có user ID và bộ lọc. Trong mock mode, `server/bff/recruiter/stats-handler.ts` đọc workspace và gọi `statistics.ts` để tổng hợp số liệu.

**Thống kê recruiter chưa có adapter backend thật được nghiệm thu.** Mock không phản ánh đầy đủ hồ sơ trong application-service thật. Request BFF trả 200 không chứng minh biểu đồ đã tích hợp backend thật.

### Chỉnh sửa công ty

```text
company/components/recruiter-company.tsx
  → company/hooks/use-company.ts → company/services/company.ts
  → /api/bff/recruiter/company
  → server/bff/recruiter/company-service.ts hoặc account-company-handler.ts
```

Xem [company-service-integration.md](company-service-integration.md), [company-images-onboarding.md](company-images-onboarding.md) trước khi demo upload thật.

## Mock/real và các giới hạn cần nói rõ

- Chế độ được chọn ở `lib/env.ts`, `server/bff/handler.ts`; không đặt `if (mock)` trong UI.
- `JOB_DATA_MODE`, `COMPANY_DATA_MODE`, `PROFILE_DATA_MODE`, `APPLICATION_DATA_MODE`, `SUBSCRIPTION_DATA_MODE` điều khiển từng nhóm; không đặt thì dùng `DATA_MODE`.
- Auth và thông báo vẫn đi gateway. AI, quản trị và thanh toán có phạm vi tích hợp riêng; đối chiếu `project-status.md` và handler, không suy ra mọi màn đã real từ một biến cấu hình.
- Mock lưu trạng thái trong bộ nhớ, restart có thể reset; không mô tả là dữ liệu đã lưu vĩnh viễn.
- CV upload tách biệt CV từ template; editor/template còn giới hạn backend riêng.
- AI hỗ trợ đánh giá, không tự loại ứng viên. Điểm và nhận xét phải xuất phát từ kết quả API.
- BFF ánh xạ DTO backend sang frontend contract. TypeScript không thay thế kiểm tra payload ở ranh giới API.

## Nội dung dọn source ngày 01/12/2026

Đã rà đồ thị import của 739 file TS/JS/CSS trong `src` cùng entry Next.js, config và test; sau dọn còn 719 file:

- Xóa 22 file nguồn không còn phục vụ luồng chạy: component ứng tuyển/pipeline cũ, preview CV cũ, welcome cũ, location picker cũ, helper và type scaffold không dùng.
- Bỏ test chỉ kiểm tra pipeline 5 bước đã xóa và helper lịch không còn UI gọi. Test API ứng tuyển, pipeline hiện hành và chuyển trạng thái vẫn giữ.
- Gom 6 file màn quản lý/chi tiết tin cùng style/icon về `jobs/components/recruiter/`; bỏ dashboard wrapper chỉ bọc component khác.
- Chuyển thuật toán thống kê mock về BFF; tách query khỏi UI, tổ chức `hooks/`, `services/`, `schemas/` và query key theo user/bộ lọc.
- Thu gọn public index, dọn import thừa; bật `noUnusedLocals`, `noUnusedParameters`.
- Sửa header recruiter bị tràn ngang trên mobile do logo giữ margin của desktop.
- Gỡ `@dnd-kit/sortable`, `@tanstack/react-table`, `react-dropzone`, `react-pdf`. Kéo thả dùng `@dnd-kit/core`; PDF dùng iframe; upload dùng component hiện có.
- Gỡ 4 dev dependency chưa được cấu hình hoặc sử dụng: `@vitejs/plugin-react`, `eslint-plugin-boundaries`, `husky`, `lint-staged`. Ranh giới kiến trúc vẫn được kiểm tra bằng rule dự án trong `scripts/eslint-architecture.mjs`.

```powershell
npm.cmd run audit:source
npm.cmd run typecheck -- --incremental false
npm.cmd run lint
npm.cmd run test -- --configLoader runner
```

`audit:source` báo cáo, không tự xóa. `unreachable` là file không đi tới được qua import đã xét; `testOnly` có thể là helper/fixture cần cho test. Barrel export vẫn được tính là tham chiếu, nên kết quả rỗng không chứng minh mọi export, CSS selector hoặc ảnh public đều được dùng. Giữ ảnh public, route tương thích và fixture còn được tham chiếu. Dọn source không thay thế nghiệm thu backend hoặc kiểm toán bảo mật.

## Kiểm tra sau đợt dọn source

- Typecheck và ESLint đạt, không còn warning lint.
- Toàn bộ 93 file unit test: 540 test đạt.
- Production build đạt.
- Ba E2E Chromium đạt: dashboard và điều hướng quản lý tin, chi tiết ứng viên/CV, chia sẻ tin công khai và toast. Có kiểm tra desktop/mobile.
- Kiểm kê cuối: không còn file không tới được qua đồ thị import đã xét; không còn runtime dependency thiếu static import. Fixture/helper chỉ dùng trong test được liệt kê riêng để review.

E2E trên dùng dữ liệu mock và auth upstream dành riêng cho test; không phải kết quả nghiệm thu backend thật. Test layout dashboard có response fixture riêng để không phụ thuộc dữ liệu bị test khác thay đổi.
