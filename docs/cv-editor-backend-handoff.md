# Hợp đồng API CV mẫu — giao cho backend

**Mục tiêu:** profile-service lưu CV dạng JSON trong MongoDB để nối với editor FE hiện tại. Giữ riêng API `/cvs` đang quản lý file PDF/DOCX.

**Đã nối API thật ngày 07/12/2026:** template hiện nằm trong collection `cv_templates`, seed chỉ thêm mẫu còn thiếu. Xem [hướng review tích hợp](cv-editor-api-integration.md) cho khác biệt so với bản thiết kế ban đầu bên dưới.

**File dùng kèm:** [request/response đầy đủ](cv-editor-backend-examples.json), [6 mẫu seed và nhãn ngôn ngữ](cv-editor-template-seeds.json), [OpenAPI](../contracts/cv-editor.json).

## 1. Quy ước chung

- Các API BE bên dưới bắt đầu bằng `/api/v1`. BFF gọi qua gateway; browser gọi `/api/bff`.
- Header BE: `Authorization: Bearer <token>`. Chỉ `ROLE_CANDIDATE`; owner lấy từ token, không nhận từ body.
- JSON thành công từ Java: `{ "success": true, "data": DTO }`. BFF bỏ lớp bọc, FE nhận DTO trực tiếp. Các response bên dưới mô tả **DTO trong data**.
- `204` không có body. Ảnh/PDF trả bytes, không bọc JSON.
- ID CV là Mongo ObjectId chuỗi 24 ký tự hex. ID node trong content là UUID. Thời gian ISO 8601 UTC.
- Không tồn tại hoặc khác owner: `404`. Chưa đăng nhập: `401`. Sai role: `403`.

## 2. Response dùng chung: DocumentDTO

POST tạo, GET chi tiết, PUT lưu và POST nhân bản đều trả đủ các trường sau:

| Trường | Kiểu | Ý nghĩa |
| --- | --- | --- |
| id | string | ID CV, 24 ký tự hex |
| version | integer ≥1 | Phiên bản chống ghi đè |
| schemaVersion | integer, luôn 1 | Phiên bản cấu trúc JSON |
| title | string | Tên CV |
| content | object | Toàn bộ cây JSON Tiptap |
| assets | array | Metadata ảnh được content tham chiếu; không có ảnh trả `[]` |
| createdAt | string date-time | Ngày tạo |
| updatedAt | string date-time | Ngày lưu gần nhất |

**Content** trong tài liệu này là object `document.content` trong [file ví dụ](cv-editor-backend-examples.json), không phải chuỗi HTML. Các body đầy đủ có sẵn trong file này để copy; không cần tự dựng cây JSON.

**Phân công content:** FE gửi cả content khi Lưu hoặc tạo từ nội dung local. BE kiểm tra hợp lệ rồi lưu nguyên object, không tự dựng giao diện hoặc tách học vấn/kinh nghiệm thành bảng riêng. Riêng tạo từ mẫu, FE chỉ gửi templateId nên BE phải lấy content ban đầu từ file seed. Xem mục 8.4.

## 3. API BE cần làm

### 3.1 GET `/api/v1/cv-templates`

**Mục tiêu:** hiển thị danh sách sáu mẫu ở trang Mẫu CV.

**Request:** không body, không query.

**Response 200 — CatalogDTO:**

```json
{
  "schemaVersion": 1,
  "items": [
    {
      "id": "modern-1",
      "name": "Chuyên nghiệp tối",
      "previewAssetKey": "cv/modern-1",
      "supportedLocales": ["vi", "en", "ja", "zh"],
      "defaultDesign": {
        "fontFamily": "Inter", "fontSizePx": 13,
        "lineHeight": 1.5, "accentColor": "#FF9100", "sectionSpacingPx": 24
      }
    }
  ]
}
```

Ví dụ trên rút còn một item; thực tế trả đủ `modern-1` đến `modern-6`. Dùng nguyên `catalog` trong file seed gửi kèm. Catalog không trả content mẫu.

### 3.2 POST `/api/v1/cv-documents`

**Mục tiêu:** tạo CV khi bấm Dùng mẫu, hoặc tạo CV mới để giữ nội dung local khi xảy ra xung đột.

