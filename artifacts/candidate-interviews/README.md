# Lịch phỏng vấn ứng viên TalentAI

Mở `index.html` để xem desktop Danh sách/Ngày/Tuần/Tháng, chi tiết chờ phản hồi/đã xác nhận,
modal từ chối và mobile danh sách/chi tiết. Các ảnh dùng dữ liệu mock xác định,
không gửi phản hồi cho lịch thật. Mốc kiểm thử: 13/12/2026, Asia/Ho_Chi_Minh.

Trang thực tế: `http://localhost:5173/candidate/interviews`.
API và các giới hạn kiểm chứng: `docs/candidate-interviews-integration.md`.

Tái tạo: build xong, chạy
`npm.cmd run test:e2e -- --config playwright.interviews.config.ts`.
Suite gồm luồng ứng viên và kiểm tra hồi quy lịch nhà tuyển dụng.

Ảnh widget Tổng quan/hồ sơ và danh sách có avatar desktop/mobile được tổng hợp
thêm tại `../interview-flow/index.html`.
