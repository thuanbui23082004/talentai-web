# Trạng thái triển khai

## Widget Người dùng đang hoạt động (CCU) trên Admin Dashboard (2026-12-18)

- Bổ sung contract `GET /admin/active-users` (`ActiveUsersData`, `ActiveWindowCount`) trong [contracts/openapi.yaml](../contracts/openapi.yaml), ví dụ [contracts/examples/admin-active-users.json](../contracts/examples/admin-active-users.json) và sinh lại `src/lib/api/generated/schema.d.ts`.
- Thêm `export const dynamic = "force-dynamic"` tại [src/app/api/bff/[...path]/route.ts](../src/app/api/bff/[...path]/route.ts) và adapter BFF real [src/server/bff/admin/active-users-service.ts](../src/server/bff/admin/active-users-service.ts) forward `Authorization: Bearer <token>` tới `GET /api/v1/admin/active-users` với `cache: 'no-store'`, `Cache-Control: private, no-store`, bảo toàn header `Retry-After` khi gặp `429` và trả `503` an toàn khi Redis gián đoạn; bổ sung mock tương ứng trong `admin-monitoring-handler.ts`.
- Xây dựng [ActiveUsersWidget](../src/features/admin/components/system/active-users-widget.tsx) trên `/admin/dashboard`: 4 KPI (`Đang hoạt động` kèm chấm xanh, `Đã đăng nhập`, `Khách`, `Request đang xử lý`), chuyển cửa sổ `1 phút | 5 phút | 15 phút`, tooltip giải thích, giờ cập nhật VN (`HH:mm:ss`), polling 20 giây (`refetchIntervalInBackground: false`), tạm dừng theo `Retry-After` khi gặp `429`, giữ số liệu cũ + cảnh báo nhẹ khi gặp `503`, badge khi `enabled=false` và nút làm mới thủ công khóa 3 giây chống spam.

## Đồng bộ Giám sát hệ thống Admin theo API Gateway mới (2026-12-17)

- Cập nhật contract [contracts/openapi.yaml](../contracts/openapi.yaml), ví dụ (`admin-system-logs.json`, `admin-anomalies.json`, `admin-anomalies-summary.json`) và sinh lại types (`gen:api`) khớp hoàn toàn 3 endpoint mới của API Gateway (`GET /api/v1/admin/system-logs`, `GET /api/v1/admin/anomalies`, `GET /api/v1/admin/anomalies/summary`), đồng thời loại bỏ luồng `PATCH /admin/anomalies/{id}` đã cũ.
- Thêm adapter real [src/server/bff/admin/monitoring-service.ts](../src/server/bff/admin/monitoring-service.ts) nối vào [src/server/bff/handler.ts](../src/server/bff/handler.ts) (xác thực `ADMIN` qua `moderationContext`, chuyển phân trang `1`-based sang `0`-based `page/size`, unwrap `ServiceEnvelope`, chuẩn hóa trường `null`, map lỗi `400 -> 422`, `404/503 -> 503` không lộ thông điệp thô) và đồng bộ mock adapter [src/server/bff/admin/admin-monitoring-handler.ts](../src/server/bff/admin/admin-monitoring-handler.ts), fixture và trạng thái tích hợp trong [src/server/bff/admin/integration-service.ts](../src/server/bff/admin/integration-service.ts).
- Chuyển màn hình [src/features/admin/components/system/admin-monitoring.tsx](../src/features/admin/components/system/admin-monitoring.tsx) sang lọc & phân trang **server-side** (debounce 250ms cho ô nhập văn bản, giữ dữ liệu cũ khi đổi trang bằng `keepPreviousData`), hiển thị thống kê `summary.byLevel` (`ERROR`/`WARN`/`INFO`), `summary.bySeverity` (`HIGH`/`MEDIUM`/`LOW`), dải chip phân bố `byType` bấm lọc nhanh cho 6 luật bất thường, bảng chi tiết HTTP (`method`, `path`, `statusCode`, `durationMs`, `category`) và hộp thoại chi tiết chỉ đọc (gắn link tới `/admin/users/{actorId}` khi `actorId` là UUID).
- Kiểm thử: `contract:lint` (0 lỗi, 4 cảnh báo sẵn có), `gen:api`, `typecheck`, `lint` (0 lỗi, 4 cảnh báo sẵn có ở `.github/modernize`), toàn bộ **117 file / 981 unit test** (bao gồm `tests/unit/admin-monitoring.test.ts` phủ cả mock và real adapter, `tests/unit/admin-integration-service.test.ts`, `tests/unit/architecture.test.ts`) và production build pass; đã cập nhật E2E `tests/e2e/admin-monitoring.spec.ts`. Chi tiết tại [admin-monitoring-integration-report.md](admin-monitoring-integration-report.md).

## Ứng tuyển và tuyển dụng trên backend thật (2026-12-16)

- Ứng viên có thể rút hồ sơ từ trang chi tiết. BFF chuyển tiếp `POST /applications/{applicationId}/withdraw` kèm phiên bản khi xác nhận, sau đó làm mới trạng thái và lịch sử. Nút ứng tuyển đối chiếu lịch sử theo tài khoản khi API tin công khai không có `hasApplied`.
- Liên kết trực tiếp và liên kết từ tin dùng chung `/recruiter/job-applications/{applicationId}`. Tìm ứng viên trên thanh đầu trang dùng danh sách hồ sơ theo từng tin, tối đa ba tin đồng thời. Thời gian tìm tăng theo số tin và số trang hồ sơ vì backend chưa có API tìm chung.
- Đã kiểm tra với dữ liệu QA trên backend thật, gồm nộp CV, chặn trùng, sàng lọc, lịch phỏng vấn, nhận việc, từ chối và rút hồ sơ. Kiểm tra lại một hồ sơ có sẵn bằng `npm run test:admin-real -- tests/integration/recruitment-live.spec.ts` với `TALENTAI_FRONTEND_URL` trỏ tới frontend chạy real, `QA_RECRUITER_EMAIL`, `QA_CANDIDATE_EMAIL`, `QA_PASSWORD` chung của hai tài khoản QA, `QA_APPLICATION_ID` và `QA_APPLICATION_STATUS`. Bài kiểm tra đọc dữ liệu, không thay đổi trạng thái.

## Blog và cẩm nang nghề nghiệp (2026-12-16)

- Trang chủ lấy hai bài mới nhất. `/cam-nang-nghe-nghiep` lọc theo chuyên mục và phân trang. Trang `/cam-nang-nghe-nghiep/[slug]` tạo mục lục từ các tiêu đề trong HTML do blog-service kết xuất.
- Admin vào Nội dung → Quản lý blog tại `/admin/blog` để quản lý chuyên mục, tạo bản nháp Markdown, tải ảnh bìa, sửa bài, xem lịch sử, đăng hoặc ẩn bài. Backend cố định slug sau lần đăng đầu và kiểm tra version khi ghi.
- BFF chuyển `/blog/*` và `/admin/blog/*` tới gateway. Cấu hình `BLOG_DATA_MODE` dùng chung cho trang công khai và admin, mặc định theo `ADMIN_DATA_MODE` rồi `DATA_MODE`. Không thay bằng bài mẫu khi API thật lỗi hoặc rỗng.
- Mock lưu trong bộ nhớ của tiến trình, hỗ trợ đoạn văn, chữ đậm và tiêu đề Markdown. Ảnh mock dùng data URL. Tải ảnh thật cần Cloudinary ở backend.
- Kiểm thử trình duyệt bằng `npm run build` rồi `npm run test:e2e -- --config playwright.blog.config.ts`. Cấu hình riêng dùng blog mock và máy chủ xác thực thử nghiệm.

## Admin đối chiếu MST và xác minh doanh nghiệp (2026-12-16)

- Trang `/admin/companies` gửi từ khóa tên hoặc MST, trạng thái và trang tới BFF. BFF chuyển trang bắt đầu từ 1 sang trang bắt đầu từ 0 của Company Service, tách trạng thái đình chỉ khỏi trạng thái xác minh.
- Admin mở hồ sơ và chủ động tra cứu MST. BFF đọc `GET /admin/companies/{id}`, dùng mã của hồ sơ để gọi `GET /tax-lookup/{taxCode}`. Hỗ trợ MST 10 số và chi nhánh 13 số có hoặc không có dấu gạch nối. Tra cứu ngành nghề và hộ kinh doanh chỉ phục vụ tham khảo.
- Để duyệt, cần hồ sơ chờ xác minh, MST khớp đang hoạt động, ít nhất một giấy tờ đã duyệt và không còn tài liệu chờ xử lý. Khi xác nhận, web gửi MST đã xem. BFF kiểm tra lại hồ sơ, chứng từ và MST trước khi gọi `PATCH /admin/companies/{id}/verification`. Có thể từ chối khi không tra được MST.
- Company Service nhận trạng thái ở cấp công ty. Lý do từ chối tài liệu được lưu bằng `PATCH /admin/documents/{id}/verification`. Ghi chú cấp công ty chỉ áp dụng cho hồ sơ hỗ trợ chức năng này.
- DTO tra cứu chưa có cờ nguồn dữ liệu. BFF chặn các mẫu tên tự sinh đã biết trong `CassoTaxLookupService`. Việc này chưa chứng minh nguồn của các kết quả khác. Admin vẫn cần đối chiếu giấy tờ. Không tự động duyệt khi tra cứu thành công.
- Chạy E2E với tài khoản giả lập bằng PowerShell `$env:SUBSCRIPTION_E2E_AUTH_STUB='1'; npm.cmd run test:e2e -- tests/e2e/admin-companies.spec.ts tests/e2e/admin-tax-lookups.spec.ts`. Chưa nghiệm thu với tài khoản admin và nguồn Casso thật.

## Tin nhắn theo hồ sơ ứng tuyển (2026-12-16)

- Chat dùng chung một hội thoại cho từng cặp doanh nghiệp và ứng viên. `applicantId` của hồ sơ là `candidateId` trong chat. Mở hội thoại từ hồ sơ mới vẫn cần gửi `applicationId` để backend kiểm tra quyền và bổ sung vị trí vào `contexts`. Thẻ phỏng vấn dùng `context` của từng tin nhắn. Tin đính kèm dùng `attachedJob` riêng. Rút toàn bộ đơn đã liên kết chuyển hội thoại sang chỉ đọc.
- Ở `/recruiter/candidates`, bấm **Gửi tin nhắn hàng loạt** để lọc và chọn tối đa 50 hồ sơ trong hộp thoại. Bộ lọc độc lập với trang chính. Bấm **Soạn tin nhắn** để kiểm tra người nhận, **Quay lại** để đổi lựa chọn mà vẫn giữ bản nháp. Chế độ tất cả tin tải theo nhóm tối đa 3 tin cùng lúc. Hồ sơ bị từ chối vẫn được liên hệ, hồ sơ đã rút không chọn được. `POST /conversations/bulk-messages` xác minh và gộp theo ứng viên. Chỉ dùng biến `{{candidateName}}`, có thể đính kèm tin đang tuyển của công ty. Không đổi trạng thái hồ sơ. Khi mất kết nối, kiểm tra lại bằng đúng nội dung và `clientRequestId` cũ. Backend lưu kết quả 7 ngày. HTTP 200 có thể chứa lỗi từng người và lỗi chưa tra được ứng viên, xem `contracts/examples/chat-bulk.json`.
- Từ chi tiết ứng viên, nhà tuyển dụng chọn **Nhắn tin** để mở lại hội thoại hoặc gửi lời nhắn đầu tiên. Chat Service xác minh chủ doanh nghiệp và hồ sơ. Tối đa 3 tin trước khi ứng viên trả lời. Hội thoại đã đóng hoặc bị chặn chỉ cho xem lại. Hộp thư cũ vẫn mở được từ danh sách tin nhắn của nhà tuyển dụng.
- `/candidate/messages` và `/recruiter/messages` dùng chung giao diện. Tham số `id` mở đúng hội thoại. Có bộ lọc chưa đọc, số tin trên thanh điều hướng, phân trang, trạng thái đã xem, tải lại khi lỗi và gửi lại bằng cùng `clientMessageId`. Chỉ đánh dấu đọc khi tab hiển thị và người xem đã đến tin cuối.
- BFF dùng `APPLICATION_DATA_MODE` hoặc `DATA_MODE` nếu chưa đặt. REST theo `contracts/chat.openapi.yaml` của backend, qua gateway `BACKEND_API_URL` với các route `/conversations`, `/unread-count`, `/{id}`, `/{id}/messages` và `/{id}/read` trong nhóm hội thoại. BFF kết nối STOMP `/ws/chat`, đăng ký `/user/queue/chat`, chỉ gửi tín hiệu thay đổi về trình duyệt qua `/api/bff/conversations/stream`. Client dùng `before` để tải tin cũ và `after` để đồng bộ sau khi kết nối lại. Thông báo ngoại tuyến `chat_message` dẫn về trang tin nhắn theo vai trò.
- Chat Service tự đưa lời mời, thay đổi lịch, phản hồi và hủy lịch vào hội thoại đã tồn tại, còn hạn, chưa đóng và không bị chặn. Web đọc `interview` từ tin hệ thống, dùng `version` cao nhất của từng `interviewId` và giữ một thẻ thao tác cho mỗi lịch. Tin thiếu dữ liệu lịch vẫn hiện nội dung chữ. Web không gửi thêm tin chat khi thay đổi lịch.
- Ứng viên có thể xác nhận hoặc từ chối lời mời còn hiệu lực. Nhà tuyển dụng có thể đổi giờ, sửa địa điểm, hủy lịch và mở phần đánh giá sau khi buổi phỏng vấn đã xác nhận kết thúc. Hộp thoại kiểm tra lại hồ sơ và phiên bản lời mời trước khi thao tác. Dữ liệu mẫu ở `contracts/examples/chat-interview.json`, hội thoại `chat-3`.
- Chạy `npm run build` rồi `npm run test:e2e -- --config playwright.chat.config.ts` để kiểm tra hai vai trò trên Chromium. Bộ test dùng tài khoản và dữ liệu giả lập, có kiểm tra giao diện 360px và 375px. Kiểm thử trực tiếp với Chat Service cần hai tài khoản thử nghiệm có chung hồ sơ ứng tuyển. Chưa xác nhận luồng gửi nhận trên backend thật.

## Xem lịch phỏng vấn từ chi tiết ứng viên (2026-12-13)

- Thêm nút Xem lịch phỏng vấn ở cả chi tiết hồ sơ theo tin và màn chi tiết cũ. Một buổi mở trực tiếp, nhiều vòng mở danh sách chọn có giờ/hình thức/trạng thái/kết quả và ưu tiên buổi sắp diễn ra. Hiển thị theo lịch thực tế, không chỉ theo trạng thái hồ sơ, nên vẫn xem được sau tuyển/từ chối/rút hồ sơ.
- Dùng endpoint GET theo applicationId đã có trong contract, chia sẻ query theo user với widget đánh giá, không gọi thêm danh sách theo từng vòng. Có tải/lỗi/thử lại/rỗng, lọc đúng applicationId, cache nhận bản ghi đã ghi thành công và giữ version mới khi projection còn chậm. Không đổi API, quyền hoặc luồng ghi.
- Bỏ khối thông báo chưa có lịch tĩnh ở chi tiết theo tin để tránh mâu thuẫn với lịch thật. Kiểm tra unit: 128 file / 1.049 test pass; chín E2E liên quan xem lịch/đặt lịch/đánh giá pass. Có kiểm tra mobile 375px, một request dùng chung ở màn cũ, hồ sơ đã tuyển, không hiển thị lịch của applicationId khác và tạo thành công khi projection danh sách còn rỗng.

## Chi tiết lịch phỏng vấn theo bố cục mới và phần đầu tím (2026-12-13)

- Phần đầu chuyển sắc tím TalentAI, tên ứng viên trắng, avatar theo DTO, vị trí/vòng/trạng thái và hành động theo quyền hiện có. Thanh ba tab trắng liền khối bên dưới, gạch chân tím và điều hướng bàn phím.
- Tách component thông tin: ngày/giờ/thời lượng ưu tiên ở cột chính, hàng thông tin căn nhãn/giá trị, lời nhắn giữ xuống dòng. Cột phụ có liên hệ với sao chép email/điện thoại, liên kết hồ sơ và tiến độ vòng từ trạng thái/kết quả thật. Không thêm API, không thêm số phiếu hoặc xác nhận gửi email không có dữ liệu.
- Khung tối đa 1.200px, gap 24px, mobile lề 16px không cộng padding lặp; nút dễ chạm và tab xuống dòng khi cần. Avatar có ảnh/fallback, chữ fallback trắng đủ tương phản trên nền tím. Bộ xem trước ba tab desktop và Thông tin mobile tại `artifacts/interview-calendar/detail-preview.html`.
- Nghiệm thu: typecheck, lint, production build, 128 file / 1.049 unit test và 47 E2E phỏng vấn pass. Kiểm tra hai cột ở 1280/1920px, ba tab ở 1440px, mobile 375px không tràn ngang, sao chép link/email/điện thoại, quyền truy cập và các luồng ghi hiện có. Đã xem lại ảnh desktop/mobile cuối và nạp frontend 5173, HTTP 200; các thao tác nghiệp vụ kiểm thử dùng mock.

## Popup đặt lịch trước khi chuyển hồ sơ sang phỏng vấn (2026-12-13)

- Chặn chuyển trực tiếp sang `interview_scheduled` ở bảng kéo thả, menu trạng thái, thao tác sàng lọc và hai màn chi tiết ứng viên. Các điểm này mở chung form đặt lịch, điền/cố định đúng tin và ứng viên; hiển thị avatar, tên và email từ hồ sơ chuẩn. Không tải lại các danh sách chọn không cần thiết.
- POST tạo và gửi lời mời thực hiện chuyển bước trong giao dịch backend theo contract; frontend không PATCH trạng thái riêng. Hủy, lưu nháp hoặc lỗi giữ bước hiện tại; lỗi giữ dữ liệu nhập. Kiểm tra lại quyền/trạng thái hồ sơ, khóa gửi khi tải lỗi hoặc hồ sơ không còn đủ điều kiện.
- Cập nhật lịch sau phản hồi thành công; đọc hồ sơ ở nền để lấy đúng trạng thái/version đã lưu. Projection chậm được đọc tối đa ba lần (500/1.500ms giữa các lần), không retry GET lỗi và không giả lập version. Giữ bản mới hơn/các trạng thái kết thúc đồng thời; báo rõ nếu chưa đồng bộ.
- Có kiểm thử gửi bị giữ phản hồi, projection trả cũ một lần, menu/kéo thả, luồng chi tiết cũ, đóng/lưu nháp/lỗi và mobile. Bản xem trước tại `artifacts/interview-workspace/index.html`; kiểm thử ghi dùng mock, không gửi lời mời thật.
- Nghiệm thu: typecheck, lint, production build, 128 file / 1.049 unit test, 47 E2E phỏng vấn và 4 E2E bảng/chi tiết cũ pass. Chạy lại bốn ca popup trên build cuối đều pass; frontend 5173 đã nạp build mới, HTTP 200. Cập nhật kiểm thử cũ theo màn chi tiết trực tiếp và điểm AI từ dữ liệu, bỏ giả định danh sách cũ và điểm cố định không còn đúng.

## Card lịch Ngày, kéo đổi lịch và xử lý trạng thái hồ sơ (2026-12-13)

- Nới padding desktop 20/24/20px, mobile 14/16/16px, giữ khung cố định và cuộn nội bộ. Card Ngày theo ảnh: ô ngày/giờ, vòng, trạng thái, vị trí/hình thức, footer avatar/tên ứng viên. Lưới Ngày tăng khoảng giờ để chứa card đầy đủ; Tuần giữ thang giờ gọn.
- Dùng dnd-kit sẵn có cho Ngày/Tuần, hỗ trợ chuột/cảm ứng/bàn phím, bước 15 phút, đổi ngày và giữ đúng thời lượng. Chỉ kéo lịch tương lai chưa kết thúc/hủy/có kết quả. Thả mở xác nhận thời gian cũ/mới; PATCH chỉ version và thời gian, không auto retry. Có giữ lịch cũ, chặn quá khứ/trùng đã biết, xung đột version bắt tải/xem lại, giữ đề xuất khi lỗi. Lời mời đã gửi cần ứng viên xác nhận lại theo backend.
- Chẩn đoán thật lỗi Đang xem xét → Phù hợp: hồ sơ Frontend Junior đã `shortlisted/version=2` trong PostgreSQL nhưng projection vẫn `reviewing/version=1`; task CDC FAILED. Đã restart task và snapshot giới hạn đúng hồ sơ/lịch sử qua connector tạm, khôi phục projection version 2 và lịch sử 0/1/2, giữ cấu hình/offset luồng chính; không sửa trạng thái hồ sơ hoặc gửi lời mời thật.
- BFF giữ mã STALE_VERSION; UI có thông báo riêng và làm mới chi tiết/bảng/danh sách song song sau cập nhật/lỗi. Chi tiết giữ version đã xác nhận khi projection cũ trả về. Chi tiết triển khai: `docs/interview-calendar-rescheduling.md`; ảnh tại `artifacts/interview-workspace/index.html`.
- Nghiệm thu: typecheck, lint, production build, 127 file / 1.045 unit test và 43 E2E phỏng vấn pass. Có kiểm tra kéo bằng chuột/bàn phím, đổi ngày, thả ngoài vùng cuộn/header, hủy không ghi, giữ thời lượng, revision, version cũ, backend trùng lịch, tải lại chi tiết ứng viên và viewport 375/1280/1600px. Frontend 5173 đã nạp build mới, HTTP 200. Một lượt unit timeout khi chạy cùng browser; chạy độc lập lại đủ 1.045/1.045 pass, không đổi timeout của test.

## Sidebar và khung lịch phỏng vấn rộng, gọn (2026-12-13)

- Sidebar 288–328px, lịch tháng căn giữa tiêu đề với bộ chọn tháng/năm, ô ngày đều 40px, viền hôm nay/ngày chọn/chấm lịch và tổng số buổi của ngày được chọn. Buổi qua đêm đánh dấu đúng các ngày liên quan.
- Giảm padding trên và hai bên, bỏ padding lặp. Khung trang vừa viewport, giữ tiêu đề/điều hướng/tìm kiếm; sidebar, danh sách và lưới cuộn riêng. Chỉ ẩn footer/khóa cuộn ngoài tại trang lịch nhà tuyển dụng; chi tiết vẫn cuộn bình thường.
- Tách card danh sách có giờ/thời lượng, avatar, tên, vòng, vị trí, hình thức/nền tảng/địa điểm và trạng thái. Card Ngày có đủ thông tin, Tuần gọn hơn; bố trí hai buổi ngắn sát nhau theo chiều cao hiển thị và chừa khoảng cuộn cuối ngày, giữ nguyên giờ và thời lượng dữ liệu. Tận dụng nguồn avatar đã tải theo lô, không thêm API hoặc gọi nối tiếp từng card.
- Bản xem trước desktop danh sách/lưới ngày, sidebar và mobile tại `artifacts/interview-workspace/index.html`. Kiểm thử dùng mock, không gửi lời mời thật.
- Nghiệm thu: typecheck, lint, production build, 126 file / 1.040 unit test và 38 E2E phỏng vấn pass. Kiểm tra viewport 1280×720/1600×900/375×812 không cuộn ngoài, cuộn nội bộ giữ toolbar, mở chi tiết trả lại cuộn trang, chọn tháng/năm nhuận và bố trí ba ca lịch ngắn/cuối ngày/45 phút. Frontend 5173 đã nạp build mới, HTTP 200.

## Card quản lý tin tuyển dụng gọn và dễ quét (2026-12-13)

- Tách `RecruiterJobCard` dùng dữ liệu đã ánh xạ từ API. Card trắng, viền mảnh, bo 12px, padding 16/14px và chiều cao theo nội dung; logo 52/48px căn đầu cụm nội dung desktop, có fallback khi thiếu hoặc tải lỗi.
- Tiêu đề 16px semibold không cắt một dòng; công ty, lương, địa điểm đầy đủ và loại việc 13px; badge theo trạng thái thực tế, Đang tuyển dùng tím nhạt. Dòng cập nhật 12px ở cuối, chỉ hiện khi có thời điểm cập nhật. Toàn card có một liên kết tới chi tiết và chevron, bỏ nút giả lồng trong liên kết, chip nền và icon lặp.
- Mobile đưa tiêu đề và thông tin phụ ra toàn chiều rộng, logo/trạng thái ở trên. Giữ tìm kiếm, lọc trạng thái, phân trang, hai chế độ lưới/danh sách và API hiện có. Loại CSS card cũ khỏi file bộ lọc để tránh xung đột typography.
- Nghiệm thu: typecheck, lint, production build, 126 file / 1.039 unit test và 2 E2E card pass. Kiểm tra 375/768/1280/1440px, tiêu đề dài, địa điểm, trạng thái, chiều cao tự nhiên, logo lỗi và điều hướng bằng bàn phím. Ảnh xem trước tại `artifacts/recruiter-job-cards/index.html`; không tạo tin thật trong lượt chỉnh UI.