**Request A — tạo từ mẫu:**

```json
{
  "clientRequestId": "894a0cf8-0a50-4e92-a0cf-46bbac1dbcc6",
  "title": "CV của tôi",
  "source": { "kind": "template", "templateId": "modern-5", "locale": "vi" }
}
```

**Request B — tạo từ nội dung local:**

| Trường | Giá trị |
| --- | --- |
| clientRequestId | UUID mới |
| title | Tên CV |
| source.kind | `content` |
| source.schemaVersion | `1` |
| source.content | Toàn bộ Content local |

Body JSON đầy đủ: `createFromContent` trong file ví dụ.

**Response:** `201 + DocumentDTO`, version ban đầu = 1. Retry cùng yêu cầu thành công trước đó: `200 + DocumentDTO`, giữ cùng id.

**Check/xử lý:**

- Title trim, dài 1–150; clientRequestId là UUID; templateId thuộc sáu mẫu, locale thuộc `vi/en/ja/zh`.
- Nhánh template: clone `seeds[templateId]`, cấp UUID mới cho node, đặt locale; đổi heading auto theo `sectionLabels` trong bundle. Không dịch đoạn nội dung mẫu.
- Nhánh content: validate cây JSON và ownership mọi asset được tham chiếu.
- Unique key bền vững `(ownerId, clientRequestId)`: cùng key + cùng thao tác/payload trả lại CV đã tạo; cùng key + payload khác trả `409 CV_REQUEST_KEY_REUSED`. Hai request đồng thời không được tạo hai CV.
- Không yêu cầu expectedVersion vì đang tạo CV mới.

### 3.3 GET `/api/v1/cv-documents?page=1&pageSize=20`

**Mục tiêu:** hiển thị danh sách CV đã tạo từ mẫu tại trang CV của tôi.

**Request:** query `page` nguyên ≥1, mặc định 1; `pageSize` nguyên 1–100, mặc định 20. Không body.

**Response 200 — ListDTO:**

```json
{
  "items": [
    {
      "id": "507f1f77bcf86cd799439011", "source": "editor",
      "title": "CV Frontend", "templateId": "modern-2", "locale": "vi",
      "version": 7, "createdAt": "2026-12-06T07:00:00.000Z",
      "updatedAt": "2026-12-06T08:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "totalItems": 1, "totalPages": 1 }
}
```

**Check/xử lý:** chỉ lấy CV editor của owner, sort `updatedAt DESC, _id DESC`. Không trộn file CV `/cvs`; không trả content trong list. Rỗng trả items `[]`, totalItems/totalPages = 0. Trang vượt tổng số trang trả items rỗng.

### 3.4 GET `/api/v1/cv-documents/{id}`

**Mục tiêu:** mở CV để chỉnh sửa; đọc lại trạng thái sau lần lưu mất response.

**Request:** id trên path; không body.

**Response:** `200 + DocumentDTO`.

**Check/xử lý:** kiểm tra owner; assets chỉ gồm ảnh được content tham chiếu, có URL đọc được. Không tăng version, không thay updatedAt, không áp lại seed/bố cục mặc định.

### 3.5 PUT `/api/v1/cv-documents/{id}`

**Mục tiêu:** lưu toàn bộ CV; đồng thời phục vụ đổi tên, ngôn ngữ, thiết kế và bố cục.

**Request JSON:**

| Trường bắt buộc | Kiểu / giá trị |
| --- | --- |
| expectedVersion | Integer ≥1, version FE đang giữ |
| schemaVersion | `1` |
| title | String trim, 1–150 ký tự |
| content | Toàn bộ Content đang chỉnh |

Body đầy đủ: `save` trong file ví dụ. Không gửi ownerId, assets, createdAt, updatedAt hoặc version mới.

**Response:** `200 + DocumentDTO`, version tăng đúng 1, updatedAt mới.

**Check/xử lý:**

- Validate content và ownership ảnh. TemplateId phải giữ nguyên; thay mẫu trả `422 CV_TEMPLATE_IMMUTABLE`.
- Cập nhật **nguyên tử** theo `_id + ownerId + version=expectedVersion`, thay title/content và tăng version.
- Không match: CV không thuộc owner/không có →404; có nhưng version khác →409, không ghi gì.
- Không thực hiện kiểu đọc version rồi save vô điều kiện.

