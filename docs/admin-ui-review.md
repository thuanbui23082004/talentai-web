# Rà soát giao diện Admin và các thống kê lặp

Ngày rà soát: 02/12/2026. Đối chiếu giao diện và source đang chạy local, không đối chiếu SRS. **D1–D3 đã được người dùng duyệt và xử lý. D4–D5 giữ nguyên.** Chỉ gỡ phần hiển thị trùng, giữ nguyên nguồn dữ liệu, API và các chỉ số riêng.

## Những điểm đã sửa

| Phạm vi | Vấn đề | Kết quả |
|---|---|---|
| Tab và nút trên toàn bộ Admin | CSS dùng `[data-slot=button]` trong khi Button thực tế dùng `.ui-button`; nhiều style không được áp dụng | Tab đang chọn có chữ tím và gạch chân rõ; kích thước nút, khoảng đệm và bo góc thống nhất trong Admin |
| Bộ lọc tin tuyển dụng | Checkbox nằm trên nhãn, hoặc cách xa nhãn do label bị lồng nhau | Dùng đúng prop `label` của Checkbox, giữ nguyên state và query lọc tin đã xóa |
| Đổi vai trò và form danh mục | Checkbox bị lồng label; lựa chọn vai trò dồn sang phải | Nhóm vai trò căn trái thành các ô lựa chọn cân đối; label, focus và vùng bấm đúng với checkbox, không đổi validation/quyền/API |
| Nhật ký quản trị | Tám phần tử bộ lọc bị ép vào một hàng, mobile phải cuộn ngang hơn 1.100px | Lưới lọc co giãn theo màn hình, chiều rộng input/date/select vừa khung |
| Đơn hàng | Năm thẻ chia ba cột tạo khoảng trống; nút lọc người mua nằm dưới input khiến các ô lọc khác lệch hàng | Bốn thẻ số lượng và một hàng doanh thu đầy đủ; thanh chuyển Đơn hàng/Hoàn tiền căn trái, form UUID và nút lọc căn đúng hàng |
| Danh mục địa điểm | Hai bảng dài nối nhau, khó phân biệt phần CRUD với phần tra cứu địa giới | Đưa khối tra cứu địa giới vào mục mở rộng; giữ nguyên bảng quản lý địa điểm và toàn bộ dữ liệu/khả năng tra cứu |
| Trạng thái danh mục chưa được hỗ trợ | Dấu `—` nằm trong badge tím giống trạng thái nghiệp vụ | Hiển thị dấu chưa có thông tin bằng văn bản trung tính, không suy diễn active/inactive |
| Bảng doanh nghiệp theo ngành | Cột số liệu bị đẩy ra khỏi vùng nhìn trên mobile do áp dụng min-width của bảng tài khoản | Hai cột vừa khung, tên ngành xuống dòng và số lượng căn phải; giữ xổ xuống/cuộn nội bộ |
| Thẻ số liệu trên mobile | Một số nhóm trải thành danh sách một cột quá dài | Ghép thành hai cột khi đủ chiều rộng; giữ đầy đủ tất cả chỉ số và trạng thái chưa có dữ liệu |
| Danh sách doanh nghiệp khi API lỗi | Header tổng có thể hiển thị 0 do mảng mặc định rỗng | Hiển thị `—` khi đang tải hoặc lỗi, giữ nguyên dữ liệu Backend |

Các màn hình được kiểm kê: đăng nhập, Dashboard, người dùng/chi tiết/khóa/đổi vai trò, doanh nghiệp/chi tiết/xử lý, tin tuyển dụng/chi tiết/kiểm duyệt, bốn tab danh mục và form, báo cáo/chi tiết, đơn hàng/chi tiết/hoàn tiền, nhật ký/chi tiết, giám sát hai tab, thống kê và bảng ngành nghề mở rộng. Những chỗ đã cân đối được giữ nguyên, không viết lại luồng nghiệp vụ.

## Thống kê lặp — D1–D3 đã xử lý, D4–D5 giữ nguyên

