# Môi trường Admin TalentAI

Một bộ source Frontend, lựa chọn Backend bằng cấu hình server. Browser chỉ gọi BFF. URL dùng chung cho Auth và mọi module real của Candidate/Employer; data-mode từng module được giữ nguyên khi chuyển.

## Đang sử dụng: local

Đã khôi phục Gateway8000. Dải TCP động Windows đã về mặc định49152–65535 và WinNAT đã được khởi động lại bằng quyền Administrator, giải phóng exclusion từng chặn8000. Runtime private dùng `GATEWAY_PORT=8000`; kiểm tra `Test-NetConnection localhost -Port 8000`. Frontend vẫn3100. Cổng18000 chỉ là biện pháp tạm của lượt trước, không còn sử dụng.

- Frontend `http://localhost:3100`, Gateway `http://localhost:8000/api/v1`.
- Compose project `talentai-admin-next`, PostgreSQL test riêng; **không chạy Compose root với `.env` Neon của nhóm** để khởi động môi trường này.
- Runtime riêng được lưu local dưới Backend `tmp/admin-runtime-20261201/compose.yml` và `runtime.env`. Đây là cấu hình private đã xác minh, không phải template công khai để nhóm copy credential. Trên máy khác phải chuẩn bị DB test/secret riêng trước khi up.
- Snapshot images2de0d1b và Paymentbaseline; không mặc định chúng khớp HEAD de85f15.

PowerShell Backend (trên máy đã có runtime này):

```powershell
Set-Location 'E:\PBL_Backend\BE_TALENT_AI'
docker info
docker compose --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml config --quiet
docker compose --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml up -d --no-build --wait
docker compose --env-file .\tmp\admin-runtime-20261201\runtime.env -f .\tmp\admin-runtime-20261201\compose.yml ps
```

Kiểm tra đúng project và cả SPRING_DATASOURCE_URL/SPRING_FLYWAY_URL đều trỏ postgres trong container, tuyệt đối không dùng `.env` gốc làm env-file thay thế. Không `down -v`, không xóa volume, không migration trên database chung. Stack cũ `talentai-admin` đã dừng và restart=no để tránh tự bật khi Docker Desktop restart.

PowerShell Frontend:

```powershell
Set-Location 'C:\Users\HP\OneDrive\Documents\Năm 5\Talenai\talentai-web'
node scripts/set-backend.mjs local --check
node scripts/set-backend.mjs local
Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
# Nếu server3100 đang chạy, dùng server đó. Không mở thêm Next dev cùng repo/cổng.
# Khi chưa có tiến trình của repo chạy:
npm.cmd run dev -- --port 3100
```

Lượt nghiệm thu đã build và dùng `npm.cmd run start -- --port 3100` để tách lỗi dev/Suspense khỏi API, sau đó đã restart và kiểm tra Next dev thành công; hiện để **dev3100** hoạt động; cả dev và start chỉ được chạy một instance trên3100. Dừng đúng tiến trình repo trước khi đổi chế độ. Không chạy3000 để tránh trùng Gateway/container khác.

Các giá trị công khai hiện tại:

```dotenv
BACKEND_API_URL=http://localhost:8000/api/v1
BACKEND_TIMEOUT_MS=60000
DATA_MODE=mock
ADMIN_DATA_MODE=real
COMPANY_DATA_MODE=real
ADMIN_CATALOG_DATA_MODE=real
JOB_DATA_MODE=real
PROFILE_DATA_MODE=mock
APPLICATION_DATA_MODE=mock
MATCHING_DATA_MODE=mock
```

Không coi DATA_MODE=mock là toàn bộ Admin mock: các mode ghi rõ real ở trên được định tuyến đến adapter thật. Auth luôn qua Gateway. Không fallback dữ liệu mock khi adapter real thất bại.

## VPS: chỉ chuyển khi chủ động demo/tích hợp chung

Không tự thực hiện trong lượt khôi phục này. Sau khi Backend sửa Company503 và có tài khoản VPS được cấp:

```powershell
node scripts/set-backend.mjs vps --check
# Chỉ chạy khi chủ động muốn chuyển cả nguồn Auth/những module real:
node scripts/set-backend.mjs vps
```

Script chỉ sửa một dòng BACKEND_API_URL, backup private cố định `.env.local.before-backend-switch`, giữ các data-mode/secret/settings khác. Không tự tạo tài khoản hoặc đổi database. Next dev cần nạp lại env; production start phải restart để nhận cấu hình mới. Đăng xuất/đăng nhập lại tài khoản đúng môi trường; không chia sẻ cookie local/VPS.

VPS endpoint là `https://api.talentai.me/api/v1`. Health200 không chứng minh Company/search hoặc Dashboard ổn định: lượt trước ghi COMPANY_SEARCH_UNAVAILABLE503, Dashboard/series503. Không thực hiện hoàn tiền/hủy hoặc các thao tác ghi trên dữ liệu VPS thật.

## Kiểm thử

```powershell
npm.cmd run contract:lint
npm.cmd run gen:api
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test -- --maxWorkers=1 --pool=threads --reporter=dot
```

Integration/Playwright dùng tài khoản private và fixture có isolatedOnly=true, chỉ trỏ3100 và Gateway local đã xác minh(hiện8000). Các file `.env.admin.local`, fixture/runtime.env không đưa lên Git. Xem project-status/admin-api-audit để phân biệt kiểm thử thật với module vẫn mock, lỗi môi trường và các luồng chưa được nghiệm thu.

Khi chạy nền, đặt stdout/stderr **ngoài cây Frontend được watcher theo dõi**. Log local của lượt khôi phục ở Backend `tmp/admin-complete-20261201/frontend-runtime`; không đặt log tăng liên tục trong talentai-web. Không đưa log/artifact/secret lên Git.
