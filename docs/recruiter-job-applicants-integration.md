# Danh sách ứng viên theo tin tuyển dụng

## Giao diện bảng theo ảnh tham chiếu (2026-12-06)

- Cập nhật theo xác nhận của người dùng: mọi cột cao cố định 430px bằng nhau; nhiều thẻ cuộn dọc trong danh sách riêng, đầu cột đứng yên. Ô trống giãn trong chiều cao còn lại. Đầu cột 46px, padding danh sách 10px, cột desktop tối thiểu 300px. Tăng độ ưu tiên phạm vi trang để bỏ giới hạn 1600px do CSS shell ghi đè, chỉ áp dụng cho bảng này.
- Breadcrumb và tiêu đề nằm ngoài khung lọc trắng; bỏ dải thẻ thống kê. Tổng số hồ sơ ở cạnh nút Làm mới, số từng trạng thái nằm trên đầu cột và đổi ngay khi kéo thả.
- Cột dùng nền xanh xám nhạt, viền màu mảnh phía trên và chấm trạng thái; ô trống có viền nét đứt cùng hướng dẫn kéo vào cột. Giữ đủ tám trạng thái, thứ tự và các chuyển tiếp theo contract hiện có.
- Thẻ trắng hiển thị ảnh/tên/email, vị trí, ngày nộp, nút CV và select trạng thái hiện tại; các trạng thái kết thúc có select khóa. Dấu ba chấm là tay nắm kéo với tên truy cập rõ ràng, select vẫn là cách chuyển bằng bàn phím.
- API `JobApplicant` chưa có điểm đối sánh nên không tạo badge phần trăm như dữ liệu minh họa trong ảnh. Ô tìm kiếm tiếp tục chỉ lọc tên/email. Không đổi API, dữ liệu backend hoặc cơ chế optimistic update.

## Di chuyển card trước phản hồi backend (2026-12-06)

- `JobPipelineBoard` hiển thị một trạng thái tạm ngay trong sự kiện thả thẻ/chọn trạng thái. Card và thống kê cùng dùng dữ liệu này; version gửi PATCH vẫn là version đã đọc từ backend. Trong lúc chờ, khóa chuyển tiếp để tránh gửi nhiều thay đổi bằng một version.
- Trạng thái tạm không ghi đè cache đã xác nhận và không bị GET nền kéo về cột cũ. Sau khi mutation/refetch hoàn tất, bỏ trạng thái tạm: thành công dùng cache từ phản hồi PATCH; lỗi dùng lại trạng thái đã biết/kết quả đọc mới nhất và báo lỗi. Không retry ghi.
- “Đang lưu…” thay số lượng ở hàng điều khiển trong lúc chờ, không chèn thêm hàng gây dịch chuyển bảng. E2E chặn phản hồi PATCH bằng promise, xác nhận card/count đổi trước phản hồi, vị trí bảng ổn định và rollback 409/503; 908 unit test và build production pass. Test dùng server mock riêng ở 3100; agent không mở thêm server 5173 và giữ nguyên tiến trình ngoài lượt kiểm thử đang dùng cổng này.

## Sửa card Kanban giữ cột cũ sau cập nhật (2026-12-06)

- Nguyên nhân runtime đã xác minh: task `0` của connector `application-postgres-cdc` ở trạng thái `FAILED`, trace `UnknownHostException` tới Neon. PATCH lưu vào PostgreSQL thành công, còn GET danh sách đọc Elasticsearch chưa nhận cập nhật. DNS đã hoạt động lại; khởi động lại riêng task qua `POST http://localhost:18083/connectors/application-postgres-cdc/tasks/0/restart` trả 204, task chuyển `RUNNING` và Elasticsearch đã nhận trạng thái `reviewing`, version 1. Không sửa trực tiếp trạng thái hồ sơ.
- `useJobPipelineMove` cập nhật cache Kanban và chi tiết từ kết quả PATCH trước khi invalidate danh sách. Card và bộ đếm dùng cùng dữ liệu nên cập nhật đồng thời. Query key nằm trong factory và tách theo tài khoản/tin.
- Khi GET danh sách trả cùng hồ sơ ở version thấp hơn, giữ bản đã được backend xác nhận; nhận bản bằng hoặc cao hơn khi projection bắt kịp hoặc người khác thay đổi. Không khôi phục hồ sơ đã vắng khỏi danh sách và không tạo điểm/trạng thái mẫu.
- Lỗi/xung đột tiếp tục tải lại bảng, không retry PATCH. Unit bao phủ version cũ/mới và dữ liệu bị loại khỏi danh sách; E2E mô phỏng projection trễ cho kéo thả, select, làm mới, reload, xung đột và mobile. Kiểm thử UI dùng auth stub và dữ liệu kiểm soát, không đổi hồ sơ thật.
- Xác minh: `typecheck`, `lint`, 111 file / 908 unit test, E2E Chromium pipeline và build production pass. Lượt E2E dùng server mock tách biệt tại 3100; server `npm start` tại 5173 đã được build/restart bằng bản mới (`/jobs` HTTP 200, pipeline chưa đăng nhập trả 307). Việc khôi phục CDC đã áp dụng cho backend đang chạy và task vẫn RUNNING sau các kiểm tra.
- Bản build trước được sao lưu trong `node_modules/.cache/kanban-runtime-backup-20261206-1753`, ngoài phạm vi quét của TypeScript và ESLint. Lượt build đầu bị TypeScript quét nhầm type từ backup; đã chuyển backup ra khỏi phạm vi glob, chạy lại typecheck/build pass. Log lượt nghiệm thu Kanban: `tmp/kanban-runtime.stdout.log`, `tmp/kanban-runtime.stderr.log`.

