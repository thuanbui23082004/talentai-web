# TalentAI — Đặc tả UI dùng chung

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