Ví dụ: hai tab cùng version 7; tab A lưu thành 8, tab B gửi 7 phải nhận 409. FE không tự ghi đè.

### 3.6 DELETE `/api/v1/cv-documents/{id}?expectedVersion=7`

**Mục tiêu:** xóa CV đã tạo.

**Request:** id trên path; expectedVersion nguyên ≥1 trên query; không body.

**Response:** `204`, không body.

**Check/xử lý:** đánh dấu xóa nguyên tử theo `_id + ownerId + expectedVersion` và chưa bị xóa, theo thiết kế deletedAt ở mục 8. Không có/sai owner/đã xóa →404; lệch version →409. Không xóa file CV `/cvs` và không xóa ảnh còn được CV khác dùng.

### 3.7 POST `/api/v1/cv-documents/{id}/duplicate`

**Mục tiêu:** nhân bản CV **đã lưu** từ danh sách CV của tôi.

**Request:**

```json
{
  "expectedVersion": 7,
  "clientRequestId": "d1de029a-ffed-44b6-a487-c66334866a17",
  "title": "CV Frontend - bản sao"
}
```

**Response:** `201 + DocumentDTO`, id mới, version=1. Retry hợp lệ trả 200 và cùng id đã tạo.

**Check/xử lý:** owner sở hữu CV nguồn, version nguồn khớp; không khớp trả409. Clone đúng snapshot đó, không sửa CV nguồn. Dùng chung cơ chế chống tạo trùng ở API tạo; nhận diện replay thành công trước khi so lại version nguồn. Ảnh cùng owner được dùng lại trong CV mới.

### 3.8 POST `/api/v1/cv-documents/{id}/assets/avatar`

**Mục tiêu:** upload ảnh mới để người dùng đặt vào CV.

**Request:** `multipart/form-data`, một field `file` chứa bytes ảnh. Không gửi JSON/Base64; không gửi expectedVersion.

**Response 201 — AssetDTO:**

```json
{
  "id": "avatar_abc123",
  "url": "/api/bff/cv-documents/507f1f77bcf86cd799439011/media/avatar_abc123",
  "mimeType": "image/webp", "width": 800, "height": 1000, "sizeBytes": 82431
}
```

`url` trên là URL FE nhận sau BFF ánh xạ. BE chỉ cần trả metadata/đường dẫn ảnh riêng tư để BFF xử lý, không cần biết hostname FE.

**Check/xử lý:**

- CV đích thuộc owner. File không rỗng, JPEG/PNG/WebP, ≤2 MiB; kiểm tra chữ ký/giải mã, từ chối ảnh hỏng hoặc >16 triệu pixel.
- Giữ tỷ lệ và vùng ảnh nguồn để crop lại; không cắt vuông mất ảnh trước khi lưu. Có thể chuẩn hóa WebP qua storage adapter.
- Chỉ lưu asset, **không sửa content hoặc tăng version CV**. FE gắn avatarAssetId/frame local; bấm Lưu mới PUT.
- Asset thuộc owner, id dài ≤100 ký tự; width/height/sizeBytes là số nguyên dương.

### 3.9 GET `/api/v1/cv-documents/{id}/media/{assetId}`

**Mục tiêu:** đọc ảnh riêng tư để hiển thị editor/preview và xuất PDF.

**Request:** id, assetId trên path; Bearer token; không body.

