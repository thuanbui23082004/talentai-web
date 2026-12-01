# Refresh phiên đăng nhập

- Mọi service frontend dùng `apiClient`. `session-fetch.ts` xử lý refresh chung, không lặp logic trong từng feature.
- GET/HEAD nhận 401: refresh một lần rồi gọi lại một lần. Các request đồng thời dùng chung refresh đang chạy; response 401 đến muộn dùng phiên vừa được làm mới.
- POST/PUT/PATCH/DELETE, kể cả multipart: lấy CSRF, refresh khi thiếu access cookie rồi gửi thao tác đúng một lần. Không gọi `/me` riêng trước thao tác ghi; BFF/API đích xác thực và kiểm tra quyền. Nếu thao tác ghi bị từ chối 401 do access bị thu hồi/hết hạn sớm, refresh cookie cho lần thao tác sau nhưng không tự phát lại request ghi.
- `GET /auth/csrf` chỉ kiểm tra có access cookie để chuẩn bị thao tác. Thiếu access nhưng còn refresh trả `401 SESSION_EXPIRED`; không có cả hai trả `401 UNAUTHENTICATED`. Đây không phải bằng chứng token hợp lệ và không gọi Java.
- `src/proxy.ts` chỉ refresh khi thiếu access cookie nhưng còn refresh cookie, truyền cookie mới vào request render và response trình duyệt. Proxy không gọi `/auth/me` để kiểm tra lại cookie hiện có. Guard server/BFF vẫn xác thực danh tính, role và quyền sở hữu qua backend; có cookie không cấp quyền truy cập.
- Refresh bị từ chối 401: xóa cookie, thông báo phiên hết hạn và chuyển trang riêng về đăng nhập. Lỗi kết nối/503 giữ cookie để có thể thử lại. Lỗi quyền 403 của nghiệp vụ không kích hoạt refresh.
- Refresh token vẫn có thể hết hạn hoặc bị thu hồi ở backend; trường hợp đó cần đăng nhập lại. Token nằm trong cookie HttpOnly, không trả token ra JavaScript.

Kiểm thử: `tests/unit/session-fetch.test.ts`, `tests/unit/session-navigation.test.ts`, `tests/unit/merge-auth-integration.test.ts`; kiểm thử trình duyệt `tests/e2e/session-refresh.spec.ts` cần dịch vụ auth thực đang chạy.

Quan sát backend local: refresh ngay trong cùng giây vừa phát token trả HTTP 500; refresh sau hai giây trả 200. Test trình duyệt mô phỏng token đã có tuổi để tránh lỗi này. Backend cần kiểm tra việc sinh/lưu token khi rotation trong cùng giây; frontend không tự lặp thao tác rotation khi backend trả 500.