## Tinh giản icon và tách commit luồng phỏng vấn (2026-12-13)

- Bỏ icon lặp trong badge trạng thái, tiêu đề nhóm, các nút xác nhận/từ chối/lưu và liên kết đã có nhãn rõ. Giữ Lucide cho điều hướng, tìm kiếm, lọc, sao chép, CV và vào họp; giữ avatar/logo từ dữ liệu. Khối lời mời dùng nền trắng/viền nhẹ, giảm các mảng tím trang trí.
- Nghiệm thu: typecheck, lint, production build, 126 file / 1.039 unit test và 36 E2E phỏng vấn pass; kiểm tra thêm thao tác sidebar/header bằng bàn phím. Bản xem trước desktop/mobile đã cập nhật.
- Tách commit theo contract/BFF, giao diện/luồng sử dụng, kiểm thử và tài liệu/ảnh xem trước. Các phần CV, tin HOT, ngành nghề trang chủ và thay đổi ngoài phỏng vấn được giữ nguyên; phần diff dùng chung trong contract/generated types/BFF/tokens chỉ lấy nội dung liên quan phỏng vấn.

## Rà soát luồng phỏng vấn hai vai trò, avatar và hiệu năng API (2026-12-13)

- Mock dùng cùng bản ghi lịch giữa nhà tuyển dụng và đúng ứng viên được xác thực: nháp → gửi → phản hồi → đổi lịch/revision mới → phản hồi lại → kết quả. Lịch sử ghi actor ứng viên; hủy chặn phản hồi, ghi kết quả trước giờ kết thúc bị chặn, ghi chú nội bộ được loại khỏi DTO ứng viên. Giữ các fixture minh họa cũ và kiểm tra tài khoản bị khóa tại BFF.
- Tách dialog xác nhận gửi/hủy, giữ version đã xem và lý do khi lỗi. Form sửa lịch có tải lại/kiểm tra phiên bản mới, giữ dữ liệu nhập; lỗi tải nền không làm mất dialog. Lưu đánh giá giữ version từ lúc bắt đầu sửa. Tạo lịch thử lại cùng payload dùng cùng khóa, đổi payload dùng khóa mới. Sửa giờ kết thúc mặc định khi bắt đầu lúc 23:00 và so sánh/sắp xếp các timestamp có UTC offset bằng thời điểm thực tế.
- Avatar ứng viên/logo doanh nghiệp dùng URL từ collection hồ sơ, đồng bộ ở danh sách, chi tiết, form và widget. Có fallback khi nguồn không có ảnh; hiển thị ảnh trên mobile. Điều chỉnh card và widget để tên, giờ, trạng thái không cạnh tranh chiều ngang ở cột hẹp.
- Một query phủ lịch chính và mini calendar, các bộ lọc cục bộ không tải lại lịch. Phân trang có giới hạn ba request song song mỗi collection; hai nhóm hồ sơ đủ điều kiện tải song song. Ảnh dùng collection cache theo tài khoản, tránh request từng card. Mutation cập nhật snapshot trước, làm mới các query liên quan ở nền; thông báo phỏng vấn chỉ làm mới cache lịch của đúng user qua metadata chung, không thêm polling lịch.
- Nghiệm thu build cuối: typecheck, lint, production build, 126 file / 1.039 unit test và 36 E2E pass. Các ca mới kiểm tra hai vai trò trên một bản ghi, quyền riêng tư, khóa tài khoản, UTC offset/trùng lịch, phân trang song song, cache thông báo đúng user, số request, avatar 375px và khôi phục form khi xung đột/tải lỗi. Frontend 5173 đã nạp build mới; hai route lịch HTTP 200. Luồng ghi dùng mock, chưa nghiệm thu email/thông báo backend thật.
- Tài liệu review: `docs/interview-flow-review.md`. Xem trước: `artifacts/interview-flow/index.html`, liên kết tới các gallery lịch/chi tiết của cả hai vai trò.

## Lịch phỏng vấn dành cho ứng viên (2026-12-13)

- Thêm `/candidate/interviews` với Danh sách mặc định, Ngày/Tuần/Tháng, lịch tháng nhỏ, tìm kiếm, bộ lọc trạng thái/doanh nghiệp và trạng thái tải/rỗng/lỗi. Chi tiết có URL riêng, mở trực tiếp/tải lại được và quay lại giữ chế độ/ngày/bộ lọc. Mobile có bộ chọn ngày, bảng lọc và danh sách một cột.
- Chi tiết hiển thị vị trí/doanh nghiệp, giờ GMT+7, hình thức, địa điểm/link họp, lời nhắn và kết quả công khai khi có. Xác nhận/từ chối dùng phiên bản lời mời đã xem, Idempotency-Key và xử lý xung đột bằng bước kiểm tra lại rõ ràng. Giữ lý do đã nhập khi lỗi; không tự chuyển trạng thái hồ sơ. Lịch đã xác nhận có tham gia và tải file ICS theo điều kiện.
- Bổ sung menu Lịch phỏng vấn, lịch sắp tới trên Tổng quan, lịch liên quan trong hồ sơ ứng tuyển và điều hướng thông báo tới buổi phỏng vấn. Giữ hành vi lịch nhà tuyển dụng khi dùng chung component.
- Đồng bộ ba endpoint ứng viên với Swagger 3005, DTO công khai và generated types. BFF kiểm tra vai trò/phiên/CSRF, đi qua Gateway ở chế độ real, không fallback mock; không trả ghi chú nội bộ hoặc bản nháp. Mock riêng theo tài khoản, có phân trang, version/revision và idempotency. Chi tiết tại `docs/candidate-interviews-integration.md`.
- Nghiệm thu: typecheck, lint, production build, 124 file / 1.032 unit test và 32 E2E pass (7 ứng viên + 25 hồi quy nhà tuyển dụng); chạy lại đủ 7 E2E ứng viên trên build cuối sau chỉnh CSS. Contract lint pass với 5 cảnh báo. GET không xác thực tới Service/Gateway trả 401; các luồng nghiệp vụ có xác thực được kiểm thử bằng mock, không phản hồi vào lịch thật. Bản xem trước desktop/mobile tại `artifacts/candidate-interviews/index.html`.

## Chi tiết phỏng vấn thành trang riêng và làm mới card lịch (2026-12-13)

- Tất cả card Danh sách/Ngày/Tuần/Tháng là liên kết tới `/recruiter/interviews/[interviewId]` trong layout nhà tuyển dụng. Mở trực tiếp/tải lại được, bỏ drawer chi tiết/nút X. Liên kết Lịch phỏng vấn khôi phục chế độ, ngày, trạng thái, vị trí, khoảng ngày và từ khóa qua URL `returnTo` có giới hạn route. URL cũ `?interview=` được chuyển tiếp; vào trực tiếp có đường về lịch mặc định.
- Header ưu tiên ứng viên/avatar/trạng thái, vị trí/vòng và hành động theo nghiệp vụ hiện có. Ba tab dùng component chung và bàn phím. Thông tin hai cột desktop/một cột mobile, ngày giờ lấy từ bản ghi, có người phỏng vấn, nền tảng/link sao chép hoặc địa điểm, lời nhắn giữ xuống dòng. CV/hồ sơ dựa trên dữ liệu đọc được. Đánh giá dùng hàng radio tím nhạt, ghi chú 2000 ký tự, phản hồi lưu gần nút và giữ nội dung khi lỗi. Timeline nhóm theo ngày mới nhất trước, hiển thị tài khoản thực tế, phản hồi và ngày giờ Trước/Sau đầy đủ.
- Danh sách dùng card ngang, cột giờ 72px, avatar 32px, tên 16px, vị trí/hình thức/vòng, badge và chevron. Ngày dd/MM, số buổi ở header nhóm; không ép min-height danh sách. Sự kiện Tháng hai dòng cao 46px, màu theo trạng thái, tooltip chuột/bàn phím, ba thẻ rồi +N lịch khác. Ngày/Tuần định vị theo phút, thẻ ngắn tối thiểu 32px một dòng, chia cột theo chiều cao hiển thị, không sửa thời lượng; có vùng cuộn cuối và lớp đặt lịch nằm dưới card.
- Giữ contract, quyền truy cập và các mutation/version/idempotency hiện có. Sửa focus khi thay màn chọn trong modal: đợi frame khôi phục focus của Base UI rồi trả focus cho card/ô tìm kiếm mới.
- Nghiệm thu: typecheck, lint, production build, 123 file / 1.022 unit test và 25 E2E pass. Bao gồm URL trực tiếp/tải lại/quay lại đầy đủ bộ lọc, quyền/lỗi/thử lại, tab bàn phím, sao chép link, lưu kết quả/xung đột phiên bản, các luồng sửa/gửi/hủy và card 22:43–22:45, hai buổi ngắn sát nhau, buổi 45 phút trên Ngày/Tuần. Bốn bản xem trước dùng cùng buổi mẫu tại `artifacts/interview-calendar/detail-preview.html`; dữ liệu chỉ trong browser test, không gửi lời mời thật. Frontend 5173 nạp build mới; gói bàn giao `artifacts/interview-calendar-design.zip` đã cập nhật.

## Form đặt lịch phỏng vấn dùng bộ chọn card (2026-12-13)

- Thay dropdown Vị trí tuyển dụng/Ứng viên bằng card chọn, tóm tắt + Đổi. Màn chọn thay nội dung trong cùng dialog, có Quay lại, tìm kiếm không phân biệt dấu theo tên/email, danh sách cuộn, hàng đã chọn tím nhạt + ✓ và điều hướng bàn phím. Khi quay lại, focus trở về card sau khi form được gắn lại.
- Chỉ lấy ứng viên `shortlisted`/`interview_scheduled` theo vị trí; ảnh/email dùng dữ liệu API. Số ứng viên đủ điều kiện chỉ hiển thị khi đủ thống kê hai trạng thái. Chưa chọn vị trí thì khóa ứng viên; đổi vị trí xóa ứng viên cũ, giữ ngày giờ và lời nhắn. Trường ứng viên hiển thị rõ khi vị trí chưa có hồ sơ qua sàng lọc.
- Có loading, lỗi + Thử lại, dữ liệu rỗng và không khớp tìm kiếm. Giữ payload, luồng lưu nháp/gửi lời mời/sửa lịch hiện có. Ảnh desktop/mobile của màn chọn và tóm tắt tại `artifacts/interview-calendar/booking-*.png`; gallery và gói bàn giao được cập nhật.
- Nghiệm thu: typecheck, lint, production build, 123 file / 1.020 unit test và 20 E2E pass. Các E2E mới kiểm tra dữ liệu giữ khi quay lại, đổi vị trí, lọc ứng viên, tìm kiếm tên/email, bàn phím/focus, tải/lỗi/thử lại/rỗng và không cuộn ngang ở 375px. Frontend 5173 nạp build mới; kiểm thử dùng dữ liệu mock, không gửi lời mời thật.

## Lịch phỏng vấn ưu tiên danh sách, sidebar phẳng và form cố định hành động (2026-12-13)

- Mặc định Danh sách trên mọi kích thước; nhóm theo ngày, cả hàng bấm được, ưu tiên tên/giờ và giữ vị trí, hình thức, nhãn trạng thái. Tìm kiếm/Khoảng ngày đặt đầu nội dung; sidebar 240px chỉ có lịch tháng và hai select trong khối Bộ lọc phẳng. Select dùng component chung, popup rộng bằng trigger, gap 6px, tên dài tối đa hai dòng, trạng thái dùng chấm màu và dấu ✓ cho mục chọn.
- Mini calendar dùng header một dòng, ngày 13px, nhãn T2–CN xám, ngày chọn #F1EBFF/#5B21B6, hôm nay có viền khi khác ngày chọn, chấm lịch thống nhất. Ảnh sidebar riêng kiểm tra đúng 240px và ba trạng thái.
- Ngày trống dùng thông báo đầu lưới “Chưa có lịch phỏng vấn ngày dd/MM”, không có CTA/card nổi giữa lưới. Hành động đến lịch tiếp theo đọc lịch tương lai qua service/hook hiện có; lọc trống vẫn có Xóa bộ lọc.
- Bỏ người phỏng vấn khỏi form/xác nhận/chi tiết, giữ dữ liệu đã lưu khi PATCH. Footer form nằm ngoài vùng cuộn, cố định cả desktop/mobile. Giữ các endpoint và hợp đồng API hiện có; không gửi lời mời thật trong kiểm thử UI.
- Bản bàn giao tại `artifacts/interview-calendar/`: desktop Danh sách nhiều ngày, desktop Ngày trống, mobile Danh sách; thêm sidebar, menu bộ lọc và form có footer cố định. Dữ liệu minh họa chỉ chặn ở browser test.
- Nghiệm thu: typecheck, lint, production build, 123 file / 1.020 unit test và 16 E2E pass. Kiểm tra cả hàng mở chi tiết, định dạng dd/MM/yyyy, đến lịch kế tiếp, menu rộng bằng trigger sau hiệu ứng mở, select trên mobile, ngày hiện tại/ngày xem/chấm lịch, footer luôn trong viewport và PATCH giữ nguyên người phỏng vấn cũ. Sửa đồng bộ URL từ vị trí hiện tại để thao tác đổi chế độ/tìm kiếm nhanh không ghi đè nhau. Frontend 5173 đã nạp build cuối, HTTP 200; gói bàn giao được cập nhật tại `artifacts/interview-calendar-design.zip`.

## Lịch phỏng vấn: desktop ngày trống/có lịch và mobile danh sách (2026-12-13)

- Theo đặc tả mới, màn hình có tiêu đề + nút Đặt lịch, hàng điều hướng ngày và bốn chế độ xem. Sidebar 240px giữ lịch tháng và ba trường lọc, bỏ tóm tắt ngày/nút Hôm nay trùng. Chấm lịch tháng đọc dữ liệu riêng theo tháng đang mở, không phụ thuộc chế độ ngày.
- Lưới mặc định 08:00–18:00, 56px/giờ, mở rộng khi có buổi ngoài giờ; thẻ đúng vị trí/thời lượng, ưu tiên tên ứng viên, giờ, vị trí và nhãn trạng thái. Buổi ≤30 phút hiện tên và giờ trên một dòng. Ngày không có lịch giữ lưới và nút Đặt lịch; lọc không có kết quả dùng thông báo/nút Xóa bộ lọc riêng.
- Mobile mặc định danh sách từ ngày chọn đến sáu ngày tiếp theo, nhóm theo ngày. Bộ chọn tháng mở riêng, bộ lọc trượt từ dưới có focus trap/Escape. Giữ đặt lịch, chi tiết bên phải và toàn bộ thao tác API hiện có.
- Bản so sánh xuất tại `artifacts/interview-calendar/index.html` cùng các PNG desktop trống, desktop ba buổi minh họa, mobile danh sách; thêm ảnh bảng chi tiết/bộ lọc. Dữ liệu ba buổi chỉ được chặn trong browser test, không ghi vào backend hoặc gửi lời mời thật.
- Nghiệm thu: typecheck, lint, production build, 123 file / 1.020 unit test và 14 E2E pass. Đã xem ảnh xuất, kiểm tra tỷ lệ thẻ 60/90/30 phút, trạng thái trống do lọc, khoảng ngày đảo, sidebar/picker/sheet ở 375/768/1280/1600px và các luồng API hiện có. Sửa căn vị trí bottom sheet và chồng nút ở tablet; frontend 5173 đã nạp build cuối, HTTP 200. Gói bàn giao: `artifacts/interview-calendar-design.zip`.

## Làm mới lịch tháng và bộ lọc phỏng vấn (2026-12-13)

- Sidebar lịch rộng hơn, tách rõ tháng/năm và nút chuyển tháng, ngày chọn tím bo góc, ngày hôm nay có viền riêng. Bỏ các tuần dư không chứa ngày trong tháng; thêm nút về hôm nay và tóm tắt thứ/ngày đang chọn. Dùng component `ScheduleMiniCalendar` riêng.
- Bộ lọc lịch dùng hai nhóm thu gọn với biểu tượng, nhãn phụ, trạng thái chọn và số lượng dễ theo dõi. Mobile/tablet vẫn mở trong khu vực Bộ lọc. Không thay đổi contract hoặc nghiệp vụ API.
- Typecheck, lint, production build, 123 file / 1.020 unit test và 10 E2E pass. Kiểm tra lịch qua năm mới, về hôm nay, chọn ngày, áp dụng/xóa bộ lọc và ảnh thu gọn/mở rộng ở 375/768/1280/1600px. Đã nạp build vào frontend 5173, HTTP 200. Một lượt E2E gặp bộ chọn header trùng trong lúc chuyển trang; đã chờ header hiển thị ổn định và chạy lại đủ 10/10 thành công.

## Đồng bộ header nhà tuyển dụng với ứng viên (2026-12-12)

- Header dùng nền tím `brand-deep`, `BrandLogo light`, tìm kiếm dạng pill trong suốt, nhóm tin nhắn/thông báo bo tròn và avatar tròn. Menu tài khoản bỏ card gradient, giữ tên người dùng và nhãn gói/xác thực; dropdown/popup vẫn nền trắng. CSS mới chỉ áp dụng trong recruiter header, không đổi phân quyền hoặc API.
- Giữ tìm kiếm ứng viên/vị trí, liên kết hộp thư, thông báo và menu gói/tài khoản. Kiểm tra 375/768/1280/1600px, mở/đóng popup bằng bàn phím và tìm kiếm rồi điều hướng hộp thư; ảnh header ở `tmp/interview-redesign/results/`.
- Typecheck, lint, production build, 123 file / 1.020 unit test và 9 E2E pass. Đã xem ảnh header desktop/mobile và sửa xung đột dịch ảnh trong CSS logo cũ. Frontend 5173 đã nạp build mới; các luồng E2E dùng dữ liệu kiểm thử.

## Tinh gọn giao diện lịch theo ảnh tham chiếu mới (2026-12-12)

- Mặc định lịch ngày; dùng một khung trắng liên tục, sidebar tháng có vạch phân cách thay cho nhiều card rời. Bỏ mô tả phụ, hàng tìm kiếm riêng, khối sắp diễn ra lặp lại và footer thông tin. Trạng thái/bộ lọc khác mặc định thu gọn; tìm kiếm đặt cạnh nút đặt lịch.
- Thẻ lịch ngày dùng nền trắng, viền mảnh, icon nhỏ, tên vòng, giờ/ứng viên và avatar người phỏng vấn; nút vào họp có viền nhẹ. Chạm thẻ mở drawer hiện có; giữ lịch tuần/tháng/danh sách và các luồng API đã tích hợp. Lịch trùng giờ vẫn chia cột, nút vào họp tách khỏi nút mở chi tiết để điều hướng được bằng bàn phím.
- Nghiệm thu: typecheck, lint, production build, 123 file / 1.020 unit test và 7 E2E pass. Đã xem ảnh lịch ngày ở 375/1600px; kiểm thử cả 375/768/1280/1600px, sidebar thu gọn, mở chi tiết từ thẻ lịch, phân cột lịch tuần và các luồng đặt/sửa/gửi/hủy/ghi kết quả. Frontend 5173 đã cập nhật build mới; không gửi email thật trong lượt chỉnh UI.

## Lịch phỏng vấn nhà tuyển dụng và tích hợp API (2026-12-12)

- Thiết kế lại `/recruiter/interviews` với danh sách, lịch ngày/tuần/tháng; sidebar lịch nhỏ, bộ lọc trạng thái/vị trí/khoảng ngày, tìm trong khoảng đang xem, trạng thái tải/rỗng/lỗi và responsive. Lịch tuần chia cột buổi giao nhau; hỗ trợ buổi qua nửa đêm và hiển thị giờ Việt Nam.
- Form đặt lịch, lưu nháp, xác nhận gửi lời mời, chỉnh sửa/đổi lịch, gửi lại, hủy có lý do, ghi/chỉnh sửa kết quả nội bộ, lịch sử và preview CV. Thêm liên kết đặt lịch từ hồ sơ ứng viên đủ điều kiện. Giữ quy tắc version, invitationRevision, thời gian kết thúc và điều kiện accepted theo Swagger.
- Đồng bộ 8 thao tác quản lý lịch và danh sách phỏng vấn theo hồ sơ với Swagger application-service 3005. BFF dùng Gateway, session/role/CSRF/Origin, không retry ghi, không fallback real sang mock. Cache có phạm vi tài khoản, giữ dữ liệu ghi đã xác nhận khi CDC chậm; mock có trạng thái theo công ty và kiểm tra idempotency/phiên bản.
- Chi tiết endpoint, phạm vi tìm kiếm, cách chạy kiểm thử và giới hạn nghiệm thu thật: `docs/recruiter-interviews-integration.md`. Không gửi lời mời/email đến ứng viên thật trong lượt này.
- Nghiệm thu: typecheck, lint, production build, 123 file / 1.020 unit test và 6 E2E pass; contract lint giữ 4 cảnh báo có sẵn. Đã kiểm tra các kích thước 375/768/1280/1600px, luồng nháp → sửa → gửi → hủy, kết quả/lịch sử và xung đột phiên bản. Frontend 5173 đã chạy build mới; Gateway có route recruiter tới application-service. Nghiệp vụ có xác thực được kiểm thử bằng auth stub/mock, chưa nghiệm thu gửi email thật.

## Chuyển luồng thanh toán mặc định sang VNPay và đồng bộ returnUrl (2026-12-11)

- Chuyển phương thức mặc định trên hộp thoại đăng ký gói từ VietQR (`BANK`) sang **VNPay** (`VNPAY`, logo cục bộ `public/payment-logos/vnpay.svg`); đồng bộ nhãn `VNPAY: 'VNPay'` ở lịch sử thanh toán, bộ lọc `provider=VNPAY` cho Admin và chuẩn hóa dữ liệu `sessionStorage` cũ từ `BANK` sang `VNPAY`.
- Điều chỉnh `useCheckout` và `PaymentInstructions` dùng `shouldDisplayInlineQr` dựa vào `qrCodeUrl` thực tế thay vì chỉ tên provider: khi backend trả `paymentProvider: "VNPAY"` (hoặc alias `VIETQR`), `paymentUrl` hợp lệ và `qrCodeUrl: ""`, FE redirect thẳng sang cổng VNPay và hiển thị nút `"Tiếp tục thanh toán qua VNPay"` nếu quay lại khi đơn còn `PENDING`/`CREATED`. Vẫn giữ luồng QR nội bộ khi backend trả ảnh `qrCodeUrl` hợp lệ cho đơn cũ.
- Bổ sung contract `GET /webhooks/vnpay/return`, BFF `/api/bff/webhooks/vnpay/return` (validate phiên `recruiter`, kiểm tra chặt các tham số `vnp_*`, forward nguyên bản không kèm `Cookie`/`Authorization` tới backend) và hook `useVnpayReturnConfirmation` trên `/recruiter/billing/result` để xác thực HMAC-SHA512 trước khi dọn URL và polling trạng thái đơn.
- Kiểm thử sau chỉnh sửa cuối: `contract:lint` (4 warning sẵn có), `gen:api`, `typecheck`, `lint` (4 warning sẵn có ở `.github/modernize`), toàn bộ **117 file / 979 unit test** và **17/17 E2E Playwright** (`tests/e2e/subscription-checkout.spec.ts` trên bản build Turbopack mock + `SUBSCRIPTION_E2E_AUTH_STUB=1`) đều pass. Chi tiết tại [vnpay-payment-integration-report.md](vnpay-payment-integration-report.md).

## Chọn tin HOT trong form tạo tin (2026-12-11)

- Nghiệm thu: typecheck, lint và production build pass; 7 unit test quyền lợi HOT pass; 2 E2E bản production (375px/1280px) pass, đã xem ảnh khối HOT và popup, kiểm tra màu chữ CTA và không tràn ngang. Bộ hồi quy 998/999 pass, guard kiến trúc timeout lúc build tranh tài nguyên; chạy riêng sau build đạt 2/2. Frontend local 5173 đã khởi động lại bằng build cuối, HTTP 200; không gọi kích hoạt HOT hoặc mua gói thật trong lần này.

- Theo yêu cầu người dùng, đưa khối chọn tin HOT lên đầu form, dùng tông cam theo token HOT hiện có. Gói còn hiệu lực và có HOT_POSTS.remaining dương/UNLIMITED mới có ô chọn; hiển thị lượt thật từ GET `/subscriptions/me`. Loading/lỗi có thử lại, không diễn giải lỗi dịch vụ thành chưa mua gói.
- Chưa có gói hoặc hết lượt: thông báo và nút Mua gói tin HOT mở popup, liên kết `/recruiter/pricing` trong tab mới để giữ nội dung đang nhập. Khi quay lại, hook hiện có đọc lại gói. Popup kích hoạt cũng có hướng dẫn mua gói; giữ khả năng yêu cầu kích hoạt lại với grant còn hạn.
- Lựa chọn trong form được nhắc ở màn hình lưu thành công; không gửi trường hot tự bịa vào API tạo draft. Backend chỉ cho kích hoạt khi tin ACTIVE: người dùng đăng/đợi duyệt rồi xác nhận qua API hot hiện có. Nếu publish trả open ngay, tự mở popup xác nhận. Không hứa tự kích hoạt sau khi rời trang/chờ duyệt.


