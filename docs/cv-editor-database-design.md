# Thiết kế cơ sở dữ liệu CV Editor

Đi kèm [hợp đồng API](cv-editor-backend-handoff.md). Đây là bản tách riêng phần thiết kế DB để dễ mở và gửi cho backend.

Hiện dùng **ba collection** trong database profile-service: `cv_templates`, `cv_documents`, `cv_assets`. Giữ nguyên collection `resumes` của CV file. Sáu mẫu được thêm vào `cv_templates` từ file seed khi backend khởi động bằng `$setOnInsert`; API đọc mẫu từ database, không ghi đè mẫu đã có. Chi tiết triển khai và nghiệm thu: [cv-editor-api-integration.md](cv-editor-api-integration.md).

## 1. Collection `cv_documents` — một bản ghi là một CV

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

## 2. Collection `cv_assets` — metadata ảnh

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

## 3. Các trường nội bộ không trả ra FE

Không trả `ownerId`, `creation`, `deletedAt`, storageKey hoặc resourceType trong DocumentDTO/AssetDTO. Không nhận các trường này khi PUT. Response vẫn đúng cấu trúc API ở mục 2 và 3.8; đây là thiết kế lưu trữ nội bộ, không đổi payload FE.

## 4. BE có cần quan tâm `content` không?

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
