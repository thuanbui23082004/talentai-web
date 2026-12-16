import type { components } from '@/lib/api/generated/schema';

const articles = [
        { id: "cv-ro-rang", title: "Một chiếc CV rõ ràng giúp bạn kể câu chuyện nghề nghiệp như thế nào?", date: "2026-10-20", paragraphs: [
            "Một bản CV tốt giúp nhà tuyển dụng nhanh chóng hiểu bạn đã làm gì, có kỹ năng nào và đang tìm kiếm cơ hội gì. Hãy bắt đầu bằng thông tin liên hệ rõ ràng và một đoạn giới thiệu ngắn phù hợp với vị trí ứng tuyển.",
            "Với mỗi kinh nghiệm, mô tả công việc bạn trực tiếp thực hiện và kết quả có thể kiểm chứng. Chỉ đưa những số liệu đúng với trải nghiệm của bạn; đừng thêm thành tích chỉ để làm CV nổi bật.",
            "Trước khi gửi, kiểm tra lỗi chính tả, cách đặt tên file và thông tin liên hệ. Điều chỉnh nội dung theo từng vị trí và giữ bố cục dễ đọc để người xem tìm thấy thông tin quan trọng nhanh hơn.",
        ] },
        { id: "chuan-bi-phong-van", title: "Chuẩn bị cho buổi phỏng vấn: tự tin bắt đầu từ những điều nhỏ", date: "2026-10-18", paragraphs: [
            "Đọc lại mô tả công việc và ghi chú những điểm bạn muốn tìm hiểu thêm. Chuẩn bị các ví dụ cụ thể từ trải nghiệm học tập hoặc làm việc của mình để trình bày rõ cách bạn giải quyết vấn đề.",
            "Tập giới thiệu bản thân ngắn gọn, chọn những kinh nghiệm liên quan nhất và nói rõ vai trò của bạn trong từng tình huống. Nếu chưa biết câu trả lời, hãy chia sẻ cách bạn sẽ tìm hiểu thay vì đoán chắc.",
            "Kiểm tra địa điểm hoặc đường dẫn họp trước buổi phỏng vấn. Chuẩn bị câu hỏi về nhóm, công việc và kỳ vọng của vị trí để đánh giá mức độ phù hợp từ cả hai phía.",
        ] },
    ];
const author = 'a0000000-0000-4000-8000-000000000001';

export function blogFixtures() {
  const categories: components['schemas']['BlogAdminCategory'][] = [
    ['Bí kíp tìm việc', 'bi-kip-tim-viec'], ['Hành trang nghề nghiệp', 'hanh-trang-nghe-nghiep'],
    ['Định hướng nghề nghiệp', 'dinh-huong-nghe-nghiep'],
  ].map(([name, slug], i) => ({
    id: '70000000-0000-4000-8000-00000000000' + i, name, slug, version: 0,
    createdBy: author, updatedBy: author, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  }));
  const posts: components['schemas']['BlogAdminPostDetail'][] = articles.map((article, i) => {
    const date = article.date + 'T08:00:00Z';
    const { id, name, slug } = categories[i];
    const headings = i ? ['Chuẩn bị ví dụ thực tế', 'Kiểm tra trước giờ hẹn'] : ['Mô tả kinh nghiệm', 'Rà soát bản cuối'];
    return {
      id: '80000000-0000-4000-8000-00000000000' + i, slug: article.id, title: article.title,
      contentMarkdown: article.paragraphs.map((p, n) => n ? '## ' + headings[n-1] + '\n\n' + p : p).join('\n\n'),
      contentHtml: '', excerpt: article.paragraphs[0], category: { id, name, slug }, categoryId: id,
      status: 'PUBLISHED', coverImage: null, coverImageId: null, firstPublishedAt: date,
      createdBy: author, updatedBy: author, createdAt: date, updatedAt: date, version: 1,
      history: [{ action: 'PUBLISHED', actorId: author, occurredAt: date, version: 1, fromStatus: 'DRAFT', toStatus: 'PUBLISHED' }],
    };
  });
  return { categories, posts, images: new Map<string, NonNullable<components['schemas']['BlogCoverImage']>>() };
}