## Gắn tin hot theo gói dịch vụ (2026-12-11)
- Điều tra tin cũ mất hot: truy vấn chỉ đọc ngày 2026-12-11 xác nhận hai tin Backend/Frontend Developer có `is_hot=false` nhưng grant còn GRANTED, chưa thu hồi, cùng kỳ PRO còn hiệu lực. Timestamp cập nhật hai tin khoảng 13:50 GMT+7, trước yêu cầu gắn hot tin Kế toán lúc 16:33; chưa xác định thao tác đã xóa cờ hot. Không sửa dữ liệu backend hoặc giả lập hot trên frontend.
- Sửa popup không dùng GRANTED lịch sử để chặn kích hoạt lại khi API tin trả isHot=false; đọc lại tin sau GRANTED để cập nhật cờ thực tế. Mock và regression test kiểm tra kích hoạt lại không dùng thêm quota, gắn hot tin thứ hai giữ nguyên tin đầu, quota hết không xóa hot các tin đã cấp.

- Theo yêu cầu người dùng, thêm nút Gắn tin hot sau khi tạo tin và trong thanh quản lý tin. Popup hướng dẫn đăng/duyệt tin nháp trước khi dùng; xác nhận sử dụng lượt của gói, có loading/error/kiểm tra lại và trạng thái đang xử lý/hết lượt.
- BFF GET/POST `/recruiter/jobs/{jobId}/hot` gọi đúng endpoint backend, giữ `Idempotency-Key`, session recruiter, CSRF/Origin, kiểm tra jobId của response và không tự retry POST. HTTP 202 chỉ là tiếp nhận; polling GET tối đa 60 giây mỗi đợt rồi cho kiểm tra lại. Làm mới cache sau GRANTED; hiển thị cờ isHot do backend trả, không suy ra chỉ từ lịch sử cấp lượt.
- Đối chiếu source `HotPostController`, contract company-subscriptions backend và Swagger local 3004 có endpoint hot. Mock hỗ trợ pending/granted/rejected theo quota hiện tại, ownership và chống lặp key. Chưa nghiệm thu tiêu thụ lượt/kích hoạt trên backend thật.
- Kiểm tra đạt: contract lint (4 cảnh báo có sẵn), gen:api, typecheck, lint, production build và toàn bộ 120 file / 992 unit test (6 test mới về tin hot). Chưa chạy browser test riêng cho nút mới.


## Tinh chỉnh hộp thoại cập nhật CV (2026-12-09)

- Thay ô chọn file mặc định bằng vùng chọn tông tím có focus bàn phím, trạng thái chưa chọn/đã chọn và tên/dung lượng tệp. File hiện tại nằm trong thẻ riêng; mô tả ngắn hơn và lưu ý sao lưu tách khỏi phần đầu. Nút xác nhận co giãn trên mobile. Giữ nguyên API và validation hiện có.
- Browser test CV kiểm tra nhấn vào vùng chọn để mở file chooser, hủy/chọn lại, trạng thái gửi, lỗi và cập nhật thành công ở 375px/1280px; đã xem ảnh trước/sau khi chọn tệp.
- Typecheck, lint, toàn bộ 118 file / 986 unit test và 3 browser test CV pass.

## Đổi tên và thay file CV dùng để ứng tuyển (2026-12-09)

- Theo yêu cầu người dùng, thẻ CV có nút Đổi tên CV và Thay file. Form dùng modal hiện có: tên được chuẩn hóa, không trống, tối đa 200 ký tự; file dùng validation PDF/DOCX tối đa 5 MB hiện có. Có lỗi cạnh trường, trạng thái đang lưu, giữ dữ liệu khi lỗi, hủy và trả focus về nút mở. Chặn thao tác trùng trong khi gửi.
- Service gọi PUT `/cvs/{cvId}` với đúng `title`, PUT `/cvs/{cvId}/file` với multipart `file`; không gửi `isDefault` hoặc thay tên khi thay tệp. BFF kiểm tra candidate/session/CSRF/origin, chữ ký tệp, kết quả HTTP 200 và đúng CV; không retry PUT hoặc fallback mock khi backend lỗi. Mock thay đúng bản ghi theo chủ sở hữu, giữ id/cvId/title/default/version/createdAt và trả bytes mới.
- Dùng lại hook/cache CV: cập nhật dữ liệu đã được backend xác nhận, làm mới danh sách/chi tiết và xóa cache bytes trước lần xem tiếp theo. Không đổi CV Editor, không tạo phiên bản CV mới. Contract, generated types và ví dụ request được đồng bộ; Swagger Profile Service local xác nhận cả hai PUT.
- Phạm vi nghiệm thu chức năng là mock/auth upstream riêng và kiểm thử adapter. Không sửa backend hoặc `.env.local`. Backend hiện xóa đối tượng storage cũ trước bước upload thay thế; FE không cam kết khôi phục tệp cũ khi backend/storage lỗi, không tự gửi lại PUT. Chưa nghiệm thu thay tệp với storage thật trong lượt này.
- Kiểm tra đạt: contract lint (4 cảnh báo có sẵn), gen:api, typecheck, lint, production build và toàn bộ 118 file / 986 unit test. Ba browser test mới pass (375px/1280px, validation, hủy/focus, khóa khi gửi, lỗi/thử lại, cache bytes, reload và cách ly tài khoản); ba browser test CV hiện có về upload/chi tiết/mặc định/xóa, lỗi danh sách và phân trang cũng pass. Đã xem ảnh modal và thẻ CV ở desktop/mobile, không tràn ngang.

## Hoàn thiện xóa mềm tài khoản qua Admin (2026-12-08)

- Theo yêu cầu người dùng, nối `DELETE /admin/users/{userId}` tới Auth qua BFF. Lý do được chuẩn hóa và kiểm tra 5–500 ký tự ở UI/service/BFF/mock. BFF kiểm tra phiên Admin, CSRF/origin và tự xóa; giữ mã lỗi Admin cuối cùng/đã xóa, không lộ thông báo backend thô. Chỉ HTTP 204 xác nhận thành công; không retry lệnh xóa và dùng khóa ghi chung với khóa/mở khóa/đổi vai trò.
- Trong chi tiết tài khoản: Xóa tài khoản → nhập lý do → kiểm tra tên/email/lý do → Xác nhận xóa. Khóa thao tác khi gửi, giữ lý do khi lỗi. Kết quả chưa rõ phải đọc lại trạng thái trước lần thử tiếp theo. Chặn nút tự xóa; backend quyết định ràng buộc Admin cuối cùng.
- Giữ tài khoản đã xóa trong danh sách/chi tiết theo backend, có lọc “Đã xóa mềm”, chỉ đọc và xem lịch sử `ACCOUNT_DELETE`. Ẩn toàn bộ thao tác sửa/khóa/mở khóa/xóa với tài khoản đã xóa; không thêm khôi phục. Sau 204 cập nhật cache chi tiết, đồng bộ lại cache Admin, giữ bản ghi và nhật ký trong mock, thu hồi phiên mock của tài khoản đích.
- Tách form, hook mutation và adapter DELETE riêng để không đưa xử lý phản hồi 204 vào helper moderation JSON hiện có. Không sửa backend hoặc `.env.local`; kiểm thử dùng dữ liệu mock/auth upstream riêng, chưa xóa tài khoản trên backend thật trong lượt này.
- Contract lint (4 cảnh báo có sẵn), gen:api, typecheck, lint, production build và toàn bộ 117 file / 973 unit test pass. Ba browser test mock pass, có ảnh 375px/1280px: xác nhận/hủy, gửi một lần, trạng thái chờ, giữ lý do khi DELETE hoặc lần đọc lại lỗi, Admin cuối cùng, chặn tự xóa, lọc và đọc lại tài khoản/lịch sử sau reload. Đã nạp build mới vào frontend 5173; không gửi lệnh xóa có xác thực tới backend thật.

## Đồng bộ tra cứu hộ kinh doanh với Casso mới (2026-12-08)

- Theo commit backend `1f4c024`, phần Admin chỉ nhận mã hộ kinh doanh đúng 12 chữ số, giữ số 0 đầu và chuẩn hóa khoảng trắng. Đồng bộ schema dùng chung ở UI/service/BFF real/mock, thông báo lỗi, contract, ví dụ và fixture; sinh lại API types bằng `gen:api`.
- Backend company-service tự lấy/cache token Casso bằng `CASSO_APP_ID` và `CASSO_APP_SECRET`; frontend tiếp tục gọi gateway qua BFF, không cần credentials Casso. Phần tra cứu dùng chung của recruiter đã có validation 12 số. Luồng thanh toán không thay đổi.
- Kiểm thử hồi quy bao gồm từ chối mã 10/11/13 số trước khi gọi backend, mã 12 số có số 0 đầu và mock/real nhất quán. Browser test mock tại `tests/e2e/admin-tax-lookups.spec.ts` dùng auth upstream riêng với `SUBSCRIPTION_E2E_AUTH_STUB=1`; chưa nghiệm thu xác thực hoặc dữ liệu Casso thật.
- Typecheck/lint/build pass; contract lint pass với 4 cảnh báo có sẵn, toàn bộ 116 file / 951 unit test và browser test mock ở 375px/1280px pass. Lượt kiểm tra đầu bị lỗi quyền cache và thiếu RAM khi chạy nhiều tiến trình; đã chạy lại thành công với unit một worker và giới hạn luồng build.

## Thêm CV từ mẫu ngay trong hộp thoại ứng tuyển (2026-12-07)

- Theo yêu cầu người dùng, hộp thoại ứng tuyển có mục **CV đang chỉnh sửa từ mẫu**, lấy danh sách CV editor của tài khoản và nút **Thêm vào CV để ứng tuyển** cho từng bản đã lưu.
- Dùng lại luồng xuất PDF/upload hiện có. Sau khi lưu thành công và làm mới danh sách CV, tự chọn và cuộn đến CV vừa thêm ở mục **Chọn CV để ứng tuyển**; giữ bản editor và nội dung thư giới thiệu. Không thêm endpoint hoặc schema.
- Khóa chọn/tải CV và nộp hồ sơ trong lúc chuyển đổi; có loading/empty/error/retry, phân trang bằng component chung. Lỗi xuất/upload giữ nguyên CV đang chọn; chỉ đánh dấu đã thêm sau khi thành công.
- Kiểm thử hành vi tại `tests/e2e/application-draft-cvs.spec.ts`; nghiệm thu tích hợp này dùng mock, chưa xác nhận riêng với backend thật.
- Đã đạt lint/build, 935 unit test, 8 E2E popup/draft và 2 E2E chuyển CV hiện có; đã xem ảnh 375/1280px. Kiểm tra hồi quy cũng sửa việc `tabIndex` rỗng ghi đè trigger xem nhanh công việc, để đóng popup ứng tuyển trả focus về thẻ mở nó.

## Chuyển CV từ mẫu thành CV dùng để ứng tuyển (2026-12-07)

- Theo yêu cầu người dùng: khu vực file đổi thành **CV dùng để ứng tuyển**, khu vực editor đổi thành **CV đang được tạo từ mẫu**, kèm mô tả phân biệt bản dùng để nộp hồ sơ và bản đang soạn.
- Mỗi thẻ editor có nút **Thêm vào CV ứng tuyển**. Service xuất đúng phiên bản đã lưu bằng API PDF hiện có, kiểm tra PDF rồi upload multipart qua `POST /cvs`; BE lưu CV theo luồng upload file hiện tại. Chỉ báo thành công khi upload đã được xác nhận và làm mới cache danh sách CV; không tạo endpoint/schema mới.
- Giữ nguyên CV editor để chỉnh sửa. Tiến trình và lỗi dùng toast chung; khóa thao tác khi đang xuất/upload, không tự retry POST. PDF lỗi hoặc version conflict dừng trước bước upload.
- Local cần `CV_EDITOR_DATA_MODE=real` và `PROFILE_DATA_MODE=real` để cả document nguồn và CV file đích đều lưu vào BE. Mock dùng lại hai adapter hiện có. Kiểm thử UI/persistence: `tests/e2e/cv-publish.spec.ts`, bật `CV_PUBLISH_REAL_SMOKE=1` khi nghiệm thu BE thật.
- Đã đạt typecheck/lint/build, 933 unit test, 6 E2E mock và 1 E2E BE thật. Live kiểm tra upload, tải lại trang, đọc bản CV trực tiếp từ gateway và đọc lại bytes PDF; CV editor vẫn còn. Đã xem ảnh 375/1280px và dọn các CV do tài khoản nghiệm thu tạo.

## Nối API CV Editor và seed template vào MongoDB (2026-12-07)

- BFF CV có nhánh real qua gateway: catalog, tạo/list/đọc/lưu/xóa/nhân bản, avatar/media và xuất PDF bằng renderer FE hiện tại. Giữ service/hook/editor, JSON content, thiết kế, bố cục, cache/bản nháp và luồng xử lý xung đột; không fallback mock khi backend lỗi.
- Backend profile-service thêm adapter đọc/seed collection `cv_templates` bằng `$setOnInsert`, nhận thêm key cột/heading theo đúng FE. Sáu seed đồng nhất với FE; MongoDB thật `searchjob_profiles.cv_templates` đã xác nhận đúng `modern-1`…`modern-6`. Không sửa dữ liệu CV file.
- Typecheck/lint/build pass; 917 unit test FE và 7 test seed parity bổ sung pass; 66 test CV backend pass. Toàn bộ 19 E2E editor/template cũ pass. Live E2E qua gateway/profile/MongoDB kiểm tra đủ sáu mẫu, replay, lưu/mở lại, CAS conflict, ảnh, duplicate có ảnh, PDF, editor desktop/mobile và anonymous; dọn CV của tài khoản kiểm thử sau khi xong.
- Đã triển khai riêng profile-service/gateway và bật `CV_EDITOR_DATA_MODE=real` tại frontend 5173; profile/gateway healthy, frontend HTTP 200. Compose backend có diff từ trước được giữ nguyên; image trước ở tag `cv-editor-before-20261207`.
- Hướng review theo file, phạm vi thay đổi BE, cấu hình và kiểm tra: [cv-editor-api-integration.md](cv-editor-api-integration.md).

## Thống kê việc làm đã lưu trên dashboard ứng viên (2026-12-06)

- Thay “Lượt xem hồ sơ” chưa có nguồn dữ liệu bằng “Việc làm đã lưu”, icon BookmarkCheck và liên kết mở danh sách. Dùng hook `useSavedJobs` hiện có qua public API của feature jobs; đếm đầy đủ các trang và dùng chung cache với thao tác lưu/bỏ lưu.
- Đang tải hiện “…”, danh sách rỗng hiện 0, lỗi hiện “—” và tham gia thông báo/nút thử lại chung của dashboard. Không tạo số liệu giả hay thêm endpoint.
- Typecheck/lint, 21 unit test liên quan, build và 3 E2E saved jobs pass; E2E xác nhận tổng 9, liên kết, loading/empty/error/retry cùng hành vi lưu/bỏ lưu hiện có. Đã xem ảnh thẻ desktop/mobile.

## Nhãn HOT và nền cam nhẹ cho thẻ việc làm (2026-12-06)

- Thẻ việc làm hot có icon Flame và nhãn HOT ở góc trên phải, nền kem pha cam nhẹ, viền và thông tin lương nhấn cam. Chừa khoảng riêng trong tiêu đề để tránh chồng nhãn trên mobile; dùng token màu trong `globals.css`.
- Áp dụng cho `JobCard` dạng công khai khi `isHot=true` hoặc ở bộ sưu tập `hotOnly`; không đổi API, bộ lọc, liên kết, hành vi lưu tin hay các biến thể thẻ ứng tuyển/đã lưu/recruiter.
- Typecheck/lint, 17 unit test liên quan, build production và 3 E2E pass (lọc hot/địa điểm, loading/empty/error/retry, responsive 375–1920px). Đã xem ảnh riêng của khu vực hot desktop và thẻ mobile.

## Cố định chiều cao các cột pipeline (2026-12-06)

- Theo xác nhận mới nhất: toàn bộ cột cao cố định 430px bằng nhau, không dài theo số hồ sơ. Danh sách thẻ cuộn dọc riêng, tiêu đề cột đứng yên; ô trống giãn theo khoảng còn lại. Giữ nguyên màu sắc, khoảng cách, trạng thái và optimistic update.
- Typecheck/lint, 6 unit test pipeline, build production và E2E pipeline pass; ảnh desktop xác nhận cột 1 thẻ, 2 thẻ và cột trống có chiều cao bằng nhau.

## Hiệu chỉnh cột pipeline sát ảnh mẫu (2026-12-06)

- Cột desktop tối thiểu 300px, cao tối thiểu 430px và tự dài theo số thẻ; bỏ ép mọi cột cao bằng nhau. Đầu cột 46px, padding danh sách 10px, ô trống nét đứt tối thiểu 360px. Bỏ giới hạn 1600px bị CSS shell ghi đè trên riêng trang pipeline.
- E2E dùng ba hồ sơ theo bố cục ảnh mẫu (1 Đã nộp, 2 Đang xem xét), chụp desktop 1800/1280 và mobile 375 có thẻ. Kéo thả cập nhật ngay, version và rollback 409/503 vẫn pass. Typecheck/lint/build và toàn bộ 111 file / 908 unit test pass.
- Đã xác minh và khởi động lại đúng tiến trình Next `start -p 5173` của repo để nạp build mới. `/jobs` và CSS pipeline mới HTTP 200; nội dung CSS xác nhận cột tự dài và khung trống 360px. Log: `tmp/pipeline-style-runtime.stdout.log`, `tmp/pipeline-style-runtime.stderr.log`.

## Bảng ứng viên theo ảnh tham chiếu mới (2026-12-06)

- Breadcrumb, tiêu đề và nút quay lại nằm ngoài khung lọc trắng. Bỏ dải thống kê; tổng hồ sơ ở cạnh Làm mới, bộ đếm từng cột đổi ngay khi kéo thả.
- Cột nền xanh xám, viền màu mảnh/chấm trạng thái, thẻ trắng và ô trống nét đứt; căn lại chiều cao và khoảng cách theo ảnh. Select trên thẻ hiển thị trạng thái hiện tại. Giữ nguyên tám trạng thái, thứ tự và optimistic update.
- Không tạo điểm phần trăm minh họa vì `JobApplicant` chưa có điểm đối sánh; tìm kiếm tiếp tục theo tên/email. Token màu đặt trong `globals.css`, chỉ sử dụng ở bảng này.
- Typecheck/lint và build production pass. Lượt unit có 907/908 test pass, test kiến trúc bị timeout khi chạy cùng build; chạy lại riêng test kiến trúc đạt 2/2. E2E pipeline pass trên bản build cuối, gồm kéo thả trước phản hồi, rollback 409/503, version, đổi tin và empty/error/retry. Đã xem ảnh 1800px và 375px, chụp thêm 1280px. Không khởi động lại server 5173.

## Kanban cập nhật ngay khi thả thẻ (2026-12-06)

- Card và bộ đếm hiển thị trạng thái đích ngay khi thả/chọn trạng thái; lưu backend chạy ngầm và khóa thao tác tiếp trong lúc chờ. Trạng thái tạm nằm riêng ở UI, không tự tăng version API; thành công nhận bản đã lưu, lỗi/xung đột bỏ trạng thái tạm sau khi đồng bộ lại dữ liệu.
- Hiển thị “Đang lưu…” trong hàng điều khiển hiện có, bỏ dòng chèn phía trên bảng để tránh đẩy bảng xuống khi lưu.
- 908 unit test, build production và E2E Chromium pass: giữ phản hồi PATCH để kiểm tra UI đổi trước, kiểm tra vị trí bảng, version và rollback 409/503; dùng backend mock ở 3100. Agent không mở thêm server 5173; cuối lượt phát hiện cổng này đang có tiến trình ngoài lượt kiểm thử và giữ nguyên.

## Thu gọn bộ lọc lịch sử thanh toán (2026-12-06)

- Gộp số giao dịch, bộ lọc trạng thái, Làm mới và phân trang thành một hàng trên desktop; bỏ khung bộ lọc riêng và đưa nhãn cạnh select. Mobile tự xuống hàng, giữ tên truy cập của bộ lọc và không tràn ngang.
- Typecheck/lint, 908 unit test, E2E lịch sử thanh toán hiện có (1280/375px, lọc/phân trang/error/retry/mở đơn) và build production pass. E2E chạy bản production với dữ liệu mock tại 3100; đã cập nhật server 5173 và kiểm tra HTTP 200.

## Card Kanban không đổi cột sau cập nhật (2026-12-06)

- Xác minh backend đã lưu nhưng task CDC Application bị `FAILED` do lỗi DNS tới Neon, khiến danh sách đọc Elasticsearch giữ trạng thái cũ. Đã khởi động lại riêng task; trạng thái `RUNNING` và bản cập nhật đã xuất hiện trong index. Không sửa trạng thái hồ sơ trực tiếp.
- Kanban cập nhật cache từ phản hồi PATCH thành công, đồng bộ card/bộ đếm và giữ phiên bản đã xác nhận khi danh sách trả version thấp hơn. Vẫn nhận version mới và refetch khi xung đột; không retry ghi.
- Typecheck/lint, 111 file / 908 unit test, E2E Chromium pipeline và build production pass (kéo thả/select, danh sách trễ, bộ đếm, reload, xung đột, đổi tin, empty/error/retry và 375px). Đã build/restart `npm start` cổng 5173 bằng bản mới; `/jobs` HTTP 200, pipeline chưa đăng nhập trả 307, task CDC vẫn RUNNING. Chi tiết: [recruiter-job-applicants-integration.md](recruiter-job-applicants-integration.md).

## Sidebar editor và xem trước CV (2026-12-06)

- Ba panel editor có sidebar rộng 340–392px, chữ lớn hơn, thẻ nền trắng và nhấn tím nhẹ. Tên khối trong sơ đồ bố cục xuống dòng; nút chuyển cột ở hàng riêng.
- Preview chỉ có CV và nút đóng nổi, không tiêu đề/mô tả hoặc padding hộp thoại; cuộn riêng và tự co theo chiều rộng mobile. Giữ tên dialog cho trình đọc màn hình. Sửa panel mobile tự mở khi thu nhỏ từ desktop.
- Typecheck/lint, 905 unit test và 5 kịch bản E2E liên quan pass; xem chi tiết trong [cv-editor-review.md](cv-editor-review.md). Không đổi API/BE hoặc dữ liệu document.

## Tách CV của tôi và Mẫu CV (2026-12-06)

- Quản lý CV là menu mở rộng có hai mục con: **CV của tôi** (`/candidate/cv`) và **Mẫu CV** (`/candidate/cv/templates`), dùng trên desktop và mobile. Trang hiện tại mở sẵn nhóm và đánh dấu đúng một mục con; khi sidebar thu gọn, bấm Quản lý CV sẽ mở rộng để chọn mục con.
- Trang CV của tôi giữ upload/danh sách file và đổi tiêu đề danh sách editor thành **CV đã tạo từ mẫu**, có nút **Tạo CV từ mẫu**. Thư viện sáu mẫu được chuyển sang trang riêng. Cả hai danh sách có hai thẻ mỗi hàng từ 640px, một thẻ trên mobile; thumbnail giữ trọn ảnh.
- Tách component theo màn hình: `created-cvs.tsx` quản lý document; `cv-templates-page.tsx` chọn mẫu/tạo CV. Tái sử dụng service/API hiện có; trang CV của tôi không tải catalog, trang mẫu không tải danh sách CV. Danh sách document đọc mới khi quay lại để thấy CV vừa tạo.
- Không đổi contract, mock hoặc schema lưu; route mới dùng cùng kiểm tra role candidate. Chi tiết và hướng review tại [cv-editor-review.md](cv-editor-review.md).
- Kiểm tra: typecheck/lint/build production mock, 905 unit test và 20 kịch bản E2E CV pass; có ảnh desktop/mobile của hai trang trong tài liệu review. Kiểm tra menu gồm sidebar mở rộng/thu gọn, đánh dấu mục con, drawer tự đóng khi điều hướng và guest guard.

## Mẫu CV 05 nền kem, sidebar phải (2026-12-06)

- Đổi `modern-5` theo ảnh tham chiếu mới: danh thiếp xám trải ngang, cột nội dung kem 66%, sidebar than 34%, ảnh tròn, điểm nhấn cam và thanh kỹ năng chỉnh được bằng phần trăm.
- Tái sử dụng document/cột và field `desc`; không đổi contract/API/BE. Chỉ áp preset khi tạo mới, giữ bố cục/màu/nội dung CV đã lưu.
- Chi tiết file và hướng review trong [cv-editor-review.md](cv-editor-review.md).
- Kiểm tra: typecheck/lint, 905 unit test và 19 E2E Chromium pass; thumbnail mẫu 05 đã cập nhật từ renderer thật, có artifact editor/mobile/PDF trong tài liệu review.