**Response:** `200 + bytes ảnh`, `Content-Type` đúng MIME, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`.

**Check/xử lý:** document và asset cùng thuộc owner. Cho phép ảnh cùng owner dùng trong bản sao và ảnh vừa upload chưa Lưu. Không có/sai owner trả404. Không trả URL public lâu dài.

**Cần chốt thêm contract:** mock FE đã dùng URL media nhưng OpenAPI chưa khai báo path này. BE và FE thống nhất endpoint trên, FE bổ sung OpenAPI/types và proxy `/api/bff/.../media/...` trước khi nối real.

## 4. API xuất PDF — BFF xử lý, Java không phải làm renderer

**POST** `/api/bff/cv-documents/{id}/export-pdf`

**Mục tiêu:** tải PDF từ đúng phiên bản CV đã lưu.

**Request:**

```json
{ "expectedVersion": 7 }
```

**Response 200:** bytes PDF, `Content-Type: application/pdf`, `Content-Disposition: attachment`, `X-CV-Version: 7`, `Cache-Control: private, no-store`.

**Luồng:** FE lưu trước nếu có thay đổi → BFF GET document từ BE → kiểm tra version → đọc bytes ảnh qua API media → dùng renderer Chromium/CSS hiện có. Version khác trả409; renderer lỗi trả503 `CV_PDF_UNAVAILABLE`. Không tăng version, không tự upload PDF vào `/cvs`.

BE chỉ cần GET document và GET media hoạt động. Không thêm API Java render PDF trong phạm vi này.

## 5. Check content khi tạo/lưu

- Chỉ `schemaVersion=1`; JSON request ≤1 MiB; ≤10.000 node, sâu ≤20, ≤100.000 ký tự, ≤20 section, ≤200 item, mỗi section ≤50 item.
- Cây một cột: `doc → cvColumn(main)`; hai cột: `left,right` hoặc `top,left,right`. Cột chứa cvHeader/cvAvatar/cvSection. Đúng một Danh thiếp, tối đa một ảnh.
- Mỗi node cv* có UUID không trùng trong document. Mỗi kind section chỉ một lần, trừ custom. Section có heading rồi đến các item.
- Item giữ nguyên bộ field, kể cả field trống:

| kind | Các key của item |
| --- | --- |
| basics | dateOfBirth, gender, phone, email, website, address; đúng một item |
| summary, custom | desc |
| skills, languages | head, desc |
| education, experience, projects, certificates, activities, awards | timeStart, timeEnd, head, subhead, desc |

- Content chỉ dùng node/mark được OpenAPI cho phép; không nhận HTML/JS/CSS tùy ý. Ngày, email, phone trong CV là văn bản; không áp DTO hồ sơ cá nhân lên chúng.
- Font: Inter/Arial/Georgia; cỡ toàn CV 9–36px; lineHeight 1–2; sectionSpacing 8–32px; màu `#RRGGBB`.
- layout.leftWidthPercent 25–75. Frame ảnh: widthPercent 40–100, scale 1–3, positionX/Y 0–100, giữ số thập phân.
- Tham chiếu ảnh phải thuộc owner; không tin URL/owner do client gửi. Không ghi lại seed khi GET hoặc PUT.

Chi tiết allowlist/ngữ pháp: `contracts/cv-editor.json` và validator `src/lib/cv-document/model.ts`. Dùng sáu seed đã gửi để tránh dựng sai cấu trúc.

## 6. Response lỗi

Không bọc success/data cho lỗi:

```json
{
  "error": {
    "code": "CV_VERSION_CONFLICT",
    "message": "CV đã thay đổi ở phiên khác.",
    "details": {
      "documentId": "507f1f77bcf86cd799439011",
      "expectedVersion": 7,
      "currentVersion": 8
    }
  }
}
```

| HTTP | code | Khi nào |
| --- | --- | --- |
| 401 | UNAUTHENTICATED / SESSION_EXPIRED | Thiếu/hết phiên; BFF normalize UNAUTHORIZED của Java nếu cần |
| 403 | FORBIDDEN | Sai role |
| 404 | CV_DOCUMENT_NOT_FOUND | Không có CV/asset hoặc sai owner |
| 409 | CV_VERSION_CONFLICT | Version không khớp |
| 409 | CV_REQUEST_KEY_REUSED | Cùng khóa tạo trùng nhưng khác payload |
| 413 | PAYLOAD_TOO_LARGE | JSON quá 1 MiB |
| 422 | VALIDATION_FAILED | Request/content/version không hợp lệ |
| 422 | CV_TEMPLATE_IMMUTABLE | PUT đổi templateId |
| 422 | CV_ASSET_INVALID | File/asset không hợp lệ |
| 503 | SERVICE_UNAVAILABLE | DB/storage/service lỗi |

## 7. Phần việc để nối được FE hiện tại

**BE:** triển khai 9 thao tác ở mục 3 trong profile-service; lưu nguyên content ở MongoDB `cv_documents`, ảnh ở storage; chống tạo trùng bằng unique index bền vững; thêm matcher candidate trong SecurityConfig và prefix gateway cho `/api/v1/cv-templates`, `/api/v1/cv-documents`.

