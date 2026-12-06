# Review triển khai frontend CV Editor

Ngày triển khai: 05/12/2026. Phạm vi: frontend, contract và BFF mock để xem thử trước khi làm backend lưu MongoDB. Auth vẫn dùng cơ chế đăng nhập của ứng dụng; không có đăng nhập giả trong production code.

## Cập nhật 06/12/2026 — Sidebar dễ đọc và preview chỉ có CV

- Sidebar editor rộng 340–392px theo màn hình, tiêu đề 16px và điều khiển chính 14px. Ba panel dùng thẻ trắng, nền tím nhẹ, khoảng cách và viền bo thống nhất. Header sidebar cố định khi cuộn.
- Thẻ trong Bố cục CV cho tên xuống dòng, đặt nút chuyển cột ở hàng riêng để cột hẹp không mất tên. Kéo thả, slider tỷ lệ và undo/redo giữ luồng cũ.
- Preview chỉ hiển thị CV: bỏ tiêu đề/mô tả nhìn thấy và padding của hộp thoại. Giữ tên dialog cho trình đọc màn hình, nút đóng nổi và Escape. Vùng CV có cuộn riêng, đo chiều rộng bằng ResizeObserver để co đúng trên mobile; giữ nguyên lề thuộc thiết kế mẫu CV.
- Chỉ mở hộp thoại panel khi người dùng chọn tab trên mobile; đổi tab trên desktop không để lại trạng thái khiến hộp thoại tự bật khi thu nhỏ màn hình.
- Phạm vi chỉ frontend, không đổi API/schema hoặc renderer/PDF. CSS tập trung ở `cv-editor.css`; layout panel chỉ thêm nhóm nút chuyển cột, không đổi dữ liệu document.

**Kiểm tra:** typecheck/lint, 111 file / 905 unit test và 5 kịch bản E2E liên quan pass. Bao gồm định dạng, lưu/PDF, thêm/di chuyển mục, tỷ lệ cột, preview không đệm, cuộn nội bộ, đóng bằng Escape, vừa màn hình 375px và không gọi API khi đổi panel/xem trước.

Ảnh local: [Thiết kế & Font](../tmp/cv-panels-review/sidebar-design.png), [Thêm mục](../tmp/cv-panels-review/sidebar-sections.png), [Bố cục CV](../tmp/cv-panels-review/sidebar-layout.png), [Preview desktop](../tmp/cv-panels-review/preview-desktop.png), [Preview mobile](../tmp/cv-panels-review/preview-mobile.png).

## Cập nhật 06/12/2026 — Hai trang CV của tôi và Mẫu CV

Theo yêu cầu người dùng, **Quản lý CV** mở hai mục con **CV của tôi** và **Mẫu CV**. Desktop/sidebar thu gọn và drawer mobile dùng cùng cấu hình; parent chỉ mở/đóng menu, nhấn mục con mới điều hướng. Khi mở một route CV, nhóm tự mở và chỉ mục con tương ứng được đánh dấu đang xem.

| Trang | Nội dung |
| --- | --- |
| `/candidate/cv` | Upload CV, danh sách file và **CV đã tạo từ mẫu**. Nút **Tạo CV từ mẫu** và thẻ tạo CV dẫn sang trang mẫu. Danh sách editor có hai thẻ mỗi hàng trên desktop. |
| `/candidate/cv/templates` | Thư viện sáu mẫu, hai mẫu mỗi hàng trên desktop, một mẫu trên mobile. Giữ thumbnail đủ chiều rộng và nút Dùng mẫu tạo document rồi mở editor. Có liên kết trở lại CV của tôi. |

Thứ tự review:

1. `candidate-navigation.ts` và `candidate-sidebar.tsx`: cấu hình mục con, mở/đóng nhóm, trạng thái active, thu gọn và mobile. Header Công cụ cũng có liên kết Mẫu CV.
2. Route `candidate/cv/templates/page.tsx` chỉ kiểm tra role, khai báo metadata và ghép `CvTemplatesPage`; `cv/page.tsx` đổi metadata thành CV của tôi.
3. `cv-templates-page.tsx`: catalog/loading/empty/error và tạo CV với `clientRequestId` giữ nguyên khi retry. Không tải danh sách document/file ở trang này.
4. `created-cvs.tsx`: tách phần danh sách/đổi tên/nhân bản/xóa từ `cv-template-studio.tsx` cũ; giữ `expectedVersion` và các service. `staleTime: 0` giúp danh sách được đọc mới khi quay về từ editor. Không tải catalog ở trang CV của tôi.

Không thêm endpoint, thư viện hoặc thay contract/schema/ownership. Editor và luồng lưu/PDF tiếp tục dùng document hiện tại. Những hướng dẫn cũ nói chọn mẫu ngay trong `/candidate/cv` được thay bằng trang `/candidate/cv/templates` ở mốc này.

**Kiểm tra:** typecheck/lint và build production mock pass; 111 file / **905 unit test** pass. Đã kiểm tra đủ **20 kịch bản E2E CV**, gồm tạo/lưu/mở lại, đổi tên/nhân bản/xóa, quay lại trang mẫu, đúng hai cột, sidebar thu gọn, drawer mobile, không tải dữ liệu trang còn lại và chặn khách tại route mẫu.

Ảnh review local: [CV của tôi — desktop](../tmp/cv-navigation-review/my-cvs-desktop.png), [Mẫu CV — desktop](../tmp/cv-navigation-review/cv-templates-desktop.png), [CV của tôi — mobile](../tmp/cv-navigation-review/my-cvs-mobile.png), [Mẫu CV — mobile](../tmp/cv-navigation-review/cv-templates-mobile.png). Bố cục đã kiểm tra ở 1440px và 375px; backend thật không nằm trong đợt nghiệm thu này.

## Cập nhật 06/12/2026 — Mẫu 05 nền kem và sidebar phải

Mẫu `modern-5` đổi thành **Ấm áp & nổi bật** theo ảnh tham chiếu mới: Danh thiếp nền xám bo hai góc trên, tên/chức danh căn phải; nội dung nền kem bên trái 66%; sidebar than bên phải 34%, ảnh tròn, liên hệ có icon tròn cam và kỹ năng dạng thanh. Tiêu đề nội dung có icon/đường kẻ cam; tên trường/công ty và thời gian nằm trên cùng một hàng.

