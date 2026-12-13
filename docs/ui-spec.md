# TalentAI — Đặc tả UI dùng chung

## Thông báo gọn và khung chi tiết

Danh sách thông báo giới hạn tiêu đề và nội dung xem trước tối đa hai dòng mỗi
phần. Trên trang Thông báo, toàn bộ hàng mở nội dung đầy đủ ở khung bên phải,
giữ xuống dòng, ngày giờ và trạng thái đọc. Khung có nút đóng luôn nhìn thấy,
cuộn nội dung riêng và liên kết Xem lịch phỏng vấn cho thông báo phỏng vấn.
Màn hình ≤900px dùng modal chi tiết, có Escape và khôi phục focus. Giữ dữ liệu
đang mở sau khi đánh dấu đã đọc làm hàng biến mất khỏi bộ lọc Chưa đọc; lỗi
đánh dấu không làm mất nội dung. URL giữ ID đang xem; chi tiết dùng dữ liệu
danh sách đã tải, không thêm API lấy từng thông báo. Nội dung lưu theo tài khoản.

## Xem lịch từ chi tiết ứng viên — 2026-12-13

Hai màn chi tiết nhà tuyển dụng có nút Xem lịch phỏng vấn khi hồ sơ có lịch thực tế,
không suy đoán từ trạng thái hồ sơ. Một buổi mở thẳng URL chi tiết; nhiều buổi mở
danh sách chọn, ưu tiên buổi sắp diễn ra và hiển thị vòng/ngày giờ/hình thức/trạng
thái/kết quả. Giữ truy cập lịch cũ sau khi hồ sơ đã tuyển, từ chối hoặc rút.
Dùng chung GET lịch theo hồ sơ/cache theo tài khoản với widget đánh giá; có loading,
lỗi/thử lại, ẩn khi không có lịch và cập nhật từ phản hồi tạo lịch thành công.

## Lịch Tuần/Tháng theo ảnh tham chiếu — 2026-12-13

Lịch Tháng dùng thẻ ba dòng cao 70px: giờ bắt đầu–kết thúc, tên ứng viên, vị trí;
nền dịu và viền trái theo trạng thái, tối đa hai thẻ rồi +N lịch khác. Ngày hôm nay
có dấu tím và nhãn chữ. Tuần dùng cùng thứ tự thông tin, giữ mốc giờ, chiều cao
tối thiểu và kéo đổi lịch hiện có. Hover/focus mở xem nhanh nền trắng, avatar từ
collection đã tải, trạng thái có chữ, ngày/giờ/hình thức/vòng và sao chép link hợp lệ.
Preview dùng portal để không bị cắt trong lưới, hỗ trợ Escape và không gọi API từng
thẻ; bấm thẻ hoặc Xem chi tiết vẫn tới URL chi tiết. Không đưa người phỏng vấn vào.

## Chi tiết phỏng vấn với phần đầu tím — 2026-12-13

Theo hai ảnh tham chiếu mới: phần đầu dùng chuyển sắc tím từ token thương hiệu,
avatar 60px/48px lấy từ hồ sơ, tên ứng viên trắng 26px/23px, trạng thái có chữ,
vị trí và tên vòng. Nút chính trắng/chữ tím, nút phụ trong suốt có viền sáng;
focus trên nền tím dùng viền trắng. Thêm nét tròn mờ sau nội dung và nới tên vòng
cách dòng ứng tuyển 12px. Thanh ba tab nền trắng nối liền phần đầu,
tab chọn chữ tím và gạch chân, vẫn dùng điều hướng bàn phím của Base UI.

Nội dung desktop tối đa 1.200px, hai cột tỷ lệ 2,1:1, gap 24px. Cột chính có
lịch hẹn với ô ngày/giờ tím nhạt và thời lượng thật, các hàng hình thức/link hoặc
địa điểm, rồi lời nhắn giữ nguyên xuống dòng. Bỏ dòng người phỏng vấn khỏi UI.
Cột phụ có
email/điện thoại sao chép được, liên kết hồ sơ và tiến độ vòng dựa trên trạng thái,
kết quả thực tế; không suy diễn đã gửi email hoặc số phiếu đánh giá.

Tab Đánh giá dùng form bên trái và tối đa bốn hoạt động mới nhất bên phải,
dùng lại query lịch sử hiện có. Lựa chọn kết quả có ký hiệu màu nhẹ và radio bên
phải; ghi chú có nhãn riêng tư và bộ đếm. Tab Lịch sử có timeline chia ngày,
khối Trước/Sau và cột lịch hẹn hiện tại để đối chiếu, bỏ giới hạn rộng 860px cũ.

Mobile một cột, lề 16px từ layout, bỏ padding lặp trong trang. Nút đủ cao,
tab được xuống dòng, liên kết dài không gây cuộn ngang. Giữ quyền và điều kiện
tham gia họp, xem CV, ghi đánh giá, gửi/sửa/hủy/tạo vòng hiện có. Không thêm API.
Bốn ảnh cùng một lịch mẫu ở `artifacts/interview-calendar/detail-preview.html`.

## Card lịch Ngày và đổi thời gian — 2026-12-13

