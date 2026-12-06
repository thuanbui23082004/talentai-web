import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// All labels are explicit, reviewed architecture facts. No credentials or live
// environment files are embedded in these distributable artifacts.
const outputDirectory = fileURLToPath(new URL('.', import.meta.url));
const W = 5200;
const H = 4650;
const color = {
  ink: '#15243b', muted: '#53657c', border: '#cbd5e1', background: '#f5f7fb',
  blue: '#2459a6', blueLight: '#edf4ff', purple: '#663dba', purpleLight: '#f3edff',
  teal: '#107565', tealLight: '#ecf8f3', orange: '#b85d12', orangeLight: '#fff5e9',
  grey: '#8391a5', white: '#ffffff', warning: '#9b4c16',
};

const services = [
  { id: 'B02', name: 'Auth', port: 3001, role: 'Tài khoản · JWT · phân quyền · social login',
    db: 'neondb / auth', records: 'users · refresh_tokens · roles · outbox',
    notes: ['Redis: thu hồi token, giới hạn đăng nhập', 'P K1 · Google/Facebook · SMTP'], publish: ['K1'], consume: [] },
  { id: 'B03', name: 'Profile', port: 3002, role: 'Hồ sơ ứng viên · học vấn · CV / phiên bản',
    mongo: true, db: 'searchjob_profiles', records: 'profiles · resumes · educations', records2: 'experiences · certificates',
    notes: ['Cloudinary lưu file; MongoDB lưu metadata', 'gRPC :50052 · đồng bộ avatar sang Auth'], publish: [], consume: [] },
  { id: 'B04', name: 'Company', port: 3003, role: 'Doanh nghiệp · xác minh · danh mục · kiểm duyệt',
    db: 'neondb / company', records: 'companies · industries · locations · outbox',
    notes: ['Hiện đọc PostgreSQL; CDC/ES đang tắt', 'P K2 · Cloudinary · Casso IDKit (có khóa)'], publish: ['K2'], consume: [] },
  { id: 'B05', name: 'Job Posting', port: 3004, role: 'Tin tuyển dụng · tìm việc · lưu việc · việc làm hot',
    db: 'neondb / jobs', records: 'job_posts · saved_jobs · hot_outbox',
    notes: ['Hiện đọc PostgreSQL; CDC/ES đang tắt', 'P K6 / C K1,K2,K5 · gRPC :50054'], publish: ['K6'], consume: ['K1', 'K2', 'K5'] },
  { id: 'B06', name: 'Application', port: 3005, role: 'Nộp hồ sơ · trạng thái · lịch sử · snapshot',
    db: 'neondb / application', records: 'applications · status_history · outbox',
    notes: ['Ghi PostgreSQL; truy vấn qua Elasticsearch', 'P K3 · gRPC :50055 · Cloudinary copy CV'], publish: ['K3'], consume: [] },
  { id: 'B07', name: 'AI Matching', port: 3006, role: 'Chấm CV–JD · preview · matching · xếp hạng',
    db: 'neondb / matching', records: 'match_results · ranking_tasks', records2: 'ranking_task_items', nest: true,
    notes: ['C K3,K7 / P K7 · gọi AI Server qua HTTP', 'Preview đồng bộ; ứng tuyển qua Kafka'], publish: ['K7'], consume: ['K3', 'K7'] },
  { id: 'B08', name: 'Notification', port: 3007, role: 'Thông báo trong ứng dụng · email · realtime',
    mongo: true, db: 'searchjob_notifications', records: 'notifications · notification_devices', records2: 'email_deliveries · push_deliveries · …',
    notes: ['C K2,K3,K4,K5,K8 · Redis Pub/Sub', 'WSS/STOMP · SMTP · FCM tùy cấu hình'], publish: [], consume: ['K2', 'K3', 'K4', 'K5', 'K8'] },
  { id: 'B09', name: 'Payment', port: 3008, role: 'Đơn hàng · thanh toán · webhook · hoàn tiền',
    db: 'neondb / payment', records: 'orders · transactions · refunds · outbox',
    notes: ['P K4 / C K5 · bù trừ khi kích hoạt lỗi', 'VietQR / Casso · MoMo · ZaloPay'], publish: ['K4'], consume: ['K5'] },
  { id: 'B10', name: 'Subscription', port: 3009, role: 'Gói dịch vụ · quyền sử dụng · hạn mức · hot grant',
    db: 'neondb / subscription', records: 'plans · company_accounts · periods', records2: 'hot_grants · processed_events · outbox',
    notes: ['P K5 / C K4,K6 · kích hoạt gói, cấp quyền hot', 'Kiểm tra hạn mức và quyền AI Matching'], publish: ['K5'], consume: ['K4', 'K6'] },
];