**FE/BFF:** nối nhánh real hiện đang trả503, unwrap envelope Java, giữ nguyên mã lỗi/details, bổ sung contract media và nối đọc ảnh/PDF. Browser giữ cookie/CSRF, BFF gửi Bearer đến gateway. Chỉ bật `CV_EDITOR_DATA_MODE=real` sau khi đã nối adapter; đổi env một mình chưa đủ.

**Không cần API cho:** gõ chữ, định dạng, thêm/xóa/kéo item, đổi thiết kế/ngôn ngữ, undo/redo hoặc preview. Các thay đổi này chỉ gửi trong PUT khi Lưu. Không đổi `/cvs`, không thêm rename/change-locale riêng và không dùng editor ID làm resumeId để ứng tuyển.

## 8. Thiết kế cơ sở dữ liệu MongoDB

Thêm **hai collection** trong database profile-service đang dùng. Giữ nguyên collection `resumes` của CV file. Sáu mẫu ban đầu đọc từ file seed JSON, chưa cần collection quản lý template.

### 8.1 Collection `cv_documents` — một bản ghi là một CV

| Trường lưu DB | Kiểu BSON | Bắt buộc | Nguồn / ý nghĩa |
| --- | --- | --- | --- |
| `_id` | ObjectId | Có | BE sinh; trả ra DTO dưới tên `id` dạng string |
| `ownerId` | String | Có | User ID từ token; không nhận từ request body |
| `title` | String | Có | Tên CV đã trim, 1–150 ký tự |
| `schemaVersion` | Integer | Có | Hiện tại luôn 1 |
| `version` | Integer | Có | Khởi tạo 1; mỗi PUT thành công tăng 1 |
| `content` | Document/object | Có | Toàn bộ JSON Tiptap, gồm nội dung, templateId, locale, design, layout và tham chiếu ảnh |
| `creation.clientRequestId` | String UUID | Có | Mã yêu cầu tạo/nhân bản; giữ nguyên sau các lần PUT |
| `creation.requestHash` | String | Có | Hash chuẩn hóa của thao tác, path nguồn và payload tạo, dùng nhận diện retry |
| `creation.operation` | String | Có | Nội bộ: `create-template`, `create-content` hoặc `duplicate` |
| `creation.sourceDocumentId` | ObjectId | Khi duplicate | ID CV nguồn, chỉ để truy vết |
| `createdAt` | Date | Có | BE sinh khi tạo, không đổi khi lưu |
| `updatedAt` | Date | Có | BE cập nhật khi lưu |
| `deletedAt` | Date hoặc null | Có | null khi còn dùng; có ngày khi đã xóa |

`templateId` và `locale` lấy từ `content.attrs`, không lưu lặp ở cấp ngoài. Khi trả list, BE lấy hai giá trị này để dựng SummaryDTO. `assets` trong DocumentDTO được resolve từ các assetId trong content, không cần lưu thêm mảng assets trùng lặp ở record CV.

**Index cần tạo:**

```javascript
db.cv_documents.createIndex(
  { ownerId: 1, deletedAt: 1, updatedAt: -1, _id: -1 },
  { name: "cv_owner_active_updated" }
);
db.cv_documents.createIndex(
  { ownerId: 1, "creation.clientRequestId": 1 },
  { unique: true, name: "cv_owner_creation_request_unique" }
);
```

- GET list luôn lọc `{ownerId, deletedAt: null}`, rồi phân trang/sort.
- PUT dùng điều kiện `{_id, ownerId, deletedAt: null, version: expectedVersion}`, `$set` title/content/updatedAt và `$inc` version. Không ghi lại creation hoặc createdAt.
- DELETE dùng cùng điều kiện, `$set` deletedAt/updatedAt và `$inc` version; trả204. GET sau đó trả404. Không match thì kiểm tra record **chưa xóa** của owner để phân biệt404/409.
- Giữ record đã xóa và creation key để POST retry cũ không tạo lại CV. Nếu key trỏ đến CV đã xóa thì trả404, không insert mới. Bản đầu chưa cần job purge hoặc TTL cho collection này.
- Không cần index riêng cho CAS: `_id` đã có index mặc định, nhưng điều kiện cập nhật vẫn phải kèm owner, version và deletedAt.

