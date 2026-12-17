# Lịch Ngày và kéo đổi lịch phỏng vấn

Theo yêu cầu giao diện ngày 13/12/2026. Đây là đặc tả của task, không bổ sung yêu cầu SRS.

## Giao diện

- Khoảng đệm trang desktop: 20px trên, 24px hai bên, 20px dưới; mobile: 14/16/16px. Giữ khung vừa viewport và cuộn nội bộ.
- Card Ngày nền trắng, ô ngày/giờ bên trái, vòng phỏng vấn và trạng thái phía trên, vị trí/hình thức ở giữa, avatar/tên ứng viên ở chân card. Toàn phần nội dung mở trang chi tiết; nút kéo riêng tránh bấm nhầm.
- Lưới Ngày 160px/giờ để buổi một giờ chứa được card 156px. Lưới Tuần vẫn 56px/giờ, card tối thiểu 64px ưu tiên tên, giờ và trạng thái. Card ngắn giữ đúng mốc bắt đầu và ghi rõ thời lượng thật; việc bố trí cột tính cả chiều cao hiển thị.
- Ngày có lịch mở gần buổi đầu tiên, ngày trống vẫn bắt đầu 08:00. Chừa khoảng cuộn cuối để đọc/bấm trọn card cuối ngày. Ứng viên dùng giao diện và thang giờ hiện có.

## Đổi thời gian

Dùng `@dnd-kit/core` đã có trong dự án, không thêm dependency. Tách phần kéo, card, helper thời gian và dialog xác nhận để review độc lập. Chỉ nhà tuyển dụng có luồng này; API/BFF vẫn kiểm tra quyền và nghiệp vụ.

1. Lịch phải `scheduled`, chưa bắt đầu và chưa có kết quả. Nháp/chờ phản hồi/đã xác nhận/từ chối có thể được đề xuất lại khi còn trong tương lai. Hoàn thành, hủy và buổi đã bắt đầu không có nút kéo.
2. Kéo bằng chuột, giữ nút kéo trên cảm ứng, hoặc dùng Space + phím mũi tên + Space. Lên/xuống dịch 15 phút; Tuần hỗ trợ đổi ngày. Escape hoặc thả ngoài lưới giữ lịch cũ.
3. Lưới dùng GMT+7, làm tròn giờ bắt đầu tới 15 phút. Giữ chính xác thời lượng, kể cả giây và buổi kết thúc qua ngày sau; không sửa dữ liệu khi đang kéo.
4. Sau khi thả, đọc chi tiết lịch mới nhất và mở xác nhận Trước/Sau. Nút Giữ lịch cũ không gọi PATCH. Chặn thời gian quá khứ và các xung đột cùng hồ sơ đã biết trong collection; backend vẫn là nguồn quyết định đối với lịch ngoài phạm vi đã tải.
5. Xác nhận gọi đúng một PATCH `/recruiter/interviews/{interviewId}` với `version`, `startTime`, `endTime`. Không gửi lại vòng, lời nhắn, địa điểm hoặc người phỏng vấn. Không tự retry ghi.
6. Nháp vẫn riêng tư. Lời mời đã gửi quay về `pending` và tăng revision theo backend để ứng viên xác nhận lại. Dialog giải thích trước khi lưu.
7. Version thay đổi/409: giữ thời gian đề xuất, khóa nút lưu, tải và yêu cầu xác nhận đã xem bản mới. Nếu thời lượng đã đổi, tính lại giờ kết thúc từ thời lượng bản vừa xem. Lỗi tải/lưu giữ dialog; trạng thái/thời gian không còn hợp lệ khóa thao tác.

## Lỗi Đang xem xét → Ứng viên phù hợp

Luồng `reviewing → shortlisted` đã có trong contract và domain backend. Đối chiếu chỉ đọc hồ sơ Frontend Developer (Junior) cho thấy PostgreSQL đã lưu `shortlisted/version=2` từ 08/12, trong khi Elasticsearch/Kafka cũ chỉ có `reviewing/version=1`. Gửi lại version 1 bị từ chối hợp lệ bởi optimistic locking.

Ngày 13/12 đã phục hồi task `application-postgres-cdc` từ FAILED; lỗi task liên quan kết nối PostgreSQL lấy encoding, nhật ký dịch vụ có lỗi DNS/kết nối trước đó. Chỉ restart task không tự bổ sung sự kiện lịch sử đã thiếu. Đã snapshot đúng một hồ sơ và lịch sử từ PostgreSQL qua connector `initial_only` tạm, giữ offset/config/slot luồng chính. Snapshot xác nhận chỉ mục trở về `shortlisted/version=2` và có đủ lịch sử version 0/1/2; connector tạm được gỡ. Không UPDATE hồ sơ, không phát lại thao tác chuyển trạng thái và không gửi lời mời thật.

Frontend/BFF bổ sung:

- Giữ mã `STALE_VERSION` thay vì gộp mọi 409; thông báo phân biệt phiên bản cũ, chuyển bước không hợp lệ và thiếu quyền.
- Sau thành công/lỗi, làm mới song song chi tiết, bảng theo dõi và danh sách liên quan. Không tự gửi lại thay đổi trạng thái.
- Chi tiết và bảng theo dõi giữ bản ghi đã xác nhận khi read model còn trả version thấp hơn. Version mới hơn từ server vẫn được chấp nhận.

Các kiểm thử nghiệp vụ dùng mock. Chẩn đoán thật chỉ đối chiếu và tái đồng bộ projection; không dùng mock pass để khẳng định mọi thao tác backend thật đã được nghiệm thu.

Tham khảo cách dùng [drag handle của dnd-kit](https://dndkit.com/legacy/api-documentation/draggable/) và [snapshot có điều kiện của Debezium 3.0](https://debezium.io/documentation/reference/3.0/connectors/postgresql.html#postgresql-property-snapshot-select-statement-overrides).