API thật: GET `http://localhost:3005/api/v1/recruiter/jobs/{id}/applications`.
Snapshot Swagger: `contracts/upstream/recruiter-job-applicants.openapi.json`.

## Thứ tự đọc code

1. `features/applications/components/recruiter/recruiter-candidates.tsx`: chọn tin, trạng thái, trang qua URL; loading/empty/error/retry, dạng thẻ và nút mở bảng theo dõi (bắt buộc chọn tin).
2. `hooks/use-recruiter-applications.ts` → `services/recruiter-applications.ts`: hook `useJobApplicants` gọi service `listJobApplicants`, query cache theo tài khoản/tin/bộ lọc.
3. `server/bff/recruiter/job-applicants-service.ts`: xác thực recruiter, kiểm tra query, gọi application-service bằng bearer token, chuyển snapshot sang dữ liệu hiển thị.
4. `lib/api/job-applicant-schemas.ts`: validation query và phản hồi backend.

API chỉ nhận một `status`, `page`, `size`. FE dùng trang từ 1, BFF đổi sang trang từ 0.
Không gọi N+1 lấy hồ sơ cá nhân/công ty; dùng applicantSnapshot/jobSnapshot trả trong danh sách.
Chỉ trả các trường cần hiển thị, không chuyển toàn bộ snapshot và thông tin lưu trữ xuống trình duyệt.
Backend là nơi kiểm tra tin thuộc công ty recruiter; BFF giữ nguyên 403/404 và không chuyển sang dữ liệu mock khi lỗi.

Trang ứng viên yêu cầu chọn một tin; nút “Xem ứng viên” trên chi tiết tin mở `/recruiter/candidates?jobId=...`.
Không hiển thị bộ lọc tìm kiếm/kỹ năng/kinh nghiệm/sắp xếp vì API này chưa hỗ trợ.
Danh mục tin phân trang 100 tin/trang; danh sách ứng viên phân trang 9 hồ sơ/trang.
Danh sách này chỉ xem hồ sơ: tên, chức danh, vị trí, trạng thái, ngày nộp, tên CV và thư giới thiệu.
Card mở trang chi tiết `/recruiter/candidates/{id}?from=job`; nút “Xem CV” riêng mở popup và không chuyển trang.
Hai luồng mới dùng GET `/applications/{id}` và `/applications/{id}/resume` của application-service qua BFF
`/recruiter/job-applications/{id}` và `/resume`. Trang chi tiết hiển thị snapshot, thư giới thiệu và kết quả AI đã lưu từ Matching Service; không gọi tác vụ chấm điểm thủ công cũ.
Email và loại hình công việc lấy từ snapshot khi backend cung cấp; không tự tạo ảnh đại diện hoặc dữ liệu liên hệ.

API resume trả URL tải xuống có thời hạn. PDF được đọc qua BFF `/recruiter/job-applications/{id}/cv` để trả nội dung inline,
sau đó UI tạo Blob URL cho iframe và thu hồi khi đóng popup. BFF chỉ đọc HTTPS từ Cloudinary, không đi theo redirect,
không gửi bearer token sang kho file; kiểm tra giới hạn 5MB và chữ ký PDF. DOCX dùng URL tải/mở bằng ứng dụng đọc tài liệu.
Mọi endpoint chi tiết/CV kiểm tra role recruiter; backend kiểm tra hồ sơ thuộc công ty. Các URL CV và bytes không được cache công khai.

## Bảng theo dõi theo tin tuyển dụng

Route `/recruiter/candidates/pipeline?jobId=...` có select đổi tin. Truy cập chưa chọn tin chỉ hiển thị hướng dẫn, không tải hồ sơ.
Luồng đọc: `recruiter-pipeline.tsx` → `use-job-pipeline.ts` → `listJobPipeline` → API danh sách theo tin.
Service tải đủ các trang, mỗi trang 100 hồ sơ, rồi UI chia vào 8 cột trạng thái. Cache theo tài khoản/tin; đổi tin không giữ card của tin cũ.