### 8.2 Collection `cv_assets` — metadata ảnh

| Trường lưu DB | Kiểu BSON | Bắt buộc | Ý nghĩa |
| --- | --- | --- | --- |
| `_id` | ObjectId | Có | Trả thành AssetDTO.id dạng string; content lưu chuỗi này ở avatarAssetId |
| `ownerId` | String | Có | Chủ sở hữu ảnh, lấy từ token |
| `storageProvider` | String | Có | Ví dụ `CLOUDINARY`, dùng adapter storage hiện có |
| `storageKey` | String | Có | Khóa file/publicId nội bộ, không trả thẳng ra FE |
| `resourceType` | String | Có | Loại resource dùng khi đọc/xóa tại storage, ví dụ image |
| `mimeType` | String | Có | MIME thực tế sau xử lý |
| `width`, `height` | Integer | Có | Kích thước ảnh thực tế, >0 |
| `sizeBytes` | Long | Có | Dung lượng file thực tế, >0 |
| `createdAt` | Date | Có | Thời điểm upload |

Bytes ảnh nằm ở storage, không nằm trong MongoDB. URL của AssetDTO được dựng khi trả response, không lưu cứng hostname FE hoặc URL ký đã hết hạn vào DB. `_id` có index mặc định; lấy metadata theo `_id` và kiểm tra owner.

**Liên kết:** `cv_documents.content → avatarAssetId → cv_assets._id`. Nhiều CV cùng owner có thể tham chiếu cùng một ảnh khi nhân bản. Không ràng buộc ảnh chỉ được dùng với CV đã upload ban đầu; không xóa ảnh ngay khi xóa một CV. Chỉ thu dọn sau khi xác nhận không còn CV đang dùng và đã qua thời gian chờ cho upload chưa Lưu/bản nháp.

### 8.3 Các trường nội bộ không trả ra FE

Không trả `ownerId`, `creation`, `deletedAt`, storageKey hoặc resourceType trong DocumentDTO/AssetDTO. Không nhận các trường này khi PUT. Response vẫn đúng cấu trúc API ở mục 2 và 3.8; đây là thiết kế lưu trữ nội bộ, không đổi payload FE.

### 8.4 BE có cần quan tâm `content` không?

**BE lưu nguyên JSON do FE gửi, nhưng không được bỏ qua validation.** Phân công cụ thể:

| Thao tác | Ai cung cấp content? | BE làm gì? |
| --- | --- | --- |
| Tạo từ mẫu — Request A | BE lấy `seeds[templateId]` từ file mẫu gửi kèm | Clone, đặt locale/nhãn, cấp UUID node rồi lưu |
| Tạo từ nội dung local — Request B | FE gửi toàn bộ `source.content` | Validate và lưu thành một CV mới |
| Lưu CV — PUT | FE gửi toàn bộ `content` đang chỉnh | Validate, kiểm tra ảnh thuộc owner, CAS version rồi thay nguyên content cũ |
| Mở CV — GET | BE đọc content trong MongoDB | Trả nguyên cấu trúc đã lưu cho FE render |

BE **không cần** hiểu CSS từng template, tính vị trí chữ, dịch nội dung hoặc tự chỉnh lại thứ tự các mục. Nhưng BE **phải** kiểm tra các điều kiện ở mục 5 để chặn cây JSON lỗi, dữ liệu quá lớn, node/mark ngoài danh sách và ảnh của người khác.

Trong Java có thể dùng JsonNode cho DTO và BSON Document/Map cho persistence; lưu `content` là object MongoDB, không phải chuỗi JSON hoặc HTML. Giữ đúng kiểu dữ liệu và các field hợp lệ, không tự làm mất marks/font/căn lề/frame. Không tự tạo thuộc tính `_class` bên trong content trả về FE.

**Không lưu riêng từng mục lớn/item/field vào collection khác. Không lưu HTML, CSS, PDF, Base64 ảnh hoặc lịch sử undo trong content.** Một lần PUT chỉ thay toàn bộ content của một CV sau khi version khớp.
