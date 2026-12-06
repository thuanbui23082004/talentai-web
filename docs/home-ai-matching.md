# Giới thiệu đối sánh AI trên trang chủ

## Phạm vi

Thiết kế theo yêu cầu và ảnh tham chiếu của người dùng ngày 2026-12-05. Khối `#ai-matching` nằm ngay sau `#industries`, trước danh sách công ty. Đây là nội dung giới thiệu chức năng hiện có, không phải kết quả phân tích CV hay yêu cầu SRS mới.

Từ khối AI đến hết nội dung trang chủ dùng wrapper `#home-lower-content` nền trắng toàn chiều ngang; các phần bên trong vẫn theo cùng container và khoảng cách. Nền trang trước khối AI và màu riêng của banner/footer giữ theo thiết kế hiện có.

- Sáu thông tin: mức độ phù hợp, kỹ năng phù hợp/cần bổ sung, điểm mạnh, điểm cần cải thiện và giải thích từ AI.
- Tiêu đề “Đối sánh CV thông minh cùng TalentAI” dùng logo gốc cạnh chữ “cùng”, theo cách ghép chữ và logo trong ảnh tham chiếu. Giữ mascot, CTA và hiệu ứng hiện có; logo có tên truy cập TalentAI và tự xuống dòng trên mobile.
- CTA tới `/candidate/matching`, dùng `CandidateAction` hiện có cho khách/ứng viên. Guard của route tiếp tục xử lý đăng nhập và vai trò. Không tự gọi matching API khi mở trang chủ, không tạo điểm minh họa hay đơn phân tích.
- Nội dung, SVG tòa nhà và mascot được render từ server. Không có API mới nên không thêm contract/mock hay trạng thái lấy dữ liệu giả cho khối giới thiệu này.

## Đồ họa và chuyển động

- `src/components/home/home-ai-matching.tsx`: nội dung, SVG thành phố, mascot và CTA.
- `src/components/home/home-ai-orbit.tsx`: client nhỏ để điều khiển Web Animations API.
- `src/components/home/home-ai-matching.css`: CSS có tiền tố `home-ai-`, tách phạm vi khỏi phần còn lại của trang.
- `src/components/home/home-ai-insight-art.tsx`: sáu minh họa SVG có lớp sáng/tối, màu tím/vàng và bóng nền nhỏ, thay icon nét đơn. Không thêm sáu ảnh raster hoặc thư viện.
- `public/images/home/ai-cv-mascot.webp`: mascot ban đầu được khôi phục theo yêu cầu mới nhất, nền trong suốt, 720 × 719 px, 83.158 byte. Bản satin `ai-cv-mascot-soft.webp` được giữ để tham khảo, không còn được trang chủ sử dụng. Cả hai tạo bằng công cụ imagegen tích hợp và tối ưu WebP bằng Sharp có sẵn; không thêm dependency.
- Khôi phục tòa nhà SVG ba mặt mờ về chân; gỡ chip/mạng nơ-ron/đường dữ liệu và node sáng của bản thử nghiệm. Giữ nền trắng, khoảng cách với công ty và bố cục đã cân giữa.
- Sáu thẻ đi theo cùng elip nghiêng, một vòng 60 giây. Khi ra sau: thu nhỏ tới 72%, opacity tới 40%, blur tối đa 1,6 px và nằm sau mascot; nửa phía trước luôn rõ hoàn toàn. Vòng tròn 136px/120px/100px và minh họa 56px/48px/40px theo desktop/tablet/mobile, tăng nhẹ theo phản hồi mới nhất. Nhãn có cột chữ riêng, xuống dòng cân bằng và khoảng đệm để tránh sát mép tròn.
- Khi hover bằng chuột, bề mặt thẻ nhấc lên 7px, phóng nhẹ 1,045×, tăng bóng/viền và trở nên rõ hoàn toàn ở lớp trên. Bề mặt hover tách khỏi phần tử mang animation elip nên không làm nhảy quỹ đạo. Rời chuột trả về vị trí và độ sâu trước đó; chế độ giảm chuyển động bỏ hiệu ứng nhấc.
- Theo điều chỉnh của người dùng, bỏ nhãn “Gợi ý từ AI” và dòng mô tả dưới tiêu đề; giữ tiêu đề và CTA. Đây vẫn là khối giới thiệu, không hiển thị kết quả AI.
- Keyframe được tính lúc thay đổi kích thước, không chạy vòng JavaScript/React theo từng khung hình. Mascot nổi/lắc nhẹ bằng transform CSS, có ánh kính lúp nhỏ.
- Dừng chuyển động khi ngoài màn hình, tab bị ẩn, người dùng bấm tạm dừng, hover thẻ bằng chuột hoặc focus CTA. Lưu tiến trình khi dừng/đổi kích thước. Nút tiếp tục vẫn hoạt động khi đang có focus.
- `prefers-reduced-motion` dùng bố cục tĩnh, bỏ blur và giữ đủ sáu nhãn; có xử lý thay đổi tùy chọn khi trang đang mở. HTML/CSS vẫn hiển thị nội dung khi chưa có JavaScript.
- Mobile đặt phần chữ bên dưới quỹ đạo để tránh thẻ xoay che nội dung. Ảnh lazy-load với `sizes` đúng kích thước hiển thị; khung có chiều cao cố định theo breakpoint để tránh nhảy bố cục.
- Cân lại bố cục theo ảnh mẫu: desktop có khoảng thở 90px phía trên mascot, tiêu đề/CTA hạ xuống cùng cụm; quỹ đạo elip dẹt hơn và tòa nhà hạ thấp để trọng tâm nằm gần giữa khung thay vì sát mép trên. Tablet cân theo cùng tỷ lệ; mobile giữ bố cục riêng.

