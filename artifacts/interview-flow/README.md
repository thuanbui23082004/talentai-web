# Hoàn thiện luồng phỏng vấn

Mở `index.html` để xem danh sách có ảnh đại diện trên desktop/mobile và các
widget lịch của ứng viên. Các gallery chi tiết của hai vai trò được liên kết
ngay trên đầu trang. Ảnh chỉ dùng dữ liệu kiểm thử; ca avatar giả lập URL ảnh
để kiểm tra việc hiển thị đúng nguồn dữ liệu.

- Nhà tuyển dụng: `http://localhost:5173/recruiter/interviews`.
- Ứng viên: `http://localhost:5173/candidate/interviews`.
- Luồng, ranh giới dữ liệu và tối ưu request: `docs/interview-flow-review.md`.
- Tái tạo sau build: `npm.cmd run test:e2e -- --config playwright.interviews.config.ts`.

Không gửi lời mời, email hoặc phản hồi vào lịch thật khi tạo các bản xem trước.
