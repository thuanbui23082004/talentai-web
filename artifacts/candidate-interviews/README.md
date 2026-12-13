# Lịch phỏng vấn ứng viên TalentAI

Mở `index.html` để xem desktop Danh sách/Ngày/Tuần/Tháng, chi tiết chờ phản hồi/đã xác nhận,
modal từ chối và mobile danh sách/chi tiết. Các ảnh dùng dữ liệu mock xác định,
không gửi phản hồi cho lịch thật. Mốc kiểm thử: 13/12/2026, Asia/Ho_Chi_Minh.

Trang thực tế: `http://localhost:5173/candidate/interviews`.
API và các giới hạn kiểm chứng: `docs/candidate-interviews-integration.md`.

Các ảnh `workspace-*` kiểm tra padding giống nhà tuyển dụng, bố cục toàn chiều
rộng, đủ bảy cột tháng ở 1280/1660px và cuộn nội bộ trên mobile. Bộ chọn Khoảng
ngày dùng component chung, giữ bộ lọc khi quay lại từ chi tiết.

Các ảnh `shared-*` kiểm tra card dùng chung với nhà tuyển dụng: tiêu đề là tên
vị trí, ảnh là logo công ty; có tiêu đề dài trên desktop/mobile. Tên vị trí và
doanh nghiệp trong nhóm này là dữ liệu minh họa kiểm thử. Logo lấy từ bộ sưu tập
theo dõi hồ sơ ứng tuyển, cùng một lượt đọc cho cả bốn chế độ và trang chi tiết.

Tái tạo: build xong, chạy
`npm.cmd run test:e2e -- --config playwright.interviews.config.ts`.
Suite gồm luồng ứng viên và kiểm tra hồi quy lịch nhà tuyển dụng.

Ảnh widget Tổng quan/hồ sơ và danh sách có avatar desktop/mobile được tổng hợp
thêm tại `../interview-flow/index.html`.
