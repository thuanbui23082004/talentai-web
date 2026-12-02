# Các phần Admin còn cần Backend — rà soát source local 01/12/2026

> Cập nhật mới: CRUD/usage địa điểm Company đã có Backend và đã nối, kiểm thử local ngày 02/12/2026. Các ghi chú thiếu Company location CRUD bên dưới là lịch sử. Jobs geography và bật/tắt location vẫn chưa có API tương ứng. Xem [kết quả](admin-api-audit.md#admin-locations-20261202).

> Cập nhật 02/12/2026: Notification đã nối và nghiệm thu local; ghi chú BLOCKED ngày01/12 phía dưới là lịch sử. Xem [kết quả mới](admin-api-audit.md#admin-notifications-20261202).

Đây là **đề xuất cần thống nhất**, không phải danh sách endpoint đã tồn tại. Không có API Backend hoặc migration nào được tạo trong đợt Frontend này. Không dùng SRS. Source `feat/admin-local-integration/de85f15`; runtime test dùng snapshot2de0d1b và Paymentbaseline. Các controller liên quan khớp snapshot source; nghiệm thu HTTP được ghi riêng trong `admin-api-audit.md`.

## 1. Quản trị địa điểm: hai mô hình khác nhau

**Hiện có**:

- Company: `CompanyController GET /api/v1/locations`; `LocationResponse(id,name,region)`, `domain/model/Location`, `LocationRepository`. Không có parent/type/active trong DTO/domain model này.
- Jobs: `JobLocationController GET /api/v1/job-locations?parentId`; `JobLocationService.LocationResponse(id,code,name,type,parentId)`, `AdministrativeLocationRepository`. Entity `jobs.locations` dùng **PROVINCE/WARD**, không có cấp huyện. Không có trường active hoặc API mutation.
- Gateway có route `/locations`→Company và `/job-locations`→Jobs. FE đã nối đọc/chi tiết Company và cây Jobs, hai bộ ID tách biệt. Không gọi CRUD Recruiter để thay CRUD danh mục.

**Đề xuất**: Company bổ sung `AdminLocationController`/use case riêng với `POST /api/v1/admin/locations`, `GET/PUT/DELETE /api/v1/admin/locations/{id}`. `LocationUpsertRequest` chỉ gồm trường thuộc mô hình Company đã thống nhất (`name`, `region`; active chỉ sau khi có thiết kế lưu trữ). `AdminLocationResponse` gồm ID, tên/vùng và số liên kết đang dùng khi có aggregate chính xác. Jobs, nếu cần quản trị địa giới, dùng controller riêng `/api/v1/admin/job-locations`, DTO gồm code/name/type/parentId theo mô hình PROVINCE/WARD thực tế. Không nhập ID của Company vào quan hệ Jobs.

**Quy tắc**: ADMIN ở gateway và service; mã/tên hợp lệ, chống trùng, mã cha tồn tại/đúng cấp, chống tự tham chiếu/chu trình. DELETE409 `LOCATION_IN_USE` khi còn liên kết; không cascade xóa công ty/tin/hồ sơ. Nếu có bật/tắt thì phải lưu trạng thái, định nghĩa ảnh hưởng đến lựa chọn Candidate/Employer và dữ liệu cũ. Gateway thêm hai route Admin tương ứng, không thay route đọc công khai. Test quyền401/403, trùng409, parent422, liên kết409, update/reload và hồi quy Company/Jobs/Candidate/Employer. Không chạy migration trên Neon nhóm để thử.

## 2. Metadata danh mục chưa được API trả

- `AdminIndustryController`/`IndustryService` đã có CRUD/detail và `companyCount`; FE đã nối. Không có persisted isActive của ngành. Nếu bổ sung bật/tắt: đề xuất `PATCH /api/v1/admin/industries/{id}/status`, body `{isActive:boolean}`, response thật; không thay `companyCount` bằng số tin.
- `AdminJobCategoryController`/`JobCategoryService` đã có CRUD/detail, industryId tùy chọn và isActive. Có kiểm tra CATEGORY_IN_USE khi xóa nhưng `AdminJobCategoryResponse` **không trả jobCount**; Admin Jobs không có bộ lọc categoryId để BFF tính chính xác bằng totalElements. Đề nghị thêm count aggregate vào DTO/detail hoặc endpoint count theo category; không quét toàn bộ tin để tạo số sử dụng.
- `SkillController`, `SkillUpsertRequest` hiện chỉ `skillName`; chưa có alias/isActive/usageCount. Nếu nhóm xác nhận cần: bổ sung DTO, lưu trữ và validation alias chống trùng/chuẩn hóa; expose detail/list/create/update theo contract mới và count số tin dùng DISTINCT. Không chỉ thêm nút FE hoặc bỏ trường khỏi payload rồi báo đã lưu.
- Test status/alias tồn tại sau reload, trùng tên/bí danh, ràng buộc xóa skill/category đang dùng, dữ liệu công khai không bị mất liên kết. Mọi mutation mới phải kiểm tra ADMIN và được review ảnh hưởng đến các form Candidate/Employer.

## 3. Ứng tuyển và tuyển dụng toàn hệ thống

`application-service/interfaceadapter/controller/rest/ApplicationController` chỉ có:

- Candidate: tạo/list/rút hồ sơ của mình.
- Recruiter: list hồ sơ tin thuộc công ty và chuyển trạng thái.
- Detail/history/download có `READ` kiểm tra Candidate/Recruiter và ownership. Actor domain hiện chỉ biểu diễn hai quyền đó.

Không có Admin application/statistics controller; CQRS/read projection không tự trở thành API ADMIN. Không dùng bearer Admin giả dạng Recruiter hoặc quét các công ty/tin để đọc hồ sơ sở hữu.

**Đề xuất** `AdminApplicationStatisticsController` tại Application (hoặc service tổng hợp được Backend thống nhất):

| Endpoint đề xuất | Request/query | Response cần có |
|---|---|---|
| GET `/api/v1/admin/stats/applications` | from/to, interval day/week/month, industryId/companyId tùy chọn, timezone được allowlist | total, byStatus, byIndustry, points, định nghĩa kỳ, collectedAt/source/asOf |
| GET `/api/v1/admin/stats/recruitment` | cùng kỳ/phạm vi | jobs, recruitingCompanies, applications, hires theo ngành/doanh nghiệp; timeToHire chỉ khi có mốc thời gian chuẩn |

Enum Application thực tế: `submitted, reviewing, shortlisted, interview_scheduled, offered, rejected, withdrawn, hired`. `hired` là dữ liệu tuyển thành công; không suy từ PAID hoặc tin CLOSED. Quy định rõ sự kiện được đếm (thời gian nộp hay chuyển trạng thái), cách loại trùng và hồ sơ withdrawn. Khi có topCompanies/byIndustry, dữ liệu phải là tổng hợp trên đầy đủ phạm vi, không phải trang đầu. DB/query/projection phải có khóa job–industry–company rõ ràng; không suy ngành từ văn bản tiêu đề. Phân trang danh sách breakdown nếu quá lớn, giới hạn kỳ/truy vấn và index phù hợp.

Quyền: ADMIN ở cả gateway/service; không trả CV, email ứng viên hoặc payload sự kiện trong số liệu tổng hợp. Gateway thêm `/api/v1/admin/stats/applications` và `/recruitment`→service chịu trách nhiệm **trước các route rộng hơn**. Test non-ADMIN403, ranh ngày +07:00, empty thật0, lỗi dependency không thành0, DISTINCT, nhiều trang, hired đúng enum và không làm lộ hồ sơ sở hữu.

## 4. Chuỗi thời gian và thống kê quy mô lớn

FE hiện lấy snapshot tài khoản/doanh nghiệp/tin bằng **count totalElements với size1**, không tải mọi tài khoản/tin. Đã có số tổng và số theo các bộ lọc thật; roles có thể chồng lấn. Chưa có API date aggregate cho Auth/Jobs. Biểu đồ Company cũ đọc createdAt theo ngày Việt Nam; đã chặn trên1000 doanh nghiệp, không âm thầm cắt trang hoặc quét quy mô lớn.

Đề xuất GET `/api/v1/admin/stats/users`, `/companies`, `/jobs` theo service sở hữu, query from/to/interval/timezone và phạm vi đã được hỗ trợ. Response `total/byStatus/byRole/points` với định nghĩa rõ: active = ACTIVE và không locked; DISABLED/locked có thể giao nhau; tin xóa mềm có hay không; publishedAt hay createdAt; quyền nhiều vai trò không cộng để suy tổng; EXPIRED phải nhất quán. Query aggregate tại DB/read store, không buộc BFF tải toàn bộ database. Gateway map từng route về đúng service. Test boundary/timezone, pagination không ảnh hưởng count, lỗi không thành0 và giới hạn kỳ.

**Điểm cần Backend xác nhận**: `JobSpecifications.adminFilter` lọc `status` đã lưu, trong khi `AdminJobDetailResponse.from` dùng `JobEligibilityPolicy.effectiveStatus` trả EXPIRED khi ACTIVE/PAUSED quá deadline. Khi scheduler chưa cập nhật, số lọc ACTIVE có thể khác số tin công khai còn hiệu lực. FE không sửa nghiệp vụ này; snapshot mới mô tả số theo bộ lọc Backend. Cần thống nhất filter/count và trạng thái hiệu lực, kể cả read-store CQRS; test khi scheduler tắt/chậm và deadline vừa qua.

## 5. Monitoring, log và cảnh báo

**Đã khai thác**: Gateway `/health`, `/health/ready` (ping Redis), `/metrics`. BFF ADMIN chỉ trả hai nguồn đã kiểm tra và aggregate metrics allowlist; không trả circuit target URL hoặc mở Actuator/Docker socket. HTTP5xx rate/mean latency là snapshot tích lũy kể từ process Gateway khởi động, không phải p95/uptime/CPU/RAM toàn cụm. Không suy healthy từ CLOSED circuit.

Chưa có route Gateway bảo vệ cho health từng microservice hoặc API log/cảnh báo. Java Actuator/AI metrics ở nội bộ không đồng nghĩa được phép proxy tùy ý; runtime8container hiện không chạy Application/Profile/AI. Không mở cổng public mới.

Đề xuất Backend/Gateway/observability layer:

- `GET /api/v1/admin/monitoring/services`: allowlist ID service, UP/DOWN/UNKNOWN/UNAVAILABLE, checkedAt, probe latency/phạm vi. Service đích cấu hình server, không nhận URL tùy ý.
- `GET /api/v1/admin/system-logs` và `/{id}`: DTO đã che thông tin nhạy cảm, timestamp/service/level/message/requestId; q/service/level/from/to/page/size. Không dùng Company audit để thay system log.
- `GET /api/v1/admin/anomalies` và `/{id}`; `PATCH /{id}` nhận status reviewed/dismissed, note và version/idempotency theo thiết kế Backend. Response nguồn cảnh báo, severity, thời gian, evidence tối thiểu, người/thời gian xử lý;409 nếu đã xử lý/phiên bản cũ. Chỉ có cảnh báo thật do nguồn thu thập tạo, không tự dựng từ UI.
- `GET /api/v1/admin/stats/system-metrics`: chỉ tiêu nào thực đo mới trả; bắt buộc source/scope/window/collectedAt/asOf, unit rõ. p95 cần histogram/quantile thật; uptime cần chuỗi đo; CPU/RAM cần nguồn đo tương ứng. Không đưa target URL/secret/env/stack trace thô ra client.

Gateway và service đều ADMIN; không expose Actuator chung. Test invalid URL không có SSRF, non-ADMIN401/403, missing scope UNKNOWN, dependency lỗi không thànhUP/0, redaction, date/page, review concurrent409, ghi nhật ký và reload. Không ảnh hưởng các API Candidate/Employer hoặc quyền sở hữu.

## 6. Tài khoản và doanh nghiệp: dữ liệu DTO còn thiếu

- `AdminUserDetailResponse` có basic info/roles/status/lockedAt/createdAt/updatedAt, không có lastLoginAt/CV count/application count/violation count. Không lấy pageCount hoặc ngày cập nhật làm lần đăng nhập. Đề xuất field optional có nguồn/asOf/availability hoặc endpoint GET `/api/v1/admin/users/{id}/statistics` sau khi xác định hợp đồng nội bộ Auth–Profile–Application–Reports được phép phục vụ ADMIN. Khi thiếu nguồn thì trả unavailable/không có field, không0. Test locked/role update không làm lộ hồ sơ, non-ADMIN403 và dữ liệu thật sau thay đổi.
- `CompanyResponse` không có ownerUserId/owner info, company verifiedAt/rejectedAt/rejectionReason. Không thể tự nối Auth detail khi DTO không cho biết owner ID; không suy owner từ contactEmail. Ngày duyệt tài liệu không phải ngày duyệt công ty. `decideVerification` hiện chỉ nhận trạng thái và không lưu ghi chú hồ sơ. Đề xuất mở rộng DTO/review request phù hợp trong `CompanyController`/`CompanyService`, lưu lý do bắt buộc khi từ chối, người và thời gian; giữ ghi chú hồ sơ tách lý do từng tài liệu. Xác minh API hiện tại không làm lại.
- Đã có suspend/restore, jobCount từ tổng tin Admin, history từ Company audit có lọc. Không cần Backend tạo API trùng các phần này. Nếu cần lịch sử đầy đủ xác minh từ trước, Backend phải lưu sự kiện chuẩn thay vì FE tự dựng.

Gateway giữ route Admin Users/Companies hiện có; chỉ thêm route mới nếu cần, không thay role/ownership của Candidate/Recruiter. Test phản hồi review, ràng buộc doanh nghiệp đình chỉ, owner đúng ID, reload ghi chú, nguồn thiếu không thành0.

## 7. Chế tài liên kết báo cáo

Hiện có report GET/PATCH status/adminNote, Admin Jobs hide/soft-delete và Company suspend/restore. **Chưa có command report-linked** với reportId, trạng thái phiên bản và kết quả chế tài nguyên tử. Chuyển báo cáo sang RESOLVED không có nghĩa đã ẩn tin. FE đã có link tới tin Admin, kể cả HIDDEN/deleted; không dựng workflow hai bước rồi báo thành công toàn bộ khi chỉ một bước lưu được.

Đề xuất tại service điều phối được Backend chọn: POST `/api/v1/admin/reports/{id}/actions`, request `{action,reason,targetId,expectedVersion,idempotencyKey}`; response `{reportId,actionId,targetId,result,reportStatus,...timestamps}`. Chỉ cho phép action phù hợp loại đối tượng, target phải khớp báo cáo; reason bắt buộc; chỉ đóng báo cáo sau khi chế tài thực thi thành công. Dùng outbox/saga/idempotency hoặc transaction phù hợp, lưu admin/time/trạng thái trước/sau và thông báo theo quy trình. Không xóa vật lý bằng chứng. Tests: sai target422, non-ADMIN403, thiếu reason422, lỗi downstream không RESOLVED giả, retry không chế tài trùng, conflict409 và reload kết quả liên kết. Không gửi lệnh trên dữ liệu thật để thử.

## 8. Nhật ký quản trị liên dịch vụ

`AdminAuditLogController` Company là nguồn của màn danh sách hiện tại. Auth `/admin/users/{id}/history` và Jobs `/admin/jobs/{id}/history` là lịch sử theo đối tượng, đã nối tại chi tiết; không có API global audit cho hai nguồn này. Payment transactions/refunds không tự là nhật ký Admin đầy đủ.

Đề xuất bổ sung publisher/store/consumer và DTO audit chuẩn ở service sở hữu; aggregator Admin list/detail theo source/actor/action/target/from/to/page/size. Có id/source/eventId/correlationId/occurredAt/result và allowlist thay đổi; xử lý trùng event, định nghĩa retention và completeness. Quyền ADMIN, chỉ đọc, không update/delete qua UI; không password/token/CV thô. Gateway có route bảo vệ riêng hoặc mở rộng nguồn của route hiện có sau khi contract thống nhất. Test lọc nhiều service, tổng/phân trang chính xác, redaction, event trùng và source outage không ngầm coi là không có lịch sử.

FE đã hiển thị phần mã trạng thái trước/sau khi Company thực sự ghi nhận. Không dump oldValue/newValue tùy ý: một số giá trị là chuỗi mô tả tự do. Để hiển thị diff đầy đủ, Backend cần DTO thay đổi có field allowlist và cơ chế che dữ liệu, không chỉ thêm `<pre>` cho raw snapshot.

## Những phần không phải thiếu Backend

- Roles, unhide, company suspend/restore, CRUD industry/category/skill, read locations/hierarchy, tax lookup, order/refund/cancel/transactions, Company audit detail, health/metrics Gateway: đã có API phù hợp và đã nối ở Frontend theo bảng audit.
- Hoàn tiền/manual-complete: integration đã có; positive write còn BLOCKED bởi payment sandbox/chứng từ test, **không đề nghị tạo API mới**.
- Tax lookup: Backend hiện có thể trả minh họa khi thiếu provider key. Cần sửa hợp đồng nguồn/fallback hoặc trả lỗi rõ và nghiệm thu bằng provider thật; HTTP200 không chứng minh dữ liệu pháp lý. Không tạo lại endpoint tra cứu.

## API có sẵn nhưng ngoài runtime/chưa đủ contract để dựng form Admin

`notification-service/NotificationController POST /api/v1/notifications` có `@PreAuthorize(hasRole('ADMIN'))`, DTO `CreateNotificationRequest(recipientId,recipientEmail,type,channel,subject,body,actionUrl,metadata)` và Gateway route `/notifications` đã có. Đây **không phải endpoint còn thiếu**.

Runtime test hiện chưa có Notification Service và MongoDB; không nối tạm Mongo/SMTP của nhóm. Source `NotificationApplicationService.create` chỉ insert nếu `wantsInApp`, phụ thuộc preferences, nhưng vẫn có thể trả object/201 khi không insert. Vì vậy cần làm rõ nghiệp vụ gửi thủ công, phản hồi accepted/persisted/delivery/skipped và cách xác nhận kết quả; không cho FE đồng nhất201với đã lưu/đã gửi.

Phân loại BACKEND_ONLY/RUNTIME_BLOCKED, chưa tạo form gửi khi chưa đủ bằng chứng contract. Nếu triển khai tiếp: dùng Mongo test riêng, chặn outbound email/push thật, recipient test đã xác minh, channel/type theo enum thực; ADMIN ở BFF/Gateway/service, CSRF/Origin, không retry ghi tự động, định nghĩa idempotency theo eventKey được Backend hỗ trợ. Kiểm tra trường hợp preferences tắt, channel email lỗi, tạo trùng, ghi DB thật và reload dưới đúng chủ sở hữu thông báo; không dùng API hộp thư của Candidate/Recruiter để Admin vượt quyền xem người khác. Không yêu cầu Backend tạo API trùng.

<a id="admin-notifications-20261202"></a>
## Cập nhật Notification — 02/12/2026

Notification không còn RUNTIME_BLOCKED trên máy local này: đã chạy Notification/Mongo test, sửa wiring scheduler, nối năm API cho ADMIN và kiểm thử thật. Các ghi chú BACKEND_ONLY/RUNTIME_BLOCKED ngày 01/12 phía trên được giữ làm lịch sử; các thiếu sót ngoài Notification vẫn còn hiệu lực. Xem [kết quả và giới hạn hiện tại](admin-api-audit.md#admin-notifications-20261202). Email/push và STOMP browser chưa nghiệm thu;201 không bảo đảm lưu/giao. Không tạo lại API Notification đã có.