| Mã | Số liệu | Những chỗ đang hiển thị | Đánh giá và phương án để duyệt |
|---|---|---|---|
| D1 | Doanh nghiệp chờ xác minh | Dashboard: giữ dòng trong Việc chờ xử lý; Thống kê: giữ dòng Chờ xác minh ở thẻ doanh nghiệp | **ĐÃ XỬ LÝ:** bỏ thẻ phía trên Dashboard; hàng tổng quan còn ba thẻ, bố cục responsive đã cân lại. |
| D2 | Doanh thu đã thanh toán | Giữ Dashboard và Đơn hàng | **ĐÃ XỬ LÝ:** bỏ dòng doanh thu tại Thống kê và mô tả doanh thu không còn phù hợp; dữ liệu/API doanh thu vẫn giữ nguyên. |
| D3 | Tổng đơn, đã thanh toán, chờ hoàn tiền, đã hoàn tiền | Giữ bốn thẻ tại Đơn hàng | **ĐÃ XỬ LÝ:** bỏ riêng bốn ô trùng ở Thống kê; giữ Chờ thanh toán/Đã hủy/Thất bại, cân thành ba cột desktop và một cột mobile. |
| D4 | Doanh nghiệp mới theo ngày | Biểu đồ Hoạt động trên nền tảng của Dashboard và biểu đồ Xu hướng hoạt động trong Thống kê khi chọn Doanh nghiệp mới/Ngày | Cùng chỉ số và cùng nguồn ngày tạo doanh nghiệp; bộ lọc từng trang độc lập. Có thể giữ Dashboard làm xem nhanh, Thống kê để chọn khoảng ngày/tuần/tháng và xem bảng. Nếu muốn chỉ một biểu đồ thì ưu tiên giữ tại Thống kê. |
| D5 | Số ứng viên, tổng doanh nghiệp, tin ACTIVE | Dashboard và ba thẻ Tổng quan hiện tại tại Thống kê; tổng doanh nghiệp còn có ở trang quản lý doanh nghiệp | Lặp giữa màn hình tổng quan và màn hình phân tích, thường là có chủ đích. Không đề xuất xóa ngay. Nếu cần tối giản, chọn nơi làm màn hình số liệu chính rồi mới gỡ phần tương ứng. |

### Những số bằng nhau nhưng không phải một chỉ số

- Tổng tài khoản và tài khoản đang hoạt động có thể bằng nhau nhưng khác ý nghĩa; số vai trò cũng không được cộng thành tổng người dùng vì một người có thể có nhiều vai trò.
- Số doanh nghiệp đã xác minh và số doanh nghiệp đình chỉ là hai chiều phân loại; không gộp hoặc trừ hai nhóm đó để tạo tổng mới.
- Tổng tin, tin ACTIVE, tin đã xóa mềm và tổng gồm tin đã xóa là các phạm vi khác nhau. D5 chỉ nói tới tin ACTIVE khi cùng dùng nguồn Admin; không lấy tổng tin công khai làm số thay thế.
- Tổng công ty hiện tại khác tổng doanh nghiệp mới trong khoảng ngày. Tỷ lệ lỗi API khác số request lỗi; độ trễ trung bình khác p95.
- Số kết quả cạnh phân trang có thể giống thẻ tổng khi không lọc, nhưng còn dùng để thể hiện tập kết quả sau tìm kiếm/lọc; không nên bỏ chỉ vì hai con số đang bằng nhau.
- Hoạt động gần đây trên Dashboard là bản xem nhanh của Nhật ký quản trị; không coi bản xem nhanh và toàn bộ lịch sử là hai thống kê trùng phải xóa.

## Bằng chứng source

- `src/features/admin/components/admin-dashboard.tsx`: `cards`, khối `admin-tasks`, `admin-revenue` và biểu đồ `metrics`.
- `src/features/admin/components/system/status-breakdown-panel.tsx`: ba SummaryCard, `financeRows`, phần doanh thu và bảng doanh nghiệp/ngành.
- `src/features/admin/components/system/admin-statistics.tsx`: bộ lọc thời gian, nhóm ngày/tuần/tháng, biểu đồ và chỉ số hệ thống.
- `src/features/admin/components/payments/admin-orders.tsx`: năm thẻ lấy từ `stats.data` và danh sách/refund/filter.
- `src/server/bff/admin/dashboard-service.ts`: snapshot và chuỗi số doanh nghiệp theo ngày.
- `src/server/bff/admin/status-breakdown-service.ts`: nguồn đếm tài khoản/doanh nghiệp/tin và thống kê đơn hàng.