- `templates.ts`: cấu hình mặc định `top: [card]`, nội dung chính ở `left`, ảnh/thông tin/kỹ năng ở `right`. Dùng lại `cvColumn`, không thêm kiểu node hoặc schema.
- `template-styles.ts`: toàn bộ style mẫu 05 nằm trong khối riêng; dùng chung editor, xem trước và PDF. Cropper nhận khung tròn cho mẫu 05 để khớp ảnh hiển thị.
- `model.ts` có `skillLevelPercent`; `extensions.tsx` và `renderer.ts` dùng chung cách đọc mức độ từ nội dung `desc`, ví dụ `80%`. Giá trị nguyên từ 0–100 tạo thanh tương ứng; mô tả dạng chữ vẫn hiển thị chữ. Người dùng sửa phần trăm trực tiếp trên thanh; item mới có gợi ý “Mức độ, ví dụ: 80%”. Không hard-code mức đánh giá theo thứ tự item.
- `src/mocks/fixtures/cv-editor.ts`: nội dung minh họa kinh doanh, bốn kỹ năng mẫu. Dữ liệu chỉ dùng tên/thông tin minh họa; ảnh người dùng tải lên theo luồng hiện có.

**Tác động BE:** không đổi endpoint, contract, schema hoặc `expectedVersion`; phần trăm vẫn là văn bản trong field `desc`. Các thuộc tính `data-skill-level` và biến CSS chỉ được tính khi render. BE dùng cấu trúc vùng `top,left,right` đã có. Bố cục/màu mặc định chỉ áp dụng khi tạo CV mới; mở CV đã lưu giữ bố cục, màu và nội dung người dùng.

**Cách xem:** vào `/candidate/cv` → dùng mẫu số 5. Để tạo lại riêng thumbnail mẫu 5 sau khi chạy bài kiểm thử mẫu:

```powershell
npm.cmd run test:e2e -- --config playwright.cv-editor.config.ts --grep "modern-5 keeps"
node scripts/generate-cv-template-previews.mjs modern-5
```

**Kiểm tra:** `npm run typecheck`, `npm run lint`, 111 file / **905 unit test** và toàn bộ **19 E2E Chromium** của editor/quản lý CV/sáu mẫu pass. Bài mẫu 05 kiểm tra màu ba vùng, vị trí thời gian, cropper tròn, sửa thanh kỹ năng hoàn toàn local, preview, lưu/mở lại, PDF và viewport 375px. Thumbnail mẫu 05 đã tạo lại từ renderer thật; `git diff --check` pass.

Ảnh xem nhanh: [mẫu 05](../public/cv-templates/modern-5.webp). Artifact kiểm thử local: [editor](../tmp/cv-template-5-review/modern-5-editor.png), [mobile](../tmp/cv-template-5-review/modern-5-mobile.png), [PDF](../tmp/cv-template-5-review/modern-5.pdf). Ảnh sạch dùng nội dung mặc định; ảnh editor minh họa kỹ năng đầu đã sửa thành 65%.

## Lịch sử 06/12/2026 — Một khung chọn ảnh và crop trực tiếp

- Bấm ảnh trên giấy CV để mở **Cập nhật ảnh đại diện**. Hộp thoại chỉ còn vùng **Ảnh hiển thị trên CV**: chọn file hoặc kéo file vào cùng vùng này; khi đã có ảnh, nút **Đổi ảnh** dùng lại chính file input đó.
- Dùng `react-easy-crop` **6.2.5** để kéo ảnh trong khung, zoom bằng con lăn/chụm hai ngón tay và căn bằng phím mũi tên. Giữ hai thanh **Độ rộng ảnh** và **Thu phóng ảnh**, bỏ Vị trí ngang/dọc và phần Ảnh gốc. Bỏ upload riêng trong Thiết kế & Font; mục ảnh có thể thêm/xóa qua các control cấu trúc đang có.
- Khung vuông cho mẫu 01, tròn cho mẫu 02, tỷ lệ 4:5 cho các mẫu còn lại; khớp khung ảnh trên CV và PDF. Giữ vùng ảnh khi đổi kích thước khung hoặc mở lại hộp thoại.
- Chọn/drag/zoom và hủy chỉ thay state local trong hộp thoại. **Hoàn tất** mới upload nếu có file mới, sau đó cập nhật ảnh + frame bằng một transaction Tiptap. Với ảnh đã upload, căn lại chỉ cập nhật frame local. **Lưu** vẫn ghi cả document cùng `expectedVersion`; Undo/Redo dùng chung lịch sử editor.

### Dữ liệu và thứ tự review

1. `src/features/cv/components/editor/cv-avatar-dialog.tsx`: một file input, chọn/đổi ảnh, trạng thái đọc ảnh/lỗi/upload và hai slider. Modal dùng fade, giữ scale cố định để tọa độ kéo đúng. Callback ref đo viewport khi DOM trong portal thực sự mount; cleanup observer và object URL khi đóng.
2. `src/features/cv/editor/avatar-crop.ts`: hai hàm đổi qua lại giữa offset pixel của cropper và `frame.positionX/Y` theo phần trăm. Dùng cùng phép `object-fit: cover` rồi scale như renderer hiện hành. Chỉ chuyển sang phần trăm khi nhấn Hoàn tất, nên dữ liệu lưu không phụ thuộc kích thước modal/mobile.
3. `cv-editor-page.tsx` truyền template và tái sử dụng luồng upload có sẵn; `cv-design-panel.tsx` bỏ luồng upload trùng. CSS cropper và responsive nằm cùng CSS editor hiện tại.

Đợt này **không đổi API hoặc schema document**, không cần BE thêm endpoint/field. Vẫn dùng `avatarAssetId` và `frame: { widthPercent, scale, positionX, positionY }`; upload ảnh nguồn qua luồng chuẩn hóa WebP hiện có, giữ toàn bộ vùng ảnh để căn lại. Document lưu tham chiếu và các giá trị trình bày. FE không cắt mất ảnh nguồn khi căn khung. JPEG/PNG/WebP tối đa 2 MB như contract.