Theo phản hồi mới, nới padding trang desktop lên 20px trên/24px hai bên/20px dưới,
mobile 14/16/16px. Card Ngày theo ảnh tham chiếu: ô ngày giờ tím nhạt bên trái,
vòng phỏng vấn và trạng thái ở đầu, vị trí/hình thức ở giữa và ứng viên/avatar
ở chân có đường phân cách. Không thêm danh sách người phỏng vấn. Giữ một liên
kết mở chi tiết và một nút kéo riêng khi nghiệp vụ cho phép. Lưới Ngày dùng
160px/giờ, card tối thiểu 156px; Tuần giữ 56px/giờ và card 64px. Ngày trống vẫn
08:00–18:00; có lịch thì cuộn gần buổi đầu để giảm vùng trống trước cuộc hẹn.

Dùng dnd-kit hiện có, kéo đến giờ/ngày khác và mở xác nhận Trước/Sau, không lưu
ngay khi thả. Nhãn rõ lời mời đã gửi cần ứng viên xác nhận lại; lịch nháp vẫn
riêng tư. Có bàn phím, hủy, tải/lỗi, trùng lịch và kiểm tra lại version. Chi tiết
quy tắc và chẩn đoán lệch trạng thái tại `docs/interview-calendar-rescheduling.md`.

## Khung lịch phỏng vấn nhà tuyển dụng — 2026-12-13

Trang lịch dùng trọn chiều cao còn lại dưới header TalentAI, không cuộn ngoài.
Khoảng đệm nội dung 12px trên/16px hai bên trên desktop, 10px/12px trên mobile;
không cộng thêm padding của workspace vào padding layout. Tiêu đề, điều hướng
và tìm kiếm cố định trong khung; danh sách, lưới giờ/tháng và sidebar dài cuộn
riêng. Footer toàn site không chiếm chỗ ở trang lịch. Trang chi tiết vẫn cuộn
theo trang bình thường.

Sidebar tăng từ 240px lên 288–328px theo viewport. Lịch tháng nền phẳng, tiêu đề
tháng/năm căn giữa, chevron hai phía và bộ chọn tháng/năm khi bấm tiêu đề.
Bảy cột đều, ô ngày cao 40px/bo 14px; ngày chọn tím nhạt, hôm nay viền tím,
chấm lịch thống nhất và số buổi của ngày đang chọn ở chân lịch. Buổi qua đêm
được đánh dấu ở cả hai ngày, không đánh dấu thêm ngày kết thúc đúng 00:00.

Card danh sách có ô giờ bắt đầu–kết thúc và thời lượng, avatar thật khi có,
tên ứng viên, tên vòng cụ thể, vị trí, hình thức/nền tảng hoặc địa điểm và
badge trạng thái có chữ. Không lặp ngày, người phỏng vấn hay nút chi tiết:
toàn card là một liên kết có hover/focus. Mobile đưa giờ và thông tin phụ
xuống dưới tên, giữ trạng thái dễ thấy.

Card Ngày tối thiểu 80px để đọc được tên/avatar, trạng thái, giờ, thời lượng
và ngữ cảnh; Tuần tối thiểu 48px ưu tiên tên/giờ. Chiều cao hiển thị không
thay đổi thời lượng đã lưu. Xếp cột theo cả chiều cao đọc được, giữ mốc bắt
đầu chính xác theo phút và chừa phần cuộn cuối đủ để bấm trọn card cuối ngày.
Nền/màu/focus dùng token hiện có, không thêm icon trang trí. Bản xem trước:
`artifacts/interview-workspace/index.html`.

## Card quản lý tin tuyển dụng — 2026-12-13

Card trắng, viền xám mảnh, bo 12px, padding 16px desktop/14px mobile và cao theo
nội dung. Logo 52px căn đầu tiêu đề trên desktop, 48px trên mobile; ảnh lỗi hoặc
thiếu ảnh dùng chữ viết tắt công ty. Tên vị trí 16px semibold được xuống dòng,
tiếp theo là công ty và thông tin lương/địa điểm/loại việc 13px. Trạng thái lấy
từ dữ liệu, Đang tuyển dùng nền tím nhạt/chữ tím. Dòng cập nhật 12px ở cuối,
không tạo thời điểm giả khi dữ liệu không có ngày cập nhật.

Hiện mỗi card có một đích nên toàn card là liên kết, chevron thay nút Xem chi
tiết; không lồng nút/liên kết con. Hover nhẹ, không bóng dày; bàn phím có vòng
focus tím. Mobile đưa tên vị trí và metadata ra toàn chiều rộng, logo và trạng
thái ở hàng trên. Tìm kiếm, bộ lọc, phân trang và chuyển lưới/danh sách giữ nguyên.

## Icon trong luồng phỏng vấn — 2026-12-13

Dùng Lucide nét mảnh, giữ icon cho điều hướng, tìm kiếm, bộ lọc, sao chép,
CV và tham gia họp. Badge trạng thái dùng nhãn chữ và màu; tiêu đề nhóm,
nút xác nhận/từ chối, nút lưu và liên kết đã rõ nghĩa không thêm icon trang trí.
Giữ avatar/logo lấy từ dữ liệu. Khối lời mời dùng nền trắng và viền nhẹ để giảm
mảng tím lặp, chỉ dùng tím cho hành động chính và trạng thái được chọn.

