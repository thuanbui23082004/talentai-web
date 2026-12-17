# Kiểm thử phỏng vấn trên backend thật

Mở [160 test case](interview-test-cases.csv) bằng Excel hoặc Google Sheets, chọn UTF-8 và dấu phẩy. Tạo bản riêng cho từng phiên bản phần mềm. Mỗi dòng là một ca độc lập. Cột trạng thái mặc định là Chưa chạy.

## Dữ liệu và cách chạy

- NTD là nhà tuyển dụng, UV là ứng viên. Chuẩn bị hai công ty QA, mỗi công ty một NTD, hai UV thử nghiệm và hai tin đang mở. Dùng hai hồ sơ trình duyệt tách biệt cho NTD và UV. Muốn kiểm tra đồng bộ cùng tài khoản thì mở hai tab chung một phiên.
- Chạy frontend với các dịch vụ thật. Xác nhận phiên, hồ sơ và lịch bằng Network trong trình duyệt. Dùng tài khoản và hộp thư thử nghiệm để tránh gửi lời mời cho người dùng thật.
- Mẫu chuẩn dùng tin A, UV A có email, hồ sơ shortlisted, vòng Kỹ thuật, ngày mai từ 09:00 đến 09:30 theo Asia/Ho_Chi_Minh, trực tiếp tại Phòng QA 01 hoặc trực tuyến bằng URL họp QA. Gắn mã lần chạy vào tên vòng. Tránh để lịch các ca chồng nhau trừ ca kiểm tra xung đột.
- Chuẩn bị riêng lịch nháp, chờ phản hồi, đã nhận, đã từ chối, đã hủy và đã hoàn thành. Với ca sát giờ, tạo từng lịch ngắn có giờ bắt đầu khác nhau, dùng đồng hồ máy chủ. Không chỉnh đồng hồ máy tính để giả lập thời gian backend.
- Với ca giới hạn độ dài, giữ các trường còn lại hợp lệ. Với ca lỗi dịch vụ, chỉ dùng môi trường QA cho phép kiểm soát dịch vụ. Ghi Bị chặn nếu thiếu điều kiện, không đánh dấu Đạt.

## Thứ tự ưu tiên

1. Chạy xuyên suốt một hồ sơ từ sàng lọc, lưu nháp, gửi, xác nhận, đổi giờ, xác nhận lại, chờ kết thúc, ghi kết quả rồi xem lịch sử. Tạo vòng hai, từ chối và hủy vòng hai. Kiểm tra vòng một còn nguyên.
2. Lọc P0 để kiểm tra luồng chính, quyền, ghi trùng và tính nhất quán dữ liệu. PV-062 đến PV-065 cần chú ý vì backend khóa phản hồi từ giờ bắt đầu, trong khi canRespondToInterview ở frontend hiện so sánh với giờ kết thúc.
3. Chạy P1 cho các biên dữ liệu, lịch, bộ lọc, tích hợp và phục hồi. Chạy P2 cho kích thước màn hình và bàn phím. Đây là mức ưu tiên đề xuất cho đợt kiểm thử.

## Đối chiếu

Sau mỗi lần ghi, so sánh giao diện hai vai trò trước và sau tải lại, dữ liệu API và lịch sử. Kiểm tra đúng applicationId và interviewId. Phân biệt status của buổi hẹn, invitationStatus của lời mời và trạng thái hồ sơ. Lưu version và invitationRevision trước và sau thay đổi. Không suy ra ứng viên đã được tuyển chỉ vì phỏng vấn đạt.

Các đường dẫn dưới đây tính từ /api/bff.

| Nghiệp vụ | Phương thức và đường dẫn |
| --- | --- |
| Danh sách và tạo | GET, POST /recruiter/interviews |
| Xem và sửa | GET, PATCH /recruiter/interviews/{id} |
| Mời và hủy | POST /recruiter/interviews/{id}/send-invitation hoặc /cancel |
| Kết quả và lịch sử | PUT /recruiter/interviews/{id}/result và GET /recruiter/interviews/{id}/history |
| Các vòng | GET /recruiter/applications/{applicationId}/interviews |
| Ứng viên | GET /candidate/interviews và GET /candidate/interviews/{id} |
| Phản hồi | POST /candidate/interviews/{id}/respond |

Ghi Đạt, Lỗi hoặc Bị chặn, thời gian, trình duyệt, hành vi thực tế, mã HTTP và mã lỗi. Đính kèm ảnh đã che thông tin riêng. Không lưu token, cookie hoặc liên kết họp riêng trong bảng. Kết thúc bằng việc hủy các lịch QA còn hoạt động.