Những file BFF, contract, cấu hình `.env.local`, source Candidate/Recruiter/thông báo dùng chung không bị sửa. Không thay đổi Backend, database, Docker volume hoặc cấu hình VPS; không commit/push.

## Giới hạn kiểm thử

- Đây là nghiệm thu trình bày và tương tác mở/đóng/lọc trên dữ liệu test riêng. Không gửi thao tác ghi, không xác nhận khóa tài khoản, đổi quyền, đình chỉ, xóa tin hoặc hoàn tiền.
- Nhật ký vận hành và cảnh báo bất thường vẫn trả 503 do nguồn Backend chưa khả dụng. Đã rà soát trạng thái lỗi và bố cục; không coi hai nguồn này là đã nghiệm thu dữ liệu thật.
- Hộp thoại chỉ nghiệm thu được khi bản ghi test có trạng thái cho phép mở. Các trường hợp không xuất hiện trong dữ liệu test không được coi là đã chạy qua bằng API thật.
- D1–D3 đã gỡ phần hiển thị theo xác nhận của người dùng; D4–D5 không thay đổi. Không xóa dữ liệu hoặc API.

## Kết quả kiểm tra giao diện trước khi xử lý D1–D3

- Typecheck, lint, build PASS; lint còn 10 cảnh báo cũ ngoài phạm vi sửa. Unit 83 file / 712 test PASS.
- Chromium local thật: 68 ảnh desktop/mobile (1366px và 375px), không lỗi JavaScript, không có trang tràn ngang trong các trạng thái đã chụp, không có thao tác ghi bị phát sinh.
- Bản trước và các lượt kiểm tra trung gian được giữ riêng, không ghi đè bằng ảnh cuối. Evidence riêng tại `BE_TALENT_AI/tmp/admin-ui-review-20261202/`. Frontend 3100 và Gateway 8000 giữ hoạt động.

## Xử lý thống kê trùng D1–D3 theo xác nhận — 02/12/2026

- D1: bỏ thẻ Doanh nghiệp chờ xác minh trên hàng đầu Dashboard; giữ dòng trong Việc chờ xử lý và thẻ doanh nghiệp ở Thống kê. Hàng Dashboard còn ba thẻ, desktop chia đều ba cột, màn hình nhỏ thẻ đầu rộng hai cột.
- D2: bỏ doanh thu đã thanh toán ở Thống kê; giữ nguồn doanh thu và hiển thị tại Dashboard/Đơn hàng.
- D3: bỏ bốn ô Tổng đơn hàng/Đã thanh toán/Chờ hoàn tiền/Đã hoàn tiền tại Thống kê. Giữ đủ năm thẻ Đơn hàng và ba chỉ số riêng Chờ thanh toán/Đã hủy/Thất bại tại Thống kê; ba cột desktop, một cột mobile.
- Sửa ba file source `admin-dashboard.tsx`, `system/status-breakdown-panel.tsx`, `admin.css`; cập nhật selector hai test E2E doanh nghiệp/tin từ vị trí ô sang tên chỉ số, vì đã bỏ một thẻ Dashboard. D4–D5, hook `use-admin-statistics.ts`, API/BFF/contract và cấu hình không thay đổi. Xác minh hash toàn bộ source, contract và `.env.local`; Backend/Candidate/Recruiter không chỉnh sửa. Không ghi dữ liệu nghiệp vụ, không commit/push.
- Typecheck/lint/build PASS; 83 file / 712 unit test PASS, lint còn 10 cảnh báo cũ. Browser thật local: 9 ảnh ở 1366/768/375px, xác nhận vị trí gỡ/giữ, ba giá trị tài chính còn lại khớp API thật; không lỗi JavaScript/tràn ngang/thao tác ghi nghiệp vụ.
- Không chạy lại toàn bộ các kịch bản E2E mock có thao tác ghi; nghiệm thu lần này bằng browser đọc dữ liệu Backend local thật.
- Evidence private: `BE_TALENT_AI/tmp/admin-deduplicate-20261202/`. Giữ Frontend localhost:3100 và Gateway localhost:8000 hoạt động. Chi tiết danh sách thống kê: `docs/admin-ui-review.md`.