## Lịch phỏng vấn ứng viên — 2026-12-13

Trang `/candidate/interviews` nằm trong layout ứng viên. Giữ tím TalentAI,
Inter, nội dung 14px, nền trung tính rất nhạt, card trắng viền mảnh/bo 12px;
không có thao tác tạo lịch. Danh sách mặc định ưu tiên vị trí, doanh nghiệp,
giờ và trạng thái, nhóm theo ngày. Cùng lưới giờ/mini calendar với nhà tuyển
dụng; có Ngày/Tuần/Tháng, tìm kiếm không dấu, trạng thái/doanh nghiệp và banner
lời mời đang chờ. URL lưu ngày/chế độ/tìm kiếm/bộ lọc/hồ sơ. Mobile đưa lịch tháng
vào bộ chọn ngày và bộ lọc vào sheet, giữ danh sách dễ quét, không cuộn ngang trang.

Cả bốn chế độ dùng chung card Danh sách/Ngày và thẻ Tuần/Tháng, bảng xem nhanh
với nhà tuyển dụng qua biến thể ứng viên. Tiêu đề là vị trí tuyển dụng; thông
tin phụ và ảnh là tên/logo công ty, không dùng tên/ảnh ứng viên. Logo giữ đầy
đủ tỷ lệ trong nền trắng bo nhẹ. Lấy ảnh theo ID hồ sơ từ bộ sưu tập theo dõi
ứng tuyển hiện có, dùng chung cache cho lịch, chi tiết và widget; không gọi API
cho từng card. Thiếu logo dùng tên viết tắt công ty. Phía ứng viên xem lịch và
đi vào chi tiết để phản hồi; các thao tác đặt lịch/kéo đổi giờ giữ riêng cho nhà
tuyển dụng.

Trang lịch ứng viên dùng khung làm việc như nhà tuyển dụng: chiếm phần viewport
dưới header, bỏ giới hạn 1152px của nội dung trang thông thường. Padding desktop
20px trên/dưới và 24px hai bên; mobile 14px trên, 16px hai bên/dưới. Sidebar lịch
288–328px, thanh điều hướng cố định phía trên vùng làm việc; danh sách/lịch và
sidebar cuộn độc lập. Desktop hiển thị đủ bảy cột tháng theo chiều rộng còn lại;
tuần có lịch chồng nhau vẫn được cuộn ngang để giữ các card bấm được. Chia sẻ
thanh tìm kiếm/Khoảng ngày với nhà tuyển dụng. Khoảng ngày lọc ở client, lưu
`from`/`to` trong URL và khôi phục khi quay lại từ chi tiết. Các trang chi tiết
và hồ sơ vẫn dùng cuộn trang thông thường.

Chi tiết theo ID có liên kết quay lại khôi phục ngữ cảnh, tiêu đề vị trí/công ty
và trạng thái. Cột chính hiển thị ngày giờ GMT+7, hình thức, người phỏng vấn khi
có, link hoặc địa điểm và lời nhắn giữ xuống dòng. Cột phụ có phản hồi lời mời,
tham gia/tải lịch khi hợp lệ và liên kết hồ sơ/tin/doanh nghiệp. Mobile đưa cụm
phản hồi lên trước nội dung, giữ các liên kết liên quan ở dưới. Modal xác nhận
hoặc từ chối hiển thị lịch đang phản hồi; lý do tối đa 500 ký tự, không bắt buộc.
Khi lịch đổi, giữ nội dung, yêu cầu xem lại trước khi gửi tiếp. Không hiển thị
ghi chú nội bộ. Có loading, empty, error, retry và thông báo kết quả thao tác.

Khối `CandidateUpcomingInterviews` chèn vào Tổng quan và chi tiết hồ sơ; menu và
thông báo phỏng vấn dẫn vào luồng ứng viên. Dữ liệu thực tế lấy từ ba endpoint
Swagger, không có lịch mẫu hard-code trong UI.

## Trang chi tiết và card lịch phỏng vấn — 2026-12-13

Đặc tả mới thay thế phần drawer chi tiết trong các bản cũ. Tất cả card Danh sách,
Ngày, Tuần, Tháng dùng liên kết tới `/recruiter/interviews/[interviewId]` trong
layout nhà tuyển dụng; trang mở trực tiếp/tải lại được, không có khung popup hay
nút X. Liên kết Lịch phỏng vấn khôi phục ngày, chế độ, trạng thái, vị trí, khoảng
ngày và tìm kiếm qua `returnTo` đã giới hạn vào route lịch. Truy cập trực tiếp
về lịch mặc định; URL cũ có `?interview=` chuyển tới trang mới.

Nội dung rộng tối đa 1200px, tên ứng viên 28px, avatar và badge trạng thái cạnh
tên. Dưới tên là vị trí/vòng. Hành động nằm ở header, mỗi thao tác chỉ một vị trí;
giữ điều kiện đổi/hủy/gửi/tham gia/tạo vòng và ghi kết quả hiện có. CV và liên kết
hồ sơ chỉ xuất hiện khi đọc được hồ sơ qua API hiện có. Ba tab Thông tin, Đánh giá
& ghi chú, Lịch sử dùng component tabs chung, bàn phím và gạch chân tím.