## Crop ảnh đại diện tại một vị trí (2026-12-06)

- Hộp thoại dùng `react-easy-crop` 6.2.5: một vùng chọn/kéo file và kéo căn ảnh trực tiếp, con lăn/pinch zoom, hai thanh Độ rộng ảnh/Thu phóng. Bỏ khung Ảnh gốc, thanh vị trí ngang/dọc và upload riêng trong sidebar.
- Khung ảnh theo mẫu (vuông/tròn/4:5), có keyboard, loading/error, hủy local và upload retry. Chuyển offset pixel sang frame phần trăm hiện có khi Hoàn tất; lưu/reload và preview/PDF tiếp tục dùng cùng document. Đợt cropper này không đổi API/schema/BE.
- Chi tiết luồng, thứ tự review code và ảnh kiểm thử được bổ sung ở đầu [cv-editor-review.md](cv-editor-review.md).
- Kiểm tra: 111 file / 895 unit test và 19 E2E Chromium pass; kiểm tra mở lại ảnh rồi đổi độ rộng cũng đã chạy lại pass. Có một picker, lỗi/hủy/retry, wheel/keyboard, touch/pinch và viewport 375px.
- Typecheck/lint/build production mock và `git diff --check` pass. API và dữ liệu frame giữ nguyên.

## Năm mẫu CV theo ảnh tham chiếu (2026-12-06)

- Thay phong cách năm mẫu đầu: tối–cam, tiêu đề dải xám, xanh ngọc, xanh than và trắng tối giản. Mỗi mẫu có bố cục/màu mặc định riêng khi tạo CV; giữ mẫu thứ sáu và bố cục/nội dung người dùng đã lưu. Editor, preview và PDF dùng chung stylesheet.
- Thư viện dùng thumbnail WebP lấy từ renderer thật. Metadata mẫu ở `templates.ts`, CSS chia từng mẫu ở `template-styles.ts`; không thêm thư viện hoặc engine mới.
- Tái sử dụng `cvColumn(key=top)` làm vùng đầu trải ngang cho mẫu 03/04; cột trái cho phép 25–75%. Không thêm endpoint hoặc đổi CAS/version. BE cần chấp nhận vùng top tùy chọn và giới hạn độ rộng mới trong validator.
- Chi tiết mẫu, thứ tự đọc code, cách tạo lại thumbnail và tác động BE ở đầu [cv-editor-review.md](cv-editor-review.md).
- Kiểm tra: toàn suite 110 file / 888 unit test pass; bộ CV có thêm test example và chạy lại 24 test pass. 17 E2E Chromium pass; các mẫu và catalog chạy lại sau chỉnh cuối pass. Typecheck/lint/build production mock pass; contract lint còn 4 warning sẵn có. Đã kiểm tra hình render PDF và thư viện 375px.

## Bố cục CV, Danh thiếp và sửa ảnh trực tiếp (2026-12-06)

- Tab Bố cục CV có sơ đồ tổng quát một/hai cột, kéo thẻ và chuyển khối giữa các cột, slider và đường chia để chỉnh độ rộng cột trái 25–50%. Khối tên/chức danh được gọi là Danh thiếp. Ảnh đại diện là khối riêng, bấm trên giấy để chọn/kéo file và căn ảnh qua hộp thoại.
- Handle `::` chuyển sang pointer drag để tránh xung đột selection của contenteditable; có khoảng trống chèn, tự cuộn và Escape hủy. Mục nhỏ chỉ di chuyển trong section chứa nó. Sửa CSS React NodeView gây section một cột bị chảy vào cột ảnh.
- JSON thêm `cvColumn`, `cvAvatar`, `doc.attrs.layout` và khung ảnh số `frame`; tự đọc/nâng cấp cấu trúc phẳng cũ tại FE, giữ ID/nội dung. BFF mock kiểm tra ownership asset bằng cách duyệt cây. Không thêm endpoint hoặc đổi CAS/version; BE cần cập nhật validator theo contract. Chưa nối MongoDB/storage thật.
- Cách chạy thử, thứ tự review code, luồng FE và bảng dữ liệu bàn giao BE nằm ở đầu [cv-editor-review.md](cv-editor-review.md). Các mục bên dưới là lịch sử.
- Kiểm tra: 110 file / 882 unit test, 11 E2E Chromium và bài bố cục mở rộng chạy lại pass; typecheck/lint/build production mock pass; contract lint pass với 4 warning có sẵn.

## Hoàn thiện Thông tin cơ bản và vị trí thả CV (2026-12-06)

- Thông tin cơ bản thành section `basics` độc lập, thêm/xóa/di chuyển qua sidebar và giấy CV. Dùng lại một item với sáu contact field cố định; header giữ tên, chức danh và ảnh. CV cũ được chuyển field từ header khi đọc, giữ ID/nội dung/marks/hidden, không tự gọi lưu.
- Ngôn ngữ đổi cả nhãn contact field trong basics, giữ nguyên giá trị. Mỗi kind section duy nhất trừ custom, có guard ở sidebar/command/validator.
- Khoảng thả chiếm chỗ trong bố cục và bù chiều cao theo zoom; tắt Dropcursor mặc định để bỏ vạch đen. Contract không thêm endpoint/node, BE chỉ bổ sung kind basics cùng bộ field và uniqueness vào validator.
- Chi tiết cập nhật mới nhất trong [cv-editor-review.md](cv-editor-review.md); các mục bên dưới là lịch sử.
- Kiểm tra: 110 file / 879 unit test và 9 E2E Chromium pass; typecheck/lint/build pass. Có kiểm tra khoảng thả khi đổi zoom, không đè nội dung, đa ngôn ngữ và CV cũ. Contract lint pass với 4 warning sẵn có.

## Cải tiến tương tác CV Editor (2026-12-06)

- Thanh nav tím, gộp panel switch và toolbar văn bản trên một hàng; toolbar cuộn ngang riêng khi thiếu chỗ.
- Thêm mục từ panel bằng kéo thả hoặc chọn vị trí chèn; dấu `::` kéo mục lớn giữa các mục, mục nhỏ giữa các item cùng section. Có ô đánh dấu vị trí thả, transaction local và undo/redo chung.
- Placeholder theo loại mục, hiện trước khi focus và không nằm trong nội dung lưu/preview/PDF. Viền chọn dựa trên selection Tiptap, bao cả section/item/field.
- Nhóm thông tin cơ bản trong header có checkbox ẩn/hiện. Giữ JSON phẳng và API cũ; bổ sung `cvField.attrs.hidden?: boolean` cùng hai key `dateOfBirth`, `gender`. Dữ liệu cũ vẫn hợp lệ, BE chỉ cần mở rộng validator; không đổi CRUD/version.
- Chi tiết và cách review tại [cv-editor-review.md](cv-editor-review.md), phần cập nhật 06/12/2026.
- Kiểm thử cập nhật: 110 file / 877 unit test và 8 E2E Chromium pass. E2E có kéo bằng chuột thật, chọn/hủy vị trí chèn, viền selection và ẩn/hiện thông tin qua lưu/reload.
- Typecheck/lint/build production mock pass; contract lint pass với 4 warning sẵn có.

## CV Editor trực tiếp trên preview (2026-12-05)

- Đã triển khai frontend theo [plan CV Editor](cv-editor-implementation-plan.md): chọn một trong sáu mẫu có nội dung sẵn khi tạo, một Tiptap root, Zustand giữ phiên, toolbar inline, mục lớn/mục nhỏ cố định, thiết kế/font, undo/redo và preview local. Đổi ngôn ngữ chỉ đổi tiêu đề mục lớn; không đổi mẫu trong editor.
- Có danh sách CV editor, tạo/mở/lưu/đổi tên/nhân bản/xóa, upload ảnh và xuất PDF bằng renderer Chromium thật. Mock document có ownership, version, CAS 409 và key chống tạo trùng. Có recovery local, xử lý unknown-save và hai tab xung đột; không tự ghi đè hay refetch đè nội dung đang gõ.
- Editor dùng `CV_EDITOR_DATA_MODE=mock` riêng, không bắt đổi mode của CV upload. Mock giữ document/ảnh trong bộ nhớ tiến trình; chưa có lưu MongoDB. Nhánh editor `real` hiện trả 503 cho đến khi BE được triển khai và nối adapter.
- Contract nằm trong `contracts/cv-editor.json`, được tham chiếu bởi `contracts/openapi.yaml`; có examples và generated types. CV editor không thay thế resume file/default CV/application picker hiện có.
- Kiểm tra: typecheck/lint/build pass; 110 file / 876 unit test pass; 7 E2E Chromium pass cho editor/catalog/quản lý CV, bao gồm composition tiếng Việt, draft recovery và viewport 375/768/1280/1920px. Contract lint pass với 4 warning sẵn có. Chưa nghiệm thu BE thật hoặc các trình duyệt khác.
- Tài liệu review, thứ tự đọc code, hướng dẫn chạy thử, tình huống kiểm tra và API bàn giao: [cv-editor-review.md](cv-editor-review.md).

## Giới thiệu đối sánh AI với quỹ đạo elip (2026-12-05)

- Điều chỉnh mới nhất theo yêu cầu khôi phục: trở về mascot tím ban đầu và tòa nhà trơn, gỡ các hiệu ứng AI mới; chỉ giữ bộ minh họa SVG mới và thu nhỏ xuống 50/44/36px. Vòng tròn gọn hơn (128/112/96px), nhãn xuống dòng và có đệm riêng. Hover bằng chuột nhấc thẻ, tăng bóng/độ rõ và lớp hiển thị, quỹ đạo tạm dừng; reduced-motion bỏ nhấc. Typecheck/lint và 4 E2E pass; kiểm tra hover/ảnh desktop–mobile trực tiếp đạt. Các ghi nhận bản thử nghiệm bên dưới được giữ để truy vết.
- Theo phản hồi thiết kế tiếp theo, giữ nhận diện mascot tím nhưng dùng bản satin mềm và khuôn mặt thân thiện (`ai-cv-mascot-soft.webp`, 720×720, 93.154 byte); giữ file cũ. Thay icon nét đơn bằng sáu minh họa SVG có khối, tăng thẻ lên 152px desktop/136px tablet/104px mobile. Tòa nhà thêm chip AI, đường kết nối và node sáng nhẹ; không thêm thư viện/3D runtime. Cân lại tỷ lệ mascot với thẻ, giữ nền trắng và quỹ đạo mờ phía sau (scale tối thiểu 82%, opacity 42%, blur 1,2px).
- Nền trang từ khối AI xuống hết phần nội dung chuyển sang trắng toàn chiều ngang, bao gồm khoảng trống hai bên và giữa các phần. Giữ container, khoảng cách và màu riêng của banner/footer.
- Tinh chỉnh theo phản hồi: icon lớn/nét đậm hơn, thêm nền tím nhạt, tăng độ rõ của nhãn và viền thẻ; nửa trước luôn rõ hoàn toàn, nửa sau vẫn mờ theo chiều sâu. Bỏ nhãn “Gợi ý từ AI” và dòng mô tả dưới tiêu đề; thu gọn khoảng trống mobile.
- Thêm khối ngay sau “Top ngành nghề nổi bật”: mascot TalentAI cầm CV/kính lúp, tòa nhà SVG ba mặt mờ về chân và sáu thông tin quay theo elip nghiêng. Thẻ ở phía sau nhỏ/mờ hơn và đi sau mascot; phía trước rõ hơn. Nội dung theo yêu cầu thiết kế của người dùng, không phải kết quả AI hay yêu cầu SRS mới.
- Mascot tạo bằng imagegen tích hợp từ hai asset TalentAI sẵn có, tối ưu WebP trong suốt 720×719, 83.158 byte. Dùng CSS/Web Animations API, không thêm thư viện/mô hình 3D/video hoặc vòng cập nhật React từng khung hình. Dừng khi ngoài màn hình/tab ẩn, có pause/hover/focus và bố cục tĩnh khi giảm chuyển động; mobile tách chữ khỏi quỹ đạo để không bị che.
- CTA dùng quyền hiển thị khách/ứng viên hiện có và dẫn tới `/candidate/matching`. Không đổi API/BFF/contract, không gọi đối sánh hoặc tạo điểm mẫu từ trang chủ.
- Kiểm tra: typecheck/lint và build production Turbopack pass; 865 unit test pass (`npm.cmd run test -- --configLoader runner`, tránh thư mục cache Vite bị hạn chế ghi). 7 E2E trên production với dữ liệu mock pass: bốn bài cho khối mới và ba bài hồi quy trang chủ/hot jobs, có ảnh 375/768/1280/1920px. Các kiểm tra giao diện cuối dùng Turbopack đúng cấu hình Tailwind của repo.
- Mẫu đo Chromium production bản mascot mềm/minh họa mới, CPU throttle 4×, 180 frame: trung bình 17,22 ms/frame, p95 16,8 ms, không frame nào vượt 34 ms. Typecheck/lint/build và 7 E2E chọn lọc của bản mới pass. Đây là đo cục bộ, chưa phải nghiệm thu hosting/thiết bị thật. Ảnh/log local: `tmp/home-ai-review/refined-*`. Chi tiết, file và prompt tạo mascot: [home-ai-matching.md](home-ai-matching.md).

## Hoàn thiện VietQR và lựa chọn thanh toán (2026-12-05)

- VietQR đã dùng API `/orders` qua BFF; giữ request bỏ `paymentMethod` để backend chọn VietQR mặc định, giá do backend quyết định và dùng cùng idempotency key khi khôi phục.
- Giữ VietQR trên `/recruiter/billing/result` để hiển thị QR từ backend, thay vì chuyển khỏi app sang ảnh QR. Có tải lại khi ảnh lỗi, mở QR ở tab mới, polling trạng thái, hủy đơn và kiểm tra kích hoạt sau `PAID`; không xác nhận thanh toán từ URL hay thao tác người dùng.
- Ba phương thức VietQR/MoMo/ZaloPay nằm cùng một hàng, có logo lưu trong repo và radio native. Tách phần chọn phương thức thành component nhỏ; không đổi API của component dùng chung.
- Kiểm tra: 865 unit test và 14 E2E thanh toán với auth/backend mock đã pass; có kiểm tra logo, cùng hàng và không tràn ở 375px/1280px. Chưa thực hiện chuyển tiền, webhook ngân hàng hoặc kích hoạt gói thật trong lượt này. Chi tiết: [subscription-payment-flow.md](subscription-payment-flow.md).

## Việc làm hot trên trang chủ (2026-12-05)

- Đổi mục tuyển gấp thành “Việc làm hot”, lấy riêng `GET /jobs?hotOnly=true` qua BFF thay cho danh sách ID mẫu. Mỗi mục tải tối đa 6 tin; lọc địa điểm gọi lại API để tìm trên toàn bộ danh sách.
- Backend nhận `hotOnly` cùng địa điểm và phân trang, trả `isHot` do backend xác định. Contract, generated types, ví dụ và mock đã đồng bộ; tái sử dụng service/hook tìm việc hiện có.
- Tải trước danh sách hot ở server. Có loading, empty, error/thử lại; “Xem thêm” và tìm kiếm tiếp giữ `hotOnly=true`.
- Kiểm tra trực tiếp gateway local: `GET /api/v1/jobs?hotOnly=true&page=0&size=6` trả thành công với `totalElements=0`. Chưa có tin hot thật để nghiệm thu thẻ dữ liệu thật; mock có 6 tin hot để kiểm tra hiển thị và bộ lọc.
- Kiểm tra: typecheck/lint/contract lint pass; bộ unit test có 862 test pass, 2 test lệch ví dụ `isHot` đã đồng bộ và pass khi chạy lại. 4 E2E chọn lọc pass trên Turbopack, gồm hot jobs, SSR và responsive 375–1920px. Build Webpack pass; lượt build Turbopack đã dừng vì biên dịch chậm trên filesystem hiện tại.

## Thông báo realtime qua BFF (2026-12-03)

- Nối STOMP `/ws/notifications` và queue cá nhân `/user/queue/notifications` qua BFF; browser nhận tín hiệu SSE tại `/api/bff/notifications/stream`, không nhận bearer token.
- Mount một kết nối cho mỗi tab đã đăng nhập. Có heartbeat, reconnect/backoff, xác thực lại mỗi 60 giây, cleanup khi đổi phiên và đối soát REST mỗi 30 giây khi tab hiển thị để khôi phục sự kiện bị lỡ.
- Sau ứng tuyển, invalidate thêm cache thông báo. Chuông/badge/toast phản hồi ngắn khi có ID thông báo mới chưa đọc; không lắc ở lần tải đầu hoặc reconnect với cùng ID, hỗ trợ giảm chuyển động.
- Sự kiện chỉ invalidate cache theo userId; danh sách và số chưa đọc vẫn dùng REST hiện có. Thông báo luôn dùng backend thật, kể cả `DATA_MODE=mock`.
- Contract, ví dụ payload và generated types đi kèm. Các file test mới của luồng socket đã được bỏ theo yêu cầu để dễ review. Chi tiết file và cách chạy/review: [notification-realtime.md](notification-realtime.md).
- Kiểm tra local trước khi bỏ file test mới: 871 unit test FE, 3 test STOMP/wiring BE, typecheck/lint/build pass. Tài khoản kiểm thử thật nhận SSE 200, tín hiệu khởi đầu và heartbeat qua BFF; đóng stream và đăng xuất thành công.

## Tích hợp nhánh admin vào main (2026-12-03)

Ghép `origin/feat/admin-interface` (`73c0a0c`) với `main` (`69f8b23`), giữ các
luồng ứng viên/recruiter, cấu trúc feature jobs và thứ tự avatar: ảnh hồ sơ cá
nhân, ảnh đăng nhập mạng xã hội, chữ viết tắt.

- Giữ gom request auth/công khai và xử lý 429/Retry-After; bổ sung timeout tùy
  cấu hình, vẫn dùng mặc định 30 giây cho yêu cầu quên mật khẩu chờ SMTP.
- Giữ nhãn thông báo chi tiết và nhãn theo vai trò; bổ sung thông báo kích hoạt,
  hết hạn gói dịch vụ. Bộ đọc thông báo tiếp tục hỗ trợ kết quả phân tích CV.
- Đồng bộ thống kê recruiter với 8 trạng thái tin, gồm PENDING_REVIEW, REJECTED
  và HIDDEN; cập nhật contract, ví dụ, mock và sinh lại types từ OpenAPI.
- Dùng cùng schema cho form và service kiểm duyệt tin: ghi chú duyệt tùy chọn,
  lý do thao tác khác bắt buộc; lỗi dữ liệu liên hệ trong lý do xóa báo tại form.
- Không thay `.env.local` hoặc cấu hình backend/container. Cổng 8000 và các kết
  quả backend thật trong lịch sử bên dưới thuộc môi trường kiểm thử riêng của
  nhánh admin; không tự áp dụng chúng cho máy đang tích hợp.

- Kiểm tra tích hợp: typecheck, lint, build mặc định Turbopack và contract lint
  đều pass (contract còn 4 cảnh báo sẵn có). 108 file unit test / 855 test pass;
  24 E2E chọn lọc pass cho admin, avatar, session/recruiter và checkout.
  Các E2E dùng dữ liệu mock và auth upstream cô lập; chưa thay thế nghiệm thu
  toàn bộ API backend thật trên môi trường của người dùng.

## Lịch sử nghiệm thu admin trước khi tích hợp