## Mascot tím mềm hơn — bản thử nghiệm được lưu lại

Asset thử nghiệm: `public/images/home/ai-cv-mascot-soft.webp`, 720 × 720 px, nền alpha trong suốt, 93.154 byte. Giữ mũ tím, tai nghe, CV/kính lúp và dáng nổi; chuyển sang bề mặt satin mềm, mặt thân thiện, giấy cong nhẹ và thấu kính sáng trong. Tạo bằng **imagegen tích hợp**, tham chiếu bản tím đầu tiên, rồi mã hóa WebP bằng Sharp. Theo yêu cầu khôi phục, trang chủ đã trở về mascot tím ban đầu; file này vẫn được giữ, không xóa.

Prompt của asset thử nghiệm:

```text
Use case: identity-preserve / 3D material refinement.
Edit the provided PURPLE TalentAI mascot into a softer, premium studio 3D asset. This original purple design is the edit target and identity reference. Preserve the signature PURPLE teardrop/spade helmet, small purple forehead swoosh, white friendly robot face, purple headset with microphone, gold lightning chest emblem, floating rounded body, white arms, CV paper in one hand and magnifying glass in the other. Keep the same broad prop placement and three-quarter floating inspection pose. Do NOT make the helmet white or change the character into another mascot.

MATERIAL AND SHAPE REFINEMENT:
Keep rich royal purple as the dominant color. Give the purple helmet and body a soft-touch satin / pearlescent finish with broad soft highlights, gentle curvature and slightly rounded bevels; eliminate harsh injection-molded plastic gloss and hard edges. Very subtle fabric-like texture on a small purple chest/body panel is welcome, but keep the original compact silhouette rather than a radically different outfit. White face and arms have a clean soft matte finish. Restrained pale champagne-gold metal only on small headset hinges, chest emblem and the slim magnifier rim, no excessive gold.
Make the face more welcoming with round expressive deep-purple eyes, relaxed curved eyebrows and a small natural warm smile, not a stern or pixelated expression. Keep body and arm proportions balanced and rounded, coherent wrists and natural gripping fingers, exactly two arms and two hands. Head slightly less oversized relative to the fuller torso. The white paper CV bends gently like real paper, showing the exact heading "CV", a small purple portrait symbol and neat gray/violet content lines without personal data. Magnifying glass must be elegant CLEAR GLASS with delicate reflections and subtle refraction; not an opaque purple disc.
Render as a polished premium Blender Cycles / Octane character with soft global illumination, a large studio key light, subtle rim highlights ON the silhouette and clean contact shadows between real objects. Friendly, airy and sophisticated, high detail with a clean smooth finish rather than grain.

PRODUCTION OUTPUT:
One full character centered on a square canvas, entirely visible and occupying roughly 85% of the canvas so there is genuine empty space on all four sides. TRUE TRANSPARENT ALPHA BACKGROUND. No floor, backdrop, gray cloud, haze, bloom outside the silhouette, outer glow, fake checkerboard, shadows floating outside the character, text labels, website UI, orbit cards, buildings or watermark. All empty background and gaps must be fully transparent; antialiasing only at object edges, with correct glass transparency. Keep the purple identity clearly recognizable and make it look softer and more crafted.
```