Thông tin desktop hai cột 70/30, mobile một cột. Nhóm nền trắng, viền mảnh, bo
12px, khoảng cách 24px. Ngày/giờ lấy từ bản ghi lịch, hiển thị GMT+7; có người
phỏng vấn, hình thức/nền tảng, địa điểm hoặc link + Sao chép liên kết. Lời nhắn
giữ xuống dòng trong nhóm riêng toàn chiều rộng cột chính. Đánh giá có ba hàng
radio tím nhạt khi chọn, ghi chú tối đa 2000 ký tự và trạng thái lưu/lỗi/thành
công ngay gần nút. Không đổi hành vi đối với trạng thái hồ sơ ứng tuyển.
Timeline nhóm theo ngày, mới nhất trước; hiển thị giờ, hành động, tài khoản thực
hiện theo dữ liệu, phản hồi ứng viên và ngày/giờ đầy đủ Trước/Sau khi đổi lịch.

Danh sách dùng header ngày dd/MM + số buổi, card ngang trắng bo 12px, giờ bắt đầu
16px và giờ kết thúc 13px ở cột 72px; avatar 32px, tên 16px, dòng phụ vị trí/hình
thức và vòng cụ thể. Badge hoàn thành xanh nhạt, chevron cuối hàng. Mobile ưu
tiên tên/trạng thái rồi giờ/dòng phụ. Không ép chiều cao danh sách khi ít dữ liệu.
Tháng giữ lưới, sự kiện hai dòng cao 46px: giờ + tên rút gọn, nhãn trạng thái; có
tooltip chuột/bàn phím và +N lịch khác sau ba thẻ. Ngày/Tuần đặt theo phút, thẻ
ngắn tối thiểu 32px một dòng giữ trọn khung giờ, chỉ rút gọn tên. Chia cột theo
cả chiều cao hiển thị, không sửa thời lượng dữ liệu. Lưới mở rộng theo giờ có
lịch, có khoảng cuộn cuối; nút + Đặt lịch chỉ hiện khi hover/focus ô trống, card
ở lớp trên. Bản xem trước cùng một buổi: `artifacts/interview-calendar/detail-preview.html`.

Giữ nguyên lưới và lịch hẹn đã qua để xem lịch sử. Bấm đặt lịch tại ngày/giờ
đã qua hoặc đúng thời điểm hiện tại hiển thị thông báo “Vui lòng chọn thời gian
trong tương lai để đặt lịch phỏng vấn.”, không mở form. So sánh theo GMT+7 tại
thời điểm bấm. Nút Đặt lịch chung cho hôm nay gợi ý giờ tiếp theo (sau 23 giờ
chuyển sang 00:00 hôm sau); các ô giờ cụ thể giữ đúng mốc được bấm.

## Đặc tả lịch phỏng vấn nhà tuyển dụng — 2026-12-13

Đặc tả này thay thế các mô tả sidebar/lịch phỏng vấn cũ bên dưới. Desktop dùng
tiêu đề + nút Đặt lịch, hàng điều hướng ngày và nhóm Danh sách/Ngày/Tuần/Tháng.
Mặc định Danh sách trên mọi màn hình. Sidebar 240px có lịch tháng và khối Bộ lọc
phẳng với hai trường Trạng thái/Vị trí tuyển dụng. Tìm kiếm và nút Khoảng ngày
đặt ở đầu vùng làm việc. Tên ứng viên và giờ được ưu tiên; toàn bộ hàng mở chi
tiết. Dòng phụ có vị trí và hình thức, không hiển thị người phỏng vấn.
Chấm lịch tháng được lấy theo tháng đang xem. Màu nền xám rất nhạt, bề mặt trắng,
viền mảnh, tím TalentAI; nội dung khoảng 14px, hạn chế shadow và badge trang trí.

Lưới giờ mặc định 08:00–18:00, 56px/giờ, có GMT+7. Lịch ngoài khoảng vẫn truy cập
được bằng cuộn, mở ban đầu tại 08:00. Tên ứng viên là thông tin chính trên thẻ,
sau đó giờ/vị trí/nhãn trạng thái. Buổi ≤30 phút ưu tiên tên + giờ một dòng.
Thẻ mở trang chi tiết riêng. Ngày trống giữ lưới, thông báo “Chưa có lịch
phỏng vấn ngày dd/MM” ở đầu, không có card nổi/CTA lặp giữa lưới. Nếu có lịch
ngày sau, cho đi tới lịch tiếp theo; lọc trống dùng “Không có lịch phù hợp” + Xóa bộ lọc.

Mini calendar có header “Tháng 12, 2026” 14px semibold; T2–CN cùng màu xám,
ngày 13px và tuần bắt đầu từ thứ Hai. Ngày xem dùng #F1EBFF/#5B21B6, ngày hôm
nay có viền riêng khi khác ngày chọn. Chấm lịch giữ cùng vị trí/độ tương phản.
Khối Bộ lọc padding 16px, nhãn 13px, giá trị 14px, hai select cao 40px/bo 8px.
Popup rộng bằng trigger, offset 6px/bo 10px; hover xám, mục chọn tím nhạt + ✓,
tên vị trí tối đa hai dòng, không có badge số lượng. Đặt lại có màu tím.

