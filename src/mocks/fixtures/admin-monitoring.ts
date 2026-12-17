import type { components } from '@/lib/api/generated/schema';

const services = [
  'auth-service',
  'job-posting-service',
  'company-service',
  'payment-service',
  'api-gateway',
] as const;

const logTemplates = [
  {
    level: 'ERROR' as const,
    category: 'PAYMENT' as const,
    service: 'payment-service',
    method: 'POST',
    path: '/api/v1/payments/orders',
    statusCode: 502,
    durationMs: 1420,
    actorId: '00000000-0000-4000-8000-000000002008',
    actorRole: 'RECRUITER',
    ipAddress: '198.51.100.24',
    message: 'POST /api/v1/payments/orders trả về lỗi 502 từ dịch vụ thanh toán.',
  },
  {
    level: 'WARN' as const,
    category: 'AUTH' as const,
    service: 'auth-service',
    method: 'POST',
    path: '/api/v1/auth/login',
    statusCode: 401,
    durationMs: 92,
    ipAddress: '203.0.113.15',
    message: 'POST /api/v1/auth/login thất bại với mã 401 (sai thông tin xác thực).',
  },
  {
    level: 'INFO' as const,
    category: 'ADMIN' as const,
    service: 'job-posting-service',
    method: 'PATCH',
    path: '/api/v1/admin/jobs/00000000-0000-4000-8000-000000003001/approve',
    statusCode: 200,
    durationMs: 134,
    actorId: '00000000-0000-4000-8000-000000000901',
    actorRole: 'ADMIN',
    ipAddress: '198.51.100.10',
    message: 'PATCH /api/v1/admin/jobs/00000000-0000-4000-8000-000000003001/approve thành công (200).',
  },
  {
    level: 'WARN' as const,
    category: 'SECURITY' as const,
    service: 'api-gateway',
    method: 'GET',
    path: '/api/v1/admin/users',
    statusCode: 403,
    durationMs: 41,
    actorId: '00000000-0000-4000-8000-000000002008',
    actorRole: 'CANDIDATE',
    ipAddress: '203.0.113.48',
    message: 'GET /api/v1/admin/users bị từ chối quyền truy cập (403).',
  },
  {
    level: 'ERROR' as const,
    category: 'SYSTEM' as const,
    service: 'company-service',
    method: 'GET',
    path: '/api/v1/companies',
    statusCode: 503,
    durationMs: 5004,
    ipAddress: '198.51.100.77',
    message: 'GET /api/v1/companies quá thời gian phản hồi từ company-service (503).',
  },
] as const;

export const mockSystemLogs: components['schemas']['SystemLog'][] = Array.from(
  { length: 15 },
  (_, index) => {
    const template = logTemplates[index % logTemplates.length];
    const day = 16 - Math.floor(index / 4);
    const hour = 15 - (index % 4);
    return {
      id: `00000000-0000-4000-8000-${String(15000 + index).padStart(12, '0')}`,
      timestamp: `2026-12-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:15:00Z`,
      level: template.level,
      service: index >= 5 ? services[index % services.length] : template.service,
      category: template.category,
      method: template.method,
      path: template.path,
      statusCode: template.statusCode,
      durationMs: template.durationMs + index * 7,
      ...('actorId' in template ? { actorId: template.actorId, actorRole: template.actorRole } : {}),
      ipAddress: template.ipAddress,
      correlationId: `REQ-GW-${String(index + 1).padStart(4, '0')}`,
      message: template.message,
    };
  },
);

const anomalyTemplates = [
  {
    type: 'AUTH_BRUTE_FORCE' as const,
    severity: 'HIGH' as const,
    service: 'auth-service',
    sourceIp: '203.0.113.15',
    path: '/api/v1/auth/login',
    occurrenceCount: 7,
    windowSeconds: 60,
    summary: 'Phát hiện 7 lần lỗi 401/403 trên /api/v1/auth/login từ cùng IP trong 60 giây.',
  },
  {
    type: 'UNAUTHORIZED_ADMIN_ACCESS' as const,
    severity: 'HIGH' as const,
    service: 'api-gateway',
    sourceIp: '203.0.113.48',
    actorId: '00000000-0000-4000-8000-000000002008',
    path: '/api/v1/admin/users',
    occurrenceCount: 4,
    windowSeconds: 300,
    summary: 'Phát hiện 4 lần truy cập trái phép khu vực /api/v1/admin/* trong 5 phút.',
  },
  {
    type: 'SERVER_ERROR_SPIKE' as const,
    severity: 'HIGH' as const,
    service: 'company-service',
    sourceIp: '198.51.100.77',
    path: '/api/v1/companies',
    occurrenceCount: 6,
    windowSeconds: 60,
    summary: 'Phát hiện 6 lỗi 5xx liên tiếp từ company-service trong 60 giây.',
  },
  {
    type: 'WEBHOOK_ANOMALY' as const,
    severity: 'HIGH' as const,
    service: 'payment-service',
    sourceIp: '203.0.113.99',
    path: '/api/v1/webhooks/vnpay/ipn',
    occurrenceCount: 3,
    windowSeconds: 300,
    summary: 'Phát hiện 3 webhook thanh toán bị từ chối (400/401/403) từ cùng IP trong 5 phút.',
  },
  {
    type: 'RATE_LIMIT_ABUSE' as const,
    severity: 'MEDIUM' as const,
    service: 'job-posting-service',
    sourceIp: '198.51.100.42',
    actorId: '00000000-0000-4000-8000-000000002008',
    path: '/api/v1/jobs',
    occurrenceCount: 5,
    windowSeconds: 60,
    summary: 'IP vượt ngưỡng giới hạn tần suất (429) 5 lần trong 60 giây.',
  },
  {
    type: 'SUSPICIOUS_4XX_BURST' as const,
    severity: 'LOW' as const,
    service: 'job-posting-service',
    sourceIp: '198.51.100.88',
    path: '/api/v1/jobs/unknown-slug',
    occurrenceCount: 18,
    windowSeconds: 60,
    summary: 'Phát hiện 18 lỗi 400/404 bất thường từ cùng IP trong 60 giây.',
  },
] as const;

export const mockAnomalies: components['schemas']['AnomalyAlert'][] = Array.from(
  { length: 12 },
  (_, index) => {
    const template = anomalyTemplates[index % anomalyTemplates.length];
    const day = 16 - Math.floor(index / 4);
    const hour = 14 - (index % 4);
    return {
      id: `00000000-0000-4000-8000-${String(16000 + index).padStart(12, '0')}`,
      detectedAt: `2026-12-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:30:00Z`,
      severity: template.severity,
      type: template.type,
      service: template.service,
      sourceIp: template.sourceIp,
      ...('actorId' in template ? { actorId: template.actorId } : {}),
      path: template.path,
      occurrenceCount: template.occurrenceCount + Math.floor(index / 6),
      windowSeconds: template.windowSeconds,
      summary: template.summary,
      correlationId: `ALR-GW-${String(index + 1).padStart(4, '0')}`,
    };
  },
);

export const mockActiveUsers: components['schemas']['ActiveUsersData'] = {
  enabled: true,
  timestamp: '2026-12-18T00:45:00Z',
  inFlightRequests: 6,
  windows: {
    '1m': { authenticated: 18, guests: 9, total: 27 },
    '5m': { authenticated: 42, guests: 21, total: 63 },
    '15m': { authenticated: 89, guests: 47, total: 136 },
  },
};