> Cập nhật mới nhất: [CRUD địa điểm Company — 02/12/2026](#admin-locations-20261202). Giữ toàn bộ lịch sử các đợt trước.

> Cập nhật mới nhất: [Khôi phục local và hoàn thiện Admin 01/12/2026](#admin-local-restore-20261201). Môi trường hiện tại là local8000, không phải VPS.

> Lịch sử nghiệm thu trước đợt khôi phục local:  [Backend test mới và kết quả nghiệm thu local](#admin-local-runtime-20261201). Users/jobs/đình chỉ–khôi phục doanh nghiệp đã chạy qua Backend thật; 588 unit test và 2 browser test PASS. Frontend3100, Gateway8000 dùng database test riêng. Các kết luận cũ bên dưới là lịch sử.

## Rà soát file và chuẩn bị bàn giao Git (2026-11-29)

- Backend `main/b55266b`, frontend `feat/admin-interface/74f8d82`; giữ source,
  file runtime và các thay đổi local. Không commit/push/reset hoặc thay index.
- Frontend cần commit cả BFF/UI/schema/service, contract/examples/generated types,
  unit/integration test/config và docs. `.env.local`, build/cache/screenshot/log
  không đưa lên Git. Không xóa mock preview của module đang chờ backend.
- Backend thêm `.env.admin.example` không chứa secret; `.env` và hai file Admin
  riêng vẫn giữ nguyên. Ignore `tmp/`, kết quả demo và file khóa Office; không xóa
  bản sao, báo cáo hoặc test gốc. Hai backup timestamp backend giống byte nhau.
- Đã bỏ literal SMTP credential khỏi test manual backend; test vẫn disabled,
  không gửi email. Chủ tài khoản cần thu hồi/đổi credential đã có trong lịch sử
  trước khi chia sẻ backend. JWT local trùng giá trị công khai trong config/test,
  cần đổi/đồng bộ ở đợt riêng vì ảnh hưởng phiên đăng nhập; chưa thay runtime.
- Backend có tài liệu root `REPOSITORY-HANDOFF.md`; frontend có
  [repository-handoff.md](repository-handoff.md) phân loại file cần commit/giữ local/
  có thể lưu riêng. Tài liệu còn thiếu API và kiểm thử bên dưới được giữ nguyên
  cho nhóm tiếp tục ngày mai; đợt này không triển khai thêm nghiệp vụ Admin.
- Các kết quả 541 unit/29 HTTP/build trong mục UI trước là lịch sử của đợt đó;
  không coi là chạy lại trong đợt phân loại file này.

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


## Rà soát UI Admin và hoàn thiện API local (2026-11-29)

Backend main/b55266b; frontend feat/admin-interface/74f8d82, giữ mọi thay đổi local.
Chỉ đối chiếu giao diện đang có với controller/DTO/service/security/gateway local;
không dùng SRS, không truy cập Swagger online, không tạo trang/tab/API backend mới.

- Vừa nối GET chi tiết audit cho khung chi tiết hiện có; có loading/error/retry.
  Không dump oldValue/newValue/IP/user-agent vì UI hiện không có trường tương ứng.
- Tab Địa điểm vừa đọc GET /api/v1/locations thật, có tìm kiếm/phân trang; thêm/sửa/
  xóa vẫn BLOCKED_BACKEND, nút ghi bị vô hiệu hóa.
- Mở phần Thống kê hiện có lấy được dữ liệu: tổng quan công ty/tin ACTIVE, số công ty
  VERIFIED, biểu đồ công ty theo ngày/tuần/tháng. Các phần ứng tuyển/tuyển dụng/system
  chưa có API hiển thị thiếu dữ liệu, không thay bằng mock hoặc số 0.
- Hoàn thiện viewer tài liệu nhận WebP do backend đã hỗ trợ; giữ host whitelist/
  nosniff/giới hạn bytes và không forward bearer ra storage.
- Sửa URL hiện có /admin/payments/{id} để mở đúng chi tiết đơn, giữ sau reload.
- Hai API tra ngành theo MST và hộ kinh doanh là BACKEND_ONLY: FE chưa có UI,
  không thêm giao diện để gọi. API chi tiết audit đã được nối.
- Users/jobs/monitoring và nghiệp vụ thiếu backend vẫn bị chặn real. Các phần đã
  nối đầy đủ trước đó giữ nguyên; xem ma trận chi tiết trong [Admin API audit](admin-api-audit.md).
- PASS: 521/521 unit, 77 file (trước: 499/76); 41 HTTP local, 0 FAIL;
  Playwright 1 test với 4 nhóm kiểm tra. Nhánh lỗi UI có inject 503 được ghi riêng,
  không tính là phản hồi backend thật.
- PASS: contract lint (4 warning cũ), gen:api bằng script, typecheck, lint
  (0 lỗi/10 warning cũ). PASS: production build (Next.js 16.4.5), gồm TypeScript và 53 trang prerender.
- Chưa nghiệm thu WebP với file thật; chưa có điều kiện cho xác minh pháp lý và
  positive refund/manual sandbox. Không gửi tài chính, không sửa dữ liệu ngoài test.
- Gateway 8000 và frontend 3100 được dùng lại; không sửa .env/.env.local.
  Không sửa logic backend/gateway, không pull/commit/push/reset hoặc xóa volume.

Giữ nguyên lịch sử tiến độ bên dưới; kết quả ngày 27/11 không phải chạy lại ngày 29/11.


## Đơn hàng và hoàn tiền Admin — tích hợp 4 giai đoạn (2026-11-27)

Backend `main/b55266b`, frontend `feat/admin-interface/74f8d82`; giữ mọi thay đổi local.
Đã đối chiếu Swagger Payment máy chủ với controller/service/DTO/security/gateway local.
Không đổi môi trường, nhánh, database hoặc nghiệp vụ backend; chỉ dùng localhost cho kiểm thử.

- Đủ 8 trạng thái đơn hàng, gồm CREATED, REFUND_PENDING, REFUNDED.
- Có 9 ánh xạ BFF → gateway trong module: danh sách/chi tiết, thống kê, danh sách/lịch sử
  hoàn tiền, yêu cầu hoàn tiền, xác nhận thủ công, giao dịch và hủy đơn. Thêm 7 API so với trước.
- Giữ UI → service → BFF → gateway, phiên ADMIN, bearer phía server, Origin/CSRF, schema
  request/response, ánh xạ phân trang/ID và lỗi. Không fallback mock trong real mode.
- POST không retry; client/BFF chặn gửi đồng thời cùng đơn. Backend chưa có idempotency
  key cho refund; không coi khóa trong bộ nhớ là chống trùng bền vững.
- Unit: 76 file / 499 test PASS (trước: 74 / 430). Contract lint PASS với 4 warning cũ;
  typecheck, lint (10 warning cũ) và production build PASS.
- HTTP local: 31 PASS, 0 FAIL. Hủy đơn VietQR test mới chưa thanh toán đã đọc lại đúng
  CANCELLED; tài khoản thường, thiếu CSRF, DTO và trạng thái sai bị từ chối.
- PASS: Playwright chạy tách lượt: 1 hồi quy Admin thật (CRUD vị trí/reload/375px) và 2 kiểm tra mới. Trong 2 kiểm tra mới, 1 đọc đơn hàng/hoàn tiền/giao dịch thật và reload/1280px/375px; 1 mô phỏng UI xác nhận hoàn tiền, chặn gửi trùng và checkbox chứng từ, chặn toàn bộ request tài chính. Mô phỏng không được tính là hoàn tiền backend thật thành công.
- PASS: kiểm tra lại 13/13 HTTP hồi quy Admin qua gateway/BFF thật, chạy tuần tự sau Playwright; không còn lỗi rate limit trong lượt cuối.
- BLOCKED nghiệm thu ghi tài chính thành công: thiếu đơn PAID sandbox và chứng từ chuyển
  khoản hoàn thủ công. Chưa có dữ liệu thật cho CREATED/REFUND_PENDING/REFUNDED hoặc lịch sử
  hoàn tiền/giao dịch không rỗng; các bộ lọc đã chạy thật, render/mapping có unit/UI mô phỏng.
- Đã sửa các giới hạn cũ về trạng thái đơn và màn chỉ đọc ghi trong lịch sử bên dưới.
  Users/jobs và blocker AI vẫn giữ nguyên, không phát triển trong đợt này.

Chi tiết API, nghiệp vụ, kiểm thử và hướng dẫn thủ công: [Đơn hàng và hoàn tiền](admin-orders-refunds.md).
Giữ nguyên toàn bộ lịch sử tiến độ bên dưới.

## Khôi phục Docker Compose và admin local — frontend 3100 (2026-11-27)

### Nguyên nhân và chế độ chạy đã xác minh

Backend vẫn ở `main/b55266b`; frontend ở `feat/admin-interface/74f8d82`.
Không chuyển nhánh, pull, commit hoặc push; giữ các thay đổi local đã có.
`.env` ở đúng root backend và được Compose đọc. Các biến bắt buộc của stack
đầy đủ thực sự vắng trong file, không phải lỗi vị trí file. Không có override
Process/User/Machine cho năm biến được kiểm tra hoặc COMPOSE_FILE.
Compose interpolate toàn bộ cấu hình trước khi thực hiện config/up/ps/logs;
vì thế cả lệnh chỉ đọc cũng lỗi khi mặc định chọn stack đầy đủ có AI.

Đã dùng cấu hình `docker-compose.admin.yml` có sẵn trong workspace và được README
hướng dẫn, chạy riêng với tên project `talentai-admin`; không merge thêm full/infra.
Root `.env` đặt `COMPOSE_FILE=docker-compose.admin.yml`, nên các lệnh Compose mặc
định dùng bộ admin này. Các ràng buộc bắt buộc trong full Compose được giữ nguyên.
Không coi bộ admin là toàn bộ nền tảng TalentAI đã hoạt động.

### Cấu hình và file đã sửa

Đã sao lưu `.env` trước khi sửa, giữ nguyên các khóa không liên quan.
Các khóa thay đổi/bổ sung, không công bố giá trị bí mật:

- `COMPOSE_FILE`: chọn Compose admin local.
- `FRONTEND_URL`: chuyển sang `http://localhost:3100` cho gateway/auth.
- `JOBS_GRPC_SERVICE_TOKEN`: khôi phục từ `.env.backup`, kiểm tra chiều dài hợp lệ.
- `MATCHING_SERVICE_TOKEN`: tạo ngẫu nhiên cho xác thực gRPC nội bộ do dự án tự quản;
  các caller/receiver full-stack dùng cùng biến root. Bộ admin không bật các client này.
- `AI_SERVER_URL`: lấy đúng URL có sẵn trong `.env.example`; thử HEAD từ gateway
  container trả 405, xác nhận truy cập mạng. Không gửi CV/JD hoặc token tới AI.

Chưa điền `MATCHING_DB_PASSWORD`: chưa có thông tin xác thực database Matching để
đối chiếu, không đổi mật khẩu hoặc khởi tạo lại database. Chưa có `AI_SERVER_TOKEN`
do đội AI cấp. Full Compose gọi rõ `-f docker-compose.yml` vẫn BLOCKED bởi hai biến
này; không dùng giá trị giả để vượt validation.

`docker-compose.admin.yml` và `scripts/prepare-admin-config.py`: health probe Kafka
dùng heap riêng 16–64 MB, timeout/interval 30 giây, startup grace 60 giây. Probe cũ
thừa hưởng heap broker 384 MB trong container 512 MB và thường timeout; probe mới
thực sự gọi Kafka topics API, đã có nhiều lần ExitCode 0 liên tiếp.
`scripts/start-admin.ps1` chờ healthchecks khi up. README đổi hướng dẫn frontend
sang 3100 và giải thích Compose mặc định. `.gitignore` thêm `.env.backup-*` để bảo
vệ cả file sao lưu có timestamp đã tồn tại trước đợt này.

Frontend `.env.local` đã đúng: BACKEND_API_URL là `http://localhost:8000/api/v1`,
DATA_MODE=mock; ADMIN_DATA_MODE, COMPANY_DATA_MODE, ADMIN_CATALOG_DATA_MODE và
JOB_DATA_MODE vẫn real. Không ghi đè file này, không cài lại dependencies.
Node 24.15.0, npm 11.12.1; dùng dependencies đã cài.

### Trạng thái backend/frontend

Đã build lại JAR/image bằng script hiện có và chạy `docker compose up -d --build
--wait`. Cả bảy container running/healthy; không chỉ dựa vào trạng thái Running.

| Service | Cổng trong container | Công bố trên host | Kết quả |
| --- | --- | --- | --- |
| api-gateway | 3000 | 127.0.0.1:8000 | Healthy; /health HTTP 200 |
| auth-service | 3001 | Không | Healthy; gateway → auth health 200; login/admin role thật đạt |
| company-service | 3003 | Không | Healthy; gateway → company health 200 |
| job-posting-service | 3004 | Không | Healthy; gateway → jobs health 200 |
| payment-service | 3008 | Không | Healthy; gateway → payment health 200 |
| redis | 6379 | Không | Healthy |
| kafka | 9092 | Không | Healthy; topics API probe thành công |

Bốn kết nối database Auth/Company/Jobs/Payment hiện có đều CONNECTED, xác minh
bằng JDBC chỉ đọc và API/health của service. Không tạo lại database hoặc volume.
Frontend Next.js đang chạy ở `http://localhost:3100/admin/login`; tiến trình được
giữ chạy sau kiểm tra. Test-NetConnection: 3100=true, 8000=true, 3000=false;
host 3000 không phải gateway của cấu hình này.

### Kết quả kiểm thử

- PASS: Docker info (Linux Engine), Compose config --quiet, config --services,
  build/up --wait, ps, đọc logs đã che bí mật và health/kết nối liên container.
- PASS: script `check-admin-integration.py --gateway http://localhost:8000
  --frontend http://localhost:3100` với gateway/BFF thật và tài khoản dev admin riêng.
- PASS: 13 kiểm tra HTTP chỉ đọc, không fallback mock: đăng nhập/ADMIN; capability
  real; Dashboard/biểu đồ; doanh nghiệp/chi tiết/tài liệu; báo cáo/chi tiết; danh mục
  vị trí/ngành/kỹ năng; đơn hàng/danh sách/chi tiết; audit; đăng xuất phiên test.
  Đối chiếu ID, tổng số và dữ liệu chi tiết giữa BFF với gateway thật.
- PASS: `typecheck`; `lint` 0 lỗi, 10 warning có sẵn; unit 74 file / 430 test.
  Các biến mock của unit chỉ đặt trong tiến trình test, không sửa `.env.local`.
- PASS: Playwright backend thật, 1 test; login/screens, CRUD vị trí test, reload
  sau ghi, cleanup và viewport 1280/375. Không trace/video hoặc ghi mật khẩu ra log.
- BLOCKED: stack đầy đủ có AI, thiếu MATCHING_DB_PASSWORD và AI_SERVER_TOKEN.
- NOT RUN: AI scoring thật, database Matching và Profile/Application/Notification/
  Subscription trong chế độ admin này. URL AI reachable không chứng minh AI scoring.

Giữ nguyên các giới hạn nghiệp vụ đã ghi trước: chưa có API quản trị users/jobs;
schema đơn hàng chưa nhận đủ trạng thái hoàn tiền và BFF xem file chưa hỗ trợ WebP.
Không sửa các logic đó trong đợt khôi phục môi trường. Các luồng thanh toán/hoàn tiền
và thao tác ghi lên dữ liệu người dùng thực không được thử.

### Lệnh khởi động lại đã xác minh

Backend, sau khi Docker Desktop chạy:

```powershell
cd 'E:\PBL_Backend\BE_TALENT_AI'
docker info
docker compose --env-file .env config --quiet
.\scripts\start-admin.ps1 -SkipBuild
docker compose ps
docker compose logs --tail=100
```

Khi thay đổi source backend, dùng `.\scripts\start-admin.ps1` không có SkipBuild
để package JAR trước khi build image. Không dùng Docker build riêng với JAR cũ.

Frontend, trong terminal riêng khi cổng 3100 chưa có server:

```powershell
cd 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
npm.cmd run dev -- --port 3100
```


## Quản lý người dùng — đối chiếu sau cập nhật backend (2026-11-27)

**Trạng thái: BLOCKED — chưa tích hợp API thật cho `/admin/users`.**
Kết quả nghiệm thu admin ngày 2026-11-26 bên dưới là lịch sử của các luồng khác;
không phải bằng chứng quản lý người dùng đã chạy với backend thật.

### Phiên bản và phạm vi kiểm tra

- Backend: nhánh `main`, commit `b55266b05a4f1e03f49931c9a90cf6b2409aeb70`.
  Đã kiểm tra remote: `origin/main` vẫn cùng commit; `develop` ở `cedc544`,
  `feature/auth-service` ở `e9c7a5f`, chưa có controller quản lý người dùng.
- Frontend: nhánh `feat/admin-interface`, commit
  `74f8d82b4a431acb3015491f09a1bd7193afc0f6`, có các thay đổi local tích hợp admin
  đang làm dở. Giữ nguyên giao diện, adapter và toàn bộ phần việc có sẵn.
- Đã đối chiếu controller, DTO, service, repository, security của auth-service,
  tìm thêm theo nghiệp vụ trong các service khác, route gateway, contract BFF,
  `features/admin/services/users.ts`, bộ lọc và các màn danh sách/chi tiết.

### API thực tế và các phần chưa được triển khai

`AuthController` hiện chỉ có các API xác thực, tài khoản hiện tại và kiểm tra quyền.
`GET /api/v1/auth/me` và `PATCH /api/v1/auth/me` lấy ID từ principal; không nhận ID
người dùng bất kỳ. `UpdateMeRequest` chỉ cho sửa họ tên, điện thoại và địa chỉ,
không nhận vai trò hoặc trạng thái tài khoản. `/auth/admin-dashboard` kiểm tra
quyền ADMIN, không cung cấp danh sách hay số liệu quản lý người dùng.

`UserResponse` đã có ID, email, displayName, roles, permissions và trạng thái
ACTIVE/DISABLED, nhưng chưa có endpoint list/detail quản trị trả dữ liệu này.
`UserRepository` có findByEmail/existsByEmail bên cạnh JpaRepository; chưa có
controller/service tìm kiếm, lọc hoặc phân trang người dùng. Quyền `user:manage`,
enum DISABLED và helper `TokenBlacklistService.blacklistUser()` không thay thế
API khóa/mở khóa; chưa tìm thấy controller gọi helper này.

| Chức năng | Frontend/BFF contract | Backend qua gateway | Tích hợp thật |
| --- | --- | --- | --- |
| Danh sách | GET `/api/bff/admin/users` | Chưa có endpoint phù hợp | BLOCKED |
| Tìm kiếm | Contract có `q`; UI đang lọc tên/email trên dữ liệu đã tải | Chưa có API tìm kiếm | BLOCKED |
| Lọc | Contract có role/status/ngày; UI lọc candidate/recruiter và active/locked | Chưa có API lọc | BLOCKED |
| Phân trang | Contract page/pageSize; service tải các trang rồi UI chia trang | Chưa có API danh sách phân trang | BLOCKED |
| Chi tiết | GET `/api/bff/admin/users/{userId}` | Chưa có API admin đọc tài khoản bất kỳ | BLOCKED |
| Khóa | POST `/api/bff/admin/users/{userId}/lock`, body `{reason}` | Chưa có API khóa | BLOCKED |
| Mở khóa | POST `/api/bff/admin/users/{userId}/unlock`, body `{note}` | Chưa có API mở khóa | BLOCKED |
| Lịch sử | GET `/api/bff/admin/users/{userId}/activity` | Chưa có API tương ứng | BLOCKED |
| Đổi quyền/xóa | Contract có PUT role và DELETE user | Chưa có API tương ứng | BLOCKED |

Gateway có prefix `/api/v1/auth` và `/api/v1/me`, chưa có route quản lý người dùng.
Không bổ sung route tới endpoint chưa tồn tại và không dùng `/auth/me` làm chi tiết
người dùng khác. Khi có endpoint thật, BFF cần xác nhận ánh xạ displayName/fullName,
roles/role, DISABLED/locked, page/size và định dạng lỗi theo contract đã triển khai;
chưa tự suy đoán payload hoặc cơ chế khóa, mở khóa và thu hồi phiên.

### Bảo vệ hiện có và kiểm thử lần này

Giữ `DATA_MODE=mock`, `ADMIN_DATA_MODE=real` cùng các cờ feature hiện tại.
`admin/integration` đánh dấu users là unavailable; admin shell thông báo thiếu API.
BFF kiểm tra phiên/ADMIN và CSRF, rồi trả SERVICE_UNAVAILABLE cho chức năng chưa
hỗ trợ; không rơi xuống mock và không báo ghi thành công giả.

- `npm.cmd run typecheck`: PASS.
- `npm.cmd run lint`: PASS, 0 lỗi và 10 warning có sẵn ngoài phần người dùng.
- `npm.cmd run test -- --maxWorkers=1`: PASS, 74 file / 430 test.
  Unit `admin-users.test.ts` kiểm tra mock CRUD/filter/access; unit
  `admin-integration-service.test.ts` kiểm tra chế độ real không rơi xuống mock,
  session, role và CSRF bằng upstream giả lập. Đây là unit/mock, không phải
  nghiệm thu backend thật.
- Local preflight: cổng gateway 8000 và frontend 3000 không kết nối được;
  Docker Desktop Linux daemon pipe không tồn tại. Chưa chạy kiểm thử HTTP/E2E thật
  và chưa thử khóa/mở khóa, tải lại hoặc đăng nhập lại tài khoản test.
- Blocker độc lập: kể cả khởi động môi trường, vẫn cần backend có controller
  danh sách/tìm kiếm/lọc/phân trang/chi tiết/khóa/mở khóa. Chưa sửa API hoặc giao diện;
  contract không đổi nên không sinh lại generated types.

### Hướng tiếp theo

Đối chiếu nhánh/commit/PR chứa controller quản lý người dùng với đội backend.
Sau khi có mã thực thi, xác nhận quyền ADMIN, quy tắc bảo vệ tài khoản, thu hồi
phiên và request/response. Nối qua BFF theo thứ tự danh sách/tìm kiếm/lọc/phân trang
→ chi tiết → khóa/mở khóa; dùng candidate/recruiter test riêng, đọc lại sau tải
lại và xác nhận tài khoản thường bị 403. Không tự tạo API mới trong đợt công việc này.


## Nghiệm thu tích hợp admin qua gateway thật (2026-11-26)

Môi trường local: frontend `http://localhost:3000`, gateway
`http://localhost:8000/api/v1`, Swagger `http://localhost:8000/docs/`.
Giữ `DATA_MODE=mock`; bật `ADMIN_DATA_MODE=real`, `COMPANY_DATA_MODE=real`,
`ADMIN_CATALOG_DATA_MODE=real` (cấu hình `JOB_DATA_MODE=real` có sẵn được giữ).
`BACKEND_TIMEOUT_MS=20000` chỉ dành cho cấu hình local đang dùng database remote;
không đặt biến này thì mỗi adapter giữ timeout mặc định. Không tự retry thao tác ghi.

| Màn/luồng | Kết quả thực tế |
| --- | --- |
| Đăng nhập ADMIN | Gateway và BFF thật; kiểm tra phiên/role, CSRF và đăng xuất. |
| Doanh nghiệp | Danh sách, chi tiết ghép tài liệu; từ chối doanh nghiệp test rồi GET lại đúng REJECTED. |
| Tài liệu doanh nghiệp | Upload ảnh test, đọc byte thực qua BFF, duyệt/từ chối và GET lại; xóa metadata test bằng API recruiter. |
| Báo cáo vi phạm | Danh sách/chi tiết; INVESTIGATING → RESOLVED và INVESTIGATING → DISMISSED, ghi chú được xác nhận lại ở gateway. |
| Vị trí việc làm | CRUD BFF thật; đọc lại sau cập nhật, DELETE 204 rồi gateway GET 404. Trình duyệt cũng kiểm tra reload sau tạo/sửa/xóa. |
| Ngành nghề | CRUD BFF thật; kiểm tra trùng tên, CSRF, đọc lại và xóa test; ID số chuyển thành chuỗi. |
| Kỹ năng | CRUD BFF thật; đọc lại tại gateway và xóa test. Chỉ gửi `skillName` theo DTO backend. |
| Dashboard và nhật ký | Tổng công ty, PENDING, tin ACTIVE công khai, báo cáo PENDING, doanh thu PAID; biểu đồ ngày tạo công ty; audit admin của company-service. |
| Đơn hàng | Danh sách/phân trang/lọc 5 trạng thái và chi tiết thật. Đơn test VietQR chưa thanh toán đã được hủy qua API recruiter và đọc lại CANCELLED; không mở link trả tiền hoặc gửi webhook. |
| Quyền | Candidate và recruiter bị 403 ở cả gateway API admin và BFF; thao tác ghi thiếu CSRF bị 403. |

Playwright thật đã pass với một browser context riêng: login, Dashboard, doanh
nghiệp/chi tiết, báo cáo, đơn hàng, các màn bị chặn và CRUD vị trí. Đã kiểm tra
1280px/375px, không cuộn ngang toàn trang; bảng rộng cuộn trong container. Ảnh nằm
trong `test-results/admin-real/` (Git-ignored). Không ghi trace/video/ảnh form login;
test dọn giá trị form trước ARIA error-context khi lỗi. Không đưa credentials vào báo cáo.

### Phần còn thiếu hoặc chưa có điều kiện nghiệm thu

- Backend không có controller quản trị user tương ứng contract BFF:
  `GET /admin/users`, `GET/DELETE /admin/users/{userId}`, `POST .../lock`,
  `POST .../unlock`, `PUT .../role`, `GET .../activity`.
- Backend không có controller quản trị tin tương ứng `GET /admin/jobs`,
  `GET/DELETE /admin/jobs/{jobId}`, `POST .../approve|reject|hide|lock|restore`.
  `GET /api/v1/jobs` chỉ trả ACTIVE; không dùng làm danh sách kiểm duyệt.
- Thiếu API quản trị địa điểm, system logs/anomalies, thống kê ứng tuyển,
  tuyển dụng và tài nguyên hệ thống. Khi admin real được bật, BFF trả 503 cho
  phần chưa hỗ trợ; giao diện giải thích thiếu API và không dựng bảng mock.
- Chưa nghiệm thu duyệt công ty VERIFIED/tra cứu MST vì fixture dùng mã DEMO
  và ảnh giả lập, không có hồ sơ pháp lý thật. Document verification đã được
  nghiệm thu riêng. Chưa có API đình chỉ/khôi phục công ty hoặc lưu lý do cấp công ty.
- Ngành/kỹ năng chưa có trạng thái bật/tắt, bí danh hoặc liên kết cha theo API
  hiện tại; BFF từ chối trường không được lưu, UI chỉ mở trường được hỗ trợ.
  Số sử dụng của ngành là số công ty liên kết, không suy diễn số job/profile.
- Đơn hàng là màn chỉ đọc; chưa nối đối soát thủ công, quyền lợi gói hoặc lịch
  sử giao dịch vào UI. Chưa kiểm thử thanh toán tiền thật, callback hoặc hoàn tiền.
- Swagger Auth/Company đọc được; Swagger Jobs/Payment có lượt 503. REST của
  hai dịch vụ vẫn được kiểm tra qua gateway và đối chiếu DTO/security mã nguồn.
- Tài khoản test, công ty, báo cáo và đơn CANCELLED được giữ để chạy lại vì
  thiếu API xóa tương ứng; credentials/ID ở backend `.env.admin-test.local` được
  Git-ignore. Catalog test đã xóa. API xóa document chỉ xóa metadata, asset ảnh
  test Cloudinary có thể còn trong storage.

### Sửa lỗi backend trong đợt tích hợp

- Upload lỗi không còn lưu URL Cloudinary demo và trả thành công giả; trả 503,
  không ghi document/audit thành công. Có test cho lỗi provider, thiếu URL và upload đúng.
  Giới hạn multipart đã đồng bộ với service/contract: tệp 10 MB, request 12 MB;
  chưa nghiệm thu upload tệp sát giới hạn dung lượng trên storage thật.
- INSERT outbox bổ sung `aggregate_type` đúng schema có sẵn; trước đó từ chối
  công ty/xóa ngành rollback do NOT NULL. Không thay quy tắc chuyển trạng thái.
- Đếm công ty theo ngành bằng truy vấn tổng hợp, giảm N+1 khi lấy danh sách ngành.
- Sequence ngành trong database dev đã được đưa từ 45 lên 62 theo MAX ID có sẵn;
  không sửa bản ghi hiện hữu. Utility `scripts/RepairIndustrySequence.java` mặc
  định chỉ đọc, `--apply` chỉ tiến bộ đếm khi bị tụt và khóa bảng lúc kiểm tra.

### Kiểm tra mã nguồn và cách chạy lại

- Frontend: `gen:api`, `contract:lint`, `typecheck`, `lint`, `test`, `build`.
  Contract có 4 warning cũ; lint có 10 warning cũ, không có lỗi. Unit: 74 file,
  430 test pass. Generated types chỉ sinh bằng `npm run gen:api`.
- Backend company-service: 7 test liên quan storage/outbox/ngành pass.
- Playwright thật: `TALENTAI_ADMIN_ENV_FILE` trỏ tới file credentials backend,
  rồi `npm.cmd run test:admin-real` trong frontend. Không truyền mật khẩu trên CLI.
- Chạy backend: `powershell -NoProfile -File scripts/start-admin.ps1 -SkipBuild`.
  Chạy frontend: `npm.cmd run dev -- --port 3000`.
- Chạy HTTP thật trong backend: `python scripts/check-admin-flows.py --write-test`.
  Script tiếp tục các luồng khác khi lỗi, báo PASS/BLOCKED/FAIL, lưu kết quả không
  chứa token/password vào `tmp/admin-flow-results.json`.
- Máy hiện có khoảng 8 GB RAM; chạy kiểm tra build/unit và trình duyệt thật tuần
  tự để tránh paging/timeout do Docker + dev compiler + test workers cùng chạy.

### File chính được thay đổi

Backend: README; `scripts/configure-admin-frontend.ps1`, `check-admin-flows.py`,
`RepairIndustrySequence.java`; company-service `CompanyDocumentService`,
`CompanyEventOutbox`, `IndustryService`, `CompanyRepository`;
`CompanyDocumentController`, `GlobalExceptionHandler`, `application.yaml`; test
`CompanyDocumentStorageTests`, `IndustryDeletionEventTests`,
`CompanyVerificationEventTests`, `IndustryUsageTests`.

Frontend: `.env.example`, `.env.local` (ignored), README, file này,
`contracts/openapi.yaml`, hai ví dụ admin, generated schema; `src/lib/env.ts`;
BFF `handler.ts`, `auth/backend.ts`, `admin/{integration,catalog,orders,dashboard,
job-categories,company-verification,violation-reports}-service.ts`,
`admin/admin-payments-demo.ts`; admin shell/catalog/order component,
hook `use-admin-integration`, schema/service integration + orders, query keys,
content messages; ba unit test admin integration/catalog/orders và cập nhật test
Dashboard; `playwright.admin-real.config.ts`, `tests/integration/admin-real.spec.ts`,
`playwright.config.ts`, script test trong package.json.

Các thay đổi đang có từ trước ở test candidate-detail, architecture, job categories,
docs và backend đã được giữ. Không commit/push, thêm thư viện hoặc gộp hai repo.


## Kiểm tra môi trường admin local (2026-11-26)

Frontend chạy tại `http://localhost:3000`, BFF gọi gateway backend tại
`http://localhost:8000/api/v1`. File frontend `.env.local` bật
`COMPANY_DATA_MODE=real`, `JOB_DATA_MODE=real`, `ADMIN_CATALOG_DATA_MODE=real`;
`DATA_MODE=mock` giữ các phần chưa tích hợp. Backend chạy bằng
`docker-compose.admin.yml`; hướng dẫn và script khởi động nằm trong README backend.

Backend có profile `local-admin` chỉ bật trong cấu hình admin local. Profile tạo
một tài khoản dev riêng từ `.env.admin.local` ở repo backend, không đổi tài khoản
hoặc mật khẩu admin demo của nhóm. Không đưa nội dung file này vào Git.

Đã kiểm tra bằng HTTP thật: đăng nhập backend và BFF, kiểm tra role admin,
đọc công ty, danh mục vị trí/ngành cha, overview và audit. Đã tạo, đọc lại qua danh
sách, sửa và xóa một vị trí test qua BFF; xác nhận bản ghi đã bị xóa ở backend.
Mutation thiếu CSRF trả 403. Đăng xuất BFF và backend thành công.
Contract danh mục không có GET chi tiết từng mục; BFF trả 405 cho phương thức đó.

TypeScript và lint đã pass (lint còn 10 warning); 416 unit test frontend pass.
Hai test candidate-detail đã bỏ giả định điểm AI cứng để kiểm tra điểm không bị
thay đổi, và test ESLint có timeout riêng cho lần tải plugin đầu trên Windows.
Các phần admin dùng mock và các giới hạn nghiệp vụ trong các mục dưới vẫn còn;
kiểm tra này không xác nhận upload/duyệt tài liệu hoặc thanh toán qua nhà cung cấp.


## Dọn source và chuẩn bị review (2026-12-01)

Về lỗi 429/503 và React #441: xem [chẩn đoán gateway](gateway-rate-limits.md).
Gateway thật đã xác nhận quota IP 100/phút bị cạn; BFF giữ đúng 429/Retry-After,
giảm prefetch và đọc công khai trùng, guard xử lý gián đoạn trong lúc render.
Frontend không tự thay hạn mức hoặc khởi động lại gateway backend.

Đã bỏ `/auth/me` ở proxy và bỏ `/me` chuẩn bị trước mỗi mutation phía client.
Proxy chỉ refresh khi thiếu access cookie. Guard/BFF vẫn xác thực thật và kiểm
tra quyền; không dùng cookie/CSRF như bằng chứng danh tính. GET CSRF báo thiếu
access cookie để client refresh trước khi ghi; request ghi không tự phát lại.
Production E2E đo request render `/recruiter/jobs` chỉ có 1 lần gọi `/auth/me`;
token giả vẫn bị guard/BFF từ chối, refresh khi thiếu access cookie vẫn hoạt động.

Đã bỏ component/helper cũ không còn vào luồng chạy, gom màn quản lý/chi tiết tin
về `features/jobs/components/recruiter`, tách query thống kê khỏi UI và chuyển
thuật toán thống kê mock về BFF. Gỡ 8 dependency không dùng, bật kiểm tra biến/import
thừa bằng TypeScript. Xem [bản đồ code để review](code-review-guide.md) và chạy
`npm run audit:source` để kiểm kê lại; công cụ không tự xóa file.

Thống kê recruiter có contract, service frontend và BFF mock; chưa có adapter
backend thật được nghiệm thu. Luồng ứng viên cũ còn nơi dùng nên giữ tương thích
song song với luồng `job-applications` mới.

## Hiển thị ảnh ứng viên ở phía nhà tuyển dụng (2026-12-01)

Các ô ảnh ứng viên dùng URL ảnh và fallback chữ viết tắt khi thiếu/tải lỗi.
Contract BFF `JobApplicant` thêm `avatarUrl` tùy chọn, lấy từ `applicantSnapshot`
khi upstream cung cấp; không gọi thêm API hồ sơ riêng cho từng ứng viên.
Mock đồng bộ ảnh sau tải lên/xóa; media chỉ chia sẻ ảnh đại diện hiện tại với
nhà tuyển dụng có hồ sơ ứng tuyển thuộc doanh nghiệp mình, không chia sẻ tệp
đính kèm hoặc CV. Backend không trả URL ảnh thì giao diện vẫn dùng fallback.

## Đồng bộ ảnh đại diện nhà tuyển dụng (2026-12-01)

Trong mock mode, `GET /me` vẫn xác thực qua Java rồi gộp riêng các trường hồ sơ
đã sửa trong workspace. Ảnh vừa tải lên/xóa không bị hồ sơ xác thực cũ ghi đè
khi tải lại trang. Không lấy ID, email, quyền hoặc trạng thái từ dữ liệu ghi đè;
real mode tiếp tục dùng phản hồi upstream. Upload thiếu URL ảnh hợp lệ bị coi là
lỗi; các mutation tài khoản hủy lượt đọc cũ trước khi ghi cache mới.

## Chia sẻ tin công khai và thông báo thao tác (2026-12-01)

Nút chia sẻ trong chi tiết tin của nhà tuyển dụng chỉ sao chép `/jobs/{id}` khi
tin đang tuyển, chưa hết hạn và endpoint công khai xác nhận còn hiển thị tại lúc
bấm. Không sao chép URL quản lý; lỗi kiểm tra hoặc clipboard dùng toast có sẵn.

Các kết quả thao tác quản lý tin, hồ sơ ứng viên, phỏng vấn, AI, công ty, thanh
toán và thông báo dùng `useToast`/`ActionFeedback`, xuất hiện ở góc phải dưới.
Validation theo trường và trạng thái tải dữ liệu có nút thử lại vẫn ở tại chỗ.
Kiểm tra tập trung: 12 unit test chia sẻ và một ca Chromium trên bản production
cho link công khai, tin bị gỡ, clipboard lỗi, tạm dừng và vị trí toast/bố cục.

## Giảm request xác thực và thống kê tin tuyển dụng (2026-12-01)

`GET /recruiter/jobs/counts` trả tổng số tin và số lượng theo 5 trạng thái. Giao
diện dùng một query theo tài khoản, lưu kết quả 60 giây và dùng cùng prefix
invalidation với danh sách tin để tự cập nhật sau tạo/sửa/xóa/chuyển trạng thái.
Không lấy CSRF trước các GET danh sách, chi tiết và danh mục tin tuyển dụng.

BFF thật xác thực một lần rồi tổng hợp 5 truy vấn metadata (`size=1`) từ API tin
hiện có, không gọi lại API công ty cho từng số đếm. Đây là endpoint tổng hợp của
BFF, chưa phải API thống kê duy nhất tại Java. Mock đếm từ workspace hiện tại,
loại tin đã xóa và tin của doanh nghiệp khác; lỗi API không được đổi thành số 0.

Xác minh `/auth/me` được memoize bằng React `cache` theo backend và access token
trong cùng lượt render Server Component, giúp các guard dùng lại kết quả đã xác
minh. Proxy và request BFF mới vẫn xác thực lại; không lưu danh tính/quyền xuyên
request. Gộp các lần gọi đang chạy đồng thời vẫn được giữ nguyên.

Kiểm tra: 52 unit test liên quan, contract lint và build đạt. Một ca Chromium trên
bản production xác nhận tối đa 2 lần đọc profile cho proxy + render, quyền đổi ở
request sau được kiểm tra lại, và chỉ một API counts khi mở trang/đổi bộ lọc.

## Chỉnh sửa hồ sơ công ty (2026-11-30)

Trang thông tin công ty chọn một lĩnh vực hoạt động và nhập `companySize` bằng số
nhân viên, khớp API upsert hiện tại. Không gửi khoảng `size` hoặc URL ảnh khi lưu
thông tin; logo/ảnh bìa dùng endpoint upload riêng. Mã số thuế và giới thiệu được
kiểm tra trước khi lưu, lỗi trường từ API hiển thị cạnh trường tương ứng. Lưu ảnh
không ghi đè dữ liệu biểu mẫu đang nhập; upload lỗi giữ ảnh cũ và có nút thử lại.

Đã gỡ nút xóa logo khỏi trang chỉnh sửa vì adapter thật hiện chưa hỗ trợ DELETE;
người dùng vẫn thay logo bằng ảnh mới. Mock PUT xóa website/số nhân viên khi bỏ
trống để khớp ngữ nghĩa upsert thật. Kiểm tra bằng dữ liệu và upstream giả lập;
không coi đây là xác nhận dịch vụ lưu trữ ảnh thật đã hoạt động.

## Auth — xác thực OTP trước khi đặt mật khẩu mới (2026-11-30)

Luồng khôi phục hiển thị 6 ô OTP, hỗ trợ dán/tự điền mã, gửi lại sau 60 giây và hủy.
`POST /auth/verify-otp` qua BFF gọi Java, chỉ mở form mật khẩu sau khi BE xác nhận.
Khi lưu, Java kiểm tra lại mã dùng một lần, hạn 5 phút; mã hết hạn quay về bước OTP.
OTP và email khôi phục chỉ giữ trong bộ nhớ; refresh phải xác thực lại. Reset thành công
xóa cookie đăng nhập của trình duyệt hiện tại. Auth luôn dùng Java, không thêm mock
runtime. Unit test dùng upstream giả và E2E giả lập phản hồi API; chưa nghiệm thu
việc gửi email và toàn bộ luồng trên môi trường backend đang triển khai.

Kiểm tra: contract lint hợp lệ (4 cảnh báo có sẵn), gen API, typecheck, lint (10 cảnh báo
có sẵn), build và 490 unit test pass; 3 E2E Chromium pass, đã xem ảnh OTP desktop/mobile.

## Đăng ký gói và thanh toán recruiter (2026-11-27)

Trang `/recruiter/payment-history` đã nối `GET /orders/my` qua BFF: đọc đơn của tài khoản, lọc 7 trạng thái, phân trang, làm mới và mở lại đơn đăng ký gói tại trang kết quả. BFF chuyển page 1-based sang Spring page 0-based, gửi sort `createdAt,desc` và xác thực recruiter. Mock liệt kê đơn đã tạo trong bộ nhớ, không chèn lịch sử giả. Có loading/empty/error/retry, bố cục mobile và URL giữ bộ lọc/trang. Xem `docs/payment-history-integration.md`.

Trang `/recruiter/pricing` bổ sung xác nhận gói/giá, VietQR mặc định (bỏ `paymentMethod`), MoMo và ZaloPay. FE tạo đơn bằng `POST /orders` của Payment Service; không tự tạo subscription trả phí. BFF kiểm tra recruiter, CSRF, callback, chuyển tiếp idempotency key và không nhận giá từ client. Route `/recruiter/billing/result` đọc trạng thái API, polling tối đa 30 lần, hỗ trợ hủy và các trạng thái thanh toán. Sau `PAID`, kiểm tra `/subscriptions/me` tối đa 10 lần; backend xử lý event `payment.completed`. Mock có trạng thái theo user; toàn luồng dùng `SUBSCRIPTION_DATA_MODE`. Chưa nghiệm thu cổng thanh toán và Kafka thật. Xem [báo cáo, file thay đổi và cách test](subscription-payment-flow.md).

## Tổng quan admin qua API thật (2026-11-25)

Khi `COMPANY_DATA_MODE=real`, BFF tổng hợp `/admin/stats/overview` từ API
company-service (tổng công ty, công ty PENDING, báo cáo PENDING) và danh sách tin công khai ACTIVE
của job-service. Biểu đồ dùng ngày tạo từ danh sách công ty; nhật ký gần đây đọc
`/admin/audit-logs`. Không suy diễn số ứng viên, nhà tuyển dụng hoặc tin chờ duyệt
vì backend hiện chưa có API admin cho các chỉ số này; giao diện hiển thị dấu `—`.
Doanh thu lấy từ `GET /admin/orders/statistics` (tổng đơn PAID); nếu payment-service
chưa sẵn sàng thì ô này giữ dấu `—` mà không làm hỏng các chỉ số còn lại.

## Xác minh doanh nghiệp qua company-service (2026-11-24)

Onboarding yêu cầu một tài liệu pháp lý PDF/PNG/JPG tối đa 10 MB ở bước xác nhận.
BFF tải tài liệu qua `POST /recruiter/company/documents`, sau đó gọi
`POST /recruiter/company/verification` để chuyển công ty sang `PENDING`.
Trang hồ sơ recruiter hiển thị trạng thái từng tài liệu và cho phép gửi bổ sung.
Admin `/admin/companies` dùng danh sách công ty thật khi `COMPANY_DATA_MODE=real`;
chi tiết dùng `GET /admin/companies/{companyId}` và `GET /admin/companies/{companyId}/documents`.
Admin có thể tra cứu MST, xem tài liệu, duyệt/từ chối
từng tài liệu, rồi xác minh hoặc từ chối công ty. BFF chỉ cho xác minh khi có tài liệu
đã duyệt, không còn tài liệu chờ và kết quả tra cứu MST khớp, đang hoạt động.
Backend hỗ trợ quyết định công ty `VERIFIED`/`REJECTED`. Đình chỉ và khôi phục
dùng API riêng theo trạng thái hoạt động. Backend chưa lưu lý do từ chối
ở cấp công ty; lý do từ chối từng tài liệu được lưu qua API tài liệu.

Đã kiểm thử BFF bằng phản hồi theo Swagger. Chưa nghiệm thu toàn bộ luồng với tài khoản
recruiter và admin thật; cần chạy thử upload và xét duyệt trên môi trường tích hợp.

## Admin — vị trí việc làm (2026-11-24)

Tab “Vị trí việc làm” trong `/admin/catalog` dùng BFF nối tới `GET/POST /api/v1/admin/job-categories`
và `PUT/DELETE /api/v1/admin/job-categories/{id}` khi `ADMIN_CATALOG_DATA_MODE=real`.
Danh sách ngành cha lấy từ `GET /api/v1/industries`; vị trí có thể không chọn ngành, và khi sửa
BFF gửi `industryId: null` để bỏ ngành. BFF kiểm tra vai trò admin và CSRF, chuyển ID số của Java
thành chuỗi trong contract frontend, đổi phân trang Java từ 0 sang 1, và không lộ lỗi thô.
`DATA_MODE=mock` vẫn giữ mock danh mục khi không bật cờ riêng. Các tab danh mục khác hiện chỉ có mock.
Chưa nghiệm thu thao tác CRUD bằng tài khoản admin thật; unit test của BFF đã kiểm tra ánh xạ và lỗi.

## Auth — đăng xuất và khôi phục mật khẩu (2026-11-22)

Menu ứng viên/nhà tuyển dụng đăng xuất trực tiếp về `/login`, không còn màn hình xác nhận.
`/logout` cũ tự gửi yêu cầu thu hồi phiên và có nút thử lại nếu lỗi. Hai trang
`/forgot-password` yêu cầu mã OTP, `/reset-password` cho nhập mã và mật khẩu mới.
BFF gửi mã trong trường `token` tới `/auth/reset-password`; backend kiểm tra mã khi lưu.
Chưa nghiệm thu email OTP và API trên backend thật.

## Cấu hình gateway hiện tại (2026-11-21)

BFF dùng duy nhất `BACKEND_API_URL=http://localhost:3000/api/v1` cho mọi request thật,
kể cả auth và thông báo. Các biến `*_API_URL` riêng từng service trong ghi chú lịch sử
bên dưới không còn được dùng. Frontend mặc định chạy ở `http://localhost:3000`;
gateway phải chuyển sang cổng host khác và cập nhật `BACKEND_API_URL` để chạy đồng thời.
Chế độ mock/real theo từng nhóm vẫn được giữ.

## Candidate — theo dõi hồ sơ ứng tuyển qua application-service (2026-11-17)

Trang `/candidate/applications` hiện dùng BFF `/candidate/application-tracking` để đọc danh sách,
chi tiết và lịch sử trạng thái từ GET `/api/v1/applications`, `/{id}` và `/{id}/history` của
application-service cổng 3005 khi `APPLICATION_DATA_MODE=real`. Backend phân trang từ 0;
BFF trả trang từ 1 và giữ đủ 8 trạng thái backend. Chỉ hiển thị tiêu đề/công ty nếu có trong
`jobSnapshot`, không ghép dữ liệu minh họa hoặc lộ snapshot cá nhân. Trang có lọc trạng thái,
phân trang, làm mới, loading/empty/error và xem lịch sử. Chưa có tìm kiếm/sắp xếp phía backend.

Application-service chưa có API lịch phỏng vấn candidate; trang real không hiển thị lịch mock.
Mock cũ của `/applications` và `/candidate/interviews` giữ cho các luồng chưa chuyển real;
BFF tracking mới có mock tương ứng để chạy E2E. Test unit với phản hồi Swagger đã pass;
GET tracking real trả 200/danh sách rỗng với tài khoản candidate mới. E2E tạo hồ sơ thật
chưa tới bước POST vì profile-service trả 403 FORBIDDEN khi upload CV của tài khoản test.
Cần kiểm tra quyền CV ở backend rồi chạy lại để nghiệm thu danh sách có hồ sơ thật.
Xem `docs/candidate-application-tracking.md`. Ghi chú `/candidate/applications` ở bảng cũ bên dưới
mô tả màn hình mock trước thay đổi này.

## Admin — Thống kê và báo cáo (2026-11-08)

Đã triển khai giao diện `/admin/statistics`, truy cập từ Hệ thống → Thống kê và báo cáo.
Tổng quan hiện tại dùng API overview; báo cáo theo khoảng ngày gồm chuỗi hoạt động
(6 chỉ số, nhóm ngày/tuần/tháng), hồ sơ theo trạng thái/ngành và tuyển dụng theo ngành/doanh nghiệp.
Chỉ số vận hành dùng ảnh chụp thu thập gần nhất, không áp dụng bộ lọc khoảng ngày.
Các endpoint `/admin/stats/applications`, `/admin/stats/recruitment`, `/admin/stats/system-metrics`
và các metric/interval còn lại của `/admin/stats/timeseries` đã có mock theo contract.
Không thêm endpoint hoặc sửa schema tự sinh. Chưa nghiệm thu backend thật.
Kết quả kiểm tra và các lỗi nền của dự án được ghi tại `reviews/admin-statistics.md`.

Đăng nhập gửi loại tài khoản đang chọn tới BFF. BFF đối chiếu role Java trả về trước khi đặt cookie;
sai loại tài khoản trả `403 AUTH_ROLE_MISMATCH`, giữ người dùng ở trang đăng nhập.

## Recruiter — ứng viên theo tin tuyển dụng

Trang `/recruiter/candidates` dùng GET `/recruiter/jobs/{jobId}/applications` qua application-service cổng 3005
khi `APPLICATION_DATA_MODE=real`. Chọn tin, trạng thái đơn và phân trang theo URL; hiển thị dữ liệu snapshot,
CV đã nộp và thư giới thiệu. Danh mục tin dùng job-service thật; có lối “Xem ứng viên” từ chi tiết tin.
BFF xác thực recruiter, chuyển trang 1 → 0, giữ lỗi quyền/không thuộc công ty, kiểm tra jobId của từng hồ sơ;
không lấy thông tin ứng viên/công ty bằng N+1 hoặc ghép fixture vào dữ liệu thật.
Card mở chi tiết snapshot qua GET `/applications/{id}`; nút “Xem CV” riêng lấy CV đã nộp qua `/applications/{id}/resume`.
PDF được BFF đọc từ kho Cloudinary và trả inline để xem trong popup; DOCX có liên kết mở/tải tệp.
Trang chi tiết mở từ card dùng `?from=job`, giữ luồng chi tiết/sàng lọc cũ cho các trang mock hiện có.
Các mutation trạng thái/đánh giá/AI cũ chưa được gắn vào chi tiết thật.
Đã pass 7 unit test trọng tâm và 1 E2E UI. Lượt đọc backend thật chưa nghiệm thu do chưa có tài khoản/tin kiểm thử phù hợp.
Xem `docs/recruiter-job-applicants-integration.md`. Danh sách hồ sơ lấy từ Application Service; nhãn điểm AI trên danh sách và kết quả từng hồ sơ lấy từ Matching Service qua BFF. Bảng xếp hạng chỉ gồm hồ sơ có kết quả `SCORED` từ Matching Service. Cần `APPLICATION_DATA_MODE=real`, `JOB_DATA_MODE=real` và gateway/backend Matching khả dụng để kiểm tra tích hợp thật.

## Tạo tin recruiter — backend thật

`JOB_DATA_MODE=real` nối form tạo/sửa tin, danh mục, danh sách và chi tiết tới job-posting service.
UI đã được người dùng xác nhận: kinh nghiệm theo enum, tách loại hình/chế độ làm việc,
ngành nghề và kỹ năng dùng ID backend, bỏ cấp bậc riêng, bằng cấp và vòng tuyển dụng.
Popup tỉnh/xã dùng chung; BFF tra ID địa điểm thật, không gửi mã địa phương thay cho ID.
Mã tỉnh đã đồng bộ theo danh mục hiện hành cho đủ 34 tỉnh/thành; mã phường/xã giữ 5 chữ số.
Helper chuyển ID theo nhóm `1000000 + mã tỉnh`, `3000000 + mã phường/xã`, có chiều chuyển
ngược để sửa tin và kiểm tra tỉnh/phường trước khi ghi; đã đối chiếu đủ 3.321 phường/xã với backend.
Lương VND đổi triệu đồng → đồng; ngày hết hạn gửi cuối ngày theo múi giờ Việt Nam.
Đã kiểm tra UI desktop/mobile với backend thật: tạo DRAFT, reload, đọc/sửa/lưu lại,
giữ dữ liệu khi lỗi và thử lại; xóa các bản nháp trong lần nghiệm thu thành công.
Tài liệu và thứ tự đọc code: `docs/recruiter-job-posting-integration.md`.

## Job-posting thật — tìm kiếm/lọc việc làm

Đã nối `/jobs`, `/jobs/categories`, `/jobs/{id}` qua BFF với job-posting `localhost:3004/api/v1`.
`.env.local` bật JOB_DATA_MODE=real; cấu hình độc lập với company/auth và các nghiệp vụ mock khác.
Bộ lọc dùng experienceLevel, jobType, workMode, categoryId theo Swagger, bỏ số năm kinh nghiệm,
giới tính, tuyển nhanh và sắp xếp “phù hợp nhất” khỏi form public.
URL cũ dùng city vẫn được hỗ trợ. Bộ lọc địa điểm tái sử dụng popup chọn một tỉnh/thành và tùy chọn phường/xã;
URL lưu provinceCode/wardCode, BFF kiểm tra quan hệ rồi đổi sang provinceId/wardId giống form tạo tin.
Query cũ khác không hỗ trợ trả 422 trong real. Backend hiện chưa hỗ trợ tìm nhiều địa điểm.
Đã kiểm tra với 10 tin công khai của backend. API không trả tên công ty nên UI hiển thị nhãn
chưa cập nhật, không dùng công ty mock hay gọi N+1. Tài liệu review: `docs/job-posting-integration.md`.
Các ghi chú mock phía dưới là trạng thái cũ; phần ứng tuyển và thống kê recruiter chưa nằm trong tích hợp job-posting này.

## Company service thật — dữ liệu công ty công khai

Trang chủ, danh sách/tìm kiếm/lọc công ty, tải thêm và chi tiết đã nối company service
`http://localhost:3003/api/v1` qua BFF. Cấu hình riêng `COMPANY_DATA_MODE=real` và
`COMPANY_API_URL` đã đặt trong `.env.local`; các nghiệp vụ khác tiếp tục theo DATA_MODE.
Đã đồng bộ danh mục ngành/địa điểm ID số, phân trang Spring từ 0, tìm tên và khoảng nhân viên.
Không ghép việc mock hoặc số liệu giả vào công ty thật. Hai bộ lọc xác minh/đang tuyển chưa có
trong backend nên đã bỏ khỏi UI tìm kiếm. Các ghi chú công ty chỉ mock bên dưới là trạng thái cũ.
Đã nghiệm thu bằng backend thật với 20 công ty, 195 unit test, 7 E2E mock và 2 E2E real pass;
typecheck, lint, build và contract lint pass. Bộ lọc ngành/địa điểm rỗng
do dữ liệu mẫu chưa gắn danh mục. Chi tiết triển khai, luồng và cách chạy tại
`docs/company-service-integration.md`.

## Hoàn thiện hồ sơ công ty sau đăng ký nhà tuyển dụng

Theo yêu cầu người dùng, đăng ký chỉ tạo tài khoản đại diện. Nhà tuyển dụng đăng ký thành công
được chuyển tới `/recruiter/onboarding`, có server guard role recruiter và giao diện riêng
theo token tím/trắng. Ứng viên vẫn về trang chủ.

Theo yêu cầu cập nhật, onboarding chỉ chia nhỏ phần thông tin công ty thành 3 bước:
1. Thông tin doanh nghiệp: tên, mã số thuế tùy chọn, lĩnh vực hoạt động.
2. Địa chỉ và liên hệ: tỉnh/thành, địa chỉ trụ sở, số điện thoại.
3. Kiểm tra và hoàn tất: xem lại thông tin, quay lại chỉnh sửa và xác nhận tạo hồ sơ.

Đã bỏ bước email, tải giấy tờ và trạng thái chờ duyệt khỏi onboarding.
Form dùng Zod, kiểm tra từng nhóm trường, giữ bản nháp khi chuyển bước/quay lại/lỗi mạng.
Chỉ POST/PUT `/recruiter/company` khi xác nhận ở bước cuối; không tạo công ty chưa đủ dữ liệu.
Bản nháp chưa lưu sẽ mất khi tải lại. Công ty đã lưu được tải lại và hiển thị màn hình hoàn tất.
Sau hoàn tất có liên kết tạo tin tuyển dụng và chỉnh sửa hồ sơ công ty.
Các API và trang quản lý xác thực công ty hiện có không thay đổi.
API nghiệp vụ sử dụng mock hiện có theo DATA_MODE; chưa nghiệm thu công ty với backend thật.
Yêu cầu onboarding và validation bổ sung ở đây là yêu cầu task, không phải SRS đã xác nhận.

## Google/Facebook social login

Đã nối SDK provider → hook/service → BFF → Java `/api/v1/auth/social-login`.
Google gửi ID token, Facebook gửi access token; Java xác minh và quyết định user/role,
BFF đặt JWT HttpOnly như login thường. UI chọn role candidate/recruiter cho tài khoản mới.
Cần điền NEXT_PUBLIC_GOOGLE_CLIENT_ID / NEXT_PUBLIC_FACEBOOK_APP_ID trong `.env.local`
và cấu hình origin/domain tại provider; thiếu cấu hình thì nút tương ứng bị vô hiệu hóa.
Hướng dẫn tại `docs/auth-flow.md`. Đã điền hai ID người dùng cung cấp vào `.env.local`
(gitignored) và tải được SDK thật. Google báo origin `http://localhost:3000` chưa
được cho phép cho Client ID; Facebook SDK báo FB.login không còn hỗ trợ trang HTTP.
Đã thêm `npm run dev:https` cho local HTTPS. Cần cấu hình origin/domain tại provider;
chưa nghiệm thu đăng nhập tài khoản provider thật.
Đã chạy 25 test auth và smoke trình duyệt bằng SDK double: đúng loại token, đúng role
hiện chọn, hủy popup không gửi request, lỗi hiển thị và mobile không tràn ngang.
Đã gọi BFF → Java thật với token sai cho cả hai provider: 401, không đặt cookie.

## Giao diện khôi phục mật khẩu

Trang `/forgot-password` hướng người dùng nhập OTP tại `/reset-password`, không đưa mã vào URL. Form OTP có validation, trạng thái đang gửi và lỗi mã hết hạn. BFF nối POST `/api/v1/auth/forgot-password` và `/api/v1/auth/reset-password`; payload reset vẫn dùng trường `token` theo Java. Swagger backend hiện mô tả email dạng liên kết, nên luồng OTP qua email cần được backend xác nhận trước khi nghiệm thu tích hợp thật.
Lần kiểm thử cũ với tài khoản test riêng: forgot lấy token → reset
→ đăng nhập bằng mật khẩu mới; dùng lại token trả 400; email không tồn tại trả 200
không có token. Không dùng response giả lập cho lần nghiệm thu này.

## Đăng ký và đăng nhập ngay

Đăng ký thành công đặt cookie từ token Java, trả RegisterResponse dạng auth
response; ứng viên chuyển về `/`, nhà tuyển dụng sang `/recruiter/onboarding`.
Thông báo thành công cho ứng viên ở góc dưới phải dùng toast chung
timeout 5 giây; bỏ màn hình thành công và bước đăng nhập thủ công.

## Auth: createdAt chưa có khi đăng ký

BFF chấp nhận createdAt null/thiếu từ Java, bỏ trường đó khi map sang User.
Contract User và schema tài khoản frontend cho phép thiếu createdAt; không sinh
ngày thay thế. Có test đăng ký trả 201, login/me với null và từ chối chuỗi ngày sai.

## Đăng ký ứng viên

Đã bỏ trường số điện thoại khỏi form và payload đăng ký ứng viên; validation
không còn chặn ứng viên thiếu phone. Nhà tuyển dụng giữ trường phone bắt buộc.
Contract và generated types đã đồng bộ theo role; auth service Java không đổi.

## Cấu trúc BFF

Đã nhóm `src/server/bff` thành `auth/`, `public/`, `candidate/` và `recruiter/`.
Các điểm điều phối `handler.ts`, `proxy.ts`, `mock-adapter.ts` và helper lỗi
`responses.ts` ở gốc. Import source/test đã cập nhật theo đường dẫn mới;
không thay đổi contract hoặc hành vi endpoint. Bản đồ file và thứ tự đọc tại
`src/server/bff/README.md`.

## Auth luôn dùng backend thật

Đã bỏ mock auth khỏi runtime. Login/register/me/refresh/logout/CSRF và đổi mật
khẩu dùng auth service qua `AUTH_API_URL`, độc lập với DATA_MODE. Server guard
và dữ liệu nghiệp vụ mock gọi Java /auth/me để lấy danh tính. Không còn tài khoản demo đăng nhập.
JWT Java được đặt trực tiếp trong cookie HttpOnly. Đã bỏ session store, mã phiên,
idle timeout, thời hạn 8 giờ và thu hồi phiên cục bộ ở Next.js. Java quản lý
expiry/refresh/revocation; BFF chỉ chuyển tiếp, cookie, Origin/CSRF và mapping.
Contract login/refresh trả expiresInSeconds, không còn expiresAt/idleTimeoutSeconds.
Recovery chờ backend gửi email; social chưa nối.
Phone/consent trên form đăng ký chưa được auth service lưu. Unit test kiểm tra
HTTP upstream bằng test double; chưa nghiệm thu happy path với tài khoản backend
thật. Các E2E cũ dùng tài khoản demo cần chuyển sang tài khoản backend test.
Chi tiết tại `docs/auth-flow.md`; mục này thay thế các ghi chú auth mock bên dưới.

## Tích hợp nhánh nhà tuyển dụng

Đã ghép workspace nhà tuyển dụng với luồng đăng nhập hiện tại: dashboard thống kê,
quản lý tin tuyển dụng, danh sách/chi tiết ứng viên, pipeline, lịch/kết quả phỏng vấn,
sàng lọc AI, tài khoản và doanh nghiệp có BFF mock. Dữ liệu nhà tuyển dụng tách khỏi
18 tin công khai để giữ nguyên tìm việc, hồ sơ ứng tuyển và việc đã lưu của ứng viên.
Đăng nhập workspace mẫu theo `docs/auth-flow.md`; không tự tạo session khi truy cập.
Hộp thư, bảng giá, khuyến mãi và trợ giúp là giao diện minh họa; chưa nối backend.
Các endpoint riêng tư trong real proxy vẫn đóng; chưa xác nhận tích hợp backend thật.
Các ghi chú recruiter còn là khung trong bảng cũ bên dưới được thay thế bởi mục này.
Playwright chạy server riêng ở cổng 3100, dùng `.next-e2e` và một worker vì các
kịch bản nhà tuyển dụng cùng sửa workspace mock trong bộ nhớ.

## Loading dùng chung

Đã thêm animation nhân vật 8 khung hình từ `animationloading.png`, dùng sprite WebP nền trong suốt. Tích hợp fallback trang chủ/public/candidate và các vùng dữ liệu việc làm, công ty, ứng tuyển, đã lưu; không thêm thời gian chờ giả, có reduced-motion. Xem thử `/ui/loading`, hướng dẫn tại `docs/loading-animation.md`. Không thay đổi contract hoặc trạng thái tích hợp backend.

## Minh họa 404, trống và lỗi tải

Đã tạo ba tư thế mascot từ nhân vật gốc, dùng WebP nền trong suốt 640×640 (~47–50 KiB/ảnh) tại `public/images/states/`. `FeedbackState`/`EmptyState` dùng chung cho 404 toàn site, không tìm thấy job/công ty, lỗi trang, tìm kiếm việc làm/công ty, việc làm đã lưu, ứng tuyển, CV và thông báo (bản compact). Có CTA quay về/xóa lọc/thử lại, thông điệp lỗi an toàn và reduced-motion. Các lỗi validation/mutation nhỏ vẫn dùng Alert/inline, không thay đổi API, quyền hay dữ liệu. Error boundary dùng `retry()` của Next 16.4 để tải lại nội dung. Xem `/ui/states` và `docs/feedback-states.md`.

## Popup ứng tuyển — CV tài khoản và API nộp hồ sơ

Đã nối POST `/applications` tới application-service cổng 3005 qua service/hook/BFF, payload jobId/resumeId/coverLetter theo Swagger.
`APPLICATION_DATA_MODE=real`, `APPLICATION_API_URL=http://localhost:3005/api/v1` đã đặt trong `.env.local`.
Có xác thực candidate, CSRF/Origin, khóa gửi trùng, loading/thành công/lỗi, giữ form khi lỗi và không tự retry POST.
Form thật bỏ lựa chọn AI/thỏa thuận/địa điểm mong muốn vì API chưa hỗ trợ; địa điểm tin chỉ để hiển thị.
Mock lưu hồ sơ riêng từng user, kiểm tra CV chính chủ, tin mở và chống trùng; GET mock đọc được hồ sơ vừa nộp.
Đã kiểm tra thật nhưng backend trả `503 DEPENDENCY_UNAVAILABLE: Job Service is unavailable` từ kết nối gRPC nội bộ;
chưa nghiệm thu nộp thật thành công. GET danh sách hồ sơ vẫn theo tích hợp cũ. Xem `docs/application-submission-integration.md`.

Popup tải CV tài khoản qua hook `useCvs`, dùng chung service/BFF `/cvs` với trang quản lý CV. Chọn CV mặc định khi mở; PDF/DOCX không rỗng tối đa 5 MB được upload ngay khi chọn/kéo thả qua `useCvActions`, sau đó tải lại danh sách và chọn CV vừa upload. Có loading/empty/error/retry, khóa upload trùng và yêu cầu đăng nhập candidate. Cấu hình `PROFILE_DATA_MODE=real` nối profile-service cổng 3002; không dùng CV mẫu trong popup nghiệp vụ. Showcase `/ui/application` vẫn nhận CV minh họa tường minh để kiểm tra giao diện.

Form thật hiển thị địa điểm từ tin và chỉ gửi các trường API hỗ trợ. Showcase `/ui/application` giữ ba trường hợp một/nhiều địa điểm và chưa có CV để xem thử giao diện; các ô xác nhận/địa điểm lựa chọn ở showcase chưa được gửi vào hồ sơ thật.

Modal dùng chung luôn có backdrop tối, kể cả khi lồng dưới CandidateShell. Popup xem nhanh job có lớp phủ không chặn chuột; menu header, select, lịch và popup thông báo giữ tương tác riêng, không thêm backdrop tối.

## Nguyên tắc giai đoạn mock trước

Backend đang phát triển. Hoàn thành feature frontend dựa trên contract và mock có hành vi,
không phụ thuộc vào backend chạy local. Không coi tên thư mục, page mẫu hoặc types sinh sẵn là feature đã xong.

| Phần | Trạng thái |
|---|---|
| API client, BFF, env validation, QueryProvider | Đã nối |
| `/` trang chủ | Đã dựng theo ảnh: hero, tìm việc, hai bộ sưu tập, ngành nghề, công ty, tin tức và CV; SSR jobs/cache client. Nội dung trình bày mẫu, xem `docs/home-page.md` |
| Header/footer public | Nav tím, dropdown, menu mobile tự đóng, tài khoản theo session; footer 4 cột, app/social có modal trạng thái |
| `/companies` | Hero dùng banner_company.png, số đếm một lần mỗi phiên; tìm tên/địa điểm/ngành/quy mô/xác minh, tải thêm 12 công ty mỗi lần; dùng chung CompanyCard với trang chủ |
| `/companies/[companyId]` | Hồ sơ SSR + SEO; giới thiệu xem thêm, thông tin/liên hệ/bản đồ/chia sẻ, việc đang tuyển phân trang và công ty cùng lĩnh vực. Theo dõi/đánh giá chưa triển khai |
| GET `/companies/{companyId}` và `/companies/{companyId}/jobs` | Mock hồ sơ và việc open của đúng company ID, 404/empty/error/slow; chưa xác minh với backend thật |
| GET `/companies` | Mock 18 doanh nghiệp minh họa; lọc trước phân trang; hỗ trợ empty/slow/error. Contract thêm size/isVerified/hiringOnly; chưa tích hợp backend thật |
| Bộ UI dùng chung | Có 18 nhóm component, token tím/trắng, Inter local; đặc tả tại `docs/ui-spec.md` |
| `/ui` | Trang xem thử biến thể, trạng thái và tương tác; dữ liệu tuyển dụng ở đây chỉ để minh họa |
| GET `/jobs` | 18 tin mẫu; tìm từ khóa, nhiều tỉnh/thành và phường/xã bằng checkbox, lương, kinh nghiệm, cấp bậc, loại hình, phân trang và sắp xếp. BFF chuyển `provinceCodes`/`wardCodes` sang `provinceIds`/`wardIds` của Job Posting Service; BE ghép các tỉnh theo OR, các phường/xã theo OR và hai nhóm theo AND. |
| GET `/health` | Mock trả `status: ok` |
| `/jobs` | Tìm kiếm qua URL; 12 card/trang; bộ lọc sticky tự cập nhật; loading, empty, error, thử lại |
| `/jobs/[jobId]` | Trang chi tiết SSR và metadata; tái sử dụng JobSearch, JobCard, header/footer; mô tả, yêu cầu, quyền lợi, sidebar, chia sẻ, tin cùng địa điểm; loading/error/404 |
| GET `/jobs/{jobId}` | Mock chi tiết cho 18 tin công khai; trả 404 cho tin không có; kịch bản empty/error/slow. Real proxy chưa mở endpoint chi tiết |
| Thẻ việc làm | Popup xem nhanh khi hover/focus; chạm tiêu đề hoặc “Xem chi tiết” mở `/jobs/[jobId]`. Nút trái tim lưu/bỏ lưu hoạt động qua BFF cho ứng viên, đồng bộ với trang đã lưu; khách mở trang đăng nhập. Ứng tuyển chưa triển khai |
| `/candidate/saved-jobs` | Trang Việc làm đã lưu tái sử dụng JobCard: thống kê tổng/còn tuyển/hết hạn trong 7 ngày; tìm vị trí/công ty không dấu, lọc địa điểm/trạng thái, sắp xếp và phân trang 6 thẻ; bộ lọc qua URL. Tin ngừng tuyển không mở chi tiết/ứng tuyển. Bỏ lưu trực tiếp và hoàn tác; loading/empty/error/retry, desktop/mobile. Đã nối sidebar |
| API việc làm đã lưu | GET `/candidate/saved-jobs`, PUT/DELETE `/candidate/saved-jobs/{jobId}`. Khi `JOB_DATA_MODE=real`, BFF gọi GET/POST/DELETE `/api/v1/saved-jobs` ở job-posting service; PUT chuyển thành POST `{ jobPostId }`, DELETE gửi `jobPostId` qua query; phân trang từ 1 chuyển về 0. Kiểm tra session/role candidate và CSRF/Origin cho ghi; token chỉ ở server. Phản hồi lưu là `{ jobPostId, saved }`, sau ghi tải lại danh sách từ backend. Client tải hết các trang rồi tìm kiếm/lọc/sắp xếp cục bộ. Chế độ mock vẫn có 9 tin minh họa, dữ liệu riêng từng tài khoản, reset khi khởi động server. Đã kiểm thử real lưu/bỏ lưu/hoàn tác/tải lại và cách ly tài khoản |
| Backend proxy | Chỉ mở GET `/jobs`, GET `/health`; chưa xác minh với backend thật |
| Auth/session | Mock đăng ký/đăng nhập/refresh/CSRF/me/logout; cookie và guard server; xem `docs/auth-flow.md` |
| `/login`, `/register`, `/logout` | Form hai role; khung/ảnh/logo cố định, chỉ content cuộn; ảnh từ `public/images/auth`; logout có xác nhận |
| Dashboard ba role | Trang chào/tài khoản và lối đăng xuất; dashboard nghiệp vụ vẫn chưa triển khai |
| `/candidate/cv` | Đã tích hợp thật danh sách/upload/chi tiết/đặt mặc định/xóa qua BFF `/cvs` và profile-service cổng 3002. PDF/DOCX tối đa 5 MB; kiểm tra session/role/CSRF/quyền sở hữu. CV đầu tiên tự mặc định; xóa CV mặc định tự chọn bản còn lại gần nhất. Loading/empty/error/retry, xác nhận xóa, thống kê số CV từ API và phân trang client. Thư viện mẫu/editor giữ riêng dạng bản nháp cục bộ, không trộn vào CV tài khoản. AI/lưu template/xuất PDF nằm ngoài phạm vi. Xem `docs/cv-integration.md`. |
| Phân tích AI, matching | Trang `/candidate/matching` chọn CV đã lưu và job đang tuyển để gọi `POST /matching/previews` qua BFF; kết quả điểm/kỹ năng hiển thị từ phản hồi 200, xử lý `FAILED/AI_UNAVAILABLE`. Mock có phản hồi xác định và kiểm tra quyền sở hữu CV; real chuyển bearer token ứng viên tới gateway. `MATCHING_DATA_MODE` có thể chọn riêng cho preview ứng viên. Recruiter: `/matching/applications/{applicationId}` cho chi tiết, `results:batch` cho nhãn điểm trên danh sách, `/matching/jobs/{jobId}/rankings` cho bảng xếp hạng. Đây là các API đọc kết quả chấm tự động từ event `application.created`; `NOT_SCORED` không được biến thành điểm mẫu. Chưa xác nhận tích hợp với backend đang chạy. |
| `/candidate/applications` | Quản lý 12 hồ sơ minh họa, tái sử dụng JobCard với biến thể ứng tuyển; lọc trạng thái, tìm kiếm debounce, sắp xếp ngày nộp/phân trang qua URL; tiến trình và CV đã nộp. Thẻ phỏng vấn có lịch GMT+7, hình thức/địa điểm, xác nhận lời mời và tải lịch `.ics`; khối lịch gần nhất; loading/empty/error/retry và responsive. “Đã kết thúc” gồm rejected/withdrawn; không suy diễn lý do từ chối hay thông tin offer khi contract chưa có |
| API quản lý ứng tuyển | GET `/applications`, GET `/candidate/interviews`, POST `/candidate/interviews/{interviewId}/respond` theo contract sẵn có. Mock kiểm tra session/role; phản hồi kiểm tra CSRF/Origin và chống phản hồi trùng, lưu riêng từng tài khoản trong bộ nhớ (reset khi server khởi động lại). Chưa nối backend thật; real proxy vẫn đóng. Chưa triển khai nộp/rút hồ sơ, từ chối lời mời trên UI, chi tiết riêng `/applications/{id}` hoặc thông báo phát sinh từ xác nhận. Toàn bộ lịch/công ty/hồ sơ trên màn hình là minh họa, không cam kết cập nhật thời gian thực |
| Thông báo ứng viên | Popup ở chuông header và trang `/candidate/notifications`; lọc tất cả/chưa đọc, phân trang, mở thông báo và đánh dấu đã đọc/tất cả đã đọc; loading/empty/error/retry; badge lấy số chưa đọc từ notification-service thật |
| Thông báo nhà tuyển dụng | Chuông ở header dùng notification-service thật: chỉ hiện badge khi có thông báo chưa đọc; popup hiện tối đa 5 mục, trạng thái tải/rỗng/lỗi và đánh dấu đã đọc khi bấm mục. Giữ nguyên bố cục chuông và popup hiện có |
| `/recruiter/pricing` | Danh sách gói lấy từ Subscription Service qua GET `/plans` ở BFF. Tên/giá/thời hạn/quyền lợi và bảng so sánh dùng dữ liệu API; bỏ cách tính giá tháng/năm và ưu đãi mẫu khỏi Bảng giá. Có loading/empty/error/retry. `SUBSCRIPTION_DATA_MODE=real` dùng backend, mock dùng fixture theo contract; chưa mua/kích hoạt gói. Đã xác minh API công khai trả 200 ngày 27/11/2026. Xem `docs/recruiter-subscription-plans.md`. |
| `/recruiter/payment-history` | Trang lịch sử thanh toán trong nhóm Dịch vụ, có trạng thái chưa có dữ liệu và lối sang Bảng giá. Chưa có API giao dịch của nhà tuyển dụng hoặc luồng mua gói trong contract nên chưa hiển thị lịch sử thật; không dùng giao dịch demo của admin làm dữ liệu nhà tuyển dụng. |
| API thông báo | BFF luôn gọi notification-service ở `NOTIFICATION_API_URL` (mặc định `http://localhost:3007/api/v1`), không còn dữ liệu mock. GET danh sách và số chưa đọc; PATCH đánh dấu một hoặc tất cả đã đọc. BFF đổi trang 1-based sang 0-based, `isRead=false` sang `unreadOnly=true`, và chuẩn hóa `subject/read` cho UI. Token chỉ gửi từ server; ghi kiểm tra CSRF/Origin. Kiểm tra local ngày 18/11/2026: auth-service xác nhận session nhưng notification-service trả 401 cho cùng access token; cần kiểm tra hai service dùng cùng `JWT_SECRET` rồi khởi động lại. BFF hiển thị lỗi dịch vụ, không đăng xuất nhầm người dùng. Xóa/cài đặt thông báo chưa triển khai |
| `/candidate/profile` | Đã nối backend thật cho thông tin cá nhân/giới thiệu và danh sách/thêm/sửa/xóa kinh nghiệm, học vấn; thay thế kỹ năng; danh sách/thêm/xóa chứng chỉ. Popup cá nhân có họ tên, liên hệ, ngày sinh `dob`, giới tính, địa chỉ và quyền riêng tư; chọn tỉnh/xã bằng `LocationPicker`, ghép phường/xã và tỉnh/thành vào `address`, khôi phục lựa chọn khi mở lại. Không gửi tiêu đề nghề nghiệp, avatar và thông tin nghề nghiệp từ popup này. BFF chuyển `privacy` từ backend thành các cờ theo contract FE. `PROFILE_DATA_MODE=real`, `PROFILE_API_URL=http://localhost:3002/api/v1`; mock cùng contract, lưu riêng từng user. Đọc lại backend sau ghi, lỗi giữ nội dung/hiện lỗi theo trường. Giữ timestamp nếu không đổi ngày; backend chưa hỗ trợ xóa ngày sinh bằng null, form báo rõ khi để trống ngày đã lưu. Chứng chỉ chỉ nhập tên và file PDF/JPEG/PNG/WEBP/GIF tối đa 5 MB, tạo tên rồi POST multipart `certificates/{id}/attachment`; thử lại file dùng cùng ID, danh sách có link mở file. Chưa có API sửa tên. Dự án/CV vẫn là bản xem trước. Xem `docs/candidate-profile-integration.md` |

Mock `/jobs` chỉ trả tin `open`. `sort=match_score` cần auth nên trả 401.
Bộ địa điểm hiện hành: snapshot Province Open API v2 gồm 34 tỉnh/thành và 3.321 phường/xã/đặc khu tại `src/lib/locations/`.
Chọn tỉnh rồi chọn phường/xã tùy ý; hỗ trợ tìm tên không dấu. `provinceCode` (2 chữ số) và `wardCode` (5 chữ số) được kiểm tra quan hệ trước khi lọc/phân trang.
`city` vẫn hỗ trợ URL cũ. Các mã mới đã cập nhật contract và mock; backend thật cần triển khai cùng tham số, chưa xác nhận tích hợp real.
Bộ lọc đã hỗ trợ thêm: `salaryMin`, `salaryMax` (giao khoảng), `minExperience`, `maxExperience`, `level`, `workType`. Bộ lọc khác chưa triển khai trả 422.
`relevance` hiện giữ thứ tự mới nhất, chưa có thuật toán xếp hạng từ khóa.
Từ khóa tìm kiếm thực hiện khi gửi form; tại `/jobs`, các bộ lọc và lựa chọn địa điểm tự cập nhật kết quả. Home đã có SSR jobs; `/jobs` hiện dùng client Query. Debounce từ khóa trên trang tìm việc và nộp hồ sơ ứng tuyển chưa triển khai. Lưu/bỏ lưu qua JobCard và trang `/candidate/saved-jobs` đã có mock hoạt động.

Trang `/candidate/job-preferences` đã tích hợp GET/PUT `/candidate/profile` qua BFF, dùng profile-service cổng 3002. Tải dữ liệu theo tài khoản; form trống cho tài khoản mới, loading/error/retry, lưu thật và Hủy khôi phục lần lưu gần nhất. Ngành nghề, nhóm kinh nghiệm, vị trí mong muốn, khoảng lương/thỏa thuận, nhiều địa điểm, cấp bậc, hình thức và ba phúc lợi đều có trường tương ứng trên backend. Chỉ gửi trường tiêu chí để giữ nguyên thông tin cá nhân và giới thiệu. Lương triệu đổi sang VNĐ; khi bật `salaryNegotiable`, giữ khoảng lương cũ và không gửi lại các trường tiền. Không dùng endpoint `/candidate/job-preferences` cũ. Xem `docs/candidate-profile-integration.md`.

## Thử các kịch bản mock

Gọi GET `/api/bff/jobs` với header `x-mock-scenario`:

| Giá trị | Hành vi |
|---|---|
| Không đặt | Dữ liệu bình thường, trễ 200ms |
| `empty` | Danh sách rỗng |
| `slow` | Trễ 1500ms |
| `error` | 500 INTERNAL_ERROR |
| `unauthorized` | 401 UNAUTHENTICATED |
| `forbidden` | 403 FORBIDDEN |
| `conflict` | 409 CONFLICT |
| `locked` | 423 ACCOUNT_LOCKED |

Header chỉ có tác dụng ở mock, để kiểm thử UI; một số lỗi ép kịch bản dùng chung
không phải response nghiệp vụ của GET `/jobs` trong contract. Không dùng header này để phân quyền.
Ví dụ: `curl -H "x-mock-scenario: empty" http://localhost:3000/api/bff/jobs`.

## Công việc tiếp theo

1. Đưa SRS hoặc liên kết được phép truy cập vào repo; ghi tiêu chí nghiệm thu cho mỗi task.
2. Hoàn thiện nội dung chính sách chính thức, hồ sơ doanh nghiệp và các chức năng khôi phục/đổi mật khẩu khi đến feature tương ứng.
3. Hoàn thiện jobs: bộ lọc nâng cao, chi tiết, lưu việc và dữ liệu khởi tạo phía server.
4. CV/ứng tuyển, sau đó AI polling và màn hình recruiter/admin theo từng task.
5. Khi thêm mutation: dùng state mock trong bộ nhớ có reset cho test, không hard-code response thành công.
6. Khi backend sẵn sàng: test tích hợp từng endpoint; không tuyên bố real đã chạy chỉ vì mock pass.


## Tích hợp tạo hồ sơ công ty (2026-11-04)

- Header nhà tuyển dụng có dropdown khi mở thông tin tài khoản, gồm Tài khoản và Đăng xuất. Đăng xuất đi tới trang xác nhận `/logout`, dùng luồng thu hồi phiên/xóa cookie hiện có. Dropdown đóng khi chọn liên kết, bấm ra ngoài hoặc nhấn Escape.
- Khu vực `/recruiter/*` (ngoài onboarding) kiểm tra company qua BFF ở server trước khi hiển thị. GET company trả 404 thì chuyển về `/recruiter/onboarding`, kể cả đăng nhập lại hoặc mở trực tiếp dashboard/trang tạo tin. Lỗi dịch vụ chặn truy cập và hiển thị trang thử lại; không xem lỗi mạng là chưa có company.
- Hoàn tất khởi tạo khi request tạo company thành công; bước 1–2 chưa lưu bản nháp. Dùng company-service làm nguồn kiểm tra, không dựa vào `companyId` trong hồ sơ auth. Dashboard hiển thị sau khi đã có company dù auth-service không trả `companyId`.
- E2E real kiểm tra đăng nhập lại trước/sau khởi tạo, mở route trực tiếp, tạo company sau xác nhận, dữ liệu lưu ở Java và lỗi trùng mã số thuế.
- `COMPANY_DATA_MODE=real` áp dụng cho đọc/lưu `/recruiter/company` và danh mục `/recruiter/company/catalogs`, ngoài các trang công ty công khai.
- Luồng hiện có 5 bước: thông tin doanh nghiệp → địa chỉ/liên hệ → website/số nhân viên/năm thành lập (có thể bỏ qua) → ảnh đại diện/ảnh bìa (có thể bỏ qua) → kiểm tra và xác nhận. Bước 1–4 chưa ghi; bước 5 lưu thông tin qua BFF, rồi upload các ảnh đã chọn. BFF chuyển POST/PUT thông tin sang `PUT /api/v1/recruiter/company` và ID danh mục chuỗi sang số.
- Đã thêm giới thiệu ngắn bắt buộc vì backend yêu cầu `description`. Mã số thuế bắt buộc; trùng mã hiển thị dưới trường và quay về bước 1.
- Cookie HttpOnly chứa token; BFF xác thực recruiter qua auth-service, kiểm tra origin/CSRF trước khi ghi. Không tự retry lưu.
- Mock vẫn hỗ trợ cùng endpoint danh mục với ID fixture; danh mục thực tế lấy từ company-service, không dùng UUID mock cho API thật.
- Đã nối PUT BFF `/recruiter/company/logo` và `/recruiter/company/cover` sang POST multipart tương ứng ở Java. Preview ảnh đại diện/ảnh bìa có ở bước chọn ảnh, kiểm tra và màn hình hoàn tất. PNG/JPEG/WebP tối đa 2MB trong onboarding; chọn/đổi/bỏ ảnh, lỗi đọc file, responsive. Nếu một ảnh lỗi, thông tin và ảnh đã upload vẫn được giữ; thử lại chỉ tải ảnh chưa thành công, hoặc hoàn tất để bổ sung sau. Ngoài phạm vi: giấy tờ, xác minh, ghi tin tuyển dụng thật.
- Onboarding nhập `companySize` là số nhân viên, không suy diễn từ khoảng `size` của form cài đặt. Website và năm thành lập đều tùy chọn, có validation và lưu thật.
- Kiểm tra ngày 2026-11-05: lưu thông tin company thành công; gọi trực tiếp cả API upload logo/cover trả `502 IMAGE_UPLOAD_FAILED`. Đã kiểm thử UI xử lý lỗi và hoàn tất không có ảnh; chưa xác nhận upload ảnh thật thành công. Backend cần kiểm tra dịch vụ lưu trữ ảnh/log exception. Xem `docs/company-images-onboarding.md`.
- Kiểm thử thật: `$env:COMPANY_REAL_E2E='1'; $env:COMPANY_DATA_MODE='real'; npx playwright test tests/e2e/company-onboarding-real.spec.ts`. Test tạo tài khoản/công ty kiểm thử riêng và kiểm tra lưu trực tiếp ở Java, tải lại trang, lỗi trùng mã số thuế.

## Bảng theo dõi ứng viên theo tin (2026-11-06)

- Chi tiết hồ sơ mở từ tin tuyển dụng hiển thị kỹ năng, kinh nghiệm, học vấn và chứng chỉ từ `applicantSnapshot` của application-service, tức dữ liệu tại lúc nộp hồ sơ. Hồ sơ cũ không có snapshot chi tiết hiển thị trạng thái trống; mock và contract đã bổ sung các trường này.

- Trang ứng viên dùng dạng thẻ; nút Bảng theo dõi thay nút Danh sách và yêu cầu chọn tin trước khi điều hướng.
- Bảng `/recruiter/candidates/pipeline?jobId=...` dùng API danh sách theo tin, tải đủ trang và chia 8 trạng thái thật; có select đổi tin.
- Kéo thả hoặc select trạng thái gửi PATCH `/recruiter/job-applications/{id}/status` qua BFF tới application-service, kèm `status` và `version`. Chỉ chuyển đúng từng bước hoặc từ chối; không retry ghi. Lỗi/xung đột tải lại bảng để đồng bộ.
- Mock cùng endpoint giữ trạng thái/version trong bộ nhớ và kiểm tra quyền công ty, CSRF, chuyển bước. Không dùng điểm AI giả trên card.
- Chi tiết luồng và giới hạn kiểm chứng backend thật: `docs/recruiter-job-applicants-integration.md`.
# CV mẫu từ hồ sơ (2026-11-22)

Thư viện 6 mẫu cho ứng viên mở editor 2 cột, tự điền từ GET profile/experience/education/skills/certificates. Dữ liệu dự án và ngoại ngữ chưa có endpoint profile tương ứng nên bắt đầu rỗng để nhập trong editor. Bản nháp lưu qua POST `/api/bff/cv` (alias `/api/cv`), chỉ là mock trong bộ nhớ tiến trình theo user với session/CSRF; backend thật chưa nhận payload này. Xuất PDF phía trình duyệt bằng html2pdf.js; schema đề xuất ở `docs/cv-template-payload.md`. CV tải lên trong tài khoản vẫn là luồng riêng.

## Cài đặt tài khoản ứng viên (2026-11-22)

`/candidate/settings` hiển thị email đăng nhập và trạng thái từ `/me`, đổi mật khẩu qua BFF `/auth/change-password`, rồi hướng đăng nhập lại vì backend thu hồi refresh token. Liên kết quên mật khẩu dùng luồng khôi phục hiện có. Ảnh đại diện đọc từ hồ sơ ứng viên; thay/xóa qua POST/DELETE `/candidate/avatar` của Profile Service, JPEG/PNG/WebP tối đa 5 MB. BFF kiểm tra session ứng viên, CSRF, dung lượng, MIME và chữ ký file; không retry ghi. Mock lưu ảnh riêng theo user, xóa media cũ; giao diện giữ ảnh cũ khi thất bại và cập nhật cache hồ sơ/menu khi thành công. Tích hợp real dựa trên ProfileController trong backend; chưa nghiệm thu upload Cloudinary thực tế. Auth Swagger hiện chưa có endpoint sửa email/xác minh số điện thoại; chưa hiển thị hành động giả cho các mục đó.

## Thống kê đầu trang tổng quan ứng viên (2026-11-22)

Số hồ sơ đã ứng tuyển lấy từ `GET /candidate/application-tracking` (`meta.totalItems`); lời mời chờ phản hồi lấy từ `GET /candidate/interviews` (trạng thái `scheduled` và `pending`). Có trạng thái tải, lỗi và thử lại. Swagger profile-service hiện chưa có API dashboard/lượt xem hồ sơ; ô lượt xem hiển thị chưa có dữ liệu. Bỏ các số minh họa 12/148/3 và câu 18 việc làm phù hợp 90%+; các thẻ gợi ý phía dưới vẫn ghi rõ là minh họa.


## Báo cáo vi phạm

- Trên /candidate/reports, nút “Tạo báo cáo” cho phép chọn tin tuyển dụng hoặc công ty. Tìm kiếm khi nhấn Tìm hoặc Enter, 6 kết quả mỗi trang, dùng lại kết quả trong 5 phút.
- Ứng viên có thể báo cáo tin tuyển dụng hoặc công ty từ trang chi tiết qua popup với lý do, mô tả và liên kết bằng chứng tùy chọn. Trang /candidate/reports trong mục Hỗ trợ hiển thị báo cáo của tài khoản, trạng thái, phân trang và số liệu tổng cùng số liệu theo trang.
- BFF xử lý GET /reports/my, POST /reports/jobs và POST /reports/companies; khi company service ở real, BFF chuyển sang /api/v1/reports/* với bearer token sau khi xác thực session và kiểm tra CSRF cho POST. Mock lưu riêng theo tài khoản trong bộ nhớ. Số đếm trạng thái trên trang chỉ áp dụng cho trang hiện tại vì API chỉ trả tổng số báo cáo, không trả tổng theo trạng thái.


- Đăng nhập admin trên web xác thực qua auth-service/gateway ngay cả khi DATA_MODE=mock; các trang quản trị mock chấp nhận phiên admin thật đã xác thực. Admin mock adapter vẫn dùng được trực tiếp trong test.


- Trang /admin/reports dùng API thật của company service khi COMPANY_DATA_MODE=real: BFF /admin/violation-reports ánh xạ GET danh sách/chi tiết và PATCH trạng thái sang /api/v1/admin/reports. Danh sách lọc loại đối tượng/trạng thái, phân trang 1-based ở FE và 0-based ở backend; bốn số đếm trạng thái lấy bằng các truy vấn có lọc. Chế độ mock giữ màn quản lý báo cáo cũ.


- POST báo cáo ở BFF trả 204 khi upstream trả HTTP 2xx; UI không kiểm tra lại JSON của lệnh ghi để tránh báo 503 sau khi backend đã lưu. Danh sách GET vẫn kiểm tra schema trước khi hiển thị.


- PATCH trạng thái báo cáo admin trả 204 từ BFF khi backend trả HTTP 2xx. Form hiển thị xác nhận ngay cạnh nút Lưu và tải lại chi tiết; không kiểm tra body của lệnh ghi để tránh báo lỗi sau khi backend đã cập nhật.


- Chi tiết báo cáo admin hiển thị nội dung tin bị báo cáo từ GET công khai /jobs/{jobId} và liên kết mở toàn bộ tin; nếu tin đã đóng hoặc không còn công khai thì giữ thông tin snapshot trong báo cáo và báo không tải được tin. API admin khóa/ẩn tin thật chưa có trong backend local, nên đổi trạng thái báo cáo không tự khóa tin.

## 2026-11-30 — Kiểm tra và chuẩn bị push tích hợp Admin

- Theo yêu cầu trực tiếp của người dùng, chuẩn bị commit/push phần đã nối API:
  frontend `feat/admin-interface` (base `74f8d82`), backend
  `feat/admin-local-integration/b9eb118` (base `b55266b`). Backend đã push nhánh
  riêng; không đổi `main`. Đã fetch nhưng không pull/merge main mới của nhóm
  (`origin/main`: FE `42a53e8`, BE `2f70be1`) vào bản đang kiểm thử.
- Phạm vi chia sẻ: 72 file frontend gồm UI/BFF/service/schema, contract/example,
  generated types, test và docs; 30 file backend gồm cấu hình Admin local,
  sửa lỗi Auth/Company, test, script và docs. Các test/demo Application, Profile,
  Jobs và `unit-test-demo/` không thuộc Admin vẫn giữ local, chưa đưa vào commit.
- PASS lần chạy này: contract lint (4 warning cũ), gen:api, typecheck, lint
  (0 lỗi/10 warning cũ), 541 unit test/78 file; production build 53 trang.
  Sau sửa CSS chỉ đổi class/grid và đồng bộ chờ response trong E2E, đã lint
  các file TS liên quan, typecheck và build lại; không sửa logic nghiệp vụ.
- Playwright local: 5 kịch bản đạt qua các lần chạy. Lần đầu bị chặn do frontend
  3100 đang tắt; đã khởi động lại. Lần kế tiếp 3 PASS/2 FAIL; sửa chờ response
  sau reload và grid trang đơn hàng, sau đó chạy lại cả 2 ca lỗi đều PASS.
  Các ca bao gồm login/Admin screen, CRUD vị trí test với reload và cleanup,
  audit detail/location/statistics, bộ lọc đơn/hoàn tiền, lịch sử giao dịch,
  tra cứu doanh nghiệp và giao diện desktop/mobile.
- Phân biệt kiểm thử: ca dialog hoàn tiền/xác nhận thủ công dùng interception
  mô phỏng để kiểm tra UI, chống gửi trùng và nhập chứng từ; không phải kiểm thử
  ghi tài chính thật. Các luồng đọc và CRUD vị trí dùng Gateway/BFF local thật.
  Không hoàn tiền, hủy giao dịch tài chính hoặc gọi API production.
- Sửa thêm lỗi phát hiện khi kiểm thử: cột grid tự giãn theo bảng làm trang đơn
  hàng rộng 917px tại viewport 375px. Giới hạn riêng `.admin-orders-page` bằng
  `minmax(0, 1fr)`; đo lại scrollWidth=375px, không tràn ngang trang.
- Backend kiểm thử: Auth 7 PASS, Company 5 PASS, Gateway 18 PASS/6 suite;
  Notification gửi email 1 SKIPPED (test Disabled, không gửi email).
- Đã kiểm tra phạm vi staged và dòng thêm mới đối chiếu secret local. Không
  commit `.env`, `.env.local`, `.env.admin.local`, `.env.admin-test.local`, tmp,
  log, build hay evidence. Hash file cấu hình riêng không đổi trong đợt này.
  Secret SMTP từng có trong lịch sử cần chủ tài khoản thu hồi; commit mới loại
  bỏ literal, không rewrite lịch sử và không khẳng định mật khẩu cũ đã thu hồi.
- Các BLOCKED_BACKEND và điều kiện sandbox/pháp lý trước đó giữ nguyên; push
  code không có nghĩa các module người dùng/tin/giám sát đã có API đầy đủ.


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

### Phần vừa hoàn thiện

- Health/readiness và metrics Gateway; monitoring không bị chặn toàn màn. Nguồn chỉ Gateway/Redis, không giả health toàn cụm.
- Chi tiết4nhóm danh mục; cây địa giới Jobs theo cấp thật; bộ lọc ngành ở vị trí; không bật CRUD địa điểm khi chưa có API.
- Snapshot account/role/status, Company/status/ngành, Jobs/soft-delete và Payment thật; cách ly lỗi nguồn, timezone +07:00, không quét thống kê lớn.
- includeDeleted/counters Jobs, lựa chọn lọc ADMIN, trạng thái trước/sau audit có allowlist; sửa tràn bảng375px và không hiện0 khi API lỗi.

### Kiểm thử và giới hạn

- PASS:650/650unit(81file), tăng39so với611; contract lint/gen/typecheck/lint và build53trang. Lint còn10warning cũ, contract4warning cũ.
- PASS_REAL_BACKEND:19baseline +54core +15bổ sung;29HTTP checks hồi quy3vai trò, gồm sai Origin/cross-site với CSRF hợp lệ. Policy cũ cho phép thiếu Origin nếu không cross-site và CSRF hợp lệ; giữ nguyên, probe ID không tồn tại404. Kỳ vọng thiếu Origin403 ban đầu đã được sửa sau đối chiếu source, không sửa auth dùng chung. PASS_BROWSER_TEST:10case riêng biệt(4mới,6cũ), case tràn375px đã được sửa và chạy lại đúng case. Có lượt gián đoạn3100/HMR/cold compile; Webpack dev tự restart do heap1536MB trên máy8GB. Đã giữ bằng chứng lỗi và chạy lại ca cuối PASS bằng bản build production, không tính lần lỗi là PASS. Hiện giữ Next start3100; không kết luận dev ổn định.
- Ghi nghiệp vụ chỉ fixture riêng: lock/unlock, role roundtrip, unhide→PAUSED→hide; đọc lại sau reload và kiểm tra cleanup. Không giao dịch tài chính thật, không ghi VPS/Neon.
- BLOCKED Backend:Location CRUD/status/usage; App/recruitment stats; metadata danh mục/User/Company; service health/log/alert/metrics toàn cụm; audit đa dịch vụ và chế tài liên kết report. Tax provider còn fallback; positive finance cần sandbox/chứng từ.
- BACKEND_ONLY/RUNTIME_BLOCKED:POSTnotifications có ADMIN, nhưng Notification/Mongo chưa chạy và contract201 chưa bảo đảm insert khi preferences tắt; chưa thêm form gửi không đủ điều kiện nghiệp vụ/test. Không nhầm đây là thiếu endpoint.
- Candidate/Employer giữ nguyên mode:JOB/COMPANY thật, PROFILE/APPLICATION/MATCHING mock. Không gọi các phần còn mock là nghiệm thu Backend thật.

| Phân hệ | Tổng nhóm đã xác định | Đã nối | Nghiệm thu thật lượt này | Còn thiếu | Giới hạn / blocker |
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

Chi tiết mapping, file thay đổi, phân loại và lệnh khởi động test8000/Frontend3100: [audit](admin-api-audit.md#admin-full-20261201), [checklist](admin-api-inventory.md), [yêu cầu Backend](admin-backend-requirements.md), [môi trường](admin-environments.md). Kết thúc giữ8container healthy và Next start3100 hoạt động; `.env.local` nguyên byte, Backend source nguyên trạng; không commit/push/reset/pull.

<a id="admin-notifications-20261202"></a>
## Notification Admin đã nối thật — 02/12/2026

- NEWLY_CONNECTED: `/admin/notifications`, tab Hệ thống, chuông/popover, tạo một người nhận có xác nhận, hộp thư cá nhân, count, read/read-all và refetch 30 giây. Giữ adapter Candidate/Recruiter, HttpOnly/session/ADMIN/CSRF/Origin; không mock fallback.
- Runtime10 container healthy: thêm Notification và MongoDB test riêng. Mail/Firebase tắt; mạng Notification internal, không public cổng mới, không VPS/Neon. `.env.local` giữ nguyên byte.
- Backend cần sửa4file wiring/test để khởi động: scheduler độc lập, qualifier registry, heartbeat scheduler, test context. Không tạo REST API/migration hoặc đổi nghiệp vụ gửi;25 Backend tests PASS, không chạy RealEmailSendTest.
- Frontend684/684 unit test (82 file), tăng34; contract lint/gen/typecheck/lint/build PASS, giữ4contract và10lint warning cũ.
- PASS_REAL_BACKEND:73 kiểm tra luồng;11 revalidation/Origin sau khi sửa6 probe tên field Mongo;9 outage/recovery;8 pagination;16 smoke Admin cũ. Mongo xác nhận record/read_at thật; thiếu/sai quyền/CSRF/Origin bị từ chối. Preference skip trả201 nhưng không lưu đã kiểm chứng và phục hồi preference fixture.
- PASS_BROWSER_TEST:4 case riêng biệt (3 Admin,1 hồi quy cả Candidate/Recruiter); gồm1 case lỗi UI được inject riêng, không tính payload inject là Backend thật. Case hồi quy lỗi locator vùng toast ban đầu đã được sửa và chạy lại PASS. Thao tác đọc tất cả đã được thử với thông báo chưa đọc thật, count về 0 và trạng thái giữ đúng sau reload.375 px không tràn trang.
- Receipt chỉ accepted, persistence/delivery unverified; không coi201 là đã giao. Chưa có global sent-history nên không dựng giả. Chưa nối STOMP qua browser vì bearer phải ở HttpOnly; dùng polling. Email/push và UI hơn 10records NOT_TESTED.
- Các phần BACKEND_MISSING cũ (địa điểm CRUD, application/recruitment stats, system logs/alerts/global audit) giữ nguyên; không tự tạo API hoặc mở rộng các module đó.

Mapping 5 API, file thay đổi, nguồn/test/blocker và lệnh khởi động10 container/Frontend3100: [audit](admin-api-audit.md#admin-notifications-20261202). Ghi chú Notification BACKEND_ONLY/RUNTIME_BLOCKED ngày 01/12 là lịch sử; hiện nhóm 5 luồng đã được tích hợp và nghiệm thu local.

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

## Recruiter dashboard — 07/12/2026

- Nối hai API mới `/recruiter/dashboard/summary` và `/recruiter/dashboard/application-trends` qua BFF có session, kiểm tra recruiter và chuyển tiếp bearer token; dùng APPLICATION_DATA_MODE hiện có.
- Đồng bộ contract, generated types, ví dụ; tách schema/service/hook/UI/mock/test. Bốn thẻ toàn thời gian, biểu đồ theo period backend; không dùng các API stats cũ trong dashboard.
- Không dựng lịch phỏng vấn/phễu/xếp hạng từ mock trong dashboard thật; giữ liên kết đến trang nghiệp vụ. Có loading/empty/error và lỗi độc lập từng nguồn.
- Contract lint/typecheck/lint/build, 945 unit test và 2 browser test mock pass; runtime OpenAPI application-service có hai path. Chưa nghiệm thu số liệu doanh nghiệp thật qua BFF do chưa có phiên recruiter thật trong lượt này. Chi tiết: docs/recruiter-dashboard-integration.md.