Form đặt lịch bỏ trường Người phỏng vấn và phần xác nhận tương ứng; dữ liệu
người phỏng vấn đã lưu vẫn giữ nguyên khi sửa. Footer Lưu nháp/Gửi lời mời nằm
ngoài body cuộn, luôn hiện ở đáy dialog cả desktop lẫn mobile.

Trong form tạo lịch, Vị trí tuyển dụng và Ứng viên dùng card chọn xếp dọc trước
ngày giờ/hình thức. Card đã chọn hiển thị tóm tắt + Đổi. Mỗi lần chỉ mở một màn
chọn ngay trong dialog, có Quay lại, tìm kiếm không phân biệt dấu, danh sách cuộn
và các hàng bấm được bằng chuột/bàn phím. Hàng chọn có nền tím nhạt và dấu ✓.
Ứng viên có tên, email và ảnh khi API cung cấp; chỉ lấy hồ sơ `shortlisted` hoặc
`interview_scheduled` của vị trí đang chọn. Số ứng viên đủ điều kiện chỉ hiện khi
API có đủ thống kê hai trạng thái này. Quay lại giữ dữ liệu; chọn vị trí khác xóa
ứng viên cũ và giữ ngày giờ/lời nhắn. Chưa chọn vị trí thì khóa trường ứng viên;
vị trí không có hồ sơ hợp lệ hiển thị “Chưa có ứng viên đã qua sàng lọc cho vị trí này”.
Màn chọn có loading, lỗi + Thử lại, danh sách rỗng và tìm kiếm không khớp.
Giữ hợp đồng API và luồng lưu nháp/gửi lời mời/chỉnh sửa hiện tại.

Form đặt lịch/chỉnh sửa nằm giữa màn hình, tối đa 880px; header tím chuyển sắc
có các nét tròn nhẹ. Desktop chia vị trí/ứng viên, bắt đầu/kết thúc và múi giờ/
hình thức thành hai cột. Dưới 700px chuyển một cột, chừa lề 12px. Chỉ nội dung
form cuộn; header và hàng nút lưu/gửi luôn hiển thị. Chọn vị trí/ứng viên vẫn
thay nội dung trong cùng modal. Ngày bắt đầu/kết thúc dùng lại `DatePicker`
tiếng Việt chung cùng ô giờ riêng, hiển thị dd/MM/yyyy và giữ giá trị datetime
nội bộ, múi giờ và payload hiện tại. Escape đóng lịch trước khi đóng modal.

Mobile ≤640px mặc định Danh sách, nhóm theo ngày; hiển thị từ ngày chọn đến sáu
ngày tiếp theo. Ngày và trạng thái lọc giữ trong URL. Tablet/mobile ≤900px mở
lịch tháng qua bộ chọn ngày, bộ lọc qua bottom sheet có focus trap/Escape.
Khoảng ngày dùng DatePicker tiếng Việt chung của dự án. Bản xuất desktop Danh
sách nhiều ngày, desktop Ngày trống, mobile Danh sách và sidebar trạng thái
tại `artifacts/interview-calendar/`.

## Nguồn và phạm vi

Theo yêu cầu thiết kế và ảnh demo người dùng cung cấp: Modern, Professional, Clean, Recruitment Platform.
Đây là đặc tả UI hiện hành, không thay thế contract API hoặc tự bổ sung nghiệp vụ vào SRS.
Trang `/ui` là nơi xem thử; thẻ việc làm và số liệu tại đó là minh họa, không phải thống kê hệ thống.

## Hệ thống thiết kế

Danh sách và chi tiết tin đăng nhà tuyển dụng tái sử dụng `SearchBar` của trang
chủ; các nút hành động và bộ lọc dùng `Button`, `Select` chung. Địa điểm tiếp tục
dùng danh mục tìm kiếm hiện có của nhà tuyển dụng.

Dashboard nhà tuyển dụng dùng biến thể gọn theo ảnh tham chiếu: tiêu đề và mô tả
trang nằm trên số liệu tổng quan, dùng chuẩn tiêu đề chung bên dưới. Tiêu đề khối 15px,
nội dung 13px, bảng và thông tin phụ 12px; nhãn biểu đồ/badge 11px. Sidebar mặc định
là rail rộng 76px; nút mũi tên tròn ở mép phải sidebar, bên dưới header, mở rộng
thành menu 208px hoặc thu lại và tách khỏi vùng logo. Trên điện
thoại, nút mở menu dạng drawer có focus trap, đóng bằng Escape hoặc nút đóng.
Nội dung dashboard giới hạn 1360px; báo cáo chi tiết trải toàn chiều rộng, bốn chỉ
số trên một hàng ở desktop và hai cột trên mobile. Danh sách ứng viên trên điện
thoại xếp thành các hàng thông tin để đọc mà không cần kéo ngang.
Các vị trí đang tuyển tái sử dụng `JobCard` của trang chủ với biến thể `recruiter`:
đường dẫn tới quản lý tin, hiển thị số ứng viên, không có lưu việc hoặc ứng tuyển.
Khối Lịch trình dùng nền tím nhạt, tháng/năm tách màu, thứ và ngày được chọn cùng
nổi bật màu tím. Các lịch phỏng vấn trong ngày xếp tăng dần theo giờ GMT+7, định
dạng AM/PM; timeline có cột giờ riêng và hàng nền tím xen kẽ theo ảnh tham chiếu.

