# Lịch phỏng vấn TalentAI — Bản cập nhật

Mở `detail-preview.html` để xem thiết kế mới: ba tab chi tiết desktop và Thông tin
mobile dùng cùng buổi Nguyễn Minh Anh, 11/12/2026 · 22:43–22:45, Đã hoàn thành.
Ảnh `detail-information-desktop.png`, `detail-evaluation-desktop.png`,
`detail-history-desktop.png`, `detail-information-mobile.png`. Thêm các ảnh
`calendar-agenda-completed.png`, `calendar-month-cards.png`, `calendar-short-day.png`
và `calendar-short-week.png` kiểm tra card danh sách/tháng/buổi ngắn sát nhau.
Chi tiết mở ở route theo ID trong layout nhà tuyển dụng, không còn drawer.

Mở `index.html` để so sánh ba bản chính:

- `desktop-agenda.png`: danh sách mặc định, có lịch ngày 13, 14 và 15/12/2026.
- `desktop-empty.png`: ngày 13/12 không có lịch, thông báo đầu lưới và nút đến lịch tiếp theo.
- `mobile-agenda.png`: card cuộc hẹn nhóm theo ngày trên điện thoại.

Ảnh bổ sung: `sidebar-calendar.png` (240 px), `desktop-filter-menu.png`,
`desktop-detail.png`, `mobile-filters.png`, `booking-form-375.png`, `booking-form-1440.png`.
`desktop-populated.png` là tên tương thích cũ của ảnh danh sách desktop mới.

Dữ liệu có lịch chỉ dùng trong trình duyệt kiểm thử, không ghi backend hoặc gửi
lời mời thật. Ảnh sidebar mô phỏng hôm nay 13/12/2026, ngày đang xem 14/12 để kiểm tra
ngày chọn, hôm nay và chấm lịch hẹn. Form bỏ người phỏng vấn nhưng giữ dữ liệu cũ khi sửa.

Form dùng card chọn vị trí và ứng viên ngay trong một dialog. Các ảnh mới
`booking-jobs-1440.png`, `booking-applicants-1440.png`, `booking-selected-1440.png`
và ba ảnh tương ứng đuôi `375` minh họa desktop/mobile. Ứng viên và số lượng trong
ảnh là dữ liệu kiểm thử; không gửi lời mời thật.

Ứng dụng: `http://localhost:5173/recruiter/interviews`.
Tái tạo ảnh: build rồi chạy `npm.cmd run test:e2e -- --config playwright.interviews.config.ts`.