const topics = [
  ['K1', 'Auth', 'auth-events', 'Job Posting', 'Khóa / mở khóa tài khoản → đồng bộ khả năng hiển thị tin'],
  ['K2', 'Company', 'searchjob.company.events', 'Jobs + Notification', 'Trạng thái doanh nghiệp; đồng bộ ngành nghề; thông báo'],
  ['K3', 'Application', 'searchjob.application.events', 'AI + Notification', 'application.created → chấm hồ sơ; sự kiện trạng thái → thông báo'],
  ['K4', 'Payment', 'searchjob.payment.events', 'Subscription + Notification', 'Thanh toán / hoàn tiền → cập nhật gói và thông báo'],
  ['K5', 'Subscription', 'searchjob.subscription.events', 'Jobs + Payment + Notification', 'Quyết định hot; gói; kích hoạt lỗi → luồng bù trừ thanh toán'],
  ['K6', 'Job Posting', 'searchjob.hot-post.requests', 'Subscription', 'Yêu cầu cấp / thu hồi quyền việc làm hot theo hạn mức'],
  ['K7', 'AI Matching', 'searchjob.matching.retry.{1m,5m,15m}', 'AI Matching', 'Retry có trì hoãn; lỗi cuối → searchjob.matching.dlq'],
  ['K8', 'Chưa thấy producer', 'searchjob.notification.commands', 'Notification', 'Consumer có trong code; chưa xác nhận luồng phát lệnh'],
];

const internalCalls = [
  ['Application → Profile', 'gRPC :50052', 'Snapshot hồ sơ + metadata CV lúc ứng tuyển'],
  ['Application + AI → Jobs', 'gRPC :50054', 'Trạng thái / snapshot JD; AI đọc JD hiện tại'],
  ['AI → Application', 'gRPC :50055 + REST :3005', 'Input matching từ snapshot; kiểm tra quyền recruiter'],
  ['AI → Profile / Subscription', 'REST :3002 / :3009', 'CV sở hữu bởi ứng viên / quyền AI của recruiter'],
  ['Auth, Jobs, App, Pay, Sub → Company', 'REST :3003', 'Kiểm tra doanh nghiệp và quyền sở hữu'],
  ['Company → Jobs', 'REST :3004', 'Xử lý tin bị báo cáo / kiểm duyệt liên quan'],
  ['Profile → Auth', 'REST :3001', 'Đọc / đồng bộ avatar tài khoản'],
  ['Payment → Subscription', 'REST :3009', 'Đọc danh mục gói và giá phía server'],
];