| Token / yếu tố | Quy định |
|---|---|
| Header, thương hiệu đậm | `brand-deep` — #46009B |
| Primary tương tác | `primary` — #6525C5, hover #531BA8 |
| Tím sáng trang trí | `brand-bright` — #7C3AED |
| Tím nhạt | `secondary` — #F0EAFA |
| Nền trang / card | #F7F8FC / #FFFFFF |
| Chữ chính / phụ | #252134 / #6C687D |
| Xanh nhạt / cam nhấn | `info-soft` #EDF5FF / `warning` #F07818 |
| Font | Inter variable, self-host; system-ui/sans-serif fallback |
| Body | 14px; nội dung dài có thể 16px, line-height thoáng |
| Metadata | 12–13px; ví dụ đặc biệt có thể nhỏ hơn, không dùng cho nội dung thiết yếu |
| Tiêu đề trang chức năng | 24px / line-height 32px, weight 600, letter-spacing -0.6px |
| Mô tả dưới tiêu đề | 14px / line-height 22px, weight 400, màu chữ phụ; cách tiêu đề 8px |
| Heading nội dung / hero công khai | 16–24px; hero 28px mobile, 40–44px desktop |
| Radius | Input/button 12px, card/modal 16–20px; badge 6–8px, pill/avatar tròn |
| Shadow | `shadow-card` nhẹ; `shadow-float` cho dropdown, modal, thanh tìm kiếm |
| Layout | Căn giữa, max-width 1280px; gutter 20px mobile, 32px desktop; khoảng cách theo bước 4/8px |
| Icon | Lucide React, line icon, thường 16–20px |

Token nằm trong `src/app/globals.css`; không chép mã màu vào mỗi component.

Header nhà tuyển dụng đồng bộ phong cách header ứng viên: nền `brand-deep`,
logo trắng dùng `BrandLogo light`, chữ trắng, tìm kiếm dạng pill trong suốt,
tin nhắn và thông báo chung một nhóm bo tròn. Avatar tròn và menu tài khoản
không dùng card gradient; vẫn hiển thị tên gói hoặc trạng thái xác thực phù hợp.
Dropdown và popup giữ nền trắng để đọc thông tin; mobile ẩn tìm kiếm, chữ tài
khoản và tin nhắn, giữ nút menu điều hướng, thông báo và avatar.

Theo ảnh tham chiếu bổ sung ngày 2026-12-12, trang quản lý phỏng vấn
`/recruiter/interviews` dùng một khung lịch trắng liền mạch, mặc định lịch ngày.
Sidebar lịch tháng có đường phân cách dọc; trạng thái và bộ lọc nâng cao được
thu gọn. Bỏ mô tả dưới tiêu đề, bảng lịch sắp tới lặp lại và các hàng thông tin
phụ. Tím chỉ nhấn ngày được chọn và hành động chính. Thẻ lịch ngày nền trắng,
viền nhẹ, hiện vòng phỏng vấn, giờ, tên ứng viên, người phỏng vấn và nút vào họp;
thông tin công việc, địa điểm, phản hồi chi tiết, kết quả và lịch sử mở trong drawer.
Trên điện thoại, lịch tháng/bộ lọc mở qua nút Bộ lọc; các chế độ xem vẫn dùng được.

Lịch tháng trong sidebar tách tháng/năm, dùng nút chuyển tháng có viền nhẹ,
ngày được chọn là ô tím bo góc, ngày hôm nay có đường viền khi chưa được chọn.
Chỉ hiển thị các tuần có ngày trong tháng, có nút Hôm nay và tóm tắt ngày đang
chọn phía dưới. Sidebar rộng 272px trên desktop, 252px ở màn hình vừa; bộ lọc
trạng thái/nâng cao là hai nhóm thu gọn có biểu tượng và nhãn phụ dễ đọc.

Các trang chức năng ứng viên và nhà tuyển dụng dùng `PageTitle` và
`PageDescription` từ `src/components/shared/page-heading.tsx`, cùng một thang chữ
trên mobile và desktop. `CandidatePageTitle` dùng lại `PageTitle`. Class của trang
chỉ điều khiển vị trí/bố cục; màu chữ đảo chỉ dùng trên nền hero tối.
Tiêu đề trang dùng bố cục chữ như trang Tiêu chí tìm việc, không đặt icon trang
ở trước tiêu đề; nút điều hướng quay lại vẫn là thao tác riêng.
Các trang recruiter ưu tiên weight 600 cho tiêu đề/tên và số liệu chính, 500 cho
nhãn, badge và nút, 400 cho nội dung. Dùng cỡ chữ, khoảng cách và màu sắc để
phân cấp; giữ các mức giá nhẹ hơn nếu đã được tinh chỉnh riêng.
Bảng theo dõi hồ sơ recruiter dùng thanh chọn tin và tìm theo tên/email, thống kê từ
toàn bộ hồ sơ của tin đang chọn. Các cột phân màu theo 8 giai đoạn, khoảng 4 cột
trên desktop và cuộn ngang để xem tiếp; tìm kiếm chỉ lọc thẻ, giữ số tổng quan.
Thẻ giữ thao tác xem CV, kéo thả và chuyển trạng thái theo workflow hiện có.
Không dùng cam sáng cho chữ nhỏ trên trắng; dùng `warning-foreground` tối hơn để dễ đọc.
Đơn vị UI là px/rem; 14pt không bằng 14px. Nền trang có thể xám nhạt, không bắt buộc toàn bộ trắng.
Không tự bật dark mode hoặc tự thêm bộ lọc giới tính chỉ vì có trong ảnh tham chiếu.

