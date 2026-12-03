# Checklist Admin từ giao diện và source API — 01/12/2026

> Cập nhật mới: CRUD/usage địa điểm Company đã có Backend và đã nối, kiểm thử local ngày 02/12/2026. Các ghi chú thiếu Company location CRUD bên dưới là lịch sử. Jobs geography và bật/tắt location vẫn chưa có API tương ứng. Xem [kết quả](admin-api-audit.md#admin-locations-20261202).

> Cập nhật 02/12/2026: Notification đã nối và nghiệm thu local; ghi chú BLOCKED ngày01/12 phía dưới là lịch sử. Xem [kết quả mới](admin-api-audit.md#admin-notifications-20261202).

Mỗi dòng là một nhóm UI có tên, không phải số endpoint/nút hoặc tỷ lệ SRS. Real chỉ tính phạm vi được ghi nhận trong lượt này; các write cũ chưa chạy lại được phân biệt với thiếu API. Xem admin-api-audit.md và admin-backend-requirements.md.

| Module | Nhóm chức năng | Phân loại | Đã nối | Nghiệm thu thật lượt này | Giới hạn |
|---|---|---|---|---|---|
| Xác thực | Đăng nhập/đăng xuất | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Xác thực | Phiên/HttpOnly cookie | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Xác thực | ADMIN và điều hướng vai trò | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Xác thực | CSRF/Origin request ghi | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Dashboard | Thẻ tổng quan thật | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Dashboard | Biểu đồ doanh nghiệp theo kỳ | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Dashboard | Nhật ký gần đây/điều hướng | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Dashboard | Cách ly lỗi từng nguồn | PARTIALLY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Đã sửa và PASS_UNIT_TEST; không cố ý dừng service để thử outage thật. |
| Người dùng | Danh sách/tìm kiếm/lọc/phân trang | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Người dùng | Chi tiết | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Người dùng | Khóa/mở khóa | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Người dùng | Đổi vai trò | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Người dùng | Lịch sử | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Người dùng | Bộ lọc quyền ADMIN | API_AVAILABLE_NOT_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Người dùng | Lần đăng nhập gần nhất | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | AdminUserDetailResponse không có dữ liệu và chưa có API ADMIN aggregate phù hợp. |
| Người dùng | Số CV | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | AdminUserDetailResponse không có dữ liệu và chưa có API ADMIN aggregate phù hợp. |
| Người dùng | Số hồ sơ ứng tuyển | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | AdminUserDetailResponse không có dữ liệu và chưa có API ADMIN aggregate phù hợp. |
| Người dùng | Số vi phạm | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | AdminUserDetailResponse không có dữ liệu và chưa có API ADMIN aggregate phù hợp. |
| Doanh nghiệp | Danh sách/tìm/lọc/phân trang | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Doanh nghiệp | Chi tiết và metadata tài liệu | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Doanh nghiệp | Đình chỉ/khôi phục | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Doanh nghiệp | Số tin thật | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Doanh nghiệp | Lịch sử xử lý | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Doanh nghiệp | Quyết định xác minh hồ sơ | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Giữ integration; không tạo bằng chứng pháp lý hoặc ghi vào hồ sơ không phải test để nghiệm thu lại. |
| Doanh nghiệp | Duyệt/từ chối tài liệu | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Giữ integration; không tạo bằng chứng pháp lý hoặc ghi vào hồ sơ không phải test để nghiệm thu lại. |
| Doanh nghiệp | Tra MST/ngành/hộ kinh doanh | PARTIALLY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Transport/UI đã nối; Backend provider có fallback minh họa, chưa nghiệm thu nguồn đăng ký thật. |
| Doanh nghiệp | Thông tin chủ sở hữu | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | CompanyResponse/verification DTO thiếu field hoặc không lưu ghi chú; xem yêu cầu Backend. |
| Doanh nghiệp | Ngày xác minh hồ sơ | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | CompanyResponse/verification DTO thiếu field hoặc không lưu ghi chú; xem yêu cầu Backend. |
| Doanh nghiệp | Lý do từ chối cấp hồ sơ | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | CompanyResponse/verification DTO thiếu field hoặc không lưu ghi chú; xem yêu cầu Backend. |
| Tin tuyển dụng | Danh sách/tìm/lọc/phân trang | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tin tuyển dụng | Chi tiết | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tin tuyển dụng | Ẩn/mở ẩn | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tin tuyển dụng | Lịch sử | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tin tuyển dụng | Duyệt/từ chối | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Nghiệp vụ đã nối; unit/regression giữ nguyên, không lặp hành động không thể hoàn nguyên trên fixture đã xử lý. |
| Tin tuyển dụng | Xóa mềm | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Nghiệp vụ đã nối; unit/regression giữ nguyên, không lặp hành động không thể hoàn nguyên trên fixture đã xử lý. |
| Tin tuyển dụng | Đọc tin xóa mềm từ danh sách | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tin tuyển dụng | Bộ đếm lượt xem/ứng tuyển theo tin | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Báo cáo vi phạm | Danh sách/chi tiết báo cáo | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Báo cáo vi phạm | Mở đối tượng Admin kể cả tin HIDDEN/deleted | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Báo cáo vi phạm | Trạng thái và ghi chú | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Không sửa kết luận báo cáo đã có chỉ để thử lại phần không thay đổi. |
| Báo cáo vi phạm | Chế tài nguyên tử liên kết báo cáo | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Thiếu command reportId/actionId/idempotency và lưu kết quả liên kết. |
| Danh mục | Ngành nghề danh sách/tìm/lọc/phân trang | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Ngành nghề chi tiết thật | API_AVAILABLE_NOT_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Ngành nghề CRUD | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Giữ mutation đã hoàn thiện; không chạy lại toàn bộ CRUD trong lượt bổ sung phần đọc. |
| Danh mục | Vị trí danh sách/tìm/lọc/phân trang | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Vị trí chi tiết thật | API_AVAILABLE_NOT_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Vị trí CRUD | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Giữ mutation đã hoàn thiện; không chạy lại toàn bộ CRUD trong lượt bổ sung phần đọc. |
| Danh mục | Kỹ năng danh sách/tìm/lọc/phân trang | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Kỹ năng chi tiết thật | API_AVAILABLE_NOT_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Kỹ năng CRUD | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | Giữ mutation đã hoàn thiện; không chạy lại toàn bộ CRUD trong lượt bổ sung phần đọc. |
| Danh mục | Vị trí bật/tắt/ngành cha và bộ lọc ngành | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Số doanh nghiệp của ngành | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Bật/tắt ngành | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | DTO/model hiện không có field/count hoặc bộ lọc aggregate đủ để BFF tính chính xác. |
| Danh mục | Bật/tắt và bí danh kỹ năng | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | DTO/model hiện không có field/count hoặc bộ lọc aggregate đủ để BFF tính chính xác. |
| Danh mục | Usage vị trí/kỹ năng | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | DTO/model hiện không có field/count hoặc bộ lọc aggregate đủ để BFF tính chính xác. |
| Danh mục | Địa điểm Company đọc/tìm/phân trang/chi tiết | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | Cây địa giới Jobs PROVINCE/WARD | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Danh mục | CRUD địa điểm | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Company và Jobs chỉ có API đọc; hai bộ ID riêng, không ghép bừa. |
| Danh mục | Bật/tắt địa điểm | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Company và Jobs chỉ có API đọc; hai bộ ID riêng, không ghép bừa. |
| Danh mục | Usage địa điểm | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Company và Jobs chỉ có API đọc; hai bộ ID riêng, không ghép bừa. |
| Tài chính | Danh sách/tìm/lọc/phân trang/chi tiết đơn | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tài chính | Thống kê đơn/doanh thu | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tài chính | Lịch sử giao dịch | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tài chính | Danh sách/lịch sử hoàn tiền | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Tài chính | Hủy đơn | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | NOT_TESTED positive write trong lượt này; không có sandbox/chứng từ xác minh an toàn. Không thiếu integration. |
| Tài chính | Yêu cầu hoàn tiền | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | NOT_TESTED positive write trong lượt này; không có sandbox/chứng từ xác minh an toàn. Không thiếu integration. |
| Tài chính | Xác nhận hoàn thủ công | ALREADY_CONNECTED | Có | Chưa/chỉ Unit hoặc thiếu điều kiện | NOT_TESTED positive write trong lượt này; không có sandbox/chứng từ xác minh an toàn. Không thiếu integration. |
| Nhật ký quản trị | Danh sách/tìm/lọc/phân trang Company audit | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Nhật ký quản trị | Chi tiết thật | ALREADY_CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Nhật ký quản trị | Mã trạng thái trước/sau allowlist | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Nhật ký quản trị | Global audit Auth/Jobs/Payment | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Có history theo đối tượng, chưa có global list/detail nhiều service. |
| Giám sát | Health Gateway/Redis | API_AVAILABLE_NOT_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Giám sát | Metrics request/5xx/mean Gateway | API_AVAILABLE_NOT_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Giám sát | Health từng microservice | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Chưa có nguồn/route ADMIN an toàn đầy đủ. Không proxy Actuator/Docker socket hoặc coi circuit CLOSED là healthy. |
| Giám sát | Nhật ký hệ thống | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Chưa có nguồn/route ADMIN an toàn đầy đủ. Không proxy Actuator/Docker socket hoặc coi circuit CLOSED là healthy. |
| Giám sát | Cảnh báo và ghi nhận xử lý | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Chưa có nguồn/route ADMIN an toàn đầy đủ. Không proxy Actuator/Docker socket hoặc coi circuit CLOSED là healthy. |
| Giám sát | Uptime/p95/CPU/RAM toàn cụm | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Chưa có nguồn/route ADMIN an toàn đầy đủ. Không proxy Actuator/Docker socket hoặc coi circuit CLOSED là healthy. |
| Thống kê | Snapshot tài khoản/vai trò/trạng thái | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Thống kê | Snapshot doanh nghiệp/xác minh/đình chỉ | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Thống kê | Snapshot tin mọi trạng thái/xóa mềm | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Thống kê | Doanh nghiệp liên kết theo ngành | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Thống kê | Snapshot tài chính | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Thống kê | Metrics Gateway có scope | PARTIALLY_CONNECTED→CONNECTED | Có | Có, trong phạm vi mô tả | — |
| Thống kê | Biểu đồ Company ngày/tuần/tháng | PARTIALLY_CONNECTED | Có | Có, trong phạm vi mô tả | Giới hạn1000 bản ghi và timezone +07:00; quy mô lớn cần aggregate Backend. |
| Thống kê | Hồ sơ ứng tuyển/status/ngành | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Thiếu API Admin tổng hợp theo thời gian; không quét toàn DB hoặc dùng API ownership của Candidate/Recruiter. |
| Thống kê | Tuyển dụng/ngành/doanh nghiệp/hires | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Thiếu API Admin tổng hợp theo thời gian; không quét toàn DB hoặc dùng API ownership của Candidate/Recruiter. |
| Thống kê | Chuỗi users/jobs/logins/AI và doanh thu theo ngày | BACKEND_MISSING | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Thiếu API Admin tổng hợp theo thời gian; không quét toàn DB hoặc dùng API ownership của Candidate/Recruiter. |
| Thông báo Admin | Tạo thông báo POST /api/v1/notifications | BACKEND_ONLY / RUNTIME_BLOCKED | Chưa | Chưa/chỉ Unit hoặc thiếu điều kiện | Notification Service/Mongo không thuộc runtime test8container; tạo201 còn phụ thuộc preferences để thực sự insert. Chưa có nghiệp vụ gửi thủ công và xác nhận lưu/delivery đầy đủ; không gửi thông báo thật. |

<a id="admin-notifications-20261202"></a>
## Cập nhật Notification — 02/12/2026

Notification không còn RUNTIME_BLOCKED trên máy local này: đã chạy Notification/Mongo test, sửa wiring scheduler, nối năm API cho ADMIN và kiểm thử thật. Các ghi chú BACKEND_ONLY/RUNTIME_BLOCKED ngày 01/12 phía trên được giữ làm lịch sử; các thiếu sót ngoài Notification vẫn còn hiệu lực. Xem [kết quả và giới hạn hiện tại](admin-api-audit.md#admin-notifications-20261202). Email/push và STOMP browser chưa nghiệm thu;201 không bảo đảm lưu/giao. Không tạo lại API Notification đã có.
