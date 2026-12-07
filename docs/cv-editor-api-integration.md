# Nối API CV Editor — hướng review

Ngày nghiệm thu: 07/12/2026. Frontend gọi BFF; BFF gọi gateway `http://localhost:3000/api/v1`, gateway chuyển đến profile-service. Editor, renderer, các panel, thumbnail, undo/redo và thao tác lưu vẫn dùng luồng hiện có.

## Thứ tự review frontend

1. `src/server/bff/candidate/cv-editor.ts`: giữ kiểm tra session candidate, CSRF và mock; nhánh real chuyển sang adapter mới.
2. `src/server/bff/candidate/cv-editor-service.ts`: chuyển request/response theo contract hiện có. Giữ nguyên cây content, bỏ envelope `{success,data}`, ánh xạ URL ảnh về BFF và giữ code/details xung đột version. Chỉ retry GET; POST/PUT/DELETE không retry. Không chuyển về dữ liệu mock khi backend lỗi.
3. `tests/unit/cv-editor-service.test.ts`: kiểm tra payload giữ nguyên, phân trang, replay, version conflict, CSRF, lỗi backend, URL ảnh và snapshot PDF.
4. `tests/unit/cv-template-seed-parity.test.ts`: so sánh cả sáu seed bàn giao với template FE hiện tại, bỏ qua UUID node; metadata, content, layout và design phải bằng nhau.
5. `tests/e2e/cv-editor-real.spec.ts`: nghiệm thu backend/MongoDB thật bằng tài khoản test riêng; CV tạo trong test được xóa sau khi kiểm tra. Chỉ chạy khi `CV_EDITOR_REAL_SMOKE=1`.

Không đổi API contract hoặc generated types: các endpoint và DTO đã có trong `contracts/openapi.yaml` và `contracts/cv-editor.json`. Service/hook/component editor không cần viết lại.

## Thay đổi backend

Repo: `D:/PBL4/talentai-backend/BE_TALENT_AI`, trong `services/profile-service`:

| File | Thay đổi |
| --- | --- |
| `adapter/out/seed/CvTemplateMongoAdapter.java` | Adapter `@Primary` đọc catalog/content từ collection `cv_templates`. Startup upsert sáu mẫu bằng `$setOnInsert`, không ghi đè mẫu đã có. |
| `src/main/resources/cv-editor-template-seeds.json` | Lấy đúng seed FE đang dùng từ `docs/cv-editor-template-seeds.json`: catalog dùng mảng items, nhãn chuyển từ kind→locale sang locale→kind. Không đổi JSON content. |
| `domain/service/CvContentValidator.java` | Nhận `cvColumn.attrs.key` và heading `cvField` có key `heading`; vẫn nhận dạng backend cũ. |
| `domain/service/CvTemplateCloneSupport.java` | Khi tạo từ mẫu, đổi nhãn auto bên trong paragraph; giữ nhãn custom, body text và thiết kế. |
| Các test seed/clone, `CvTemplateMongoAdapterTest.java` | Kiểm tra seed mới, ngôn ngữ, UUID mới và việc chỉ insert mẫu còn thiếu. |

MongoDB đã xác nhận database `searchjob_profiles`, collection `cv_templates` có đúng `modern-1`…`modern-6`. Mỗi record có `_id`, `schemaVersion`, `template`, `content`, `sectionLabels`. CV của ứng viên vẫn nằm ở `cv_documents`; ảnh ở `cv_assets` và storage. Không sửa collection CV file `resumes`.

Gateway source đã có hai prefix `/api/v1/cv-templates`, `/api/v1/cv-documents`; chỉ cần nạp runtime mới. Hai image local `be_talent_ai-profile-service:cv-editor`, `be_talent_ai-api-gateway:cv-editor` được đóng từ JAR đã test và route config hiện tại. File compose gốc có thay đổi từ trước lượt này và được giữ nguyên. Override runtime tại `tmp/cv-api-backend/runtime.override.yml` của frontend; tag `cloud` hiện trỏ đến bản đã nghiệm thu để cấu hình local cũ cũng dùng được. Image cũ giữ ở tag `cv-editor-before-20261207` cho cả hai service.

## Ảnh và PDF

Upload avatar đi qua BFF dưới dạng multipart, giữ tỷ lệ ảnh để editor crop. URL storage do backend trả không được trình duyệt hoặc PDF renderer truy cập trực tiếp. BFF dựng URL media cùng origin và chuyển bearer token khi lấy bytes.

PDF tiếp tục do renderer hiện tại của FE tạo. BFF đọc document đã lưu, kiểm tra expectedVersion, nạp ảnh qua API riêng tư rồi chuyển thành data URI trước khi render. Không cần thêm endpoint PDF ở Java và không đổi giao diện xuất PDF.

## Chạy và kiểm tra

Môi trường local bật riêng `CV_EDITOR_DATA_MODE=real` trong `.env.local`; `BACKEND_API_URL` vẫn là gateway. `.env.example` giữ mặc định mock cho dev/test. Production luôn dùng adapter backend thật để tránh dữ liệu CV/ảnh chỉ nằm trong RAM của một instance; nếu thiếu `BACKEND_API_URL`, BFF trả 503 thay vì giả lập dữ liệu. Playwright mặc định ép CV về mock, chỉ bật real tường minh khi nghiệm thu.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test -- --configLoader runner --maxWorkers=2
npm.cmd run build

# Bộ E2E cũ: CV_EDITOR_DATA_MODE=mock, auth stub của bộ test.
# Live: gateway/profile/MongoDB thật, không bật auth stub.
$env:CV_EDITOR_DATA_MODE="real"
$env:CV_EDITOR_REAL_SMOKE="1"
npm.cmd run test:e2e -- tests/e2e/cv-editor-real.spec.ts
```

Đã đạt: 66 test CV backend; 917 unit test FE và 7 test đối chiếu seed chạy bổ sung; toàn bộ 19 E2E editor/template cũ. E2E thật tạo đủ sáu mẫu, replay, lưu/mở lại, xung đột version, avatar, nhân bản có ảnh, PDF, editor desktop/mobile và chặn anonymous. Typecheck/lint và build production đã pass.

Đã chạy lại live E2E trực tiếp trên frontend 5173 sau khi bật real. Ảnh nghiệm thu local ở `tmp/cv-api-live-test-results/`, tách khỏi ảnh bộ E2E mock.

CV từng tạo trong mock không được tự động nhập vào database thật; bản nháp trình duyệt không bị xóa bởi tích hợp này. Không ghi đè CV hoặc template sẵn có khi chuyển mode.