## Prompt tạo mascot ban đầu

Công cụ: **built-in imagegen**, `transparent_background: true`. Prompt cuối cùng:

```text
Use case: illustration-story.
Create ONE isolated transparent-background 3D mascot asset for TalentAI's real recruitment website. This is a production asset, not a mockup or banner. Only the character with a CV and magnifying glass. NO background, ground, city, floating UI, copy, decorative symbols, watermark, border, or checkerboard.

REFERENCE IDENTITY: Both references show the SAME original TalentAI character. Preserve that exact identity: glossy premium purple teardrop/spade-shaped helmet with small violet forehead swoosh, milky-white face plate, softly expressive dark violet eyes, purple headset with a small gold ear hinge and slender microphone, compact floating purple robot body with golden lightning bolt badge, white small articulated arms, purple hands/accents and tiny separated hovering lower tip. Use the magnifying glass from reference 2 and CV paper idea from reference 1.

NEW POSE: A charming three-quarter view gently flying upward and leaning forward slightly while carefully inspecting a crisp white CV. Character looks down toward the CV with an attentive friendly slight smile. One hand supports a white A4 CV angled slightly toward viewer, showing just the purple letters "CV", a small purple profile silhouette and neat gray-purple content lines. The OTHER hand holds a realistic round magnifying glass near the upper part of the CV, as if analyzing skills. Clearly separate the hands and objects. Anatomically coherent robot with precisely TWO arms. The CV and magnifying glass must be immediately recognizable. A subtle lavender scan reflection through the glass may suggest AI analysis but do not add holographic panels. Create a more dynamic believable 3D render than the references while keeping the same branded character and materials.

STYLE: High-quality soft studio 3D rendered character, like premium friendly tech advertising mascot illustrations. Smooth glossy violet plastic, soft diffuse daylight from upper left, gentle ambient occlusion within the character, restrained specular highlights. Crisp clean alpha cutout. Gentle underside lighting for the flying effect, no huge glow outside silhouette. Palette is rich purple, lavender, pearl white and tiny gold details. Camera front three-quarter, full character fits comfortably in canvas, no cut-off arms, paper or antenna. Centered portrait-ish composition inside a square high-resolution transparent canvas with 5-8% safe margin. No dark environmental lighting, no press logos, no hat, no newspaper, no other brand character.
```

## Kiểm tra

`tests/e2e/home-ai-matching.spec.ts` kiểm tra vị trí sau ngành nghề, nội dung SSR, tiêu đề và logo, CTA, dung lượng ảnh, độ sâu/mờ, tạm dừng khi hover, dừng ngoài viewport, thay đổi tùy chọn reduced-motion và không tràn suốt vòng quay ở 375/768/1280/1920px. Auth ở browser được stub thành khách, dữ liệu trang chủ dùng mock theo cấu hình E2E; không thao tác ghi nghiệp vụ.

Kết quả kiểm tra cuối cùng được ghi trong `docs/project-status.md`. Chỉ số đo cục bộ không phải cam kết FPS cho mọi thiết bị hoặc môi trường hosting.

Đợt cập nhật tiêu đề và logo ngày 2026-12-05: typecheck, lint, 109 file unit test / 865 test và 4 E2E Chromium pass. Đã xem ảnh tại 375px và 1280px; bộ E2E kiểm tra thêm 768px và 1920px. Không tạo asset mới, dùng logo TalentAI gốc trong `public/logo/image 1.png`.

Bản thử nghiệm mascot mềm/hiệu ứng AI trước khi khôi phục đã được kiểm tra trên production Turbopack: CPU throttle 4×, 180 frame, trung bình 17,22 ms/frame, p95 16,8 ms và không có frame trên 34 ms. Ảnh/JSON lịch sử: `tmp/home-ai-review/refined-*` (Git ignore). Bản khôi phục hiện tại đã pass typecheck/lint, 4 E2E và kiểm tra hover trực tiếp (nhấc, rõ nét, nâng lớp và tạm dừng); ảnh desktop/mobile tại `tmp/home-ai-review/restored-*`. Chưa nghiệm thu trên hosting hoặc thiết bị vật lý.