## Component và API

`JobSearchBar` tại `components/shared/job-search-bar.tsx` là component trình bày dùng chung theo mẫu thanh tím/hàng lọc trắng. Xem và tương tác tại `/ui/job-search`.
Props: `locations`, `filters` (key/label/options/disabled), `initialValues`, `onSearch`, `onReset`, `showQuickRecruitment`, `queryLabel`. `onSearch` trả `{ query, location, quickRecruitment, filters }`; trang sử dụng chịu trách nhiệm ánh xạ sang contract và URL. Khi URL đổi bằng Back/Forward, truyền key theo URL để khởi tạo lại giá trị.
Nút Bộ lọc đóng/mở hàng lọc và giữ lựa chọn; Xóa lọc xóa từ khóa, địa điểm và toàn bộ bộ lọc, rồi gọi `onReset`. Enter gửi tìm kiếm. Mobile xếp dọc, các control cao tối thiểu 44px.
Trang minh họa không gọi API. Tuyển nhanh và giới tính chỉ là cấu hình minh họa theo ảnh, chưa có trong contract `/jobs`; không gửi các key này sang API. Mock hỗ trợ từ khóa, thành phố, khoảng lương, kinh nghiệm, cấp bậc, loại hình, sắp xếp và phân trang.

Trang home `/` dùng layout theo sáu ảnh tham chiếu: nav, hero, bộ sưu tập việc làm, banner, ngành nghề, công ty, tin tức, CV và footer. Đặc tả cấu trúc, luồng dữ liệu, dữ liệu minh họa và cách thay asset tại `docs/home-page.md`.

Import trực tiếp từ `@/components/ui/<name>` hoặc public barrel `@/components/ui`.

| Component | API / hành vi chính |
|---|---|
| Button | `variant`: primary, secondary, outline, ghost, destructive, link; default alias primary. `size`, `loading`, `disabled`; mặc định type=button |
| Input | HTML input props; text/email/password/search; `leadingIcon`, `trailingIcon`; password có nút hiện/ẩn |
| DatePicker | `precision`: date/month/year; giá trị ISO dạng YYYY-MM-DD/YYYY-MM/YYYY, popup lịch tiếng Việt, lưới tháng/năm, chọn nhanh ngày/tháng/năm hiện tại, xóa lựa chọn; điều hướng bằng phím mũi tên và Escape; `max` chặn ngày tương lai cho ngày sinh |
| FormField | `label`, `description`, `error`, `required`; render prop nối id/required/aria-describedby/aria-invalid tới control |
| Select | `options`, `value`/`defaultValue`, `onValueChange`; Base UI quản lý bàn phím, focus, đóng/mở |
| MultiSelect | Controlled `value: string[]`, `onValueChange`; chọn nhiều và bỏ từng chip; `maxSelections` vô hiệu hóa mục chưa chọn khi chạm giới hạn, vẫn cho bỏ mục đã chọn; `id` gắn trigger với label, name tham gia form |
| Checkbox | Native checkbox props, `label`, `description`; disabled và checked/uncontrolled |
| RadioGroup | `options`, `label`, `name`, `value`/`defaultValue`, `onValueChange`; fieldset/legend và radio native |
| Badge | default/hot/new/remote/outline/neutral; chỉ biểu thị nhãn, không giả làm button |
| Card | CardHeader/Title/Description/Content/Footer; khung trình bày, không chứa logic nghiệp vụ |
| Avatar | `name`, `src`, `size`; fallback chữ viết tắt khi không có ảnh hoặc ảnh lỗi |
| Tooltip | `content`, `side`, một phần tử tương tác làm children; hiện khi hover/focus |
| Modal | Modal/ModalTrigger/ModalContent/ModalClose; title bắt buộc, description/footer tùy chọn; focus trap, Escape, trả focus |
| Tabs | Tabs/TabsList/TabsTrigger/TabsContent; chọn bằng bàn phím và liên kết panel |
| Pagination | Controlled `page`, `totalPages`, `onPageChange`; biên trước/sau disabled, có ellipsis |
| Skeleton | Placeholder trang trí; vùng chứa phải có role=status/tên thông báo loading |
| EmptyState | Trong `components/shared`; title, description, icon, action |
| Toast | `useToast().toast({title, description, variant})`; success/error/info; góc phải dưới; đóng thủ công hoặc sau 5 giây |
| Alert | info/success/warning/error; title và nội dung; lỗi dùng role=alert |

`ToastProvider` và `TooltipProvider` được gắn tại root. Không tạo thêm provider cho mỗi feature.
`SearchBar`, `SiteHeader`, `SiteFooter` là mẫu ghép dùng chung, không tự gọi API hoặc biết DATA_MODE.
Nội dung form nghiệp vụ vẫn cần Zod trong feature; component UI không tự quyết định quy tắc mật khẩu hay API.

