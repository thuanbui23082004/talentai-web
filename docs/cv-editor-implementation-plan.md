# Kế hoạch triển khai CV Editor — TalentAI

> Điều hướng cập nhật 06/12/2026: Quản lý CV có hai mục con **CV của tôi** (`/candidate/cv`) và **Mẫu CV** (`/candidate/cv/templates`). Trang CV của tôi có **CV đã tạo từ mẫu** và nút **Tạo CV từ mẫu**; thư viện sáu mẫu chuyển sang trang riêng. Danh sách CV đã tạo và mẫu đều có hai thẻ mỗi hàng trên desktop, một thẻ trên mobile. Không đổi API/BE; xem hướng review ở đầu [cv-editor-review.md](cv-editor-review.md).

> Mẫu 05 cập nhật 06/12/2026 theo ảnh mới: `modern-5` **Ấm áp & nổi bật**, Danh thiếp xám ở `top`, nội dung kem ở `left` 66%, sidebar than/ảnh tròn ở `right` 34%, điểm nhấn cam và thanh kỹ năng. Mức kỹ năng nhập trực tiếp bằng phần trăm trong field `desc` hiện có. Không đổi contract/API/BE; preset chỉ áp dụng khi tạo mới. Chi tiết ở đầu [cv-editor-review.md](cv-editor-review.md). Nội dung này thay thế thiết kế trắng một cột trước đó của mẫu 05.

> Chỉnh ảnh 06/12/2026: người dùng chọn `react-easy-crop` cho một vùng chọn/kéo file và crop trực tiếp trong “Ảnh hiển thị trên CV”. Giữ hai slider độ rộng/zoom, bỏ thanh vị trí ngang/dọc và upload riêng trong sidebar. Offset pixel chỉ dùng trong modal; Hoàn tất đổi sang frame phần trăm hiện có. Không đổi API/schema/BE. Luồng và kết quả kiểm thử ở đầu [cv-editor-review.md](cv-editor-review.md).

> Năm mẫu mới theo ảnh tham chiếu 06/12/2026: thay style `modern-1`…`modern-5`, giữ mẫu thứ sáu. Mẫu 03/04 có vùng `cvColumn(key=top)` trước hai cột nội dung; mở rộng tỷ lệ cột trái thành 25–75%. Không thêm endpoint/node type, không đổi mẫu trong editor, không áp lại bố cục mặc định lên CV đã lưu. Xem bảng đối chiếu và bàn giao BE ở đầu [cv-editor-review.md](cv-editor-review.md).

> Bổ sung theo yêu cầu 06/12/2026: đã triển khai tab **Bố cục CV**, sơ đồ khối một/hai cột và chỉnh tỷ lệ cột trái 25–50% bằng slider hoặc kéo đường chia. Khối tên/chức danh là **Danh thiếp**; ảnh đại diện là khối riêng có hộp thoại sửa trực tiếp trên giấy. Canonical JSON dùng `doc → cvColumn → cvHeader | cvAvatar | cvSection`, thêm `layout` và `frame`; đọc được CV phẳng cũ. Không thêm endpoint, mọi thao tác bố cục vẫn local và dùng cùng undo/redo. Chi tiết dữ liệu, tác động BE và cách review ở đầu [cv-editor-review.md](cv-editor-review.md). Nội dung này thay thế các giới hạn một luồng dọc/chưa chỉnh cột của bản plan ban đầu.

> Phản hồi mới nhất 06/12/2026: Thông tin cơ bản thành `cvSection(kind=basics)` độc lập; một item chứa sáu field liên hệ. Ngôn ngữ đổi cả nhãn các field này, giữ nguyên giá trị. Mỗi kind chỉ có một section trừ custom. Vùng thả tạo khoảng trống thật và tắt Dropcursor mặc định. Đây là quyết định hiện hành thay cho các mô tả header phẳng/không dịch nhãn ở mốc cũ. Contract/examples và [review triển khai](cv-editor-review.md) đã cập nhật.

> Cập nhật tương tác 06/12/2026: thêm kéo thả vào các khoảng chèn, placeholder theo mục, viền selection, nav tím/toolbar một hàng và nhóm thông tin cơ bản có ẩn/hiện. Xem [review cập nhật](cv-editor-review.md). Header vẫn dùng các field phẳng; contract thêm `hidden` tùy chọn và hai key Ngày sinh/Giới tính, không đổi endpoint/version.

> Ngày lập/cập nhật: 05/12/2026. Trạng thái: **frontend và BFF mock đã triển khai; chờ backend lưu MongoDB**. Xem [review triển khai](cv-editor-review.md) để chạy thử, đọc code và xem kết quả kiểm thử. Các checkbox chưa chọn ở M0/M6 và checklist BE là phần cần chốt/triển khai với BE, không phải xác nhận backend đã có.
>
> Phạm vi do người dùng yêu cầu trong task này, tham khảo trải nghiệm trong các ảnh TopCV được cung cấp. Không gán các đề xuất dưới đây thành yêu cầu SRS đã được xác nhận. Tài liệu này không thay thế `contracts/openapi.yaml`; contract hiện hành đã tham chiếu `contracts/cv-editor.json`, có examples và generated types tương ứng.