const sources = {
  title: 'TalentAI — system architecture', reviewedAt: '2026-12-06',
  scope: 'Source implementation plus current local environment; production Nginx presence confirmed in preceding investigation. Not a production health certification.',
  repositories: ['talentai-web', 'talentai-backend/BE_TALENT_AI', 'talentai-mobile/ai-matching-cv-mobile', 'ai/AI-CV'],
  evidence: {
    bff: ['src/app/api/bff/[...path]/route.ts', 'src/server/bff/handler.ts', 'src/server/bff/auth/cookies.ts', 'src/server/bff/notifications/stream.ts', 'src/server/bff/notifications/stomp-connection.ts'],
    gateway: ['gateway/src/config/routes.js', 'gateway/src/routes/index.js', 'gateway/src/middleware/notificationWebSocketProxy.js', 'gateway/src/middleware/tokenBlacklist.js'],
    infrastructure: ['docker-compose.yml', 'docker-compose.infra.yml', 'infrastructure/debezium/application-connector.json', 'infrastructure/debezium/company-connector.json', 'infrastructure/debezium/jobs-connector.json'],
    messaging: [
      'services/auth-service/src/main/java/com/searchjob/auth/adapter/out/messaging/AuthOutboxPublisher.java',
      'services/company-service/src/main/java/com/searchjob/company/adapter/out/messaging/CompanyOutboxPublisher.java',
      'services/application-service/src/main/java/com/searchjob/application/infrastructure/messaging/ApplicationOutboxPublisher.java',
      'services/job-posting-service/src/main/java/com/searchjob/jobpostingservice/infrastructure/messaging/HotPostOutboxRelay.java',
      'services/job-posting-service/src/main/java/com/searchjob/jobpostingservice/infrastructure/messaging/CompanyAndUserEventsConsumer.java',
      'services/job-posting-service/src/main/java/com/searchjob/jobpostingservice/infrastructure/messaging/HotPostDecisionConsumer.java',
      'services/notification-service/src/main/java/com/searchjob/notification/event/KafkaNotificationConsumer.java',
      'services/payment-service/src/main/java/com/searchjob/payment/adapter/in/messaging/SubscriptionCompensationConsumer.java',
      'services/subscription-service/src/main/java/com/searchjob/subscription/adapter/in/messaging/PaymentEventConsumer.java',
      'services/subscription-service/src/main/java/com/searchjob/subscription/adapter/in/messaging/HotPostRequestConsumer.java',
      'services/ai-matching-service/src/adapters/in/kafka/application-event.consumer.ts',
    ],
    ai: ['services/ai-matching-service/src/core/application/candidate-preview.service.ts', 'services/ai-matching-service/prisma/schema.prisma', 'AI-CV/api.py', 'AI-CV/ai_cv/llm/groq_generation.py', 'AI-CV/ai_cv/llm/fallback_generation.py', 'AI-CV/ai_cv/matching/skill_match.py'],
    mobile: ['src/constants/api.ts', 'package.json', 'local API origin configuration (values omitted)'],
    storage: ['Service-specific datasource settings, Flyway migrations, MongoDB @Document mappings, and Prisma schema; sanitized local configuration.'],
  },
  verifiedLocalConfiguration: {
    postgres: { provider: 'Neon PostgreSQL', database: 'neondb', schemas: ['auth', 'company', 'jobs', 'application', 'matching', 'payment', 'subscription'], sharedNeonEndpointIgnoringPooler: true },
    mongo: { provider: 'MongoDB Atlas', databases: ['searchjob_profiles', 'searchjob_notifications'] },
    readStores: { company: 'postgres', jobs: 'postgres', application: 'elasticsearch' },
    elasticsearchIndices: ['searchjob_applications_neon_v1', 'searchjob_application_history_neon_v1'],
    cdc: { connector: 'application-postgres-cdc', connectorState: 'RUNNING', taskState: 'FAILED', companyAndJobsCdcConsumersEnabled: false },
    mobile: 'Local origins point directly to service ports 3001–3005; no mobile BFF. Production routing not verified.',
    profileKafka: 'Environment advertises a broker, but no executable Kafka producer/consumer adapter was found.',
    vectorDatabase: 'VECTOR_DB_* variables exist, but no active Milvus/vector-store adapter was found; omitted from diagram.',
  },
  services, topics, internalCalls,
};

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
let elements = [];
function text(x, y, value, size = 30, fill = color.ink, weight = 400, anchor = 'start') {
  elements.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${escape(value)}</text>`);
}
function lines(x, y, values, size = 30, fill = color.muted, step = 44, weight = 400) {
  values.forEach((value, index) => text(x, y + index * step, value, size, fill, weight));
}
function box(x, y, w, h, fill = color.white, stroke = color.border, radius = 22, dash = false) {
  elements.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"${dash ? ' stroke-dasharray="12 9"' : ''}/>`);
}
function path(d, stroke = color.blue, width = 4, end = true, start = false, dash = false) {
  const marker = stroke === color.orange ? 'event' : stroke === color.teal ? 'data' : stroke === color.grey ? 'optional' : 'api';
  elements.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"${dash ? ' stroke-dasharray="13 9"' : ''}${end ? ` marker-end="url(#${marker})"` : ''}${start ? ` marker-start="url(#${marker}-reverse)"` : ''}/>`);
}
function section(x, y, title, subtitle) {
  text(x, y, title, 43, color.ink, 700);
  if (subtitle) text(x, y + 48, subtitle, 28, color.muted);
}
function panel(x, y, w, h, title, subtitle, fill = color.white) {
  box(x, y, w, h, fill);
  section(x + 35, y + 62, title, subtitle);
}
function database(x, y, w, h, service) {
  const r = 22;
  elements.push(`<path d="M${x},${y + r} C${x},${y-r/2} ${x+w},${y-r/2} ${x+w},${y+r} V${y+h-r} C${x+w},${y+h+r/2} ${x},${y+h+r/2} ${x},${y+h-r} Z" fill="${color.tealLight}" stroke="${color.teal}" stroke-width="2.5"/>`);
  elements.push(`<path d="M${x},${y+r} C${x},${y+2.5*r} ${x+w},${y+2.5*r} ${x+w},${y+r}" fill="none" stroke="${color.teal}" stroke-width="2"/>`);
  text(x + w/2, y + 69, service.mongo ? 'MongoDB Atlas · document store' : 'Neon PostgreSQL · schema sở hữu', 28, color.teal, 700, 'middle');
  text(x + w/2, y + 114, service.db, 36, color.ink, 700, 'middle');
  text(x + w/2, y + 156, service.records, 27, color.muted, 400, 'middle');
  if (service.records2) text(x + w/2, y + 193, service.records2, 27, color.muted, 400, 'middle');
}
function serviceCard(service, index) {
  const row = index < 5 ? 0 : 1;
  const column = row === 0 ? index : index - 5;
  const x = 100 + column * 1000;
  const y = row === 0 ? 865 : 1830;
  const w = 940;
  box(x, y, w, 565, color.white, color.border, 22);
  box(x, y, w, 205, color.blueLight, color.blue, 22);
  text(x + 28, y + 58, `${service.id} · ${service.name}`, 43, color.blue, 700);
  text(x + 28, y + 106, `${service.nest ? 'NestJS / TypeScript' : 'Spring Boot / Java'} · REST :${service.port}`, 29, color.muted);
  text(x + 28, y + 155, service.role, 29, color.ink);
  path(`M${x+w/2},${y+205} V${y+262}`, color.teal, 3);
  box(x+w/2+22, y+211, 147, 40, color.white, 'none', 5);
  text(x+w/2+31, y+241, service.id === 'B06' ? 'ghi nghiệp vụ' : 'đọc / ghi', 25, color.teal);
  database(x + 25, y + 270, w - 50, 215, service);
  lines(x + 28, y + 520, service.notes, 27, color.muted, 33);
  const p = service.publish.length > 0;
  const c = service.consume.length > 0;
  if (!p && !c) {
    text(x+w/2, 1510, 'Chưa có adapter Kafka trong code Profile', 26, color.grey, 400, 'middle');
    return;
  }
  const label = [p ? `P ${service.publish.join(',')}` : '', c ? `C ${service.consume.join(',')}` : ''].filter(Boolean).join('   /   ');
  const gutter = x + w + 24;
  if (row === 0) {
    path(`M${x+w},${y+150} H${gutter} V1480 H${x+w/2} V1550`, color.orange, 3.5, p, c, true);
    text(x+w/2, 1522, label, 29, color.orange, 700, 'middle');
  } else {
    path(`M${x+w/2},1670 V1740 H${gutter} V${y+145} H${x+w}`, color.orange, 3.5, c, p, true);
    text(x+w/2, 1780, label, 29, color.orange, 700, 'middle');
  }
}

function kafkaTable(x, y, w, detail = false) {
  const rowHeight = detail ? 137 : 116;
  const h = 178 + topics.length * rowHeight + 130;
  panel(x, y, w, h, '03  Kafka — ai phát, topic nào, ai nhận?', 'P = producer (phát) · C = consumer (nhận) · K1–K8 trùng ký hiệu tại từng service', color.orangeLight);
  const producerX = x + 100;
  const topicX = x + (detail ? 960 : 520);
  const consumerX = x + (detail ? 2540 : 1620);
  text(x+32, y+157, 'ID', 27, color.orange, 700);
  text(producerX, y+157, 'PRODUCER', 27, color.orange, 700);
  text(topicX, y+157, 'KAFKA TOPIC', 27, color.orange, 700);
  text(consumerX, y+157, 'CONSUMER', 27, color.orange, 700);
  topics.forEach((topic, index) => {
    const top = y + 185 + index * rowHeight;
    box(x+20, top-15, w-40, rowHeight-10, index % 2 === 0 ? color.white : '#fffaf3', 'none', 10);
    const [id, producer, name, consumer, purpose] = topic;
    text(x+32, top+22, id, 32, color.orange, 700);
    text(producerX, top+22, producer, detail ? 34 : 28, color.ink, 700);
    text(topicX-45, top+22, '→', 32, color.orange, 700);
    text(topicX, top+22, name, detail ? 34 : 28, color.ink, 600);
    text(consumerX-45, top+22, '→', 32, color.orange, 700);
    text(consumerX, top+22, consumer, detail ? 34 : 27, color.ink, 700);
    text(producerX, top+67, purpose, detail ? 31 : 27, color.muted);
  });
  lines(x+35, y+h-83, [
    'Outbox → relay trong service → Kafka; dữ liệu nghiệp vụ và outbox được ghi cùng transaction.',
    'Consumer xử lý / chống trùng; lỗi có retry hoặc DLQ. Không có kết nối Kafka trực tiếp từ Web/BFF.',
  ], detail ? 30 : 27, color.muted, 41);
  return h;
}

function cdcPanel(x, y, w, h) {
  panel(x, y, w, h, '04  CQRS / CDC — khác với business events', 'Debezium đọc WAL PostgreSQL; service tự chiếu dữ liệu vào read model Elasticsearch.');
  const flowY = y+160;
  const innerW = (w - 260) / 5;
  const items = ['PostgreSQL / WAL', 'Debezium Connect', 'B11 · Kafka CDC', 'Service projector', 'Elasticsearch'];
  items.forEach((value, index) => {
    const left = x+30+index*(innerW+50);
    box(left, flowY, innerW, 82, index === 2 ? color.orangeLight : color.tealLight, index === 2 ? color.orange : color.teal, 12);
    text(left+innerW/2, flowY+51, value, 28, color.ink, 700, 'middle');
    if (index < 4) path(`M${left+innerW},${flowY+41} H${left+innerW+45}`, color.teal, 3);
  });
  const bodyY = flowY+135;
  lines(x+35, bodyY, [
    'Application: application-cdc.application.{applications,status_history}',
    '→ Application projector → Elasticsearch: searchjob_applications_neon_v1',
    '                                             + searchjob_application_history_neon_v1',
    'Company: company-cdc.company.* → Company projector → searchjob_companies_v1',
    'Jobs: jobs-cdc.jobs.* → Jobs projector → searchjob_jobs_v1',
  ], 29, color.ink, 44);
  box(x+28, y+h-164, w-56, 137, '#fff7ed', '#e6ba8f', 12);
  lines(x+48, y+h-126, [
    'Snapshot local 06/12/2026: Company/Jobs đọc PostgreSQL; hai CDC consumer đang tắt.',
    'Application dùng Elasticsearch; connector application-postgres-cdc: task FAILED lúc kiểm tra.',
    'Mũi tên biểu diễn luồng đã có trong code, không xác nhận CDC đang đồng bộ thành công.',
  ], 27, color.warning, 39);
}

function aiPanel(x, y, w, h) {
  panel(x, y, w, h, '05  AI Server — triển khai tách khỏi backend', 'B07 điều phối nghiệp vụ; B14 thực hiện phân tích CV/JD và chấm điểm.');
  box(x+30, y+147, 360, 118, color.blueLight, color.blue, 14);
  lines(x+55, y+191, ['B07 · AI Matching', 'CV file + jd_text'], 31, color.blue, 45, 700);
  path(`M${x+390},${y+207} H${x+520}`, color.blue, 4);
  box(x+530, y+147, 885, 163, color.purpleLight, color.purple, 14);
  lines(x+555, y+192, ['B14 · AI-CV / FastAPI · Nodaroo', 'POST /api/v1/match · HTTP multipart', 'Python · Groq calls + PhoBERT cục bộ'], 31, color.purple, 44, 600);
  path(`M${x+1415},${y+207} H${x+1515}`, color.blue, 4);
  box(x+1525, y+147, w-1555, 163, color.purpleLight, color.purple, 14);
  lines(x+1550, y+193, ['Groq API', 'LLM extraction / scoring', 'HTTPS · nhà cung cấp ngoài'], 30, color.purple, 44, 600);
  lines(x+35, y+366, [
    'PhoBERT / PyTorch: checkpoint trong models/; không phải một vector database.',
    'Cloudflare / OpenRouter / Gemini: fallback chỉ khi có cấu hình tương ứng.',
    'Preview chạy trong HTTP request; matching hồ sơ ứng tuyển được kích hoạt bởi K3.',
  ], 28, color.muted, 43);
}

function internalPanel(x, y, w, h) {
  panel(x, y, w, h, '06  Các lời gọi đồng bộ giữa service', 'Mũi tên là chiều caller → service được gọi; REST và gRPC tách biệt.');
  internalCalls.forEach(([caller, protocol, purpose], index) => {
    const top = y+151+index*68;
    if (index % 2 === 0) box(x+22, top-28, w-44, 65, color.background, 'none', 8);
    text(x+35, top+1, caller, 30, color.ink, 700);
    text(x+1060, top+1, protocol, 28, color.blue, 600);
    text(x+35, top+33, purpose, 27, color.muted);
  });
}

function externalPanel(x, y, w, h) {
  panel(x, y, w, h, '07  Dịch vụ bên ngoài và chiều tích hợp', 'Webhook thanh toán đi vào Nginx → API Gateway → Payment; không qua Web BFF.');
  const rows = [
    ['Auth → Google / Facebook', 'HTTPS xác minh token social login'],
    ['Auth + Notification → SMTP provider', 'Email xác thực / khôi phục mật khẩu / thông báo'],
    ['Profile, Company, Application ↔ Cloudinary', 'Lưu CV, ảnh, tài liệu; Application sao chép snapshot CV'],
    ['AI Matching → Cloudinary', 'Tải file CV qua HTTPS trước khi gửi sang AI Server'],
    ['Payment → MoMo / ZaloPay; VietQR Quick Link', 'API thanh toán / QR; browser tải ảnh QR từ VietQR'],
    ['Casso → Payment; Company → Casso IDKit', 'Webhook giao dịch ngân hàng; tra cứu MST khi có API key'],
    ['Notification → Firebase FCM (tùy cấu hình)', 'Push tới thiết bị; cần credentials và device token'],
  ];
  rows.forEach(([connection, purpose], index) => {
    const top = y+147+index*64;
    text(x+35, top, connection, 30, color.ink, 600);
    text(x+35, top+32, purpose, 27, color.muted);
  });
}

function svg(width, height, content) {
  const markers = Object.entries({ api: color.blue, data: color.teal, event: color.orange, optional: color.grey }).map(([id, fill]) => `
    <marker id="${id}" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L10,5 L0,10 Z" fill="${fill}"/></marker>
    <marker id="${id}-reverse" markerWidth="10" markerHeight="10" refX="1" refY="5" orient="auto" markerUnits="strokeWidth"><path d="M10,0 L0,5 L10,10 Z" fill="${fill}"/></marker>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>TalentAI — kiến trúc hệ thống, BFF, database theo service và Kafka</title><desc>Đối chiếu mã nguồn và cấu hình local ngày 06/12/2026. Các panel mô tả truy cập, 9 service, storage, topic Kafka, CDC, gRPC và tích hợp ngoài.</desc><defs>${markers}</defs><rect width="100%" height="100%" fill="${color.background}"/><g font-family="Arial, DejaVu Sans, sans-serif">${content.join('\n')}</g></svg>`;
}

async function save(name, width, height, content) {
  const xml = svg(width, height, content);
  const base = `${outputDirectory}${name}`;
  await writeFile(`${base}.svg`, xml);
  await sharp(Buffer.from(xml)).png().withMetadata({ density: 220 }).toFile(`${base}.png`);
}

await mkdir(outputDirectory, { recursive: true });
text(100, 96, 'TalentAI', 80, color.ink, 800);
text(520, 96, 'KIẾN TRÚC TỔNG QUAN HỆ THỐNG', 58, color.ink, 700);
text(100, 150, 'White-box mức container · BFF riêng · database theo service · Kafka producer/consumer · CQRS / CDC', 32, color.muted);
text(5100, 96, '06 / 12 / 2026', 31, color.muted, 600, 'end');

box(100, 197, 2570, 77, color.white);
text(1385, 247, 'Khách truy cập  ·  Ứng viên  ·  Nhà tuyển dụng  ·  Quản trị viên', 35, color.ink, 600, 'middle');
path('M570,274 V320', color.blue, 4);
const entryY = 325;
box(100, entryY, 940, 220, color.purpleLight, color.purple);
lines(132, entryY+61, ['B12a · Web UI / Browser', 'React · Next.js App Router', 'Gọi cùng origin /api/bff/*', 'Cookie HttpOnly · không giữ JWT trong JS'], 32, color.purple, 45, 600);
path(`M1040,435 H1148`, color.blue, 4);
box(1170, entryY, 1500, 220, color.purpleLight, color.purple);
lines(1205, entryY+61, ['B12b · BFF — server của Next.js', 'Route handlers → src/server/bff → proxy backend', 'Đọc cookie · CSRF / origin · gắn Bearer · chuẩn hóa response', 'BFF cùng ứng dụng Web, không phải backend microservice riêng'], 32, color.purple, 45, 600);
path('M2670,435 H2780', color.blue, 4);
text(2725, 398, 'HTTPS', 27, color.blue, 600, 'middle');
box(2800, entryY, 720, 220, color.blueLight, color.blue);
lines(2835, entryY+61, ['Nginx · reverse proxy', 'api.talentai.me', 'TLS / proxy HTTP và WSS', 'Cổng public của backend'], 32, color.blue, 45, 600);
path('M3520,435 H3648', color.blue, 4);
box(3670, entryY, 1430, 220, color.blueLight, color.blue);
lines(3705, entryY+61, ['B01 · API Gateway — Express / Node.js', 'REST routing · JWT / revocation · rate limit · circuit breaker', ':3000 trong container · host port 8000 (cấu hình)', 'HTTP /api/v1/* + WSS /ws/notifications'], 32, color.blue, 45, 600);
text(1170, 594, 'Realtime Web: browser ← SSE ← BFF ← WSS/STOMP ← Gateway ← Notification', 31, color.purple, 600);
box(100, 622, 2570, 92, color.white, color.grey, 16);
text(132, 660, 'B13 · Mobile — React Native / Expo · không có Web BFF', 32, color.ink, 700);
text(132, 699, 'Cấu hình local đang trỏ trực tiếp các service :3001–3005; routing deploy mobile chưa xác minh.', 28, color.muted);
path('M100,235 H72 V668 H100', color.grey, 3);
path('M2670,668 H3010 V752', color.grey, 3, true, false, true);
path('M4385,545 V752', color.blue, 5);
text(3250, 660, 'Gateway định tuyến HTTP nội bộ tới 9 service bên dưới', 31, color.blue, 600);
text(3250, 705, 'JWT giữa các API; gRPC dùng service token theo từng giao tiếp', 28, color.muted);

box(60, 770, 5080, 1665, '#eef2f8', color.border, 30);
text(100, 828, '02  BACKEND MICROSERVICES  /  DỮ LIỆU DO TỪNG SERVICE SỞ HỮU', 36, color.ink, 700);
text(3250, 828, '→ API / REST', 27, color.blue, 600);
text(3690, 828, '→ Đọc / ghi DB', 27, color.teal, 600);
text(4210, 828, '⇢ Kafka bất đồng bộ', 27, color.orange, 600);
services.forEach(serviceCard);
box(100, 1550, 5000, 120, color.orangeLight, color.orange, 22);
text(220, 1601, 'B11 · APACHE KAFKA', 43, color.orange, 800);
text(220, 1643, 'KRaft · broker :9092', 29, color.orange, 600);
text(1250, 1600, 'Business events K1–K6  ·  AI retry / DLQ K7  ·  notification commands K8', 35, color.orange, 700);
text(1250, 1644, 'Mũi tên nét đứt = bất đồng bộ. Producer và consumer chi tiết ở panel 03; CDC tách ở panel 04.', 29, color.muted);

box(4100, 1830, 940, 565, color.white, color.border, 22);
text(4130, 1889, 'HẠ TẦNG DÙNG CHUNG', 36, color.ink, 700);
lines(4130, 1944, ['Redis :6379', 'Auth ↔ Redis: token revocation / login attempts', 'Gateway → Redis: kiểm tra thu hồi token', 'Notification ↔ Redis: Pub/Sub, unread cache'], 28, color.ink, 40);
path('M4130,2095 H5005', color.border, 2, false);
lines(4130, 2139, ['Elasticsearch :9200', 'Application đọc 2 index applications / history', 'Company / Jobs: read model có code, hiện tắt'], 28, color.teal, 40);
path('M4130,2250 H5005', color.border, 2, false);
lines(4130, 2293, ['Jaeger: có cấu hình tracing / Zipkin endpoint', 'Không có database riêng cho Web BFF / Gateway.', '7 schema PostgreSQL cùng neondb / endpoint Neon.'], 27, color.muted, 36);

text(100, 2489, 'Mỗi cylinder là kho dữ liệu logic của service; không có nghĩa là mỗi service có một máy DB vật lý riêng.', 31, color.teal, 600);
kafkaTable(100, 2540, 2600);
cdcPanel(100, 3830, 2600, 720);
aiPanel(2800, 2540, 2300, 505);
internalPanel(2800, 3100, 2300, 720);
externalPanel(2800, 3870, 2300, 585);

text(100, 4615, 'Nguồn: code Web / BE / Mobile / AI-CV + cấu hình local. Không đưa credentials / dữ liệu ứng viên vào sơ đồ. Thành phần tùy chọn được ghi rõ.', 27, color.muted);
await save('talentai-system-architecture', W, H, elements);
await sharp(`${outputDirectory}talentai-system-architecture.png`).resize({ width: 2400 }).png().toFile(`${outputDirectory}talentai-system-architecture-preview.png`);

// A second PNG keeps exact topic names readable in a report or slide deck.
elements = [];
text(100, 100, 'TalentAI — Kafka và CQRS / CDC', 64, color.ink, 700);
text(100, 157, 'Bản phóng lớn từ sơ đồ tổng quan · chiều phát → topic → chiều nhận · 06/12/2026', 32, color.muted);
const kafkaHeight = kafkaTable(100, 220, 4200, true);
cdcPanel(100, 220+kafkaHeight+55, 4200, 650);
await save('talentai-kafka-and-cdc', 4400, 220+kafkaHeight+55+720, elements);

await writeFile(`${outputDirectory}talentai-architecture.sources.json`, `${JSON.stringify(sources, null, 2)}\n`);
console.log('Rendered system architecture PNG/SVG, preview, Kafka detail PNG/SVG, and source manifest.');