```tsx
<FormField label="Email" error={errors.email} required>
  {(field) => <Input {...field} type="email" name="email" autoComplete="email" />}
</FormField>
```

## UX và nghiệm thu

- Chuyển ứng viên sang Đã lên lịch phỏng vấn phải mở form đặt lịch có sẵn vị trí,
  tên/avatar/email ứng viên; không cho đổi sang hồ sơ khác trong ngữ cảnh này.
  Giữ footer Lưu nháp/Gửi lời mời và bước xác nhận hiện có. Chỉ cập nhật trạng thái
  sau khi tạo và gửi thành công; đóng form, lưu nháp hoặc lỗi giữ bước hiện tại.
- Label luôn hiện, placeholder không thay thế label. Lỗi có chữ/icon và nối đúng input.
- Loading phải ngăn gửi trùng; trạng thái disabled không chỉ dựa vào màu.
- Tên truy cập cho icon-only button, trạng thái chọn dùng aria-pressed/aria-current khi phù hợp.
- Modal có title, focus trap, Escape, nút đóng và trả focus về trigger.
- Dropdown không vượt viewport; nội dung dài cuộn được; không cuộn ngang cả trang ở 375px.
- Tôn trọng prefers-reduced-motion, focus ring luôn nhìn thấy.
- E2E kiểm tra hành vi và responsive trên Chromium; không coi đó là chứng nhận mọi trình duyệt hay toàn bộ WCAG.
- Header/sidebar riêng cho từng role, form nghiệp vụ và chức năng tuyển dụng triển khai sau nền UI này.

## Dashboard ứng viên

Trang `/candidate/dashboard` dùng lại `CandidateShell`, header và sidebar hiện có. Nội dung theo ảnh tham chiếu: banner gradient với mascot `image 16.png`, ba thẻ thống kê và hai thẻ việc làm gợi ý, xếp dọc trên mobile. Tên chào lấy từ session.

Trang `/candidate/cv` mở từ **Hồ sơ việc làm → Quản lý CV**, dùng chung shell hiện có. Nội dung gồm thống kê minh họa, toolkit AI, hai thẻ tải lên/tạo từ mẫu, danh sách bản xem trước CV và thư viện sáu mẫu với lọc danh mục/sắp xếp. Thẻ CV hiển thị giấy A4 dựng bằng HTML/CSS; typography dùng container units để tỷ lệ đồng nhất giữa thumbnail và popup. Bố cục danh sách 2 cột desktop/1 cột mobile, mẫu 3/2/1 cột; popup dùng Modal chung, có backdrop và xác nhận xóa. Các thao tác cập nhật bản xem trước cục bộ và có nhãn rõ phạm vi; upload thật, xuất PDF và AI chưa nối backend.

Số liệu 12/148/3, 18 gợi ý, công ty, kỹ năng và điểm phù hợp là dữ liệu trình bày từ mẫu, chưa kết nối API và được gắn nhãn minh họa trên trang. Không thêm endpoint hoặc giả lập lưu/ứng tuyển thành công. Nút lưu mở thông báo trạng thái phát triển; nút ứng tuyển mở popup chọn CV/thêm tệp cục bộ, địa điểm và thư giới thiệu (chỉ giao diện, chưa gửi hồ sơ). Khám phá việc làm dẫn đến `/jobs`, xem thêm dẫn đến `/candidate/matching`. Mỗi thẻ có phần mở rộng giải thích gợi ý từ AI. Khi triển khai dữ liệu thật cần bổ sung service theo contract cùng loading/empty/error.

## Asset

Mascot và logo dùng các file có sẵn trong `public/images/`, `public/logo/`.
Inter tải từ kho Google Fonts (`google/fonts`, thư mục `ofl/inter`), dùng SIL Open Font License;
giữ `src/assets/fonts/OFL-Inter.txt` khi phân phối font. Build dùng font local, không gọi Google Fonts.

## Bố cục xác thực

- Desktop: frame rộng tối đa 1120px, căn giữa; cột ảnh và form chia đều 50/50. Mobile ẩn ảnh để ưu tiên form. Dưới form đăng nhập có hai nút Google/Facebook với logo thương hiệu, disabled và nhãn “Sắp ra mắt” cho đến khi tích hợp OAuth.

- Ảnh dùng `object-cover`, giữ tỷ lệ và cắt bớt viền để phủ kín cột trái. Ảnh cố định khi nội dung cuộn.
- Đăng nhập căn giữa theo chiều dọc khi đủ chỗ; khung ngoài không cuộn.
- Đăng ký: họ tên → email → số điện thoại → mật khẩu → nhập lại mật khẩu; giữ lựa chọn vai trò và đồng ý chính sách.
- Chỉ nội dung form cuộn. Nút Hoàn tất và liên kết đăng nhập nằm ở thanh riêng phía dưới, không đè lên các trường. Focus lỗi tự cuộn đến trường tương ứng.
- Số điện thoại bắt buộc: 9–15 chữ số, có thể bắt đầu bằng dấu +. Client, contract và BFF mock kiểm tra cùng định dạng, lưu vào `User.phone`.