**Điểm đọc nhanh:** [phương án chính](#1-phương-án-đề-xuất-để-làm-đủ-chức-năng-mà-vẫn-đơn-giản) · [dữ liệu](#5-mô-hình-dữ-liệu-chung-febe) · [luồng FE](#7-các-luồng-fe-chi-tiết) · [contract gửi BE](#8-contract-đề-xuất-gửi-be) · [PDF](#10-pdf-và-phân-trang-làm-rõ-phần-dễ-bị-đánh-giá-thiếu) · [thứ tự triển khai](#14-thứ-tự-triển-khai-fe-trước-be-làm-song-song) · [checklist BE](#16-checklist-bàn-giao-gọn-cho-be).

## 1. Phương án đề xuất để làm đủ chức năng mà vẫn đơn giản

1. Giữ feature trong `src/features/cv`, nâng cấp editor cũ thay vì tạo một ứng dụng CV riêng.
2. **Một CV mẫu = một document trong MongoDB của profile-service.** Nội dung, thứ tự mục, định dạng, mẫu và ngôn ngữ nằm cùng document. Ảnh là file trong storage, document chỉ giữ tham chiếu.
3. **Một Tiptap instance cho toàn bộ CV đang mở.** Có vài node cố định cho header, mục, item và trường văn bản. Toàn bộ nội dung dùng một lịch sử undo/redo.
4. **Zustand quản lý phiên làm việc và UI**, không tạo thêm một bộ lịch sử cạnh tranh với Tiptap. TanStack Query quản lý dữ liệu từ API; không dùng query cache làm nơi soạn thảo.
5. Gõ, định dạng, thêm/xóa/sắp xếp mục lớn và mục nhỏ, thiết kế, đổi ngôn ngữ tiêu đề mục lớn và xem trước đều thao tác tại FE. **Chỉ nhấn Lưu mới ghi toàn bộ document**; chưa làm autosave lên server. Mẫu được chọn lúc tạo CV, không đổi trong editor.
6. Một API `PUT /cv-documents/{id}` dùng chung cho lưu nội dung, đổi tên và ngôn ngữ tiêu đề mục lớn. Không tạo API riêng cho từng thao tác chỉnh sửa; templateId cố định trong suốt vòng đời CV.
7. Mọi lần ghi document phải gửi `expectedVersion`; BE cập nhật nguyên tử với điều kiện `_id + ownerId + version`. Xung đột trả `409`, không tự ghi đè.
8. PDF xuất tại **Node BFF bằng Chromium/Playwright**, dùng renderer và CSS dùng chung với preview. profile-service chỉ cần quản lý dữ liệu/ảnh; không phải viết lại sáu mẫu bằng Java.
9. “CV của tôi” hiển thị cả **CV tải lên** và **CV tạo từ mẫu**, phân biệt bằng loại. Giữ nguyên API upload đang hoạt động.

**Không đưa vào đợt này:** cộng tác thời gian thực, Yjs/CRDT, lưu từng phím gõ, API riêng cho item, lịch sử phiên bản lưu trên server, dịch nội dung bằng AI, tự tạo nội dung bằng AI, nhập DOCX/PDF thành nội dung editor, canvas tự do và dịch vụ PDF riêng.

Các thao tác bắt buộc của task vẫn được làm đầy đủ. Những phần loại khỏi đợt này là các khả năng bổ sung, không cần để hoàn thành editor được mô tả.

## 2. Hiện trạng repo và phần có thể tận dụng

| Thành phần | Hiện tại | Hướng xử lý |
| --- | --- | --- |
| Route `/candidate/cv` | Có danh sách/upload CV tài khoản | Giữ, bổ sung danh sách CV editor |
| Candidate layout | Có `requireRole("candidate")` ở server | Tái sử dụng cho editor và thư viện mẫu |
| `templates/registry.ts` | Có 6 ID `modern-1`…`modern-6` | Giữ ID/tên, bổ sung cấu hình dùng schema mới |
| `components/editor/cv-template-editor.tsx` | Editor bằng form React Hook Form + preview | Thay phần soạn thảo bằng Tiptap; không duy trì hai editor chính thức |
| `components/cv-template-studio.tsx` | Chọn mẫu rồi đọc hồ sơ cá nhân để điền | Luồng mới tạo từ nội dung mẫu có chữ sẵn; không bắt buộc đọc profile |
| `services/cv-api.ts`, `POST /cv` | Lưu `CVPayload` cũ, không trả ID/version document | Ngừng dùng trong editor mới sau khi thay luồng |
| `candidate/cv-template-draft.ts` | Bản nháp trong bộ nhớ tiến trình, chưa lưu MongoDB | Thay bằng mock theo contract mới; không coi đây là lưu bền vững |
| `CVPayload` cũ | Plain text, chưa có rich text/thứ tự mục/document identity | Không kéo dài schema cũ bằng nhiều field tùy ý; tạo schema editor riêng |
| `/cvs`, `/cvs/{cvId}` | Upload/list/detail/default/delete CV file qua profile-service | Giữ contract đang dùng; không đổi response thành JSON editor |
| `html2pdf.js` | Editor cũ chụp DOM thành ảnh trong PDF | Không dùng làm hướng PDF chính cho editor mới |
| Zustand, Zod, TanStack Query, Base UI, Lucide, Vitest, Playwright Test | Đã có | Tái sử dụng |
| Tiptap | Chưa có trong `package.json` | Đề xuất cài ở bước triển khai, chưa cài trong task lập plan |

Nguồn kiểm tra trong repo: [tích hợp CV](cv-integration.md), [payload cũ](cv-template-payload.md), `src/features/cv/`, `src/server/bff/candidate/cv-template-draft.ts` và phần CV trong OpenAPI. Tài liệu cũ có đoạn mô tả phạm vi ở thời điểm trước; khi có khác biệt phải đối chiếu code và contract hiện hành.

**Không migration dữ liệu MongoDB từ mock cũ:** handler cũ chỉ giữ dữ liệu tạm, chưa có ID để mở lại. Nếu người dùng còn bản nháp cũ trong phiên đang mở, có thể chuyển một lần từ `CVPayload` sang document mới; không tuyên bố có thể phục hồi các bản nháp đã mất khi server khởi động lại.

## 3. Phạm vi giao diện và các quyết định sản phẩm

### 3.1. Các màn hình

| Màn hình | Route đề xuất | Mục đích |
| --- | --- | --- |
| CV của tôi + thư viện 6 mẫu | `/candidate/cv` | Quản lý CV, chọn mẫu, mở/đổi tên/nhân bản/xóa |
| Editor | `/candidate/cv/editor/{id}` | URL mở lại được, hỗ trợ reload và nhiều tab |
| Preview | Dialog/toàn màn hình trong editor | Xem document đang chỉnh sửa, không đổi route và không gọi API |

Chọn mẫu trong thư viện → tạo document → điều hướng tới editor có ID thật. Không dùng một ID giả trong URL rồi chờ tới lần lưu đầu mới tạo.

### 3.2. Bố cục editor

- Thanh trên: Trở về, tên CV, trạng thái lưu, Undo, Redo, Xem trước, Lưu, Tải PDF. Không có nút Đổi mẫu.
- Panel trái có ba tab: **Thiết kế & Font**, **Thêm mục**, **Bố cục CV**. Đổi ngôn ngữ nằm trong Thiết kế & Font, tác động tiêu đề mục lớn và nhãn các field Thông tin cơ bản. Bố cục CV hiển thị sơ đồ, chuyển khối giữa các cột và chỉnh tỷ lệ cột trái.
- Ở giữa: khổ giấy A4, nội dung chỉnh trực tiếp; ô đang focus có viền chỉ dành cho editor.
- Toolbar văn bản bám theo lựa chọn: B/I/U, font, cỡ chữ, màu, bullet/numbered list, trái/giữa/phải/đều.
- Mỗi mục lớn có tiêu đề và danh sách mục nhỏ. Nút **+ Thêm** ở mục lớn chèn một mục nhỏ được thiết kế sẵn vào chính mục đó; không thêm một mục lớn mới. Panel Thêm mục dùng để thêm mục lớn.
- Mục lớn và mục nhỏ có nút Xóa/Lên/Xuống, có handle kéo thả theo phạm vi cho phép. Các thành phần bên trong mục nhỏ là bộ cố định, chỉ sửa nội dung/định dạng, không tách ra thành các khối tự do.
- Xem trước ẩn toàn bộ handle, placeholder, viền chọn và toolbar. Có nút Đóng, giữ nguyên vị trí soạn thảo khi quay lại.
- Desktop hiển thị panel cạnh CV; mobile đưa panel vào drawer, toolbar gọn có cuộn ngang riêng. Không ép toàn trang rộng bằng 794px.
- Zoom chỉ là trạng thái UI, không được lưu thành font size và không ảnh hưởng kích thước PDF.

### 3.3. Sáu mẫu và nội dung có sẵn

Giữ sáu định danh/tên hiện tại: `modern-1` Chuyên nghiệp tối, `modern-2` Thanh lịch, `modern-3` Sáng tạo, `modern-4` Hiện đại, `modern-5` Tinh gọn, `modern-6` Xanh dịu.

Để giảm độ khó của undo và phân trang, **bản đầu dùng cùng cấu trúc nội dung một luồng dọc**, khác header, đường phân cách, font mặc định, màu và khoảng cách. Không làm sáu schema hoặc sáu editor. CSS hai cột cũ không thể mặc nhiên bê nguyên vào editor mới; giữ ID/tên và chuyển thiết kế sang renderer mới.

Mỗi mẫu có chữ minh họa thực sự trong document: họ tên giả, chức danh, mục tiêu, học vấn, kinh nghiệm, kỹ năng, dự án, chứng chỉ, ngoại ngữ. Placeholder chỉ là gợi ý khi trường trống, không được lưu/xuất thành chữ của CV. Không lấy thông tin thật của người khác từ ảnh tham chiếu.

Chỉ chọn mẫu khi tạo CV; sau khi tạo, `templateId` được giữ cố định. Không có picker đổi mẫu trong editor, không có command/API đổi mẫu. Muốn dùng mẫu khác thì tạo CV mới từ thư viện. Nếu bổ sung mẫu hai cột sau này, dùng vùng cố định và nghiệm thu lại phân trang; không đưa layout builder tự do vào bản đầu.

### 3.4. Đổi ngôn ngữ nghĩa là gì?

Đề xuất hỗ trợ `vi`, `en`, `ja`, `zh` theo panel tham chiếu; đây là lựa chọn của plan, chưa phải enum đã có trong API.

- **Chỉ đổi tiêu đề mục lớn**, ví dụ `HỌC VẤN` → `EDUCATION`, `KINH NGHIỆM LÀM VIỆC` → `WORK EXPERIENCE`.
- Không đổi ngôn ngữ toàn ứng dụng khi đổi ngôn ngữ CV.
- Không đổi thời gian, head, subhead, desc của mục nhỏ; không dịch cả nội dung có sẵn lẫn nội dung người dùng nhập.
- Đổi nhãn các field trong Thông tin cơ bản theo locale; không đổi giá trị người dùng nhập, placeholder, tên CV, nút hoặc toolbar. Các phần UI ứng dụng giữ tiếng Việt theo quy tắc hiện tại.
- Seed có cùng nội dung minh họa; locale chỉ chọn bản dịch tiêu đề mục lớn, kể cả khi khởi tạo. Không cần bốn bản dịch toàn bộ seed CV.
- Tiêu đề mục lớn người dùng đã tự sửa được giữ nguyên; chỉ tiêu đề mục lớn còn ở chế độ tự động mới thay.
- Font cho tiếng Nhật/Trung cần có glyph phù hợp và có cùng bộ font ở preview/PDF. Không bật hai lựa chọn này trên production nếu chưa kiểm tra font/PDF.

### 3.5. Mục lớn, mục nhỏ và các thành phần cố định

**Mục lớn (`cvSection`)** là HỌC VẤN, KINH NGHIỆM LÀM VIỆC… Mỗi mục lớn có một tiêu đề và nhiều mục nhỏ (`cvItem`). **Mục nhỏ** là một quá trình học tại một trường, hoặc một lần làm việc tại một công ty; các thành phần nhỏ đã được gộp thành một layout cố định.

```text
HỌC VẤN                                  ← tiêu đề mục lớn, được đổi ngôn ngữ
  Mục nhỏ 1:
    2020 – 2025                          ← thời gian: timeStart + timeEnd
    Trường Đại học Bách khoa              ← head
    Chuyên ngành Công nghệ phần mềm       ← subhead
    • GPA, đồ án tốt nghiệp…              ← desc, rich text/list
  Mục nhỏ 2:
    2026 – Nay
    Trường/chương trình tiếp theo
    Chuyên ngành/chương trình
    Mô tả…
```

| Thành phần mục nhỏ | Key trong JSON | Hành vi |
| --- | --- | --- |
| Thời gian | `timeStart`, `timeEnd` | Hai vùng chữ chỉnh trực tiếp, ví dụ `06/2019` và `6/2022`; dấu nối do renderer hiển thị |
| Tiêu đề chính | `head` | Tên trường ở Học vấn, tên công ty ở Kinh nghiệm |
| Tiêu đề phụ | `subhead` | Chuyên ngành/bằng cấp ở Học vấn, chức danh ở Kinh nghiệm |
| Mô tả | `desc` | Nhiều dòng, B/I/U, font/size/màu, list và căn lề |

- Học vấn và Kinh nghiệm dùng đúng bộ năm field trên, trình bày thành bốn vùng (thời gian/head/subhead/desc). Không lưu một chuỗi thời gian gộp song song với hai field thời gian.
- Renderer đặt các field vào vị trí thiết kế theo `key`: thời gian ở bên trái, head/subhead/desc ở phần nội dung bên phải như ảnh tham chiếu. Thứ tự/chỗ đặt field trong mục nhỏ không phải thứ người dùng kéo thả; chỉ thứ tự các mục nhỏ được thay đổi.
- Mỗi loại mục lớn có cấu hình item cố định: ví dụ Mục tiêu chỉ cần `desc`; Kỹ năng có thể dùng `head` + `desc`. FE/BE chốt bảng cấu hình này ở M0, không cho người dùng tạo loại field tùy ý.
- Nhấn + Thêm ở Học vấn tạo **cả một mục nhỏ Học vấn** với đủ năm field rỗng và placeholder phù hợp. Xóa/di chuyển mục nhỏ tác động cả nhóm field cùng lúc.
- Không có nút thêm/xóa/di chuyển riêng `head`, `subhead` hoặc `desc`. Để trống nội dung không có nghĩa là xóa node field khỏi cấu trúc.
- Đổi ngôn ngữ mục lớn không biến `Nay` thành `Present`, không dịch chuyên ngành/công ty và không sửa bất kỳ field nào của mục nhỏ.

## 4. Kiến trúc FE, BFF và BE

```mermaid
flowchart LR
    UI[Editor / Toolbar / Panel] --> T[Tiptap document + history]
    UI --> Z[Zustand: phiên soạn thảo / UI / trạng thái lưu]
    T --> Z
    Z -->|Chỉ thao tác mạng được phép| H[Hook → Service → API client]
    H --> B[BFF: session / CSRF / validation / mode]
    B -->|mock| M[Fixture + mock adapter có trạng thái]
    B -->|real| P[Profile-service]
    P --> DB[(MongoDB: cv_documents)]
    P --> S[Storage ảnh]
    B -->|Xuất PDF| R[Renderer dùng chung + Chromium]
```

### 4.1. Ranh giới trách nhiệm

| Lớp | Trách nhiệm | Không làm |
| --- | --- | --- |
| Tiptap | Nội dung, selection, định dạng, thứ tự node, undo/redo | HTTP, token, đọc `DATA_MODE` |
| Zustand | Document ID/version gốc, snapshot đã lưu, dirty, loading/error, panel/zoom/preview | Tạo thêm `past/present/future` cho nội dung Tiptap |
| TanStack Query | Catalog mẫu, danh sách và dữ liệu ban đầu từ server | Ghi đè document đang gõ khi window focus/refetch |
| FE service | Gửi đúng DTO generated, chuẩn hóa lỗi | Biết mock/real hoặc gọi backend trực tiếp |
| BFF | Quyền, session/CSRF, kiểm tra payload, chọn adapter/proxy, xuất PDF | MongoDB trực tiếp, lưu nội dung khi gõ |
| Profile-service | Ownership, CRUD nguyên document, version, template seed, ảnh | Xử lý từng phím gõ, thao tác toolbar, merge nội dung hai tab |
| MongoDB | Một bản ghi cho một CV editor | Một collection cho mỗi mục/item |

profile-service là đề xuất phù hợp với hiện trạng quản lý CV/hồ sơ của repo. Cần BE xác nhận service này có kết nối MongoDB; không giả định đã triển khai entity/collection này.

### 4.2. Bảng thao tác và số request

Đường dẫn dưới đây là path trong contract BFF; từ trình duyệt luôn có tiền tố `/api/bff`.

| Thao tác | Xử lý tại FE | Gọi server |
| --- | --- | --- |
| Vào thư viện | Render danh sách | GET catalog mẫu, GET danh sách CV |
| Chọn mẫu tạo mới | Khóa nút để tránh click trùng | POST tạo CV, nhận document có chữ sẵn |
| Mở CV | Hydrate Tiptap một lần | GET document |
| Gõ, IME tiếng Việt, B/I/U, font/size/màu | Tiptap transaction | **0** |
| Bullet/numbered list, căn lề | Tiptap transaction | **0** |
| Thêm/xóa/sắp xếp mục hoặc item | Tiptap transaction | **0** |
| Panel thiết kế, zoom, đóng/mở panel | State/transaction local | **0** |
| Undo/redo | Tiptap history | **0** |
| Xem trước/đóng xem trước | Snapshot/renderer local | **0** |
| Đổi ngôn ngữ trong Thiết kế & Font | Chỉ thay locale/tiêu đề mục lớn bằng transaction local | **0**; ghi cùng lần Lưu tiếp theo |
| Đổi tên trong editor | Stage tên local | **0**; ghi cùng lần Lưu tiếp theo |
| Nhấn Lưu | Chụp snapshot | PUT nguyên document |
| Đổi tên từ danh sách | Đọc document rồi lưu tên mới | GET nếu chưa có snapshot đầy đủ, sau đó PUT nguyên document |
| Nhân bản từ danh sách | Chọn tên cho bản mới | POST duplicate |
| Xóa | Confirm rồi bỏ khỏi danh sách khi thành công | DELETE có version |
| Chọn ảnh | Kiểm tra, xem trước file local | POST upload ảnh khi xác nhận chọn; Lưu mới gắn vào document bền vững |
| Xóa ảnh trên CV | Thay reference thành `null`, undo được | **0**; ghi cùng lần Lưu tiếp theo |
| Xuất PDF khi sạch | Tải blob | POST export-pdf |
| Xuất PDF khi có thay đổi | Hiện hành động “Lưu và tải PDF” | PUT thành công rồi POST export-pdf |

Danh sách “server chỉ được gọi khi…” là **danh sách cho phép**, không bắt buộc tạo request riêng mỗi lần đổi ngôn ngữ tiêu đề mục lớn. Gộp vào Lưu đáp ứng nguyên tắc và tránh tăng version khi người dùng chỉ thử thiết kế. Việc xem danh sách CV là thao tác đọc quản lý CV cần thiết. Không có thao tác đổi mẫu sau khi tạo.

Auth/session vẫn theo cơ chế chung của ứng dụng ở ranh giới mở trang/thực hiện request; editor không tự thêm polling session. Không gửi analytics chứa nội dung CV, không gọi endpoint đo lường theo từng phím gõ. File tĩnh/font/ảnh hiển thị không phải API lưu nội dung.

## 5. Mô hình dữ liệu chung FE–BE

### 5.1. Hai loại version cần phân biệt

| Field | Ý nghĩa |
| --- | --- |
| `version` | Số lần ghi document trên server, bắt đầu 1, tăng 1 sau mỗi PUT thành công |
| `schemaVersion` | Phiên bản cấu trúc JSON, bản đầu là 1; không tăng sau mỗi lần lưu |

Không tái sử dụng `UploadedCv.version` làm khóa lạc quan cho CV editor; đó là model khác đang dùng cho CV file. Không thêm lịch sử version MongoDB vào phạm vi này.

### 5.2. Document trong MongoDB

Collection đề xuất `cv_documents`:

```text
_id              ObjectId — ID của document
ownerId          ID tài khoản từ token/session đã xác minh
creationKey      clientRequestId của lần tạo, để chống tạo trùng
creationHash     hash request tạo dùng để phát hiện dùng lại key với payload khác
version          integer >= 1
schemaVersion    1
title            tên CV trong danh sách, 1–150 ký tự
content          toàn bộ JSON Tiptap đã validate
createdAt        timestamp server
updatedAt        timestamp server
```

API chuyển `_id` thành `id` dạng chuỗi ObjectId 24 ký tự hex. `ownerId`, `creationHash` và khóa storage nội bộ không trả ra UI. ID node bên trong CV dùng UUID do FE tạo; không phải ID tài khoản hoặc ID MongoDB.

Index cần có:

```javascript
db.cv_documents.createIndex({ ownerId: 1, updatedAt: -1, _id: -1 });
db.cv_documents.createIndex({ ownerId: 1, creationKey: 1 }, { unique: true });
```

Không cần index riêng cho từng node, từng kỹ năng hoặc `version`. Tra cứu/sửa/xóa document luôn lọc quyền theo `ownerId` cùng `_id`.

### 5.3. Cấu trúc content dùng chung

```text
doc                         attrs: templateId, locale, design
├─ cvHeader                 attrs: id, avatarAssetId | null
│  └─ cvField+               attrs: id, key
└─ cvSection*                attrs: id, kind
   ├─ cvField                key = heading, labelKey, labelMode
   └─ cvItem*                attrs: id
      └─ cvField+            key = timeStart / timeEnd / head / subhead / desc
         └─ paragraph / bulletList / orderedList
            └─ text + marks
```

Chỉ cần custom root `doc` và bốn loại node `cvHeader`, `cvSection`, `cvItem`, `cvField`. Các node văn bản/list và marks dùng extension chuẩn. Tiptap hỗ trợ custom node và NodeView để đưa UI điều khiển vào vùng editor; đây là khả năng được dùng cho thiết kế này, không phải phải mua một dịch vụ editor. [Node API](https://tiptap.dev/docs/editor/extensions/custom-extensions/create-new/node), [React NodeViews](https://tiptap.dev/docs/editor/extensions/custom-extensions/node-views/react).

Quy ước:

- `doc.attrs.templateId`: một trong 6 ID đã chốt, cố định từ lúc tạo; PUT phải giữ nguyên. Không nhận tên component hoặc HTML template từ client.
- `doc.attrs.locale`: `vi | en | ja | zh`, chỉ là ngôn ngữ của tiêu đề mục lớn; không dùng để dịch nội dung mục nhỏ.
- `doc.attrs.design`: `fontFamily`, `fontSizePx`, `lineHeight`, `accentColor`, `sectionSpacingPx`. Khổ A4 và lề in cố định bản đầu.
- Header bắt buộc tồn tại về cấu trúc; người dùng có thể để trống trường. Không bắt nhập dữ liệu nghiệp vụ không có trong yêu cầu chỉ để lưu nháp.
- `cvSection.kind`: `summary | experience | education | skills | projects | certificates | languages | activities | awards | custom`.
- `heading` có `labelMode: auto | custom`. Gõ sửa tiêu đề chuyển sang `custom` trong cùng nhóm history. Đổi ngôn ngữ chỉ thay heading `auto`.
- `cvItem` là trọn bộ thành phần của một lần học/làm việc/dự án… theo mục 3.5; không phải từng dòng head hoặc desc độc lập. Thứ tự array trong JSON chính là thứ tự hiển thị. Không thêm `order` trùng với array index.
- Trường một dòng như tên/email/chức danh dùng cùng `cvField` nhưng giới hạn một paragraph, không cho list. Mô tả/mục tiêu được phép nhiều paragraph/list.
- Thời gian trong item là hai field văn bản `timeStart`, `timeEnd`, ví dụ “08/2022” và “Hiện tại”; renderer đặt dấu nối giữa chúng. Không tự phân tích thành date hoặc dịch nội dung này khi đổi ngôn ngữ.
- Khi xóa mục, nội dung mục bị xóa khỏi document; undo khôi phục. Tab Thêm mục tạo mục mới từ gợi ý trống, không âm thầm giữ một kho nội dung đã xóa trong DB.
- Không có HTML/CSS tùy ý, JavaScript, iframe, ảnh nhúng trong rich text hoặc base64 ảnh trong document.
- Allowlist inline có `text` và `hardBreak` nếu hỗ trợ Shift+Enter; không cho Enter sinh node cấu trúc tùy ý ngoài command editor.

Tiptap khuyến nghị lưu JSON cho nội dung soạn thảo; plan dùng JSON làm dữ liệu nguồn, HTML chỉ là kết quả render để xem/in. [Persistence](https://tiptap.dev/docs/editor/core-concepts/persistence).

### 5.4. Ví dụ response document hoàn chỉnh, đã rút gọn số mục

```json
{
  "id": "507f1f77bcf86cd799439011",
  "version": 7,
  "schemaVersion": 1,
  "title": "CV Frontend - Nguyễn Minh An",
  "content": {
    "type": "doc",
    "attrs": {
      "templateId": "modern-5",
      "locale": "vi",
      "design": {
        "fontFamily": "Inter",
        "fontSizePx": 13,
        "lineHeight": 1.5,
        "accentColor": "#6525C5",
        "sectionSpacingPx": 16
      }
    },
    "content": [
      {
        "type": "cvHeader",
        "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee1", "avatarAssetId": null },
        "content": [
          {
            "type": "cvField",
            "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee2", "key": "fullName" },
            "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Nguyễn Minh An" }] }]
          },
          {
            "type": "cvField",
            "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee3", "key": "headline" },
            "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Frontend Developer" }] }]
          }
        ]
      },
      {
        "type": "cvSection",
        "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee4", "kind": "experience" },
        "content": [
          {
            "type": "cvField",
            "attrs": {
              "id": "c1d07016-0927-4ddb-9960-cf5a13aafee5",
              "key": "heading", "labelKey": "experience", "labelMode": "auto"
            },
            "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "KINH NGHIỆM LÀM VIỆC" }] }]
          },
          {
            "type": "cvItem",
            "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee6" },
            "content": [
              {
                "type": "cvField",
                "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee7", "key": "head" },
                "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Công ty Minh Họa" }] }]
              },
              {
                "type": "cvField",
                "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee9", "key": "timeStart" },
                "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "06/2019" }] }]
              },
              {
                "type": "cvField",
                "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafeea", "key": "timeEnd" },
                "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "6/2022" }] }]
              },
              {
                "type": "cvField",
                "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafeeb", "key": "subhead" },
                "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Junior Frontend Developer" }] }]
              },
              {
                "type": "cvField",
                "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee8", "key": "desc" },
                "content": [{
                  "type": "bulletList",
                  "content": [{
                    "type": "listItem",
                    "content": [{
                      "type": "paragraph",
                      "attrs": { "textAlign": "left" },
                      "content": [
                        { "type": "text", "text": "Phát triển giao diện với " },
                        { "type": "text", "text": "React", "marks": [{ "type": "bold" }] },
                        { "type": "text", "text": " và TypeScript." }
                      ]
                    }]
                  }]
                }]
              }
            ]
          }
        ]
      }
    ]
  },
  "assets": [],
  "createdAt": "2026-12-05T08:00:00.000Z",
  "updatedAt": "2026-12-05T08:20:00.000Z"
}
```

`assets` trong response là danh sách mô tả ảnh được suy ra từ reference đang dùng: `{id, url, mimeType, width, height}`. Nó không phải một bản content thứ hai. PUT không nhận `assets` hoặc URL ảnh tùy ý; BE kiểm tra asset ID thuộc tài khoản.

Text style theo JSON Tiptap của phiên bản đã chốt: marks `bold`, `italic`, `underline`, `textStyle` với các attrs được cho phép; căn lề ở paragraph. Không tự định nghĩa một cấu trúc marks khác rồi ép Tiptap đọc.

### 5.5. Giới hạn kỹ thuật đề xuất để FE/BE dùng giống nhau

Đây là giới hạn bảo vệ triển khai đề xuất, cần đưa vào contract, không phải giới hạn SRS có sẵn.

| Dữ liệu | Giới hạn đề xuất |
| --- | --- |
| Toàn body JSON | 1 MiB theo bytes UTF-8 |
| Tên CV | 1–150 ký tự sau trim |
| Mục | Tối đa 20 |
| Item | Tối đa 50/mục, 200 toàn CV |
| Node JSON | Tối đa 10.000 node, depth tối đa 20 |
| Chữ | Tối đa 100.000 ký tự toàn document |
| Font | Allowlist font đã có file ở FE/PDF; không nhận CSS font arbitrary |
| Cỡ chữ global/selection | 9–36 px; các mức gợi ý 11, 12, 13, 14, 16, 18, 24, 30, 36 |
| Line-height global | 1.0–2.0 |
| Khoảng cách mục | 8–32 px |
| Màu | Hex `#RRGGBB`; không nhận `url(...)` hoặc CSS declaration |
| Ảnh | JPEG/PNG/WebP, tối đa 2 MiB và giới hạn kích thước pixel trước decode |
| Phân trang danh sách | page >= 1, pageSize mặc định 20, tối đa 100 |

Không so byte bằng `string.length`. BE validate grammar cha–con, field key theo loại mục, marks/attrs, ID node không trùng và độ sâu; không chỉ kiểm tra `content` là một object.

## 6. Tiptap, Zustand và undo/redo

### 6.1. Trạng thái nào nằm ở đâu?

Tiptap là nguồn hiện tại của chữ, cấu trúc và thiết kế trong root attrs. Zustand giữ:

```text
documentId, serverVersion, schemaVersion
titleDraft, savedTitle
savedContent                 snapshot gần nhất được server xác nhận
localRevision                bộ đếm local cho mọi thay đổi, không gửi làm version BE
saveStatus                   idle | saving | error | conflict | unknown
pendingSave                  expectedVersion + title + content + revision đã gửi
loadStatus, error
activePanel, selectedSectionId, selectedItemId
zoom, previewOpen, exportStatus
```

Editor instance giữ bằng ref/context của phiên, không đưa object có DOM vào JSON, query cache hoặc Zustand persist. Tạo store theo editor đang mở, reset khi chuyển ID/tài khoản; không dùng một singleton server cho mọi user.

Zustand subscribe bằng selector nhỏ; toolbar đọc selection từ Tiptap, panel chỉ đọc attrs cần thiết. Không bắt toàn trang render lại theo mỗi selection change. [Hướng dẫn selector/useShallow](https://zustand.docs.pmnd.rs/learn/guides/prevent-rerenders-with-use-shallow).

### 6.2. Một lịch sử cho nội dung

- Gõ, format, thêm/xóa node và move node đều đi qua Tiptap transaction.
- Các thay đổi thiết kế/root attrs phải là transaction có bước đảo ngược được; **không chỉ sửa CSS state ngoài Tiptap**. Không có command thay templateId.
- Đổi ngôn ngữ cập nhật locale và các heading mục lớn `auto` trong một transaction, thành một lần undo. Nhãn contact field trong basics render theo locale; không sửa giá trị field hoặc placeholder.
- Move là xóa + chèn node còn nguyên ID/content trong cùng một transaction, không rebuild document bằng `setContent`.
- Dùng native Tiptap history. Không thêm Zundo/Redux history hoặc từng editor con có undo riêng.
- Gõ được nhóm thành đợt, tách nhóm ở đổi field/structural command; một lần kéo hoặc một lần chọn màu hoàn chỉnh là một bước. Color slider preview không sinh hàng trăm bước history.
- Bản đầu có thể giới hạn lịch sử khoảng 100 nhóm thao tác để kiểm soát bộ nhớ; chỉ tồn tại trong phiên tab đang mở.
- Lưu không reset history. Undo sau khi lưu làm CV dirty nếu khác snapshot đã lưu.
- Mở document mới hoặc chọn “Nạp bản mới từ server” mới hydrate lại/reset history có chủ đích.
- Tên file CV là metadata, không tham gia nút undo nội dung. Nếu muốn bỏ đổi tên chưa lưu, có thể sửa lại tên hoặc chọn hủy thay đổi.
- Upload ảnh là side effect bên ngoài history; **gắn/tháo asset reference trong CV** là transaction và undo được. Undo không gọi API xóa file ảnh.

**Spike bắt buộc trước UI lớn:** chứng minh gõ → B → thêm item → đổi font global → move mục → undo ngược toàn bộ hoạt động trên một instance, kể cả root attrs. Nếu root attrs/history gặp vấn đề ở phiên bản thư viện được chọn, giải quyết ngay trong spike; không bù bằng một stack history thứ hai.

### 6.3. Tránh mất selection và lỗi gõ tiếng Việt

- Toolbar giữ bookmark/selection khi mở dropdown font/màu; áp dụng command sau khi khôi phục đúng selection. Không làm toolbar cướp focus trước khi command có range.
- Không `setContent()` từ mirror Zustand sau từng `onUpdate`.
- Không rebuild editor khi đổi zoom, panel, màu hoặc query cache cập nhật.
- Giữ ID node khi reorder; không dùng array index làm key của UI node.
- Xử lý composition/IME: không lưu snapshot nửa ký tự, không intercept Enter/Backspace giữa composition; nhấn Lưu đợi composition kết thúc.
- Enter trong `desc` tạo paragraph/list item; không tạo thêm một mục nhỏ kinh nghiệm/học vấn mới. Thêm CV item là command riêng.
- Chặn Backspace/Delete làm gộp mất biên `cvField`/`cvSection`; xóa cấu trúc dùng nút hoặc command có kiểm soát.
- Paste loại bỏ style/HTML không được hỗ trợ; giữ text, B/I/U và list hợp lệ. Không dán ảnh/iframe hoặc công thức thực thi.

Với Next.js, dùng client boundary và `immediatelyRender: false` cho Tiptap theo hướng dẫn tích hợp; không truy cập browser API ở module server. [Tiptap + Next.js](https://tiptap.dev/docs/editor/getting-started/install/nextjs).

## 7. Các luồng FE chi tiết

### 7.1. Đăng nhập và quyền

1. Người chưa đăng nhập nhấn tạo/chỉnh CV → đi qua luồng đăng nhập hiện có, giữ đích quay lại nội bộ đã kiểm tra an toàn.
2. Chỉ role `candidate` được dùng editor theo phân vùng hiện tại của dự án. Không tự cấp quyền cho recruiter/admin chỉ vì đã đăng nhập.
3. Candidate layout kiểm tra server; BFF và profile-service kiểm tra lại mỗi request. Ẩn nút không thay thế ownership.
4. Không có session → không tạo document, không gọi upload/export.
5. Hết phiên khi đang soạn: giữ draft local, báo đăng nhập lại; không redirect tự động làm mất chữ. Sau đăng nhập phải xác nhận cùng tài khoản rồi mới khôi phục.

### 7.2. Tạo CV từ một trong 6 mẫu

1. GET template catalog; render loading/empty/error/retry.
2. Chọn mẫu; FE dùng locale mặc định `vi`, sinh `clientRequestId`, khóa nút trong khi request đang xử lý. Muốn đổi ngôn ngữ tiêu đề mục lớn thì dùng Thiết kế & Font sau khi mở editor.
3. POST tạo từ template. BE lấy seed của chính phiên bản ứng dụng, gắn owner, version=1, thời gian server.
4. Nhận document đầy đủ → cache detail/list → mở `/candidate/cv/editor/{id}`.
5. CV vừa tạo đã xuất hiện trong CV của tôi, kể cả chưa chỉnh thêm chữ. Không hiển thị “Đã lưu thay đổi” cho những chỉnh sửa chưa PUT.
6. Nếu tạo thành công nhưng response bị mất, retry thủ công dùng **cùng clientRequestId** để không tạo thêm CV.

### 7.3. Mở CV và khôi phục draft

1. GET theo ID, không dựa vào dữ liệu preview trong card.
2. Validate `schemaVersion`, JSON và template ID. Không fallback âm thầm sang mẫu đầu tiên khi template không biết.
3. Tạo Tiptap từ response một lần; ghi `serverVersion` và `savedContent`.
4. Nếu có draft sessionStorage theo user+document và khác bản đã lưu, hiển thị lựa chọn **Khôi phục bản nháp / Dùng bản đã lưu**.
5. Draft cùng base version có thể khôi phục local. Draft có base version cũ hơn server phải vào luồng xung đột; không thay base version mới rồi PUT bản cũ.
6. Query detail trong editor không tự refetch theo window focus/reconnect để thay nội dung đang gõ. Muốn nạp bản server phải là thao tác có chủ đích.

### 7.4. Gõ, định dạng và thiết kế

- Chữ/format đi qua transaction, tính dirty local; không gọi save trong `onUpdate`.
- Global design là mặc định kế thừa. Font/size/màu áp dụng riêng cho selection có ưu tiên cao hơn.
- Thay font global không xóa override của một từ đã được định dạng thủ công. Có hành động rõ “Bỏ định dạng riêng” để đưa selection về mặc định.
- Màu chủ đề tác động tiêu đề/đường nhấn, không ép mọi chữ đổi màu. Đổi màu chữ chỉ tác động selection/caret hiện tại.
- Panel luôn thể hiện scope “Toàn CV”; toolbar thể hiện scope “Văn bản đang chọn”.
- Tắt/mở panel, zoom, di chuyển chuột hoặc chọn chữ không làm dirty.

### 7.5. Thêm/xóa/di chuyển mục và item

- Thêm mục: chọn loại → chèn sau mục được chọn hoặc cuối CV → focus trường đầu tiên.
- Thêm item: tạo một mục nhỏ hoàn chỉnh với ID mới và bộ field cố định theo loại mục lớn. Học vấn/Kinh nghiệm có `timeStart`, `timeEnd`, `head`, `subhead`, `desc`, đều rỗng; placeholder hướng dẫn, không đưa lại tên/công ty của seed.
- Xóa item có chữ: xác nhận gọn hoặc feedback có Hoàn tác; xóa mục có nhiều item cần xác nhận rõ số item bị xóa.
- Lên/Xuống và drag handle gọi cùng một command move; item chỉ di chuyển trong mục tương ứng ở bản đầu.
- Di chuyển mục thay thứ tự phần thân, không kéo header bắt buộc xuống giữa kinh nghiệm.
- Kéo thả không làm đổi dữ liệu hay tạo request trước khi drop; drop hợp lệ tạo một transaction.
- Có nút lên/xuống và thao tác bàn phím làm phương án tương đương cho kéo thả, đặc biệt trên mobile.

### 7.6. Đổi ngôn ngữ tiêu đề mục lớn

1. Người dùng mở Thiết kế & Font, chọn ngôn ngữ cho tiêu đề mục lớn; không có picker đổi mẫu.
2. Transaction cập nhật `locale` và chữ trong các heading mục lớn ở chế độ `auto`. Custom heading đã tự đặt giữ nguyên, có hành động trả về tiêu đề tự động nếu muốn.
3. Giữ nguyên toàn bộ mục nhỏ, node ID, thứ tự và các field thời gian/head/subhead/desc, kể cả chữ mẫu ban đầu. Không fetch seed hoặc dịch placeholder; chỉ nhãn các field liên hệ trong basics được render theo locale mới.
4. Khi thêm mục lớn mới, tiêu đề tự động dùng locale hiện tại; bộ field của mục nhỏ vẫn như cũ.
5. Các thay đổi có dirty/undo/redo; sau reload chỉ xuất hiện nếu đã Lưu. Undo trả lại tiêu đề mục lớn và locale trước đó, không đổi nội dung mục nhỏ.

### 7.7. Lưu không làm mất chữ gõ trong lúc request chạy

```text
Nhấn Lưu
  → kết thúc composition nếu có
  → snapshot S = {title, content, expectedVersion, localRevision}
  → PUT S; khóa nút Lưu để không có hai PUT đồng thời, vẫn cho gõ
  → 200: serverVersion = response.version; savedContent/title = S đã được chấp nhận
      → editor hiện tại khác S: vẫn “Có thay đổi chưa lưu”
      → editor hiện tại bằng S: “Đã lưu”
  → lỗi: giữ nguyên editor, history, snapshot pending và version gốc
```

Không dùng `editor.setContent(response.content)` sau mỗi lần lưu; response cũ có thể xóa chữ mới gõ. BE v1 phải round-trip JSON hợp lệ, không âm thầm rewrite định dạng; nếu cần normalize, phải có quy tắc FE biết trước.

`dirty` dựa trên so sánh title/content với snapshot đã lưu, không chỉ `localRevision > savedRevision`: undo về đúng bản đã lưu phải trở lại sạch. Có thể debounce việc serialize/so sánh 300–500 ms tại FE, nhưng nút Lưu/Xem trước/PDF luôn đọc snapshot mới nhất trực tiếp. Debounce này **không gọi server**.

### 7.8. Hai tab cùng sửa và lỗi 409

```mermaid
sequenceDiagram
    participant A as Tab A
    participant P as Profile-service / MongoDB
    participant B as Tab B
    A->>P: GET CV
    P-->>A: version 7
    B->>P: GET CV
    P-->>B: version 7
    A->>P: PUT expectedVersion 7 + full document A
    P-->>A: 200, version 8
    B->>P: PUT expectedVersion 7 + full document B
    P-->>B: 409 CV_VERSION_CONFLICT, currentVersion 8
    Note over B: Giữ nguyên bản đang gõ, không tự merge/ghi đè
```

Dialog khi xung đột có ba lựa chọn:

1. **Tiếp tục chỉnh bản đang mở:** đóng dialog, giữ trạng thái conflict; không thay version và không gọi lại PUT cũ.
2. **Lưu thành CV mới:** POST tạo từ snapshot hiện tại, ID mới/version=1; đây là cách giữ trọn bản của tab B.
3. **Nạp bản mới từ server:** cảnh báo mất chỉnh sửa chưa lưu, backup local trước, GET mới và hydrate lại khi người dùng đồng ý.

Không có nút “Ghi đè bằng version mới” trong v1. Không chỉ lấy `currentVersion` từ lỗi gán vào store rồi gửi lại nguyên bản cũ.

### 7.9. Timeout khi Lưu: chưa biết server đã ghi hay chưa

- Phân biệt `error` xác định với `unknown` khi mất mạng/timeout sau khi gửi.
- Không tự retry PUT; giữ snapshot đã gửi và khóa các ghi tiếp theo đến khi đối chiếu.
- Người dùng chọn “Kiểm tra trạng thái lưu” → GET document theo ID.
- Server version = version gửi + 1 và title/content bằng snapshot đã gửi: xác nhận request trước thành công, cập nhật baseline; giữ chữ gõ tiếp local.
- Server vẫn đúng version cũ: có thể gửi lại thủ công cùng expectedVersion. Nếu request cũ vẫn đang chạy, CAS bảo đảm chỉ một request thắng; request còn lại có thể 409 và phải đối chiếu lại.
- Version/nội dung khác: xử lý như conflict, không đoán thành công/thất bại.

### 7.10. Ảnh đại diện

1. Chọn file JPEG/PNG/WebP → FE kiểm tra type/size; xem trước bằng object URL và thu hồi URL khi xong.
2. POST upload cho CV đang mở; BE kiểm tra file thật, decode có giới hạn, chuẩn hóa ảnh, lưu storage rồi trả asset metadata.
3. Thành công → transaction gắn `avatarAssetId`; document dirty. **Upload không tự ghi content hoặc tăng document version**.
4. Nhấn Lưu mới ghi reference. Upload lỗi giữ ảnh cũ trong CV và có Thử lại, không lưu blob URL/base64.
5. Thay/xóa ảnh và undo vẫn hoạt động local qua reference. Không xóa file cũ ngay, vì undo hoặc bản nhân bản có thể còn dùng.
6. Asset thuộc tài khoản; nhân bản CV có thể dùng chung asset immutable. Chỉ dọn ảnh không còn được bất kỳ document nào tham chiếu sau thời gian grace, ví dụ 7 ngày. Dùng cơ chế dọn storage hiện có/batch đơn giản, không xây dịch vụ ảnh riêng.
7. Chưa yêu cầu crop tùy ý: dùng `object-fit: cover` với khung của mẫu. Không thêm thư viện crop ở v1.

### 7.11. Xem trước và xuất PDF

- Preview dựng từ snapshot hiện tại bằng renderer local, không cần lưu trước và không gọi server.
- Xuất PDF cần một snapshot đã lưu xác định. Khi dirty, nút/hộp thoại ghi rõ **Lưu và tải PDF**; không âm thầm xuất bản cũ.
- Trong chuỗi Lưu → Xuất PDF, tạm khóa chỉnh sửa để snapshot xuất rõ ràng. Lưu lỗi/conflict thì không gọi export.
- PDF thành công tải blob về, giải phóng object URL. PDF lỗi không làm mất CV đã lưu và không báo Lưu thất bại.
- Xuất khi sạch không PUT thừa và không tăng version.

### 7.12. Rời trang, offline và phục hồi

- `beforeunload` chỉ bật khi có thay đổi; điều hướng nội bộ có dialog Lưu và rời / Rời không lưu / Ở lại. Không trông cậy chỉ vào `beforeunload` trên mọi mobile browser.
- Backup local bằng sessionStorage, key gắn user+document, debounce khoảng 1 giây. Không persist token, editor instance hay object URL.
- sessionStorage đủ cho recovery reload trong cùng tab ở v1; không hứa phục hồi sau mọi tình huống đóng trình duyệt. Bắt lỗi quota/storage unavailable để editor vẫn soạn được.
- Logout xóa draft/cache của tài khoản theo chính sách ứng dụng; không khôi phục draft của user A cho user B.
- Khi document đã mở và mất mạng, thao tác soạn thảo vẫn chạy FE; Lưu/Upload/PDF thất bại có thông điệp và retry thủ công. Không xây offline-first/PWA trong đợt này.

## 8. Contract đề xuất gửi BE

### 8.1. Quy ước chung

- Bảng API ghi path tương đối của BFF. Browser gọi `/api/bff/...`; profile-service nhận `/api/v1/...` cùng suffix cho các endpoint do BE sở hữu.
- Tất cả endpoint mới yêu cầu candidate đã xác thực. BFF dùng cookie HttpOnly/session hiện có; write yêu cầu Origin hợp lệ và `X-CSRF-Token`.
- BFF response thành công là DTO trực tiếp. Để hợp profile-service hiện tại, upstream có thể dùng `{ "success": true, "data": DTO }`; BFF unwrap đúng một lần. Chốt envelope này trong OpenAPI upstream và test adapter, không để FE xử lý hai kiểu.
- Lỗi BFF dùng `ApiError` hiện có: `{ "error": { "code", "message", "fieldErrors"?, "details"? } }`. BE/BFF ánh xạ lỗi về cùng code; UI dùng thông điệp đã kiểm soát.
- `id` mới là ObjectId string, không dùng schema `Id` cũ nếu schema đó bắt UUID. Tạo `CvDocumentId` rõ ràng.
- `createdAt`, `updatedAt` do server tạo, ISO-8601 UTC. Không lấy thời gian client để xử lý version.
- Đọc document riêng tư trả `Cache-Control: private, no-store`. Không đặt dữ liệu CV vào CDN cache dùng chung.
- Request PUT có toàn bộ phần có thể sửa, không phải JSON Patch. BE không nhận `ownerId`, `_id`, version đích hay trường storage nội bộ từ request.

### 8.2. Danh sách endpoint tối thiểu

| # | Method + BFF path | Profile-service real | Request | Response |
| --- | --- | --- | --- | --- |
| 1 | GET `/cv-templates` | GET `/api/v1/cv-templates` | Không body | 200 `CvTemplateCatalog` |
| 2 | GET `/cv-documents` | GET `/api/v1/cv-documents` | query page/pageSize | 200 `CvDocumentList` |
| 3 | POST `/cv-documents` | POST `/api/v1/cv-documents` | `CvDocumentCreateRequest` | 201 `CvEditorDocument`; replay cùng key trả 200 |
| 4 | GET `/cv-documents/{id}` | GET `/api/v1/cv-documents/{id}` | ID | 200 `CvEditorDocument` |
| 5 | PUT `/cv-documents/{id}` | PUT `/api/v1/cv-documents/{id}` | `CvDocumentSaveRequest` | 200 `CvEditorDocument` với version mới |
| 6 | POST `/cv-documents/{id}/duplicate` | POST cùng suffix | `CvDocumentDuplicateRequest` | 201 document mới; replay trả 200 |
| 7 | DELETE `/cv-documents/{id}` | DELETE cùng suffix | query `expectedVersion` | 204, không body |
| 8 | POST `/cv-documents/{id}/assets/avatar` | POST cùng suffix | multipart `file` | 201 `CvAvatarAsset` |
| 9 | POST `/cv-documents/{id}/export-pdf` | **BFF sở hữu**, đọc BE bằng GET document hiện có | `{ expectedVersion }` | 200 `application/pdf` |

Không cần endpoint cho bold, undo, reorder, preview, update item hoặc update section. Không cần GET template detail: catalog đủ metadata; seed đầy đủ được BE trả trong response tạo CV. Không có endpoint đổi mẫu của CV đang có.

### 8.3. Lấy 6 mẫu

`GET /cv-templates` → 200:

```json
{
  "items": [
    {
      "id": "modern-5",
      "name": "Tinh gọn",
      "previewAssetKey": "cv/modern-5",
      "supportedLocales": ["vi", "en", "ja", "zh"],
      "defaultDesign": {
        "fontFamily": "Inter", "fontSizePx": 13,
        "lineHeight": 1.5, "accentColor": "#6525C5", "sectionSpacingPx": 16
      }
    }
  ],
  "schemaVersion": 1
}
```

Ví dụ rút gọn một item; thực tế trả đúng sáu mẫu được hỗ trợ. `previewAssetKey` được FE ánh xạ vào asset đóng gói, không phải HTML/CSS để thực thi. Nếu BE trả template ID/locale FE chưa hỗ trợ, hiển thị không tương thích, không tự fallback. Sáu mẫu là resource JSON/config tĩnh ở BE, chưa cần collection/admin CRUD cho mẫu.

### 8.4. Tạo CV từ mẫu hoặc từ bản local cần cứu

`POST /cv-documents`, body tạo từ mẫu:

```json
{
  "clientRequestId": "ba8a8d06-c047-40de-b7e8-36d68b364fab",
  "title": "CV Frontend của tôi",
  "source": { "kind": "template", "templateId": "modern-5", "locale": "vi" }
}
```

Body tạo từ snapshot, dùng cho “Lưu thành CV mới” khi conflict:

```json
{
  "clientRequestId": "3795d2ee-f2f7-4d79-ac47-6cd1b745daec",
  "title": "CV Frontend - bản của tab này",
  "source": {
    "kind": "content",
    "schemaVersion": 1,
    "content": {
      "type": "doc",
      "attrs": {
        "templateId": "modern-5", "locale": "vi",
        "design": {
          "fontFamily": "Inter", "fontSizePx": 13,
          "lineHeight": 1.5, "accentColor": "#6525C5", "sectionSpacingPx": 16
        }
      },
      "content": [{
        "type": "cvHeader",
        "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee1", "avatarAssetId": null },
        "content": [{
          "type": "cvField",
          "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee2", "key": "fullName" },
          "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Nguyễn Minh An" }] }]
        }]
      }]
    }
  }
}
```

Ví dụ thứ hai là CV tối thiểu hợp lệ có header, chưa có mục phần thân. Khi cứu bản local, gửi toàn bộ content đang chỉnh thực tế như mục 5.4, không rút còn mỗi header. OpenAPI phải dùng `oneOf` phân biệt hai nhánh `source.kind`, không nhận một object tùy ý.

Response 201 là document đầy đủ như mục 5.4, với ID mới/version=1/thời gian server. Snapshot client được validate giống PUT, đặc biệt ownership của asset ID.

Chống tạo trùng: owner+clientRequestId unique. Cùng key+cùng request chuẩn hóa trả lại document đã tạo, không insert thêm. Cùng key+payload khác trả 409 `CV_REQUEST_KEY_REUSED`. Nếu bản được tạo đã bị xóa thì không bảo đảm chống tạo lại vĩnh viễn; FE không tự retry create sau thao tác xóa.

### 8.5. Danh sách “CV của tôi”

`GET /cv-documents?page=1&pageSize=20` → 200:

```json
{
  "items": [{
    "id": "507f1f77bcf86cd799439011",
    "source": "editor",
    "title": "CV Frontend của tôi",
    "templateId": "modern-5",
    "locale": "vi",
    "version": 7,
    "createdAt": "2026-12-05T08:00:00.000Z",
    "updatedAt": "2026-12-05T08:20:00.000Z"
  }],
  "meta": { "page": 1, "pageSize": 20, "totalItems": 1, "totalPages": 1 }
}
```

Dùng `PageMeta` hiện có. Empty trả `items: []`, `totalItems: 0`, `totalPages: 0` theo quy ước cần chốt trong contract. Sort cố định `updatedAt desc, _id desc`. List là projection summary, **không gửi toàn content của mọi CV**; nguyên tắc đọc/ghi cả cục áp dụng khi mở/lưu từng document theo ID, không bắt list tải cả kho nội dung.

Không cần thumbnail động của nội dung cá nhân ở v1: card dùng thumbnail của mẫu, tên và ngày lưu. Không gọi export PDF hoặc render server để tạo ảnh card.

### 8.6. Mở CV

`GET /cv-documents/507f1f77bcf86cd799439011` → 200, JSON như mục 5.4. Server chỉ đọc document thuộc tài khoản đang xác thực. ID không tồn tại hoặc không thuộc owner trả 404 `CV_DOCUMENT_NOT_FOUND`, không tiết lộ ai sở hữu.

### 8.7. Lưu, đổi tên và đổi ngôn ngữ tiêu đề mục lớn

`PUT /cv-documents/{id}`:

```json
{
  "expectedVersion": 7,
  "schemaVersion": 1,
  "title": "CV Frontend - bản hoàn thiện",
  "content": {
    "type": "doc",
    "attrs": {
      "templateId": "modern-5", "locale": "vi",
      "design": {
        "fontFamily": "Inter", "fontSizePx": 13,
        "lineHeight": 1.5, "accentColor": "#6525C5", "sectionSpacingPx": 16
      }
    },
    "content": [{
      "type": "cvHeader",
      "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee1", "avatarAssetId": null },
      "content": [{
        "type": "cvField",
        "attrs": { "id": "c1d07016-0927-4ddb-9960-cf5a13aafee2", "key": "fullName" },
        "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Nguyễn Minh An" }] }]
      }]
    }]
  }
}
```

Đây là ví dụ CV chỉ còn header. Với CV có kinh nghiệm/học vấn, phải gửi toàn bộ các mục đó trong content; bỏ mục khỏi PUT đồng nghĩa xóa mục. Request bắt buộc có đủ bốn field; không gửi `updatedAt`, `assets`, `id` hoặc `ownerId`.

- 200: full document, version=8, updatedAt mới. Các phần title/content không bị BE âm thầm bỏ bớt.
- 409: không sửa bất kỳ phần nào trong document.
- Đổi tên từ card vẫn dùng PUT nguyên document, không tạo API rename cạnh tranh có quy tắc version khác.
- Locale đã ở `content.attrs`, chỉ chi phối heading mục lớn; không lưu thêm bản sao top-level dễ lệch.
- `templateId` nằm trong content để renderer biết mẫu, nhưng là immutable sau khi tạo. BE so với document hiện tại và từ chối PUT thay mẫu bằng 422 `CV_TEMPLATE_IMMUTABLE`; không chỉ dựa vào việc FE không có nút đổi mẫu.

Response conflict:

```json
{
  "error": {
    "code": "CV_VERSION_CONFLICT",
    "message": "CV đã được cập nhật ở một phiên khác.",
    "details": {
      "documentId": "507f1f77bcf86cd799439011",
      "expectedVersion": 7,
      "currentVersion": 8
    }
  }
}
```

Mã mới phải bổ sung vào `ErrorCode`; `details` hiện có trong `ApiError`, nhưng cần khai báo rõ schema chi tiết conflict cho feature mới. Không trả full nội dung CV trong error.

### 8.8. Nhân bản

`POST /cv-documents/{id}/duplicate`:

```json
{
  "expectedVersion": 7,
  "clientRequestId": "020f75e9-a14d-4609-b60f-44879315e1ce",
  "title": "CV Frontend - bản sao"
}
```

BE đọc nguồn theo owner+id+version rồi tạo một document mới version=1; giữ template, locale, nội dung và asset reference, thay ID document/thời gian/creationKey. ID node bên trong có thể giữ vì chỉ yêu cầu unique trong từng CV. Không đổi owner theo body.

Nhân bản từ list là bản **đã lưu**. Nhân bản trong editor đang dirty phải chọn Lưu rồi nhân bản hoặc tạo từ snapshot local qua mục 8.4; không nói đã nhân bản chữ chưa lưu trong khi BE chỉ copy bản cũ.

Retry duplicate kiểm tra key đã tạo **trước khi** kiểm tra lại version nguồn; nguồn có thể đã được sửa sau lần duplicate thành công đầu tiên. Cùng key+cùng request trả lại bản sao trước, không tạo thêm.

### 8.9. Xóa

`DELETE /cv-documents/{id}?expectedVersion=7` → 204 không body.

BE xóa nguyên tử theo owner+id+version. Nếu document đã đổi → 409; không xóa bản mới chỉ vì card đang giữ version cũ. 404 khi không tìm thấy/không có quyền. FE chỉ bỏ card sau khi thành công; xóa timeout thì đọc lại danh sách trước khi cho retry.

Xóa document editor không xóa CV PDF đã upload độc lập và không thay đổi snapshot đã nộp hồ sơ ứng tuyển. Không xóa ngay asset đang được bản CV khác dùng chung.

### 8.10. Upload ảnh

`POST /cv-documents/{id}/assets/avatar`, multipart:

```text
file: <binary JPEG / PNG / WebP>
```

Response 201:

```json
{
  "id": "cvasset_01",
  "url": "https://media.example.invalid/cv-assets/cvasset_01.webp",
  "mimeType": "image/webp",
  "width": 512,
  "height": 512,
  "sizeBytes": 48210
}
```

URL ví dụ cố ý không truy cập được, không dùng làm fixture hiển thị. Mock phải trả URL media thực do mock adapter phục vụ. Real dùng storage được hệ thống phê duyệt, không lưu URL bên ngoài do client tự nhập.

Endpoint kiểm tra owner của CV trước khi upload; asset là immutable, thuộc user. Không có `expectedVersion` vì endpoint này chưa thay CV; version được kiểm tra tại PUT gắn reference. Nếu CV bị xóa trong lúc upload, file không được gắn và sẽ được dọn như asset mồ côi.

### 8.11. Xuất PDF — contract BFF

`POST /cv-documents/{id}/export-pdf`:

```json
{ "expectedVersion": 8 }
```

Thành công:

```http
HTTP/1.1 200 OK
Content-Type: application/pdf
Content-Disposition: attachment; filename="CV_Frontend.pdf"; filename*=UTF-8''CV%20Frontend.pdf
Cache-Control: private, no-store
X-CV-Version: 8

<binary PDF>
```

BFF đọc document qua adapter profile-service đang dùng, kiểm tra version=8 rồi xuất **snapshot vừa đọc**, không đọc lại ở giữa quá trình. Tab khác lưu sau điểm đọc không làm PDF bị trộn hai version. Export không tăng version, không ghi lại document, không phải thao tác tạo CV file `/cvs`.

Nếu bản server mới hơn expectedVersion → 409 trước khi render. Không nhận HTML/CSS hoặc URL trang bất kỳ từ browser. BFF có thể gọi GET profile-service và resolver ảnh cần thiết như một phần thao tác xuất được phép; không gọi endpoint AI hoặc đọc profile bổ sung.

### 8.12. Mã lỗi cần thống nhất

| HTTP | Code đề xuất/hiện có | Hành vi FE |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Dừng request sai cấu trúc; không retry tự động |
| 401 | `UNAUTHENTICATED`, `SESSION_EXPIRED` | Giữ local draft, yêu cầu đăng nhập lại |
| 403 | `FORBIDDEN`, `CSRF_TOKEN_INVALID` | Báo quyền/phiên không hợp lệ, không bỏ draft |
| 404 | `CV_DOCUMENT_NOT_FOUND` | CV không còn khả dụng; cho tạo bản mới từ local nếu đang soạn |
| 409 | `CV_VERSION_CONFLICT` | Dialog xung đột, không tự merge/retry |
| 409 | `CV_REQUEST_KEY_REUSED` | Không retry với payload khác dưới cùng key |
| 413 | `PAYLOAD_TOO_LARGE` | Báo document/ảnh vượt giới hạn |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Chỉ nhận ảnh được phép |
| 422 | `VALIDATION_FAILED` | Trỏ field/node sai bằng fieldErrors |
| 422 | `CV_SCHEMA_UNSUPPORTED` | Không sửa/ghi bằng client không tương thích |
| 422 | `CV_TEMPLATE_UNSUPPORTED` | Không fallback âm thầm |
| 422 | `CV_TEMPLATE_IMMUTABLE` | Giữ mẫu ban đầu; muốn mẫu khác thì tạo CV mới |
| 422 | `CV_LOCALE_UNSUPPORTED` | Giữ ngôn ngữ hiện tại |
| 422 | `CV_ASSET_INVALID` | Giữ nội dung, yêu cầu chọn ảnh hợp lệ |
| 429 | `RATE_LIMITED` | Hiển thị thời gian chờ, không tự tạo CV lại |
| 503 | `SERVICE_UNAVAILABLE` | Retry thủ công cho thao tác ghi |
| 503 | `CV_PDF_UNAVAILABLE` | CV vẫn đã lưu, chỉ xuất PDF thất bại |

`fieldErrors.field` đề xuất dùng đường dẫn ổn định như `content.section:<uuid>.item:<uuid>.field:desc`, không chỉ index array dễ thay sau reorder. Form title dùng `title`; template/locale dùng đường dẫn attrs. BFF giới hạn `details` về dữ liệu an toàn, không lộ stack trace.

## 9. Cách BE ghi MongoDB và xử lý version

### 9.1. Ghi cả document bằng compare-and-swap

Pseudocode MongoDB, không phải code production đã triển khai:

```javascript
const updated = db.cv_documents.findOneAndUpdate(
  { _id: objectId, ownerId: authenticatedUserId, version: expectedVersion },
  {
    $set: {
      title: validatedTitle,
      schemaVersion: validatedSchemaVersion,
      content: validatedWholeContent,
      updatedAt: serverNow
    },
    $inc: { version: 1 }
  },
  { returnDocument: "after", upsert: false }
);
```

`$set.content` thay nguyên content, không cập nhật riêng từng item. Không `findById()` → so version trong Java → `save()` không có điều kiện, vì giữa hai bước vẫn có race. Không dùng `upsert:true`: version sai không được tạo một document mới.

Nếu không match: đọc existence theo `_id + ownerId` để phân biệt 404 và 409; thông tin version trong lỗi mang tính thông báo, không là quyền cho FE ghi đè. Atomic write trên một document và lọc giá trị kỳ vọng là cơ chế MongoDB hỗ trợ cho tình huống này. [MongoDB: Atomicity and Transactions](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/).

### 9.2. Các quyết định làm đơn giản ở BE

- Entity `CvDocument`, controller, service và repository trong profile-service; không tạo CV service mới.
- BE kiểm tra `templateId` không đổi ở PUT và bộ field mục nhỏ đúng cấu hình theo `cvSection.kind`. Học vấn/Kinh nghiệm phải giữ đủ năm field đã định, không nhận field tùy ý hoặc cho xóa riêng `head`/`desc`; nội dung field được phép rỗng. Các field trong header có cấu hình riêng.
- Nếu dùng Spring Data, có thể dùng MongoTemplate cho CAS rõ ràng hoặc optimistic locking phù hợp; dù cách nào vẫn phải test owner+version trong điều kiện ghi. Không chỉ thêm annotation rồi bỏ qua contract expectedVersion.
- Templates/seed và enum là resource có version trong code, chưa làm admin quản lý template.
- Một CV không tách section/item ra collection; không cần distributed transaction để lưu nội dung này.
- Không lưu HTML, PDF bytes, thumbnail động hoặc undo stack vào document.
- Tạo/duplicate dùng unique creationKey. Validation trước ghi, version chỉ tăng sau ghi thành công.
- `version` không tăng khi upload asset, mở/xem trước hoặc export. Delete kiểm tra version nhưng không tạo “version tiếp theo”.
- Nếu sau này cần text phục vụ AI/search, derive từ JSON theo field key. Không thêm collection đồng bộ hai chiều trong v1.

## 10. PDF và phân trang: làm rõ phần dễ bị đánh giá thiếu

### 10.1. Vì sao đề xuất BFF xuất PDF?

Code render mẫu đang ở repo FE. Nếu Java tự viết HTML/CSS riêng cho sáu mẫu, mỗi lần FE sửa layout phải sửa thêm một renderer. Đưa renderer tĩnh vào module trung lập của repo này cho phép browser preview và BFF dùng cùng quy tắc, còn BE giữ nguyên trách nhiệm dữ liệu.

Đây là **công việc server của đội FE/BFF**, không phải toàn bộ chạy trong trình duyệt. Không cần mở thêm một microservice Node hoặc để Java gọi URL editor của người dùng.

Điều kiện cần chốt sớm: môi trường chạy Next BFF phải có Node runtime hỗ trợ Chromium, bộ font và memory đủ dùng. Kiểm chứng bằng một PDF một trang ở milestone đầu; nếu hosting không đáp ứng, phải đổi nơi chạy export trước khi coi luồng PDF hoàn thành. Không mặc nhiên dùng được ở Edge runtime.

### 10.2. Renderer dùng chung

Đề xuất module `src/lib/cv-document/` chứa type/validator hỗ trợ, renderer thuần và CSS CV. Không import `features/*` hoặc browser API từ module dùng ở server. Ưu tiên `renderCvHtml()` là serializer thuần, nhận JSON đã validate + asset resolver, trả markup với text được escape và style lấy từ allowlist. Preview chỉ đưa vào DOM HTML do serializer kiểm soát tạo ra, không chèn HTML người dùng hoặc response HTML tùy ý. Cách này cũng tránh phụ thuộc render server React trong route handler khi không cần.

- Editor NodeView dùng các class/khối trình bày của cùng module.
- Preview dùng renderer tĩnh read-only từ snapshot hiện tại.
- BFF dùng renderer tĩnh từ snapshot BE; không chạy cả ứng dụng Next/client editor trong Chromium.
- Cùng token CV, cùng font và cùng style mặc định/inline marks. CSS CV tách khỏi CSS panel/UI ứng dụng.
- Bản đầu dùng flow một cột; không dùng `position:absolute` cho chữ và không scale toàn CV để ép một trang.

Chỉ tái sử dụng NodeView không đủ cho PDF: phải có renderer read-only rõ ràng, vì DOM controls của NodeView không phải HTML đầu ra để lưu/in. [NodeViews và HTML output](https://tiptap.dev/docs/editor/extensions/custom-extensions/node-views).

### 10.3. Pipeline server

1. Xác thực candidate/CSRF, lấy document chính chủ, kiểm tra expectedVersion.
2. Resolve asset ID từ nguồn tin cậy; giới hạn bytes/kích thước ảnh. Nhúng bytes đã kiểm tra hoặc route bằng allowlist cố định.
3. Render HTML/CSS từ snapshot. Browser request không được cung cấp HTML, CSS, URL hoặc JavaScript thực thi.
4. Tạo browser context/page biệt lập. Dùng font đóng gói, chặn request mạng ra ngoài; không cho Chromium truy cập địa chỉ/URL do nội dung CV chỉ định.
5. `setContent`, đợi font/ảnh sẵn sàng, dùng print CSS A4, `printBackground`, `preferCSSPageSize`; timeout tổng đề xuất 15 giây, lỗi rõ ràng.
6. Trả PDF binary, tên file đã làm sạch. Đóng context trong `finally`; không ghi nội dung CV vào log.
7. Tái sử dụng browser process có quản lý nhưng tách context theo request; giới hạn ví dụ 2 tác vụ đồng thời mỗi instance, quá tải trả 503/429 thay vì xây hàng đợi nền ở v1.

Playwright có `page.pdf()` sử dụng print CSS. Dùng API này cho bản PDF có text, thay việc chụp cả trang thành một ảnh; khả năng chọn/tìm chữ và font thực tế vẫn phải nghiệm thu trên file xuất. [Playwright Page.pdf](https://playwright.dev/docs/api/class-page#page-pdf).

### 10.4. Phân trang thực tế

- `@page { size: A4; margin: 12mm; }`; vùng nội dung tương ứng cùng bề rộng ở preview.
- Editor là luồng nội dung liên tục theo bề rộng A4. Preview trình bày read-only cùng flow. **Bản đầu không hứa chỗ cắt trang trên màn hình khớp tuyệt đối với PDF.**
- PDF có ngắt trang thật của Chromium; dùng `break-after: avoid` cho heading và `break-inside: avoid` cho item vừa trang.
- Với một item dài hơn một trang, phải cho phép chia paragraph/list; không đặt `avoid` cho mọi item vô điều kiện gây tràn hoặc trang trắng. Đo kích thước khi export để bỏ avoid cho item quá lớn nếu cần.
- Kiểm thử bài dài 2–5 trang, item rất dài, danh sách dài, dấu tiếng Việt, Nhật/Trung và ảnh. Không coi một CV một trang pass là xong phân trang.
- Không cài pagination extension trả phí chỉ để dựng vạch trang giống ảnh. Nếu sau này cần preview phân trang khớp từng pixel, đó là một hạng mục riêng cần spike về đo layout; không lén đưa vào MVP.

### 10.5. Mock và PDF

Mock document/ảnh vẫn có quyền sở hữu và version. Export trong mock nên đi qua **renderer/PDF thật của BFF** với document mock, để kiểm tra format/file thay vì trả một PDF giả. Trong unit test có thể stub PDF engine; E2E xuất file phải dùng engine thật và kiểm tra file có nội dung.

## 11. Gắn CV editor vào “CV của tôi” và giữ tương thích ứng tuyển

V1 giữ hai nguồn dữ liệu rõ ràng trong cùng màn hình:

| Loại | API | Hành động |
| --- | --- | --- |
| CV tải lên | GET `/cvs` hiện có | Xem file, đặt mặc định, xóa, chọn khi ứng tuyển |
| CV tạo từ mẫu | GET `/cv-documents` mới | Mở editor, đổi tên, nhân bản, xóa, tải PDF |

- Có thể trình bày hai nhóm/tab trong “CV của tôi”; không bắt thay response `/cvs` đang được application/matching dùng.
- View-model FE có discriminator `source: uploaded | editor` và key `${source}:${id}`. DTO API vẫn lấy từ generated types, view-model UI là phép ánh xạ có chủ đích.
- Nhóm editor chỉ cần summary/card mẫu; không tải toàn JSON từng CV hoặc poll danh sách trong lúc gõ.
- Sau create/save/rename/duplicate/delete invalidate đúng query key theo user; chỉ refetch ở màn hình cần hiển thị. Detail đang soạn không bị query overwrite.
- Hai nhóm có loading/empty/error riêng; lỗi list editor không chặn upload CV file đang hoạt động.
- Không gắn `isDefault` giả cho editor khi API ứng tuyển hiện chỉ biết `UploadedCv`/resume record.

**Ranh giới với ứng tuyển:** Mongo ID của CV editor không phải `resumeId` hiện tại. Task này yêu cầu editor, lưu trong danh sách và xuất PDF, chưa yêu cầu đổi application-service. Bản đầu, người dùng tải PDF rồi dùng luồng upload CV sẵn có để ứng tuyển. Không tự upload PDF mỗi lần Lưu hoặc mỗi lần Export. Muốn chọn CV editor trực tiếp trong popup ứng tuyển cần một hạng mục tích hợp tiếp theo: xuất thành file/snapshot được profile-service đăng ký và trả resumeId hợp lệ; phải chốt contract riêng với application/matching, không gửi đại editor ID vào API hiện tại.

## 12. Tổ chức code đề xuất

```text
src/features/cv/
  components/
    cv-management-page.tsx              # thêm nhóm CV editor
    editor/
      cv-editor-page.tsx
      cv-editor-toolbar.tsx
      cv-editor-canvas.tsx
      cv-design-panel.tsx
      cv-section-panel.tsx
      cv-editor-preview-dialog.tsx
      cv-conflict-dialog.tsx
  editor/
    extensions/                        # root + 4 node, schema/ràng buộc
    commands.ts                        # add/remove/move/design/locale
    editor-store.ts                    # Zustand scoped theo phiên
    draft-recovery.ts                  # sessionStorage, không token
    translations.ts                    # chỉ tiêu đề mục lớn, tách locale ứng dụng
  hooks/
    use-cv-documents.ts
    use-cv-editor-session.ts
  services/
    cv-documents.ts                    # API client, không fetch trực tiếp
  schemas/
    cv-editor.ts                       # local + request/response validation
  query-keys.ts                        # thêm keys user + document
  types.ts                             # alias/re-export generated DTO
  index.ts                             # public API

src/lib/cv-document/
  renderer.ts                          # serializer HTML thuần, dùng ở browser/server
  document.css
  schema-rules.ts                      # allowlist/rules dùng chung trong repo

src/server/bff/candidate/
  cv-documents.ts                       # adapter/proxy theo pattern hiện có
src/server/cv-pdf/
  export-cv-pdf.ts                      # Node-only Chromium, asset resolution

src/mocks/fixtures/
  cv-editor.ts                          # 6 mẫu + documents + scenarios

contracts/examples/
  cv-editor-*.json                      # hợp lệ theo OpenAPI đã chốt

src/app/(candidate)/candidate/cv/editor/[id]/page.tsx
```

Tên file/module là định hướng, không bắt chia sẵn mọi component nhỏ. Chỉ tạo file khi có trách nhiệm thực tế. Không tạo `features/cv/mocks`, không để UI đọc `DATA_MODE`. Khi triển khai đã tách `CV_EDITOR_DATA_MODE` ở server, mặc định `mock`, để editor xem thử độc lập với luồng CV upload đang dùng `PROFILE_DATA_MODE`. Nhánh `real` của editor hiện trả 503 rõ ràng cho đến khi BE sẵn sàng.

Mock có state trong `globalThis`, phân quyền theo user, simulate version conflict và mutation thực sự. Restart dev reset mock là chấp nhận được; real phải bền vững trong MongoDB. Seed fixture dùng ID/thời gian cố định, không random khiến test chập chờn.

## 13. Thư viện đề xuất

Không có thư viện “tốt nhất” cho mọi editor; bộ dưới đây phù hợp yêu cầu này và tận dụng phần lớn dependency đang có. Chưa cài thêm gì trong task lập tài liệu. Khi triển khai cần chốt việc thêm dependency theo quy tắc repo.

| Thư viện | Quyết định | Dùng để làm gì |
| --- | --- | --- |
| `zustand` hiện có | Giữ | Phiên editor/UI/snapshot đã lưu |
| `@tiptap/core`, `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit` | Đề xuất thêm, cùng một dòng version tương thích | Engine, React binding, transaction và formatting/history |
| `@tiptap/extension-text-style` | Đề xuất thêm | TextStyleKit cho font family/size/color; chỉ bật phần dùng |
| `@tiptap/extension-text-align` | Đề xuất thêm | Trái/giữa/phải/đều theo paragraph |
| `@tiptap/extension-placeholder` | Đề xuất thêm nếu dùng extension placeholder | Gợi ý khi field trống, không lưu thành text |
| `@tiptap/extension-document` | Chỉ thêm trực tiếp nếu custom root cần import package này | Root schema CV; không đồng thời đăng ký Document mặc định trùng tên |
| `zod` hiện có | Giữ | Validation local, BFF, response adapter |
| `@tanstack/react-query` hiện có | Giữ | List/catalog/detail ban đầu và mutation lifecycle |
| `openapi-fetch` hiện có | Giữ | Generated contract client qua BFF |
| Base UI + Lucide + Tailwind hiện có | Giữ | Dialog, dropdown, drawer, toolbar có a11y |
| Native Tiptap drag + nút Lên/Xuống | Ưu tiên trước | Một luồng move thống nhất, không lồng hai hệ drag |
| `@dnd-kit/core` hiện có | Chỉ dùng nếu spike xác nhận cần cho panel, không bọc canvas tùy tiện | Kéo từ panel nếu native drag không đủ |
| `playwright` runtime | Đề xuất thêm ở dependencies server nếu chọn BFF PDF | Chromium export; `@playwright/test` dev dependency không thay thế runtime production |
| Vitest + Playwright Test hiện có | Giữ | Unit và E2E |
| Zundo, Redux, Yjs, html2canvas/jsPDF mới, cropper, color picker phức tạp | Không thêm ở bản đầu | Không cần cho phạm vi đã chốt |

Theo tài liệu Tiptap hiện tại, StarterKit 3.x đã có B/I/U, list và undo/redo; TextStyleKit cung cấp font/size/color và các chức năng style liên quan. Không cài thêm extension Underline hoặc history trùng với StarterKit. [StarterKit](https://tiptap.dev/docs/editor/extensions/functionality/starterkit), [TextStyleKit](https://tiptap.dev/docs/editor/extensions/functionality/text-style-kit). Căn lề dùng extension riêng, chỉ enable node đúng scope. [TextAlign](https://tiptap.dev/docs/editor/extensions/functionality/textalign).

Khi cấu hình StarterKit, tắt Document mặc định để thay bằng root CV và tắt các loại không thuộc schema như Heading, Blockquote, CodeBlock, Code, Strike, Link, HorizontalRule, TrailingNode. Heading CV dùng `cvField` có vai trò heading, không phải heading tự do. Đặc biệt không để extension tự thêm paragraph cuối root làm lệch grammar `cvHeader cvSection*`. Đối chiếu tên option theo release thực sự cài ở M0.

Trước khi cài: kiểm tra peer dependencies với React 19.3/Next 16.4 đang khóa trong repo, chạy spike và khóa tất cả package `@tiptap/*` về cùng release đã kiểm tra. Không lấy hướng dẫn Tiptap v2 áp dụng nguyên vào v3. Font đề xuất: giữ Inter đang có, thêm một sans và một serif nếu cần; chọn các font thực sự có bộ glyph và asset để FE/server cùng dùng, không mở danh sách hàng chục font hệ thống chưa kiểm thử.

## 14. Thứ tự triển khai FE trước, BE làm song song

### M0 — Chốt contract và spike hai rủi ro

- [ ] FE/BE thống nhất: namespace mới, schema JSON, locale, giới hạn, ownership, expectedVersion và lỗi.
- [ ] Chốt PDF ở Node BFF và thử chạy Chromium/font ở môi trường đích. Đây là dependency hạ tầng phải biết sớm.
- [x] Chốt bổ sung Tiptap/runtime PDF; các package Tiptap khóa cùng phiên bản.
- [x] Một Tiptap root có header + nhiều mục, gõ/format/đổi root attrs/move/undo và paste. Kiểm tra composition tiếng Việt bằng Chromium CDP; bàn phím IME từng hệ điều hành cần review thêm trên máy sử dụng.
- [x] Renderer/PDF thực có dấu tiếng Việt và ảnh; kiểm thử Unicode mapping và nhiều trang.
- [x] Cập nhật `contracts/openapi.yaml` + examples hợp lệ → `contract:lint` → `gen:api`. Không sửa tay generated types.

**Đầu ra:** contract và một cấu trúc chạy được đã kiểm chứng; chưa xây sáu màn UI rồi mới thử history/PDF.

### M1 — Service, mock có trạng thái và danh sách CV editor

- [x] Fixture catalog 6 mẫu và seed có chữ sẵn, không cần profile API để tạo.
- [x] Mock create/list/get/save/duplicate/delete/upload với ownership, version và replay key.
- [x] Service/hooks qua API client, schema validation, query key theo user.
- [x] Route editor có guard; card trong CV của tôi mở lại được, reload còn document trong phiên mock.
- [x] Loading/empty/error/retry cho catalog/list/open.

**Đầu ra:** tạo → mở → sửa một field cơ bản → lưu → trở về danh sách → mở lại. Chạy được bằng `npm run dev` với mock tích hợp.

### M2 — Chỉnh trực tiếp và toolbar

- [x] Chuyển nội dung từ form cũ sang Tiptap NodeViews, không duy trì form và Tiptap đồng bộ hai chiều.
- [x] Đủ B/I/U, font, size, màu, list và căn lề.
- [x] Quy tắc trường một dòng/`desc` nhiều dòng, paste, selection, keyboard; dùng composition của ProseMirror, không tự xử lý từng phím IME.
- [x] Undo/redo chung, giữ history sau Lưu; ghi trong lúc gõ không mất chữ.
- [x] Network test chứng minh không có request CV khi soạn thảo.

**Đầu ra:** editor inline đầy đủ cho một template chuẩn.

### M3 — Mục/item, thiết kế, sáu mẫu, ngôn ngữ và preview

- [x] Thêm/xóa/lên/xuống mục/item; drag handle dùng chung command.
- [x] Layout mục nhỏ Học vấn/Kinh nghiệm có thời gian bên trái, head/subhead/desc bên phải; + Thêm chèn cả nhóm field, xóa/move cả nhóm, không có builder field tự do.
- [x] Thiết kế & Font global, xử lý explicit text overrides rõ ràng.
- [x] Sáu mẫu dùng cùng schema, chỉ chọn khi tạo; editor không có nút/command đổi mẫu và PUT từ chối thay templateId.
- [x] Dictionary chỉ cho tiêu đề mục lớn; đổi locale giữ nguyên mọi field thời gian/head/subhead/desc của mục nhỏ.
- [x] Preview local và mobile drawer/zoom/keyboard.

**Đầu ra:** đủ các thao tác editor trong task, trừ IO ảnh/PDF và tình huống lỗi sâu.

### M4 — Lưu chắc chắn, conflict và phục hồi

- [x] CAS mock giống BE, hai tab version conflict.
- [x] Unknown-save đối chiếu GET, không retry PUT tự động.
- [x] Giữ nội dung local khi request lỗi, draft recovery theo user/document, cảnh báo rời trang. Session/CSRF dùng cơ chế chung hiện có; không làm chế độ offline-first.
- [x] Đổi tên từ list, duplicate saved/local và delete stale version.
- [x] Không refetch âm thầm đè document; query key và backup tách theo user.

**Đầu ra:** không mất nội dung khi lỗi mạng/nhiều tab; không có nút ghi đè nguy hiểm.

### M5 — Ảnh và PDF end-to-end bằng mock

- [x] Upload ảnh thực qua mock media, asset reference, undo/thay ảnh và kiểm tra file lỗi.
- [x] BFF PDF dùng renderer thật; chỉ nhận ID+expectedVersion.
- [x] Lưu và tải PDF khi dirty, export sạch không PUT thừa.
- [x] Font Inter đóng gói, multi-page, item dài, ảnh và Unicode mapping; không có toolbar/placeholder trong PDF. Font bổ sung và glyph Nhật/Trung cần nghiệm thu trên host production.
- [x] Kiểm tra viewport 375/768/1280/1920px không tràn ngang; đã xem ảnh editor desktop/mobile. Preview và PDF dùng chung renderer.

**Đầu ra:** toàn feature chạy độc lập với BE thật, nhưng ghi rõ mock chưa phải lưu MongoDB.

### M6 — Nối BE thật và nghiệm thu

- [ ] BE triển khai các endpoint 1–8 theo contract, MongoDB CAS/index và media ownership.
- [ ] Adapter BFF unwrap/map response theo Swagger upstream; không sửa UI để vá lệch mock/real.
- [ ] Nối nhánh real của `CV_EDITOR_DATA_MODE` với cấu hình profile-service ở server, không thêm `NEXT_PUBLIC_*` backend URL.
- [ ] Test tài khoản thật: tạo/lưu/reload/mở tab khác/đổi tên/duplicate/delete/upload/export.
- [ ] Khởi động lại profile-service vẫn đọc được CV đã lưu; xác minh dữ liệu thực sự ở MongoDB.
- [ ] Không regress upload CV, default CV, application picker và matching đang dùng `/cvs`.
- [ ] Gỡ đường gọi mock cũ `/cv` khỏi editor mới; cập nhật tài liệu trạng thái và đánh dấu deprecation endpoint cũ nếu còn consumer.

**Đầu ra:** nghiệm thu real riêng. “Mock pass” không đồng nghĩa BE đã chạy đúng.

BE có thể bắt đầu ngay sau M0 và làm song song M1–M5. FE không cần đợi MongoDB/API thật để triển khai tương tác. Không ước lượng số ngày cố định trước spike; dùng các milestone có đầu ra kiểm chứng được để tránh hứa thiếu phần history/PDF.

## 15. Ma trận tình huống và test bắt buộc

| Nhóm | Tình huống phải kiểm tra | Kết quả mong đợi |
| --- | --- | --- |
| Auth | Guest mở editor / role khác / user B dùng ID user A | Login hoặc 403/404 đúng lớp, không lộ CV |
| Create | Click đôi, timeout rồi retry, cùng key khác payload | Một CV hoặc lỗi key rõ ràng |
| Seed | Cả 6 mẫu, locale được bật | Có chữ mẫu; không phụ thuộc profile đầy đủ |
| Edit | IME tiếng Việt, paste Word/web, chọn chữ rồi mở font/color | Không mất chữ/selection, giữ định dạng được phép |
| Format | B/I/U, font/size/màu, list/căn lề | Persist/reopen đúng, không có request khi thao tác |
| Structure | Xóa mục/item, thêm mới, reorder bằng nút/drag | ID/thứ tự đúng, undo trả nguyên nội dung |
| Mục nhỏ cố định | Thêm hai mục nhỏ Học vấn 2020–2025 và 2026–Nay, sửa từng field, xóa/move một mục nhỏ | Mỗi mục nhỏ có đủ bộ field độc lập; không lẫn thời gian/trường/chuyên ngành/mô tả giữa hai mục nhỏ |
| History | Gõ → format → thêm mục nhỏ → move → design → đổi tiêu đề mục lớn theo locale → undo/redo | Một dòng lịch sử thống nhất, không gọi server |
| Dirty | Gõ rồi undo về snapshot, đổi zoom/chọn text | Dirty đúng; UI-only không dirty |
| Save | Vẫn gõ khi PUT đang chạy, save xong rồi undo | Không đè chữ mới; baseline/version chính xác |
| Conflict | Hai tab cùng v7, A lưu trước B | B 409; giữ local; tạo bản mới/nạp lại theo lựa chọn |
| Unknown | Server ghi xong nhưng response mất | GET đối chiếu; không tạo thêm ghi đè |
| Locale | Đổi ngôn ngữ trong Thiết kế & Font, custom heading | Tiêu đề mục lớn auto và nhãn contact field trong basics đổi; mọi giá trị field và placeholder giữ nguyên |
| Template cố định | PUT thay templateId, mở/lưu lại CV | 422 khi thay templateId; editor không có nút/command đổi mẫu |
| Preview | Mở khi dirty, đóng và quay lại caret | Preview mới nhất, không HTTP, không sửa dirty/history |
| Recovery | Reload có draft, draft base cũ, storage hết quota | Có lựa chọn phục hồi, không đè bản server mới |
| Upload | File sai MIME/chữ ký, quá lớn/pixel bomb, khác owner, hủy/thử lại | Không nhận ảnh không hợp lệ hoặc URL tùy ý |
| PDF | Dirty, clean, v cũ, ảnh/font lỗi, item >1 trang | Đúng snapshot hoặc lỗi rõ, không xuất bản cũ âm thầm |
| List | Empty/error từng nguồn, rename/duplicate/delete stale | CV editor có trong CV của tôi, không lẫn resume file |
| Persistence | Restart BE thật rồi mở lại | Nội dung/định dạng/version giữ đúng |
| Regression | Upload/default/delete CV file, application và matching | API và kiểu dữ liệu cũ không bị thay đổi |

Unit tập trung vào schema, command/history, dirty/save reconciliation, version conflict và adapter; không snapshot từng class Tailwind. E2E kiểm tra các luồng người dùng, dùng network counter sau khi editor đã tải để assert **0 request CV** trong gõ/format/reorder/undo/preview/đổi ngôn ngữ tiêu đề mục lớn. Bỏ qua asset tĩnh, không bỏ qua API write.

Kiểm thử race ở BE phải gửi **hai PUT đồng thời cùng expectedVersion**, kiểm tra chỉ một 200, một 409, version tăng đúng một và content là một snapshot nguyên vẹn. Kiểm tra sequential hai request chưa đủ chứng minh atomicity.

Các lệnh trong đợt triển khai:

```powershell
npm.cmd run contract:lint
npm.cmd run gen:api
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
npm.cmd run test:e2e -- tests/e2e/cv-editor.spec.ts
npm.cmd run build
```

Tên test mới ở trên là đề xuất, chưa phải file đã tồn tại. Không cần chạy build/E2E chỉ để tạo tài liệu plan; các lệnh là cổng nghiệm thu khi thực sự triển khai feature.

## 16. Checklist bàn giao gọn cho BE

Phần này có thể gửi cho đội BE kèm các mục 5, 8 và 9 của cùng tài liệu.

- [ ] Xác nhận CV editor nằm ở profile-service + MongoDB `cv_documents`, độc lập CV file hiện tại.
- [ ] Chốt DTO `CvEditorDocument`, `CvEditorContent`, `CvDocumentSummary`, catalog, create/save/duplicate request và asset.
- [ ] Implement endpoint 1–8; endpoint 9 do FE/BFF sở hữu, không yêu cầu BE render Java.
- [ ] Response upstream có envelope nhất quán, có Swagger + ví dụ success/error, BFF unwrap.
- [ ] Không nhận ownerId từ client; GET/PUT/DELETE/duplicate/upload kiểm tra ownership.
- [ ] PUT bắt buộc full content + expectedVersion; compare-and-swap trong DB, không read-then-save dễ race.
- [ ] Version bắt đầu 1/tăng sau ghi; conflict 409 không ghi dở, không auto upsert.
- [ ] Unique key chống create/duplicate trùng và quy tắc replay đã thống nhất.
- [ ] Validation JSON đúng node/mark/attr/grammar/giới hạn; không nhận arbitrary HTML/CSS/base64.
- [ ] Upload trả asset ID + metadata, không tự sửa content, không tăng version.
- [ ] Locale/template allowlist và seed JSON cùng version đã chốt với FE.
- [ ] Locale chỉ áp dụng tiêu đề mục lớn; dùng chung nội dung seed mục nhỏ. PUT không cho đổi templateId và validate bộ field item cố định theo loại mục lớn.
- [ ] GET list trả summary + PageMeta, không trả cả document của mọi CV.
- [ ] Timestamps UTC server; 204 không body; chuẩn hóa lỗi như bảng.
- [ ] Test hai tab thực sự đồng thời, restart persistence, asset owner và ID không thuộc user.
- [ ] Giữ nguyên `/cvs`, `/cvs/{id}`, default CV và hợp đồng resume của application-service.

## 17. Định nghĩa hoàn thành

Feature chỉ hoàn thành khi người dùng candidate có thể chọn một trong sáu mẫu có chữ sẵn lúc tạo, chỉnh trực tiếp đủ định dạng, tổ chức mục lớn/mục nhỏ với bộ field cố định, đổi thiết kế và ngôn ngữ tiêu đề mục lớn, undo/redo, preview, lưu và mở lại từ CV của tôi, dùng ảnh và tải PDF; các thao tác local không phát sinh API chỉnh sửa. Không yêu cầu đổi mẫu trong editor.

Ngoài happy path phải có conflict không mất chữ, timeout không ghi đè, session/ownership đúng, PDF nhiều trang đọc được và dữ liệu còn sau restart BE thật. Typecheck/lint/test/build và E2E liên quan phải pass. Ghi kết quả mock và real tách biệt trong `docs/project-status.md`.

**Các đánh đổi có chủ đích của bản đầu:** một luồng bố cục dọc cho sáu skin mẫu; preview chưa cam kết vạch ngắt trang giống PDF từng pixel; mẫu cố định sau khi tạo, đổi ngôn ngữ chỉ đổi tiêu đề mục lớn và giữ nguyên mọi nội dung mục nhỏ; CV editor chưa tự trở thành resume file để ứng tuyển. Các giới hạn này cần giữ rõ khi nhận task triển khai, không che bằng nút hoặc thông báo thành công giả.