Thư viện mới được thêm theo lựa chọn cropper người dùng đã xác nhận. Tài liệu: [react-easy-crop](https://github.com/ValentinH/react-easy-crop). Không có request mạng khi chỉ kéo, zoom hoặc đóng hộp thoại; upload lỗi giữ ảnh đang chọn để thử lại.

**Kiểm tra:** 111 file / **895 unit test** pass; bộ editor/catalog/quản lý CV có **19 E2E Chromium pass**. Bài crop chạy lại kiểm tra đổi độ rộng sau khi mở ảnh đã lưu: giữ đúng vị trí trong sai số làm tròn subpixel của trình duyệt. Có kiểm tra một file input, kéo file vào khung, định dạng lỗi/ảnh hỏng, chỉ hai slider, kéo bằng chuột, wheel/keyboard, touch/pinch ở 375px, hủy không upload và upload lỗi rồi thử lại. Ảnh review local: [desktop](../tmp/cv-avatar-review/desktop.png), [mobile](../tmp/cv-avatar-review/photo-crop-mobile.png).

Typecheck, lint, build production mock vào `.next-e2e` và `git diff --check` pass. Không sửa `.env.local`, không thêm endpoint và không thay kiểu dữ liệu cần lưu ở BE.

## Lịch sử 06/12/2026 — Năm mẫu theo ảnh tham chiếu

Thay phong cách của `modern-1` đến `modern-5` theo đúng thứ tự năm ảnh người dùng gửi; giữ lựa chọn `modern-6`. Mỗi mẫu có bố cục ban đầu và màu chủ đề riêng, dùng chung Tiptap, document, toolbar, undo/redo, preview và PDF.

| Mẫu | Bố cục và chi tiết chính |
| --- | --- |
| 01 — Chuyên nghiệp tối | Sidebar trái màu than, ảnh vuông trên cùng, tên/chức danh cam; liên hệ có icon; tiêu đề cam nối đường kẻ, thời gian nằm bên phải nội dung chính. Cột trái mặc định 34%. |
| 02 — Thanh lịch | Một cột; ảnh tròn bên trái tên và lưới liên hệ; tiêu đề căn giữa trên dải nền xám trải ngang; mốc thời gian bên trái và kỹ năng chia hai cột. |
| 03 — Xanh ngọc | Tên/chức danh trên nền trắng, ảnh bên phải kéo xuống vùng giới thiệu xanh ngọc; liên hệ chia ba cột; nội dung chính và sidebar bên dưới theo tỷ lệ 60/40. |
| 04 — Chuyên nghiệp | Ảnh chữ nhật bên trái Danh thiếp và phần giới thiệu nền xám; Học vấn là khối xanh than, nội dung chính ở trái và thông tin/kỹ năng/chứng chỉ ở phải; ngày nằm cùng dòng chức danh. Tỷ lệ mặc định 66/34. |
| 05 — Tinh gọn | Một cột trắng; ảnh chữ nhật trái, tên/chức danh và thông tin cơ bản cạnh ảnh; tiêu đề đen, đường phân cách mảnh và thời gian bên trái item. |

**Cách xem:** vào `/candidate/cv`, tạo CV mới từ từng mẫu. Mặc định màu/bố cục chỉ áp dụng khi tạo; CV đã lưu giữ màu, nội dung và thứ tự/cột của người dùng. Stylesheet mới vẫn áp dụng theo `templateId`. Không thêm chức năng đổi mẫu trong editor.

### Tổ chức code

- `src/lib/cv-document/templates.ts`: sáu tên/mô tả/màu và bố cục mặc định. Không chứa state hay gọi API.
- `src/lib/cv-document/template-styles.ts`: stylesheet chia rõ năm mẫu; dùng chung ở editor, preview và PDF. Icon liên hệ và hình đại diện trống là hình vector/CSS; ảnh người dùng vẫn đi qua luồng upload hiện có.
- `layout.ts`: `applyTemplateLayout` chỉ chạy lúc tạo, giữ nguyên block/item/field; dữ liệu CV đã lưu không bị áp lại preset khi mở. `changeCvLayout` hỗ trợ thu về một cột và mở lại hai cột mà không mất khối.
- `src/mocks/fixtures/cv-editor.ts`: `seedCvContent` tạo nội dung cơ sở, `createTemplateContent` bổ sung nội dung minh họa và áp dụng mặc định của mẫu trước khi tạo document mock.
- `cv-template-studio.tsx`: thẻ mẫu dùng ảnh WebP lấy từ renderer thật trong `public/cv-templates/`, không dựng một phiên bản thumbnail HTML riêng.

Để cập nhật thumbnail sau khi sửa mẫu:

```powershell
npm.cmd run test:e2e -- --config playwright.cv-editor.config.ts --grep "reference layout"
node scripts/generate-cv-template-previews.mjs
```

Script đọc screenshot sạch từ kết quả kiểm thử, lấy phần đầu tương ứng một trang A4 và tạo WebP. Không cài thêm thư viện. E2E thông thường chỉ ghi artifact kiểm thử, không tự sửa ảnh trong `public/`.

### Dữ liệu và tác động BE

- Giữ endpoint, DTO lưu nguyên document, `schemaVersion: 1`, `expectedVersion`, ownership và CAS như trước.
- Hai mẫu 03/04 cần phần đầu trải ngang cả hai cột: dùng lại node `cvColumn` với key `top`, đứng trước `left`, `right`. Không thêm kiểu node, field HTML/CSS tự do hoặc API riêng cho mẫu.
- `layout.leftWidthPercent` mở rộng từ 25–50 thành **25–75** để hỗ trợ cả sidebar trái và nội dung chính bên trái. Một cột vẫn là `main`; hai cột chấp nhận đúng `left,right` hoặc `top,left,right`.
- BE cần nới validator hai quy tắc trên. Contract và generated types đã đồng bộ; preview/PDF vẫn render từ JSON. Các thuộc tính `data-profile` trên DOM là gợi ý trình bày tính tại FE, không phải field mới trong document lưu.
- Mặc định căn lề đoạn văn kế thừa từ mẫu. Khi người dùng chọn căn lề cụ thể, kể cả Trái, giá trị đó được giữ qua lưu và tải lại.

Xem ảnh mẫu: [01 — Tối & cam](../public/cv-templates/modern-1.webp), [02 — Thanh lịch](../public/cv-templates/modern-2.webp), [03 — Xanh ngọc](../public/cv-templates/modern-3.webp), [04 — Xanh than](../public/cv-templates/modern-4.webp), [05 — Tinh gọn](../public/cv-templates/modern-5.webp). Screenshot editor và PDF từng mẫu nằm trong `tmp/cv-template-review/`; ảnh WebP đi cùng source để thư viện hoạt động ngay khi checkout. Dữ liệu mẫu chỉ là nội dung minh họa, người dùng thay ảnh và nội dung của mình.

**Nghiệm thu:** toàn suite unit pass **110 file / 888 test**; sau khi bổ sung kiểm tra hai example contract, bộ CV chạy lại **24 test pass**. Bộ E2E editor/catalog/quản lý CV **17 test pass**; sáu bài mẫu chạy lại sau chỉnh CSS/PDF đều pass. Catalog chạy lại xác nhận đủ sáu ảnh tải thành công và không tràn ở 375px. Typecheck, lint, build production mock và contract lint pass (contract còn 4 warning có sẵn). Đã render PDF ra PNG để xem từng mẫu và sửa tiêu đề bị tách ở cuối trang. Đây là kiểm thử Chromium với BFF mock, chưa phải nghiệm thu backend thật.

Ảnh thư viện: [desktop](../tmp/cv-template-review/cv-template-catalog.png), [mobile](../tmp/cv-template-review/cv-template-catalog-mobile.png).

## Lịch sử 06/12/2026 — Bố cục CV, Danh thiếp và sửa ảnh

### Đã triển khai

- **Danh thiếp** là khối tên và chức danh (`cvHeader`). Có nhãn khi chọn, thẻ riêng trong panel Bố cục CV; có thể di chuyển nhưng không xóa khối bắt buộc này. Thông tin cơ bản vẫn là section `basics` riêng.
- **Bố cục CV** là tab thứ ba cạnh Thiết kế & Font / Thêm mục. Có sơ đồ tổng quát một cột hoặc hai cột, thứ tự các khối và nút chuyển khối sang cột kia. Kéo thẻ trong sơ đồ để sắp xếp; kéo dấu chia hoặc dùng slider để chỉnh cột trái từ 25% đến 50%. Thanh chia hỗ trợ phím trái/phải, Home/End. Khi chuyển về một cột, giữ mọi khối theo thứ tự cột trái rồi cột phải; Undo khôi phục bố cục trước đó.
- **Ảnh đại diện** là khối độc lập: bấm Thêm ảnh / Sửa ảnh ngay trên giấy để mở hộp thoại có ảnh gốc và ảnh hiển thị trên CV. Chọn file hoặc kéo file vào hộp thoại, chỉnh độ rộng, thu phóng và vị trí ngang/dọc, rồi Hoàn tất. Hủy hộp thoại không thay document và không upload. JPEG/PNG/WebP tối đa 2 MB theo contract hiện hành. Có thể xóa khối ảnh rồi thêm lại từ sidebar.
- Khi chưa có khối ảnh, upload trong Thiết kế & Font được khóa và có nút **Thêm mục ảnh vào CV** để chọn vị trí chèn trước. E2E kiểm tra xóa/thêm lại khối và trạng thái upload này. Trên mobile, các tab giữ chữ một dòng và cuộn ngang riêng.
- **Dấu `::` dùng pointer drag**: nhấn giữ rồi di chuyển chuột/ngón tay ít nhất 6 px để bắt đầu kéo. Mục lớn, Danh thiếp và Ảnh đại diện có thể chuyển giữa hai cột; mục nhỏ chỉ đổi thứ tự trong mục lớn chứa nó. Khoảng chèn chiếm chỗ thật, có tự cuộn khi kéo gần mép canvas và Escape để hủy. Không dùng native drag của contenteditable cho handle nữa vì nó xung đột với selection văn bản. Palette Thêm mục vẫn dùng native drag và dùng chung lệnh chèn.
- Đã sửa lớp bọc React NodeView khiến section một cột bị chảy vào cột ảnh hẹp, sai vị trí thả và chồng nút. Canvas, preview và PDF dùng cùng CSS bố cục; khung ảnh dùng cùng tỷ lệ/thu phóng/vị trí.

### Luồng và dữ liệu để review

```text
Chỉnh tỷ lệ / chuyển cột / kéo khối / căn ảnh có sẵn
  → một transaction Tiptap → dirty + undo/redo + recovery local
  → không gọi API

Chọn file trong hộp thoại → preview bằng object URL local
Hoàn tất → upload asset (nếu có file mới) → gắn asset + frame local
Lưu → PUT toàn bộ document với expectedVersion
```

JSON hiện hành là `doc → cvColumn → cvHeader | cvAvatar | cvSection`; bên trong section vẫn `cvItem → cvField`, không đổi bộ field của mục nhỏ. Cụ thể:

| Dữ liệu | Ý nghĩa |
| --- | --- |
| `doc.attrs.layout` | `{ mode: "one-column" hoặc "two-column", leftWidthPercent: 25..50 }` |
| `cvColumn.attrs` | `id` và `key`: `main` cho một cột, hoặc đúng hai cột `left`, `right` |
| `cvHeader` | Một Danh thiếp duy nhất, chỉ chứa `fullName`, `headline` |
| `cvAvatar.attrs` | Tối đa một khối ảnh: `id`, `avatarAssetId`, `frame` |
| `frame` | `widthPercent: 40..100`, `scale: 1..3`, `positionX/Y: 0..100`; chỉ số trình bày, không lưu bytes/base64 trong document |

`layout.ts` chuyển CV phẳng cũ sang cột `main` và tách reference ảnh khỏi header khi đọc; giữ ID/nội dung/định dạng/hidden của các khối và field cũ. ID wrapper mới sinh ổn định, có kiểm tra tránh trùng. Mở CV không tự lưu server. Chuyển chế độ cột chỉ thay container, giữ ID các khối. `schemaVersion` vẫn là 1; validator đọc được cấu trúc phẳng cũ và cấu trúc cột hiện hành. Hai JSON example trong `contracts/examples/` dùng cấu trúc cột mới.

**Ảnh hưởng BE:** không thêm endpoint, không đổi request envelope/CAS/version. BE cần cho phép hai node `cvColumn`, `cvAvatar`, `layout` và `frame` trong validator, kiểm tra đúng số cột/khóa cột, một Danh thiếp và tối đa một ảnh, cùng quy tắc section duy nhất hiện có. Kiểm tra ownership của asset bằng cách duyệt cây document, vì reference ảnh không còn nằm trực tiếp trên header. BFF mock đã cập nhật bước duyệt này. BE vẫn lưu/đọc cả document theo `_id`; không cần API cho resize, chuyển cột hoặc crop. Backend MongoDB/storage thật vẫn đang chờ triển khai.

### Thứ tự đọc phần thay đổi và kiểm tra tay

1. `src/lib/cv-document/layout.ts`, `model.ts`: kiểu bố cục/khung ảnh, nâng cấp CV cũ và validation.
2. `src/features/cv/editor/extensions.tsx`, `drag-and-drop.ts`: node cột/ảnh, transaction và pointer drag dùng chung.
3. `src/features/cv/components/editor/cv-layout-panel.tsx`, `cv-avatar-dialog.tsx`: hai phần UI mới; page chỉ ghép panel và hộp thoại.
4. `src/lib/cv-document/renderer.ts`: HTML/CSS dùng chung cho preview/PDF; `session.ts` chỉ bổ sung frame vào luồng upload có sẵn.
5. `contracts/cv-editor.json`, hai example và phần ownership trong `src/server/bff/candidate/cv-editor.ts`.

Chạy `npm.cmd run dev`, đăng nhập ứng viên, mở CV từ `/candidate/cv`. Thử Một cột → Hai cột → kéo đường chia; chuyển Học vấn giữa các cột; kéo `::` của một section rồi một item; thử Undo/Redo. Bấm ảnh trên giấy, chọn file và căn khung; hủy một lần rồi mở lại để xác nhận chưa áp dụng. Cuối cùng Lưu → reload → Xem trước → Tải PDF. Các control và nhãn Danh thiếp chỉ thuộc editor, không in lên CV.

Ảnh review local: [bố cục hai cột](../tmp/cv-editor-review/layout.png), [hộp thoại ảnh](../tmp/cv-editor-review/avatar-dialog.png), [PDF hai cột](../tmp/cv-editor-review/two-column.pdf). Artifact trong `tmp/` không commit.

**Kiểm tra cập nhật:** 110 file / **882 unit test** và **11 E2E Chromium** pass. Bài E2E bố cục bổ sung kéo đường chia bằng chuột thật và kéo thẻ giữa hai cột trong sơ đồ, đã chạy lại pass. Có kiểm tra pointer handle ở cấp section/item và giữa hai cột; giữ tỷ lệ/khung ảnh qua lưu-reload; preview không gọi API CV; xuất PDF thật. Typecheck, lint, build production mock và contract lint pass; contract còn 4 warning có sẵn. Đây là nghiệm thu frontend với BFF mock, chưa thay thế kiểm tra backend thật.

Phần này thay thế các quyết định cũ về header giữ ảnh, document phẳng và chưa hỗ trợ chỉnh cột. Các phần dưới giữ lịch sử triển khai.

## Lịch sử 06/12/2026 — Thông tin cơ bản và khoảng chèn

- **Thông tin cơ bản là mục lớn `basics`**: có trong danh sách mục đã sử dụng ở sidebar; xóa thì trở lại danh sách có thể thêm. Có thể thêm tại khoảng chèn, di chuyển và undo như các mục khác. Mục có một item cố định gồm `dateOfBirth`, `gender`, `phone`, `email`, `website`, `address`, kèm checkbox ẩn/hiện field. Header chỉ giữ tên, vị trí ứng tuyển và ảnh.
- Đổi ngôn ngữ đổi tiêu đề các mục lớn **và nhãn sáu field trong Thông tin cơ bản**. Không dịch hoặc thay giá trị, định dạng, placeholder hay trạng thái ẩn/hiện. Preview/PDF dùng cùng dictionary nhãn Việt/Anh/Nhật/Trung.
- Mỗi loại mục lớn chỉ xuất hiện một lần, trừ `custom` (Thông tin thêm). Quy tắc được kiểm tra ở sidebar, lệnh chèn và validator document, không chỉ ẩn nút. Mục basics chỉ có một item; các thành phần liên hệ được quản lý bằng checkbox.
- Vùng thả chiếm chỗ thật trong luồng bố cục, đẩy mục phía sau xuống. Không dùng indicator absolute phủ lên chữ. Tính vị trí có bù chiều cao vùng thả theo zoom để tránh nhảy qua lại. Tắt Dropcursor mặc định của StarterKit để bỏ đường ngang đen ngoài giấy.

**Dữ liệu và BE:** tái sử dụng `cvSection`/`cvItem`/`cvField`, thêm kind `basics` vào validator và cho phép `hidden` trên sáu field liên hệ trong mục này. Endpoint, CAS/version, MongoDB metadata và kiểu node không thay đổi. Contract và examples đã cập nhật. Với CV cũ có field liên hệ trong header, `upgradeLegacyCvContent` chuyển chúng sang basics khi đọc: giữ ID field, text, marks và hidden; ID nhóm mới sinh xác định và kiểm tra tránh trùng. Chỉ Lưu mới ghi cấu trúc mới với `expectedVersion` hiện tại. Không tự ghi server khi mở CV.

Các ghi nhận bên dưới mô tả lịch sử triển khai; phần cập nhật mới nhất này thay thế quyết định trước đây về việc để thông tin cơ bản phẳng trong header và không dịch nhãn liên hệ.

Nghiệm thu cập nhật: **879 unit test / 110 file**, **9 E2E Chromium** pass; typecheck, lint và production build mock vào `.next-e2e` pass. E2E kiểm tra cả zoom khi đang chọn vị trí thả, vùng thả không đè mục tiếp theo ở cấp section/item, menu checkbox, unique section, locale và tải lại dữ liệu theo cấu trúc cũ. Contract lint pass với 4 warning có sẵn; `git diff --check` pass. Có [ảnh khoảng chèn](../tmp/cv-editor-review/drop-gap.png) để review local.

## Lịch sử cải tiến tương tác ngày 06/12/2026

- Thanh điều hướng dùng tím chủ đề; Thiết kế & Font / Thêm mục và toolbar văn bản cùng một hàng, toolbar cuộn ngang riêng khi thiếu chiều rộng.
- Kéo mục từ panel vào khoảng giữa các mục trên giấy; ô tím đánh dấu vị trí chèn. Dấu `::` trên mục lớn/mục nhỏ dùng cùng luồng kéo thả. Mục nhỏ chỉ đổi vị trí trong mục lớn chứa nó. Lên/Xuống vẫn có để thao tác bằng bàn phím.
- Có thể click một mục trong panel rồi chọn nút **Chèn … tại đây** giữa các mục trên giấy. Cách này dùng được trên mobile; nhấn Escape để hủy chọn vị trí.
- Mục mới có placeholder theo ngữ cảnh: Tên trường học / Ngành học / Mô tả học tập, hoặc Tên công ty / Vị trí công việc / Mô tả kinh nghiệm. Placeholder hiển thị cả khi chưa focus, không lưu thành chữ thật và không xuất ra preview/PDF.
- Viền chọn bám theo selection Tiptap, gồm mục lớn, mục nhỏ và field đang sửa; không dựa vào `focus-within` của các div contenteditable.
- Thông tin cơ bản thành một nhóm trực quan trong header, có menu checkbox Ngày sinh / Giới tính / Số điện thoại / Email / Website / Địa chỉ. Bỏ chọn chỉ ẩn; bật lại vẫn giữ nội dung, có undo/redo.

**Ảnh hưởng BE nhỏ và tương thích CV cũ:** không đổi endpoint hoặc thêm node/group vào JSON. Header vẫn là `cvHeader` chứa các `cvField` phẳng. Bổ sung key `dateOfBirth`, `gender` và thuộc tính `attrs.hidden?: boolean` trên các field liên hệ; thiếu `hidden` nghĩa là hiển thị. BE cần cho phép hai key này và boolean đó trong validator; CRUD/version không đổi. Renderer preview/PDF bỏ qua field có `hidden: true`. `schemaVersion` vẫn là 1 vì dữ liệu cũ tiếp tục hợp lệ.

Luồng kéo thả nằm gọn trong `src/features/cv/editor/drag-and-drop.ts`: tính các khoảng chèn hợp lệ → hiển thị Decoration UI → một transaction insert/move. Viền chọn và placeholder ở `extensions.tsx`; không lưu tọa độ kéo, vị trí ô thả hoặc trạng thái chọn vào document.

Kiểm thử cập nhật: 110 file / **877 unit test pass**; **8 E2E Chromium pass**. E2E mới kiểm tra ô thả, chèn và move ở hai cấp, undo, placeholder trước focus, viền selection, checkbox ẩn/hiện giữ nội dung qua lưu/reload, preview bỏ field ẩn, không gọi API khi sửa local, kéo bằng chuột thật và chọn vị trí bằng click/Escape. Các kết quả ngày 05/12 ở phần 8 bên dưới là mốc nghiệm thu trước đợt cập nhật này.

Ảnh review local: [desktop](../tmp/cv-editor-review/desktop.png), [mobile](../tmp/cv-editor-review/mobile.png), [panel thêm mục và placeholder](../tmp/cv-editor-review/interactions.png). Các ảnh trong `tmp/` không được commit.

Typecheck, lint và production build mock vào `.next-e2e` pass; contract lint pass với 4 warning có sẵn ở phần license/report, không có lỗi contract mới. `git diff --check` pass.

## 1. Cách mở và xem thử

1. Chạy `npm.cmd run dev` theo cấu hình local hiện có.
2. Đăng nhập bằng tài khoản ứng viên, vào `/candidate/cv`.
3. Phần **CV tạo từ mẫu** là danh sách document mới. Phần CV tải lên hiện có vẫn là nguồn riêng.
4. Chọn **Dùng mẫu** trong một trong 6 mẫu. CV được tạo với nội dung minh họa, sau đó mở `/candidate/cv/editor/{id}`.
5. Bấm vào chữ trên giấy để sửa; chọn chữ rồi dùng toolbar định dạng. Các nút trên từng mục xuất hiện khi hover/focus, luôn có trên mobile.
6. Nhấn **Lưu**, quay về danh sách hoặc reload để kiểm tra. Nhấn **Tải PDF** để xuất bản đã lưu; nếu dirty sẽ yêu cầu Lưu và tải PDF.

`CV_EDITOR_DATA_MODE=mock` là mặc định riêng của editor, đã khai báo trong `.env.example`. Không cần đổi `PROFILE_DATA_MODE` đang dùng cho upload CV thật. Không thay `.env.local` của người dùng.

**Giới hạn lưu mock:** document và ảnh ở bộ nhớ server, có owner và version. Reload trang hoặc mở tab khác vẫn đọc được trong cùng tiến trình dev; restart server sẽ reset. Đây chưa phải lưu bền vững MongoDB. Chuyển `CV_EDITOR_DATA_MODE=real` hiện trả 503 rõ ràng vì backend mới chưa được triển khai; không tự rơi về mock hoặc báo thành công giả.

## 2. Các quyết định theo phản hồi đã chốt

- Chọn mẫu khi tạo CV. Editor không có nút đổi mẫu; API từ chối thay `templateId` ở PUT.
- **Mục lớn** là Học vấn, Kinh nghiệm… **Mục nhỏ** là một lần học tại trường hoặc làm việc tại công ty.
- Mục nhỏ Học vấn/Kinh nghiệm luôn có đủ `timeStart`, `timeEnd`, `head`, `subhead`, `desc`. Người dùng sửa chữ; không kéo/tạo/xóa riêng từng field.
- Nút **+ Thêm** ở mục lớn chèn cả mục nhỏ rỗng. Xóa/move tác động cả nhóm field.
- Đổi ngôn ngữ trong Thiết kế & Font thay tiêu đề mục lớn tự động và nhãn các field Thông tin cơ bản. Không dịch thời gian, tên trường/công ty, chuyên ngành, mô tả, placeholder hoặc giá trị thông tin cá nhân.
- Tiêu đề mục lớn tự gõ chuyển thành custom, giữ nguyên khi đổi ngôn ngữ.
- Sáu mẫu dùng chung schema và các skin trình bày cố định, không có canvas tự do.

## 3. Thứ tự đọc code để review

| Thứ tự | File | Trách nhiệm |
| --- | --- | --- |
| 1 | `contracts/cv-editor.json` | Các endpoint và DTO editor; được tham chiếu từ `contracts/openapi.yaml` |
| 2 | `src/lib/cv-document/model.ts` | Tên mục/field, cấu trúc item, validation và đổi ngôn ngữ tiêu đề |
| 3 | `src/lib/cv-document/renderer.ts` | CSS giấy CV, serializer HTML có escape và chuẩn hóa snapshot |
| 4 | `src/features/cv/editor/extensions.tsx` | Một Tiptap root, node cột/header/ảnh/section/item/field và command local |
| 5 | `src/features/cv/editor/session.ts` | Zustand theo phiên, dirty, lưu/conflict/unknown, recovery, upload và PDF |
| 6 | `src/features/cv/services/cv-documents.ts` | Các request typed qua `apiClient`; không biết mock/real |
| 7 | `src/features/cv/components/editor/cv-editor-page.tsx` | Ghép canvas, toolbar, panel, preview và trạng thái phiên |
| 8 | `cv-editor-toolbar.tsx`, `cv-design-panel.tsx`, `cv-editor.css` cùng thư mục | Các control UI và responsive |
| 9 | `src/features/cv/components/cv-template-studio.tsx` | Catalog 6 mẫu, tạo CV, danh sách, đổi tên/nhân bản/xóa |
| 10 | `src/server/bff/candidate/cv-editor.ts` | Session/role/CSRF, mock document có ownership/CAS/replay key và media ảnh |
| 11 | `src/mocks/fixtures/cv-editor.ts` | Catalog/seed xác định, chỉ dữ liệu minh họa |
| 12 | `src/server/cv-pdf/export-cv-pdf.ts` | Chromium server-side, font Inter đóng gói, PDF từ cùng renderer preview |

Route chỉ lấy ID/session rồi ghép page. `cv-editor-loader.tsx` lazy-load engine editor để tránh tải Tiptap vào mọi trang qua public barrel. Không có service riêng cho mỗi mục hoặc mỗi field. Đã bỏ editor form cũ và các component/service chỉ được editor cũ dùng.

## 4. Luồng dữ liệu chính

```text
Tạo / Mở / Lưu / Upload / PDF
UI → session hoặc list action → service → apiClient → /api/bff → adapter

Gõ / B-I-U / font / size / màu / list / căn lề / thêm-xóa-move / undo-redo
UI → Tiptap transaction → dirty + local recovery
Không gọi API lưu nội dung

Preview
Snapshot Tiptap hiện tại → renderer HTML local → modal read-only
Không cần Lưu trước, không gọi server
```

Tiptap giữ nội dung/selection/history. Zustand giữ baseline server, tên đang sửa, trạng thái IO, panel/zoom/preview và danh sách ảnh. TanStack Query giữ catalog/list/detail ban đầu, không đồng bộ ngược đè chữ đang gõ khi focus/reconnect.

Document JSON là nguồn nội dung. HTML/PDF chỉ là kết quả render; không lưu HTML, PDF hoặc undo stack vào document.

## 5. Các thao tác cần review bằng tay

### Nội dung và cấu trúc

- Sửa họ tên, chức danh, email, thời gian và mô tả ngay trên giấy.
- Chọn chữ, thử B/I/U, font, cỡ chữ và màu; chọn paragraph mô tả để thử bullet/numbered list và căn lề.
- Global font/size/line-height/khoảng cách mục/màu nằm trong Thiết kế & Font. Định dạng riêng trên chữ có ưu tiên cao hơn mặc định toàn CV.
- Thêm hai mục nhỏ học vấn, điền hai trường/chuyên ngành khác nhau, move/xóa một mục nhỏ và undo để kiểm tra không lẫn dữ liệu.
- Thử nút Lên/Xuống và drag handle. Item chỉ move giữa các sibling cùng loại, không tách các field bên trong.
- Thử thêm mục lớn từ panel Thêm mục, xóa cả mục và Hoàn tác.

### Lưu và nhiều tab

- Mở cùng URL ở hai tab, cả hai cùng version. Lưu tab A rồi lưu tab B: tab B phải báo conflict, giữ nguyên chữ local.
- Chọn Lưu thành CV mới để giữ bản tab B; hoặc chủ động Nạp bản đã lưu.
- Khi PUT đang chạy vẫn có thể gõ. Response chỉ cập nhật baseline/version, không `setContent` lên editor hiện tại.
- Mất mạng khi lưu đi vào trạng thái chưa xác định và cho kiểm tra lại bằng GET. Không tự retry PUT có thể đã được server thực hiện.
- Dirty dựa trên nội dung so với baseline, có chuẩn hóa attrs mặc định và thứ tự key; chọn chữ/zoom không phải thay đổi nội dung.
- Có backup sessionStorage riêng theo user/document. Đây là phục hồi trong tab, không phải autosave server hoặc offline-first.

### Ảnh và PDF

- Ảnh chỉ nhận JPEG/PNG/WebP tối đa 2 MB. BFF decode với giới hạn pixel, xoay/resize và chuẩn hóa WebP bằng sharp.
- Upload trả asset riêng; gắn/bỏ ảnh trong document là transaction local và có undo. Nhấn Lưu mới ghi reference bền trong mock document.
- Bản nhân bản dùng chung asset immutable theo owner; URL media được resolve theo document đang mở.
- PDF dùng Chromium, text có font và Unicode mapping; không chụp toàn trang thành ảnh như luồng cũ.
- Export chỉ gửi ID + expectedVersion, không nhận HTML hoặc URL bất kỳ từ browser.
- Browser xuất PDF chặn mạng, mỗi request có context riêng; ảnh từ owned bytes, font Inter đọc từ asset của repo. Có giới hạn tác vụ đồng thời.
- Preview là flow read-only, không cam kết vạch ngắt trang giống PDF từng pixel. PDF dùng A4 và tránh cắt item vừa trang, cho chia item quá dài.

## 6. API bàn giao BE

Path dưới đây tương đối với `/api/bff`, backend dự kiến nhận cùng suffix dưới `/api/v1`.

| Method | Path | Phạm vi |
| --- | --- | --- |
| GET | `/cv-templates` | Catalog sáu mẫu |
| GET/POST | `/cv-documents` | List summary / tạo từ template hoặc snapshot local |
| GET/PUT/DELETE | `/cv-documents/{id}` | Mở / lưu nguyên document / xóa có expectedVersion |
| POST | `/cv-documents/{id}/duplicate` | Nhân bản bản đã lưu, có key chống tạo trùng |
| POST | `/cv-documents/{id}/assets/avatar` | Upload asset, không tự tăng document version |
| POST | `/cv-documents/{id}/export-pdf` | BFF xuất PDF, không yêu cầu BE viết renderer Java |

Mock media GET dưới document là chi tiết của mock để hiển thị owned bytes, không phải yêu cầu BE tạo thêm một API thay cho storage thật.

Ví dụ JSON hợp lệ ở `contracts/examples/cv-editor-document.json` và `cv-editor-save.json`. Không sửa tay `src/lib/api/generated/schema.d.ts`; dùng `npm.cmd run gen:api`.

Đội BE cần làm entity MongoDB, ownership, CRUD nguyên document, CAS theo ID/owner/version, unique creationKey, lưu ảnh và validate schema giống contract. Sau đó đội FE nối nhánh real trong adapter và nghiệm thu riêng. Hiện nhánh real cố ý đóng, chưa phải proxy đã nối BE.

## 7. Những phần giữ ranh giới rõ ràng

- CV editor có Mongo ID riêng, không phải resumeId của application-service.
- Chưa tự đưa CV editor vào picker ứng tuyển hoặc đặt nó làm default CV file. Người dùng có thể tải PDF rồi upload qua luồng CV hiện có.
- Chưa triển khai lưu MongoDB, GC ảnh storage thật, lịch sử phiên bản server, cộng tác realtime, dịch nội dung, AI tạo nội dung hoặc đổi mẫu trong editor.
- Mock giữ ảnh chưa dùng để hỗ trợ undo trong phiên; reset cùng tiến trình server. Cleanup storage thật là phần BE cần triển khai theo plan.
- Font Arial/Georgia và fallback glyph Nhật/Trung phụ thuộc font có trong host Chromium. Production phải đóng gói/kiểm tra các font đó cùng môi trường đích; Inter đã dùng font asset của repo.

## 8. Kiểm tra và cách chạy lại

```powershell
npm.cmd run contract:lint
npm.cmd run gen:api
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test -- --maxWorkers=2
npm.cmd run test:e2e -- --config playwright.cv-editor.config.ts
npm.cmd run build
```

Config E2E dùng auth upstream kiểm thử riêng cổng 3388 và server Next cổng 3100, không sửa `.env.local` hoặc bỏ guard production. Không chạy test này khi hai cổng đang được dùng bởi một tác vụ kiểm thử khác.

Máy chạy BFF cần có Chromium của Playwright. Nếu máy mới chưa có binary, chạy `npm.cmd exec -- playwright install chromium`. Khi đóng gói Linux production cần cài thêm các system dependency của Chromium và font phù hợp; đây là bước hạ tầng riêng, không chỉ copy thư mục build.

### Kết quả đã chạy ngày 05/12/2026

| Kiểm tra | Kết quả |
| --- | --- |
| `typecheck` | Pass |
| `lint` | Pass |
| Toàn bộ unit test | 110 file / 876 test pass |
| E2E CV Editor, quản lý CV và catalog | 7 test Chromium pass |
| Production build | Pass với các data mode mock, dùng `.next-e2e` để tách khỏi server local đang chạy |
| `contract:lint` | Pass, còn 4 warning đã có ở contract khác (license/report response) |
| `git diff --check` | Pass |

E2E đã kiểm tra thao tác local không gọi API CV; format/paste; item nguyên nhóm; locale không dịch nội dung; undo/redo; lưu/reload; upload ảnh thật; PDF thật và nhiều trang; unknown-save vẫn giữ chữ gõ thêm; hai tab conflict và lưu thành bản mới; guest guard; composition tiếng Việt; khôi phục draft; viewport 375/768/1280/1920px. Đây là nghiệm thu mock trên Chromium, chưa phải nghiệm thu API backend thật hoặc mọi trình duyệt/bộ gõ của từng hệ điều hành.

Ảnh và PDF dưới đây là dữ liệu kiểm thử, được giữ trong `tmp/` để review tại máy; không đưa artifact vào Git:

- [Editor desktop](../tmp/cv-editor-review/desktop.png)
- [Editor mobile 375px](../tmp/cv-editor-review/mobile.png)
- [PDF xuất từ editor](../tmp/cv-editor-review/sample.pdf)
- [PDF có nội dung dài nhiều trang](../tmp/cv-editor-review/multi-page.pdf)

## 9. Thư viện và trạng thái bàn giao

- Tiptap `3.35.1`: một editor, node cố định và một undo/redo history. Các package `@tiptap/*` được khóa cùng phiên bản.
- Zustand, TanStack Query, Zod, Base UI và Lucide: dùng các thư viện sẵn có của dự án, không thêm framework quản lý form/editor khác.
- Playwright runtime `1.64.1`: xuất PDF tại Node BFF; giữ cùng release đang dùng cho kiểm thử trình duyệt.
- sharp `0.35.6`: đọc/giới hạn kích thước pixel, chuẩn hóa ảnh upload; không tin MIME do browser gửi lên.

Frontend M1–M5 đã triển khai để người dùng review độc lập. M0 đã có contract và các thử nghiệm kỹ thuật local; vẫn cần BE chốt contract và kiểm tra hạ tầng production. M6 là bước tiếp theo: BE làm MongoDB/storage theo contract, sau đó nối adapter real và nghiệm thu lưu bền vững. Không cần viết lại UI hoặc engine soạn thảo khi BE sẵn sàng.