Luồng cập nhật: kéo tay cầm trên thẻ hoặc dùng select chuyển trạng thái → `useJobPipelineMove` → `updateJobApplicantStatus`
→ BFF PATCH `/recruiter/job-applications/{id}/status` → backend PATCH `/api/v1/applications/{id}/status`.
Payload `{status, version, note?}` đúng Swagger. BFF kiểm tra session recruiter, CSRF và origin; backend kiểm tra quyền công ty và phiên bản.
Không tự retry PATCH. Card chỉ đổi cột sau khi backend xác nhận; tải lại bảng cả khi lỗi để đồng bộ kết quả chưa rõ do timeout.
UI chỉ cho bước tiếp theo hoặc từ chối: submitted → reviewing → shortlisted → interview_scheduled → offered → hired.
Hired/rejected/withdrawn là trạng thái kết thúc, không kéo tiếp. Luồng rút hồ sơ thuộc ứng viên.
Thông tin card lấy từ snapshot và CV đã nộp. Nhãn % phù hợp lấy theo `applicationId` từ `POST /matching/applications/results:batch`; khi chưa chấm hiện “Chưa có điểm”. Link tên mở chi tiết thật, nút CV dùng popup hiện có. Bảng xếp hạng lấy `GET /matching/jobs/{jobId}/rankings` và ghép tên từ danh sách application.

Trang xếp hạng giữ bố cục cũ: thông tin tin tuyển dụng, thống kê hồ sơ, danh sách thứ hạng,
vòng điểm và các tab hồ sơ. Điểm Semantic/Skill, kỹ năng và nhận xét lấy từ `details` của
`GET /matching/applications/{applicationId}`. Sáu tiêu chí trong `field_scores` dùng chung
`MatchingCriteria` với preview ứng viên, gồm điểm theo trọng số, lý do, dẫn chứng CV và
yêu cầu JD. Thiếu tiêu chí thì hiện chưa có nhận xét. Hồ sơ/kinh nghiệm lấy từ snapshot;
lịch sử chỉ hiển thị mốc nộp đơn có trong dữ liệu. Nút cập nhật tải lại các query kết quả AI.

Trang xếp hạng hiện đặt thông tin job và kết quả cùng cột; danh sách thứ hạng ở cột trái
có chiều cao theo viewport, cuộn riêng trên desktop. Link xem hồ sơ dùng `?from=job`
để mở đúng `JobApplicantDetail`. Các nút trạng thái dùng lại mutation của pipeline,
gửi `version` và chỉ cho phép bước chuyển trong `JOB_APPLICANT_TRANSITIONS`; tuyển/từ
chối cần xác nhận. Hồ sơ và kinh nghiệm trình bày theo section/timeline của hồ sơ cá nhân.
Logo công ty lấy từ job. Application Service hiện chưa đưa `avatarUrl` vào snapshot
ứng viên; avatar dùng component chung của trang cá nhân với fallback tên viết tắt.

Kiểm thử bổ sung: `job-applicant-status-service.test.ts` kiểm tra payload/version, CSRF/quyền và lỗi/xung đột không retry;
`recruiter-pipeline.spec.ts` kiểm tra phân trang, kéo thả, version mới, xung đột, đổi tin, empty/error/retry và mobile bằng API kiểm soát trong test.
Chưa nghiệm thu thao tác cập nhật bằng tài khoản recruiter thật trên backend đang chạy.

## Chế độ dữ liệu

`APPLICATION_DATA_MODE=real`, `APPLICATION_API_URL=http://localhost:3005/api/v1` đã có trong `.env.local`.
`JOB_DATA_MODE=real` cung cấp danh mục tin của recruiter; UI/service không phân nhánh mock/real.
Mock cùng endpoint kiểm tra chủ công ty của tin, lọc trạng thái và phân trang từ fixture hiện có.

## Kiểm thử trọng tâm

- 3 unit test trong `tests/unit/job-applicants-service.test.ts`: tham số/token/phân trang, role, lỗi và dữ liệu trả sai tin.
- 4 unit test trong `tests/unit/job-application-detail-service.test.ts`: chi tiết, URL hết hạn/không hợp lệ, quyền truy cập và PDF inline không lộ token.
- Một E2E UI trong `tests/e2e/recruiter-candidates.spec.ts`: chọn tin, lọc, đổi trang, retry và empty/mobile.
- Test đọc backend thật bật bằng `RECRUITER_APPLICANTS_REAL_E2E=1` và `APPLICATION_DATA_MODE`, `JOB_DATA_MODE`, `COMPANY_DATA_MODE` bằng `real`; tài khoản lấy từ `RECRUITER_TEST_EMAIL`/`RECRUITER_TEST_PASSWORD`, mặc định tài khoản kiểm thử đã dùng trong repo.

Kết quả cập nhật card/chi tiết/CV: 7 unit test và 1 E2E UI pass; E2E kiểm tra nút CV không chuyển trang,
PDF được hiển thị bằng Blob URL và card mở đúng hồ sơ. Lượt đọc thật đã thử nhưng bị bỏ qua vì chưa có tài khoản/tin kiểm thử phù hợp;
chưa xác nhận nghiệm thu dữ liệu backend thật. Không chạy lại toàn bộ test suite trong thay đổi này.
